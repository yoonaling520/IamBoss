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
  await fs.copyFile(new URL('../package.json',import.meta.url),path.join(dir,'package.json'));
  for(const folder of ['src','public']){
    await fs.cp(new URL('../'+folder+'/',import.meta.url),path.join(dir,folder),{recursive:true});
  }
  const child=spawn(process.execPath,['src/server.mjs','--no-open'],{cwd:dir,windowsHide:true,env:{...process.env,CODEX_HOME:dir}});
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
  assert.equal((await fetch(url+'/api/presence')).status,403);
  assert.equal((await fetch(url+'/api/worktime')).status,403);
  assert.equal((await fetch(url+'/api/worktime?preview=fake')).status,403);
  const hours=await fetch(url+'/api/worktime',{headers});
  assert.equal(hours.headers.get('cache-control'),'no-store');
  assert.deepEqual((await hours.json()).tasks,[]);
  assert.equal((await (await fetch(url+'/api/presence',{headers})).json()).available,false);
  assert.equal((await fetch(url+'/studio/presence.js')).status,200);
  assert.equal((await post('stop',{},'https://example.com')).status,403);
  assert.match(html,/<html lang="zh-CN" data-theme="light">/);
  const display={language:'en',theme:'dark'};
  assert.equal((await post('display',display,'https://example.com')).status,403);
  assert.equal((await post('display',{...display,theme:'unknown'})).status,400);
  assert.equal((await post('display',{...display,language:'unknown'})).status,400);
  assert.equal((await post('display',{...display,remote:'ignore'})).status,200);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'data','display.json'),'utf8')),display);
  assert.match(await (await fetch(url)).text(),/<html lang="en" data-theme="dark">/);
  assert.equal((await fetch(url+'/app.js')).status,200);
  assert.equal((await fetch(url+'/style.css')).status,200);
  for(const file of ['i18n.js','chart.js','studio/scene.js','studio/worktime.js','studio/state-machine.js','studio/renderer.js','studio/room.js','studio/events.js','studio/sprites.js']){
    const result=await fetch(url+'/'+file);
    assert.match(result.headers.get('content-type'),/^text\/javascript/);
  }
  for(const item of ['brand/house','studio/furniture','studio/poses','studio/motion','studio/walk','studio/city','studio/cat','studio/staff']){
    const result=await fetch(url+'/assets/'+item+'.png');
    assert.equal(result.headers.get('content-type'),'image/png');
    assert.ok((await result.arrayBuffer()).byteLength>1024);
  }
  for(const file of ['data/display.json','data/settings.json','src/server.mjs','assets/%2e%2e/data/local.json']){
    assert.equal((await fetch(url+'/'+file)).status,403);
  }
  const remote='git@github.com:example/usage.git';
  assert.equal((await (await post('settings',{remote})).json()).error.includes('私有仓库'),true);
  assert.equal((await post('settings',{syncHours:true})).ok,false);
  const optIn=await (await post('settings',{label:'test',remote,confirmPrivate:true,syncHours:true})).json();
  assert.equal(optIn.settings.syncHours,true);
  assert.equal((await post('settings',{remote:'git@github.com:yoonaling520/IamBoss.git',confirmPrivate:true})).ok,false);
  const label='测试设备';
  const saved=await (await post('settings',{label})).json();
  assert.equal(saved.settings.label,label);
  assert.equal(saved.settings.syncHours,false);
  assert.equal(saved.busy,false);
  const report={daily:[{date:'2026-12-23',outputTokens:5,prompt:'private'}]};
  const imported=await (await post('import',{report})).json();
  assert.equal(imported.snapshots[0].totals.totalTokens,5);
  assert.equal(imported.snapshots[0].rows[0].prompt,undefined);
  const bad=await post('import',{report:{daily:[{date:'2026-13-01'}]}});
  assert.equal(bad.ok,false);
  const state=await (await fetch(url+'/api/state',{headers})).json();
  assert.deepEqual(state.snapshots,imported.snapshots);
  assert.equal(state.collector.kind,'npx');
  assert.equal((await post('stop',{})).ok,true);
  assert.equal((await closed)[0],0);

  // Preferences follow the application across launches, even on a new port.
  const restarted=spawn(process.execPath,['src/server.mjs','--setup','--no-open'],{cwd:dir,windowsHide:true,env:{...process.env,CODEX_HOME:dir}});
  const exited=once(restarted,'close');
  t.after(async()=>{if(restarted.exitCode===null)restarted.kill();await exited});
  const output=createInterface({input:restarted.stdout})[Symbol.asyncIterator]();
  const {value:next}=await output.next();
  const {value:setup}=await output.next();
  assert.match(setup,/^IAMBOSS_SETUP /);
  assert.equal(JSON.parse(setup.slice('IAMBOSS_SETUP '.length)).scan,'preserved');
  assert.ok(!setup.includes(label));
  assert.equal(JSON.parse(await fs.readFile(path.join(dir,'data','local.json'),'utf8')).totals.totalTokens,5);
  const nextUrl=next.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  assert.match(await (await fetch(nextUrl)).text(),/<html lang="en" data-theme="dark">/);
  restarted.kill();
  await exited;
});
