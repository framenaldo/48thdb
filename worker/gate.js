/* Who may play with the cards, against accounts made by the dozen (the owner, 29 Dec 2026, when 53 numbered addresses at a throw-away mail service had come in one
 * day: each was a real mailbox, so verifying the e-mail and one-mailbox-one-reader let them all through). It never looks at an IP address: a phone company puts
 * many readers behind one, and whoever means harm changes theirs in a second.
 *  The gate (`gate`, set by the owner once they have seen how many it touches, one mail service at a time or every unknown one): an address at a mail service people
 *  really use, or a Google account of any address. A list of the bad ones would never be done, since such services change their names every week; a list of the good ones is short.
 *  Throw-away mail (the owner, 30 Dec 2026): a service on the public list of them (`THROW_URL`) is shut by itself, till a Google account is tied to the address or the
 *  owner lets that service play (`ok`). A service on no list is still theirs to tick. When the list does not come nobody new is stopped by it.
 * For a day (29-30 Dec 2026) accounts whose addresses are the same but for the digits, dots and dashes were held from the third on. That is over: too many were
 * different people with a like name (the owner, 30 Dec 2026). They are still listed for the owner, who holds by hand (`hold:<account>`, `by`). A hold from that
 * day has neither `by` nor `ok`, and stands till the owner lets them go together (`/hold/free`, `freed`).
 * An account stopped by either gets no new card from the bank (the owner's word, 29 Dec: that and nothing more). Its album stays, and it gives, takes and
 * swaps as anyone does. What the owner has let through (`ok`) passes the gate too. */
const DOMS = new Set(('gmail.com googlemail.com icloud.com me.com mac.com outlook.com outlook.co.th hotmail.com hotmail.co.th hotmail.co.uk hotmail.co.jp hotmail.fr live.com live.co.th live.jp live.co.uk '
  + 'msn.com windowslive.com passport.com yahoo.com yahoo.co.th yahoo.co.jp yahoo.co.uk yahoo.com.sg yahoo.com.hk yahoo.com.tw yahoo.co.id ymail.com rocketmail.com ku.th kkumail.com bumail.net silpakorn.edu').split(' '));
export const known = (d) => DOMS.has(d) || /(^|\.)ac\.th$/.test(d);   // and every Thai school and university
/* the gate as the owner set it: `no` the services held, `yes` those looked at and left to play, `all` whether one never seen before is held, `ok` those let play though
   they are on the public list. A `yes` does not open one on the list: before the list held anybody, a service left without a tick went there. A gate from its first hours is only a time: all of them */
export const gateOf = (x) => (!x ? { all: false, no: [], yes: [], ok: [] } : x.no ? { all: !!x.all, no: x.no, yes: x.yes || [], ok: x.ok || [] } : { all: true, no: [], yes: [], ok: [] });
/* how a service stands: 'ok' let play for good, 'own' held by the owner, 'list' held by the public list, 'yes' looked at and left, 'all' held as one never seen, '' not looked at yet */
export const standOf = (x, d, tmp) => { const g = gateOf(x); return !d || known(d) || g.ok.includes(d) ? 'ok' : g.no.includes(d) ? 'own' : tmp ? 'list' : g.yes.includes(d) ? 'yes' : g.all ? 'all' : ''; };
export const shutTo = (x, d, tmp) => ['own', 'list', 'all'].includes(standOf(x, d, tmp));
export const domOf = (m) => String(m || '').split('@').pop().toLowerCase();
/* a row of `em:`. `g` is noted from 29 Dec 2026: 1 when a Google account is tied to it; not there at all means not seen since */
export const odd = (x) => !!x && !!x.m && !x.g && !known(domOf(x.m));
/* the ways to a new card, which are all an account that is stopped may not do */
export const SHUT = new Set(['/open', '/gift/take', '/act/send', '/box', '/ch/start', '/ny']);
/* the holds left from the day names were held by themselves: which may go, and which stay for the owner to look at. `rows`: [{ a, dev: shares a device with
   another account, gone: opened packs and has not one card left (given away or taken back), tmp: at a service that is held anyway }] */
export function freed(rows) {
  const of = (x) => (x.dev ? 'dev' : x.gone ? 'gone' : 'go'), by = { go: [], dev: [], gone: [] }; for (const x of rows) by[of(x)].push(x);
  return { ids: by.go.map((x) => x.a), why: Object.fromEntries(rows.map((x) => [x.a, of(x)])), n: by.go.length, tmp: by.go.filter((x) => x.tmp).length, dev: by.dev.length, gone: by.gone.length };
}

/* ---------- probably one person (the owner, 29 Dec 2026, since a farm may turn to names that are nothing alike) ----------
 * Clues for the owner, who alone sees them, and never a rule: nobody is held by this. Noted under `nt:<account>`: the device's own random number (cards page only)
 * and the network a pack was opened from, both only as hashes with a salt the bank keeps to itself (`ntsalt`), gone after 14 days and in no copy.
 * A network alone proves little: a phone company, a home and a hall each put many people behind one. */
