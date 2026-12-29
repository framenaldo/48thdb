/* The cards' safety net (the owner, 28 Dec 2026). Two ways back, for two kinds of trouble:
 *  - Cloudflare keeps every change of the bank for 30 days, so the whole bank can be turned back to any minute of them (`turn`), and that undone.
 *  - Four times a day a copy of the bank goes to KV, a store of its own, kept 14 days: for the day the bank itself is gone (`load`).
 * Once a day a spare bank ('drill') is filled from the newest copy, turned back and forward again, and emptied: a copy nobody has tried to
 * put back is not a copy. The bank's part is `bankJob`, reached only from here (`x-job`, which cardsRoute never passes on). */
const PRE = 'cb:', KEEP = 14 * 86400, PART = 20e6, DAY = 864e5, REACH = 29 * DAY, PAGE = 500;
export const BACK_CRON = '17 0,6,12,18 * * *', BACK_FROM = Date.parse('2026-12-26T18:00:00+07:00');
/* not copied: the masked addresses (`em:`, written again at the reader's next visit), what gate.js notes for 14 days (`nt:`), a photo question's tokens, and the first server part's leavings */
const SKIP = /^(em:|nt:|ntsalt$|pt:|u:|t:|drill$|actNew$|actRe$)/;
/* Cloudflare writes its record of the changes in batches, up to about two minutes apart (seen 28 Dec 2026): a turn lands on the last batch before the minute asked for */
const SETTLE = 170e3;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const say = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
const count = (sum, k, v) => {
  sum.keys++;
  if (k.startsWith('m:')) { sum.m++; for (const l of Object.values(v.s || {})) sum.held += l.length; }
  if (k.startsWith('lot:')) for (const n of Object.values(v)) if (n > 0) sum.out += n;
};
const none = () => ({ keys: 0, m: 0, held: 0, out: 0 });

/* ---------- inside the bank ---------- */
export async function bankJob(bank, path, request) {
  const { state } = bank, st = state.storage;
  /* the whole bank as lines of [key, value]. Nothing else is let in while storage is being read, so a swap is never caught half way */
  if (path === '/job/copy') {
    if (bank.forget) await bank.forget();
    const out = [], sum = none();
    for (let last = ''; ;) {
      const l = await st.list({ limit: PAGE, ...(last ? { startAfter: last } : {}) });
      for (const [k, v] of l) { last = k; if (SKIP.test(k)) continue; count(sum, k, v); out.push(JSON.stringify([k, v])); }
      if (l.size < PAGE) break;
    }
    return new Response(out.join('\n'), { headers: { 'x-sum': JSON.stringify(sum) } });
  }
  /* a copy put back in place of what is there: all of it or none (writes with no wait between them go down together) */
  if (path === '/job/load') {
    const rows = (await request.text()).split('\n').filter(Boolean).map((x) => JSON.parse(x)), sum = none(), has = new Set(rows.map((r) => r[0]));
    for (const [k, v] of rows) count(sum, k, v);
    if (!has.has('lots') || !sum.m) return say({ error: 'empty' }, 400);
    const undo = st.getCurrentBookmark ? await st.getCurrentBookmark().catch(() => '') : '', drop = [];
    for (let last = ''; ;) { const l = await st.list({ limit: PAGE, ...(last ? { startAfter: last } : {}) }); for (const k of l.keys()) { last = k; if (!SKIP.test(k) && !has.has(k)) drop.push(k); } if (l.size < PAGE) break; }
    const all = [];
    for (let i = 0; i < drop.length; i += 128) all.push(st.delete(drop.slice(i, i + 128)));
    for (let i = 0; i < rows.length; i += 128) all.push(st.put(Object.fromEntries(rows.slice(i, i + 128))));
    await Promise.all(all); bank.moves++; bank.sum = null;
    return say({ sum, undo });
  }
  /* back to a minute, or to the very mark an earlier turn left. It happens as the bank starts again, a moment after the answer has gone */
  if (path === '/job/turn') {
    const b = await request.json(), undo = await st.onNextSessionRestoreBookmark(b.mark || await st.getBookmarkForTime(b.at));
    state.waitUntil(wait(150).then(() => state.abort('turned back')));
    return say({ undo });
  }
  /* swaps and gifts from before the bank wrote them down (26-28 Dec 2026), worked out from its past states: into each reader's own log, once however often it is sent */
  if (path === '/job/old') {
    const all = await request.json(), put = {}; let n = 0;
    for (const [h, l] of Object.entries(all)) { if (!(await st.get('m:' + h))) continue; const x = await bank.noted(h, ...l); if (Object.keys(x).length) { Object.assign(put, x); n++; } }
    const keys = Object.keys(put), w = []; for (let i = 0; i < keys.length; i += 128) w.push(st.put(Object.fromEntries(keys.slice(i, i + 128).map((k) => [k, put[k]])))); await Promise.all(w);
    return say({ n });
  }
  /* clips sent to an activity since this was last asked, and how many are waiting (push.js tells the owner) */
  if (path === '/job/clips') {
    const n = (await st.get('actNew')) || 0; if (!n) return say({ n: 0 }); const again = (await st.get('actRe')) || 0; await st.delete('actNew'); if (again) await st.delete('actRe');
    let wait = 0, last = null; for (const [k, x] of await st.list({ prefix: 'as:' })) if (x.st === 'wait') { wait++; if (!last || x.at > last.at) last = { at: x.at, c: k.split(':')[1] }; }
    return say({ n, again, wait, name: last ? ((await st.get('ac:' + last.c)) || {}).name || '' : '' });
  }
  /* the spare bank's own: never on one that holds cards */
  if (path === '/job/begin') { if (await st.get('lots') && !(await st.get('drill'))) return say({ error: 'real' }, 409); await st.deleteAll(); await st.put('drill', 1); return say({ ok: 1 }); }
  if (!(await st.get('drill'))) return say({ error: 'real' }, 409);
  if (path === '/job/set') { await st.put('drill', Number((await request.json()).n)); return say({ ok: 1 }); }
  if (path === '/job/get') return say({ n: await st.get('drill') });
  if (path === '/job/clear') { await st.deleteAll(); return say({ ok: 1 }); }
  return say({ error: 'where' }, 404);
}

