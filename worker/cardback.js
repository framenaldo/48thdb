/* The cards' safety net (the owner, 28 Dec 2026). Two ways back, for two kinds of trouble:
 *  - Cloudflare keeps every change of the bank for 30 days, so the whole bank can be turned back to any minute of them (`turn`), and that undone.
 *  - Four times a day a copy of the bank goes to KV, a store of its own, kept 14 days: for the day the bank itself is gone (`load`).
 * Once a day a spare bank ('drill') is filled from the newest copy, turned back and forward again, and emptied: a copy nobody has tried to
 * put back is not a copy. The bank's part is `bankJob`, reached only from here (`x-job`, which cardsRoute never passes on). */
const PRE = 'cb:', KEEP = 14 * 86400, PART = 20e6, DAY = 864e5, REACH = 29 * DAY, PAGE = 200;
export const BACK_CRON = '17 0,6,12,18 * * *', BACK_FROM = Date.parse('2026-12-26T18:00:00+07:00');
/* not copied: the masked addresses (`em:`, written again at the reader's next visit), what gate.js notes for 14 days (`nt:`), what the list of throw-away mail says of a service (`tw:`, asked again by itself), a photo question's tokens, and the first server part's leavings */
const SKIP = /^(em:|nt:|tw:|ntsalt$|pt:|u:|t:|drill$|actNew$|actRe$)/;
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
/* a few hundred at a time, never the whole bank at once: on 29 Dec 2026 it had grown past what one object may hold (128 MB), the copy failed and
   the bank started again under the readers' hands. So the bank is squeezed as it is read, and a copy is read line by line as it is opened */
const pages = async function* (st) { for (let last = ''; ;) { const l = await st.list({ limit: PAGE, ...(last ? { startAfter: last } : {}) }); if (l.size) yield l; if (l.size < PAGE) return; last = [...l.keys()].pop(); } };
const rows = async function* (b) {
  const z = new DecompressionStream('gzip'), w = z.writable.getWriter(), r = z.readable.getReader();
  (async () => { for (let i = 0; i < b.byteLength; i += 65536) await w.write(new Uint8Array(b, i, Math.min(65536, b.byteLength - i))); await w.close(); })().catch(() => {});   // fed as it is read, or all of it lies open at once; one cut short is told by the reader
  const dec = new TextDecoder(); let left = '';
  for (;;) { const { done, value } = await r.read(), l = (left + (done ? dec.decode() : dec.decode(value, { stream: true }))).split('\n'); left = done ? '' : l.pop(); const out = l.filter(Boolean).map((x) => JSON.parse(x)); if (out.length) yield out; if (done) return; }
};

