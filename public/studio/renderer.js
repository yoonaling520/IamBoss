import {dark} from '../i18n.js';
import {sprite,rect,frame} from './sprites.js';
import {roomLayers,corners} from './room.js';
import {desks,pathB} from './state-machine.js';

const symbols={
  heart:['.###.###.','#+++#+rr#','#+w+rrrr#','#++rrrrr#','.#rrrrr#.','..#rrr#..','...#r#...','....#....'],
  alert:['###','#r#','#r#','#r#','#r#','###','...','#r#','###'],
  ask:['.####.','#wwww#','###ww#','..#ww#','.#ww#.','.###..','..w...'],
  Z:['#####','...##','..##.','.##..','#####']
};
function sign(ctx,key,x,y,size,color='#201332'){
  if(dark()&&key==='Z')color='#e7eeff';
  if(dark()&&key==='alert')color=color==='#ac122e'?'#ff6464':'#ffc663';
  const icon=symbols[key];
  icon.forEach((line,row)=>[...line].forEach((s,col)=>{
    if(s!=='.')rect(ctx,({'#':color,'+':'#ff9178',r:'#ff5432',w:'#fff7d3'})[s],x+size*col,y+row*size,size,size);
  }));
}
function steam(ctx,x,y,t){
  for(let i=0;i<2;i++){
    const k=(t*.7+i/2)%1;
    ctx.globalAlpha=.88*(1-k);
    for(let j=0;j<6;j++)rect(ctx,'#fff',x+Math.round(Math.sin(k*6+j)*2)*2+i*6,y-k*28-j*3,4,4);
    ctx.globalAlpha=1;
  }
}
function pose(ctx,art,id,p,x,t){
  const {state:s,age:a}=p;
  const blink=(t+({a:.7,b:2.1,c:.4})[id])%4.73;
  const breathing=frame(t,4,[0,0,1,2,2,1]);
  const base={a:0,b:6,c:12}[id];
  let y=185,h=id==='b'?101:104;
  // Codes 0–17 are key poses. 18–35 are the corresponding intermediate drawings.
  function draw(code,dy=0,from=0,to=1,dx=0){
    sprite(ctx,art,code>=18?'poses':'staff',code%18,x+dx,y+dy,0,h,false,from,to);
  }
  function rest(){
    if(blink<.34)draw(frame(blink,9,[base+18,id==='c'?32:base+1,base+18],false),-breathing);
    else draw(base,-breathing);
  }
  if(s==='away'||(s==='notice'&&id==='b'&&!p.seated))return;
  if(s==='sleep'){
    const breath=frame(a,3,[0,1,2,2,1,0]);
    h=86;
    draw(a%9<.64?35:13,-breath);
    const float=frame(a,3,[0,1,2,3,3,2,1,0]);
    sign(ctx,'Z',x+6,82-float,3);
    sign(ctx,'Z',x+22,62-float*2,4);
  }else if(s==='wake'){
    draw(frame(a,8,[35,33,14,14,14,14],false),frame(a,8,[7,2,-7,-3,0],false));
  }else if(s==='rub'){
    draw(frame(a,8,[33,15,34,15,34,15,34,15,30,12],false));
  }else if(s==='coffee'){
    const k=frame(a,8,[0,20,21,3,3,22,22,22,22,3,3,22,22,22,3,21,21,20,0],false);
    draw(k,-breathing);
    if([21,3,22].includes(k))steam(ctx,x-6,147,t);
  }else if(s==='stretch'){
    draw(frame(a,8,[0,1,23,4,4,4,4,4,4,23,1,0],false),-breathing);
  }else if(s==='sit'){
    // Stand behind the chair, place the stack down and settle over ten poses.
    const f=Math.min(9,Math.floor(a*11));
    if(f<3)sprite(ctx,art,'motion',9,x,219,0,154);
    else draw([10,10,10,10,9,27,29,28,28,6][f],[-19,-19,-19,-16,-13,-9,-6,-3,1,0][f]);
  }else if(s==='tidy'&&id==='b'){
    draw(frame(a,8,[6,27,9,10,9,10,27,28,29,29],false));
  }else if(s==='code'||s==='search'||s==='tidy'){
    const hand=frame(a,s==='code'?10:6,[0,1,2,1,0,0,0,1]);
    const closed=id==='c'?32:base+1;
    const head=blink<.3?frame(blink,10,[base+18,closed,base+18],false):base;
    // Separate face and hand cels so tapping never forces the eyes closed.
    draw(head,-breathing,0,.75);
    draw(s==='search'?base:hand?base+19:base,0,.73,1);
    const right=x+29+(s==='search'?frame(a,7,[0,3,6,7,6,4,1,0]):0);
    const yy=s==='search'?181:181-frame(a,10,[0,0,0,1,3,5,2,0]);
    if(s==='search')rect(ctx,'#343057',right-8,181,17,5);
    rect(ctx,'#271b34',right-8,yy-9,16,9);
    rect(ctx,'#ffceb0',right-6,yy-8,12,7);
    rect(ctx,'#ffead5',right-4,yy-8,6,3);
  }else if(s==='failed'||s==='analyze'){
    draw(({a:2,b:8,c:16})[id],-breathing);
  }else if(s==='confirm'){
    draw(({a:0,b:26,c:12})[id],-4);
  }else if(s==='success'){
    draw(base+5,-frame(a,9,[0,3,6,4,1,0,2,1,0],false));
  }else rest();
  const labelX=id==='c'?x-62:x+38;
  if(s==='success')sign(ctx,'heart',labelX,77-Math.floor(a*14),3);
  if(s==='confirm')sign(ctx,'ask',labelX,58-breathing,4);
  if(s==='wake'||s==='failed')sign(ctx,'alert',x-53,62-breathing,4,s==='failed'?'#ac122e':'#501833');
}
function pet(ctx,art,t,x){
  const a=t%31;
  let k=frame(t,2,[0,0,0,1,0,0,0,0,0,0]);
  if(a>4&&a<8)k=frame(a-4,5,[1,2,7,2,3,3,3,3,3,3,2,2,7,2,3,3,2,7,0],false);
  if(a>14&&a<17)k=frame(a-14,5,[2,4,5,5,5,4,2,3,6,6,6,6,2,7,0],false);
  if(a>23&&a<25)k=frame(a-23,6,[1,2,3,3,3,7,3,2,7,0],false);
  sprite(ctx,art,'cat',k,x,119,62,0);
}
function runner(ctx,art,p,r){
  if(!r)return;
  const {x,y,kind,distance,flip}=r;
  rect(ctx,'#34274744',x-49,y-3,98,7);
  rect(ctx,'#31265433',x-34,y-6,68,11);
  if(kind==='stand'){
    if(distance<.35){
      const i=Math.floor(distance*10);
      sprite(ctx,art,'poses',11,x,185-i*5,0,101);
    }else sprite(ctx,art,'motion',10,x,219,0,154);
    return;
  }
  const walk=kind==='walk';
  // Frame selection is tied to distance. One pair of strides covers 188 or 160 pixels.
  const f=Math.floor(distance/(walk?20:23.5))%8;
  const lift=[7,2,0,3,8,2,0,3][f];
  const h=walk?157:158;
  sprite(ctx,art,walk?'walk':'motion',f,x,y-lift,0,h-lift,flip);
  if(kind==='run'){
    const a=p.age;
    for(let i=0;i<3;i++)rect(ctx,'#fff7e2c2',x-76-i*8,y-15-i*6,12+i*5,3);
    sign(ctx,'alert',x+48,y-157+lift,3,'#ab3220');
  }
}
export function makeRenderer(canvas,art){
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const room=roomLayers(art);
  const item=(...args)=>sprite(ctx,art,'furniture',...args);
  function desk(id,p,t,runnerB){
    const x=desks[id],mid=id==='b',tech=id==='c',s=p.state;
    const pull=s==='sit'?frame(p.age,10,[0,5,12,16,14,9,4,0],false):
      s==='exit'?frame(p.age,8,[0,4,11,15,13,8,4,0],false):0;
    item(6,x+pull,235,103,124);
    if(runnerB&&!runnerB.front)runner(ctx,art,p,runnerB);
    if(!runnerB){
      if(s!=='away'&&s!=='notice'){
        for(const dx of [-19,19])rect(ctx,'#1a1b3c',x+dx-7,203,14,23);
      }
      pose(ctx,art,id,p,x,t);
    }
    item(7,x,239,tech?284:220,58);
    const lamp=x-(tech?114:82);
    item(10,lamp,184,30,39);
    item(12,lamp+31,184,33,16);
    if(tech){
      if(s!=='sleep'){
        rect(ctx,'#292446',x-32,180,60,6);
        for(let k=0;k<10;k++)rect(ctx,(s==='code'&&k===Math.floor(t*10)%10)?'#79ceff':'#abaad1',x-31+k*6,181,4,2);
      }
      item(9,x+68,184,75,69);
      pet(ctx,art,t,x+67);
      item(10,x+120,184,26,38);
    }else {
      item(8,x+2,185,57,30);
      if(mid){
        item(13,x+77,184,26,38);
        if(!runnerB && !['away','notice','sit','tidy'].includes(s))item(14,x+48,185,33,21);
      }else if(s!=='coffee'||p.age<.25||p.age>=2.13){
        const lift=s==='coffee'?Math.max(0,1-Math.abs(p.age-(p.age<1?.25:2.13))*5):0;
        item(11,x+64-64*lift,184-15*lift,28,25);
        steam(ctx,x+57-64*lift,155-15*lift,t);
      }
    }
    if(s==='notice')sign(ctx,'alert',x+31,53+Math.floor(p.age*10),4);
    if(s==='code'&&!tech){
      for(let i=0;i<3;i++)rect(ctx,'#fffadd',x-31+i*27,176-(i+Math.floor(t*10))%4,3,2);
    }
  }
  return function(time,states){
    room.draw(ctx,time);
    const b=pathB(states.b);
    desk('a',states.a,time,null);
    desk('b',states.b,time+.81,b);
    desk('c',states.c,time+2.26,null);
    corners(ctx,art,time);
    room.illuminate(ctx);
    if(states.b.state==='run'||states.b.state==='turn'){
      const drop=states.b.age+(states.b.state==='turn'?2.5:0)-1.88;
      if(drop>0){
        ctx.globalAlpha=Math.min(1,Math.max(0,(1.28-drop)*4));
        sprite(ctx,art,'furniture',15,453+Math.min(drop,.8)*128,
          Math.min(270,185+drop*drop*135)+Math.sin(drop*14)*4,43,0,Math.floor(drop*4)%2===0);
        ctx.globalAlpha=1;
      }
    }
    if(b?.front)runner(ctx,art,states.b,b);
    return b;
  };
}