/* ---------- outside it ---------- */
const at = (env, name) => env.CARDS.get(env.CARDS.idFromName(name));
async function job(env, name, path, body) {
  const r = await at(env, name).fetch('https://bank/job/' + path, { method: 'POST', headers: { 'x-job': '1' }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  if (!r.ok) throw new Error(path + ' ' + ((await r.json().catch(() => ({}))).error || r.status));
  return r;
}
const gz = (s) => new Response(s.pipeThrough(new CompressionStream('gzip'))).arrayBuffer(), ungz = (b) => new Response(new Response(b).body.pipeThrough(new DecompressionStream('gzip'))).text();
const hash = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
async function read(env, key, parts) {
  const l = await Promise.all([...Array(parts)].map((_, i) => env.IAM.get(i ? `${key}/${i}` : key, 'arrayBuffer'))); if (l.some((x) => !x)) throw new Error('part');
  return new Blob(l).arrayBuffer();
}
/* a copy made, read back and found the same before it counts as one */
export async function makeCopy(env, why = 'clock') {
  const now = Date.now(), last = { at: now, why };
  try {
    const r = await job(env, 'bank', 'copy'), sum = JSON.parse(r.headers.get('x-sum')); if (!sum.m) throw new Error('empty');
    const b = await gz(r.body), key = PRE + new Date(now).toISOString(), parts = Math.ceil(b.byteLength / PART), meta = { at: now, why, ...sum, b: b.byteLength, parts, sha: await hash(b) };
    for (let i = parts - 1; i >= 0; i--) await env.IAM.put(i ? `${key}/${i}` : key, b.slice(i * PART, (i + 1) * PART), { expirationTtl: KEEP, metadata: i ? {} : meta });   // the one that is listed goes last
    if (await hash(await again(() => read(env, key, parts))) !== meta.sha) throw new Error('differs');
    Object.assign(last, meta, { ok: 1 });
  } catch (e) { last.err = String((e && e.message) || e).slice(0, 80); console.log('card copy', last.err); }
  await env.IAM.put('cbs:last', JSON.stringify(last));
  return last;
}
async function copies(env) {
  const out = []; let cursor;
  do { const l = await env.IAM.list({ prefix: PRE, cursor }); for (const k of l.keys) if (k.metadata && k.metadata.at) out.push({ key: k.name, ...k.metadata }); cursor = l.list_complete ? '' : l.cursor; } while (cursor);
  return out.sort((a, b) => b.at - a.at);
}
/* the bank starting again answers nothing for a moment, nor may a copy just written */
async function again(f) { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i > 5) throw e; await wait(500); } } }
export async function drill(env, copy) {
  const d = { at: Date.now() }, J = (p, b) => job(env, 'drill', p, b), get = () => again(async () => (await (await J('get')).json()).n), step = (s) => { d.step = s; };
  try {
    step('begin'); await J('begin');
    step('load'); const c = copy || (await copies(env))[0], { sum } = await (await J('load', await ungz(await read(env, c.key, c.parts)))).json();
    for (const k of ['keys', 'm', 'held', 'out']) if (sum[k] !== c[k]) throw new Error('count ' + k);
    step('turn'); await J('set', { n: 7 }); await wait(SETTLE); const then = Date.now(); await wait(4000); await J('set', { n: 8 });
    const { undo } = await (await J('turn', { at: then })).json(); await wait(1500); let n = await get(); if (n !== 7) throw new Error('back ' + n);
    step('undo'); await J('turn', { mark: undo }); await wait(1500); n = await get(); if (n !== 8) throw new Error('forward ' + n);
    d.ok = 1; delete d.step;
  } catch (e) { d.err = String((e && e.message) || e).slice(0, 80); console.log('card drill', d.step, d.err); }
  await again(() => J('clear')).catch(() => {});
  await env.IAM.put('cbs:drill', JSON.stringify(d));
  return d;
}
/* those old ones wait in KV (`cbs:old`, put there by hand) and go in at the next five minutes */
export async function oldTick(env) {
  if (await env.IAM.get('cbs:try')) { await env.IAM.delete('cbs:try'); const c = (await copies(env))[0]; if (c) await drill(env, c); }   // the try-out, asked for by hand
  const o = await env.IAM.get('cbs:old'); if (!o) return;
  const r = await (await job(env, 'bank', 'old', o)).json(); await env.IAM.put('cbs:olddone', JSON.stringify({ at: Date.now(), ...r })); await env.IAM.delete('cbs:old');
}
export async function backTick(env, time) {
  const c = await makeCopy(env);
  if (c.ok && (new Date(time).getUTCHours() === 18 || !((await env.IAM.get('cbs:drill', 'json')) || {}).ok)) await drill(env, { key: PRE + new Date(c.at).toISOString(), ...c });
}

