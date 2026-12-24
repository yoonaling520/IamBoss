import {t,language} from '../i18n.js';

import {startDate} from '../chart.js';

export function selectHours(data,period,device=''){
  const from=period==='all'?0:Date.parse(startDate(period,data.asOf)+'T00:00:00+08:00');
  const tasks=[];
  let totalMs=0;
  for(const row of data.tasks){
    if((device && row.device!==device)||row.start>data.asOf)continue;
    const end=Math.min(row.end??(row.status==='active'?data.asOf:row.start),data.asOf);
    if(row.start<from && end<=from)continue;
    let ms=row.ms;
    if(ms!=null && (row.start<from || row.end>data.asOf)){
      ms=Math.min(ms,Math.max(0,end-Math.max(from,row.start)));
    }
    tasks.push({...row,ms});
    totalMs+=ms??0;
  }
  return {...data,tasks,totalMs,from};
}

const $=id=>document.getElementById(id);
const size=10;
function node(tag,text,cls){
  const el=document.createElement(tag);
  el.textContent=text;
  if(cls)el.className=cls;
  return el;
}

export function duration(ms){
  if(ms==null)return '—';
  if(ms>0&&ms<1000)return t('不足 1 秒');
  const seconds=Math.floor(ms/1000),minutes=Math.floor(seconds/60);
  if(minutes>=60)return t('{0} 小时 {1} 分 {2} 秒',Math.floor(minutes/60),minutes%60,seconds%60);
  if(minutes)return t('{0} 分 {1} 秒',minutes,seconds%60);
  return t('{0} 秒',seconds);
}

export function groupSessions(tasks){
  const groups=new Map();
  for(const row of tasks){
    if(!groups.has(row.id))groups.set(row.id,{id:row.id,title:row.title,start:row.start,ms:null,count:0,active:0});
    const group=groups.get(row.id);
    group.count++;
    group.start=Math.max(group.start,row.start);
    if(row.ms!=null)group.ms=(group.ms??0)+row.ms;
    if(row.status==='active')group.active++;
  }
  return [...groups.values()];
}

