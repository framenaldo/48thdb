// the check-in's pictures (checkin.js, photos.js, likeness.js): copies are refused, other photos are not. Run: node worker/.checkin-test.mjs
import { checkinRoute } from './checkin.js';
import { CheckinPhotos } from './photos.js';
import { gray, look, pack, unpack, alike } from './likeness.js';
import { readFileSync } from 'node:fs';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const pic = (p) => new Uint8Array(readFileSync(new URL('../' + p, import.meta.url)));

/* ---- a copy or not, on brightness alone: moved and scaled by hand, as this repo has no JPEG writer ---- */
const A = gray(pic('photos/cgm-kwan-cnx.jpg')), B = gray(pic('photos/cgm-else-cnx.jpg')); ok(A && B && A.w > 300, `two pictures read: ${A && A.w}x${A && A.h}`);
const make = (w, h, f) => { const d = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = Math.max(0, Math.min(255, f(x, y))); return { w, h, d }; };
const at = (g, x, y) => { if (x < 0 || y < 0 || x > g.w - 1 || y > g.h - 1) return 0; const i = Math.min(g.w - 2, x | 0), j = Math.min(g.h - 2, y | 0), u = x - i, v = y - j, p = j * g.w + i; return (1 - v) * ((1 - u) * g.d[p] + u * g.d[p + 1]) + v * ((1 - u) * g.d[p + g.w] + u * g.d[p + g.w + 1]); };
const m = unpack(pack(look(A))), is = (g) => alike(m, look(g));
ok(pack(look(A)).length < 3500, 'what is kept of a picture is under 3.5 KB');
ok(is(A).hit, 'the picture itself');
ok(is(make(A.w * 0.7 | 0, A.h * 0.7 | 0, (x, y) => at(A, x / 0.7, y / 0.7))).hit, 'made smaller');
ok(is(make(A.w * 0.85 | 0, A.h * 0.85 | 0, (x, y) => at(A, x + A.w * 0.1, y + A.h * 0.05))).hit, 'cropped');
ok(is(make(A.w, A.w * 2.1 | 0, (x, y) => at(A, x * 1.02, (y - A.w * 0.4) * 1.02))).hit, 'a screenshot, with bars above and below');
ok(is(make(A.w, A.h, (x, y) => at(A, x, y) * 0.7 + 10)).hit, 'made darker');
ok(!is(B).hit, 'another picture');
const turn = (a, px) => make(A.w, A.h, (x, y) => { const X = x - A.w / 2, Y = y - A.h / 2, z = 1 + px * X / A.w; return at(A, (X * Math.cos(a) - Y * Math.sin(a)) / z + A.w / 2, (X * Math.sin(a) + Y * Math.cos(a)) / z + A.h / 2); });
ok(!is(turn(0.035, 0)).hit, 'the same scene, the phone turned two degrees'); ok(!is(turn(0, 0.06)).hit, 'the same scene, from a little to the side');
for (const [n, b] of [['nothing', new Uint8Array(0)], ['not a JPEG', new Uint8Array(900).fill(7)], ['cut short', pic('photos/cgm-kwan-cnx.jpg').slice(0, 9000)]]) { const t = Date.now(); gray(b); ok(Date.now() - t < 500, `a file with ${n} does no harm`); }

/* ---- the whole check-in ---- */
const kv = new Map(), old = '0'.repeat(32), IAM = { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); }, list: async ({ prefix, cursor }) => { const k = [...kv.keys()].filter((x) => x.startsWith(prefix)).map((name) => ({ name })), i = Number(cursor) || 0; return { keys: k.slice(i, i + 2), list_complete: i + 2 >= k.length, cursor: String(i + 2) }; } };
const mem = new Map(), storage = { get: async (k) => structuredClone(mem.get(k)), put: async (k, v) => { mem.set(k, structuredClone(v)); }, delete: async (k) => { for (const x of [].concat(k)) mem.delete(x); }, getAlarm: async () => mem.alarm || null, setAlarm: async (t) => { mem.alarm = t; },
  list: async ({ prefix, startAfter = '', limit = 1e9 }) => new Map([...mem].filter(([k]) => k.startsWith(prefix) && k > startAfter).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, limit)) };
