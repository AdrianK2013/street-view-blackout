// Runs inside the Google Maps page before Google's own code does.
(() => {
  if (window.__svBlackout) return;
  Object.defineProperty(window, '__svBlackout', { value: true });

  const root = document.documentElement;
  const embed = /\/maps\/embed/.test(location.pathname);
  const HIDDEN = '/maps#hidden', KEY = 'svb-spot', TITLE = 'Street View';
  const PANELS = '.C5SiJf, [jsaction*="titlecard.main"], .F63Kk, [data-svb-box], .OZ8kuc, .gm-iv-address';

  const isStreetView = u => embed || /map_action=pano/.test(u) ||
    (/!1e1(!|\?|$|&)/.test(u) && /,[\d.]+a,[\d.]+y/.test(u)) || /[?&]layer=c\b/.test(u);

  // A link to the same photo with the coordinates taken out.
  const safeLink = u => {
    const id = u.match(/!1s([^!?&]+)!2e(\d+)/); if (!id) return null;
    const h = (u.match(/,(-?[\d.]+)h/) || [])[1] || 0;
    const size = (u.match(/!7i\d+!8i\d+/) || [''])[0];
    return `/maps/@0,0,3a,90y,${h}h,90t/data=!3m${size ? 6 : 4}!1e1!3m${size ? 4 : 2}!1s${id[1]}!2e${id[2]}${size}`;
  };

  const store = {
    get() { try { return sessionStorage.getItem(KEY); } catch { return null; } },
    set(v) { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch {} }
  };

  // After a refresh, go back to the same spot.
  if (!embed && location.hash === '#hidden' && store.get()) { location.replace(store.get()); return; }

  let on = false;
  const set = v => { on = v; v ? root.setAttribute('data-svb', '') : root.removeAttribute('data-svb'); };
  set(isStreetView(location.href));

  // ---- Address bar and tab title
  if (!embed) for (const k of ['replaceState', 'pushState']) {
    const real = History.prototype[k];
    History.prototype[k] = function (state, t, url) {
      if (url == null) return real.apply(this, arguments);
      const full = new URL(url, location.origin).href;
      if (isStreetView(full)) {
        set(true); fixTitle();
        const s = safeLink(full); if (s) store.set(s);
        return real.call(this, state, '', HIDDEN);
      }
      set(false); store.set(null);
      return real.call(this, state, t, url);
    };
  }
  const fixTitle = () => { if (on && !embed && document.title !== TITLE) document.title = TITLE; };

  // ---- Street names painted on the road
  const roadFont = f => /bold\s+\d+px\s+"?Arial/i.test(f);
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C)
    for (const k of ['fillText', 'strokeText']) {
      const real = C.prototype[k];
      C.prototype[k] = function () {
        if (!this.canvas.isConnected && this.canvas.height <= 256 && roadFont(this.font)) return;
        return real.apply(this, arguments);
      };
    }
  // Backup: skip the drawing step Google uses only for road names.
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (C) {
    const P = C.prototype, label = new WeakSet(), active = new WeakMap();
    const { shaderSource, attachShader, useProgram } = P, shaders = new WeakSet();
    P.shaderSource = function (s, src) {
      if (/texture2DProj/.test(src) && /\.rgb,\s*\w+\.a\s*\*\s*\w+\)/.test(src)) shaders.add(s);
      return shaderSource.apply(this, arguments);
    };
    P.attachShader = function (p, s) { if (shaders.has(s)) label.add(p); return attachShader.apply(this, arguments); };
    P.useProgram = function (p) { active.set(this, !!p && label.has(p)); return useProgram.apply(this, arguments); };
    for (const k of ['drawElements', 'drawArrays']) {
      const real = P[k];
      P[k] = function () { if (active.get(this)) return; return real.apply(this, arguments); };
    }
  }

  // ---- Wipe the real text under the boxes, so there is nothing left to copy
  const scrub = panel => {
    const w = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) if (/[^\s█]/.test(n.data)) n.data = '█'.repeat(Math.min(n.data.length, 24));
    for (const e of [panel, ...panel.querySelectorAll('[aria-label],[title],[href],[alt]')])
      for (const a of ['title', 'alt', 'href', 'aria-label']) if (e.hasAttribute(a)) e.removeAttribute(a);
  };
  const sweep = () => {
    if (!on) return;
    fixTitle();
    document.querySelectorAll(PANELS).forEach(scrub);
    document.querySelectorAll('a[href*="cbll="], a[href*="cbp="], a[href*="image_key="]').forEach(a => a.removeAttribute('href'));
    document.querySelectorAll('meta[property^="og:"], meta[itemprop]').forEach(m => m.remove());
    document.querySelectorAll('input').forEach(i => i.toggleAttribute('data-svb-filled', !!i.value));
  };
  let queued = false;
  new MutationObserver(() => {
    if (!on || queued) return; queued = true;
    queueMicrotask(() => { queued = false; sweep(); });
  }).observe(root, { subtree: true, childList: true, characterData: true });
  document.addEventListener('input', sweep, true);

  // ---- Block copying, right-click and clicking through the boxes
  const stop = e => { if (on) { e.preventDefault(); e.stopImmediatePropagation(); } };
  for (const t of ['copy', 'cut', 'contextmenu', 'dragstart']) window.addEventListener(t, stop, true);
  for (const t of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick', 'wheel', 'keydown'])
    window.addEventListener(t, e => { if (on && e.target.closest?.(PANELS)) stop(e); }, { capture: true, passive: false });
})();
