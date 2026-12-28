/* Who may play with the cards, against accounts made by the dozen (the owner, 29 Dec 2026, when 53 numbered addresses at a throw-away mail service had come in one
 * day: each was a real mailbox, so verifying the e-mail and one-mailbox-one-reader let them all through). Two rules, and neither looks at an IP address: a
 * phone company puts many readers behind one, and whoever means harm changes theirs in a second.
 *  1. The gate (`gate`, set by the owner once they have seen how many it touches, one mail service at a time or every unknown one): an address at a mail service people really use, or a Google account of any address.
 *     A list of the bad ones would never be done, since such services change their names every week; a list of the good ones is short.
 *  2. The first two (the owner's own rule, the same night): of accounts whose addresses are the same but for the digits, dots and dashes, the FIRST that came
 *     play on and every later one is held (`hold:<account>`), whatever the day. Two people can share a name, so the owner may let one through.
 * An account stopped by either gets no new card from the bank (the owner's word, the same night: that and nothing more). Its album stays, and it gives, takes and
 * swaps as anyone does. What the owner has let through (`ok`) passes both. */
export const FIRST = 2;   // five for an hour; the owner made it two the same night
const DOMS = new Set(('gmail.com googlemail.com icloud.com me.com mac.com outlook.com outlook.co.th hotmail.com hotmail.co.th hotmail.co.uk hotmail.co.jp hotmail.fr live.com live.co.th live.jp live.co.uk '
  + 'msn.com windowslive.com passport.com yahoo.com yahoo.co.th yahoo.co.jp yahoo.co.uk yahoo.com.sg yahoo.com.hk yahoo.com.tw yahoo.co.id ymail.com rocketmail.com ku.th kkumail.com').split(' '));
export const known = (d) => DOMS.has(d) || /(^|\.)ac\.th$/.test(d);   // and every Thai school and university
/* the gate as the owner set it: `no` the services held, `yes` those let play, `all` whether one never seen before is held. A gate from its first hours is only a time: all of them */
export const gateOf = (x) => (!x ? { all: false, no: [], yes: [] } : x.no ? { all: !!x.all, no: x.no, yes: x.yes || [] } : { all: true, no: [], yes: [] });
export const shutTo = (x, d) => { const g = gateOf(x); return !!d && !known(d) && (g.no.includes(d) || (g.all && !g.yes.includes(d))); };
export const domOf = (m) => String(m || '').split('@').pop().toLowerCase();
/* a row of `em:`. `g` is noted from 29 Dec 2026: 1 when a Google account is tied to it; not there at all means not seen since */
export const odd = (x) => !!x && !!x.m && !x.g && !known(domOf(x.m));
/* the ways to a new card, which are all an account that is stopped may not do */
export const SHUT = new Set(['/open', '/gift/take', '/act/send', '/box', '/ch/start']);
/* who is past the first two, among `em:` rows ([account, row]) with the same letters (`s`). One the owner let through is somebody else, and takes no place */
export function late(rows, ok) {
  const by = {}; for (const [h, x] of rows) if (x.s && !ok(h)) (by[x.s] = by[x.s] || []).push([h, x.t]);
  return Object.values(by).flatMap((l) => l.sort((a, b) => a[1] - b[1]).slice(FIRST).map(([h]) => h));
}

/* ---------- probably one person (the owner, 29 Dec 2026, since a farm may turn to names that are nothing alike) ----------
 * Clues for the owner, who alone sees them, and never a rule: nobody is held by this. Noted under `nt:<account>`: the device's own random number (cards page only)
 * and the network a pack was opened from, both only as hashes with a salt the bank keeps to itself (`ntsalt`), gone after 14 days and in no copy.
 * A network alone proves little: a phone company, a home and a hall each put many people behind one. */
export const NOTE_DAYS = 14, NOTE_MS = NOTE_DAYS * 864e5, NEAR = 15 * 6e4;
export const NOTED = new Set(['/open', '/gift/take', '/act/send', '/box']);   // where the network is noted; the device wherever the cards page asks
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
  for (const l of sets) {
    const g = D.find((x) => l.filter((a) => x.l.includes(a)).length > 1); if (g) g.ip = 1;
    if ([...D, ...out].some((x) => l.every((a) => x.l.includes(a)))) continue;
    out.push({ dev: 0, ip: 1, l });
  }
  return [...D, ...out];
}

/* mail services made to be thrown away, marked for the owner (their word, 29 Dec 2026): a public list kept by hand (CC0), fetched whole, so nobody's
   address is sent anywhere. The longer lists have services people really use in them (sanook.com). A mark only: nobody is held by it, and one with no mark may still be one */
export const THROW_URL = 'https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf';
export const thrown = (text, ds) => { const t = '\n' + String(text).replace(/\r/g, '').toLowerCase() + '\n'; return Object.fromEntries(ds.map((d) => { const p = d.split('.'); return [d, p.some((_, i) => p.length - i > 1 && t.includes('\n' + p.slice(i).join('.') + '\n')) ? 1 : 0]; })); };
