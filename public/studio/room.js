import {dark} from '../i18n.js';
import {rect,sprite,frame} from './sprites.js';

const W=1584,H=296;
function layer(paint){
  const el=document.createElement('canvas');
  el.width=W;el.height=H;
  const ctx=el.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  paint(ctx);
  return el;
}
function sky(ctx,art){
  // The sunset disc sits in the low part of the skyline.
  ctx.drawImage(art.city,326,-59,1150,284);
  const glow=ctx.createRadialGradient(1082,83,26,1082,83,114);
  glow.addColorStop(0,'#ffb48aaa');glow.addColorStop(1,'#ff98b400');
  rect(ctx,glow,967,0,234,210);
  for(let dy=-35;dy<34;dy+=2){
    const dx=Math.round(Math.sqrt(35*35-dy*dy));
    rect(ctx,dy<0?'#fffbbd':dy<16?'#ffe8aa':'#ffcf9b',1082-dx,90+dy,2*dx,2);
  }
  rect(ctx,'#ffb2b2',1020,86,123,5);
  rect(ctx,'#ffc0ad',1060,99,72,3);
}
function halo(ctx,x,y,r,color){
  const glow=ctx.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);
  glow.addColorStop(1,'transparent');
  rect(ctx,glow,x-r,y-r,r*2,r*2);
}
function nightSky(ctx){
  // Keep the skyline identical between launches and when the theme changes.
  let seed=3947;
  const roll=n=>{seed=seed*16807%2147483647;return Math.floor(seed*n/2147483647)};
  const sky=ctx.createLinearGradient(0,0,0,160);
  sky.addColorStop(0,'#080f31');sky.addColorStop(.52,'#263874');sky.addColorStop(1,'#9566a2');
  rect(ctx,sky,326,0,1150,220);
  for(let i=0;i<145;i++){
    const x=330+roll(1138),y=roll(116);
    if(Math.hypot(x-1082,y-70)<36)continue;
    if(i%12===0){
      rect(ctx,'#98bbffad',x-3,y,8,2);
      rect(ctx,'#98bbffad',x,y-3,2,8);
    }
    rect(ctx,i%4?'#a8caffbb':'#fff3ca',x,y,2,2);
  }
  halo(ctx,1082,70,86,'#98bbffa8');
  for(let y=-28;y<28;y+=2){
    const half=Math.round(Math.sqrt(28**2-y*y)/2)*2;
    const cut=Math.round(Math.sqrt(Math.max(0,26**2-(y+9)**2))/2)*2;
    const right=cut?Math.min(half,14-cut):half;
    rect(ctx,y<12?'#fffad8':'#ffe2a3',1082-half,70+y,half+right,2);
  }
  for(const [depth,color] of ['#424984','#283a71','#152556'].entries()){
    for(let x=326;x<1476;){
      const w=20+roll(5)*6+depth*6;
      const y=80+depth*30+roll(27)*2+(Math.abs(x-1082)<60?20:0);
      rect(ctx,color,x,y,w,220-y);
      rect(ctx,'#819cff42',x,y,4,220-y);
      if(roll(3)===0){
        rect(ctx,color,x+6,y-6,12,6);
        rect(ctx,color,x+12,y-18,2,14);
        rect(ctx,'#ff9d97',x+12,y-18,2,2);
      }
      for(let row=y+6;row<214;row+=9){
        for(let col=x+6;col<x+w-2;col+=7){
          if(roll(3))rect(ctx,roll(5)?'#80adffb3':'#ffe3a1',col,row,3,4);
        }
      }
      x+=w+roll(7);
    }
  }
}
function nightLight(ctx){
  rect(ctx,'#0714452b',0,0,W,H);
  for(const x of [306,732,1100,1334]){
    halo(ctx,x,159,74,'#ffb74d82');
    halo(ctx,x,159,33,'#fff08ba8');
    halo(ctx,x,246,52,'#ffc08938');
  }
}
function clouds(ctx,t){
  for(let i=0;i<13;i++){
    const x=(((i*267+t*(i%3+2))%1500)+186);
    const y=9+(i*23)%74;
    const u=i%2===0?2:3;
    for(const [dx,dy,w,h] of [[0,0,44,1],[4,-1,31,2],[12,-3,18,2],[16,-4,9,1],[31,-2,5,2],[48,0,8,1]]){
      rect(ctx,i%3===0?'#ffcee5ad':'#ffbed9bd',x+dx*u,y+dy*u,u*w,u*h);
    }
    rect(ctx,'#ffe6d494',x+16*u,y-4*u,7*u,u);
  }
  const px=Math.round(365+(t*15+245)%1200);
  const py=46+Math.round(Math.sin(t*.5)*3);
  const plane=['     ##      ','#    ###   # ','## ##########','##########   ','   #####     ','     ##      '];
  plane.forEach((s,y)=>[...s].forEach((v,x)=>{
    if(v==='#')rect(ctx,y===2&&x>4&&x<10?'#84d6ff':'#2559bb',px+x*3,py+y*2,3,2);
  }));
}
function windowFrame(ctx){
  rect(ctx,'#d1e6ff16',326,0,1150,216);
  for(const x of [326,426,537,690,940,1154,1351,1465]){
    rect(ctx,'#131f48',x-6,0,12,217);
    rect(ctx,'#28376b',x-4,0,6,217);
    rect(ctx,'#506096',x+4,0,2,217);
    rect(ctx,'#111a4a43',x+6,0,4,217);
    rect(ctx,'#ffffff1c',x+10,0,4,214);
  }
  for(const y of [20,165,207]){
    rect(ctx,'#13224e',326,y,1146,10);
    rect(ctx,'#293a72',326,y+2,1146,5);
    rect(ctx,'#7182b5',326,y+10,1146,2);
  }
  for(const x of [473,775,1006,1276]){
    for(let i=0;i<35;i++)rect(ctx,'#fefaff0b',x-i*2,31+i*4,26,4);
  }
}
function interior(ctx,art){
  for(const [x,w] of [[0,326],[1472,112]]){
    rect(ctx,'#c5bed9',x,0,w,211);
    rect(ctx,'#aea5c8',x,0,8,211);
    rect(ctx,'#867da6',x+w-6,0,6,211);
    rect(ctx,'#474070',x,207,w,12);
    for(let i=0;i<260;i++)rect(ctx,i%3?'#ffece814':'#7e679311',x+(i*727)%(w-9),i*79%206,9,5);
  }
  const floor=ctx.createLinearGradient(0,217,0,296);
  floor.addColorStop(0,'#716ba0');floor.addColorStop(.3,'#b2a5cf');floor.addColorStop(1,'#d3bed9');
  rect(ctx,floor,0,217,W,79);
  for(let i=-17;i<=17;i++){
    for(let j=0;j<79;j+=2){
      const x=792+i*(60+j*.37);
      rect(ctx,'#74689769',x,217+j,4,2);
      rect(ctx,'#ffe4ee42',x+4,217+j,2,2);
    }
  }
  for(const y of [224,236,253,274,294]){
    rect(ctx,'#756c9d77',0,y,W,3);
    rect(ctx,'#ffe9e547',0,y+3,W,2);
  }
  for(const x of [303,477,735,906,1097,1337,150,1434]){
    for(let i=0;i<9;i++){
      rect(ctx,'#ffb59e12',x-5-i*3,222,10+i*6,74);
      rect(ctx,'#ffefd056',x+(i%2)*4-4,225+i*8,9,6);
    }
  }
  for(const x of [386,814,1214]){
    rect(ctx,'#36386c50',x-111,230,230,10);
    rect(ctx,'#48396637',x-89,240,163,4);
    rect(ctx,'#26204950',x-101,223,209,12);
    for(const dx of [-92,92])rect(ctx,'#72485d40',x+dx-5,237,12,35);
  }
  sprite(ctx,art,'furniture',0,103,225,256,285);
  sprite(ctx,art,'furniture',4,279,89,74,71);
  sprite(ctx,art,'furniture',5,1521,102,69,76);
}
export function roomLayers(art){
  const background=layer(c=>sky(c,art));
  let night,lights;
  const window=layer(windowFrame);
  const room=layer(c=>interior(c,art));
  let nightRoom;
  const plant=(ctx,t,i,x,y,w,h,offset)=>{
    const sway=frame((t+offset)%7,5,[0,1,2,2,1,0,-1,0],false);
    sprite(ctx,art,'furniture',i,x+sway,y,w,h,false,0,.61);
    sprite(ctx,art,'furniture',i,x,y,w,h,false,.61,1);
  };
  function draw(ctx,t){
    const isNight=dark();
    if(isNight&&!night){
      night=layer(nightSky);
      nightRoom=layer(c=>{
        c.drawImage(room,0,0);
        c.globalCompositeOperation='source-atop';
        rect(c,'#0c1a51a1',0,0,W,H);
      });
      lights=layer(nightLight);
    }
    ctx.drawImage(isNight?night:background,0,0);
    ctx.globalAlpha=isNight ? .18 : 1;
    clouds(ctx,t);
    ctx.globalAlpha=1;
    ctx.drawImage(window,0,0);
    ctx.drawImage(isNight?nightRoom:room,0,0);
    for(const x of [534,991,1443]){
      rect(ctx,'#44355d42',x-28,216,59,7);
      rect(ctx,'#a6656b4d',x-15,220,32,12);
      plant(ctx,t,2,x,218,79,82,x*.05);
    }
    for(const [x,y,w,h] of [[70,101,124,149],[375,87,87,128],[470,57,42,90],[1592,79,68,102]]){
      sprite(ctx,art,'furniture',1,x+frame(t+x,2,[0,0,0,1,1,0,-1,0]),y,w,h);
    }
  }
  return {draw,illuminate(ctx){if(dark())ctx.drawImage(lights,0,0)}};
}
export function corners(ctx,art,t){
  for(const [x,w] of [[51,122],[1534,130]]){
    rect(ctx,'#37244669',x-47,255,105,9);
    sprite(ctx,art,'furniture',3,x+(x<200?-58:52),247,w+30,144);
    sprite(ctx,art,'furniture',2,x+frame(t+x,3,[0,0,0,0,0,1,0,-1]),262,w,111);
  }
}
