// Trimmed frame rectangles in the transparent sprite atlases, in reading order.
const frames={
  motion:[[2,2,159,196],[268,2,142,196],[534,2,142,196],[800,2,146,196],[2,268,166,196],[268,268,147,196],[534,268,145,196],[800,268,145,196],[2,534,132,196],[268,534,122,196],[534,534,118,196],[800,534,122,196]],
  walk:[[2,2,157,196],[268,2,129,196],[534,2,128,196],[800,2,128,196],[2,268,158,196],[268,268,128,196],[534,268,127,196],[800,268,128,196]],
  staff:[[2,2,165,196],[268,2,165,196],[534,2,164,196],[800,2,164,196],[1066,2,187,196],[1332,2,163,196],[2,268,190,196],[268,268,190,196],[534,268,188,196],[800,268,186,196],[1066,268,185,196],[1332,268,190,196],[2,534,166,196],[268,534,196,179],[534,534,166,196],[800,534,165,196],[1066,534,165,196],[1332,534,166,196]],
  poses:[[2,2,165,196],[268,2,164,196],[534,2,166,196],[800,2,166,196],[1066,2,165,196],[1332,2,188,196],[2,268,191,196],[268,268,190,196],[534,268,191,196],[800,268,179,196],[1066,268,191,196],[1332,268,187,196],[2,534,169,196],[268,534,167,196],[534,534,169,196],[800,534,171,196],[1066,534,173,196],[1332,534,196,188]],
  cat:[[2,2,196,142],[268,2,196,141],[534,2,196,142],[800,2,196,140],[2,268,196,142],[268,268,196,141],[534,268,196,167],[800,268,196,132]],
  furniture:[[2,2,205,246],[268,2,167,196],[534,2,192,196],[800,2,194,196],[2,268,196,189],[268,268,178,196],[534,268,155,196],[800,268,246,94],[2,534,196,133],[268,534,196,174],[534,534,133,193],[800,534,168,136],[2,800,196,111],[268,800,123,173],[534,800,196,156],[800,800,188,148]]
};
export async function loadArt(){
  const art={};
  await Promise.all([...Object.keys(frames),'city'].map(async name=>{
    const img=new Image();
    img.src='/assets/studio/'+name+'.png';
    await img.decode();
    art[name]=img;
  }));
  return art;
}

// A common center-bottom pivot keeps shoes, chair legs and hands registered.
// Optional vertical bands let eyes, arms and the keyboard animate independently.
export function sprite(ctx,art,name,i,x,y,w,h,flip=false,from=0,to=1){
  const [sx,sy,sw,sh]=frames[name][i];
  w=Math.round(w||h*sw/sh);
  h=Math.round(h||w*sh/sw);
  const start=Math.round(from*sh),bottom=Math.round(to*sh);
  if(flip){ctx.save();ctx.translate(2*Math.round(x),0);ctx.scale(-1,1)}
  ctx.drawImage(art[name],sx,sy+start,sw,bottom-start,Math.round(x-w/2),
    Math.round(y)-h+Math.round(h*from),w,Math.round(h*to)-Math.round(h*from));
  if(flip)ctx.restore();
}
export function rect(ctx,color,x,y,w,h){
  ctx.fillStyle=color;
  ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
export function frame(age,fps,sequence,loop=true){
  const n=Math.floor(Math.max(0,age)*fps);
  return sequence[loop?n%sequence.length:Math.min(n,sequence.length-1)];
}
