import {spawn} from 'node:child_process';
import {normalizeReport} from './model.mjs';
export function run(file,args,{cwd,timeout=180000,env={},maxBytes=32*1024*1024}={}){
  return new Promise((resolve,reject)=>{
    const child=spawn(file,args,{cwd,env:{...process.env,...env},windowsHide:true,stdio:['ignore','pipe','pipe']});
    let out='',err='',bytes=0,forced=null;
    const timer=setTimeout(()=>{forced='命令超时';child.kill()},timeout);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data',d=>{bytes+=Buffer.byteLength(d);if(bytes>maxBytes){forced='命令输出超出安全上限';child.kill()}else out+=d});
    child.stderr.on('data',d=>{if(err.length<16000)err+=d});
    child.on('error',e=>{clearTimeout(timer);reject(e)});
    child.on('close',code=>{clearTimeout(timer);if(forced||code!==0)reject(Error((forced||'命令失败 ('+code+')')+'\n'+err.slice(-4000)));else resolve(out)});
  });
}
const TZ='Asia/Shanghai';
export async function collect(allowDownload){
  // npm's offline flag forbids downloading new packages. ccusage's offline flag avoids pricing refresh and telemetry.
  const args=[...(allowDownload?[]:['--offline']),'--yes','ccusage@latest','codex','daily','--json','--offline','--timezone',TZ];
  const opts={env:{CCUSAGE_TELEMETRY_DISABLED:'1',DO_NOT_TRACK:'1'},timeout:180000};
  const out=process.platform==='win32'?await run(process.env.ComSpec||'cmd.exe',['/d','/s','/c','npx '+args.join(' ')],opts):await run('npx',args,opts);
  return normalizeReport(JSON.parse(out));
}
