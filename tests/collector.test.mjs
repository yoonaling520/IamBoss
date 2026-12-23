import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {collect,collectorInfo} from '../src/collector.mjs';

test('pinned ccusage reads a synthetic Codex session offline and retains only usage',async t=>{
  assert.equal(collectorInfo().kind,'project','Run npm ci --include=optional before testing');
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'IamBoss test '));
  t.after(()=>fs.rm(home,{recursive:true,force:true}));
  const dir=path.join(home,'sessions','2026','01','02');
  await fs.mkdir(dir,{recursive:true});
  const id=randomUUID(),timestamp='2026-01-02T16:15:00.000Z';
  const usage={input_tokens:1000,cached_input_tokens:750,output_tokens:160,reasoning_output_tokens:30,total_tokens:1160};
  const records=[
    {type:'session_meta',payload:{id,timestamp,originator:'codex_cli_rs'}},
    {type:'turn_context',payload:{model:'gpt-5'}},
    {type:'event_msg',payload:{type:'user_message',message:'do not export my text'}},
    {type:'event_msg',payload:{type:'token_count',info:{total_token_usage:usage,last_token_usage:usage}}}
  ];
  const file='rollout-2026-01-02T16-15-00-'+id+'.jsonl';
  await fs.writeFile(path.join(dir,file),records.map(row=>JSON.stringify({timestamp,...row})).join('\n')+'\n');
  const result=await collect(false,home);
  assert.equal(result.granularity,'daily');
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].date,'2026-01-03');
  assert.equal(result.totals.totalTokens,1160);
  assert.equal(result.totals.cacheReadTokens,750);
  assert.equal(result.totals.outputTokens,160);
  assert.ok(!JSON.stringify(result).includes('do not export my text'));
  assert.ok(!JSON.stringify(result).includes(id));
});
