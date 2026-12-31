// the most at once (online.js): the day's row and the highest of all. Every figure is made up. Run: node worker/.online-test.mjs
let now = Date.parse('2027-01-01T16:58:10Z'); Date.now = () => now;   // 23:58 in Thailand
globalThis.WebSocketRequestResponsePair = class {};
const { Online, onlineRoute, onlineTick } = await import('./online.js');
let bad = 0; const ok = (c, m, x) => { if (!c) { bad++; process.exitCode = 1; } console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); };
const mem = new Map(); let writes = 0, broken = false;
const storage = { get: async (k) => { if (broken) throw new Error('down'); return structuredClone(mem.get(k)); }, put: async (o) => { writes++; for (const [k, v] of Object.entries(o)) mem.set(k, structuredClone(v)); },
  list: async ({ prefix, reverse, limit }) => { const l = [...mem].filter(([k]) => k.startsWith(prefix)).sort((a, b) => (a[0] < b[0] ? -1 : 1)); if (reverse) l.reverse(); return new Map(l.slice(0, limit)); } };
let socks = []; const sock = (d, h = 0, v = 'feed') => { let a = { d, v, h, at: now }; return { deserializeAttachment: () => a, serializeAttachment: (x) => { a = x; } }; };
const crowd = (n, away = 0) => { socks = Array.from({ length: n }, (_, i) => sock('device' + i, i < away ? 1 : 0)); };
const waits = [], state = { storage, setWebSocketAutoResponse() {}, getWebSockets: () => socks, getWebSocketAutoResponseTimestamp: () => null, waitUntil: (p) => waits.push(p), acceptWebSocket: (w) => socks.push(w) };
let box = new Online(state); const env = { ONLINE: { idFromName: (x) => x, get: () => ({ fetch: (u, o) => box.fetch(u instanceof Request ? u : new Request(u, o)) }) } };
const H = { headers: { 'x-a': '1' }, owner: async (r) => r.headers.get('authorization') === 'Bearer OWNER' };
const read = async (who = 'OWNER') => { const u = new URL('https://api.test/online'), r = await onlineRoute(new Request(u, { headers: { authorization: 'Bearer ' + who } }), env, u, H); return [r.status, await r.json()]; };
let s, r;
await onlineTick(env); ok(!mem.size, 'nobody there: nothing is written'); [s, r] = await read(); ok(s === 200 && r.people === 0 && r.high.top === null && !r.high.days.length, 'and the card has no highest yet', r);
crowd(40, 10); await onlineTick(env); [, r] = await read(); ok(r.high.top.p === 40 && r.high.top.l === 30 && r.high.top.at === now && r.high.since === now, 'the first look', r.high);
const w = writes; crowd(25); now += 6e4; await onlineTick(env); await onlineTick(env); [, r] = await read(); ok(r.people === 25 && r.high.top.p === 40 && writes === w, 'fewer people: the highest stands, nothing is written', [r.high, writes - w]);
socks = [...socks, sock('device1', 1), sock('device1')]; [, r] = await read(); ok(r.people === 25 && r.tabs === 27, 'one device with three tabs is one');
now += 12e4; crowd(33); await onlineTick(env); [, r] = await read(); ok(r.high.days.length === 2 && r.high.days[0][0] === '2027-01-02' && r.high.days[0][1].p === 33 && r.high.days[1][1].p === 40 && r.high.top.p === 40, 'past midnight in Thailand a new day begins, the highest of all stands', r.high);
ok(r.high.days[0][1].h[0] === 33 && r.high.days[1][1].h[23] === 40 && r.high.days[0][1].h[5] === null, 'the hours are Thailand\'s'); 
/* as pages open, between two minutes */
globalThis.WebSocketPair = class { constructor() { this[0] = {}; this[1] = sock('late'); this[1].deserializeAttachment = () => ({ d: 'late' + socks.length, h: 0, at: now }); } }; const R = globalThis.Response; globalThis.Response = class extends R { constructor(b, o) { super(b, o && o.status === 101 ? { status: 200 } : o); } static json(x, o) { return R.json(x, o); } };
const join = () => box.fetch(new Request('https://online/ws', { headers: { 'x-d': 'late' + socks.length, 'x-v': 'feed' } }));
now += 2e4; crowd(59); await join(); await Promise.all(waits); [, r] = await read(); ok(r.high.top.p === 60 && r.high.days[0][1].p === 60, 'a crowd between two minutes is seen as pages open', r.high.top);
now += 1e3; const before = waits.length; for (let i = 0; i < 50; i++) await join(); ok(waits.length === before, 'but never a look at every page that opens');
box = new Online(state); now += 6e4; crowd(5); [, r] = await read(); ok(r.high.top.p === 60, 'it outlives the object\'s sleep');
[s, r] = await read('READER'); ok(s === 403 && !JSON.stringify(r).includes('60'), 'a reader is told nothing', [s, r]);
broken = true; now += 6e4; crowd(9); [s, r] = await read(); ok(s === 200 && r.people === 9 && r.high === null, 'with its memory down the count of now still answers', r); ok((await join()).status === 200, 'and a page can still open'); broken = false;
ok([...mem.keys()].every((k) => /^(d:\d{4}-\d\d-\d\d|top|since)$/.test(k)) && !JSON.stringify([...mem]).includes('device'), 'figures only: no device is written down');
console.log(bad ? bad + ' FAILED' : 'all fine');
