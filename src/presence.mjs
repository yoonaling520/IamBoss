import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createDesktopReader,createSidebarReader} from './desktop.mjs';

// Some rollout names have a second UUID suffix. The first is the thread ID.
const rollout = /^rollout-.*-([a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})(?:_[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})?\.jsonl$/i;
export const staleAfter = 30 * 60_000;
const clean = (text, length) => typeof text === 'string'
  ? Array.from(text.slice(0, 1024).replace(/\s+/g, ' ').trim()).slice(0, length).join('') : '';

export async function* sessions(dir) {
  for (const entry of await fs.readdir(dir, {withFileTypes:true})) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && /^\d{2,4}$/.test(entry.name)) yield* sessions(file);
    const id = entry.isFile() && rollout.exec(entry.name)?.[1];
    if (id) yield {file, id};
  }
}

function parse(line) {
  try { return JSON.parse(line); } catch { return null; }
}

// Walk backwards only as far as the relevant turn. Ignore unfinished writes,
// and bound memory even for huge inline images.
async function* backwards(handle, end, start) {
  let parts = [], length = 0;
  const line = () => Buffer.concat(parts.reverse(), length).toString('utf8');
  while (end > start) {
    const block = Buffer.allocUnsafe(Math.min(65536, end - start));
    end -= block.length;
    const {bytesRead} = await handle.read(block, 0, block.length, end);
    if (bytesRead !== block.length) throw Error('Log changed');
    let right = block.length;
    while (right > 0) {
      const i = block.lastIndexOf(10, right - 1);
      const part = block.subarray(i + 1, right);
      length += part.length;
      if (length <= 8 * 1024 * 1024) parts.push(part);
      else parts = [];
      if (i < 0) break;
      if (length && parts.length) yield line();
      parts = [];
      length = 0;
      right = i;
    }
  }
  if (length && parts.length) yield line();
}

export function userText(event) {
  const p = event.payload;
  if (event.type === 'event_msg' && p?.type === 'user_message') return clean(p.message, 100);
  if (event.type !== 'response_item' || p?.role !== 'user' || !Array.isArray(p.content)) return '';
  const text = p.content.find(c => c?.type === 'input_text' && typeof c.text === 'string'
    && !/^\s*<(environment_context|permissions|skill|system|turn_aborted|user_instructions)\b/i.test(c.text));
  return clean(text?.text, 100);
}

