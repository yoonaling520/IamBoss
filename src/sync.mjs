import path from 'node:path';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {run} from './collector.mjs';
import {validHoursSnapshot} from './worktime.mjs';
import {validSnapshot} from './model.mjs';
export function validateRemote(v){
  const value=String(v||'').trim();
  if(!value)return '';
  if(!/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\.git)?\/?$/.test(value))throw Error('请输入 GitHub SSH 或 HTTPS 仓库地址，不要在 URL 内嵌令牌。');
  if(/[:\/]yoonaling520\/iamboss(?:\.git)?\/?$/i.test(value))throw Error('请勿将数据同步到公开的代码仓库。');
  return value;
}
const git=(cwd,args)=>run('git',['-c','user.name=IamBoss','-c','user.email=iamboss@local.invalid',...args],{cwd,timeout:90000,env:{GIT_TERMINAL_PROMPT:'0'}});
async function exists(p){try{await fs.access(p);return true}catch{return false}}

async function updateBranch(repo){
  // A failed first push can leave an upstream configured before the remote branch exists.
  await git(repo,['fetch','origin']);
  const branch=(await git(repo,['symbolic-ref','--short','HEAD'])).trim();
  const ref='refs/remotes/origin/'+branch;
  const refs=(await git(repo,['for-each-ref','--format=%(refname)','refs/remotes/origin','refs/heads'])).trim().split(/\r?\n/);
  const hasHead=refs.includes('refs/heads/'+branch);
  if(refs.includes(ref)){
    await git(repo,hasHead?['rebase',ref]:['merge','--ff-only',ref]);
  }else if(refs.some(r=>r.startsWith('refs/remotes/origin/'))){
    throw Error('远端分支与本机不匹配，请检查 data/sync-repo。');
  }else if(branch!=='main' && !hasHead){
    await git(repo,['branch','-m','main']);
  }
}

async function commitSnapshot(repo, snapshot, folder, validate){
  const safe=validate(snapshot);
  const file=folder+'/'+safe.deviceId+'.json';
  const dest=path.join(repo,file);
  let previous=null;
  try{
    const stat=await fs.lstat(dest);
    if(!stat.isFile()||stat.size>32*1024*1024)throw Error('本机快照路径异常，已停止同步。');
    previous=await fs.readFile(dest);
    const old=validate(JSON.parse(previous));
    if(old.deviceId!==safe.deviceId)throw Error('快照设备 ID 与文件名不匹配。');
    if(Date.parse(old.updatedAt)>Date.parse(safe.updatedAt))return;
    if(folder==='iamboss-hours'&&old.label===safe.label&&JSON.stringify(old.tasks)===JSON.stringify(safe.tasks))return;
  }catch(e){if(e.code!=='ENOENT')throw e}
  const bytes=Buffer.from(JSON.stringify(safe,null,2)+'\n');
  if(previous?.equals(bytes))return;
  const tmp=dest+'.'+randomUUID()+'.tmp';
  await fs.writeFile(tmp,bytes,{flag:'wx'});
  try{await fs.rename(tmp,dest)}finally{await fs.rm(tmp,{force:true})}
  try{
    await git(repo,['add','--',file]);
    if((await git(repo,['diff','--cached','--name-only','--',file])).trim()){
      await git(repo,['commit','-m','Update device metrics snapshot','--',file]);
    }
  }catch(error){
    // Roll back only the file we just wrote. Leave concurrent edits untouched.
    if((await fs.readFile(dest)).equals(bytes)){
      await git(repo,['reset','-q','--',file]);
      if(previous)await fs.writeFile(dest,previous);
      else await fs.unlink(dest);
    }
    throw error;
  }
}
export async function syncSnapshots(root,remote,snapshot){
  return (await syncDeviceData(root,remote,snapshot,null)).usage;
}
export async function syncDeviceData(root,remote,snapshot,hours){
  if(!remote)throw Error('尚未配置专用私有仓库。');
  const repo=path.join(root,'sync-repo');
  if(!await exists(path.join(repo,'.git'))){
    if(await exists(repo))throw Error('同步目录已存在但不是 Git 仓库，请检查 data/sync-repo。');
    await git(root,['clone','--',remote,repo]);
  }else{
    const existing=(await git(repo,['remote','get-url','origin'])).trim();
    if(existing!==remote)throw Error('同步仓库地址与原地址不同。为保护旧数据，请先备份并重命名 data/sync-repo，再切换仓库。')
  }
  // Dedicated repo: don't overwrite unrelated user edits.
  const dirty=(await git(repo,['status','--porcelain'])).trim();
  if(dirty)throw Error('同步仓库存在未提交修改，请在 data/sync-repo 中检查后重试。');
  await updateBranch(repo);
  const sets=[['iamboss-devices',snapshot,validSnapshot]];
  if(hours)sets.push(['iamboss-hours',hours,validHoursSnapshot]);
  for(const [folder,value,validate] of sets){
    const dir=path.join(repo,folder);
    await fs.mkdir(dir,{recursive:true});
    if(!(await fs.lstat(dir)).isDirectory())throw Error('设备目录必须是普通目录，不能使用链接。');
    if(value)await commitSnapshot(repo,value,folder,validate);
  }
  if(snapshot||hours)await git(repo,['push','-u','origin','HEAD']);
  const [usage,worktime=[]]=await Promise.all(sets.map(([folder,,validate])=>readSnapshots(path.join(repo,folder),validate)));
  return {usage,worktime};
}
async function readSnapshots(dir,validate){
  const results=[];
  for(const name of await fs.readdir(dir)){
    if(!/^[0-9a-f-]{36}\.json$/i.test(name))continue;
    const p=path.join(dir,name),st=await fs.lstat(p);
    if(!st.isFile()||st.size>32*1024*1024)continue;
    try{const s=validate(JSON.parse(await fs.readFile(p,'utf8')));if(name===s.deviceId+'.json')results.push(s)}catch{/* ignore malformed peer files */}
  }
  return results;
}
