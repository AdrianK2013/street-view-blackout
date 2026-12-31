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
  const [tab] = await api.tabs.query({ active: true, currentWindow: true });
  try {
    const r = await api.tabs.sendMessage(tab.id, { go: use });
    status.textContent = r?.ok ? 'Here you go!' : 'No spot found. Click again.';
  } catch {
    status.innerHTML = 'Open <a href="https://www.google.com/maps" target="_blank">Google Maps</a> first. Already there? Refresh it once.';
  }
})();