/* told to anyone: whether the net holds, never a figure. The nightly check on GitHub asks it and mails the owner when it does not */
export async function backOk(env) {
  const [l, d] = await Promise.all(['cbs:last', 'cbs:drill'].map((k) => env.IAM.get(k, 'json'))), day = (x, h) => !!(x && x.ok && Date.now() - x.at < h * 36e5);
  return { ok: day(l, 13) && day(d, 49), copy: day(l, 13), tried: day(d, 49) };
}
/* the owner's page (cardsRoute has made sure who is asking) */
export async function backRoute(env, body) {
  const log = async () => (await env.IAM.get('cbs:log', 'json')) || [], look = async () => { const [last, tried, l, list] = await Promise.all([env.IAM.get('cbs:last', 'json'), env.IAM.get('cbs:drill', 'json'), log(), copies(env)]); return { last, tried, log: l.slice(0, 5).map(({ undo, ...x }, i) => ({ ...x, un: !i && !!undo && Date.now() - x.at < REACH })), copies: list.map(({ key, at, why, m, held, out }) => ({ key, at, why, m, held, fit: held === out })), from: Math.max(BACK_FROM, Date.now() - REACH) }; };
  if (!body) return [await look()];
  const { act } = body;
  if (act === 'copy') { const c = await makeCopy(env, 'hand'); return [{ ...(await look()), last: c }, c.ok ? 200 : 502]; }
  if (!['turn', 'undo', 'load'].includes(act)) return [{ error: 'bad' }, 400];
  const l = await log(), to = Number(body.at); let e, src;
  if (act === 'turn' && !(to >= Math.max(BACK_FROM, Date.now() - REACH) && to < Date.now())) return [{ error: 'time' }, 400];
  if (act === 'undo' && !(l[0] && l[0].undo && l[0].at === to && Date.now() - to < REACH)) return [{ error: 'changed' }, 409];
  if (act === 'load' && !(src = (await copies(env)).find((x) => x.key === body.key))) return [{ error: 'gone' }, 404];
  const text = src && await ungz(await read(env, src.key, src.parts));
  const c = await makeCopy(env, 'before'); if (!c.ok && act !== 'load') return [{ error: 'copy' }, 502];   // never without a copy of what is there now; a bank that is lost has none to give
  if (act === 'load') { const r = await (await job(env, 'bank', 'load', text)).json(); e = { at: Date.now(), how: 'copy', to: src.at, undo: r.undo }; }
  else { const r = await (await job(env, 'bank', 'turn', act === 'undo' ? { mark: l[0].undo } : { at: to })).json(); e = { at: Date.now(), how: act === 'undo' ? 'undo' : 'time', to: act === 'undo' ? l[0].at : to, undo: r.undo }; }
  await env.IAM.put('cbs:log', JSON.stringify([e, ...l].slice(0, 20)));
  await wait(1200);
  return [{ ...(await look()), log: [e, ...l].slice(0, 5).map(({ undo, ...x }, i) => ({ ...x, un: !i && !!undo })), done: 1 }];
}
