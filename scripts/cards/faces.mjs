/* The one card of a set that is shown before a pack is opened (the owner, 27 Dec 2026: showing them all would spoil it). Its song's centre where
 * there is one, else somebody not yet the face of another set; a face once chosen stays (card/sets.json). Used by make-shots.mjs and make-card-pages.mjs. */
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9ก-๙]/g, '');
export function faces(D, kept) {
  const out = new Map(kept.filter((x) => x.pic && D.series.some((s) => s.id === x.id && s.members.includes(x.pic))).map((x) => [x.id, x.pic])), used = new Set(out.values());
  for (const s of [...D.series].reverse()) { if (out.has(s.id)) continue;
    const c = D.centres.find((x) => [s.en || '', s.name].some((n) => norm(n) === norm(x.song))), l = [...(c ? c.ids.filter((i) => s.members.includes(i)) : []), ...s.members], id = l.find((i) => !used.has(i)) || l[0];
    used.add(id); out.set(s.id, id); }
  return out;
}
