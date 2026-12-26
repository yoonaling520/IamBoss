import {Worker, parentPort, workerData} from 'node:worker_threads';
import {existsSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';

// Desktop stores some ChatGPT tasks outside Codex rollouts. Never infer
// activity from the recent-conversation list or read accounts/message bodies.
const query = `
  SELECT c.thread_id AS id, substr(c.display_title,1,160) AS title,
         a.observed_at_ms AS observed, c.source_updated_at AS updated,
         c.chatgpt_async_status AS status
  FROM local_thread_catalog c
  LEFT JOIN active_chat_turns a ON a.thread_id=c.thread_id
  WHERE c.source_kind='chatgpt' AND NOT c.missing_candidate
    AND (a.observed_at_ms IS NOT NULL OR c.chatgpt_async_status=3)`;

// Isolate synchronous SQLite calls from the HTTP server. Close after each
// snapshot so a desktop restart or database replacement is picked up.
if (parentPort && workerData?.studioDesktop) {
  const {DatabaseSync} = await import('node:sqlite');
  parentPort.on('message', () => {
    let db, rows = null;
    try {
      db = new DatabaseSync(workerData.file,{readOnly:true});
      db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF;');
      rows = db.prepare(query).all();
    } catch { /* optional database missing, locked, or schema changed */ }
    finally { db?.close(); }
    parentPort.postMessage(rows);
  });
}

export function createDesktopReader(home) {
  const file = path.join(home,'sqlite','codex.db');
  const [major,minor] = process.versions.node.split('.').map(Number);
  const supported = major>22 || (major===22 && minor>=12);
  const flag = major===22 && minor===12 || major===23 && minor<6;
  let worker;
  return async () => {
    if (!existsSync(file)) return {state:'absent',rows:[]};
    if (!supported) return {state:'unsupported',rows:[]};
    try {
      worker ??= new Worker(new URL(import.meta.url),{
        workerData:{studioDesktop:true,file},execArgv:flag?['--experimental-sqlite']:[]
      });
      const current = worker;
      return await new Promise(resolve=>{
        const fail=()=>{
          worker=undefined;
          current.terminate();
          finish(null);
        };
        const finish=rows=>{
          clearTimeout(timer);
          current.off('error',fail).off('exit',fail).off('message',finish);
          current.unref();
          resolve({state:rows?'ready':'unavailable',rows:rows||[]});
        };
        const timer=setTimeout(fail,1200);
        current.ref();
        current.once('error',fail).once('exit',fail).once('message',finish);
        current.postMessage('poll');
      });
    } catch { return {state:'unavailable',rows:[]}; }
  };
}

// Windows can expose a Working badge before a chat has a local database row.
// Only poll on a live dashboard request and never inspect the host desktop
// when running with a separate CODEX_HOME (e.g. a test or portable sandbox).
export function createSidebarReader(home) {
  const absent={state:'absent',titles:[]}, unavailable={state:'unavailable',titles:[]};
  if(process.platform!=='win32'||path.resolve(home)!==path.join(os.homedir(),'.codex'))
    return async()=>absent;
  const shell=path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe');
  const script=fileURLToPath(new URL('./sidebar.ps1',import.meta.url));
  let child, idle;
  function start(){
    const proc=spawn(shell,['-NoLogo','-NoProfile','-NonInteractive','-File',script],
      {stdio:['pipe','pipe','ignore'],windowsHide:true});
    const fail=()=>{
      if(child===proc)child=null;
      proc.reply?.(unavailable);
    };
    proc.on('error',fail).on('exit',fail);
    proc.stdin.on('error',fail);
    createInterface({input:proc.stdout}).on('line',line=>{
      try{
        const result=JSON.parse(line);
        if(Array.isArray(result.titles))proc.reply?.(result);
      }catch{ /* ignore non-JSON runtime warnings */ }
    });
    return proc;
  }
  return async()=>{
    clearTimeout(idle);
    const cold=!child;
    const proc=child??=start();
    return new Promise(resolve=>{
      const timer=setTimeout(()=>{
        proc.kill();
        child=null;
        proc.reply?.(unavailable);
      },cold?4500:1300);
      proc.reply=result=>{
        clearTimeout(timer);
        proc.reply=null;
        idle=setTimeout(()=>{if(child===proc){child=null;proc.stdin.end()}},15000);
        idle.unref();
        resolve(result);
      };
      proc.stdin.write('poll\n');
    });
  };
}
