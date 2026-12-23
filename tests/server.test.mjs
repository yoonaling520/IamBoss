import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createInterface} from 'node:readline';

test('isolated dashboard: access checks, settings, import and stop', {timeout:20000}, async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'iamboss-web-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  for(const folder of ['src','public']){
    await fs.cp(new URL('../'+folder+'/',import.meta.url),path.join(dir,folder),{recursive:true});
  }
  const child=spawn(process.execPath,['src/server.mjs','--no-open'],{cwd:dir,windowsHide:true});
  const closed=once(child,'close');
  t.after(async()=>{if(child.exitCode===null)child.kill();await closed});
  const lines=createInterface({input:child.stdout});
  const [first]=await once(lines,'line');
  const url=first.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const html=await (await fetch(url)).text();
  const token=html.match(/name="ledger-token" content="([a-f0-9]+)"/)[1];
  const headers={'X-Ledger-Token':token,Origin:url,'Content-Type':'application/json'};
  const post=(name,data,origin=url)=>fetch(url+'/api/'+name,{
    method:'POST',headers:{...headers,Origin:origin},body:JSON.stringify(data)
  });
  assert.equal((await fetch(url+'/api/state')).status,403);
  assert.equal((await post('stop',{},'https://example.com')).status,403);
  assert.equal((await fetch(url+'/app.js')).status,200);
  assert.equal((await fetch(url+'/style.css')).status,200);
  const remote='git@github.com:example/usage.git';
  assert.equal((await (await post('settings',{remote})).json()).error.includes('私有仓库'),true);
  const label='测试设备';
  const saved=await (await post('settings',{label})).json();
  assert.equal(saved.settings.label,label);
  assert.equal(saved.busy,false);
  const report={daily:[{date:'2026-12-23',outputTokens:5,prompt:'private'}]};
  const imported=await (await post('import',{report})).json();
  assert.equal(imported.snapshots[0].totals.totalTokens,5);
  assert.equal(imported.snapshots[0].rows[0].prompt,undefined);
  const bad=await post('import',{report:{daily:[{date:'2026-13-01'}]}});
  assert.equal(bad.ok,false);
  const state=await (await fetch(url+'/api/state',{headers})).json();
  assert.deepEqual(state.snapshots,imported.snapshots);
  assert.equal((await post('stop',{})).ok,true);
  assert.equal((await closed)[0],0);
});
