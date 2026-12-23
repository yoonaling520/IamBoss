import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Employee,pathB,labels,names} from '../public/studio/state-machine.js';
import {translate} from '../public/i18n.js';
import {attachAgentEvents} from '../public/studio/events.js';
import {series} from '../public/chart.js';
import {frame} from '../public/studio/sprites.js';

test('all studio roles and actions have English labels, with literal values preserved',()=>{
  for(const key of [...Object.values(names),...Object.values(labels)]){
    assert.equal(translate('zh-CN',key),key);
    assert.doesNotMatch(translate('en',key),/\p{Script=Han}/u);
  }
  assert.equal(translate('en','{0} 分 {1} 秒',2,0),'2m 0s');
  assert.equal(translate('en','导入失败：{0}','测试 {1} $&'),'Import failed. 测试 {1} $&');
  assert.equal(translate('en','未识别的外部文本'),'未识别的外部文本');
});

test('B enters via the aisle, passes behind the desk and walks out after completion',()=>{
  const b=new Employee('b');
  assert.equal(b.sample(0).state,'away');
  b.demo(0);
  for(const [t,state] of [
    [.2,'notice'],[.5,'run'],[2.98,'run'],[3,'turn'],[4.2,'sit'],[5,'analyze'],
    [7,'code'],[10,'search'],[11,'confirm'],[12,'code'],[13.6,'success'],
    [15.3,'tidy'],[16.5,'exit'],[21.8,'exit'],[22,'away']
  ])assert.equal(b.sample(t).state,state);
  assert.equal(b.task,null);
  for(const [start,end] of [[.5,4.1],[16.31,21.9]]){
    const actor=new Employee('b');
    actor.demo(0);
    let prev;
    for(let i=Math.ceil(start*100);i<end*100;i++){
      const current=pathB(actor.sample(i/100));
      assert.ok(current);
      if(prev){
        assert.ok(Math.hypot(current.x-prev.x,current.y-prev.y)<3);
        if(prev.front!==current.front)assert.equal(current.x,638);
      }
      prev=current;
    }
  }
});
test('C wakes and rests, A drinks independently, seated B does not restart its entrance',()=>{
  const [a,b,c]=['a','b','c'].map(id=>new Employee(id));
  assert.equal(c.sample(0).state,'sleep');
  c.demo(0);b.demo(0);
  assert.equal(c.sample(.15).state,'wake');
  assert.equal(c.sample(.9).state,'rub');
  assert.equal(a.sample(6).state,'coffee');
  b.demo(7);
  assert.equal(b.sample(7.1).state,'notice');
  assert.equal(b.sample(7.6).state,'analyze');
  assert.equal(c.sample(14).state,'sleep');
});
test('live events block demo overrides and preserve zero values, late and duplicate updates ignored',()=>{
  const w=new Employee('a'), start={taskId:'one',status:'start',model:'test',costUSD:0,tokens:0};
  assert.ok(w.event(start,0));
  assert.ok(!w.event(start,1));
  w.demo(2);
  assert.equal(w.task.source,'live');
  assert.equal(w.task.tokens,0);
  assert.equal(w.task.costUSD,0);
  assert.ok(!w.event({taskId:'other',status:'success'},3));
  assert.ok(w.event({taskId:'one',status:'confirm'},4));
  assert.equal(w.sample(41).state,'confirm');
  w.event({taskId:'one',status:'failed'},42);
  assert.equal(w.sample(42.3).state,'failed');
  assert.equal(w.sample(45).state,'idle');
});
test('event adapter ignores unknown worker ids and detaches cleanly',()=>{
  const win=new EventTarget();
  const b=new Employee('b');
  const detach=attachAgentEvents({b},()=>2,win);
  function send(worker){
    const e=new Event('iamboss:task');
    e.detail={worker,taskId:'example',status:'start'};
    win.dispatchEvent(e);
  }
  send('constructor');assert.equal(b.task,null);
  send('b');assert.equal(b.task.started,2);
  b.task=null;
  detach();send('b');assert.equal(b.task,null);
});
test('date totals stay exact across devices and irregular history',()=>{
  const row=(date,totalTokens)=>({date,totalTokens});
  assert.deepEqual(series([row('2026-01-04',123456789),row('2025-02-05',2),row('2026-01-04',3)]),
    [['2025-02-05',2],['2026-01-04',123456792]]);
  assert.equal(series(Array.from({length:99},(_,i)=>row(String(i),3))).length,99);
});
test('independent animation rates loop or hold their final exposure',()=>{
  assert.equal(frame(.22,10,[1,2,3]),3);
  assert.equal(frame(.22,4,[1,2,3]),1);
  assert.equal(frame(.32,10,[1,2,3]),1);
  assert.equal(frame(4,10,[1,2,3],false),3);
});

test('an assignment received during walk-out can be updated or cancelled before the next entrance',()=>{
  for(const status of ['code','finish']){
    const b=new Employee('b');
    b.demo(0);
    assert.equal(b.sample(18).state,'exit');
    b.event({taskId:'next',status:'start'},18.1);
    b.event({taskId:'next',status},19);
    assert.equal(b.sample(22).state,status==='code'?'notice':'away');
    assert.equal(b.sample(28).state,status==='code'?'code':'away');
  }
});
