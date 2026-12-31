const api = globalThis.browser ?? chrome;
const $ = id => document.getElementById(id);
const tell = svb => parent.postMessage({ svb }, 'https://www.google.com');
const ask = m => api.runtime.sendMessage(m).catch(e => ({ why: String(e?.message ?? e) }));
const num = n => n.toLocaleString('en');
const country = code => code ? `${Geo.flag(code)} ${Geo.name(code)}`.trim() : 'Unknown country';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let settings = { units: 'km', token: '', style: 'streets-v12', size: 1, keep: false };
const distance = m => {
  if (settings.units === 'mi') { const mi = m / 1609.344; return mi < 0.2 ? `${Math.round(m * 3.28084)} ft` : `${mi.toLocaleString('en', { maximumFractionDigits: mi < 100 ? 1 : 0 })} mi`; }
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('en', { maximumFractionDigits: m < 1e5 ? 1 : 0 })} km`;
};
const note = text => { $('note').textContent = text; $('note').hidden = !text; if (text) setTimeout(() => { $('note').hidden = true; }, 7000); };

// ---- The map
let map, styled;
const makeMap = async () => {
  settings = { ...settings, ...(await api.storage.local.get('settings')).settings };
  let style = MapStyle.FREE;
  if (settings.token) {
    if (await MapStyle.works(settings.token, settings.style)) { style = MapStyle.mapbox(settings.token, settings.style); $('mb').hidden = false; }
    else note("Mapbox didn't accept your token, so this is the free map.");
  }
  maplibregl.setWorkerUrl(api.runtime.getURL('maplibre/maplibre-gl-csp-worker.js'));
  map = new maplibregl.Map({ container: 'map', style, center: [10, 20], zoom: 0, dragRotate: false, pitchWithRotate: false, touchPitch: false,
    maxZoom: 19, attributionControl: { compact: true } });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disable();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  new ResizeObserver(() => map.resize()).observe($('map'));
  styled = new Promise(done => map.isStyleLoaded() ? done() : map.once('load', done));
  map.on('click', click);
};
const dot = (kind, at, { draggable = false, label = '' } = {}) => {
  const element = document.createElement('div');
  element.className = 'dot ' + kind; element.textContent = label;
  element.title = kind === 'mine' ? 'Your guess' : 'The answer';
  return new maplibregl.Marker({ element, draggable }).setLngLat(at).addTo(map);
};
const view = (b, opts = {}) => map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { animate: false, padding: 4, ...opts });

// ---- Country colours, for streaks
const paint = async (id, code, color) => {
  await Promise.all([styled, Geo.load()]);
  if (!map.getSource('countries')) map.addSource('countries', { type: 'geojson', data: { type: 'FeatureCollection',
    features: Geo.list.map(c => ({ type: 'Feature', properties: { c: c.c }, geometry: { type: 'MultiPolygon', coordinates: c.p } })) } });
  if (!map.getLayer(id)) {
    map.addLayer({ id, type: 'fill', source: 'countries', paint: { 'fill-color': color, 'fill-opacity': 0.45 } });
    map.addLayer({ id: id + '-line', type: 'line', source: 'countries', paint: { 'line-color': color, 'line-width': 2 } });
  }
  for (const l of [id, id + '-line']) map.setFilter(l, ['==', ['get', 'c'], code ?? '']);
};

// ---- Guessing
let pin = null, picked = null, playing = false, streak = false, clock = 0;
const click = async e => {
  if (!playing) return;
  if (streak) {
    await Geo.load();
    const p = e.lngLat.wrap(), code = Geo.at(p.lat, p.lng, 0.2);
    if (!playing || !code) return;
    picked = code; paint('mine', code, '#111');
    $('guess').textContent = `Guess ${Geo.name(code)}`;
  } else if (pin) pin.setLngLat(e.lngLat);
  else { pin = dot('mine', e.lngLat, { draggable: true }); $('guess').textContent = 'Guess'; }
  $('guess').disabled = false; tell({ sfx: 'pin' });
};
const submit = async () => {
  if (!playing) return;
  playing = false; clearInterval(clock); $('guess').disabled = true; $('guess').textContent = 'Checking…'; tell({ sfx: 'guess' });
  const at = pin?.getLngLat().wrap();
  const s = await ask({ guess: at ? [at.lat, at.lng] : 'none', country: picked });
  if (s?.result) finish(s); else $('guess').textContent = "This round's answer got lost";
};
$('guess').onclick = submit;

// ---- Results
const open = () => {
  document.body.classList.remove('playing');
  document.body.classList.remove('small'); $('guess').hidden = $('tools').hidden = true; $('end').hidden = false;
  tell({ full: true });
  document.querySelectorAll('.dot').forEach(d => d.remove()); pin = null;
};
const fit = (box, maxZoom) => {
  const now = () => { map.resize(); map.fitBounds(box, { padding: 60, maxZoom, animate: false }); };
  now(); setTimeout(now, 150); setTimeout(now, 600);
};
const show = async rounds => {
  open();
  const lines = [], box = new maplibregl.LngLatBounds();
  rounds.forEach((r, i) => {
    let [lat, lng] = r.at; const label = rounds.length > 1 ? String(i + 1) : '';
    if (r.pin) {
      const [a, b] = r.pin;
      while (lng - b > 180) lng -= 360;             // the short way round the world
      while (lng - b < -180) lng += 360;
      dot('mine', [b, a], { label }); box.extend([b, a]);
      lines.push([[b, a], [lng, lat]]);
    }
    dot('answer', [lng, lat], { label }); box.extend([lng, lat]);
  });
  fit(box, rounds.length === 1 && rounds[0].pin ? 14 : 5);
  await styled;
  const data = { type: 'MultiLineString', coordinates: lines };
  if (map.getSource('lines')) return map.getSource('lines').setData(data);
  map.addSource('lines', { type: 'geojson', data });
  map.addLayer({ id: 'lines', type: 'line', source: 'lines', paint: { 'line-color': '#111', 'line-width': 3, 'line-dasharray': [2, 2] } });
};
const fill = part => { $('fill').style.width = '0'; setTimeout(() => $('fill').style.width = part * 100 + '%', 60); };
// Counts the number up
const count = (to, text) => {
  if (calm || !to) { $('big').textContent = text(to); return; }
  const t0 = performance.now(), step = now => {
    const p = Math.min(1, (now - t0) / 900), v = Math.round(to * (1 - (1 - p) ** 3));
    $('big').textContent = text(v);
    if (p < 1) requestAnimationFrame(step);
  };
  $('big').textContent = text(0); requestAnimationFrame(step);
  setTimeout(() => { $('big').textContent = text(to); }, 1000);     // in case the tab is in the background
};
const record = s => s.record ? 'New best score!' : s.best ? `Your best: ${num(s.best)}` : '';
const ended = s => {
  $('next').hidden = true; $('leave').hidden = false; $('again').hidden = !!s.daily;
  ($('again').hidden ? $('leave') : $('again')).focus();
};

let round = 1;
const finish = async s => {
  round = s.round;
  $('place').textContent = country(s.result.country);
  if (s.mode === 'streak') {
    open(); $('meter').hidden = true;
    const box = new maplibregl.LngLatBounds(), { right } = s.result;
    tell({ sfx: right ? 'great' : 'bad' });
    dot('answer', [s.result.at[1], s.result.at[0]]); box.extend([s.result.at[1], s.result.at[0]]);
    fit(box, 3.5);
    if (s.result.picked && !right) paint('mine', s.result.picked, '#111'); else if (map.getLayer('mine')) paint('mine', null, '#111');
    paint('answer', s.result.shape, '#e0245e');
    $('big').textContent = right ? `Streak: ${s.score}` : 'Streak over';
    $('line').textContent = right ? 'Correct!' : (s.result.picked ? `You guessed ${Geo.name(s.result.picked)}.` : 'You ran out of time.') +
      ` You got ${s.score} in a row. ${record(s)}`;
    if (!right) return ended(s);
    $('next').textContent = 'Keep going';
  } else {
    show([s.result]); fill(s.result.points / s.max);
    tell({ sfx: s.result.points >= s.max * .9 ? 'great' : s.result.points >= s.max / 2 ? 'good' : s.result.points >= s.max / 10 ? 'ok' : 'bad' });
    count(s.result.points, v => `${num(v)} points`);
    $('line').textContent = (s.result.pin ? `You were ${distance(s.result.metres)} away.` : 'You ran out of time.') + ` Round ${s.round} of ${s.of}.`;
    $('next').textContent = s.round < s.of ? 'Next round' : 'See your results';
  }
  $('next').focus();
};
const square = p => p >= 4500 ? '🟩' : p >= 3000 ? '🟨' : p >= 1500 ? '🟧' : '🟥';
const summary = s => {
  show(s.summary); fill(s.score / (s.max * s.of)); tell({ sfx: 'end' });
  const title = s.daily ? `Daily challenge, ${new Date(s.daily + 'T12:00').toLocaleDateString('en', { month: 'long', day: 'numeric' })}` : `${s.mapName} map`;
  $('place').textContent = [title, s.daily ? '' : record(s)].filter(Boolean).join(' · ');
  count(s.score, v => `${num(v)} / ${num(s.max * s.of)}`);
  $('line').textContent = s.daily ? 'Come back tomorrow for a new one. Click a round to see the place.' : 'Click a round to see the place.';
  $('list').replaceChildren(...s.summary.map((r, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), pts = document.createElement('b');
    b.className = 'plain'; pts.textContent = num(r.points);
    b.append(country(r.country), pts, r.pin ? distance(r.metres) : 'No guess');
    b.onclick = () => ask({ show: i + 1 }); li.append(b); return li;
  }));
  $('show').hidden = true; $('copy').hidden = false;
  $('copy').onclick = async () => {
    const text = `Street View Blackout · ${title}\n${num(s.score)} / ${num(s.max * s.of)}\n${s.summary.map(r => square(r.points)).join('')}`;
    try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied!'; } catch { $('copy').textContent = "Couldn't copy"; }
    setTimeout(() => { $('copy').textContent = 'Copy result'; }, 2000);
  };
  ended(s);
};
$('show').onclick = () => ask({ show: round });
$('leave').onclick = () => { $('line').textContent = 'Opening Google Maps…'; ask({ leave: true }); };
for (const id of ['next', 'again']) $(id).onclick = async () => {
  if ($(id).disabled) return;
  $(id).disabled = true; $('line').textContent = 'Finding a random spot…';
  const s = await ask({ [id]: true });
  if (s?.summary) { $(id).disabled = false; summary(s); }
  else if (!s?.ok) { $(id).disabled = false; $('line').textContent = `Couldn't find a spot (${s?.why ?? 'no answer'}). Try again.`; }
};

