import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeReport,validSnapshot,mergeSnapshots} from '../src/model.mjs';
import {syncSnapshots,validateRemote} from '../src/sync.mjs';
import {run} from '../src/collector.mjs';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

function snapshot(id,label,updatedAt,amount){
  return validSnapshot({schema:1,deviceId:id,label,platform:'test',updatedAt,...normalizeReport({daily:[{date:'2026-12-23',inputTokens:2,outputTokens:10,reasoningOutputTokens:4,cacheReadTokens:amount,totalTokens:amount+12,costUSD:1,models:{'gpt-test':{inputTokens:2,outputTokens:10,cacheReadTokens:amount,totalTokens:amount+12}}}]})});
}
test('normalization excludes reasoning from total and strips nonmetric data',()=>{
  const report=normalizeReport({daily:[{date:'2026-12-23',inputTokens:4,outputTokens:10,reasoningOutputTokens:7,cacheReadTokens:100,projectPath:'/private',models:{test:{outputTokens:10,reasoningOutputTokens:7,prompt:'secret',tierBreakdowns:[{tier:'fast',outputTokens:10}]}}}]});
  assert.equal(report.totals.totalTokens,114);
  assert.equal(report.rows[0].models[0].tiers[0].totalTokens,10);
  assert.equal(report.rows[0].projectPath,undefined);
  assert.equal(report.rows[0].models[0].prompt,undefined);
});
test('latest per-device snapshot replaces older without adding twice',()=>{
  const id=randomUUID(),other=randomUUID(),a=snapshot(id,'Mac','2026-12-23T00:00:00Z',10),b=snapshot(id,'Mac','2026-12-23T01:00:00Z',50),c=snapshot(other,'Windows','2026-12-23T01:00:00Z',20);
  const s=mergeSnapshots(b,[a,c]);assert.equal(s.length,2);assert.equal(s.reduce((n,v)=>n+v.totals.totalTokens,0),94)
});
test('reject credentials and non-GitHub URLs',()=>{
  assert.equal(validateRemote('git@github.com:owner/data.git'),'git@github.com:owner/data.git');
  assert.throws(()=>validateRemote('https://token@github.com/owner/data.git'));
  assert.throws(()=>validateRemote('https://example.com/repo'));
});
test('reject invalid dates, duplicate snapshot rows and malformed timestamps',()=>{
  assert.throws(()=>normalizeReport({daily:[{date:'2026-02-29'}]}),/日期/);
  const s=snapshot(randomUUID(),'A','2026-12-23T00:00:00Z',1);
  assert.throws(()=>validSnapshot({...s,rows:[...s.rows,...s.rows]}),/重复/);
  assert.throws(()=>validSnapshot({...s,updatedAt:'invalid'}),/更新时间/);
});
test('snapshot freshness uses the instant across time zones',()=>{
  const id=randomUUID();
  const a=snapshot(id,'A','2026-12-23T08:15:00+08:00',1);
  const b=snapshot(id,'B','2026-12-23T01:00:00Z',2);
  assert.equal(mergeSnapshots(b,[a])[0].label,'B');
});
test('Git: two devices sync snapshots and only replace their own',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'iamboss-test-'));
  try{
    const bare=path.join(dir,'remote.git'),a=path.join(dir,'a'),b=path.join(dir,'b');
    await fs.mkdir(a);await fs.mkdir(b);
    await run('git',['init','--bare','--initial-branch=main',bare],{cwd:dir});
    const id=randomUUID(),other=randomUUID();
    const one=snapshot(id,'Mac','2026-12-23T00:00:00Z',10),two=snapshot(other,'Windows','2026-12-23T00:00:00Z',20);
    assert.deepEqual(await syncSnapshots(b,bare,null),[]);
    assert.equal((await syncSnapshots(a,bare,one)).length,1);
    assert.equal((await syncSnapshots(b,bare,null)).length,1);
    assert.equal((await syncSnapshots(b,bare,two)).length,2);
    const later=snapshot(id,'Mac','2026-12-23T01:00:00Z',100);
    const result=await syncSnapshots(a,bare,later);
    assert.equal(result.length,2);assert.equal(result.find(s=>s.deviceId===id).totals.totalTokens,112);
    assert.equal(result.find(s=>s.deviceId===other).totals.totalTokens,32);
    assert.equal((await syncSnapshots(a,bare,one)).find(s=>s.deviceId===id).totals.totalTokens,112);
    assert.equal((await syncSnapshots(b,bare,two)).find(s=>s.deviceId===id).totals.totalTokens,112);
    const note=path.join(b,'sync-repo','note.txt');
    await fs.writeFile(note,'manual edit');
    await assert.rejects(syncSnapshots(b,bare,two),/未提交/);
    assert.equal(await fs.readFile(note,'utf8'),'manual edit');
  }finally{await fs.rm(dir,{recursive:true,force:true})}
});
test('Git: failed staging leaves no partial snapshot and allows retry',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'iamboss-retry-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const bare=path.join(dir,'remote.git'),repo=path.join(dir,'sync-repo');
  await run('git',['init','--bare','--initial-branch=main',bare],{cwd:dir});
  await syncSnapshots(dir,bare,null);
  const exclude=path.join(repo,'.git','info','exclude');
  const one=snapshot(randomUUID(),'Mac','2026-12-23T01:00:00Z',100);
  await fs.writeFile(exclude,'iamboss-devices/*.json\n');
  await assert.rejects(syncSnapshots(dir,bare,one),/命令失败/);
  assert.deepEqual(await fs.readdir(path.join(repo,'iamboss-devices')),[]);
  await fs.writeFile(exclude,'');
  await run('git',['config','remote.origin.pushurl',path.join(dir,'missing.git')],{cwd:repo});
  await assert.rejects(syncSnapshots(dir,bare,one),/命令失败/);
  await run('git',['config','--unset','remote.origin.pushurl'],{cwd:repo});
  assert.equal((await run('git',['status','--porcelain'],{cwd:repo})).trim(),'');
  assert.equal((await syncSnapshots(dir,bare,one)).length,1);
  assert.match(await run('git',['ls-remote',bare,'refs/heads/main'],{cwd:dir}),/refs\/heads\/main/);
});
