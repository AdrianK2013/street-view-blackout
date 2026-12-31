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
      box-shadow: 0 3px 18px #0008; background: #111; pointer-events: auto; opacity: .88; transition: width .16s .3s, height .16s .3s, opacity .16s .3s; }
    #panel.over { width: min(calc(480px + 180px * var(--s)), calc(100vw - 90px)); height: min(calc(380px + 120px * var(--s)), calc(100vh - 110px)); opacity: 1; transition-delay: 0s; }
    #panel.full { right: 0; bottom: 0; width: 100vw; height: 100vh; border-radius: 0; opacity: 1; transition: none; }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
    .chip { position: absolute; background: #f3c623; color: #111; border-radius: 12px; box-shadow: 0 2px 14px #0006; pointer-events: auto; font-variant-numeric: tabular-nums; }
    #board { top: 16px; right: 16px; display: flex; overflow: hidden; }
    #board div { padding: 8px 16px; font-size: 20px; font-weight: 750; line-height: 1.15; }
    #board small { display: block; font-size: 12px; font-weight: 500; }
    #time { top: 16px; left: 50%; transform: translateX(-50%); padding: 8px 22px; font-size: 26px; font-weight: 800; }
    #time.low { background: #e0245e; color: #fff; }
    button { all: unset; box-sizing: border-box; font: 650 15px/1 system-ui, sans-serif; cursor: pointer; }
    button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    #quit { top: 16px; left: 16px; padding: 12px 18px; background: #111c; color: #fff; }
    #start { left: 16px; bottom: 12px; padding: 11px 14px; display: flex; align-items: center; gap: 8px; }
    #start svg { width: 15px; height: 15px; }
    #cover, #ask { position: absolute; inset: 0; pointer-events: auto; display: grid; place-content: center; justify-items: center; text-align: center; gap: 10px; color: #111; }
    #cover { background: #f3c623; transition: opacity .3s; }
    #cover.gone { opacity: 0; pointer-events: none; }
    #cover b { font-size: clamp(40px, 9vw, 92px); font-weight: 850; line-height: 1; letter-spacing: -.02em; }
    #cover span { font-size: 18px; font-weight: 550; }
    #home { margin-top: 12px; padding: 13px 18px; border-radius: 10px; background: #111; color: #fff; }
    #road { width: 180px; height: 8px; margin-top: 14px; border-radius: 4px; background: repeating-linear-gradient(90deg, #111 0 28px, #0000 28px 46px); animation: drive .5s linear infinite; }
    @keyframes drive { to { background-position-x: -46px; } }
    #ask { background: #000a; }
    #ask > div { background: #f3c623; border-radius: 16px; padding: 26px 28px; display: grid; gap: 18px; font-size: 20px; font-weight: 700; }
    #ask p { margin: 0; display: flex; gap: 10px; justify-content: center; }
    #ask button { padding: 13px 18px; border-radius: 10px; background: #111; color: #fff; }
    #ask button.plain { background: none; color: #111; box-shadow: inset 0 0 0 2px #111; }
    @media (max-width: 620px) { #time { top: 76px; } #board div { padding: 7px 11px; font-size: 16px; } }
    @media (prefers-reduced-motion: reduce) { #panel, #cover { transition: none; } #road { animation: none; } }
  </style>
  <div id="shield" hidden></div>
  <div id="ui" hidden>
    <button id="quit" class="chip">Quit</button>
    <div id="time" class="chip" role="timer" hidden></div>
    <div id="board" class="chip"></div>
    <button id="start" class="chip" title="Go back to where this round started (R)" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 15V2h9l-2 3.5L12 9H4.5v6z" fill="currentColor"/></svg>Back to start</button>
  </div>
  <div id="panel"></div>
  <div id="cover"><b id="title"></b><span id="sub"></span><div id="road"></div><button id="home" hidden>Back to Google Maps</button></div>
  <div id="ask" hidden><div role="dialog" aria-label="Quit the game?">Quit this game?<p><button id="stay" class="plain">Keep playing</button><button id="leave">Quit</button></p></div></div>`;
  const $ = id => shadow.getElementById(id);
  const frame = document.createElement('iframe');
  frame.src = api.runtime.getURL('guess.html');
  frame.title = 'Guess map'; frame.allow = 'clipboard-write';
  $('panel').append(frame);
  const say = m => frame.contentWindow?.postMessage({ svb: m }, origin);
  // The map frame doesn't always hear the mouse leave, so the page tells it.
  const away = e => { if (!$('panel').classList.contains('over')) return; const r = $('panel').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) say('out'); };
  frame.addEventListener('mouseleave', () => say('out'));
  addEventListener('mousemove', away, true);

  // The map frame runs the round and says what to show out here.
  let framed = false, photo = false;
  const begin = () => {
    if (!framed || !photo) return;
    $('cover').classList.add('gone'); say('begin');
  };
  document.addEventListener('svb-ready', () => { photo = true; begin(); });
  const text = (tag, s) => { const e = document.createElement(tag); e.textContent = s; return e; };
  window.addEventListener('message', e => {
    const m = e.source === frame.contentWindow && e.data?.svb; if (!m) return;
    if ('over' in m) $('panel').classList.toggle('over', !!m.over);
    if ('size' in m) $('panel').style.setProperty('--s', m.size);
    if (m.nogame) { $('road').hidden = true; $('home').hidden = false; }
    if (m.title) { $('title').textContent = m.title; $('sub').textContent = m.sub ?? ''; }
    if (m.loaded) { framed = true; begin(); }
    if (m.board) {
      $('ui').hidden = false; $('start').hidden = rules !== '90';
      $('board').replaceChildren(...m.board.map(([k, v]) => { const d = document.createElement('div'); d.append(text('small', k), v); return d; }));
    }
    if ('full' in m) { $('panel').classList.toggle('full', !!m.full); $('ui').hidden = !!m.full; if (m.full) $('cover').classList.add('gone'); }
    if ('left' in m) {
      $('time').hidden = m.left == null;
      if (m.left != null) { $('time').textContent = `${Math.floor(m.left / 60)}:${String(m.left % 60).padStart(2, '0')}`; $('time').classList.toggle('low', m.left <= 10); }
    }
  });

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
    if (e.code === 'Space' && !shadow.activeElement) { e.preventDefault(); e.stopImmediatePropagation(); say('go'); }
    else if (e.code === 'KeyR') back();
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
