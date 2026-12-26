import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {normalizeReport,validSnapshot,mergeSnapshots} from '../src/model.mjs';
import {withContext} from '../src/context.mjs';

const name='gpt-6.3-astra',date='2026-12-25';
const sample={inputTokens:50000,cacheReadTokens:50000,outputTokens:10000,reasoningOutputTokens:4000};
function report(tier,counts=sample,model=name,old=.82){
  const tierBreakdowns=tier?[{tier,...counts}]:[];
  return normalizeReport({daily:[{date,...counts,costUSD:old,models:{[model]:{...counts,tierBreakdowns}}}]});
}
const snapshot=data=>validSnapshot({...data,deviceId:randomUUID(),label:'test',updatedAt:new Date().toISOString(),schema:1});

test('Fast and priority reprice the same tokens once, including cache reads and reasoning',()=>{
  for(const [model,base] of [[name,.82],['gpt-6.2-sol',.205],['gpt-6.1-sol',.205],['gpt-5.4',.2875]]){
    assert.equal(report('standard',sample,model).totals.costUSD,base);
    for(const tier of ['fast','priority']){
      const s=snapshot(report(tier,sample,model,base*2));
      assert.equal(s.totals.totalTokens,110000);
      assert.equal(s.totals.costUSD,base*2);
      assert.equal(s.totals.fastExtraUSD,base);
      assert.deepEqual(validSnapshot(s),s);
    }
  }
});

test('legacy devices recalculate on merge without overwriting the original or inventing long context',()=>{
  const a=snapshot(report('fast',{inputTokens:1000000}));
  const b=structuredClone(a);
  b.deviceId=randomUUID();
  delete b.rows[0].ccusageUSD;
  b.rows[0].costUSD=8;
  b.rows[0].models[0].tiers[0].long={inputTokens:1000001,cacheReadTokens:0,outputTokens:0,cacheCreationTokens:0};
  const result=mergeSnapshots(a,[a,b]);
  assert.equal(result.length,2);
  assert.equal(result.reduce((n,s)=>n+s.totals.costUSD,0),32);
  const peer=result.find(s=>s.deviceId===b.deviceId);
  assert.equal(peer.totals.ccusageUSD,8);
  assert.equal(peer.totals.longExtraUSD,0);
  assert.equal(peer.rows[0].estimated,true);
  assert.equal(b.rows[0].costUSD,8);
});

test('missing and unsupported pricing preserve totals with explicit estimates',()=>{
  assert.equal(report(null).totals.costUSD,.82);
  assert.equal(report('unknown').rows[0].estimated,true);
  for(const s of [report('fast',sample,'new-model',17),report('future',sample,name,17),
    normalizeReport({daily:[{date,costUSD:17,inputTokens:42}]})]){
    assert.equal(s.totals.costUSD,17);
    assert.equal(s.rows[0].priceFallback,true);
    assert.equal(s.totals.fastExtraUSD,0);
  }
  assert.equal(report('standard',{cacheCreationTokens:1000}).totals.costUSD,.01);
});

test('mixed service tiers use individual prices without multiplying an entire model or day',()=>{
  const totals={inputTokens:100000,cacheReadTokens:100000,outputTokens:20000};
  const data=normalizeReport({weekly:[{week:date,...totals,costUSD:1.64,
    models:{[name]:{...totals,tierBreakdowns:[{tier:'standard',...sample},{tier:'fast',...sample}]}}}]});
  assert.equal(data.totals.costUSD,2.46);
  assert.equal(data.totals.fastExtraUSD,.82);
  assert.equal(data.totals.ccusageUSD,1.64);
  assert.deepEqual(data.rows[0].models[0].tiers.map(t=>t.costUSD),[.82,1.64]);
});

test('legacy token_count without speed still recovers long context and ignores repeated totals',async t=>{
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'studio-legacy-'));
  t.after(()=>fs.rm(home,{recursive:true,force:true}));
  const dir=path.join(home,'archived_sessions');
  await fs.mkdir(dir);
  const line=(type,payload)=>JSON.stringify({timestamp:'2026-12-25T03:00:00Z',type,payload})+'\n';
  const usage={input_tokens:300000,output_tokens:1000,total_tokens:301000};
  const event=line('event_msg',{type:'token_count',info:{last_token_usage:usage,total_token_usage:usage}});
  await fs.writeFile(path.join(dir,'rollout-log-'+randomUUID()+'.jsonl'),line('turn_context',{model:name})+event+event);
  const result=await withContext(report(null,{inputTokens:300000,outputTokens:1000}),home);
  assert.equal(result.totals.costUSD,4.86);
  assert.equal(result.totals.longExtraUSD,2.42);
  assert.equal(result.rows[0].estimated,true);
});

test('only individual requests above 272k get long pricing, including cached input, never counted twice',async t=>{
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'studio-prices-'));
  t.after(()=>fs.rm(home,{recursive:true,force:true}));
  const dir=path.join(home,'sessions');
  await fs.mkdir(dir);
  const file=path.join(dir,'rollout-log-'+randomUUID()+'.jsonl');
  const line=(type,payload)=>JSON.stringify({timestamp:'2026-12-24T16:05:00Z',type,payload})+'\n';
  let text=line('turn_context',{model:name})+line('event_msg',{type:'thread_settings_applied',thread_settings:{service_tier:'priority'}});
  for(const input_tokens of [272000,272001]){
    const usage={input_tokens,cached_input_tokens:200000,output_tokens:1000};
    text+=line('response_item',{message:'private'.repeat(50000)})+
      line('token_usage_record',{model:name,usage})+
      line('event_msg',{type:'token_count',info:{last_token_usage:usage}});
  }
  await fs.writeFile(file,text);
  const counts={inputTokens:144001,cacheReadTokens:400000,outputTokens:2000};
  const s=snapshot(await withContext(report('fast',counts),home));
  const short=.576+.08+.04,long=1.152016+.16+.06;
  assert.ok(Math.abs(s.totals.costUSD-2*(short+long))<1e-9);
  assert.equal(s.totals.fastExtraUSD,2.068016);
  assert.equal(s.totals.longExtraUSD,.676008);
  assert.equal(s.rows[0].models[0].longTokens,273001);
  assert.equal(s.rows[0].estimated,false);
  assert.deepEqual(validSnapshot(s),s);
  assert.doesNotMatch(JSON.stringify(s),/private|rollout-log/);
  const mismatch=await withContext(report('fast',{...counts,outputTokens:2001}),home);
  assert.equal(mismatch.totals.longExtraUSD,0);
  assert.equal(mismatch.rows[0].estimated,true);
});
