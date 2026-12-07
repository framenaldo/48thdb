#!/usr/bin/env node
/* A phone-width clip of a page being used: taps, swipes, scrolls and waits played in order and recorded at the screen's
 * own pace, with a ring where each finger lands (a headless browser draws no finger). H.264 mp4, small enough to send.
 *
 *   node .claude/tools/phone-clip.mjs <url> <out.mp4> --steps '<json list>' [options]
 *     steps, in order:
 *       {"tap": "<selector>"} or {"tap": [x, y]}    a tap (the element's middle; brought on screen first if it is off it)
 *       {"wait": 800}                                let it run
 *       {"scroll": 600}                              a finger scroll down by that many px (negative: up)
 *       {"scrollTo": "<selector>"}                   jump so that element sits at the top
 *       {"swipe": [x1, y1, x2, y2, ms]}              a finger drag
 *       {"js": "<expression>"}                       anything else, run in the page; what it returns is printed
 *     options as phone-shot.mjs, one of each: --theme light|dark, --lang mix|th|en, --ui new|glass|off, --width/--height/
 *       --scale, --desktop, --signed-in, --oshi <id|auto>, --js (before recording), --wait, --reduced
 *     --slow 4                  run the steps with the processor slowed that many times (a cheaper or older phone)
 * Recording starts once the page has settled; it holds still 600 ms at each end. Prints the clip's length, the steps'
 * times and any page errors as JSON.
 *
 *   node .claude/tools/phone-clip.mjs "http://localhost:8825/?ui=new" ~/tmp/after.mp4 --oshi auto \
 *     --steps '[{"tap":"#main .nu-scope .scope-btn:nth-child(2)"},{"wait":1500},{"tap":"#main .nu-scope .scope-btn:nth-child(1)"},{"wait":1500}]'
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { openChrome, device, prepare, load, signIn, tap, swipe, scroll, sleep, parseArgs, screenOf, FINGER_RING } from './lib/chrome.mjs';

const { pos: [URL_, OUT], opt } = parseArgs(process.argv.slice(2), ['desktop', 'signed-in', 'reduced']);
if(!URL_ || !OUT || !opt.steps){ console.error(`usage: phone-clip.mjs <url> <out.mp4> --steps '[{"tap":"…"},{"wait":800}]' [--theme dark] [--ui new] [--oshi auto]`); process.exit(2); }
const steps = JSON.parse(opt.steps);
const scr = screenOf(opt);
const out = resolve(OUT); mkdirSync(dirname(out), { recursive: true });
const FR = mkdtempSync(join(tmpdir(), 'clip-'));

const c = await openChrome();
const frames = [], marks = []; let recording = false, t0 = 0;
c.on(m => {
  if(m.method !== 'Page.screencastFrame') return;
  const p = m.params;
  if(recording){ const f = join(FR, `f${String(frames.length).padStart(5, '0')}.jpg`); writeFileSync(f, Buffer.from(p.data, 'base64')); frames.push({ f, t: p.metadata.timestamp }); }
  c.send('Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
});
let result = {};
try{
  await prepare(c, { lang: opt.lang || 'mix', ui: opt.ui || '', extra: FINGER_RING });
  await device(c, { ...scr, theme: opt.theme || 'light', reduced: !!opt.reduced });
  await load(c, URL_, { wait: +(opt.wait || 1200) });
  let oshi = '';
  if(opt.oshi || opt['signed-in']) oshi = await signIn(c, opt.oshi === true ? 'auto' : (opt.oshi || ''));
  if(opt.js){ await c.run(`(async () => (${opt.js}))()`); await sleep(600); }
  if(+opt.slow > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: +opt.slow });
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 86, maxWidth: scr.width * scr.scale, maxHeight: scr.height * scr.scale, everyNthFrame: 1 });
  await sleep(300); recording = true; t0 = Date.now(); await sleep(600);
  for(const s of steps){
    const at = Date.now() - t0;
    if(s.tap !== undefined) await tap(c, s.tap, { mobile: scr.mobile });
    else if(s.wait !== undefined) await sleep(+s.wait);
    else if(s.scroll !== undefined) await scroll(c, +s.scroll, { mobile: scr.mobile });
    else if(s.scrollTo !== undefined) await c.run(`(() => { const e = document.querySelector(${JSON.stringify(s.scrollTo)}); if(e) scrollTo(0, scrollY + e.getBoundingClientRect().top - 8); return 1; })()`);
    else if(s.swipe !== undefined) await swipe(c, s.swipe.slice(0, 4), s.swipe[4] || 300);
    let v;
    if(s.js !== undefined) v = await c.run(`(async () => (${s.js}))()`);
    marks.push(v === undefined ? [Math.round(at), Object.keys(s)[0]] : [Math.round(at), 'js', v]);
  }
  await sleep(600); recording = false;
  await c.send('Page.stopScreencast'); await sleep(200);
  if(!frames.length) throw new Error('no frames were recorded');
  let list = '';
  for(let i = 0; i < frames.length; i++){
    const d = i < frames.length - 1 ? Math.max(0.001, frames[i + 1].t - frames[i].t) : 0.4;
    list += `file '${frames[i].f}'\nduration ${d.toFixed(4)}\n`;
  }
  list += `file '${frames[frames.length - 1].f}'\n`;
  writeFileSync(join(FR, 'list.txt'), list);
  const w = Math.min(scr.width * scr.scale, scr.mobile ? 780 : 1600) & ~1;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(FR, 'list.txt'),
    '-vf', `fps=30,scale=${w}:-2,format=yuv420p`, '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-movflags', '+faststart', out]);
  const secs = frames[frames.length - 1].t - frames[0].t + 0.4;
  result = { file: out, seconds: +secs.toFixed(1), frames: frames.length, oshi: oshi || undefined, steps: marks };
} catch(e){ process.exitCode = 1; c.errors.unshift('tool: ' + e.message); } finally {
  console.log(JSON.stringify({ ...result, errors: [...new Set(c.errors)] }, null, 1));
  rmSync(FR, { recursive: true, force: true });
  await c.close();
}
