/* The probe: a small log over the page that times each press, for chasing a phone that is slow or does not answer.
 * Loaded only into a test copy of the page (node .claude/tools/test-root.mjs <a|b> <folder> --probe), never the site.
 * For every press it writes one line:
 *   #3 tap→click +92 · renderMain 41ms at +98 · watch +101→+480 · frame≤38 · watch 0→1
 *   (when the click came after the finger went down; each timed function's run; when the watched thing began and stopped
 *    changing, or NEVER CHANGED; the longest gap between two frames; the watched value before → after)
 * Set up by window.PROBE (the --probe-config JSON), all optional:
 *   watch:  CSS selector of what should change after a press, e.g. '#main .nu-scope'
 *   pseudo: '::before' or '::after' to read that part of it
 *   prop:   the computed style to read (default 'transform'); 'rect' for where it is, 'text' for its words,
 *           'attr:<name>' for an attribute
 *   within: only presses inside this selector are logged (default: every press)
 *   fns:    names of the page's functions to time (default ['renderMain', 'render'])
 *   oshi:   fake a signed-in reader with this oshi, in this page only ('auto': a member on an event today)
 *   at:     'top' to sit the log at the top (default: above the menu bar)
 * The page rewrites its own address as it boots, so the probe never reads the address. Its lines are also kept in
 * window.__probe.lines for a headless run.
 */
(function(){
  const C = Object.assign({ prop: 'transform', fns: ['renderMain', 'render'], lines: 7 }, window.PROBE || {});
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:6px;right:6px;' + (C.at === 'top' ? 'top:calc(env(safe-area-inset-top) + 6px)' : 'bottom:calc(env(safe-area-inset-bottom) + 96px)') +
    ';z-index:2147483647;background:rgba(0,0,0,.86);color:#7CFC9A;font:12px/1.4 Menlo,monospace;padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre-wrap;word-break:break-word';
  const P = window.__probe = { lines: [], runs: [] };
  const log = s => { P.lines.push(s); const shown = P.lines.slice(-C.lines); box.textContent = shown.join('\n'); };
  addEventListener('error', e => log('! ' + String(e.message || e.error || 'error').slice(0, 140)));
  addEventListener('unhandledrejection', e => log('! ' + String(e.reason && (e.reason.message || e.reason)).slice(0, 140)));

  const read = () => {
    if(!C.watch) return '';
    const el = document.querySelector(C.watch); if(!el) return '(gone)';
    if(C.prop === 'rect'){ const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(','); }
    if(C.prop === 'text') return el.textContent.trim().slice(0, 40);
    if(C.prop.startsWith('attr:')) return String(el.getAttribute(C.prop.slice(5)));
    const v = getComputedStyle(el, C.pseudo || null).getPropertyValue(C.prop);
    const m = /matrix(3d)?\(([^)]+)\)/.exec(v);   // a transform: where it has moved to
    if(m){ const n = m[2].split(',').map(Number); return m[1] ? Math.round(n[12]) + ',' + Math.round(n[13]) : Math.round(n[4]) + ',' + Math.round(n[5]); }
    return v.trim();
  };

  const boot = () => {
    if(typeof state === 'undefined' || !document.querySelector('#main') || !document.querySelector('#main').children.length) return setTimeout(boot, 300);
    document.documentElement.appendChild(box);
    for(const name of C.fns){
      const f = window[name]; if(typeof f !== 'function') continue;
      window[name] = function(){ const a = performance.now(); try{ return f.apply(this, arguments); } finally { P.runs.push([name, a, performance.now() - a]); } };
    }
    // the fake reader goes in once the page knows who is reading (a first visit signs in anonymously, which redraws
    // the page as a guest), or it would be undone a moment later
    const fake = (tries = 0) => {
      if(typeof _authKnown !== 'undefined' && !_authKnown && tries < 40) return setTimeout(() => fake(tries + 1), 250);
      try{
        state.account = Object.assign({}, state.account, { loggedIn: true }); try{ tipDone('signed'); }catch(e){}
        let id = C.oshi;
        if(id === 'auto'){ id = null; const iso = toYmd(todayStart());
          for(const m of activeMembers()){ state.oshi = [m.id]; if(SEED_SCHEDULE.some(e => !shopOnly(e) && !e.noHome && hasMyOshi(e) && !e.cancelled && !e.period && e.start <= iso && eventLastDay(e) >= iso)){ id = m.id; break; } }
          if(!id) id = activeMembers()[0].id; }
        state.oshi = [id]; renderMain(); log('signed in for show · oshi ' + id);
      }catch(e){ log('! oshi: ' + e.message); }
    };
    if(C.oshi) fake();
    log('probe ready' + (C.watch ? ' · watching ' + C.watch + (C.pseudo || '') + ' ' + C.prop : ''));
    let n = 0, down = null;
    const inside = e => !C.within || (e.target.closest && e.target.closest(C.within));
    document.addEventListener('pointerdown', e => { if(!inside(e)) return; down = { t0: performance.now(), v0: read() }; P.runs = []; }, true);
    document.addEventListener('click', e => {
      if(!inside(e)) return;
      const D = down || { t0: performance.now(), v0: read() }; down = null;
      const tc = performance.now() - D.t0; let start = null, end = null, still = null, last = performance.now(), gap = 0, prev = D.v0;
      const tick = () => {
        const now = performance.now(); gap = Math.max(gap, now - last); last = now;
        const v = read();
        if(start == null && v !== D.v0) start = now - D.t0;
        if(start != null && end == null){ if(v === prev){ if(still == null) still = now; else if(now - still > 120) end = still - D.t0; } else still = null; }
        prev = v;
        if(now - D.t0 < 2500 && (end == null || now - D.t0 < 700)) return requestAnimationFrame(tick);
        n++;
        const runs = P.runs.map(([f, a, d]) => `${f} ${Math.round(d)}ms at +${Math.round(a - D.t0)}`).join(', ') || 'no redraw';
        const w = !C.watch ? '' : ' · watch ' + (start == null ? 'NEVER CHANGED' : '+' + Math.round(start) + '→+' + (end == null ? '?' : Math.round(end)));
        log(`#${n} tap→click +${Math.round(tc)} · ${runs}${w} · frame≤${Math.round(gap)}${C.watch ? ' · ' + D.v0 + '→' + prev : ''}`);
      };
      requestAnimationFrame(tick);
    }, true);
  };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 800)); else setTimeout(boot, 800);
})();
