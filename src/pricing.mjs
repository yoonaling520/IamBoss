// USD per million text tokens: uncached input, cached input, output.
// https://developers.openai.com/api/docs/pricing and the corresponding model pages.
// Repricing is a comparison at this rate card, not an invoice reconstruction.
export const rateVersion='2026-12-26';
export const longThreshold=272000;
const rates=new Map(Object.entries({
  'gpt-6.3-astra':[8,.4,40], 'gpt-6.2-astra':[8,.4,40],
  'gpt-6.2-sol':[2,.1,10], 'gpt-6.1-sol':[2,.1,10],
  'gpt-6.1-terra':[1,.05,5], 'gpt-6-luna':[.1,.01,.5],
  'gpt-6-astra':[10,1,50], 'gpt-6-sol':[2,.2,10],
  'gpt-5.6-luna':[.2,.02,1.2], 'gpt-5.6-sol':[5,.5,30],
  'gpt-5.5':[5,.5,30], 'gpt-5.4':[2.5,.25,15],
  // Legacy Flash estimate for archived V4 usage, not V4.1 peak pricing.
  'deepseek-v4-flash':[.14,.0028,.28]
}));
const ultra=new Map([['gpt-6.2-astra',3],['gpt-6.2-sol',3],['gpt-6.1-sol',6]]);
const fields=['inputTokens','cacheReadTokens','outputTokens','cacheCreationTokens'];
const round=value=>Math.round(value*1e10)/1e10;
const sum=(rows,key)=>rows.reduce((a,row)=>a+row[key],0);
const complete=(rows,parent)=>fields.every(k=>sum(rows,k)===parent[k])&&
  fields.reduce((n,k)=>n+parent[k],0)===parent.totalTokens;

export function speed(value){
  if(value==='priority'||value==='fast')return 'fast';
  if(value==='standard'||value==='default')return 'standard';
  return value||'unknown';
}

// A missing split means context is unknown. An explicit zero split means
// all requests were checked and none crossed the threshold.
export function contextSplit(raw,tier){
  if(!raw||!fields.every(k=>Number.isSafeInteger(raw[k])&&raw[k]>=0&&raw[k]<=tier[k]))return undefined;
  return Object.fromEntries(fields.map(k=>[k,raw[k]]));
}

function priceModel(model){
  const id=model.name.toLowerCase().replace(/-\d{4}-\d\d-\d\d$/,'');
  const rate=rates.get(id);
  if(!rate)return null;
  const [input,cache,output]=rate;
  const legacy=id==='deepseek-v4-flash';
  const split=complete(model.tiers,model);
  const parts=split?model.tiers:[{...model,tier:'unknown'}];
  let costUSD=0,fastExtraUSD=0,longExtraUSD=0,longTokens=0;
  let estimated=legacy||!split||!!model.cacheCreationTokens;
  for(const part of parts){
    const tier=speed(part.tier);
    let multiplier=1;
    if(tier==='fast'&&!legacy)multiplier=2;
    else if(tier==='flex'&&!legacy)multiplier=.5;
    else if(tier==='ultrafast'&&ultra.has(id))multiplier=ultra.get(id);
    else if(tier==='unknown')estimated=true;
    else if(tier!=='standard')return null;
    const base=x=>x.inputTokens*input+x.cacheReadTokens*cache+x.cacheCreationTokens*input*1.25;
    let charge=base(part)+part.outputTokens*output;
    if(!legacy&&part.long){
      // Premium for the entire qualifying request, not just the excess.
      const extra=base(part.long)+part.long.outputTokens*output*.5;
      longExtraUSD+=extra;
      charge+=extra;
      longTokens+=fields.reduce((n,k)=>n+part.long[k],0);
    }else if(!legacy&&part.inputTokens+part.cacheReadTokens+part.cacheCreationTokens>longThreshold){
      estimated=true;
    }
    if(tier==='fast')fastExtraUSD+=charge*(multiplier-1);
    if(split)part.costUSD=round(charge*multiplier/1e6);
    costUSD+=charge*multiplier;
  }
  return {costUSD:round(costUSD/1e6),fastExtraUSD:round(fastExtraUSD/1e6),
    longExtraUSD:round(longExtraUSD/1e6),longTokens,estimated};
}

export function priceRow(row){
  const original=row.ccusageUSD??row.costUSD;
  const prices=row.models.map(priceModel);
  // Older reports only have a daily cost. Do not add new model costs on
  // top of a daily total which may already contain the same premiums.
  const fallback=!row.models.length||prices.includes(null)||!complete(row.models,row);
  const models=row.models.map((model,i)=>({...model,...(fallback?
    {costUSD:0,fastExtraUSD:0,longExtraUSD:0,longTokens:0,estimated:true}:prices[i]),priceFallback:fallback}));
  return {...row,models,ccusageUSD:original,priceFallback:fallback,
    estimated:fallback||models.some(m=>m.estimated),
    costUSD:fallback?original:round(sum(models,'costUSD')),
    fastExtraUSD:round(sum(models,'fastExtraUSD')),longExtraUSD:round(sum(models,'longExtraUSD'))};
}
