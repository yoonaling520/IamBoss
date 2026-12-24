import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {sessions,staleAfter,userText} from './presence.mjs';

const opaque = value=>createHash('sha256').update('IamBoss/worktime/'+value).digest('hex');
const epoch = n => Number.isFinite(n) && n > 0 ? (n < 1e11 ? n*1000 : n) : null;
const stamp = line => Date.parse(/^\s*\{\s*"timestamp"\s*:\s*"([^"]+)"/.exec(line)?.[1]);
const maxLine = 2*1024*1024;

// Retain only a short prefix of oversized records (e.g. inline screenshots).
// Commit offsets at newline boundaries so a concurrent partial write is retried.
async function readChanges(file,stat,old) {
  if(!old || old.ino!==stat.ino || stat.size<=old.size)old=null;
  const state={ino:stat.ino,size:stat.size,mtime:stat.mtimeMs,offset:old?.offset||0,
    rows:old?.rows.slice()||[],open:old?.open && {...old.open},skip:old?.skip,partial:old?.partial};
  if(state.skip||!stat.size)return state;
  const stream=createReadStream(file,{start:state.offset,end:stat.size-1,highWaterMark:256*1024});
  let parts=[],length=0;
  for await(const chunk of stream){
    let start=0;
    while(start<chunk.length){
      const nl=chunk.indexOf(10,start);
      const part=chunk.subarray(start,nl<0?chunk.length:nl);
      if(length<maxLine)parts.push(part.subarray(0,maxLine-length));
      length+=part.length;
      if(nl<0)break;
      const line=parts.length===1?parts[0]:Buffer.concat(parts);
      if(length && !consume(state,line,length>maxLine))state.partial=true;
      state.offset+=length+1;
      if(state.skip)return state;
      parts=[];length=0;start=nl+1;
    }
  }
  return state;
}

function consume(state,line,oversized) {
  const prefix=line.toString('utf8',0,512);
  const at=stamp(prefix);
  if(!Number.isFinite(at))return false;
  const kind=/"type"\s*:\s*"([^"]+)"/.exec(prefix)?.[1];
  if(kind==='session_meta'){
    if(/"source"\s*:\s*\{\s*"subagent"/.test(prefix))state.skip=true;
    else if(!oversized){
      try{if(JSON.parse(line).payload?.source?.subagent)state.skip=true}catch{return false}
    }
    return true;
  }
  if(state.open)state.open.last=at;
  const lifecycle=kind==='event_msg' && /"(task_started|task_complete|turn_started|turn_complete|turn_aborted)"/.test(prefix);
  const user=state.open && !state.open.preview && (kind==='response_item' && /"role"\s*:\s*"user"/.test(prefix)
    || kind==='event_msg' && prefix.includes('"user_message"'));
  if(!lifecycle && !user)return true;
  if(oversized)return !lifecycle;
  let event;
  try{event=JSON.parse(line)}catch{return false}
  const p=event.payload;
  if(!p)return false;
  if(user){
    const text=userText(event);
    if(text && !/^<(?:app-context|skills_instructions|permissions|environment_context|system_reminder)\b/i.test(text))
      state.open.preview=text;
  }
  if(!lifecycle)return true;
  const key=typeof p.turn_id==='string' && p.turn_id || null;
  if(p.type==='task_started'||p.type==='turn_started'){
    if(state.open){
      if(key && state.open.key===key)return true;
      state.rows.push({...state.open,status:'unknown',ms:null});
    }
    state.open={key,start:at,last:at,preview:''};
  }else if(['task_complete','turn_complete','turn_aborted'].includes(p.type)){
    const active=state.open;
    const match=active && (!key||!active.key||active.key===key) ? active : null;
    const duration=Number.isSafeInteger(p.duration_ms) && p.duration_ms>=0?p.duration_ms:null;
    const start=match?.start ?? epoch(p.started_at) ?? (duration===null?null:at-duration);
    if(start===null || start>at || start<0 || duration>at)return false;
    state.rows.push({key:key||match?.key,start,end:at,ms:duration??(at-start),
      status:p.type==='turn_aborted'?'aborted':'done',preview:match?.preview||''});
    if(match)state.open=null;
  }
  return true;
}

