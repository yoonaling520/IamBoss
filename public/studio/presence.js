import {t} from '../i18n.js';
import {names} from './state-machine.js';

const $ = id => document.getElementById(id);
const chat = task => task?.source==='chatgpt';
const url = task => chat(task) ? null : 'codex://threads/' + encodeURIComponent(task.id);
const description = task => chat(task)
  ? t(task.signal==='sidebar'?'桌面侧栏显示工作中，未计入 Codex 工时':'桌面端报告后台活动，未计入 Codex 工时')
  : task.summary || t('任务进行中');
const ids = ['a','b','c'];
const clock = new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});

export function assignSession(worker, session, time) {
  const key = session ? 'codex:'+session.id+':'+session.started : null;
  worker.session = session;
  const task = worker.task;
  if (worker.pending?.e.taskId.startsWith('codex:') && worker.pending.e.taskId !== key)
    worker.pending = null;
  if (task?.taskId.startsWith('codex:') && task.taskId !== key && !task.ending) {
    worker.event({taskId:task.taskId,status:'finish'},time);
  }
  if (!session || worker.pending?.e.taskId === key) return;
  if (task?.taskId !== key)
    worker.event({taskId:key,status:'start',title:session.title},time);
  if (worker.task?.taskId === key && worker.task.status === 'analyze')
    worker.event({taskId:key,status:'code'},time);
}

export function connectPresence(read, sync, selected, isolated=()=>false) {
  const tip = $('sessionTip'), detail = $('liveDetail'), status = $('presenceStatus');
  const tasks = new Map();
  let anchor, latest, inFlight = false;

  function hide() {
    anchor?.removeAttribute('aria-describedby');
    anchor = null;
    tip.hidden = true;
  }

  function preview(button) {
    const id = button.dataset.person;
    const task = tasks.get(id);
    if (!task || $('room').hidden) return hide();
    anchor = button;
    button.setAttribute('aria-describedby',tip.id);
    tip.querySelector('small').textContent = t(names[id])+(chat(task)?' · ChatGPT':' · Codex · '+t('{0} 开始',clock.format(task.started)));
    tip.querySelector('strong').textContent = task.title;
    tip.querySelector('p').textContent = description(task);
    tip.querySelector('span').hidden = !url(task);
    tip.hidden = false;
    const box = button.getBoundingClientRect();
    const left = (box.left+box.right-tip.offsetWidth)/2;
    const top = box.top-tip.offsetHeight-10;
    tip.style.left = Math.max(10,Math.min(left,innerWidth-tip.offsetWidth-10))+'px';
    tip.style.top = Math.max(8,top>=8 ? top : Math.min(box.bottom+8,innerHeight-tip.offsetHeight-8))+'px';
  }

  function updateDetail() {
    const task = tasks.get(selected());
    detail.hidden = !task;
    const link = detail.querySelector('a');
    detail.querySelector('p').textContent = task ? description(task) : '';
    const href=task && url(task);
    link.hidden=!href;
    if(href)link.href=href;
    else link.removeAttribute('href');
  }

  for (const button of document.querySelectorAll('#stage [data-person],#crew [data-person]')) {
    const id = button.dataset.person;
    let first;
    button.addEventListener('pointerenter',()=>preview(button));
    button.addEventListener('pointerleave',hide);
    button.addEventListener('focus',()=>preview(button));
    button.addEventListener('blur',hide);
    button.addEventListener('click',event=>{
      if (event.detail === 1) first = tasks.get(id)?.id;
      hide();
      queueMicrotask(updateDetail);
    });
    button.addEventListener('dblclick',()=>{
      const task = tasks.get(id);
      if (!task || first !== task.id || !url(task)) return;
      // Keep navigation inside the user gesture. Never launch an arbitrary URL from a log.
      const link = document.createElement('a');
      link.href = url(task);
      link.click();
    });
  }
  window.addEventListener('scroll',hide,true);
  window.addEventListener('resize',hide);
  document.addEventListener('keydown',event=>{if(event.key==='Escape') hide()});

  function localize() {
    const count=tasks.size+(latest?.waiting||0);
    const badge=$('activeCount');
    badge.hidden=isolated()||!count;
    badge.textContent=badge.hidden?'':String(count);
    badge.title=badge.hidden?'':t('{0} 个活动对话',count);
    badge.setAttribute('aria-label',badge.title);
    if (isolated()) status.textContent=t('独立演示 · 不执行真实任务');
    else if (!latest) status.textContent=t('正在连接工作室');
    else status.textContent=!latest.available ? t('未连接本机 Codex')
      : t('{0} 个活动对话',count)+(latest.waiting ? ' · '+t('{0} 待显示',latest.waiting) : '')+
        (latest.partial ? ' · '+t('部分日志不可读') : '');
    const queue=$('waitingList');
    queue.hidden=isolated()||!latest?.queued?.length;
    queue.textContent=queue.hidden?'':t('等待工位')+' · '+latest.queued.join(' / ');
    const note=$('desktopStatus');
    const warning=latest?.sidebar==='unavailable'?'暂时无法读取 ChatGPT 侧栏':
      latest?.desktop==='unavailable'?'暂时无法读取 ChatGPT 桌面状态':
      latest?.desktop==='unsupported'?'当前 Node.js 版本不支持桌面状态表':'';
    note.hidden=isolated()||!warning;
    note.textContent=note.hidden?'':t(warning);
    updateDetail();
    if (anchor) preview(anchor);
  }

  async function refresh() {
    if(isolated()){
      hide();
      tasks.clear();
      updateDetail();
      status.dataset.online='false';
      latest=null;
      localize();
      for(const button of document.querySelectorAll('#stage [data-live]'))button.removeAttribute('data-live');
      return;
    }
    if (inFlight || document.hidden || !$('room')?.isConnected) return;
    inFlight = true;
    let state;
    try { state = await read(); }
    catch { state = {available:false}; }
    finally { inFlight = false; }
    if(isolated())return;
    status.dataset.online = String(state.available);
    tasks.clear();
    for (const [index,id] of ids.entries()) {
      const task = state.seats?.[index];
      if (task) tasks.set(id,task);
      document.querySelector('#stage [data-person="'+id+'"]').toggleAttribute('data-live',!!task);
      sync(id,task);
    }
    latest=state;
    localize();
  }
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,2000);
  refresh();
  return {refresh,localize};
}
