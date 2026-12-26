import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {normalizeReport} from './model.mjs';
import {withContext} from './context.mjs';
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
const {dependencies}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
const version=dependencies.ccusage;
const windows=process.platform==='win32';
const exe=windows?'ccusage.exe':'ccusage';
const target=process.platform+'-'+process.arch;
const pathFor=path=>fileURLToPath(new URL('../'+path,import.meta.url));

function installed(){
  const bundled=pathFor('runtime/'+exe);
  if(existsSync(bundled))return {kind:'bundled',file:bundled,version};
  const dir='node_modules/@ccusage/ccusage-'+target;
  const file=pathFor(dir+'/bin/'+exe);
  if(existsSync(file)&&JSON.parse(readFileSync(pathFor(dir+'/package.json'),'utf8')).version===version){
    return {kind:'project',file,version};
  }
  return {kind:'npx',version};
}

export function collectorInfo(){
  const {kind,version}=installed();
  return {kind,version};
}

export async function collect(allowDownload=false,home=process.env.CODEX_HOME){
  const {file}=installed();
  const args=['codex','daily','--json','--offline','--timezone','Asia/Shanghai'];
  const opts={env:{CCUSAGE_TELEMETRY_DISABLED:'1',DO_NOT_TRACK:'1'},timeout:180000};
  if(home)opts.env.CODEX_HOME=home;
  let out;
  if(file){
    // Portable releases and npm installs run the same native CLI without a shell.
    out=await run(file,args,opts);
  }else{
    // Preserve the offline npm-cache path for older source checkouts.
    const cmd=[...(allowDownload?[]:['--offline']),'--yes','--ignore-scripts','ccusage@'+version,...args];
    out=windows?await run(process.env.ComSpec||'cmd.exe',['/d','/s','/c','npx '+cmd.join(' ')],opts):await run('npx',cmd,opts);
  }
  return withContext(normalizeReport(JSON.parse(out)),home);
}
