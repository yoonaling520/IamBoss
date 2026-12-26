import {contextSplit,priceRow,rateVersion,speed} from './pricing.mjs';
export const FIELDS=['inputTokens','outputTokens','cacheReadTokens','cacheCreationTokens','reasoningOutputTokens','totalTokens','costUSD'];
const count=(n)=>Number.isSafeInteger(n)&&n>=0?n:0;
const money=n=>Number.isFinite(n)&&n>=0?n:0;
export function metrics(x={}){const m={};for(const k of FIELDS)m[k]=k==='costUSD'?money(x[k]):count(x[k]); if(!m.totalTokens)m.totalTokens=m.inputTokens+m.outputTokens+m.cacheReadTokens+m.cacheCreationTokens;return m}
export function add(a,b){const o={};for(const k of FIELDS)o[k]=(a[k]||0)+(b[k]||0);return o}
export function sum(rows){return rows.reduce(add,metrics())}
function tiers(data){
  return (Array.isArray(data)?data:[]).map(t=>{
    const part={tier:speed(String(t.tier||'unknown').slice(0,32)),...metrics(t)};
    const long=contextSplit(t.long,part);
    if(long)part.long=long;
    return part;
  });
}
export function reprice(report){
  const rows=report.rows.map(priceRow);
  const totals=sum(rows.map(metrics));
  for(const key of ['ccusageUSD','fastExtraUSD','longExtraUSD'])totals[key]=rows.reduce((n,r)=>n+r[key],0);
  return {...report,rateVersion,rows,totals};
}
function validateDates(rows){
  const seen=new Set();
  for(const {date} of rows){
    const day=new Date(date+'T00:00:00Z');
    if(typeof date!=='string'||!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==date)throw Error('无效的统计日期：'+date);
    if(seen.has(date))throw Error('统计包含重复日期，请重新导出。');
    seen.add(date);
  }
}
export function normalizeReport(raw){
  const granularity=Array.isArray(raw.daily)?'daily':Array.isArray(raw.weekly)?'weekly':null;
  if(!granularity)throw Error('需要 ccusage codex daily --json 或 weekly --json 的输出。');
  const rows=raw[granularity].map(r=>{
    const date=String(r.date||r.day||r.week||'');
    const models=Object.entries(r.models||{}).map(([name,m])=>({name:String(name).slice(0,120),...metrics(m),isFallback:!!m.isFallback,tiers:tiers(m.tierBreakdowns)}));
    return {date,...metrics(r),models}
  }).sort((a,b)=>a.date.localeCompare(b.date));
  validateDates(rows);
  return reprice({granularity,rows,unpricedModels:Array.isArray(raw.totals?.unpricedModels)?raw.totals.unpricedModels.map(x=>String(x).slice(0,120)):[]});
}
export function validSnapshot(x){
  if(!x||x.schema!==1||!(/^[0-9a-f-]{36}$/i.test(x.deviceId))||!Array.isArray(x.rows)||!['daily','weekly'].includes(x.granularity))throw Error('无效的设备快照');
  // Reconstruct exclusively from metric fields; do not trust arbitrary data in a Git repository.
  validateDates(x.rows);
  if(typeof x.updatedAt!=='string'||!Number.isFinite(Date.parse(x.updatedAt)))throw Error('无效的快照更新时间');
  const rows=x.rows.map(r=>({date:r.date,...metrics(r),ccusageUSD:money(r.ccusageUSD??r.costUSD),
    models:(Array.isArray(r.models)?r.models:[]).map(m=>({name:String(m.name).slice(0,120),...metrics(m),isFallback:!!m.isFallback,tiers:tiers(m.tiers)}))}));
  return reprice({schema:1,deviceId:x.deviceId,label:String(x.label||'Device').slice(0,60),platform:String(x.platform||'').slice(0,30),updatedAt:new Date(x.updatedAt).toISOString(),granularity:x.granularity,rows,unpricedModels:(Array.isArray(x.unpricedModels)?x.unpricedModels:[]).map(v=>String(v).slice(0,120))});
}
export function mergeSnapshots(local, remote){
  const by=new Map();
  for(const raw of [...remote,...(local?[local]:[])]){const s=validSnapshot(raw);const old=by.get(s.deviceId);if(!old||s.updatedAt>=old.updatedAt)by.set(s.deviceId,s)}
  return [...by.values()].sort((a,b)=>a.label.localeCompare(b.label));
}
