import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createPresence} from '../src/presence.mjs';
import {execFileSync} from 'node:child_process';

const id = n => '01234567-89ab-cdef-0123-'+String(n).padStart(12,'0');
async function fixture(t) {
  const home = await fs.mkdtemp(path.join(os.tmpdir(),'iamboss-presence-'));
  t.after(()=>fs.rm(home,{recursive:true,force:true}));
  let now = Date.now();
  const dir = path.join(home,'sessions','2026','12','23');
  const file = n => path.join(dir,'rollout-date-'+id(n)+'.jsonl');
  const append = (n, content) => fs.appendFile(file(n),content);
  const line = (kind, fields={}, type='event_msg') => JSON.stringify({
    timestamp:new Date(now).toISOString(),type,payload:{type:kind,...fields}
  })+'\n';
  const start = async n => {
    await append(n,line('task_started'));
    now += 1;
  };
  const get = createPresence(home,()=>now);
  const poll = async (elapsed=2000) => {now+=elapsed;return get()};
  return {dir,home,file,append,line,start,poll};
}

test('live slots stay stable across concurrent tasks, overflow, completion and abort',async t=>{
  const {dir,append,line,start,poll} = await fixture(t);
  assert.equal((await poll()).available,false);
  await fs.mkdir(dir,{recursive:true});
  for(const n of [4,3,2,1]) await start(n);
  const ids = p => p.seats.map(task=>task?.id ?? null);
  const first = await poll();
  assert.deepEqual(ids(first),[id(4),id(3),id(2)]);
  assert.equal(first.waiting,1);
  await append(3,line('task_complete'));
  assert.deepEqual(ids(await poll()),[id(4),id(1),id(2)]);
  await append(4,line('turn_aborted'));
  assert.deepEqual(ids(await poll()),[null,id(1),id(2)]);
  await start(3);
  assert.deepEqual(ids(await poll()),[id(3),id(1),id(2)]);
  assert.deepEqual(ids(await poll(31*60_000)),[null,null,null]);
});

test('only the active user preview is returned, including split writes and image turns',async t=>{
  const {dir,home,file,append,line,start,poll} = await fixture(t);
  await fs.mkdir(dir,{recursive:true});
  await append(1,line('meta',{source:{subagent:{}}},'session_meta'));
  await start(1);
  await start(2);
  await append(2,line('user_message',{message:'previous'}));
  await append(2,line('task_complete'));
  await start(2);
  await append(2,line('message',{role:'user',content:[{type:'input_text',text:'<environment_context>private'}]},'response_item'));
  await append(2,line('message',{role:'user',content:[{type:'input_text',text:'查看\n  图片'},{type:'input_image',image_url:'x'.repeat(1500000)}]},'response_item'));
  await append(2,line('message',{role:'assistant',content:[{type:'input_text',text:'private'}]},'response_item'));
  await fs.writeFile(path.join(home,'session_index.jsonl'),JSON.stringify({id:id(2),thread_name:'会话标题'})+'\n');
  const result = await poll();
  assert.equal(result.seats.filter(Boolean).length,1);
  assert.equal(result.seats[0].title,'会话标题');
  assert.equal(result.seats[0].summary,'查看 图片');
  assert.doesNotMatch(JSON.stringify(result),/private|previous|image_url/);
  const partial = line('user_message',{message:'新'.repeat(120)});
  await append(2,partial.slice(0,-5));
  assert.equal((await poll()).seats[0].summary,'查看 图片');
  await append(2,partial.slice(-5));
  assert.equal((await poll()).seats[0].summary,'新'.repeat(100));
  await fs.writeFile(file(2),line('task_started'));
  assert.equal((await poll()).seats[0].summary,'');
  await fs.unlink(file(2));
  assert.equal((await poll()).seats[0],null);
});