export function createWorktime(home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex'),now=Date.now) {
  let cache=new Map(),titles=new Map(),indexVersion,inFlight;
  async function readTitles(){
    try{
      const file=path.join(home,'session_index.jsonl');
      const stat=await fs.stat(file);
      const version=[stat.ino,stat.size,stat.mtimeMs].join(':');
      if(version===indexVersion)return;
      const next=new Map();
      for(const line of (await fs.readFile(file,'utf8')).split('\n')){
        try{
          const {id,thread_name}=JSON.parse(line);
          if(id && typeof thread_name==='string')next.set(id,thread_name.trim().slice(0,100));
        }catch{/* ignore a partial index entry */}
      }
      titles=next;indexVersion=version;
    }catch{titles.clear();indexVersion=null}
  }
  async function scan(){
    const next=new Map(),unique=new Map();
    let partial=false;
    for(const folder of ['sessions','archived_sessions']){
      try{
        for await(const {file,id} of sessions(path.join(home,folder))){
          try{
            const stat=await fs.stat(file);
            let record=cache.get(file);
            if(!record || record.ino!==stat.ino || record.size!==stat.size || record.mtime!==stat.mtimeMs)
              record=await readChanges(file,stat,record);
            next.set(file,record);
            if(record.skip)continue;
            if(record.partial)partial=true;
            // Forked and archived transcripts may repeat an entire turn.
            for(const row of record.open?[...record.rows,record.open]:record.rows){
              const key=row.key||id+':'+row.start;
              const old=unique.get(key);
              if(old?.end || (old && !row.end && (old.last||0)>=(row.last||0)))continue;
              unique.set(key,{...row,id,archived:folder==='archived_sessions'});
            }
          }catch(e){if(e.code!=='ENOENT')partial=true}
        }
      }catch(e){if(e.code!=='ENOENT')partial=true}
    }
    cache=next;
    await readTitles();
    const asOf=now(),counts=new Map(),previews=new Map(),tasks=[];
    let totalMs=0;
    const sorted=[...unique.values()].sort((a,b)=>a.start-b.start);
    // An older log segment can end without a terminal event before a resume.
    const latest=new Map(sorted.map(row=>[row.id,row]));
    for(const row of sorted){
      const {id,start,end,preview}=row;
      const number=(counts.get(id)||0)+1;
      counts.set(id,number);
      const running=latest.get(id)===row && !row.status && !row.archived && start<=asOf && asOf-row.last<staleAfter;
      const ms=running?asOf-start:row.ms??null;
      totalMs+=ms??0;
      const ref=id+'-'+start+'-'+number;
      if(preview)previews.set(ref,preview);
      tasks.push({id,ref,start,end,number,turn:opaque('turn/'+(row.key||id+':'+start)),title:titles.get(id)||'Codex · '+id.slice(-8),
        ms,status:running?'active':row.status||'unknown'});
    }
    return {report:{tasks:tasks.reverse(),totalMs,asOf,partial},previews};
  }
  return async (preview=null)=>{
    inFlight??=scan().finally(()=>{inFlight=null});
    const {report,previews}=await inFlight;
    return preview===null?report:{text:previews.get(preview)||''};
  };
}

// This allowlist is the only path from local history into Git. Never spread a
// task here: previews, session titles, paths and raw IDs belong on this machine.
export function validHoursSnapshot(raw){
  const digest=/^[a-f0-9]{64}$/;
  if(raw?.schema!==1 || typeof raw.deviceId!=='string' || !/^[a-f0-9-]{36}$/i.test(raw.deviceId) || typeof raw.updatedAt!=='string' ||
    !Number.isFinite(Date.parse(raw.updatedAt)) || !Array.isArray(raw.tasks))throw Error('无效的工时快照');
  const tasks=raw.tasks.map(({session,turn,start,end,ms,status})=>{
    if(typeof session!=='string'||!digest.test(session)||typeof turn!=='string'||!digest.test(turn)||
      ![start,end,ms].every(Number.isSafeInteger)||start<0||end<start||end>8640000000000000||
      ms<0||ms>end-start+60000||!['done','aborted'].includes(status))throw Error('无效的工时快照');
    return {session,turn,start,end,ms,status};
  });
  return {schema:1,deviceId:raw.deviceId,label:String(raw.label||'Device').slice(0,60),
    updatedAt:new Date(raw.updatedAt).toISOString(),tasks};
}

export function hoursSnapshot({deviceId,label},report){
  if(report.partial)throw Error('部分日志不可读，未更新工时快照。');
  return validHoursSnapshot({schema:1,deviceId,label,updatedAt:new Date(report.asOf).toISOString(),
    tasks:report.tasks.filter(r=>r.status==='done'||r.status==='aborted').map(r=>({
      session:opaque('session/'+r.id),turn:r.turn,start:r.start,end:r.end,ms:r.ms,status:r.status
    }))});
}

export function mergeHours(report,settings,peers){
  const local=settings.deviceId;
  const devices=[{id:local,label:settings.label}];
  const tasks=report.tasks.map(r=>({...r,device:local}));
  const seen=new Set(tasks.filter(r=>r.ms!==null).map(r=>r.turn));
  const latest=new Map();
  for(const item of peers){
    if(item.deviceId===local)continue;
    const prev=latest.get(item.deviceId);
    if(!prev||Date.parse(item.updatedAt)>Date.parse(prev.updatedAt))latest.set(item.deviceId,item);
  }
  for(const peer of latest.values()){
    devices.push({id:peer.deviceId,label:peer.label,updatedAt:peer.updatedAt});
    const numbers=new Map();
    for(const r of [...peer.tasks].sort((a,b)=>a.start-b.start)){
      const id=peer.deviceId+'/'+r.session;
      const number=(numbers.get(id)||0)+1;
      numbers.set(id,number);
      if(seen.has(r.turn))continue;
      seen.add(r.turn);
      tasks.push({...r,id,ref:r.turn,remote:true,device:peer.deviceId,number,title:peer.label+' · #'+r.session.slice(0,8)});
    }
  }
  const unique=tasks.filter(r=>r.ms!==null||!seen.has(r.turn));
  return {...report,devices,tasks:unique,totalMs:unique.reduce((n,r)=>n+(r.ms??0),0)};
}
