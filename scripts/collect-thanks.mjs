/* Her Special Thanks, kept for good: a member's letter to her fans in the iAM48 app. The Worker's timeline holds a week of posts only,
   so this nightly step (lives.yml) copies the letters it finds there into data/thanks.json, which her page on the site reads.
   Only what the home page's card shows is kept: the first lines, one picture and the post's number, which opens it on iAM48. */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const OUT = new URL('../data/thanks.json', import.meta.url);
const had = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { posts: [] };
const res = await fetch(`https://api.48thdb.com/timeline?t=${Math.floor(Date.now() / 60000)}`);
if (!res.ok) throw new Error(`timeline answered ${res.status}`);
const { posts } = await res.json();
const by = new Map(had.posts.map((p) => [p.n, p]));
let added = 0;
for (const p of posts) {
  if (!p.ty || p.locked || !p.m || by.has(p.n)) continue;
  by.set(p.n, { n: p.n, m: p.m, at: p.at, text: p.text || '', img: (p.imgs || [])[0] || '', pics: (p.imgs || []).length }); added++;
}
if (added) writeFileSync(OUT, JSON.stringify({ posts: [...by.values()].sort((a, b) => b.n - a.n) }, null, 1) + '\n');
console.log(`${added} new, ${by.size} letters kept`);
