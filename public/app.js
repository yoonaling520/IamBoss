import {bindLabels,dark,language,t,errorText} from './i18n.js';
import {trendChart,dateStr,startDate} from './chart.js';
import {createHours} from './studio/worktime.js';
import {createStudio} from './studio/scene.js';
const $=id=>document.getElementById(id),token=document.querySelector('meta[name=ledger-token]').content;
let state={settings:{},snapshots:[]},range='month',page='overview',working=false,activeRows=[],activeModels=[];
const nfmt=new Intl.NumberFormat('en-US'),fmt=n=>nfmt.format(Math.round(n||0));
const usd=n=>'$'+(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});

const updateLabels=bindLabels(document.body);
const chart=trendChart($('chart'),$('tooltip'));
const studio=createStudio(()=>api('presence'),msg);
const hours=createHours(api);
let saving=Promise.resolve();
function displaySettings(){
  updateLabels();
  const theme=$('theme'),lang=$('language');
  theme.title=dark()?t('切换浅色模式'):t('切换深色模式');
  theme.setAttribute('aria-label',theme.title);
  lang.textContent=language()==='en'?'中文':'EN';
  lang.lang=language()==='en'?'zh-CN':'en';
  lang.title=language()==='en'?'切换至中文':'Switch to English';
  lang.setAttribute('aria-label',lang.title);
  if($('localStatus').classList.contains('offline'))$('localStatus').textContent=t('连接失败');
  updateTitle();
  studio.localize();
  hours.localize();
  render();
  if(!$('message').hidden && lastMessage)showMessage();
}
function changeDisplay(next){
  const root=document.documentElement;
  root.lang=next.language;
  root.dataset.theme=next.theme;
  displaySettings();
  saving=saving.then(()=>api('display',next)).catch(()=>msg('显示偏好未能保存，重启后可能会还原。',true));
}
$('language').onclick=()=>changeDisplay({language:language()==='en'?'zh-CN':'en',theme:document.documentElement.dataset.theme});
$('theme').onclick=()=>changeDisplay({language:language(),theme:dark()?'light':'dark'});

function compact(n){
 const [unit,suffix]=n>=1e9?[1e9,'B']:n>=1e6?[1e6,'M']:n>=1e3?[1e3,'K']:[1,''];
 return unit===1?fmt(n):+(n/unit).toFixed(n/unit>=100?1:2)+suffix;
}
const keys=['totalTokens','cacheReadTokens','cacheCreationTokens','inputTokens','outputTokens','reasoningOutputTokens','costUSD','fastExtraUSD','longExtraUSD','ccusageUSD'];
const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
const sum=xs=>xs.reduce((a,x)=>{for(const k of keys)a[k]+=(x[k]||0);return a},zero());
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function rowsFor(s){const start=startDate(range),end=dateStr(new Date());return s.rows.filter(r=>r.date>=start&&r.date<=end)}
function calculate(){
 activeRows=state.snapshots.flatMap(s=>rowsFor(s));
 const mm=new Map();
 for(const row of activeRows)for(const m of row.models||[]){
   let a=mm.get(m.name);
   if(!a){a={name:m.name,...zero(),fast:0,isFallback:false};mm.set(m.name,a)}
   for(const k of keys)a[k]+=m[k]||0;
   a.fast+=(m.tiers||[]).filter(t=>t.tier==='fast').reduce((v,t)=>v+t.totalTokens,0);
   a.isFallback||=m.isFallback;
   a.estimated||=m.estimated;
   a.priceFallback||=m.priceFallback;
 }
 activeModels=[...mm.values()].sort((a,b)=>b.totalTokens-a.totalTokens);
}