async function inspect(file, stat, previous) {
  const handle = await fs.open(file, 'r');
  try {
    // Windows may keep the last-write time unchanged while Codex holds a file open.
    const old = previous?.ino === stat.ino && previous.size < stat.size ? previous : null;
    const next = {size:stat.size, ino:stat.ino, mtime:stat.mtimeMs, offset:old?.offset || 0};
    if (old?.skip) return {...next, skip:true};
    if (!old?.offset) {
      const head = Buffer.alloc(8192);
      await handle.read(head, 0, head.length, 0);
      if (/"source"\s*:\s*\{\s*"subagent"/.test(head.toString().split('\n',1)[0])) return {...next, skip:true};
    }
    const tail = Buffer.alloc(Math.min(stat.size, 65536));
    await handle.read(tail, 0, tail.length, stat.size-tail.length);
    const boundary = tail.lastIndexOf(10);
    if (boundary < 0) return old || null;
    next.offset = stat.size-tail.length+boundary+1;
    let summary = '', last = 0;
    for await (const line of backwards(handle, next.offset, old?.offset || 0)) {
      if (!last) last = Date.parse(/^\s*\{\s*"timestamp"\s*:\s*"([^"]+)"/.exec(line)?.[1]) || 0;
      if (!line.includes('event_msg') && !line.includes('"user"')) continue;
      const e = parse(line);
      if (!e) continue;
      last ||= Date.parse(e.timestamp) || 0;
      const kind = e.type === 'event_msg' && e.payload?.type;
      if (kind === 'task_complete' || kind === 'turn_complete' || kind === 'turn_aborted') return next;
      if (kind === 'task_started' || kind === 'turn_started') {
        next.task = {started:Date.parse(e.timestamp), last, summary};
        return next;
      }
      summary ||= userText(e);
    }
    if (old?.task) next.task = {...old.task, last:last || old.task.last, summary:summary || old.task.summary};
    return next;
  } finally { await handle.close(); }
}

export function createPresence(home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), now = Date.now,
  readDesktop = createDesktopReader(home), readSidebar = createSidebarReader(home)) {
  let cache = new Map(), titles = new Map(), indexVersion, pending, lastPoll = -Infinity;
  let badges = new Map();
  let seats = [null, null, null];
  async function poll() {
    const current = new Map(), active = new Map(), localIds = new Set();
    let partial = false, logs = true;
    const desktopPoll = readDesktop();
    const sidebarPoll = readSidebar().catch(()=>({state:'unavailable',titles:[]}));
    try {
      for await (const {file,id} of sessions(path.join(home, 'sessions'))) {
        localIds.add(id);
        try {
          const stat = await fs.stat(file);
          let record = cache.get(file);
          if (record?.size !== stat.size || record.mtime !== stat.mtimeMs || record.ino !== stat.ino)
            record = await inspect(file, stat, record);
          if (!record) continue;
          current.set(file, record);
          const task = record.task;
          if (task?.started && now()-task.last < staleAfter && task.last > (active.get(id)?.last || 0))
            active.set(id, {id,...task});
        } catch (error) { if (error.code !== 'ENOENT') partial = true; }
      }
    } catch { logs=false; }
    cache = current;
    if (active.size) {
      try {
        const index = path.join(home,'session_index.jsonl');
        const stat = await fs.stat(index);
        const version = stat.size+'-'+stat.mtimeMs;
        if (version !== indexVersion) {
          titles = new Map();
          for (const line of (await fs.readFile(index,'utf8')).split('\n')) {
            const item = parse(line);
            if (item?.id && item.thread_name) titles.set(item.id, clean(item.thread_name, 80));
          }
          indexVersion = version;
        }
      } catch { titles.clear(); indexVersion = undefined; }
    }
    const desktop = await desktopPoll;
    // Desktop timestamps describe observations, not exact task start times.
    // Status 3 also occurs on background turns absent from active_chat_turns.
    // Discard stale catalog entries and let a local rollout win any collision.
    for (const row of desktop.rows) {
      const id=row.id;
      if (typeof id!=='string' || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) || localIds.has(id)||active.has(id)) continue;
      const recent = ms=>Number.isFinite(ms) && ms<=now()+5000 && now()-ms<staleAfter;
      const direct=recent(row.observed);
      const observed=direct?row.observed:Math.round(row.updated*1000);
      if (!direct && (row.status!==3 || !recent(observed))) continue;
      active.set(id,{id,source:'chatgpt',signal:direct?'active':'background',observed,
        title:clean(row.title,80)||'ChatGPT · '+id.slice(-8),started:null,summary:''});
    }
    // Sidebar items may appear in both a project and Recents. UI Automation
    // has no thread id, so never invent a deep link or use these for hours.
    const sidebar=await sidebarPoll;
    const known=new Set([...active.values()].map(t=>t.title||titles.get(t.id)).filter(Boolean));
    const nextBadges=new Map();
    for(const raw of sidebar.titles){
      const title=clean(raw,80);
      if(!title||known.has(title)||nextBadges.has(title))continue;
      const task=badges.get(title)||{id:'sidebar-'+randomUUID(),source:'chatgpt',
        signal:'sidebar',observed:now(),title,started:null,summary:''};
      nextBadges.set(title,task);
      active.set(task.id,task);
    }
    badges=nextBadges;
    // Keep existing assignments stable, then fill vacancies oldest first.
    seats = seats.map(id => active.has(id) ? id : null);
    const queue = [...active.values()].filter(t => !seats.includes(t.id)).sort((a,b) => (a.started??a.observed)-(b.started??b.observed));
    seats = seats.map(id => id || queue.shift()?.id || null);
    const available=logs||desktop.state==='ready'||sidebar.state==='ready';
    return {available, desktop:desktop.state, sidebar:sidebar.state, logs, partial,
      waiting:queue.length, queued:queue.map(t=>(t.source==='chatgpt'?'ChatGPT':'Codex')+' · '+(t.title||titles.get(t.id)||t.id.slice(-8))), seats:seats.map(id => {
      if (!id) return null;
      if (active.get(id).source==='chatgpt') return active.get(id);
      const {started,summary} = active.get(id);
      return {id, started, summary, title:titles.get(id) || 'Codex · '+id.slice(-8)};
    })};
  }
  return () => {
    if (!pending || now()-lastPoll >= 1500) {
      lastPoll = Infinity;
      pending = poll().finally(() => { lastPoll = now(); });
    }
    return pending;
  };
}