export const NOTE_DAYS = 14, NOTE_MS = NOTE_DAYS * 864e5, NEAR = 15 * 6e4;
export const NOTED = new Set(['/open', '/gift/take', '/act/send', '/box', '/ny']);   // where the network is noted; the device wherever the cards page asks
/* an address as its network: a home has a whole /64 of IPv6 to itself, and a phone changes its place in it by the hour */
export function netOf(ip) {
  ip = String(ip || '').trim().toLowerCase(); if (!ip) return '';
  const v4 = /(?:^|:)(\d+\.\d+\.\d+\.\d+)$/.exec(ip); if (v4) return v4[1];
  if (!ip.includes(':')) return '';
  const [a, b] = ip.split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : [], full = b === undefined ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r];
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}
/* one account's note with this visit in it; null when there is nothing new to write */
export function noteIn(was, dev, net, now) {
  const x = { d: { ...((was && was.d) || {}) }, i: [...((was && was.i) || [])] }, old = now - NOTE_MS; let new_ = !was;
  for (const [k, t] of Object.entries(x.d)) if (t < old) { delete x.d[k]; new_ = true; }
  const n = x.i.length; x.i = x.i.filter(([, t]) => t >= old); if (x.i.length !== n) new_ = true;
  if (dev && !(now - x.d[dev] < 864e5 / 2)) { x.d[dev] = now; new_ = true; const l = Object.entries(x.d).sort((a, b) => b[1] - a[1]).slice(0, 8); x.d = Object.fromEntries(l); }
  if (net) { x.i = [...x.i, [net, now]].slice(-24); new_ = true; }
  return !Object.keys(x.d).length && !x.i.length ? (was ? {} : null) : new_ ? x : null;
}
/* the groups: [{ dev, ip, l:[account] }]. Accounts that share a device are one group however long the chain; those only on one network are together when each
   opened a pack within a quarter of an hour of the next. `rows` is [[account, note]] */
export function hands(rows, now) {
  const up = {}, top = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, dev = {}, net = {}, old = now - NOTE_MS;
  for (const [a, x] of rows) {
    up[a] = a; for (const [d, t] of Object.entries(x.d || {})) if (t >= old) (dev[d] = dev[d] || []).push(a);
    for (const [n, t] of x.i || []) if (t >= old) (net[n] = net[n] || []).push([a, t]);
  }
  for (const l of Object.values(dev)) for (const a of l) up[top(a)] = top(l[0]);
  const by = {}; for (const [a] of rows) (by[top(a)] = by[top(a)] || []).push(a);
  const D = Object.values(by).filter((l) => l.length > 1).map((l) => ({ dev: 1, ip: 0, l })), N = [];
  for (const l of Object.values(net)) {
    l.sort((a, b) => a[1] - b[1]); let cur = [];
    l.forEach((x, i) => { if (i && x[1] - l[i - 1][1] > NEAR) { N.push(cur); cur = []; } cur.push(x[0]); }); N.push(cur);
  }
  const out = [], sets = N.map((l) => [...new Set(l)]).filter((l) => l.length > 1).sort((a, b) => b.length - a.length);
  /* which group each account is in, looked up and never searched for: going over every group for every network took the bank a minute at tens of thousands of accounts, and
     nobody could open a pack meanwhile (2 Jan 2027) */
  const inD = new Map(), inO = new Map(); D.forEach((g, i) => { for (const a of g.l) inD.set(a, i); });
  for (const l of sets) {
    const n = new Map(); for (const a of l) { const i = inD.get(a); if (i !== undefined) n.set(i, (n.get(i) || 0) + 1); }
    let first = -1, whole = false; for (const [i, c] of n) { if (c > 1 && (first < 0 || i < first)) first = i; if (c === l.length) whole = true; }
    if (first >= 0) D[first].ip = 1;
    if (whole || (inO.get(l[0]) || []).some((s) => l.every((a) => s.has(a)))) continue;
    const s = new Set(l); out.push({ dev: 0, ip: 1, l }); for (const a of l) inO.set(a, [...(inO.get(a) || []), s]);
  }
  return [...D, ...out];
}

/* mail services made to be thrown away: a public list kept by hand (CC0), fetched whole, so nobody's address is sent anywhere. The longer lists have services people
   really use in them (sanook.com): don't use those. What it says of a service is kept (`tw:<service>`) and asked again four times a day, with the copies, so a reader waits for the list only
   when they are the first ever at theirs. One that is on no list may still be a throw-away one */
export const THROW_URL = 'https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf';
export const thrown = (text, ds) => { const t = '\n' + String(text).replace(/\r/g, '').toLowerCase() + '\n'; return Object.fromEntries(ds.map((d) => { const p = d.split('.'); return [d, p.some((_, i) => p.length - i > 1 && t.includes('\n' + p.slice(i).join('.') + '\n')) ? 1 : 0]; })); };