// ---- Size of the panel, and the space bar
// Only the size and the pin are saved from here, so a token changed in the menu meanwhile is kept.
const store = async () => api.storage.local.set({ settings: { ...(await api.storage.local.get('settings')).settings, size: settings.size, keep: settings.keep } });
const size = n => {
  settings.size = Math.max(0, Math.min(3, n)); tell({ size: settings.size });
  $('smaller').disabled = settings.size === 0; $('bigger').disabled = settings.size === 3;
};
$('smaller').onclick = () => { size(settings.size - 1); store(); };
$('bigger').onclick = () => { size(settings.size + 1); store(); };
const small = on => document.body.classList.toggle('small', on);
const keep = on => { settings.keep = on; $('pin').setAttribute('aria-pressed', on); tell({ keep: on }); };
$('pin').onclick = () => { keep(!settings.keep); store(); };
// The page decides when the map is big or small; this frame only says where the mouse is.
let hovering = false;
const hover = on => { if (on !== hovering) { hovering = on; tell({ hover: on }); } };
document.documentElement.addEventListener('pointerenter', () => { hovering = true; tell({ hover: true }); });
for (const t of ['pointermove', 'pointerdown']) document.documentElement.addEventListener(t, () => hover(true));
document.documentElement.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !e.buttons) hover(false); });
const space = () => { if (playing) { if (pin || picked) submit(); } else for (const id of ['next', 'again']) if (!$('end').hidden && !$(id).hidden) return $(id).click(); };
addEventListener('keydown', e => { if (e.code === 'Space' && e.target.tagName !== 'BUTTON' && !e.repeat) { e.preventDefault(); space(); } });

