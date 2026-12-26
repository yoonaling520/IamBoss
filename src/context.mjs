import {createReadStream} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {sessions} from './presence.mjs';
import {longThreshold,speed} from './pricing.mjs';
import {reprice} from './model.mjs';

// Match the collector's Asia/Shanghai day. Never infer context length from a
// daily total, a model window or the cumulative thread usage.
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const key=(date,name,tier)=>JSON.stringify([date,name,tier]);
const empty=()=>({inputTokens:0,cacheReadTokens:0,cacheCreationTokens:0,outputTokens:0});
function add(target,source){
  for(const k of Object.keys(target))target[k]+=source[k];
}
function record(map,id,usage){
  const input=usage?.input_tokens,read=usage?.cached_input_tokens??0,
    write=usage?.cache_write_input_tokens??0,output=usage?.output_tokens;
  if(![input,read,write,output].every(n=>Number.isSafeInteger(n)&&n>=0)||read+write>input)return;
  const part={inputTokens:input-read-write,cacheReadTokens:read,cacheCreationTokens:write,outputTokens:output};
  if(!map.has(id))map.set(id,{all:empty(),long:empty()});
  const bucket=map.get(id);
  add(bucket.all,part);
  if(input>longThreshold)add(bucket.long,part);
}

// Skip long records such as screenshots, and ignore a partial final write.
async function* events(file){
  const max=65536;
  let carry=Buffer.alloc(0),skip=false;
  for await(const block of createReadStream(file,{highWaterMark:256*1024})){
    let pos=0;
    while(pos<block.length){
      const end=block.indexOf(10,pos);
      const part=block.subarray(pos,end<0?block.length:end);
      if(!skip&&carry.length+part.length<=max){
        const line=carry.length?Buffer.concat([carry,part]):part;
        if(end<0){carry=line;break}
        if(/"(?:token_usage_record|token_count|turn_context|thread_settings_applied)"/.test(line.toString('utf8',0,200))){
          try{yield JSON.parse(line)}catch{/* skip unreadable events */}
        }
      }else if(end<0){skip=true;break}
      pos=end+1;carry=Buffer.alloc(0);skip=false;
    }
  }
}

async function readFileBuckets(file,totals){
  let model,tier='unknown',previous;
  const modern=new Map(),legacy=new Map();
  for await(const {timestamp,type,payload:p} of events(file)){
    if(type==='turn_context'){model=p?.model;continue}
    if(type==='event_msg'&&p?.type==='thread_settings_applied'){
      tier=speed(p.thread_settings?.service_tier);
      model=p.thread_settings?.model||model;
      continue;
    }
    const direct=type==='token_usage_record';
    if(!direct&&!(type==='event_msg'&&p?.type==='token_count'&&p.info?.last_token_usage))continue;
    const stamp=Date.parse(timestamp);
    if(!Number.isFinite(stamp))continue;
    const name=(direct&&p.model)||model;
    // ccusage groups Codex's automatic reviews under its fallback model.
    const id=key(calendar.format(stamp),name==='codex-auto-review'?'gpt-5.6-luna':name,tier);
    if(direct)record(modern,id,p.usage);
    else {
      const total=p.info.total_token_usage?.total_tokens;
      if(total==null||total!==previous)record(legacy,id,p.info.last_token_usage);
      previous=total;
    }
  }
  // Codex may write the same response in both formats.
  for(const [id,part] of modern.size?modern:legacy){
    if(!totals.has(id))totals.set(id,{all:empty(),long:empty()});
    add(totals.get(id).all,part.all);
    add(totals.get(id).long,part.long);
  }
}

export async function withContext(report,home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')){
  if(report.granularity!=='daily'||!report.rows.length)return report;
  const totals=new Map();
  for(const folder of ['sessions','archived_sessions']){
    try{
      for await(const {file} of sessions(path.join(home,folder))){
        try{await readFileBuckets(file,totals)}catch{/* reconcile below */}
      }
    }catch{/* missing folders are normal */}
  }
  for(const row of report.rows)for(const model of row.models){
    if(!model.tiers.length){
      const {name,tiers,isFallback,...counts}=model;
      model.tiers.push({...counts,tier:'unknown'});
    }
    for(const tier of model.tiers){
      const match=totals.get(key(row.date,model.name,tier.tier));
      // If an active log changed during collection, keep its published counts.
      if(match&&Object.keys(match.all).every(k=>match.all[k]===tier[k]))tier.long=match.long;
    }
  }
  return reprice(report);
}
