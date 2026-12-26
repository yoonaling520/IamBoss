import {t} from '../i18n.js';
import {Employee,names,labels,desks} from './state-machine.js';
import {loadArt,sprite} from './sprites.js';
import {makeRenderer} from './renderer.js';
import {attachAgentEvents} from './events.js';
import {connectPresence,assignSession} from './presence.js';

const $=id=>document.getElementById(id);
const ids=Object.keys(names);
const crew=()=>Object.fromEntries(ids.map(id=>[id,new Employee(id)]));

export function createStudio(readPresence,notify){
  const actual=crew(),simulation=crew();
  let people=actual;
  const detail=$('detail'),viewport=$('viewport'),stage=$('stage');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let time=0,previous=null,painted=-1,selected='b',view='overview',renderer,zoom=false;
  let lastDetails='';
  const buttons={},targets={};
  attachAgentEvents(actual,()=>time);
  function select(id,open=true){
    selected=id;
    lastDetails='';
    detail.hidden=!open;
    for(const key of ids)buttons[key].setAttribute('aria-pressed',String(id===key));
    detail.classList.toggle('left',id==='c');
    // A first click on a live avatar must leave it under the pointer for the second.
    if(view==='studio'&&(!open||!people[id].session))center();
    painted=-1;
  }
  function center(){
    viewport.scrollLeft=stage.clientWidth*desks[selected]/1584-viewport.clientWidth/2;
  }
  function showZoom(){
    stage.classList.toggle('zoom',zoom&&view==='studio');
    $('zoom').textContent=t(zoom?'适应窗口':'放大场景');
    center();
  }
  function demo(mode){
    const worker=people[selected];
    if(worker.task?.source==='live'||(!worker.task&&mode==='finish'))return;
    if(mode==='auto'||!worker.task)worker.demo(time,mode);
    else worker.event({taskId:worker.task.taskId,status:mode},time,'demo');
    if(mode==='auto')detail.hidden=true;
    painted=-1;
  }
  $('startDemo').onclick=$('assign').onclick=()=>demo('auto');
  $('apply').onclick=()=>demo($('action').value);
  $('reset').onclick=()=>{for(const id of ids)people[id].reset(time);painted=-1};
  $('zoom').onclick=()=>{zoom=!zoom;showZoom()};
  $('closeDetail').onclick=()=>{detail.hidden=true};
  document.addEventListener('keydown',e=>{if(e.key==='Escape')detail.hidden=true});
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#detail,[data-person],#crew,.display'))detail.hidden=true;
  });
  ids.forEach(id=>{
    const button=document.createElement('button');
    button.innerHTML='<canvas height="76" width="76" aria-hidden="true"></canvas><span></span><small></small>';
    $('crew').append(button);
    buttons[id]=button;
    button.dataset.person=id;
    button.onclick=()=>select(id,false);
    targets[id]=stage.querySelector('[data-person='+id+']');
    targets[id].onclick=()=>select(id);
  });
  select('b',false);
  const presence=readPresence&&connectPresence(readPresence,
    (id,task)=>assignSession(actual[id],task,time),()=>selected,()=>people===simulation);
  $('demoOnly').onchange=()=>{
    for(const id of ids)people[id].reset(time);
    people=$('demoOnly').checked?simulation:actual;
    localize();
    select(selected,false);
    presence?.refresh();
  };
  function localize(){
    for(const id of ids)buttons[id].querySelector('span').textContent=t(names[id]);
    $('zoom').textContent=t(zoom?'适应窗口':'放大场景');
    $('control').querySelector('p').textContent=t(people===simulation
      ?'选择员工，再播放完整流程或单个动作。'
      :'悬停查看对话 · 双击 Codex 工位打开原会话');
    stage.dataset.demoLabel=t('演示');
    presence?.localize();
    lastDetails='';
    painted=-1;
  }
  showZoom();
  loadArt().then(art=>{
    renderer=makeRenderer($('office'),art);
    ids.forEach((id,i)=>{
      const ctx=buttons[id].querySelector('canvas').getContext('2d');
      ctx.imageSmoothingEnabled=false;
      sprite(ctx,art,'staff',6*i,38,76,0,76);
    });
    requestAnimationFrame(tick);
  }).catch(()=>notify('工作室素材加载失败，请重新启动 IamBoss 并刷新。',true));
  function details(state){
    const worker=people[selected],task=worker.task;
    const session=worker.session;
    const elapsed=session?.started?Math.max(0,Math.floor((Date.now()-session.started)/1000)):task?Math.floor(time-task.started):0;
    const text=[
      ['当前状态',session?t(session.source==='chatgpt'?'ChatGPT · 桌面活动':'Codex · 进行中'):t(labels[state.state])+(task?.source==='demo'?' · '+t('演示'):'')],
      [session?'会话':'当前任务',session?.title||(task?.source==='demo'?t(task.title):task?.title)||'—'],['使用模型',task?.model||'—'],
      ['已运行时间',session?.source==='chatgpt'?'—':session||task?t('{0} 分 {1} 秒',Math.floor(elapsed/60),elapsed%60):'—'],
      ['Token 消耗',task?.tokens?.toLocaleString('en-US')??'—'],
      ['等效费用',task?.costUSD==null?'—':'$'+task.costUSD.toFixed(2)]
    ];
    const signature=JSON.stringify(text);
    if(signature===lastDetails)return;
    lastDetails=signature;
    $('employeeName').textContent=t(names[selected]);
    $('employeeData').replaceChildren();
    for(const [key,value] of text){
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=t(key);dd.textContent=value;
      $('employeeData').append(dt,dd);
    }
  }
  function tick(ms){
    if(!stage.isConnected)return;
    if(previous!==null)time+=(ms-previous)/1000;
    previous=ms;
    if(!document.hidden&&time-painted>=(reduce.matches ? .25 : 1/40)){
      painted=time;
      if(people===simulation)for(const id of ids)actual[id].sample(time);
      const demo=people===simulation||ids.some(id=>people[id].task?.source==='demo');
      if(stage.hasAttribute('data-demo')!==demo)stage.toggleAttribute('data-demo',demo);
      const states={};
      for(const id of ids){
        const worker=people[id],p=worker.sample(time);
        p.seated=worker.task&&time-worker.task.entered>=5;
        states[id]=p;
        const text=worker.session?t(worker.session.source==='chatgpt'?'ChatGPT · 桌面活动':'Codex · 工作中'):(worker.task?.source==='demo'?t('演示')+' · ':'')+t(labels[p.state]);
        const label=buttons[id].querySelector('small');
        if(label.textContent!==text)label.textContent=text;
        const target=targets[id];
        const title=worker.session?'':text;
        if(target.title!==title)target.title=title;
      }
      const live=people[selected].task?.source==='live';
      for(const id of ['assign','apply','startDemo']){
        const disabled=live||(id==='apply'&&$('action').value==='finish'&&!people[selected].task);
        if($(id).disabled!==disabled)$(id).disabled=disabled;
      }
      if(!detail.hidden)details(states[selected]);
      if(!$('room').hidden){
        const reduced=reduce.matches;
        const visual=reduced?Object.fromEntries(ids.map(id=>{
          const state=states[id].state;
          const still=['run','sit','turn','exit'].includes(state)?'away':
            !people[id].task&&id==='a'?'idle':state;
          return [id,{...states[id],state:still,age:0}];
        })):states;
        const b=renderer(reduced?0:time,visual);
        if(b&&viewport.clientWidth<stage.clientWidth&&people.b.task?.source==='demo'){
          viewport.scrollLeft=b.x*stage.clientWidth/1584-viewport.clientWidth/2;
        }
        const target=targets.b;
        target.style.left=b?b.x/1584*100+'%':'';
        target.style.top=b?(b.y-161)/296*100+'%':'';
      }
    }
    requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange',()=>{previous=null;painted=-1});
  new ResizeObserver(()=>{if(!$('room').hidden)center()}).observe(viewport);
  return {localize,view(p){view=p;detail.hidden=true;painted=-1;showZoom()}};
}
