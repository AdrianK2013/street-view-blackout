const api = globalThis.browser ?? chrome;
const $ = id => document.getElementById(id);
const kinds = ['official', 'unofficial'];
const picked = () => kinds.filter(k => $(k).checked);
const options = () => ({ kinds: picked(), time: Number($('time').value), move: $('move').checked });

for (const id of [...kinds, 'move', 'time']) $(id).addEventListener('change', e => {
  if (!picked().length) e.target.checked = true;      // never zero
  api.storage.local.set(options());
});
$('play').onclick = async () => {
  $('play').disabled = true; $('status').textContent = 'Finding a random spot…';
  const r = await api.runtime.sendMessage({ play: options() }).catch(e => ({ why: String(e?.message ?? e) }));
  if (r?.ok) return window.close();
  $('play').disabled = false; $('status').textContent = `Couldn't find a spot (${r?.why ?? 'no answer'}). Try again.`;
};
(async () => {
  const s = await api.storage.local.get(['kinds', 'time', 'move']);
  const use = s.kinds?.length ? s.kinds : ['official'];
  for (const k of kinds) $(k).checked = use.includes(k);
  $('move').checked = s.move ?? true; $('time').value = String(s.time ?? 0);
  $('play').focus();
})();
