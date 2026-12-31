const api = globalThis.browser ?? chrome;
const boxes = { official: document.getElementById('official'), unofficial: document.getElementById('unofficial') };
const status = document.getElementById('status');
const picked = () => Object.keys(boxes).filter(k => boxes[k].checked);

for (const b of Object.values(boxes)) b.addEventListener('change', () => {
  if (!picked().length) b.checked = true;            // never zero
  api.storage.local.set({ kinds: picked() });
});

(async () => {
  const { kinds } = await api.storage.local.get('kinds');
  const use = Array.isArray(kinds) && kinds.length ? kinds : ['official'];
  for (const k in boxes) boxes[k].checked = use.includes(k);
  const r = await api.runtime.sendMessage({ go: use }).catch(e => ({ why: String(e?.message ?? e) }));
  status.textContent = r?.ok ? 'Here you go!' : `Couldn't find a spot (${r?.why ?? 'no answer'}). Click again.`;
})();
