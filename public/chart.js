import {t,language} from './i18n.js';
const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
export const dateStr=value=>calendar.format(value);
export function startDate(range,now=Date.now()){
  const date=new Date(dateStr(now)+'T00:00:00Z');
  if(range==='week')date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  else if(range==='month')date.setUTCDate(1);
  else if(range==='30')date.setUTCDate(date.getUTCDate()-29);
  else return '0000-00-00';
  return date.toISOString().slice(0,10);
}

const number = new Intl.NumberFormat('en-US');

export function series(rows) {
  const totals = new Map();
  for (const row of rows) totals.set(row.date, (totals.get(row.date) || 0) + row.totalTokens);
  return [...totals].sort(([a],[b])=>a.localeCompare(b));
}

export function trendChart(canvas, tooltip) {
  const ctx=canvas.getContext('2d');
  let entries=[],selected=-1,step,left,weekly=false;
  const plot=canvas.parentElement;
  function paint() {
    tooltip.hidden=true;
    const w=plot.clientWidth,h=plot.clientHeight;
    if (!w || !h) return;
    const dpr=window.devicePixelRatio || 1;
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    ctx.scale(dpr,dpr);
    document.getElementById('chartEmpty').hidden=entries.length>0;
    const max=Math.max(1,...entries.map(x=>x[1]));
    const [unit,label]=max>=1e9?[1e9,'B']:max>=1e6?[1e6,'M']:max>=1000?[1000,'K']:[1,''];
    document.getElementById('chartUnit').textContent=t(weekly?'按记录日期':'每日 Token')+(label?(language()==='en'?' ('+label+')':'（'+label+'）'):'');
    const css=getComputedStyle(canvas);
    const color=name=>css.getPropertyValue('--'+name).trim();
    if(!entries.length)return;
    const magnitude=10**Math.floor(Math.log10(max/unit/4));
    const interval=Math.ceil(max/unit/4/magnitude)*magnitude;
    const font=Math.max(12,Math.min(21,w*.028,h*.09));
    const top=font*1.7,base=h-2*font,height=base-top;
    ctx.font='500 '+font+'px "Segoe UI", sans-serif';
    ctx.fillStyle=color('ink');
    ctx.textAlign='right';
    const format=v=>v.toFixed(interval<.1?2:interval>=10?0:1);
    left=ctx.measureText(format(interval*4)).width+font*.7;
    const right=w-font*.55;
    for(let tick=0;tick<=4;tick++){
      const y=base-height*tick/4;
      ctx.fillText(format(tick*interval),left-font*.55,y+font*.34);
      ctx.strokeStyle=color(tick?'line':'axis');
      ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();
    }
    ctx.fillRect(left,top,0.8,height);
    step=(right-left)/entries.length;
    const bw=Math.min(step*.68,font*2.2);
    const ticks=Math.max(1,Math.min(entries.length,6,Math.floor((right-left)/font/4)));
    const labels=new Set(Array.from({length:ticks},(_,i)=>Math.round(i*(entries.length-1)/Math.max(ticks-1,1))));
    entries.forEach(([date,value],i)=>{
      const x=left+step*(i+.5),bh=value?Math.max(2,height*value/unit/(interval*4)):0;
      ctx.fillStyle=color(i===selected?'blue':'bar');
      ctx.fillRect(x-bw/2,base-bh,bw,bh);
      if(labels.has(i)){
        const day=date.slice(5);
        const pad=ctx.measureText(day).width/2;
        ctx.textAlign='center';ctx.fillStyle=color('ink');
        ctx.fillText(day,Math.max(left+pad*.75,Math.min(x,w-pad)),h-.65*font);
      }
      if(i===selected){
        const bold=document.createElement('b');
        bold.textContent=number.format(value);
        tooltip.replaceChildren(date+'  ',bold);
        tooltip.hidden=false;
        const pos=Math.max(0,Math.min(x-tooltip.offsetWidth/2,w-tooltip.offsetWidth));
        tooltip.style.left=pos+'px';
        tooltip.style.top=(base-bh-font*.75)+'px';
        tooltip.style.setProperty('--tip',(x-pos)+'px');
      }
    });
  }
  function select(i){
    if(i!==selected){selected=i;paint()}
  }
  canvas.onpointermove=canvas.onpointerdown=e=>{
    const i=Math.floor((e.clientX-canvas.getBoundingClientRect().left-left)/step);
    select(i>=0 && i<entries.length?i:-1);
  };
  canvas.onpointerleave=canvas.onblur=()=>select(-1);
  canvas.onkeydown=e=>{
    if(e.key==='Escape')select(-1);
    if(['ArrowRight','ArrowLeft'].includes(e.key) && entries.length){
      e.preventDefault();
      select((Math.max(selected,e.key==='ArrowLeft'?0:-1)+(e.key==='ArrowRight'?1:-1)+entries.length)%entries.length);
    }
  };
  new ResizeObserver(paint).observe(plot);
  return (rows,hasWeekly)=>{entries=series(rows);weekly=hasWeekly;selected=-1;paint()};
}
