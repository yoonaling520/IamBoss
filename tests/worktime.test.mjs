import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createWorktime,hoursSnapshot,mergeHours,validHoursSnapshot} from '../src/worktime.mjs';
import {syncDeviceData,syncSnapshots} from '../src/sync.mjs';
import {run} from '../src/collector.mjs';
import {groupSessions,selectHours} from '../public/studio/worktime.js';

const thread=n=>'aaaaaaaa-aaaa-4aaa-8aaa-'+String(n).padStart(12,'0');
const base=Date.UTC(2026,1,1);
const line=(offset,type,extra={},kind='event_msg')=>JSON.stringify({
  timestamp:new Date(base+offset).toISOString(),type:kind,payload:{type,...extra}
})+'\n';
async function fixture(t){
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'studio-hours-'));
  t.after(()=>fs.rm(home,{recursive:true,force:true}));
  const dir=path.join(home,'sessions','2026','02','01');
  await fs.mkdir(dir,{recursive:true});
  const file=(id,suffix='')=>path.join(dir,'rollout-date-'+thread(id)+suffix+'.jsonl');
  let now=base+10000;
  const get=createWorktime(home,()=>now);
  return {home,get,file,advance:ms=>{now+=ms}};
}

test('sum parallel turns, prefer recorded duration, preserve interrupted time and count by thread',async t=>{
  const {home,get,file}=await fixture(t);
  assert.equal((await get()).totalMs,0);
  await fs.writeFile(file(1),line(0,'task_started',{turn_id:'one'})+
    line(10,'user_message',{message:'first request'})+
    line(8000,'task_complete',{turn_id:'one',duration_ms:7123,last_agent_message:'private reply'})+
    line(9000,'task_started')+line(9500,'turn_aborted'));
  await fs.writeFile(file(2,'_'+thread(3)),line(0,'task_started')+line(9000,'task_complete'));
  await fs.writeFile(path.join(home,'session_index.jsonl'),JSON.stringify({id:thread(2),thread_name:'Design'}));
  const result=await get();
  assert.equal(result.totalMs,16623);
  assert.equal(result.tasks.length,3);
  assert.equal(result.tasks[0].status,'aborted');
  assert.equal(result.tasks[0].number,2);
  assert.equal(result.tasks.find(x=>x.id===thread(2)).title,'Design');
  assert.doesNotMatch(JSON.stringify(result),/first request|private reply/);
  assert.deepEqual(await get(result.tasks.find(x=>x.ms===7123).ref),{text:'first request'});
  assert.deepEqual(await get('invalid'),{text:''});
  const groups=groupSessions(result.tasks);
  assert.equal(groups.length,2);
  assert.equal(groups[0].ms,7623);
  assert.equal(groups[0].count,2);
});

test('incremental updates handle partial writes, timeouts, deletion and replacement',async t=>{
  const {get,file,advance}=await fixture(t);
  await fs.writeFile(file(1),line(0,'task_started')+line(100,'message',{role:'user',content:[
    {type:'input_text',text:'<environment_context>hidden'},{type:'input_text',text:'a'.repeat(200)}
  ]},'response_item')+line(1000,'message',{role:'assistant',content:'x'.repeat(2500000)},'response_item'));
  const first=await get();
  assert.equal(first.totalMs,10000);
  assert.equal((await get(first.tasks[0].ref)).text,'a'.repeat(100));
  advance(1000);
  assert.equal((await get()).totalMs,11000);
  const done=line(10800,'task_complete');
  await fs.appendFile(file(1),done.slice(0,-4));
  advance(31*60000);
  assert.equal((await get()).tasks[0].status,'unknown');
  assert.equal((await get()).totalMs,0);
  await fs.appendFile(file(1),done.slice(-4));
  assert.equal((await get()).totalMs,10800);
  await fs.writeFile(file(1),line(0,'task_started')+line(30,'task_complete'));
  assert.equal((await get()).totalMs,30);
  await fs.unlink(file(1));
  assert.equal((await get()).tasks.length,0);
});

test('exclude delegated work and repeated turn IDs, including archived and resumed files',async t=>{
  const {get,home,file}=await fixture(t);
  const start=line(10,'task_started',{turn_id:'shared'});
  const end=line(3000,'task_complete',{turn_id:'shared'});
  await fs.writeFile(file(1),start);
  await fs.writeFile(file(2),line(0,'meta',{source:{subagent:{}}},'session_meta')+line(0,'task_started')+line(7000,'task_complete'));
  const dir=path.join(home,'archived_sessions');
  await fs.mkdir(dir);
  await fs.writeFile(path.join(dir,path.basename(file(1))),start+end+end);
  await fs.writeFile(path.join(dir,path.basename(file(3))),line(0,'task_started'));
  const [a,b]=await Promise.all([get(),get()]);
  assert.deepEqual(a,b);
  assert.equal(a.totalMs,2990);
  assert.equal(a.tasks.length,2);
  assert.equal(a.tasks.find(r=>r.id===thread(3)).ms,null);
});