// ---- Start of the round
const begin = async () => {
  const s = await ask({ begin: true });
  if (playing || !s?.round || s.result) return;
  if (s.paused) { paused = true; tell({ paused: true, left: s.left == null ? null : Math.ceil(s.left / 1000) }); return; }
  playing = true; run(s.left);
};
const run = ms => {
  clearInterval(clock); if (ms == null) return;
  const end = Date.now() + ms;
  const tick = () => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); tell({ left }); if (!left) submit(); };
  tick(); clock = setInterval(tick, 200);
};
// Pause and resume. The page hides the photo while paused.
let paused = false, switching = false;
const pause = async on => {
  if (switching || (on ? !playing || paused : !paused)) return;
  switching = true;
  const s = await ask(on ? { pause: true } : { resume: true }); switching = false;
  if (!s?.round || s.result || s.paused !== on) return;
  paused = on; playing = !on;
  if (on) clearInterval(clock); else run(s.left);
  tell({ paused: on });
};
addEventListener('message', e => {
  if (e.source !== parent) return;
  if (e.data?.svb === 'begin') begin(); else if (e.data?.svb === 'go') space();
  else if (e.data?.svb === 'pause') pause(true); else if (e.data?.svb === 'resume') pause(false);
  else if (e.data?.svb === 'out') hovering = false;       // the page saw the mouse somewhere else
  else if (e.data?.svb === 'big') small(false);
  else if (e.data?.svb === 'small') { hovering = false; if (playing) small(true); }
});
(async () => {
  const s = await ask({ peek: true });
  if (!s?.round) {
    tell({ title: 'No game here', sub: 'Click the extension to start one.', nogame: true }); Updates.check(); return;
  }
  await makeMap();
  size(settings.size);
  streak = s.mode === 'streak';
  if (streak) { $('guess').textContent = 'Pick a country'; Geo.load(); }
  if (s.summary) return summary(s);
  if (s.result) return finish(s);
  if (s.map !== 'world') view(s.bounds);
  if (settings.keep) keep(true);
  tell({
    title: streak ? `Streak: ${s.score}` : s.daily ? `Daily · Round ${s.round}` : `Round ${s.round}`,
    sub: { moving: 'Look around. You can move.', still: 'No moving. You can turn and zoom.', nmpz: 'No moving, turning or zooming.' }[s.moves],
    board: streak ? [['Streak', num(s.score)], ['Best', num(s.best)]] : [['Map', s.daily ? 'Daily' : s.mapName], ['Round', `${s.round} / ${s.of}`], ['Score', num(s.score)]],
    left: null, loaded: true
  });
})();
