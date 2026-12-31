// Runs before Google's own code. Does nothing at all unless this page is a round the extension started:
// those always open at the fake position 0,0, so ordinary Google Maps is never touched.
(() => {
  const KEY = 'svb', HIDDEN = '/maps#hidden', TITLE = 'Street View';
  const START = /^\/maps\/@0,0,3a,/;
  const pack = s => btoa([...s].map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ (37 + i % 83))).join(''));
  const unpack = s => { try { return [...atob(s)].map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ (37 + i % 83))).join(''); } catch { return ''; } };
  const store = {
    get() { try { return unpack(sessionStorage.getItem(KEY) || ''); } catch { return ''; } },
    set(v) { try { v ? sessionStorage.setItem(KEY, pack(v)) : sessionStorage.removeItem(KEY); } catch {} }
  };

  // Refreshed in the middle of a round: go back to the same spot.
  if (location.hash === '#hidden' && START.test(store.get())) { location.replace(store.get()); return; }
  if (!START.test(location.pathname)) return;
  if (window.top !== window) return;

  const root = document.documentElement;
  const now = performance.now.bind(performance), ask = window.confirm.bind(window);
  const go = u => location.replace(u);
  const PANELS = '.C5SiJf, [jsaction*="titlecard.main"], .F63Kk, .OZ8kuc';
  const still = /^\/maps\/@0,0,3a,75y,/.test(location.pathname);     // no-moving round
  const photo = u => (u.match(/!1s([^!?&]+)!2e/) || [])[1];
  const first = photo(location.pathname);
  let on = true, real = '', seen = false;
  root.setAttribute('data-svb', '');
  store.set(location.pathname);

  const isStreetView = u => /!1e1(!|\?|$|&)/.test(u) && /,[\d.]+a,[\d.]+y/.test(u);
  // Link to the same photo with the coordinates taken out.
  const safeLink = u => {
    const id = u.match(/!1s([^!?&]+)!2e(\d+)/); if (!id) return '';
    const h = (u.match(/,(-?[\d.]+)h/) || [])[1] || 0;
    const size = (u.match(/!7i\d+!8i\d+/) || [''])[0];
    return `/maps/@0,0,3a,${still ? 75 : 90}y,${h}h,90t/data=!3m${size ? 6 : 4}!1e1!3m${size ? 4 : 2}!1s${id[1]}!2e${id[2]}${size}`;
  };

  // ---- Address bar and tab title
  const fixTitle = () => { if (on && document.title !== TITLE) document.title = TITLE; };
  for (const k of ['replaceState', 'pushState']) {
    const native = History.prototype[k];
    History.prototype[k] = function (state, t, url) {
      if (!on || url == null) return native.apply(this, arguments);
      const full = new URL(url, location.origin).href;
      if (isStreetView(full) && still && photo(full) && decodeURIComponent(photo(full)) !== decodeURIComponent(first)) {
        root.setAttribute('data-svb', 'cover');          // walked somewhere: back to the start
        setTimeout(() => go(store.get()), 0);
      } else if (isStreetView(full) && !full.includes('/maps/place/')) { seen = true; real = full; store.set(safeLink(full) || store.get()); }
      else if (seen) {                       // something tried to leave for the map without giving up
        root.setAttribute('data-svb', 'cover');
        setTimeout(() => go(store.get()), 0);
      }
      fixTitle();
      return native.call(this, state, '', HIDDEN);
    };
  }

  // ---- Giving up is the only way to see the answer
  const giveUp = button => {
    if (!ask('Quit the game and see where you are?')) return;
    on = false; store.set('');
    if (real && !/\/@0,0,/.test(real)) go(real);
    else { root.removeAttribute('data-svb'); button?.click(); }
  };

  // ---- Developer tools open: throw the round away
  const cancel = () => {
    if (!on) return;
    on = false; real = ''; store.set('');
    window.stop();
    root.innerHTML = '<head><title>Round cancelled</title></head><body style="margin:15vh auto;max-width:26em;padding:0 1em;font:18px/1.5 system-ui;text-align:center"><h1>Round cancelled</h1><p>Developer tools were opened, so this spot was thrown away. Close them and click the extension to start again.</p></body>';
    root.removeAttribute('data-svb');
  };
  setInterval(() => { if (!on) return; const t = now(); debugger; if (now() - t > 150) cancel(); }, 400);

  // ---- Ask Google for the photo only. Without parts 2 (address), 5 (nearby places) and 8 (street names),
  // that information never reaches the browser, so there is nothing to uncover.
  const trim = u => {
    if (!on || !/\/maps\/photometa\/(si\/)?v1/.test(String(u))) return u;
    return String(u).replace(/!4m(\d+)((?:!1e\d+)+)/, (_, n, list) => {
      const all = list.match(/!1e\d+/g), keep = all.filter(x => !(still ? /^!1e[2568]$/ : /^!1e[258]$/).test(x));  // 6 is the photos you can walk to
      return `!4m${n - all.length + keep.length}${keep.join('')}`;
    });
  };
  const xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u, ...rest) { return xhrOpen.call(this, m, trim(u), ...rest); };
  const nativeFetch = window.fetch;
  window.fetch = function (u, o) { return nativeFetch.call(window, typeof u === 'string' || u instanceof URL ? trim(u) : u, o); };

  // ---- Backup: street names painted on the road
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C)
    for (const k of ['fillText', 'strokeText']) {
      const native = C.prototype[k];
      C.prototype[k] = function () {
        if (on && !this.canvas.isConnected && this.canvas.height <= 256 && /bold\s+\d+px\s+"?Arial/i.test(this.font)) return;
        return native.apply(this, arguments);
      };
    }
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) if (C) {
    const P = C.prototype, label = new WeakSet(), active = new WeakMap(), shaders = new WeakSet();
    const { shaderSource, attachShader, useProgram } = P;
    P.shaderSource = function (s, src) {
      if (/texture2DProj/.test(src) && /\.rgb,\s*\w+\.a\s*\*\s*\w+\)/.test(src)) shaders.add(s);
      return shaderSource.apply(this, arguments);
    };
    P.attachShader = function (p, s) { if (shaders.has(s)) label.add(p); return attachShader.apply(this, arguments); };
    P.useProgram = function (p) { active.set(this, !!p && label.has(p)); return useProgram.apply(this, arguments); };
    for (const k of ['drawElements', 'drawArrays']) {
      const native = P[k];
      P[k] = function () { if (on && active.get(this)) return; return native.apply(this, arguments); };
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
    document.querySelectorAll('a[href]').forEach(a => a.removeAttribute('href'));
    document.querySelectorAll('meta[property^="og:"], meta[itemprop]').forEach(m => m.remove());
  };
  let queued = false;
  new MutationObserver(() => {
    if (!on || queued) return; queued = true;
    queueMicrotask(() => { queued = false; sweep(); });
  }).observe(root, { subtree: true, childList: true, characterData: true });

  // ---- Mouse and keyboard
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  for (const t of ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'])
    window.addEventListener(t, e => { if (on) stop(e); }, true);
  for (const t of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick', 'wheel'])
    window.addEventListener(t, e => {
      if (!on) return;
      const x = e.target.closest?.('[jsaction*="imageheader.close"], [jsaction*="titlecard.exit"]');
      if (x) { stop(e); if (t === 'click') giveUp(x); }
      else if (e.target.closest?.(PANELS)) stop(e);
    }, { capture: true, passive: false });
  window.addEventListener('keydown', e => {
    if (!on) return;
    const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    if (k === 'escape') { stop(e); giveUp(document.querySelector('[jsaction*="imageheader.close"]')); }
    else if (k === 'f12' || k === '/' || (cmd && 'uspcaxf'.includes(k)) || (cmd && (e.shiftKey || e.altKey) && 'ijck'.includes(k)) ||
      (cmd && e.altKey) || e.target.closest?.(PANELS)) stop(e);
  }, true);
})();
