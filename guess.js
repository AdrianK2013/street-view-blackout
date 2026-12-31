// Puts the guess map over the blacked-out mini-map. Only runs on rounds the extension started.
(() => {
  if (window.top !== window) return;
  const api = globalThis.browser ?? chrome;
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>
    :host { all: initial !important; position: fixed !important; z-index: 2147483647 !important; left: 16px !important; bottom: 20px !important;
      width: min(300px, 45vw) !important; height: 210px !important; border-radius: 12px !important; overflow: hidden !important;
      box-shadow: 0 2px 14px #0007 !important; background: #111 !important;
      transition: width .18s .35s, height .18s .35s !important; }
    :host(:hover), :host([over]), :host([open]) { width: min(620px, calc(100vw - 90px)) !important; height: min(460px, 62vh) !important; transition-delay: 0s !important; }
    iframe { width: 100%; height: 100%; border: 0; display: block; }
    @media (prefers-reduced-motion: reduce) { :host { transition: none !important; } }
  </style>`;
  const frame = document.createElement('iframe');
  frame.src = api.runtime.getURL('guess.html');
  frame.title = 'Guess map';
  shadow.append(frame);
  // The page can't see the mouse inside the frame, so the frame says when it enters and leaves.
  window.addEventListener('message', e => {
    if (e.source === frame.contentWindow && typeof e.data?.svbOver === 'boolean') host.toggleAttribute('over', e.data.svbOver);
  });
  // Stay open once there is a result to look at.
  api.runtime.onMessage.addListener(m => { if (m?.guessed) host.setAttribute('open', ''); });
  const add = () => { if (document.body && !host.isConnected) document.documentElement.append(host); };
  add(); document.addEventListener('DOMContentLoaded', add);
})();
