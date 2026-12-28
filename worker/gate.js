/* Who may play with the cards, against accounts made by the dozen (the owner, 29 Dec 2026, when 53 numbered addresses at a throw-away mail service had come in one
 * day: each was a real mailbox, so verifying the e-mail and one-mailbox-one-reader let them all through). Two rules, and neither looks at an IP address: a
 * phone company puts many readers behind one, and whoever means harm changes theirs in a second.
 *  1. The gate (`gate`, on once the owner has seen how many it touches): an address at a mail service people really use, or a Google account of any address.
 *     A list of the bad ones would never be done, since such services change their names every week; a list of the good ones is short.
 *  2. The first two (the owner's own rule, the same night): of accounts whose addresses are the same but for the digits, dots and dashes, the FIRST that came
 *     play on and every later one is held (`hold:<account>`), whatever the day. Two people can share a name, so the owner may let one through.
 * An account stopped by either gets no new card from the bank (the owner's word, the same night: that and nothing more). Its album stays, and it gives, takes and
 * swaps as anyone does. What the owner has let through (`ok`) passes both. */
export const FIRST = 2;   // five for an hour; the owner made it two the same night
const DOMS = new Set(('gmail.com googlemail.com icloud.com me.com mac.com outlook.com outlook.co.th hotmail.com hotmail.co.th hotmail.co.uk hotmail.co.jp hotmail.fr live.com live.co.th live.jp live.co.uk '
  + 'msn.com windowslive.com passport.com yahoo.com yahoo.co.th yahoo.co.jp yahoo.co.uk yahoo.com.sg yahoo.com.hk yahoo.com.tw yahoo.co.id ymail.com rocketmail.com ku.th kkumail.com').split(' '));
export const known = (d) => DOMS.has(d) || /(^|\.)ac\.th$/.test(d);   // and every Thai school and university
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
