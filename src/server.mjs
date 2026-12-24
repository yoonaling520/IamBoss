import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {collect,collectorInfo} from './collector.mjs';
import {createPresence} from './presence.mjs';
import {createWorktime,hoursSnapshot,mergeHours,validHoursSnapshot} from './worktime.mjs';
const presence=createPresence(),worktime=createWorktime();
import {normalizeReport,validSnapshot,mergeSnapshots} from './model.mjs';
import {validateRemote,syncDeviceData} from './sync.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),data=path.join(root,'data');
await fs.mkdir(data,{recursive:true});
const read=async(name,fallback)=>{try{return JSON.parse(await fs.readFile(path.join(data,name),'utf8'))}catch(e){if(e.code==='ENOENT')return fallback;throw e}};
const write=async(name,v)=>{const f=path.join(data,name),tmp=f+'.tmp';await fs.writeFile(tmp,JSON.stringify(v,null,2));await fs.rename(tmp,f)};
// The random port changes the browser origin on every launch. Keep display
// preferences on this device, independent of both Git and the settings form.
const validDisplay=p=>['zh-CN','en'].includes(p?.language)&&['light','dark'].includes(p?.theme);
let display=await read('display.json',null).catch(error=>{
  if(error instanceof SyntaxError)return null;
  throw error;
});
if(!validDisplay(display))display={language:'zh-CN',theme:'light'};
let displayWrite=Promise.resolve();
let settings=await read('settings.json',null);
if(!settings){settings={deviceId:randomUUID(),label:os.platform()==='darwin'?'Mac':os.platform()==='win32'?'Windows':'Local device',remote:'',autoSync:false,allowDownload:false};await write('settings.json',settings)}
let local=await read('local.json',null),remote=await read('peers.json',[]),busy=false,lastSync=await read('sync-status.json',null);
let timePeers=settings.syncHours?(await read('hours-peers.json',[])).map(validHoursSnapshot):[];
const secret=randomBytes(24).toString('hex');
let addr;
function state(){return {collector:collectorInfo(),settings,localId:settings.deviceId,snapshots:mergeSnapshots(local,remote),lastSync,busy,dataPath:data}}
function response(res,data,status=200){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
async function body(req){
  const chunks=[];
  let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>32*1024*1024)throw Error('文件过大');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
}
async function saveReport(report){
  const next=validSnapshot({schema:1,deviceId:settings.deviceId,label:settings.label,platform:os.platform(),updatedAt:new Date().toISOString(),...report});
  await write('local.json',next);
  local=next;
}
async function sync(){
  if(!settings.remote)return;
  try{
    validateRemote(settings.remote);
    const hours=settings.syncHours?hoursSnapshot(settings,await worktime()):null;
    const result=await syncDeviceData(data,settings.remote,local,hours);
    remote=result.usage;
    timePeers=result.worktime;
    await write('peers.json',remote);
    if(hours)await write('hours-peers.json',timePeers);
    lastSync={ok:true,at:new Date().toISOString(),message:'同步完成'};
  }catch(e){
    lastSync={ok:false,at:new Date().toISOString(),message:e.message};
    throw e;
  }finally{await write('sync-status.json',lastSync)}
}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png'};
// Only ship the dashboard bundle. In particular, never serve the sibling data directory.
const assets=new Set([
  '/studio/presence.js','/studio/presence.css','/studio/worktime.js',
  '/app.js','/chart.js','/i18n.js','/style.css','/assets/brand/house.png',
  ...['scene','state-machine','renderer','events','sprites','room'].map(name=>'/studio/'+name+'.js'),
  ...['staff','poses','motion','cat','furniture','city','walk'].map(name=>'/assets/studio/'+name+'.png')
]);
const server=http.createServer(async(req,res)=>{
  if(req.headers.host!==addr){res.writeHead(403);res.end();return}
  try{
    const url=new URL(req.url,'http://'+addr);
    if(req.method==='GET'&&url.pathname==='/'){
      const html=(await fs.readFile(path.join(root,'public','index.html'),'utf8'))
        .replace('__TOKEN__',secret).replace('__LANGUAGE__',display.language).replace('__THEME__',display.theme);
      res.writeHead(200,{'Content-Type':mime['.html'],'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",'X-Content-Type-Options':'nosniff'});res.end(html);return
    }
    if(req.method==='GET'&&assets.has(url.pathname)){
      const p=path.join(root,'public',url.pathname.slice(1));
      const content=await fs.readFile(p);
      res.writeHead(200,{'Content-Type':mime[path.extname(p)],'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});
      res.end(content);
      return;
    }
    if(req.headers['x-ledger-token']!==secret){response(res,{error:'Unauthorized'},403);return}
    if(req.method==='GET'&&url.pathname==='/api/worktime'){
      const preview=url.searchParams.get('preview');
      const result=await worktime(preview);
      response(res,preview===null?mergeHours(result,settings,timePeers):result);return
    }
    if(req.method==='GET'&&url.pathname==='/api/presence'){response(res,await presence());return}
    if(req.method==='GET'&&url.pathname==='/api/state'){response(res,state());return}
    if(req.method!=='POST'||req.headers.origin!=='http://'+addr){response(res,{error:'Request denied'},403);return}
    if(url.pathname==='/api/display'){
      const next=await body(req);
      if(!validDisplay(next))return response(res,{error:'Invalid display preferences'},400);
      const {language,theme}=next;
      displayWrite=displayWrite.catch(()=>{}).then(async()=>{
        await write('display.json',{language,theme});
        display={language,theme};
      });
      await displayWrite;
      return response(res,{ok:true});
    }
    if(busy){response(res,{error:'已有操作正在运行'},409);return}
    busy=true;
    try{
      const b=await body(req);
      if(url.pathname==='/api/settings'){
        const newRemote=validateRemote(b.remote);
        if(b.syncHours&&!newRemote)throw Error('请先配置私有仓库。');
        if(newRemote&&b.confirmPrivate!==true)throw Error('请确认仓库是你控制的私有仓库。');
        const next={...settings,label:String(b.label||'').trim().slice(0,60)||'Device',remote:newRemote,syncHours:!!b.syncHours&&!!newRemote,autoSync:!!b.autoSync&&!!newRemote,allowDownload:!!b.allowDownload};
        if(newRemote!==settings.remote||!next.syncHours){
          await write('hours-peers.json',[]);
          timePeers=[];
        }
        if(newRemote!==settings.remote){
          await write('peers.json',[]);
          await write('sync-status.json',null);
          remote=[];
          lastSync=null;
        }
        await write('settings.json',next);
        settings=next;
        if(local){local={...local,label:settings.label};await write('local.json',local)}
      }else if(url.pathname==='/api/scan'){
        await saveReport(await collect(settings.allowDownload));
        if(settings.autoSync){try{await sync()}catch{/* local scan succeeded; status records sync error */}}
      }else if(url.pathname==='/api/import'){
        await saveReport(normalizeReport(b.report));
        if(settings.autoSync){try{await sync()}catch{}}
      }else if(url.pathname==='/api/sync'){await sync()}
      else if(url.pathname==='/api/stop'){response(res,{ok:true});setTimeout(()=>server.close(()=>process.exit(0)),100);setTimeout(()=>process.exit(0),1500);return}
      else{response(res,{error:'Not found'},404);return}
      response(res,{...state(),busy:false})
    }finally{busy=false}
  }catch(e){response(res,{error:e.message},500)}
});
// Optional one-command onboarding. Never refresh an existing snapshot, fetch
// a package or use Git as a side effect of an agent checking an installation.
async function initialize(){
  const collector=collectorInfo();
  if(local || remote.length || settings.remote || settings.autoSync)return {collector,scan:'preserved'};
  if(collector.kind==='npx')return {collector,scan:'missing-dependency'};
  try{
    const report=await collect(false);
    if(!report.rows.length)return {collector,scan:'no-logs'};
    await saveReport(report);
    return {collector,scan:'imported'};
  }catch{
    return {collector,scan:'failed'};
  }
}
const setup=process.argv.includes('--setup')?await initialize():null;
server.listen(0,'127.0.0.1',()=>{
  addr='127.0.0.1:'+server.address().port;
  const url='http://'+addr;
  console.log('IamBoss listening at '+url);
  if(setup)console.log('IAMBOSS_SETUP '+JSON.stringify({url,...setup}));
  else console.log('Data: '+data);
  console.log('Close with Ctrl+C or the dashboard stop button.');
  if(!process.argv.includes('--no-open')){
    const child=process.platform==='win32'?spawn('cmd.exe',['/d','/s','/c','start','""',url],{windowsHide:true}):spawn(process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore',detached:true});child.on('error',()=>{});child.unref();
  }
});