export function createHours(api){
  let visible=false,report=null,mode='tasks',filter='',page=0,sort='start',descending=true;
  let source=null,period='all',device='';
  const periods=document.querySelectorAll('#hoursRange button');
  let version=0,busy=false,last='',live=[],active=0,received=0;
  const enabled=()=>visible&&$('hours')?.isConnected&&!$('demoOnly').checked;
  const status={active:'进行中',done:'已完成',aborted:'已中断',unknown:'记录不全'};
  const modes=document.querySelectorAll('#hoursModes button');
  function updateTime(){
    if(!report||!enabled()||document.hidden)return;
    const elapsed=Math.min(10000,Math.floor(performance.now()-received));
    $('hoursTotal').textContent=duration(report.totalMs+active*elapsed);
    for(const {label,row} of live){
      label.textContent=duration(row.ms+(row.active||1)*elapsed);
    }
  }
  async function expand(row,button,box){
    box.hidden=!box.hidden;
    button.setAttribute('aria-expanded',String(!box.hidden));
    if(box.hidden||box.hasChildNodes())return;
    const description=node('div','','hours-text');
    description.append(node('strong',row.title));
    const preview=node('p',t('正在读取…'));
    description.append(preview);
    if(row.remote){
      preview.textContent=t('远端只同步工时。请在来源设备上查看任务内容。');
      box.append(description);
      return;
    }
    const link=node('a',t('在 Codex 中打开 ↗'));
    link.href='codex://threads/'+encodeURIComponent(row.id);
    box.append(description,link);
    try{
      const result=await api('worktime?preview='+encodeURIComponent(row.ref));
      if(box.isConnected&&enabled())preview.textContent=result.text||t('暂无任务摘要');
    }catch{preview.textContent=t('加载摘要失败')}
  }
  function setMode(value,id=''){
    filter=id;mode=value;page=0;draw();
  }
  function draw(){
    if(!enabled())return;
    for(const b of periods)b.setAttribute('aria-pressed',String(b.dataset.period===period));
    for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    const grouped=mode==='sessions';
    const notice=$('hoursNotice');
    notice.hidden=false;
    if(!report){
      notice.textContent=t('正在统计本机任务…');
      return;
    }
    const selector=$('hoursDevice');
    selector.hidden=report.devices.length<2;
    const options=[new Option(t('全部设备'),''),...report.devices.map((d,i)=>new Option(d.label+(i?'':' · '+t('本机')),d.id))];
    selector.replaceChildren(...options);
    selector.value=device;
    const tasks=report.tasks,groups=groupSessions(tasks);
    active=tasks.filter(r=>r.status==='active').length;
    const missing=tasks.filter(r=>r.ms===null).length;
    $('hoursCount').textContent=[t('{0} 轮任务',tasks.length),t('{0} 个会话',groups.length),
      active?t('{0} 进行中',active):''].filter(Boolean).join(' · ');
    notice.textContent=[report.partial?t('部分记录不可读取，统计可能不完整。'):'',
      missing?t('{0} 轮缺少结束记录，未计入总工时。',missing):'',
      !tasks.length&&!report.partial?t('该时段暂无任务记录'):''].filter(Boolean).join(' ');
    notice.hidden=!notice.textContent;
    if(filter&&!groups.some(r=>r.id===filter))filter='';
    $('hoursFilter').hidden=!filter;
    $('hoursFilter').textContent='← '+t('返回所有会话');
    $('hoursColumns').hidden=!tasks.length;
    $('hoursSubject').textContent=t(grouped?'会话':'任务 / 会话');
    $('hoursState').textContent=t(grouped?'任务数':'状态');
    const arrow=key=>sort!==key?' ↕':descending?' ↓':' ↑';
    $('hoursDate').textContent=t(grouped?'最近开始':'开始时间')+arrow('start');
    $('hoursDuration').textContent=t('工作时长')+arrow('ms');
    const rows = grouped?groups:tasks.filter(r=>!filter||filter===r.id);
    rows.sort(compare);
    function compare(a,b){
      if(a[sort]===null||b[sort]===null)return Number(a[sort]===null)-Number(b[sort]===null);
      return (descending?-1:1)*(a[sort]-b[sort]);
    }
    const pages=Math.ceil(rows.length/size);
    page=Math.min(page,Math.max(0,pages-1));
    $('hoursPages').hidden=pages<=1;
    $('hoursPage').textContent=(page+1)+' / '+pages;
    $('hoursPrev').disabled=!page;
    $('hoursNext').disabled=page>=pages-1;
    const date=new Intl.DateTimeFormat(language(),{year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Asia/Shanghai'});
    const list=$('hoursList');
    list.replaceChildren();live=[];
    for(const row of rows.slice(page*size,(page+1)*size)){
      const li=document.createElement('li'),button=node('button','','hours-grid');
      const name=node('span','','hours-name');
      name.append(node('span',row.title));
      if(!grouped)name.append(node('small',t('第 {0} 轮',row.number)));
      const time=node('time',date.format(row.start));
      time.dateTime=new Date(row.start).toISOString();
      const state=node('span',grouped?t('{0} 轮任务',row.count):t(status[row.status]),'hours-status');
      const label=node('strong',duration(row.ms));
      if(row.active||row.status==='active'){
        state.classList.add('running');
        live.push({label,row});
      }
      button.append(name,time,state,label);
      li.append(button);
      if(grouped)button.onclick=()=>setMode('tasks',row.id);
      else{
        const box=node('div','','hours-preview');
        box.hidden=true;
        li.append(box);
        button.setAttribute('aria-expanded','false');
        button.title=t('查看本轮任务');
        button.onclick=()=>expand(row,button,box);
      }
      list.append(li);
    }
    updateTime();
  }
  function clear(){
    version++;busy=false;source=null;report=null;
    $('hoursDevice').replaceChildren();$('hoursDevice').hidden=true;last='';live=[];
    $('hoursList').replaceChildren();
    for(const id of ['hoursFilter','hoursPages','hoursColumns','hoursNotice'])$(id).hidden=true;
    $('hoursTotal').textContent='—';$('hoursCount').textContent='';
  }
  function fingerprint(data){
    return JSON.stringify([data.partial,data.devices,data.from,
      data.tasks.map(r=>[r.ref,r.title,r.status,r.end,r.status==='active'?null:r.ms])]);
  }
  async function refresh(){
    if(busy||document.hidden||!enabled())return;
    const current=version;
    busy=true;
    try{
      const result=await api('worktime');
      if(current!==version||!enabled())return;
      source=result;
      if(device&&!source.devices.some(d=>d.id===device))device='';
      const data=selectHours(source,period,device);
      // Avoid collapsing a preview or moving focus on every timer tick.
      const signature=fingerprint(data);
      const changed=signature!==last;
      report=data;received=performance.now();last=signature;
      if(changed)draw();
      else if(active){
        const currentRows=mode==='sessions'?groupSessions(data.tasks):data.tasks;
        const key=row=>row.ref||row.id;
        const lookup=new Map(currentRows.map(r=>[key(r),r]));
        for(const entry of live)entry.row=lookup.get(key(entry.row));
        if(sort==='ms'&&!$('hoursList').querySelector('[aria-expanded=true]')&&!$('hoursList').contains(document.activeElement))draw();
        else updateTime();
      }
    }catch{
      if(current===version){
        clear();
        $('hoursNotice').textContent=t('无法读取工时，正在重试。');
        $('hoursNotice').hidden=false;
      }
    }finally{if(current===version)busy=false}
  }
  function view(p){
    visible=p==='studio';
    $('hours').hidden=!enabled();
    if(!enabled()){clear();filter='';page=0;return}
    draw();refresh();
  }
  function applyFilters(){
    page=0;filter='';
    if(source){
      report=selectHours(source,period,device);
      last=fingerprint(report);
    }
    draw();
  }
  for(const b of periods)b.onclick=()=>{period=b.dataset.period;applyFilters()};
  $('hoursDevice').onchange=()=>{device=$('hoursDevice').value;applyFilters()};
  for(const b of modes)b.onclick=()=>setMode(b.dataset.mode);
  $('hoursFilter').onclick=()=>setMode('sessions');
  $('hoursPrev').onclick=()=>{page--;draw()};
  $('hoursNext').onclick=()=>{page++;draw()};
  for(const [id,key] of [['hoursDate','start'],['hoursDuration','ms']]){
    $(id).onclick=()=>{descending=sort!==key||!descending;sort=key;page=0;draw()};
  }
  $('demoOnly').addEventListener('change',()=>view(document.body.dataset.view));
  document.addEventListener('visibilitychange',refresh);
  setInterval(refresh,5000);
  setInterval(updateTime,1000);
  return {view,refresh,localize:draw};
}
