#!/usr/bin/env node
/* Points one of the two test servers at a folder, so two versions of the site can be opened side by side, before and
 * after a change, in the browser pane, in headless Chrome and in the iOS Simulator (which reaches the Mac's localhost):
 *   test A  http://localhost:8824   launch config "48thDb test A"   serves .claude/test-a
 *   test B  http://localhost:8825   launch config "48thDb test B"   serves .claude/test-b
 * Each is a link the server reads through on every request, so it can be moved while the server runs.
 *
 *   node .claude/tools/test-root.mjs a <folder>             serve that folder (a worktree) as it is
 *   node .claude/tools/test-root.mjs b <folder> --probe [--probe-config '<json>']
 *        the same with .claude/tools/probe.js loaded into its index.html: a copy in a temporary folder, beside links to
 *        everything else; the folder itself is never changed. Change the folder's index.html and run this again.
 *   node .claude/tools/test-root.mjs a --off                take the link away
 * Run check-site against a root without the probe.
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './lib/chrome.mjs';

const REPO = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const { pos: [which, folder], opt } = parseArgs(process.argv.slice(2), ['probe', 'off']);
if(!/^[ab]$/.test(which || '') || (!folder && !opt.off)){ console.error('usage: test-root.mjs <a|b> <folder> [--probe [--probe-config json]] | <a|b> --off'); process.exit(2); }
const link = join(REPO, '.claude', 'test-' + which);
const port = which === 'a' ? 8824 : 8825;
const unlinkOld = () => { try{ if(lstatSync(link)) unlinkSync(link); }catch{} };

if(opt.off){ unlinkOld(); console.log(`test ${which.toUpperCase()}: off`); process.exit(0); }
const src = resolve(folder);
if(!existsSync(join(src, 'index.html'))){ console.error(`${src} has no index.html`); process.exit(1); }

let target = src;
if(opt.probe){
  const cfg = opt['probe-config'] ? JSON.parse(opt['probe-config']) : {};
  target = join(tmpdir(), `48thdb-test-${which}`);
  rmSync(target, { recursive: true, force: true }); mkdirSync(target, { recursive: true });
  for(const name of readdirSync(src)) if(name !== 'index.html' && name !== '.git') symlinkSync(join(src, name), join(target, name));
  symlinkSync(join(REPO, '.claude', 'tools', 'probe.js'), join(target, '__probe.js'));
  const html = readFileSync(join(src, 'index.html'), 'utf8');
  const tag = `<script>window.PROBE=${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script><script src="/__probe.js"></script>`;
  if(!html.includes('</head>')){ console.error('index.html has no </head>'); process.exit(1); }
  writeFileSync(join(target, 'index.html'), html.replace('</head>', tag + '</head>'));
}
unlinkOld();
symlinkSync(target, link);
let up = false;
try{ up = (await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(2000) })).ok; }catch{}
console.log(`test ${which.toUpperCase()}: http://localhost:${port}/ serves ${src}${opt.probe ? ' (with the probe)' : ''}` +
  (up ? '' : `\n  the server is not running: preview_start "48thDb test ${which.toUpperCase()}"`));