let messageTimer,lastMessage;
function showMessage(){
 const {message,detail}=lastMessage;
 $('message').textContent=detail?t(message,errorText(detail)):errorText(message);
}
function msg(message,error=false,detail=''){
 clearTimeout(messageTimer);
 lastMessage={message,detail};
 showMessage();
 $('message').hidden=!message;
 $('message').classList.toggle('err',error);
 if(!working||error||message==='操作完成')messageTimer=setTimeout(()=>$('message').hidden=true,error?12000:2600);
}
$('message').onclick=()=>$('message').hidden=true;
async function api(name,body){const options={headers:{'X-Ledger-Token':token}};if(body!==undefined){options.method='POST';options.headers['Content-Type']='application/json';options.body=JSON.stringify(body)}const r=await fetch('/api/'+name,options),j=await r.json();if(!r.ok)throw Error(j.error||'请求失败');return j}

function ranking(element,items){
 element.innerHTML=items.map(item=>{
   const icon=item.platform?(item.platform==='darwin'?'devices':'desktop'):'model';
   return '<div class="entry" title="'+t('{0} Token',fmt(item.totalTokens))+'"><svg viewBox="0 0 24 24" class="'+icon+'" aria-hidden="true"><use href="#i-'+icon+'"/></svg><span>'+escape(item.name)+'</span>'+compact(item.totalTokens)+'</div>';
 }).join('')||'<div class="empty">'+t('暂无统计')+'</div>';
}
function render(){
 calculate();
 const m=sum(activeRows),has=state.snapshots.length>0;
 const cache=m.totalTokens?m.cacheReadTokens/m.totalTokens:0;
 const pct=+(cache*100).toFixed(1)+'%';
 const metric=(id,value,detail)=>{
   const el=$(id);
   el.textContent=has?value:'—';
   el.parentElement.title=has?detail:t('尚未采集');
   el.closest('dd').classList.toggle('tight',value.length>7);
 };
 metric('total',compact(m.totalTokens),t('{0} Token',fmt(m.totalTokens)));
 metric('cost',usd(m.costUSD),t('约 ¥{0} · 估算汇率 7.0',(m.costUSD*7).toFixed(2))+' · '+t('其中 Fast 加价')+' '+usd(m.fastExtraUSD));
 metric('cachePct',pct,t('读取缓存 {0} Token · {1}%',fmt(m.cacheReadTokens),(cache*100).toFixed(2)));
 metric('out',compact(m.outputTokens),t('{0} Token，含 {1} 推理 Token',fmt(m.outputTokens),fmt(m.reasoningOutputTokens)));
 $('donutPct').textContent=has?pct:'—';
 const parts=[['缓存读取',m.cacheReadTokens,'var(--cache)'],['非缓存输入',m.inputTokens,'var(--input)'],['输出',m.outputTokens,'var(--output)'],['缓存写入',m.cacheCreationTokens,'var(--write)']];
 let p=0,stops=[];
 $('parts').replaceChildren();
 for(const [name,value,color] of parts){
   const next=p+100*value/(m.totalTokens||1);
   if(value)stops.push(color+' '+p+'% '+next+'%');
   p=next;
   const dt=document.createElement('dt'),dd=document.createElement('dd');
   const dot=document.createElement('i');
   dot.style.setProperty('--swatch',color);
   dt.append(dot,t(name));dd.textContent=has?compact(value):'—';
   dd.title=t('{0} Token',fmt(value));
   $('parts').append(dt,dd);
 }
 if(p<99.999)stops.push('var(--empty) '+p+'% 100%');
 $('donut').style.background=m.totalTokens?'conic-gradient('+stops.join(',')+')':'var(--empty)';
 ranking($('modelSummary'),activeModels);
 ranking($('deviceSummary'),state.snapshots.map(s=>({name:s.label,platform:s.platform,...sum(rowsFor(s))})).sort((a,b)=>b.totalTokens-a.totalTokens));
 const skipped=activeRows.filter(r=>r.priceFallback).length;
 const info=[t('费率版本 {0} · 仅为 API 等效估价',state.snapshots[0]?.rateVersion||'—')];
 if(skipped)info.push(t('{0} 条记录沿用原估价，模型明细不完整',skipped));
 $('priceInfo').textContent=info.join(' · ');
 for(const [id,key] of [['priceTotal','costUSD'],['priceFast','fastExtraUSD'],['priceLong','longExtraUSD'],['priceOriginal','ccusageUSD']]){
   $(id).textContent=activeRows.length?usd(m[key]):'—';
 }
 $('modelTable').innerHTML=activeModels.length?activeModels.map(x=>{
   const flags=[x.isFallback?'Fallback':'',x.priceFallback?t('沿用原估价'):x.estimated?t('含推算'):''].filter(Boolean);
   const prices=['costUSD','fastExtraUSD','longExtraUSD'].map(k=>'<td>'+(x.priceFallback?'—':usd(x[k]))+'</td>');
   const tokens=['totalTokens','fast','cacheReadTokens','inputTokens','outputTokens','reasoningOutputTokens'].map(k=>'<td>'+fmt(x[k])+'</td>');
   return '<tr><td>'+escape(x.name)+'</td>'+prices.join('')+tokens.join('')+'<td>'+(flags.join(' · ')||'—')+'</td></tr>';
 }).join(''):'<tr><td colspan="11" class="empty">'+t('暂无统计')+'</td></tr>';
 const source=state.collector;
 $('collectorInfo').textContent=source?'ccusage '+source.version+' · '+t({bundled:'便携版内置',project:'项目依赖',npx:'npm 缓存'}[source.kind]):'ccusage';
 $('fallback').hidden=source?.kind!=='npx';
 const date=value=>new Date(value).toLocaleString(language(),{timeZone:'Asia/Shanghai'});
 $('deviceCards').innerHTML=state.snapshots.length?state.snapshots.map(s=>
   '<div class="device"><h3>'+escape(s.label)+(s.deviceId===state.localId?' · '+t('本机'):'')+'</h3>'+
   '<small>'+escape(s.platform)+' · '+escape(s.granularity)+'</small><strong>'+compact(s.totals.totalTokens)+'</strong>'+
   '<small>'+t('历史等效费用')+' '+usd(s.totals.costUSD)+'</small><small>'+t('更新')+' '+date(s.updatedAt)+'</small></div>'
 ).join(''):'<div class="empty">'+t('尚未加载设备')+'</div>';
 $('syncInfo').textContent=state.lastSync?
   [t(state.lastSync.ok?'已同步':'同步失败'),date(state.lastSync.at),errorText(state.lastSync.message)].join(' · '):
   t(state.settings.remote?'已配置，尚未同步':'未配置 GitHub 仓库');
 $('hoursSync').hidden=!state.settings.syncHours;
 $('hoursSetup').hidden=!!state.settings.syncHours;
 $('dataPath').textContent=state.dataPath||'';$('sync').disabled=working||!state.settings.remote;

 chart(activeRows,state.snapshots.some(s=>s.granularity==='weekly'));
}
function setSettings(){for(const k of ['label','remote'])$(k).value=state.settings[k]||'';for(const k of ['autoSync','syncHours','allowDownload'])$(k).checked=!!state.settings[k];$('privateConfirm').checked=!!state.settings.remote}
async function act(name,body={},notice='正在处理…'){
 if(working)return;
 working=true;
 document.querySelectorAll('#operations button, #settingsForm button, #import, #stop, #hoursSync').forEach(b=>b.disabled=true);
 msg(notice);
 try{
   state=await api(name,body);
   const failed=state.settings.autoSync&&['scan','import'].includes(name)&&state.lastSync?.ok===false;
   msg(failed?'本机数据已保留，GitHub 同步失败：{0}':'操作完成',failed,failed?state.lastSync.message:'');
   render();
   if(name==='settings')setSettings();
   if(name==='sync')hours.refresh();
 }catch(e){
   msg(e.message,true);
   try{state=await api('state');render()}catch{}
 }finally{
   working=false;
   document.querySelectorAll('#operations button, #settingsForm button, #import, #stop, #hoursSync').forEach(b=>b.disabled=false);
   $('sync').disabled=!state.settings.remote;
 }
}