test('Windows sidebar detects chats before catalog insertion, deduplicates and releases seats',async t=>{
  const {home,dir,line,append}=await fixture(t);
  await fs.mkdir(dir,{recursive:true});
  await append(1,line('turn_started'));
  await fs.writeFile(path.join(home,'session_index.jsonl'),JSON.stringify({id:id(1),thread_name:'Already at desk'}));
  let now=Date.now(),names=['New chat','New chat','Already at desk'],rows=[];
  const poll=createPresence(home,()=>now,async()=>({state:'ready',rows}),async()=>({state:'ready',titles:names}));
  const next=()=>{now+=2000;return poll()};
  const first=await next();
  assert.equal(first.seats.filter(Boolean).length,2);
  assert.equal(first.seats[0].id,id(1));
  assert.equal(first.seats[1].signal,'sidebar');
  assert.equal(first.seats[1].started,null);
  assert.equal((await next()).seats[1].id,first.seats[1].id);
  rows=[{id:id(2),title:'New chat',observed:now},{id:id(1),title:'Duplicate',observed:now}];
  names.push('Third','Fourth');
  const full=await next();
  assert.equal(full.seats[1].id,id(2));
  assert.equal(full.waiting,1);
  assert.deepEqual(full.queued,['ChatGPT · Fourth']);
  await append(1,line('turn_complete'));
  names=['New chat','Third','Fourth'];
  assert.equal((await next()).seats[0].title,'Fourth');
  names=[];rows=[];
  assert.deepEqual((await next()).seats,[null,null,null]);
});

test('ChatGPT background signals expire, ignore recent idle chats and never become worktime',async t=>{
  const {home}=await fixture(t);
  let now=Date.now();
  const rows=[
    {id:id(1),title:'Background',status:3,updated:now/1000},
    {id:id(2),title:'Idle',status:null,updated:now/1000},
    {id:id(3),title:'Old',status:3,updated:now/1000-7200},
    {id:'https://bad.example',title:'Invalid',observed:now},
    {id:id(4),title:'Active',observed:now,secret:'private'}
  ];
  const poll=createPresence(home,()=>now,async()=>({state:'ready',rows}));
  const first=await poll();
  assert.equal(first.available,true);
  assert.equal(first.logs,false);
  assert.deepEqual(first.seats.filter(Boolean).map(s=>s.signal),['background','active']);
  assert.doesNotMatch(JSON.stringify(first),/private|Invalid|Idle|Old/);
  const {createWorktime}=await import('../src/worktime.mjs');
  assert.equal((await createWorktime(home)()).tasks.length,0);
  now+=31*60000;
  assert.deepEqual((await poll()).seats,[null,null,null]);
});

test('desktop database is read only and missing schema leaves Codex available',async t=>{
  const [major,minor]=process.versions.node.split('.').map(Number);
  if(major<22||major===22&&minor<12)return t.skip('No built-in SQLite');
  const {home,dir,start,poll}=await fixture(t);
  await fs.mkdir(dir,{recursive:true});
  await start(1);
  await fs.mkdir(path.join(home,'sqlite'));
  const db=path.join(home,'sqlite','codex.db');
  const flag=major===22&&minor===12||major===23&&minor<6;
  function sql(script){
    execFileSync(process.execPath,[...(flag?['--experimental-sqlite']:[]),'-e',
      "const db=new (require('node:sqlite').DatabaseSync)(process.argv[1]);db.exec(process.argv[2]);db.close()",db,script]);
  }
  sql('create table active_chat_turns(thread_id,observed_at_ms)');
  const partial=await poll();
  assert.equal(partial.desktop,'unavailable');
  assert.equal(partial.seats[0].id,id(1));
  sql(`create table local_thread_catalog(thread_id,source_kind,display_title,source_updated_at,chatgpt_async_status,missing_candidate);
    insert into local_thread_catalog values('${id(2)}','chatgpt','Active title',0,null,0),
      ('${id(3)}','chatgpt','Unrelated',0,null,0),('${id(4)}','vscode','Local',0,3,0);
    insert into active_chat_turns values('${id(2)}',${Date.now()});`);
  const bytes=await fs.readFile(db);
  const result=await poll();
  assert.equal(result.desktop,'ready');
  assert.equal(result.seats.filter(Boolean).length,2);
  assert.equal(result.seats.find(s=>s.source==='chatgpt').title,'Active title');
  assert.deepEqual(await fs.readFile(db),bytes);
});
