'use strict';
const $=id=>document.getElementById(id),token=document.querySelector('meta[name=ledger-token]').content;
let state={settings:{},snapshots:[]},range='week',page='overview',working=false,activeRows=[],activeModels=[];
const nfmt=new Intl.NumberFormat('en-US'),fmt=n=>nfmt.format(Math.round(n||0));
const usd=n=>'$'+(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const compact=n=>n>=1e8?(n/1e8).toFixed(2)+' 亿':n>=1e4?(n/1e4).toFixed(2)+' 万':fmt(n);
const keys=['totalTokens','cacheReadTokens','cacheCreationTokens','inputTokens','outputTokens','reasoningOutputTokens','costUSD'];
const zero=()=>Object.fromEntries(keys.map(k=>[k,0]));
const sum=xs=>xs.reduce((a,x)=>{for(const k of keys)a[k]+=(x[k]||0);return a},zero());
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateStr=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
function startDate(){let now=new Date(dateStr(new Date())+'T00:00:00Z');if(range==='week')now.setUTCDate(now.getUTCDate()-(now.getUTCDay()+6)%7);else if(range==='month')now.setUTCDate(1);else if(range==='30')now.setUTCDate(now.getUTCDate()-29);else return '0000-00-00';return now.toISOString().slice(0,10)}
function rowsFor(s){return s.rows.filter(r=>r.date>=startDate()&&r.date<=dateStr(new Date()))}
function calculate(){
 activeRows=state.snapshots.flatMap(s=>rowsFor(s));
 const mm=new Map();
 for(const row of activeRows)for(const m of row.models||[]){let a=mm.get(m.name);if(!a){a={name:m.name,...zero(),fast:0,isFallback:false};mm.set(m.name,a)}for(const k of keys)a[k]+=m[k]||0;a.fast+=(m.tiers||[]).filter(t=>t.tier==='fast').reduce((v,t)=>v+t.totalTokens,0);a.isFallback||=m.isFallback}
 activeModels=[...mm.values()].sort((a,b)=>b.totalTokens-a.totalTokens);
}
function msg(s,error=false){$('message').textContent=s;$('message').hidden=!s;$('message').classList.toggle('err',error)}
async function api(name,body){const options={headers:{'X-Ledger-Token':token}};if(body!==undefined){options.method='POST';options.headers['Content-Type']='application/json';options.body=JSON.stringify(body)}const r=await fetch('/api/'+name,options),j=await r.json();if(!r.ok)throw Error(j.error||'请求失败');return j}
function bars(el,items,total){el.innerHTML=items.length?items.map(x=>'<div><div class="bar-line"><span>'+escape(x.name)+'</span><small>'+((total?x.totalTokens/total:0)*100).toFixed(1)+'%</small><strong>'+compact(x.totalTokens)+'</strong></div><div class="track"><i data-bar="'+Math.min(100,100*x.totalTokens/(total||1))+'"></i></div></div>').join(''):'<div class="empty">暂无统计</div>';for(const x of el.querySelectorAll('[data-bar]'))x.style.width=x.dataset.bar+'%'}
function draw(){
 const c=$('chart'),rect=c.getBoundingClientRect();if(!rect.width||$('overview').hidden)return;
 const map=new Map();for(const r of activeRows)map.set(r.date,(map.get(r.date)||0)+r.totalTokens);
 let entries=[...map.entries()].sort((a,b)=>a[0].localeCompare(b[0]));$('chartEmpty').hidden=entries.length>0;
 const dpr=window.devicePixelRatio||1,w=rect.width,h=rect.height;c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
 const ctx=c.getContext('2d');ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);if(!entries.length)return;
 if(entries.length>60){const step=Math.ceil(entries.length/60),group=[];for(let i=0;i<entries.length;i+=step)group.push([entries[i][0],entries.slice(i,i+step).reduce((n,e)=>n+e[1],0)]);entries=group}
 const l=49,r=8,t=8,b=30,ww=w-l-r,hh=h-t-b,max=Math.max(...entries.map(x=>x[1]),1);
 ctx.font='10px system-ui';ctx.textAlign='right';ctx.fillStyle='#8190a6';ctx.strokeStyle='#29364a';ctx.lineWidth=1;
 for(let i=0;i<=4;i++){const y=t+hh*i/4;ctx.beginPath();ctx.moveTo(l,y+.5);ctx.lineTo(w-r,y+.5);ctx.stroke();ctx.fillText(compact(max*(1-i/4)),l-6,y+3)}
 const gap=ww/entries.length,bw=Math.max(2,Math.min(28,gap*.62));ctx.textAlign='center';
 entries.forEach(([day,value],i)=>{const x=l+gap*i+gap/2,y=t+hh*(1-value/max);const g=ctx.createLinearGradient(0,y,0,t+hh);g.addColorStop(0,'#7caeff');g.addColorStop(1,'#3f66ab');ctx.fillStyle=g;ctx.fillRect(x-bw/2,y,bw,Math.max(2,t+hh-y));if(i%Math.ceil(entries.length/6)===0||i===entries.length-1){ctx.fillStyle='#8190a6';ctx.fillText(day.slice(5),x,h-9)}})
}
function render(){
 calculate();const m=sum(activeRows),has=state.snapshots.length>0;const cache=m.totalTokens?m.cacheReadTokens/m.totalTokens:0;
 $('total').textContent=has?compact(m.totalTokens):'—';$('totalExact').textContent=has?fmt(m.totalTokens)+' Token':'尚未采集';
 $('cost').textContent=has?usd(m.costUSD):'—';$('costRmb').textContent=has?'约 ¥'+(m.costUSD*7).toLocaleString('en-US',{maximumFractionDigits:2})+' · 汇率 7.0':'估算 · 非实际扣费';
 $('cachePct').textContent=has?(cache*100).toFixed(2)+'%':'—';$('cacheVal').textContent=has?compact(m.cacheReadTokens)+' 缓存读取':'缓存 / 全部 Token';
 $('out').textContent=has?compact(m.outputTokens):'—';$('reasoning').textContent=has?'含 '+fmt(m.reasoningOutputTokens)+' 推理 Token':'含推理 Token';
 $('dataCaption').textContent=has?state.snapshots.length+' 台设备 · '+(state.snapshots.some(s=>s.granularity==='weekly')?'含周报（按周起始日）':'北京时间'):'等待本机扫描';
 $('donutPct').textContent=has?(cache*100).toFixed(1)+'%':'—';
 const parts=[['缓存读取',m.cacheReadTokens,'#6b9ff5'],['非缓存输入',m.inputTokens,'#57c6af'],['输出',m.outputTokens,'#e5b375'],['缓存写入',m.cacheCreationTokens,'#a38bd4']];
 let p=0,stops=[];for(const item of parts){const next=p+100*item[1]/(m.totalTokens||1);if(next>p)stops.push(item[2]+' '+p+'% '+next+'%');p=next}if(p<99.999)stops.push('#263142 '+p+'% 100%');
 $('donut').style.background=stops.length?'conic-gradient('+stops.join(',')+')':'#263142';
 $('parts').innerHTML=parts.map(([name,v,color])=>'<div class="part"><i class="swatch" data-color="'+color+'"></i>'+name+'<strong>'+compact(v)+'</strong></div>').join('');for(const i of $('parts').querySelectorAll('[data-color]'))i.style.background=i.dataset.color;
 bars($('modelSummary'),activeModels.slice(0,5),m.totalTokens);
 const devices=state.snapshots.map(s=>({name:s.label,...sum(rowsFor(s))})).sort((a,b)=>b.totalTokens-a.totalTokens);bars($('deviceSummary'),devices,m.totalTokens);
 $('modelTable').innerHTML=activeModels.length?activeModels.map(x=>'<tr><td>'+escape(x.name)+'</td>'+['totalTokens','cacheReadTokens','inputTokens','outputTokens','reasoningOutputTokens','fast'].map(k=>'<td>'+fmt(x[k])+'</td>').join('')+'<td>'+(x.isFallback?'Fallback':'—')+'</td></tr>').join(''):'<tr><td colspan="8" class="empty">暂无统计</td></tr>';
 $('deviceCards').innerHTML=state.snapshots.length?state.snapshots.map(s=>'<div class="device"><h3>'+escape(s.label)+(s.deviceId===state.localId?' · 本机':'')+'</h3><small>'+escape(s.platform)+' · '+escape(s.granularity)+'</small><strong>'+compact(s.totals.totalTokens)+'</strong><small>历史等效费用 '+usd(s.totals.costUSD)+'</small><small>更新 '+escape(new Date(s.updatedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'}))+'</small></div>').join(''):'<div class="empty">尚未加载设备</div>';
 $('syncInfo').textContent=state.lastSync?(state.lastSync.ok?'已同步':'同步失败')+' · '+new Date(state.lastSync.at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+' · '+state.lastSync.message:(state.settings.remote?'已配置，尚未同步':'未配置 GitHub 仓库');
 $('dataPath').textContent=state.dataPath||'';$('sync').disabled=working||!state.settings.remote;
 draw();
}
function setSettings(){for(const k of ['label','remote'])$(k).value=state.settings[k]||'';for(const k of ['autoSync','allowDownload'])$(k).checked=!!state.settings[k];$('privateConfirm').checked=!!state.settings.remote}
async function act(name,body={},notice='正在处理…'){
 if(working)return;
 working=true;
 document.querySelectorAll('button').forEach(b=>b.disabled=true);
 msg(notice);
 try{
   state=await api(name,body);
   const failed=state.settings.autoSync&&['scan','import'].includes(name)&&state.lastSync?.ok===false;
   msg(failed?'本机数据已保留，GitHub 同步失败：'+state.lastSync.message:'操作完成',failed);
   render();
   if(name==='settings')setSettings();
 }catch(e){
   msg(e.message,true);
   try{state=await api('state');render()}catch{}
 }finally{
   working=false;
   document.querySelectorAll('button').forEach(b=>b.disabled=false);
   $('sync').disabled=!state.settings.remote;
 }
}
function show(p){page=p;document.querySelectorAll('.page').forEach(x=>x.hidden=x.id!==p);document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('pageTitle').textContent={overview:'用量总览',models:'模型分析',devices:'设备与同步',settings:'设置'}[p];render()}
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page));document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>show(b.dataset.jump));
document.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>{range=b.dataset.range;document.querySelectorAll('[data-range]').forEach(x=>x.classList.toggle('active',x===b));render()});
$('scan').onclick=()=>act('scan',{},'正在读取本机 ccusage 日志… 大型历史记录可能需要一些时间。');
$('sync').onclick=()=>act('sync',{},'正在拉取并合并 GitHub 设备快照…');
$('remote').oninput=()=>{$('privateConfirm').checked=false};
$('settingsForm').onsubmit=e=>{e.preventDefault();act('settings',{label:$('label').value,remote:$('remote').value,confirmPrivate:$('privateConfirm').checked,autoSync:$('autoSync').checked,allowDownload:$('allowDownload').checked},'正在保存设置…')};
$('import').onclick=()=>$('importFile').click();$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const s=await f.text();const report=JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1));if(state.snapshots.some(s=>s.deviceId===state.localId)&&!confirm('导入会替换本机统计快照。只导入属于本机的报告，是否继续？'))return;await act('import',{report},'正在导入统计…')}catch(err){msg('导入失败：'+err.message,true)}finally{e.target.value=''}};
$('exportCsv').onclick=()=>{
 // Treat model names from imported and synced reports as text in spreadsheets.
 const q=s=>'"'+(/^\s*[=+@-]/.test(s)?"'":'')+String(s).replaceAll('"','""')+'"';
 const lines=['model,total_tokens,cache_read,input_tokens,output_tokens,reasoning_tokens,fast_tokens,fallback',...activeModels.map(m=>[q(m.name),m.totalTokens,m.cacheReadTokens,m.inputTokens,m.outputTokens,m.reasoningOutputTokens,m.fast,m.isFallback].join(','))];const u=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));const a=document.createElement('a');a.href=u;a.download='iamboss-models.csv';a.click();URL.revokeObjectURL(u)};
$('stop').onclick=async()=>{if(confirm('停止本地应用？需要重新运行启动脚本才能打开。')){try{await api('stop',{});document.body.innerHTML='<div style="padding:40px;font-family:system-ui">IamBoss 已停止。你可以关闭此页面。</div>'}catch(e){msg(e.message,true)}}};
window.addEventListener('resize',draw);
api('state').then(s=>{state=s;setSettings();render()}).catch(e=>msg(e.message,true));
