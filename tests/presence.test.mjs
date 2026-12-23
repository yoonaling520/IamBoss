import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createPresence} from '../src/presence.mjs';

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