/* ---------- inside the bank ---------- */
export async function bankJob(bank, path, request) {
  const { state } = bank, st = state.storage;
  /* the whole bank as lines of [key, value], squeezed. The bank does nothing else till it is done (`alone`), so a swap is never caught half way */
  const alone = (f) => (state.blockConcurrencyWhile ? state.blockConcurrencyWhile(() => f().catch((e) => ({ err: e }))).then((x) => { if (x && x.err) throw x.err; return x; }) : f());   // a throw inside it would start the bank again
  if (path === '/job/copy') {
    if (bank.forget) await bank.forget();
    const sum = { ...none(), raw: 0 }, enc = new TextEncoder();
    const b = await alone(async () => {
      const z = new CompressionStream('gzip'), w = z.writable.getWriter(), got = new Response(z.readable).arrayBuffer(); got.catch(() => {});
      for await (const l of pages(st)) {
        let t = ''; for (const [k, v] of l) { if (SKIP.test(k)) continue; count(sum, k, v); t += JSON.stringify([k, v]) + '\n'; }
        if (t) { const x = enc.encode(t); sum.raw += x.byteLength; await w.write(x); }
      }
      await w.close(); return got;
    });
    return new Response(b, { headers: { 'x-sum': JSON.stringify(sum) } });
  }
  /* a copy put back in place of what is there: all of it or none. It is read through once before anything is touched, then written as one transaction */
  if (path === '/job/load') {
    const b = await request.arrayBuffer(), sum = none(), has = new Set();
    try { for await (const l of rows(b)) for (const [k, v] of l) { has.add(k); count(sum, k, v); } } catch (e) { return say({ error: 'broken' }, 400); }
    if (!has.has('lots') || !sum.m) return say({ error: 'empty' }, 400);
    const undo = st.getCurrentBookmark ? await st.getCurrentBookmark().catch(() => '') : '';
    await alone(() => st.transaction(async (tx) => {
      const drop = []; for await (const l of pages(tx)) for (const k of l.keys()) if (!SKIP.test(k) && !has.has(k)) drop.push(k);
      for (let i = 0; i < drop.length; i += 128) await tx.delete(drop.slice(i, i + 128));
      for await (const l of rows(b)) for (let i = 0; i < l.length; i += 128) await tx.put(Object.fromEntries(l.slice(i, i + 128)));
    }));
    bank.moves++; bank.sum = null;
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
  /* a day checked in on, kept with that reader's cards (cards.js, `ckKnown`). Somebody who has never opened the cards page is looked up there the first time */
  if (path === '/job/ck') { const { h, d, e } = await request.json(), u = await st.get('m:' + h); if (u && u.cs && !(u.cd || {})[d]) { u.cd = { ...u.cd, [d]: e }; await st.put('m:' + h, u); } return say({ ok: 1 }); }
  /* clips sent to an activity since this was last asked, and how many are waiting (push.js tells the owner) */
  if (path === '/job/clips') {
    const n = (await st.get('actNew')) || 0; if (!n) return say({ n: 0 }); const again = (await st.get('actRe')) || 0; await st.delete('actNew'); if (again) await st.delete('actRe');
    let wait = 0, last = null; for (const [k, x] of await st.list({ prefix: 'as:' })) if (x.st === 'wait') { wait++; if (!last || x.at > last.at) last = { at: x.at, c: k.split(':')[1] }; }
    return say({ n, again, wait, name: last ? ((await st.get('ac:' + last.c)) || {}).name || '' : '' });
  }
  /* for the site's own count of what people do (stats.js), from before anything was counted as it happens: what `use` holds with the New Year boxes so far, and the readers' own
     lists of swaps and gifts, some readers at a time, added up by the day. Sums alone leave here */
  if (path === '/job/use') { let ny = 0; for (const [, o] of await st.list({ prefix: 'lot:ny-' })) for (const n of Object.values(o)) if (n > 0) ny += n; return say({ now: Date.now(), d: ((await st.get('use')) || {}).d || {}, ny }); }
  if (path === '/job/swaps') {
    const { after, cut } = await request.json(), l = await st.list({ prefix: 'hs:', limit: 60, ...(after ? { startAfter: after } : {}) }), d = {};
    for (const [, x] of l) for (const { t, at } of Array.isArray(x) ? x : []) if (at < cut && (t === 'swap' || t === 'gave')) { const k = new Date(at + 7 * 36e5).toISOString().slice(0, 10), o = d[k] = d[k] || { swap: 0, give: 0 }; o[t === 'swap' ? 'swap' : 'give']++; }
    return say({ d, last: l.size < 60 ? '' : [...l.keys()].pop() });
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
  const r = await at(env, name).fetch('https://bank/job/' + path, { method: 'POST', headers: { 'x-job': '1' }, body: body === undefined ? undefined : typeof body === 'string' || body instanceof ArrayBuffer ? body : JSON.stringify(body) });
  if (!r.ok) throw new Error(path + ' ' + ((await r.json().catch(() => ({}))).error || r.status));
  return r;
}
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
    const b = await r.arrayBuffer(), key = PRE + new Date(now).toISOString(), parts = Math.ceil(b.byteLength / PART), meta = { at: now, why, ...sum, b: b.byteLength, parts, sha: await hash(b) };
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
    step('load'); const c = copy || (await copies(env))[0], { sum } = await (await J('load', await read(env, c.key, c.parts))).json();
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
  const t = await env.IAM.get('cbs:try'); if (t) { await env.IAM.delete('cbs:try'); const n = t === 'copy' ? await makeCopy(env, 'hand') : null, c = n ? n.ok && { key: PRE + new Date(n.at).toISOString(), ...n } : (await copies(env))[0]; if (c) await drill(env, c); }   // the try-out, asked for by hand ('copy': a new copy first)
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
  const old = src && await read(env, src.key, src.parts);
  const c = await makeCopy(env, 'before'); if (!c.ok && act !== 'load') return [{ error: 'copy' }, 502];   // never without a copy of what is there now; a bank that is lost has none to give
  if (act === 'load') { const r = await (await job(env, 'bank', 'load', old)).json(); e = { at: Date.now(), how: 'copy', to: src.at, undo: r.undo }; }
  else { const r = await (await job(env, 'bank', 'turn', act === 'undo' ? { mark: l[0].undo } : { at: to })).json(); e = { at: Date.now(), how: act === 'undo' ? 'undo' : 'time', to: act === 'undo' ? l[0].at : to, undo: r.undo }; }
  await env.IAM.put('cbs:log', JSON.stringify([e, ...l].slice(0, 20)));
  await wait(1200);
  return [{ ...(await look()), log: [e, ...l].slice(0, 5).map(({ undo, ...x }, i) => ({ ...x, un: !i && !!undo })), done: 1 }];
}
