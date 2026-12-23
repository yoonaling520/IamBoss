import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {collect} from './collector.mjs';
import {normalizeReport,validSnapshot,mergeSnapshots} from './model.mjs';
import {validateRemote,syncSnapshots} from './sync.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),data=path.join(root,'data');
await fs.mkdir(data,{recursive:true});
const read=async(name,fallback)=>{try{return JSON.parse(await fs.readFile(path.join(data,name),'utf8'))}catch(e){if(e.code==='ENOENT')return fallback;throw e}};
const write=async(name,v)=>{const f=path.join(data,name),tmp=f+'.tmp';await fs.writeFile(tmp,JSON.stringify(v,null,2));await fs.rename(tmp,f)};
let settings=await read('settings.json',null);
if(!settings){settings={deviceId:randomUUID(),label:os.platform()==='darwin'?'Mac':os.platform()==='win32'?'Windows':'Local device',remote:'',autoSync:false,allowDownload:false};await write('settings.json',settings)}
let local=await read('local.json',null),remote=await read('peers.json',[]),busy=false,lastSync=await read('sync-status.json',null);
const secret=randomBytes(24).toString('hex');
let addr;
function state(){return {settings,localId:settings.deviceId,snapshots:mergeSnapshots(local,remote),lastSync,busy,dataPath:data}}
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
async function sync(){if(!settings.remote)return;try{remote=await syncSnapshots(data,settings.remote,local);await write('peers.json',remote);lastSync={ok:true,at:new Date().toISOString(),message:'同步完成'};await write('sync-status.json',lastSync)}catch(e){lastSync={ok:false,at:new Date().toISOString(),message:e.message};await write('sync-status.json',lastSync);throw e}}
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  if(req.headers.host!==addr){res.writeHead(403);res.end();return}
  try{
    const url=new URL(req.url,'http://'+addr);
    if(req.method==='GET'&&url.pathname==='/'){
      const html=(await fs.readFile(path.join(root,'public','index.html'),'utf8')).replace('__TOKEN__',secret);
      res.writeHead(200,{'Content-Type':mime['.html'],'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",'X-Content-Type-Options':'nosniff'});res.end(html);return
    }
    if(req.method==='GET'&&['/app.js','/style.css'].includes(url.pathname)){const p=path.join(root,'public',url.pathname.slice(1));res.writeHead(200,{'Content-Type':mime[path.extname(p)],'X-Content-Type-Options':'nosniff'});res.end(await fs.readFile(p));return}
    if(req.headers['x-ledger-token']!==secret){response(res,{error:'Unauthorized'},403);return}
    if(req.method==='GET'&&url.pathname==='/api/state'){response(res,state());return}
    if(req.method!=='POST'||req.headers.origin!=='http://'+addr){response(res,{error:'Request denied'},403);return}
    if(busy){response(res,{error:'已有操作正在运行'},409);return}
    busy=true;
    try{
      const b=await body(req);
      if(url.pathname==='/api/settings'){
        const newRemote=validateRemote(b.remote);
        if(newRemote&&b.confirmPrivate!==true)throw Error('请确认仓库是你控制的私有仓库。');
        const next={...settings,label:String(b.label||'').trim().slice(0,60)||'Device',remote:newRemote,autoSync:!!b.autoSync&&!!newRemote,allowDownload:!!b.allowDownload};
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
server.listen(0,'127.0.0.1',()=>{
  addr='127.0.0.1:'+server.address().port;
  const url='http://'+addr;
  console.log('IamBoss listening at '+url+'\nData: '+data+'\nClose with Ctrl+C or the dashboard stop button.');
  if(!process.argv.includes('--no-open')){
    const child=process.platform==='win32'?spawn('cmd.exe',['/d','/s','/c','start','""',url],{windowsHide:true}):spawn(process.platform==='darwin'?'open':'xdg-open',[url],{stdio:'ignore',detached:true});child.on('error',()=>{});child.unref();
  }
});
