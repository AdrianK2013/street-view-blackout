// Draws the game over the page: loading cover, scoreboard, buttons and the guess map. Only on rounds the extension started.
(() => {
  if (window.top !== window) return;
  const api = globalThis.browser ?? chrome;
  const rules = location.pathname.match(/@0,0,3a,(90|89|88)y,/)?.[1]; if (!rules) return;
  const origin = api.runtime.getURL('').slice(0, -1);
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>
    :host { all: initial !important; position: fixed !important; inset: 0 !important; z-index: 2147483647 !important; pointer-events: none !important; }
    * { box-sizing: border-box; font-family: system-ui, sans-serif; }
    [hidden] { display: none !important; }
    #shield { position: absolute; inset: 0; pointer-events: auto; }
    #panel { --s: 1; position: absolute; right: 16px; bottom: 30px; width: min(calc(250px + 50px * var(--s)), 48vw); height: calc(200px + 36px * var(--s)); border-radius: 12px; overflow: hidden;
      box-shadow: 0 3px 18px #0008; background: #111; pointer-events: auto; opacity: .88; transition: width .16s, height .16s, opacity .16s; }
    #panel.over { width: min(calc(480px + 180px * var(--s)), calc(100vw - 90px)); height: min(calc(380px + 120px * var(--s)), calc(100vh - 110px)); opacity: 1; }
    #panel.full { right: 0; bottom: 0; width: 100vw; height: 100vh; border-radius: 0; opacity: 1; transition: none; }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
    .chip { position: absolute; background: #f3c623; color: #111; border-radius: 12px; box-shadow: 0 2px 14px #0006; pointer-events: auto; font-variant-numeric: tabular-nums; }
    #board { top: 16px; right: 16px; display: flex; overflow: hidden; }
    #board div { padding: 8px 16px; font-size: 20px; font-weight: 750; line-height: 1.15; }
    #board small { display: block; font-size: 12px; font-weight: 500; }
    #mid { position: absolute; top: 16px; left: 50%; transform: translateX(-50%); display: grid; gap: 8px; justify-items: center; }
    #time { position: static; padding: 8px 22px; font-size: 26px; font-weight: 800; }
    /* Direction bar: a strip of compass points that slides as you turn */
    #dial { position: relative; width: min(340px, 56vw); height: 34px; border-radius: 10px; overflow: hidden; background: #111c; color: #fff; box-shadow: 0 2px 14px #0006;
      -webkit-mask-image: linear-gradient(90deg, #0000, #000 14%, #000 86%, #0000); mask-image: linear-gradient(90deg, #0000, #000 14%, #000 86%, #0000); }
    #strip { position: absolute; top: 0; left: 50%; height: 100%; will-change: transform; }
    #strip i { position: absolute; bottom: 0; width: 2px; margin-left: -1px; height: 6px; background: #fff8; }
    #strip b { position: absolute; top: 5px; width: 40px; margin-left: -20px; text-align: center; font: 600 13px/1 system-ui, sans-serif; color: #fffc; }
    #strip b.main { font-weight: 800; font-size: 15px; top: 4px; color: #fff; }
    #strip b.north { color: #f3c623; }
    #dial::after { content: ''; position: absolute; left: 50%; bottom: 0; margin-left: -6px; border: 6px solid #0000; border-bottom-color: #f3c623; border-top: 0; }
    /* Our own compass and zoom buttons (Google's are hidden) */
    #left { position: absolute; left: 16px; bottom: 12px; display: grid; gap: 10px; justify-items: start; }
    #nav { display: grid; gap: 8px; justify-items: center; }
    #nav button { width: 44px; height: 44px; display: grid; place-items: center; background: #111c; color: #fff; box-shadow: 0 2px 14px #0006; pointer-events: auto; font-size: 24px; font-weight: 500; }
    #north { border-radius: 50%; }
    #north svg { width: 30px; height: 30px; }
    #in { border-radius: 12px 12px 0 0; } #out { border-radius: 0 0 12px 12px; margin-top: -8px; border-top: 1px solid #fff3; }
    #time.low { background: #e0245e; color: #fff; }
    button { all: unset; box-sizing: border-box; font: 650 15px/1 system-ui, sans-serif; cursor: pointer; }
    button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    #bar { position: absolute; top: 16px; left: 16px; display: flex; gap: 8px; align-items: stretch; }
    #bar .chip { position: static; padding: 12px 14px; background: #111c; color: #fff; display: grid; place-items: center; }
    #quit { padding-inline: 18px !important; }
    #pause svg { width: 14px; height: 15px; display: block; }
    #paused { position: absolute; inset: 0; pointer-events: auto; display: grid; place-content: center; justify-items: center; text-align: center; gap: 10px; background: #f3c623; color: #111; }
    #paused b { font-size: clamp(40px, 9vw, 92px); font-weight: 850; line-height: 1; letter-spacing: -.02em; }
    #paused span { font-size: 18px; font-weight: 550; }
    #resume { margin-top: 12px; padding: 13px 22px; border-radius: 10px; background: #111; color: #fff; font-size: 17px; }
    #start { position: static; padding: 11px 14px; display: flex; align-items: center; gap: 8px; }
    #start svg { width: 15px; height: 15px; }
    #cover, #ask { position: absolute; inset: 0; pointer-events: auto; display: grid; place-content: center; justify-items: center; text-align: center; gap: 10px; color: #111; }
    #cover { background: #f3c623; transition: opacity .3s; }
    #cover.gone { opacity: 0; pointer-events: none; }
    #cover b { font-size: clamp(40px, 9vw, 92px); font-weight: 850; line-height: 1; letter-spacing: -.02em; }
    #cover span { font-size: 18px; font-weight: 550; }
    #fx { position: absolute; inset: 0; width: 100%; height: 100%; }
    #greet { font-size: 16px !important; font-weight: 700 !important; background: #111; color: #fff; padding: 6px 14px; border-radius: 99px; margin-bottom: 6px; }
    #season { position: absolute; left: 50%; bottom: 40px; transform: translateX(-50%); padding: 0 10px; height: 20px; display: grid; place-items: center; border-radius: 99px; background: #111c; color: #fff; font: 650 12px/1.3 system-ui, sans-serif; white-space: nowrap; }
    #home, #retry { margin-top: 12px; padding: 13px 18px; border-radius: 10px; background: #111; color: #fff; }
    #road { width: 180px; height: 8px; margin-top: 14px; border-radius: 4px; background: repeating-linear-gradient(90deg, #111 0 28px, #0000 28px 46px); animation: drive .5s linear infinite; }
    @keyframes drive { to { background-position-x: -46px; } }
    #ask { background: #000a; }
    #ask > div { background: #f3c623; border-radius: 16px; padding: 26px 28px; display: grid; gap: 18px; font-size: 20px; font-weight: 700; }
    #ask p { margin: 0; display: flex; gap: 10px; justify-content: center; }
    #ask button { padding: 13px 18px; border-radius: 10px; background: #111; color: #fff; }
    #ask button.plain { background: none; color: #111; box-shadow: inset 0 0 0 2px #111; }
    @media (max-width: 620px) { #mid { top: 76px; } #board div { padding: 7px 11px; font-size: 16px; } }
    @media (prefers-reduced-motion: reduce) { #panel, #cover { transition: none; } #road { animation: none; } }
  </style>
  <div id="shield" hidden></div>
  <div id="ui" hidden>
    <div id="bar"><button id="quit" class="chip">Quit</button>
    <button id="pause" class="chip" title="Pause (P)" aria-label="Pause"><svg viewBox="0 0 14 15" aria-hidden="true"><rect x="1.5" y="0.5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="8.5" y="0.5" width="4" height="14" rx="1.2" fill="currentColor"/></svg></button>
    <button id="snd" class="chip" title="Change the sound (M)"></button></div>
    <div id="mid"><div id="time" class="chip" role="timer" hidden></div><div id="dial" role="img"><div id="strip"></div></div></div>
    <div id="board" class="chip"></div>
    <div id="left"><div id="nav">
      <button id="north" title="Face north (N)" aria-label="Face north"><svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 3l5 12H10z" fill="#e0245e"/><path d="M15 27l-5-12h10z" fill="#fff"/></svg></button>
      <button id="in" title="Zoom in" aria-label="Zoom in">+</button><button id="out" title="Zoom out" aria-label="Zoom out">−</button>
    </div>
    <button id="start" class="chip" title="Go back to where this round started (R)" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 15V2h9l-2 3.5L12 9H4.5v6z" fill="currentColor"/></svg>Back to start</button></div>
  </div>
  <div id="panel"></div>
  <div id="paused" hidden><b>Paused</b><span id="pausedText"></span><button id="resume">Resume</button></div>
  <div id="season" hidden></div>
  <div id="cover"><span id="greet" hidden></span><b id="title"></b><span id="sub"></span><div id="road"></div><button id="home" hidden>Back to Google Maps</button><button id="retry" hidden>Get a new spot</button></div>
  <canvas id="fx" aria-hidden="true"></canvas>
  <div id="ask" hidden><div role="dialog" aria-label="Quit the game?">Quit this game?<p><button id="stay" class="plain">Keep playing</button><button id="leave">Quit</button></p></div></div>`;
  const $ = id => shadow.getElementById(id);
  const frame = document.createElement('iframe');
  frame.src = api.runtime.getURL('guess.html');
  frame.title = 'Guess map'; frame.allow = 'clipboard-write';
  $('panel').append(frame);
  const say = m => frame.contentWindow?.postMessage({ svb: m }, origin);
  // The guess map grows when the mouse is on it and shrinks a moment after the mouse leaves.
  // The frame says when the mouse arrives; the page itself notices when it is somewhere else.
  let big = false, keepOpen = false, shrink = 0;
  const setBig = on => { clearTimeout(shrink); shrink = 0; if (on === big) return; big = on; $('panel').classList.toggle('over', on); say(on ? 'big' : 'small'); };
  const leave1 = () => { if (big && !shrink) say('out'); if (big && !keepOpen && !shrink) shrink = setTimeout(() => setBig(false), 350); };
  addEventListener('mousemove', e => {
    if (!big || e.buttons) return;
    const r = $('panel').getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) leave1();
  }, true);
  document.documentElement.addEventListener('mouseleave', leave1);

  // The map frame runs the round and says what to show out here.
  let framed = false, photo = false;
  const begin = () => {
    if (!framed || !photo) return;
    $('cover').classList.add('gone'); say('begin'); fx('start'); showUntil = 0;
  };
  // If Google never shows the photo, say so and offer another spot for the same round.
  let named = ['', ''], failed = false;
  const fail = on => {
    failed = on; $('road').hidden = on; $('retry').hidden = !on; $('retry').disabled = false; $('retry').textContent = 'Get a new spot';
    $('title').textContent = on ? 'Street View unavailable' : named[0];
    $('sub').textContent = on ? "This spot didn't load. You get a new one for this round, and nothing is lost." : named[1];
    if (on) $('retry').focus();
  };
  document.addEventListener('svb-failed', () => { if (!photo && $('home').hidden) fail(true); });
  document.addEventListener('svb-ready', () => { photo = true; if (failed) fail(false); begin(); });
  $('retry').onclick = async () => {
    $('retry').disabled = true; $('retry').textContent = 'Finding a new spot…';
    const r = await api.runtime.sendMessage({ skip: true }).catch(e => ({ why: String(e?.message ?? e) }));
    if (!r?.ok) { $('retry').disabled = false; $('retry').textContent = 'Try again'; $('sub').textContent = `Couldn't get a new spot (${r?.why ?? 'no answer'}).`; }
  };

  // ---- Holidays: a greeting, and a short show on the loading screen and when a game ends. Never over the photo while you play.
  const season = Season.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (season) { $('greet').textContent = $('season').textContent = `${season.icon} ${season.text}`; $('greet').hidden = $('season').hidden = false; }
  const cv = $('fx'), pen = cv.getContext('2d'); let bits = [], showUntil = 0, drawing = false, lastBurst = 0;
  const COLORS = ['#e0245e', '#ffffff', '#111111', '#1d7bd8', '#17a34a', '#ff8a00'];
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const frameFx = t => {
    const w = cv.clientWidth, h = cv.clientHeight, live = t < showUntil;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    pen.clearRect(0, 0, w, h);
    if (live && season.show === 'fireworks' && t - lastBurst > 420) {
      lastBurst = t; const x = w * (0.15 + Math.random() * 0.7), y = h * (0.12 + Math.random() * 0.4), color = pick(COLORS);
      for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 4.5; bits.push({ x, y, dx: Math.cos(a) * v, dy: Math.sin(a) * v, life: 1, fade: 0.012 + Math.random() * 0.012, color, r: 2 + Math.random() * 1.5 }); }
    }
    if (live && season.show === 'fall' && bits.length < 70 && Math.random() < 0.5)
      bits.push({ x: Math.random() * w, y: -20, dx: (Math.random() - 0.5) * 0.8, dy: 1 + Math.random() * 2, life: 1, fade: 0, color: pick(season.colors), text: pick(season.bits), r: 12 + Math.random() * 14 });
    for (const b of bits) {
      b.x += b.dx; b.y += b.dy; b.life -= b.fade;
      if (b.text) { if (!live) b.life -= 0.02; pen.globalAlpha = Math.max(0, b.life) * 0.9; pen.fillStyle = b.color; pen.font = `${b.r}px system-ui, sans-serif`; pen.fillText(b.text, b.x, b.y); }
      else { b.dy += 0.05; b.dx *= 0.985; pen.globalAlpha = Math.max(0, b.life); pen.fillStyle = b.color; pen.beginPath(); pen.arc(b.x, b.y, b.r, 0, 6.283); pen.fill(); }
    }
    pen.globalAlpha = 1;
    bits = bits.filter(b => b.life > 0 && b.y < h + 30);
    if (live || bits.length) requestAnimationFrame(frameFx); else drawing = false;
  };
  const party = ms => { if (!season || calm) return; showUntil = performance.now() + ms; if (!drawing) { drawing = true; requestAnimationFrame(frameFx); } };
  party(2500);
  const text = (tag, s) => { const e = document.createElement(tag); e.textContent = s; return e; };
  window.addEventListener('message', e => {
    const m = e.source === frame.contentWindow && e.data?.svb; if (!m) return;
    if ('hover' in m) { if (m.hover) setBig(true); else leave1(); }
    if ('keep' in m) { keepOpen = !!m.keep; if (keepOpen) setBig(true); }
    if ('size' in m) $('panel').style.setProperty('--s', m.size);
    if (m.sfx) fx(m.sfx);
    if (m.sfx === 'end') party(7000);

    if (m.nogame) { $('road').hidden = true; $('home').hidden = false; }
    if (m.title) { named = [m.title, m.sub ?? '']; if (!failed) { $('title').textContent = named[0]; $('sub').textContent = named[1]; } }
    if (m.loaded) { framed = true; begin(); }
    if (m.board) {
      $('ui').hidden = false; $('start').hidden = rules !== '90';
      $('board').replaceChildren(...m.board.map(([k, v]) => { const d = document.createElement('div'); d.append(text('small', k), v); return d; }));
    }
    if ('full' in m) { $('panel').classList.toggle('full', !!m.full); $('ui').hidden = !!m.full; if (season) $('season').hidden = !!m.full; if (m.full) $('cover').classList.add('gone'); }
    if ('left' in m) {
      if (m.left !== lastLeft && m.left != null && lastLeft != null) fx(m.left === 0 ? 'timeup' : m.left <= 10 ? 'tick' : '');
      lastLeft = m.left;
      $('time').hidden = m.left == null;
    }
    if ('paused' in m) {
      isPaused = !!m.paused; $('paused').hidden = !isPaused;
      if (band) band.gain.setTargetAtTime(isPaused ? 0 : 1, ctx.currentTime, 0.04);      // the music stops with the game
      $('pausedText').textContent = 'The photo is hidden while the game is paused' + (m.left == null && $('time').hidden ? '.' : ', and the clock is stopped.');
      if (isPaused) $('resume').focus();
    }
    if ('left' in m && m.left != null) {
      if (m.left != null) { $('time').textContent = `${Math.floor(m.left / 60)}:${String(m.left % 60).padStart(2, '0')}`; $('time').classList.toggle('low', m.left <= 10); }
    }
  });

  let isPaused = false;
  // ---- Sound. Every sound is made here by the browser's synthesizer: no audio files, nothing to license.
  let sound = 'all', ctx = null, out = null, band = null, song = 0, step = 0, nextAt = 0, lastLeft = null;
  const wake = () => {           // browsers only let a page make sound after a click or key press
    if (sound === 'off') return null;
    try { ctx ??= new AudioContext(); } catch { return null; }
    if (!out) { out = ctx.createGain(); out.gain.value = 0.8; out.connect(ctx.destination); band = ctx.createGain(); band.connect(out); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx.state === 'running' ? ctx : null;
  };
  const tone = (hz, at, len, { type = 'triangle', vol = 0.16, to = 0, music = false } = {}) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(hz, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(music ? band : out); o.start(at); o.stop(at + len + 0.05);
  };
  const run = (notes, gap, len, opts) => t => notes.forEach((hz, i) => tone(hz, t + i * gap, len, opts));
  const FX = {
    start: run([392, 587], 0.09, 0.22), pin: run([880], 0, 0.07, { vol: 0.1 }), guess: run([440, 660], 0.07, 0.16),
    great: run([523, 659, 784, 1047], 0.09, 0.3), good: run([523, 659, 784], 0.1, 0.26), ok: run([440, 523], 0.12, 0.24),
    bad: t => tone(330, t, 0.45, { to: 196, vol: 0.14 }), tick: run([1200], 0, 0.04, { type: 'square', vol: 0.04 }),
    timeup: t => tone(220, t, 0.5, { type: 'sawtooth', to: 110, vol: 0.1 }), end: run([523, 659, 784, 1047, 1319], 0.11, 0.45)
  };
  const fx = name => { const c = wake(); if (c && FX[name]) FX[name](c.currentTime + 0.02); };
  // A quiet looping tune: four chords with a slow arpeggio on top.
  const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [130.81, 164.81, 196], [196, 246.94, 293.66]], ORDER = [0, 1, 2, 1, 0, 2, 1, 2];
  const tune = () => {
    const c = sound === 'all' && !isPaused && $('panel') && !$('panel').classList.contains('full') && !$('ui').hidden ? wake() : null;
    if (!c) { nextAt = 0; return; }
    if (nextAt < c.currentTime) nextAt = c.currentTime + 0.05;
    for (; nextAt < c.currentTime + 0.6; nextAt += 0.32, step++) {
      const chord = CHORDS[(step >> 3) % 4], beat = step % 8;
      if (!beat) { chord.forEach(hz => tone(hz, nextAt, 2.7, { type: 'sine', vol: 0.028, music: true })); tone(chord[0] / 2, nextAt, 2.5, { type: 'sine', vol: 0.05, music: true }); }
      tone(chord[ORDER[beat]] * 2, nextAt, 0.3, { vol: 0.022, music: true });
    }
  };
  const label = () => { $('snd').textContent = { all: 'Sound: all', fx: 'Sound: effects', off: 'Sound: off' }[sound]; };
  const setSound = async next => {
    sound = next; label(); if (sound === 'off') out?.gain.setTargetAtTime(0, ctx.currentTime, 0.05); else if (wake()) out.gain.setTargetAtTime(0.8, ctx.currentTime, 0.05);
    try { await api.storage.local.set({ settings: { ...(await api.storage.local.get('settings')).settings, sound } }); } catch {}
  };
  const cycle = () => setSound({ all: 'fx', fx: 'off', off: 'all' }[sound]);
  $('snd').onclick = e => { cycle(); e.currentTarget.blur(); };
  api.storage.local.get('settings').then(s => { sound = ['all', 'fx', 'off'].includes(s.settings?.sound) ? s.settings.sound : 'all'; label(); }, label);
  for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, wake, true);
  song = setInterval(tune, 200);

  // ---- Direction bar and our own compass. Google's compass needle (hidden) says which way the view faces.
  const PX = 2.2, NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], LONG = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  for (let d = -180; d <= 540; d += 15) {
    const e = document.createElement(d % 45 ? 'i' : 'b'); e.style.left = d * PX + 'px';
    if (d % 45 === 0) { const n = ((d % 360) + 360) % 360 / 45; e.textContent = NAMES[n]; if (n % 2 === 0) e.className = n ? 'main' : 'main north'; }
    $('strip').append(e);
  }
  let facing = null;
  const face = deg => {
    deg = ((deg % 360) + 360) % 360; if (deg === facing) return; facing = deg;
    $('strip').style.transform = `translateX(${-deg * PX}px)`;
    $('north').firstElementChild.style.transform = `rotate(${-deg}deg)`;
    $('dial').setAttribute('aria-label', 'Facing ' + LONG[Math.round(deg / 45) % 8]);
  };
  face(Number(location.pathname.match(/y,(-?[\d.]+)h,/)?.[1] ?? 0));
  const google = what => document.querySelector(`[jsaction*="${what}"]`);
  let needle = null;
  const read = () => { const m = needle?.style.transform.match(/rotate\((-?[\d.]+)deg\)/); if (m) face(-Number(m[1])); };
  const watch = new MutationObserver(read);
  setInterval(() => {            // Google makes its compass a little after the photo loads, and may remake it
    if (needle?.isConnected) return read();
    needle = google('compass.needle'); if (!needle) return;
    watch.disconnect(); watch.observe(needle, { attributes: true, attributeFilter: ['style'] }); read();
  }, 400);
  const press = what => e => { google(what)?.click(); e?.currentTarget?.blur(); };
  $('north').onclick = press('compass.needle'); $('in').onclick = press('zoom.onZoomInClick'); $('out').onclick = press('zoom.onZoomOutClick');
  if (rules === '88') $('nav').hidden = true;

  $('pause').onclick = e => { say('pause'); e.currentTarget.blur(); };
  $('resume').onclick = () => say('resume');

  // The holiday tag sits right beside the Google Maps logo, at the same height.
  if (season) setInterval(() => {
    const logo = document.querySelector('img[src*="mapslogo"]'), r = logo?.getBoundingClientRect(), s = $('season').style;
    if (!r?.width) { s.left = '50%'; s.top = ''; s.bottom = '40px'; s.transform = 'translateX(-50%)'; return; }
    s.left = Math.round(r.right + 9) + 'px'; s.top = Math.round(r.top + r.height / 2 - 10) + 'px'; s.bottom = 'auto'; s.transform = 'none';
  }, 500);

  $('home').onclick = () => location.assign('/maps');
  const back = () => document.dispatchEvent(new CustomEvent('svb-start'));
  $('start').onclick = e => { back(); e.currentTarget.blur(); };
  $('quit').onclick = () => { $('ask').hidden = false; $('stay').focus(); };
  $('stay').onclick = () => { $('ask').hidden = true; };
  // If the extension was reloaded or updated meanwhile, it can't answer, so leave without it.
  const leave = () => location.assign('/maps');
  $('leave').onclick = () => {
    $('ask').hidden = true; $('title').textContent = 'Leaving…'; $('sub').textContent = ''; $('cover').classList.remove('gone');
    try { api.runtime.sendMessage({ leave: true }).catch(leave); } catch { leave(); }
  };
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || !$('ask').hidden) return;
    if (isPaused) { if (e.code === 'KeyR' || e.code === 'KeyN') e.stopImmediatePropagation(); if (e.code !== 'KeyP') return; }
    if (e.code === 'Space' && !shadow.activeElement) { e.preventDefault(); e.stopImmediatePropagation(); say('go'); }
    else if (e.code === 'KeyR') back();
    else if (e.code === 'KeyM') cycle();
    else if (e.code === 'KeyP') say(isPaused ? 'resume' : 'pause');
    else if (e.code === 'KeyN' && rules !== '88') press('compass.needle')();
  }, true);

  // No moving, turning or zooming: an invisible sheet catches the mouse.
  if (rules === '88') {
    $('shield').hidden = false;
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'click', 'dblclick', 'wheel', 'touchstart', 'touchmove'])
      $('shield').addEventListener(t, e => { e.stopPropagation(); e.preventDefault(); }, { passive: false });
  }
  const add = () => { if (!host.isConnected) document.documentElement.append(host); };
  add(); document.addEventListener('DOMContentLoaded', add);
})();
