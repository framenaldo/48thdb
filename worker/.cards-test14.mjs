// the safety net and the limits: a copy, put back, turned back to a minute, undone, the daily drill, and who is turned away. The store is made up, but it can really be turned back
import { cardsRoute, CardBank } from './cards.js';
import { backTick, backOk, makeCopy } from './cardback.js';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))), D3 = { ...data, series: data.series.slice(-3) };
globalThis.fetch = async (u) => (/cards\.json/.test(u) ? { ok: true, json: async () => D3 } : { ok: false });
globalThis.setTimeout = ((real) => (f, ms) => { skew += ms; return real(f, 0); })(setTimeout); let skew = 0; const real = Date.now; Date.now = () => real() + skew + 864e5;   // the waits are only counted
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const objs = {}, clone = (x) => structuredClone(x);
function make(name) {
  const o = { mem: new Map(), log: [], next: null, bank: null };
  const note = () => o.log.push([Date.now(), clone(o.mem)]);
  o.storage = { get: async (k) => clone(o.mem.get(k)), put: async (k, v) => { if (typeof k === 'object') { if (Object.keys(k).length > 128) throw new Error('128'); for (const [a, b] of Object.entries(k)) o.mem.set(a, clone(b)); } else o.mem.set(k, clone(v)); note(); },
    delete: async (k) => { if (Array.isArray(k) && k.length > 128) throw new Error('128'); for (const x of [].concat(k)) o.mem.delete(x); note(); }, deleteAll: async () => { o.mem.clear(); note(); },
    list: async ({ prefix = '', startAfter = '', limit = 1e9 }) => new Map([...o.mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, limit).map(([k, v]) => [k, clone(v)])),
    transaction: async (f) => { const was = clone(o.mem); try { return await f(o.storage); } catch (e) { o.mem = was; throw e; } },
    getCurrentBookmark: async () => { note(); return 'b' + (o.log.length - 1); }, getBookmarkForTime: async (t) => 'b' + o.log.findLastIndex((x) => x[0] <= t), onNextSessionRestoreBookmark: async (b) => { note(); o.next = +b.slice(1); return 'b' + (o.log.length - 1); } };
  const start = () => { o.bank = new CardBank({ storage: o.storage, waitUntil: () => {}, blockConcurrencyWhile: (f) => f(), abort: () => { if (o.next !== null) { o.mem = clone(o.log[o.next][1]); o.next = null; note(); } start(); } }); };
  start(); return o;
}
const kv = new Map(), IAM = { get: async (k, t) => { const x = kv.get(k); return !x ? null : t === 'json' ? JSON.parse(x.v) : x.v; }, put: async (k, v, o = {}) => { kv.set(k, { v, m: o.metadata, ttl: o.expirationTtl }); }, list: async ({ prefix }) => ({ list_complete: true, keys: [...kv].filter(([k]) => k.startsWith(prefix)).map(([name, x]) => ({ name, metadata: x.m })) }) };
const hits = {}, lim = (n) => ({ limit: async ({ key }) => ({ success: (hits[key] = (hits[key] || 0) + 1) <= n }) });
const env = { IAM, RATE_ME: lim(120), RATE_IP: lim(600), CARDS: { idFromName: (n) => n, get: (n) => ({ fetch: (u, i) => (objs[n] = objs[n] || make(n)).bank.fetch(u instanceof Request ? u : new Request(u, i)) }) } };
const o = { headers: {}, claims: async (r) => { const w = r.headers.get('w'); return w ? { sub: w, email: w + '@x.co', email_verified: true, auth_time: 9e9 } : null; }, owner: async (r) => r.headers.get('w') === 'O' };
const call = async (w, path, body, x = {}) => { const u = 'https://api.test/cards' + path, r = await cardsRoute(new Request(u, { method: body ? 'POST' : 'GET', headers: { ...(w ? { w } : {}), 'cf-connecting-ip': '1.1.1.1', ...x }, body: body && JSON.stringify(body) }), env, new URL(u), o); return [r.status, await r.json(), r.headers]; };
let s, r;
await call('O', '/lot', { id: '*', g: 9, h: 30, c: 90 }); for (const w of ['A', 'B', 'C']) await call(w, '/open', { kind: 'wk' });
const bank = objs.bank, users = () => JSON.stringify([...bank.mem].filter(([k]) => /^(m|lot|back):/.test(k)).sort()), held = () => [...bank.mem].filter(([k]) => k.startsWith('m:')).reduce((a, [, v]) => a + Object.values(v.s).flat().length, 0);
ok(held() === 15, 'three packs opened: 15 cards held');
// who may
[s] = await call('A', '/back'); ok(s === 403, 'a reader may not look'); [s] = await call('A', '/back', { act: 'turn', at: Date.now() - 1000 }); ok(s === 403, 'nor turn it back'); [s] = await call(null, '/back'); ok(s === 401, 'nor anyone signed out');
for (const p of ['/job/copy', '/job/load', '/job/turn', '/job/clear', '/job/begin']) { [s] = await call('A', p, { at: 1 }, { 'x-job': '1' }); const [t] = await call('O', p, { at: 1 }, { 'x-job': '1' }); if (s !== 404 || t !== 404) ok(false, 'the bank’s own jobs are out of reach: ' + p + s + t); } ok(held() === 15, 'the bank’s own jobs cannot be reached through the site');
// a copy
let c = await makeCopy(env); ok(c.ok && c.held === 15 && c.out === 15 && c.m === 3, 'a copy counts every reader and card: ' + JSON.stringify([c.m, c.held, c.out]));
const key = [...kv.keys()].find((k) => k.startsWith('cb:')); ok(kv.get(key).ttl === 14 * 86400, 'kept 14 days'); const txt = await new Response(new Blob([kv.get(key).v]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); ok(!/•••|"em:/.test(txt) && !/@x\.co/.test(txt), 'no address in it, not even a hidden one');
// turned back to a minute
const was = users(), t0 = Date.now(); skew += 60e3; await call('D', '/open', { kind: 'wk' }); const later = users(); ok(later !== was, 'a fourth pack opened after');
[s, r] = await call('O', '/back', { act: 'turn', at: t0 + 1000 }); ok(s === 200 && users() === was, 'turned back: just as it was, the pack not opened'); ok(r.log[0].un && !('undo' in r.log[0]) && r.copies.length === 2 && r.copies[0].why === 'before', 'a copy was made first, and it can be undone');
[s] = await call('D', '/open', { kind: 'wk' }); ok(s === 200, 'and the bank goes on: the fourth may open it again'); ok(held() === 20, '20 held');
[s] = await call('O', '/back', { act: 'undo', at: 5 }); ok(s === 409, 'an undo of what is not the last is refused'); [s] = await call('O', '/back', { act: 'undo', at: r.log[0].at }); ok(s === 200 && users() === later, 'undone: as it was before the turn');
for (const at of [Date.now() + 1e6, Date.now() - 40 * 864e5, 'x', 0]) { [s] = await call('O', '/back', { act: 'turn', at }); if (s !== 400) ok(false, 'a time out of reach ' + at); } ok(users() === later, 'a time out of reach is refused');
// the bank lost
bank.mem.clear(); await call('Z', '/me'); [s, r] = await call('O', '/back', { act: 'load', key }); ok(s === 200 && users() === was && !bank.mem.has('m:' + 'Z'), 'the bank lost, put back from a copy'); ok(held() === 15, 'with every card');
[s] = await call('O', '/back', { act: 'load', key: 'cb:none' }); ok(s === 404, 'a copy that is not there');
// a copy as they were made before 29 Dec 2026 (no line's end at the last), and one cut short
{ const txt0 = await new Response(new Blob([kv.get(key).v]).stream().pipeThrough(new DecompressionStream('gzip'))).text(), z = await new Response(new Blob([txt0.trimEnd()]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(), good = kv.get(key).v;
  bank.mem.clear(); kv.get(key).v = z; [s] = await call('O', '/back', { act: 'load', key }); ok(s === 200 && users() === was, 'an older copy goes back too');
  const now0 = users(); kv.get(key).v = z.slice(0, z.byteLength - 400); s = await call('O', '/back', { act: 'load', key }).then((x) => x[0], () => 'threw'); ok(s !== 200 && users() === now0, 'one cut short changes nothing: ' + s); kv.get(key).v = good; }
// a big one
for (let i = 0; i < 1700; i++) bank.mem.set('m:big' + i, { c: {}, s: { 'kimi:bnk-l:c': [i + 100] }, ck: [], n: 1 }); c = await makeCopy(env); ok(c.ok && c.m === 1703, 'more readers than one page of the store: ' + c.m); ok(c.held !== c.out, 'and it says when the cards do not add up');
for (let i = 0; i < 1700; i++) bank.mem.delete('m:big' + i);
// the clock and the drill
await backTick(env, Date.parse('2026-12-29T00:17:00Z')); let d = await IAM.get('cbs:drill', 'json'); ok(d.ok === 1, 'the first copy is tried at once: ' + JSON.stringify(d)); ok(objs.drill.mem.size === 0, 'and the spare bank emptied'); ok(users() === was, 'the real one untouched');
[s, r] = await call(null, '/back/ok'); ok(s === 200 && r.ok && Object.keys(r).length === 3, 'anyone is told only that it holds: ' + JSON.stringify(r)); skew += 14 * 36e5; ok(!(await backOk(env)).ok, 'and that it does not, 14 hours on');
[s, r] = await call('O', '/back', { act: 'copy' }); ok(s === 200 && r.last.ok && r.copies[0].fit, 'one made by hand'); const put = IAM.put; IAM.put = async (k, v, x) => { if (k.startsWith('cb:')) throw new Error('kv down'); return put(k, v, x); }; const n0 = users(); [s, r] = await call('O', '/back', { act: 'turn', at: Date.now() - 5000 }); ok(s === 502 && users() === n0, 'no copy, no turning back'); [s, r] = await call('O', '/back', { act: 'copy' }); ok(s === 502 && /kv down/.test(r.last.err), 'and a copy that failed says so'); IAM.put = put;
// how often
let good = 0; for (let i = 0; i < 130; i++) { [s, r] = await call('F', '/me'); good += s === 200; } ok(good === 120 && s === 429 && r.error === 'slow', 'an account is let in 120 times: ' + good); [s] = await call('G', '/me'); ok(s === 200, 'another is not held up by it'); [s] = await call('O', '/left'); let own = 0; for (let i = 0; i < 300; i++) own += (await call('O', '/left'))[0] === 200; ok(own === 300, 'nor the owner');
good = 0; for (let i = 0; i < 620; i++) good += (await call(null, '/gift?c=X'))[0] !== 429; ok(good <= 600 && good > 590, 'signed out, an address 600 times: ' + good); [s] = await call('G', '/me'); ok(s === 200, 'and signed-in readers behind it go on');
env.RATE_ME = { limit: async () => { throw new Error('down'); } }; [s] = await call('F', '/me'); ok(s === 200, 'a counter that fails lets everyone in');
