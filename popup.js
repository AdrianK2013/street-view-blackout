const api = globalThis.browser ?? chrome;
const $ = id => document.getElementById(id);
const boxes = name => [...document.getElementsByName(name)];
const value = name => boxes(name).find(b => b.checked)?.value;
const kinds = () => boxes('kinds').filter(b => b.checked).map(b => b.value);
const options = () => ({ mode: value('mode'), map: $('map').value, moves: value('moves'), time: Number(value('time')), kinds: kinds() });
const num = n => Math.round(n).toLocaleString('en');
let settings = { units: 'km', token: '', style: 'streets-v12', size: 1, keep: false };
const saveSettings = async change => {       // the game may have changed other settings meanwhile
  settings = { ...settings, ...(await api.storage.local.get('settings')).settings, ...change };
  await api.storage.local.set({ settings });
};
const hint = () => {
  $('hint').textContent = value('mode') === 'streak' ? 'Name the country. One wrong guess ends it.' : '5 rounds. The closer your pin, the more points.';
};
const start = async (what, button) => {
  button.disabled = true; $('status').textContent = 'Finding a random spot…';
  const r = await api.runtime.sendMessage({ play: what }).catch(e => ({ why: String(e?.message ?? e) }));
  if (r?.ok) return window.close();
  button.disabled = false; $('status').textContent = `Couldn't start (${r?.why ?? 'no answer'}). Try again.`;
};
$('play').onclick = () => start(options(), $('play'));
$('dailyPlay').onclick = () => start({ daily: true }, $('dailyPlay'));

document.addEventListener('change', e => {
  if (e.target.name === 'units') return saveSettings({ units: value('units') });
  if (e.target.id === 'style') return saveSettings({ style: $('style').value });
  if (!kinds().length) e.target.checked = true;       // never zero
  hint(); api.storage.local.set({ options: options() });
});
const tokenText = () => {
  $('tokenText').replaceChildren(...(settings.token ? ['The guess map uses Mapbox. Clear the box and save to go back to the free map.'] : (() => {
    const a = document.createElement('a'); a.href = 'https://account.mapbox.com/access-tokens/'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Mapbox account';
    return ['Optional. Paste your default public token from your ', a, ' to use Mapbox for the guess map. Without one, the free map is used.'];
  })()));
};
$('saveToken').onclick = async () => {
  const token = $('token').value.trim();
  if (!token) { await saveSettings({ token: '' }); return tokenText(); }
  $('saveToken').disabled = true; $('tokenText').textContent = 'Checking with Mapbox…';
  const ok = await MapStyle.works(token, settings.style);
  $('saveToken').disabled = false;
  if (!ok) { $('tokenText').textContent = "Mapbox didn't accept that token. It should start with pk. Nothing was changed."; return; }
  await saveSettings({ token }); tokenText(); $('tokenText').prepend('Saved! ');
};

(async () => {
  if (await Updates.check()) { $('status').textContent = 'Updated! Click the icon again.'; return; }
  const busy = await api.runtime.sendMessage({ busy: true }).catch(() => null);
  if (busy?.game) {       // nothing can be changed while a game is running
    $('all').inert = true; $('busy').hidden = false;
    $('busyText').textContent = `You're on ${busy.game}. Finish it or press Quit in the game, then you can change the game mode and settings.`;
    $('goGame').onclick = async () => { await api.runtime.sendMessage({ focus: true }).catch(() => {}); window.close(); };
  }
  const got = await api.storage.local.get(['options', 'settings', 'daily', 'games']);
  const o = { mode: 'classic', map: 'world', moves: 'moving', time: 0, kinds: ['official'], ...got.options };
  settings = { ...settings, ...got.settings };
  for (const name of ['mode', 'moves', 'time']) (boxes(name).find(b => b.value === String(o[name])) ?? boxes(name)[0]).checked = true;
  for (const b of boxes('kinds')) b.checked = o.kinds.includes(b.value);
  $('map').value = o.map; if (!$('map').value) $('map').value = 'world';
  (boxes('units').find(b => b.value === settings.units) ?? boxes('units')[0]).checked = true;
  $('token').value = settings.token;
  $('style').replaceChildren(...Object.entries(MapStyle.STYLES).map(([id, name]) => new Option(name, id, false, id === settings.style)));
  tokenText(); hint();

  const date = new Date().toLocaleDateString('en-CA');
  if (got.daily?.date === date) {
    $('dailyText').textContent = `Today: ${num(got.daily.score)} / 25,000. New spots tomorrow.`;
    $('dailyPlay').hidden = true;
  }
  const classic = (got.games ?? []).filter(g => g.mode === 'classic'), streaks = (got.games ?? []).filter(g => g.mode === 'streak');
  const parts = [];
  if (classic.length) parts.push(`Classic: ${classic.length} played, best ${num(Math.max(...classic.map(g => g.score)))}, average ${num(classic.reduce((s, g) => s + g.score, 0) / classic.length)}`);
  if (streaks.length) parts.push(`Best streak: ${Math.max(...streaks.map(g => g.score))}`);
  $('stats').textContent = parts.join(' · ');
  (busy?.game ? $('goGame') : $('play')).focus();
})();