let box, down = false, word = 'bnk48', asked = 0, now = Date.parse('2027-01-10T06:00:00Z'); Date.now = () => now;
const env = { IAM, AI: { run: async () => { asked++; await new Promise((r) => setTimeout(r, 20)); return { response: word }; } }, PHOTOS: { idFromName: (x) => x, get: () => ({ fetch: (u, o) => { if (down) throw new Error('down'); return box.fetch(new Request(u, o)); } }) } };
globalThis.fetch = async () => ({ ok: true, json: async () => ['ev-1', 'ev-2', 'ev-3'].flatMap((e) => [0, 1].map((d) => ({ e, id: e + d, t: Date.parse('2027-01-10T05:00:00Z') + d * 86400e3, w: 'MBK' }))) });
const o = { headers: {}, claims: async (r) => ({ sub: (r.headers.get('authorization') || '').slice(7) }), owner: async (r) => /owner/.test(r.headers.get('authorization')) };
const send = async (who, e, b) => { const url = new URL('https://api.test/checkin'); const r = await (await checkinRoute(new Request(url, { method: 'POST', headers: { authorization: 'Bearer ' + who }, body: JSON.stringify({ e, img: Buffer.from(b).toString('base64') }) }), env, url, o)).json(); return r.ok ? (r.again ? 'again' : 'ok') : r.why || r.error; };
const P = ['cgm-kwan', 'cgm-else', 'cgm-praifa', 'cgm-ginna', 'cgm-lingling', 'cgm-tara'].map((x) => pic(`photos/${x}-cnx.jpg`)), start = () => { box = new CheckinPhotos({ storage }, env); };
const before = [...new Uint8Array(await crypto.subtle.digest('SHA-256', P[5]))].slice(0, 16).map((x) => x.toString(16).padStart(2, '0')).join(''); for (const h of [old, '1'.repeat(32), before]) kv.set(`ckh:ev-0:${h}`, 'someone');
start();
ok(await send('ann', 'ev-1', P[0]) === 'ok', 'ann checks in'); ok(await send('ann', 'ev-1', P[0]) === 'again', 'and once more the same day');
asked = 0; ok(await send('ben', 'ev-1', P[0]) === 'dup', 'ben sends her picture'); ok(await send('ben', 'ev-2', P[0]) === 'dup', 'at another event'); ok(await send('ann', 'ev-2', P[0]) === 'dup', 'ann herself, at another event'); ok(!asked, 'and the vision model was not asked for any of these');
ok(await send('ben', 'ev-1', P[1]) === 'ok', 'ben takes his own'); ok(await send('ann', 'ev-2', P[2]) === 'ok', 'ann takes a new one at the other event');
ok(await send('cat', 'ev-1', P[5]) === 'dup', 'a picture used before this was made is known still');
word = 'none'; ok(await send('cat', 'ev-1', P[3]) === 'nologo', 'no sign in it'); word = 'bnk48'; ok(await send('dan', 'ev-1', P[3]) === 'ok', 'a picture that did not pass is not held against anyone');
const two = await Promise.all([send('eve', 'ev-3', P[4]), send('fay', 'ev-3', P[4])]); ok(two.sort().join() === 'dup,ok', 'two at the same moment: one of them ' + two);
start(); ok(await send('gus', 'ev-2', P[4]) === 'dup', 'remembered after a restart');
ok([...mem].every(([k, v]) => !k.startsWith('p:') || (!v.w && !JSON.stringify(v).includes('ann') && v.m.length < 3500)), 'kept: no name, no picture, under 3.5 KB each');
kv.delete('ck:ev-1:ann'); ok(await send('ann', 'ev-1', P[0]) === 'ok', 'her own picture again, when the first answer was lost'); now += 86400e3; ok(await send('ann', 'ev-1', P[0]) === 'dup', 'but not on the second day');
down = true; ok(await send('hal', 'ev-1', P[0]) === 'ok', 'when the pictures cannot be asked about, it goes through'); down = false;
const n = mem.size; ok(/^\{"ok"/.test(JSON.stringify(await (await box.fetch(new Request('https://photos/drop?id=' + [...mem.keys()].find((k) => k.startsWith('p:')).slice(2)))).json())) && mem.size === n, 'one that is kept cannot be dropped');
ok(mem.alarm > now - 86400e3, 'the cleaning is set'); now += 130 * 86400e3; await box.alarm(); ok(![...mem.keys()].some((k) => /^[po]:/.test(k)), 'nothing is left after 120 days');
