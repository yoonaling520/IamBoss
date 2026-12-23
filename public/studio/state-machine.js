// Times use a monotonic scene clock, in seconds. No usage report drives these states.
export const names={a:'程序员 A',b:'项目助理 B',c:'技术员工 C'};
export const desks={a:388,b:814,c:1214};
export const labels={
  idle:'等待任务',away:'空工位',sleep:'趴桌休息',notice:'接收任务',run:'抱文件入场',
  turn:'走向工位',sit:'拉椅入座',wake:'惊醒',rub:'揉眼睛',analyze:'分析需求',
  code:'编写代码',search:'搜索资料',confirm:'等待确认',success:'执行成功',
  failed:'执行失败',tidy:'整理桌面',exit:'离开工位',coffee:'喝咖啡',stretch:'伸懒腰'
};
const allowed=new Set(['start','analyze','code','search','confirm','success','failed','finish']);
const sample={a:'实现导出功能',b:'整理项目资料',c:'排查构建问题'};
const demoSteps=[[0,'analyze'],[1.5,'code'],[4.3,'search'],[5.7,'confirm'],[6.9,'code'],[8.5,'success']];
const phase=(state,age,extra={})=>({state,age,...extra});

export class Employee{
  constructor(id){
    this.id=id;
    this.idleSince=0;
    this.task=null;
    this.pending=null;
  }
  event(e,now,source='live'){
    if(!e||!allowed.has(e.status)||typeof e.taskId!=='string'||!e.taskId)return false;
    const prev=this.task;
    if(this.pending?.e.taskId===e.taskId&&source===this.pending.source){
      if(e.status==='start')return false;
      if(e.status==='finish')this.pending=null;
      else this.pending.latest=e;
      return true;
    }
    if(e.status==='start'){
      if(prev && prev.source==='live' && source==='demo')return false;
      if(prev && prev.source===source && e.taskId===prev.taskId)return false;
      if(prev?.source==='live' && source==='live' && !prev.ending)return false;
      if(prev && this.id==='b' && prev.ending && now>=prev.end+1.2){
        this.pending={e,source};
        return true;
      }
      // Already seated workers remain at their desks. An entrance in progress continues.
      const ready=prev?Math.max(prev.ready,now+.45):now+({a:.5,b:5,c:1.9})[this.id];
      this.task={source,taskId:e.taskId,title:e.title,started:now,ready,
        entered:prev?.entered??now,auto:source==='demo'&&e.auto,changed:ready,status:'analyze'};
    }else{
      if(!prev||prev.taskId!==e.taskId||source!==prev.source||prev.ending)return false;
      prev.auto=false;
      prev.changed=Math.max(now,prev.ready);
      prev.status=e.status;
      if(e.status==='finish')this.finish(prev.changed);
      if(e.status==='success'||e.status==='failed')this.finish(prev.changed+1.6);
    }
    if(source==='live'){
      if(typeof e.model==='string')this.task.model=e.model;
      for(const key of ['tokens','costUSD'])if(Number.isFinite(e[key])&&e[key]>=0)this.task[key]=e[key];
    }
    return true;
  }
  demo(now,mode='auto'){
    const taskId='demo-'+now;
    if(!this.event({taskId,status:'start',title:sample[this.id],auto:mode==='auto'},now,'demo'))return;
    if(mode!=='auto')this.event({taskId,status:mode},now,'demo');
  }
  finish(at){
    this.task.ending=true;
    this.task.end=at;
  }
  reset(now){
    if(this.pending?.source==='demo')this.pending=null;
    if(this.task?.source==='demo'){this.task=null;this.idleSince=now}
  }
  sample(now){
    const id=this.id,t=this.task;
    if(!t){
      const elapsed=now-this.idleSince;
      if(id==='b')return phase('away',elapsed);
      if(id==='c')return phase('sleep',elapsed);
      const a=elapsed%23;
      if(a>=5&&a<7.7)return phase('coffee',a-5);
      if(a>=13&&a<14.7)return phase('stretch',a-13);
      if(a>=19&&a<20.2)return phase('tidy',a-19);
      return phase('idle',elapsed);
    }
    const entered=now-t.entered,work=now-t.ready;
    if(work<0){
      if(id==='b'&&entered>=.5&&entered<5){
        if(entered<3)return phase('run',entered-.5);
        if(entered<4.1)return phase('turn',entered-3);
        return phase('sit',entered-4.1);
      }
      if(id==='c'&&entered<1.9)return entered<.65?phase('wake',entered):phase('rub',entered-.65);
      return phase('notice',now-t.started);
    }
    if(t.auto&&!t.ending){
      for(const [offset,status] of demoSteps){
        if(work<offset)break;
        t.status=status;
        t.changed=t.ready+offset;
      }
      if(work>=8.5)this.finish(t.ready+10.1);
    }
    if(t.ending && now>=t.end){
      const age=now-t.end;
      if(age<1.2)return phase('tidy',age);
      if(id==='b'&&age<6.8)return phase('exit',age-1.2);
      this.task=null;
      this.idleSince=now;
      if(this.pending){
        const {e,source,latest}=this.pending;
        this.pending=null;
        this.event(e,now,source);
        if(latest)this.event(latest,now,source);
      }
      return this.sample(now);
    }
    return phase(t.status,now-t.changed);
  }
}

// Foot pivot measured in native scene pixels. Switch draw order in the gap between desks.
export function pathB({state,age:t}){
  const blend=(a,b,r)=>a+(b-a)*Math.min(1,Math.max(0,r));
  const step=(x,y,front,kind,distance,flip=false)=>({x,y,front,kind,distance,flip});
  if(state==='run')return step(blend(-70,638,t/2.5),274,true,'run',t*283.2);
  if(state==='turn'){
    if(t<.43)return step(638,blend(274,219,t/.43),t<.28,'carry',708+t*128);
    return step(blend(638,814,(t-.43)/.67),219,false,'carry',763+(t-.43)*263);
  }
  if(state==='exit'){
    if(t<.6)return step(814,219,false,'stand',t);
    if(t<1.52)return step(blend(814,638,(t-.6)/.92),219,false,'walk',(t-.6)*191,true);
    if(t<2.04)return step(638,blend(219,274,(t-1.52)/.52),t>=1.72,'walk',176+(t-1.52)*106,true);
    return step(blend(638,-70,(t-2.04)/3.56),274,true,'walk',231+(t-2.04)*199,true);
  }
  return null;
}