test('unpaired turns do not inflate totals and standalone completion records can supply duration',async t=>{
  const {get,file}=await fixture(t);
  await fs.writeFile(file(1),line(0,'task_started',{turn_id:'lost'})+
    line(400,'task_started',{turn_id:'next'})+line(800,'turn_aborted',{turn_id:'next'})+
    line(900,'task_complete',{duration_ms:90,turn_id:'standalone'})+'invalid\n');
  const result=await get();
  assert.equal(result.partial,true);
  assert.equal(result.totalMs,490);
  assert.deepEqual(result.tasks.map(x=>x.status),['done','aborted','unknown']);
});

test('Beijing calendar boundaries split time without changing the source report',()=>{
  // March 2, 2026 is Monday. The month, week and 30-day windows differ.
  const asOf=Date.parse('2026-03-02T01:00:00+08:00');
  const since=(date)=>Date.parse(date+'T00:00:00+08:00');
  const tasks=['2026-02-01','2026-03-01','2026-03-02'].map(date=>({
    start:since(date)-5000,end:since(date)+6000,ms:11000,device:'mac'
  }));
  tasks.push({start:asOf-3000,ms:3000,device:'win',status:'active'});
  const data={asOf,tasks};
  for(const [period,ms,count] of [['week',9000,2],['month',20000,3],['30',31000,4],['all',36000,4]]){
    const result=selectHours(data,period);
    assert.equal(result.totalMs,ms);
    assert.equal(result.tasks.length,count);
  }
  assert.equal(selectHours(data,'week','mac').totalMs,6000);
  assert.equal(selectHours(data,'week','win').totalMs,3000);
  assert.equal(selectHours(data,'week','missing').tasks.length,0);
  assert.equal(data.tasks[0].ms,11000);
});

test('Git time sync is independent, pseudonymous and idempotent across devices',async t=>{
  const {home,get,file}=await fixture(t);
  const bare=path.join(home,'remote.git'),a=path.join(home,'a'),b=path.join(home,'b');
  await fs.mkdir(a);await fs.mkdir(b);
  await run('git',['init','--bare','--initial-branch=main',bare],{cwd:home});
  const win={deviceId:thread(21),label:'Windows'},mac={deviceId:thread(22),label:'Mac'};
  await fs.writeFile(file(1),line(0,'task_started',{turn_id:'raw-id'})+line(100,'user_message',{message:'secret'})+
    line(1000,'task_complete',{turn_id:'raw-id'})+line(2500,'task_started',{turn_id:'still-active'}));
  await fs.writeFile(path.join(home,'session_index.jsonl'),JSON.stringify({id:thread(1),thread_name:'private name'}));
  const first=await get();
  const local=hoursSnapshot(win,first);
  assert.equal(local.tasks.length,1);
  assert.throws(()=>hoursSnapshot(win,{...first,partial:true}));
  assert.throws(()=>validHoursSnapshot({...local,tasks:[{...local.tasks[0],session:thread(1)}]}));
  local.tasks[0].message='secret';
  await syncDeviceData(a,bare,null,local);
  const raw=await run('git',['show','main:iamboss-hours/'+win.deviceId+'.json'],{cwd:bare});
  assert.doesNotMatch(raw,/secret|private name|raw-id|still-active/);
  assert.ok(!raw.includes(thread(1)));
  assert.deepEqual(await syncSnapshots(b,bare,null),[]);
  await fs.unlink(file(1));
  await fs.writeFile(file(2),line(0,'task_started',{turn_id:'two'})+line(500,'turn_aborted'));
  const second=await get();
  const other=hoursSnapshot(mac,second);
  const result=await syncDeviceData(b,bare,null,other);
  const merged=mergeHours(second,mac,result.worktime);
  assert.equal(merged.totalMs,1500);
  assert.equal(merged.devices.length,2);
  assert.equal(merged.tasks.filter(r=>r.remote).length,1);
  assert.equal(selectHours(merged,'all',win.deviceId).totalMs,1000);
  const repeated=await syncDeviceData(a,bare,null,local);
  assert.equal(mergeHours(first,win,repeated.worktime).totalMs,first.totalMs+500);
  assert.equal(mergeHours(first,win,[...repeated.worktime,{...local,deviceId:thread(23)}]).totalMs,first.totalMs+500);
  assert.equal((await run('git',['rev-list','--count','HEAD'],{cwd:bare})).trim(),'2');
});
