// the frames one member's cards earn (the owner, 29 Dec 2026)
import { readFileSync } from 'node:fs';
import { badges, tally, FRAMES } from '../badges.js';
const D = JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url))); let bad = 0; const ok = (c, t) => { console.log(c ? 'ok  ' : 'FAIL', t); if (!c) bad++; };
const sets = D.series.map((s) => s.id), all = badges(D, sets, true), who = 'bnk-hoop', S = D.series.filter((s) => s.members.includes(who)), X = D.series.filter((s) => (s.x || []).includes(who));
const T = (keys) => Object.fromEntries(tally(all, keys, []).filter((b) => b.who === who && b.fam === 'oshi').map((b) => [b.kind, b])), lv = (f, l = S) => l.map((s) => `${s.id}:${who}:${f}`), got = (t) => [...FRAMES].filter((k) => t[k] && t[k].got).join('');
ok(all.filter((b) => b.fam === 'oshi').every((b) => b.alone), 'none counts towards a pack'); ok(got(T([])) === '', 'no card, no frame');
ok(got(T([`${S[0].id}:${who}:c`, `${S[1].id}:${who}:h`, `${S[2].id}:${who}:g`])) === 't', 'three levels from three songs: the first only'); ok(got(T([...'chg'].map((f) => `${S[0].id}:${who}:${f}`))) === 'ts', 'from one song: that one too');
ok(got(T(lv('c'))) === 'c' && got(T(lv('h'))) === 'h' && got(T(lv('g'))) === 'g', 'every song in one level'); ok(got(T(lv('g').slice(1))) === '', 'one Gold short is short'); ok(got(T(lv('x', X))) === 'x', 'all her Centers'); ok(got(T([...'chg'].flatMap((f) => lv(f)))) === 'tschga', 'every card of hers, and no Center asked for');
ok(!badges(D, sets, false).some((b) => b.kind === 'x'), 'no Center out: no frame for them'); ok(!all.some((b) => b.kind === 'x' && !D.series.some((s) => (s.x || []).includes(b.who))), 'nor for one who has none'); ok(got(T(S.map((s) => `${s.id}:bnk-fame:g`))) === '', "another's cards do not count");
process.exit(bad ? 1 : 0);
