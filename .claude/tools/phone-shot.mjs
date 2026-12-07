#!/usr/bin/env node
/* Phone-width pictures of a page of the site, the way the owner checks it: each mode and language asked for, in a
 * fresh browser (no sign-in, no cat, no service worker), once the fonts and the late redraws have settled.
 *
 *   node .claude/tools/phone-shot.mjs <url> <out prefix> [options]
 *     --themes light,dark       the modes (default both)
 *     --langs mix               mix (EN/TH, what a visitor gets first), th, en; a comma list
 *     --ui new|glass|off        the look (what ?ui= keeps); left out = the look everyone sees
 *     --width 390 --height 844 --scale 2     the screen (375×667: a small iPhone)
 *     --desktop                 1280×900 with a mouse instead (the new look's computer layout starts at 960)
 *     --signed-in               a signed-in reader, faked in the page only (no account, nothing saved)
 *     --oshi <member id|auto>   … with that oshi (auto: a current member on an event today); implies --signed-in
 *     --js "<expression>"       run in the page first (may return a promise): open a tab, a sheet, press something
 *     --scroll <px|selector>    scroll down that far, or until that element is at the top
 *     --el "<selector>"         a picture of that element only
 *     --full                    the whole page, not just the screen
 *     --wait 1200               ms to let it settle after the fonts (raise it for the live vote or the iAM48 posts)
 *     --reduced                 with prefers-reduced-motion
 * Writes <prefix>-<theme>.jpg (with -<lang> when more than the mix is asked for) and prints the files, the oshi and
 * any page errors as JSON. Serve the folder first: preview_start "48thDb site" (8823) or a test root (test-root.mjs).
 *
 *   node .claude/tools/phone-shot.mjs "http://localhost:8825/event/ev-santy-factory?ui=new" ~/tmp/after
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { openChrome, device, prepare, load, signIn, shot, scroll, sleep, parseArgs, screenOf } from './lib/chrome.mjs';

const { pos: [URL_, PREFIX], opt } = parseArgs(process.argv.slice(2), ['desktop', 'signed-in', 'full', 'reduced']);
if(!URL_ || !PREFIX){ console.error('usage: phone-shot.mjs <url> <out prefix> [--themes light,dark] [--langs mix,th,en] [--ui new] [--oshi auto] [--js …] [--el …] [--full]'); process.exit(2); }
const themes = String(opt.themes || 'light,dark').split(',').filter(Boolean);
const langs = String(opt.langs || 'mix').split(',').filter(Boolean);
const scr = screenOf(opt);
const out = resolve(PREFIX); mkdirSync(dirname(out), { recursive: true });

const c = await openChrome();
const files = []; let oshi = '';
try{
  for(const lang of langs){
    await prepare(c, { lang, ui: opt.ui || '' });
    for(const theme of themes){
      await device(c, { ...scr, theme, reduced: !!opt.reduced });
      await load(c, URL_, { wait: +(opt.wait || 1200) });
      if(opt.oshi || opt['signed-in']) oshi = await signIn(c, opt.oshi === true ? 'auto' : (opt.oshi || ''));
      if(opt.js){ await c.run(`(async () => (${opt.js}))()`); await sleep(600); }
      if(opt.scroll){
        if(/^-?\d+$/.test(opt.scroll)) await scroll(c, +opt.scroll, { mobile: scr.mobile });
        else await c.run(`(() => { const e = document.querySelector(${JSON.stringify(opt.scroll)}); if(e) scrollTo(0, scrollY + e.getBoundingClientRect().top - 8); return 1; })()`);
        await sleep(700);
      }
      const file = `${out}${langs.length > 1 || lang !== 'mix' ? '-' + lang : ''}-${theme}.jpg`;
      files.push(await shot(c, file, { full: !!opt.full, el: opt.el || '' }));
    }
  }
} catch(e){ process.exitCode = 1; c.errors.unshift('tool: ' + e.message); } finally {
  console.log(JSON.stringify({ files, oshi: oshi || undefined, errors: [...new Set(c.errors)] }, null, 1));
  await c.close();
}
