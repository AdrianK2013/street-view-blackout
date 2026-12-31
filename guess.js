// Puts the guess map and the scoreboard on the page. Only runs on rounds the extension started.
(() => {
  if (window.top !== window) return;
  const api = globalThis.browser ?? chrome;
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>
    :host { all: initial !important; position: fixed !important; inset: 0 !important; z-index: 2147483647 !important; pointer-events: none !important; }
    #panel { position: absolute; left: 16px; bottom: 20px; width: min(300px, 45vw); height: 210px; border-radius: 12px; overflow: hidden;
      box-shadow: 0 2px 14px #0007; background: #111; pointer-events: auto; transition: width .18s .35s, height .18s .35s; }
    #panel.over { width: min(620px, calc(100vw - 90px)); height: min(460px, 62vh); transition-delay: 0s; }
    #panel.full { left: 0; bottom: 0; width: 100vw; height: 100vh; border-radius: 0; transition: none; }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
    #hud { position: absolute; top: 16px; left: 50%; transform: translateX(-50%); display: flex; align-items: stretch; border-radius: 12px; overflow: hidden;
      background: #f3c623; color: #111; box-shadow: 0 2px 14px #0007; font: 600 17px/1.2 system-ui, sans-serif; pointer-events: auto; font-variant-numeric: tabular-nums; }
    #hud > * { padding: 8px 16px; display: flex; flex-direction: column; justify-content: center; }
    small { font-size: 12px; font-weight: 500; }
    #time.low { background: #111; color: #fff; }
    button { all: unset; box-sizing: border-box; background: #111; color: #fff; cursor: pointer; padding: 8px 16px; font-size: 14px; }
    button:focus-visible { outline: 3px solid #fff; outline-offset: -5px; }
    [hidden] { display: none !important; }
    @media (max-width: 560px) { #hud { top: 72px; font-size: 14px; } #hud > * { padding: 6px 10px; } }
    @media (prefers-reduced-motion: reduce) { #panel { transition: none; } }
  </style>
  <div id="hud" hidden><div><small>Round</small><span id="round"></span></div><div><small>Score</small><span id="score"></span></div>
    <div id="time" hidden><small>Time</small><span id="left"></span></div><button id="start" title="Go back to where this round started">Back to start</button></div>
  <div id="panel"></div>`;
  const $ = id => shadow.getElementById(id);
  const frame = document.createElement('iframe');
  frame.src = api.runtime.getURL('guess.html');
  frame.title = 'Guess map';
  $('panel').append(frame);
  $('start').onclick = () => api.runtime.sendMessage({ start: true });

  // The map frame runs the round and says what to show out here.
  window.addEventListener('message', e => {
    const m = e.source === frame.contentWindow && e.data?.svb; if (!m) return;
    if ('over' in m) $('panel').classList.toggle('over', !!m.over);
    if ('full' in m) { $('panel').classList.toggle('full', !!m.full); $('hud').hidden = !!m.full; }
    if ('round' in m) { $('hud').hidden = false; $('round').textContent = m.round; $('score').textContent = m.score; $('start').hidden = !m.move; }
    if ('left' in m) {
      $('time').hidden = m.left == null;
      if (m.left != null) { $('left').textContent = `${Math.floor(m.left / 60)}:${String(m.left % 60).padStart(2, '0')}`; $('time').classList.toggle('low', m.left <= 10); }
    }
  });
  const add = () => { if (document.body && !host.isConnected) document.documentElement.append(host); };
  add(); document.addEventListener('DOMContentLoaded', add);
})();
