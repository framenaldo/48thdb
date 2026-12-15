// The served copy of index.html, made smaller: the "Deploy site" workflow runs this on public/index.html before it
// stamps the build. The repo's index.html is never touched, so it stays readable and is edited as before.
//
// What goes: comments and spaces in the inline <style> and <script> blocks (esbuild's minify; top-level names stay as
// they are, because a plain <script> shares them as globals and onclick="…" attributes call them), and HTML comments
// outside them. Over the wire the page goes from about 860 KB to 690 KB (brotli 4), raw from 3.5 MB to 3.1 MB
// (15 Dec 2026). The page it draws is the same character for character (checked on /, /calendar and /members).
//
// A block esbuild cannot read is left exactly as it was, so a deploy never fails here.
// Usage: node scripts/slim-page.mjs public/index.html   (needs esbuild: npm i --no-save esbuild@0.24.0)
import fs from 'node:fs';
import { transformSync } from 'esbuild';

const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
const STAMP = '<meta name="build" content="dev">';
const dropComments = html => html.replace(/<!--(?!\s*\[)[\s\S]*?-->/g, '');
let out = '', at = 0, done = 0;
const block = /<(style|script)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;
for (let m; (m = block.exec(src));) {
  const [whole, tag, attrs = '', body] = m;
  out += dropComments(src.slice(at, m.index));
  at = m.index + whole.length;
  // external scripts, JSON and anything not plain JS are left alone
  if (/\bsrc=|\btype="(?!text\/javascript")[^"]*"/.test(attrs) || !body.trim()) { out += whole; continue; }
  const loader = tag === 'style' ? 'css' : 'js';
  try {
    const { code } = transformSync(body, { loader, minify: true, target: loader === 'js' ? 'es2020' : undefined,
      legalComments: 'none', logLevel: 'silent' });
    out += `<${tag}${attrs}>${code.trim()}</${tag}>`; done++;
  } catch (e) {
    console.log(`::warning::slim-page: a <${tag}> block left as it was: ${e.message.split('\n')[0]}`);
    out += whole;
  }
}
out += dropComments(src.slice(at));
if (src.includes(STAMP) && !out.includes(STAMP)) { console.log('::warning::slim-page: the build placeholder went missing, page left as it was'); process.exit(0); }
fs.writeFileSync(file, out);
console.log(`slim-page: ${done} blocks, ${Buffer.byteLength(src)} -> ${Buffer.byteLength(out)} bytes`);
