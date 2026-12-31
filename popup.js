const api = globalThis.browser ?? chrome;
const $ = id => document.getElementById(id);
const boxes = name => [...document.getElementsByName(name)];
const value = name => boxes(name).find(b => b.checked)?.value;
const kinds = () => boxes('kinds').filter(b => b.checked).map(b => b.value);
const options = () => ({ mode: value('mode'), moves: value('moves'), time: Number(value('time')), kinds: kinds() });
const hint = () => {
  $('hint').textContent = value('mode') === 'streak' ? 'Name the country. One wrong guess ends it.' : '5 rounds. The closer your pin, the more points.';
};
document.addEventListener('change', e => {
  if (!kinds().length) e.target.checked = true;       // never zero
  hint(); api.storage.local.set({ options: options() });
});
$('play').onclick = async () => {
  $('play').disabled = true; $('status').textContent = 'Finding a random spot…';
  const r = await api.runtime.sendMessage({ play: options() }).catch(e => ({ why: String(e?.message ?? e) }));
  if (r?.ok) return window.close();
  $('play').disabled = false; $('status').textContent = `Couldn't find a spot (${r?.why ?? 'no answer'}). Try again.`;
};
(async () => {
  if (await Updates.check()) { $('status').textContent = 'Updated! Click the icon again.'; return; }
  const o = { mode: 'classic', moves: 'moving', time: 0, kinds: ['official'], ...(await api.storage.local.get('options')).options };
  for (const name of ['mode', 'moves', 'time']) (boxes(name).find(b => b.value === String(o[name])) ?? boxes(name)[0]).checked = true;
  for (const b of boxes('kinds')) b.checked = o.kinds.includes(b.value);
  hint(); $('play').focus();
})();
