// Runs before Google's own code. Does nothing at all unless this page is a round the extension started:
// those always open at the fake position 0,0, so ordinary Google Maps is never touched.
(() => {
  const KEY = 'svb', AGAIN = 'svb-r', HIDDEN = '/maps#hidden', TITLE = 'Street View';
  const START = /^\/maps\/@0,0,3a,(90|89|88)y,/;
  const code = s => [...s].map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ (37 + i % 83))).join('');
  const store = {
    get() { try { return JSON.parse(code(atob(sessionStorage.getItem(KEY)))); } catch { return {}; } },
    set(v) { try { sessionStorage.setItem(KEY, btoa(code(JSON.stringify(v)))); } catch {} },
    clear() { try { sessionStorage.removeItem(KEY); } catch {} }
  };

  // Refreshed in the middle of a round: go back to the same spot.
  if (location.hash === '#hidden' && START.test(store.get().spot)) {
    try { sessionStorage.setItem(AGAIN, '1'); } catch {}
    location.replace(store.get().spot); return;
  }
  const rules = START.exec(location.pathname)?.[1];     // 90 moving, 89 no moving, 88 no moving, turning or zooming
  if (!rules || window.top !== window) return;

  const root = document.documentElement, now = performance.now.bind(performance);
  const photo = u => { const m = u?.match(/!1s([^!?&]+)!2e/); return m && decodeURIComponent(m[1]); };
  let on = true, seen = false, depth = 0, ready = false, current = photo(location.pathname);
  let again = false; try { again = !!sessionStorage.getItem(AGAIN); sessionStorage.removeItem(AGAIN); } catch {}
  const start = again && store.get().start || location.pathname;
  const save = spot => store.set({ spot, start });
  const go = u => { save(u); try { sessionStorage.setItem(AGAIN, '1'); } catch {} location.replace(u); };
  root.setAttribute('data-svb', rules === '88' ? 'still' : '');
  save(location.pathname);

  const isStreetView = u => /!1e1(!|\?|$|&)/.test(u) && /,[\d.]+a,[\d.]+y/.test(u) && !u.includes('/maps/place/');
  // Link to the same photo with the coordinates taken out.
  const safeLink = u => {
    const id = u.match(/!1s([^!?&]+)!2e(\d+)/); if (!id) return '';
    const h = (u.match(/,(-?[\d.]+)h/) || [])[1] || 0;
    const size = (u.match(/!7i\d+!8i\d+/) || [''])[0];
    return `/maps/@0,0,3a,${rules}y,${h}h,90t/data=!3m${size ? 6 : 4}!1e1!3m${size ? 4 : 2}!1s${id[1]}!2e${id[2]}${size}`;
  };
  const isReady = () => { if (!ready) { ready = true; setTimeout(() => document.dispatchEvent(new CustomEvent('svb-ready')), 500); } };
  // No photo after a while: tell the game, so it can offer a new spot. If the photo turns up late, the round starts anyway.
  setTimeout(() => { if (!ready) document.dispatchEvent(new CustomEvent('svb-failed')); }, 8000);

  // ---- Address bar, tab title, and where the player is
  const fixTitle = () => { if (on && document.title !== TITLE) document.title = TITLE; };
  for (const k of ['replaceState', 'pushState']) {
    const native = History.prototype[k];
    History.prototype[k] = function (state, t, url) {
      if (!on || url == null) return native.apply(this, arguments);
      const full = new URL(url, location.origin).href;
      if (isStreetView(full)) {
        const at = photo(full);
        if (rules !== '90' && at && at !== photo(start)) setTimeout(goToStart, 0);      // no moving
        else { current = at || current; save(safeLink(full) || store.get().spot); }
        if (k === 'pushState') depth++;
        seen = true;
        if (!/\/@0,0,/.test(full)) isReady();
      } else if (seen) setTimeout(() => go(store.get().spot), 0);     // something tried to leave for the map
      fixTitle();
      return native.call(this, state, '', HIDDEN);
    };
  }
  // Google adds one history entry when the player first moves, so stepping back returns to the start at once.
  let target = 0;
  window.addEventListener('popstate', () => { depth = target; });
  const stepBack = n => { target = depth - n; history.go(-n); };
  const goToStart = () => {
    if (!depth) return go(start);
    stepBack(depth);
    setTimeout(() => { if (on && current !== photo(start)) go(start); }, 2500);
  };
  document.addEventListener('svb-start', () => { if (rules === '90' && current !== photo(start)) goToStart(); });

  // ---- Developer tools open: throw the round away
  const cancel = () => {
    if (!on) return;
    on = false; store.clear(); window.stop();
    root.innerHTML = '<head><title>Round cancelled</title></head><body style="margin:15vh auto;max-width:26em;padding:0 1em;font:18px/1.5 system-ui;text-align:center"><h1>Round cancelled</h1><p>Developer tools were opened, so this spot was thrown away. Close them and click the extension to start again.</p></body>';
    root.removeAttribute('data-svb');
  };
  setInterval(() => { if (!on) return; const t = now(); debugger; if (now() - t > 150) cancel(); }, 400);

  // ---- Ask Google for the photo only. Without parts 2 (address), 5 (nearby places) and 8 (street names),
  // that information never reaches the browser. Part 6 is the photos you can walk to.
  const drop = rules === '90' ? /^!1e[258]$/ : /^!1e[2568]$/;
  const trim = u => {
    if (!on || !/\/maps\/photometa\/(si\/)?v1/.test(String(u))) return u;
    return String(u).replace(/!4m(\d+)((?:!1e\d+)+)/, (_, n, list) => {
      const all = list.match(/!1e\d+/g), keep = all.filter(x => !drop.test(x));
      return `!4m${n - all.length + keep.length}${keep.join('')}`;
    });
  };
  const xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u, ...rest) { return xhrOpen.call(this, m, trim(u), ...rest); };
  const nativeFetch = window.fetch;
  window.fetch = function (u, o) { return nativeFetch.call(window, typeof u === 'string' || u instanceof URL ? trim(u) : u, o); };

  // ---- Backup: never draw street names on the road
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) if (C)
    for (const k of ['fillText', 'strokeText']) {
      const native = C.prototype[k];
      C.prototype[k] = function () {
        if (on && !this.canvas.isConnected && this.canvas.height <= 256 && /bold\s+\d+px\s+"?Arial/i.test(this.font)) return;
        return native.apply(this, arguments);
      };
    }

  // ---- Delete Google's panels: address, mini-map, search, share, close, photo strip, links
  const GONE = '.C5SiJf, .F63Kk, .Owrmqf, .PlF8V, .OZ8kuc, [jsaction*="titlecard."], [jsaction*="minimap."], [jsaction*="omnibox."], ' +
    '[jsaction*="imageheader."], [jsaction*="runway."], [jsaction*="fineprint."], a, meta[property^="og:"], meta[itemprop]';
  const sweep = () => {
    if (!on) return;
    fixTitle(); document.querySelectorAll(GONE).forEach(e => e.remove());
    // In the small print, keep the copyright lines and drop the rest (the date the photo was taken is a clue).
    document.querySelectorAll('[role="contentinfo"] > *').forEach(e => { if (!/©|copyright/i.test(e.textContent)) e.remove(); });
    let c = document.querySelector('[jsaction*="compass."]');
    if (c && !document.querySelector('[data-svb-controls]')) {
      while (c.parentElement && c.parentElement.getBoundingClientRect().width < 200) c = c.parentElement;
      c.setAttribute('data-svb-controls', '');
    }
  };
  new MutationObserver(sweep).observe(root, { subtree: true, childList: true });

  // ---- Mouse and keyboard
  const stop = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  for (const t of ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'])
    window.addEventListener(t, e => { if (on) stop(e); }, true);
  window.addEventListener('keydown', e => {
    if (!on) return;
    const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
    if (k === 'escape' || k === 'f12' || k === '/' || (cmd && 'uspcaxf'.includes(k)) || (cmd && (e.shiftKey || e.altKey) && 'ijck'.includes(k)) ||
      (cmd && e.altKey) || (rules === '88' && /^(arrow|page|home|end|[-+=_wasd]$)/.test(k))) stop(e);
  }, true);
})();