function updateTitle(){
 const title=t({overview:'用量总览',studio:'像素工作室',models:'模型分析',devices:'设备与同步',settings:'设置'}[page]);
 $('pageTitle').textContent=title;
 document.title='IamBoss · '+title;
}
function show(p){
 page=p;
 document.querySelectorAll('.page').forEach(x=>x.hidden=x.id!==p);
 document.querySelectorAll('[data-page]').forEach(b=>{
   if(b.dataset.page===p)b.setAttribute('aria-current','page');
   else b.removeAttribute('aria-current');
 });
 document.body.dataset.view=p;
 updateTitle();
 $('range').hidden=!['overview','models'].includes(p);
 $('operations').hidden=!['overview','models','devices'].includes(p);
 $('studioTools').hidden=p!=='studio';
 $('room').hidden=!['overview','studio'].includes(p);
 studio.view(p);
 hours.view(p);
 render();
 window.scrollTo(0,0);
}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page));document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>show(b.dataset.jump));
document.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>{range=b.dataset.range;document.querySelectorAll('[data-range]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render()});
$('scan').onclick=()=>act('scan',{},'正在读取本机 ccusage 日志… 大型历史记录可能需要一些时间。');
$('sync').onclick=$('hoursSync').onclick=()=>act('sync',{},'正在拉取并合并 GitHub 设备快照…');
$('remote').oninput=()=>{$('privateConfirm').checked=false};
$('settingsForm').onsubmit=e=>{e.preventDefault();act('settings',{label:$('label').value,remote:$('remote').value,confirmPrivate:$('privateConfirm').checked,autoSync:$('autoSync').checked,syncHours:$('syncHours').checked,allowDownload:$('allowDownload').checked},'正在保存设置…')};
$('import').onclick=()=>$('importFile').click();$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const s=await f.text();const report=JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1));if(state.snapshots.some(s=>s.deviceId===state.localId)&&!confirm(t('导入会替换本机统计快照。只导入属于本机的报告，是否继续？')))return;await act('import',{report},'正在导入统计…')}catch(err){msg('导入失败：{0}',true,err.message)}finally{e.target.value=''}};
$('exportCsv').onclick=()=>{
 // Treat model names from imported and synced reports as text in spreadsheets.
 const q=s=>'"'+(/^\s*[=+@-]/.test(s)?"'":'')+String(s).replaceAll('"','""')+'"';
 const lines=['model,total_tokens,cache_read,input_tokens,output_tokens,reasoning_tokens,fast_tokens,fallback,cost_usd,fast_premium_usd,long_premium_usd,estimated_inputs,original_estimate',...activeModels.map(m=>{
   const prices=['costUSD','fastExtraUSD','longExtraUSD'].map(k=>m.priceFallback?'':m[k].toFixed(10));
   return [q(m.name),m.totalTokens,m.cacheReadTokens,m.inputTokens,m.outputTokens,m.reasoningOutputTokens,m.fast,m.isFallback,...prices,!!m.estimated,!!m.priceFallback].join(',');
 })];
 const u=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));const a=document.createElement('a');a.href=u;a.download='iamboss-models.csv';a.click();URL.revokeObjectURL(u)};
$('stop').onclick=async()=>{
 if(!confirm(t('停止本地应用？需要重新运行启动脚本才能打开。')))return;
 try{
   await api('stop',{});
   document.body.innerHTML='<main><div class="panel">'+t('IamBoss 已停止。你可以关闭此页面。')+'</div></main>';
 }catch(e){msg(e.message,true)}
};

displaySettings();
api('state').then(s=>{state=s;setSettings();render()}).catch(e=>{
 $('localStatus').textContent=t('连接失败');
 $('localStatus').classList.add('offline');
 msg(e.message,true);
});
