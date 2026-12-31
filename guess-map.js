const api = globalThis.browser ?? chrome;
const $ = id => document.getElementById(id);
const tell = svb => parent.postMessage({ svb }, 'https://www.google.com');
const ask = m => api.runtime.sendMessage(m).catch(e => ({ why: String(e?.message ?? e) }));
const num = n => n.toLocaleString('en');
const distance = m => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('en', { maximumFractionDigits: m < 1e5 ? 1 : 0 })} km`;

maplibregl.setWorkerUrl(api.runtime.getURL('maplibre/maplibre-gl-csp-worker.js'));
const map = new maplibregl.Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/bright', center: [10, 20], zoom: 0,
  dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 19, attributionControl: { compact: true }
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
new ResizeObserver(() => map.resize()).observe($('map'));

const dot = (kind, at, { draggable = false, label = '' } = {}) => {
  const element = document.createElement('div');
  element.className = 'pin ' + kind; element.textContent = label;
  element.title = kind === 'mine' ? 'Your guess' : 'The answer';
  return new maplibregl.Marker({ element, draggable }).setLngLat(at).addTo(map);
};

// ---- Guessing
let pin = null, playing = false, clock = 0;
map.on('click', e => {
  if (!playing) return;
  if (pin) return pin.setLngLat(e.lngLat);
  pin = dot('mine', e.lngLat, { draggable: true });
  $('guess').disabled = false;
  $('text').textContent = 'Drag it or click again to move it';
});
const submit = async () => {
  if (!playing) return;
  playing = false; clearInterval(clock); $('guess').disabled = true;
  const at = pin?.getLngLat().wrap();
  const s = await ask({ guess: at ? [at.lat, at.lng] : 'none' });
  if (s?.result) finish(s); else $('text').textContent = "This round's answer got lost.";
};
$('guess').onclick = submit;

// ---- Results
const show = rounds => {
  document.body.classList.remove('playing');
  $('bar').hidden = true; $('end').hidden = false;
  tell({ full: true });
  pin?.remove(); pin = null;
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
  const draw = () => {
    if (map.getSource('lines')) return;
    map.addSource('lines', { type: 'geojson', data: { type: 'MultiLineString', coordinates: lines } });
    map.addLayer({ id: 'lines', type: 'line', source: 'lines', paint: { 'line-color': '#111', 'line-width': 3, 'line-dasharray': [2, 2] } });
  };
  if (lines.length) map.isStyleLoaded() ? draw() : map.once('idle', draw);
  const fit = () => { map.resize(); map.fitBounds(box, { padding: 60, maxZoom: rounds[0].pin ? 15 : 5, animate: false }); };
  fit(); setTimeout(fit, 150); setTimeout(fit, 600);
};
const clear = () => { document.querySelectorAll('.pin').forEach(p => p.remove()); if (map.getLayer('lines')) { map.removeLayer('lines'); map.removeSource('lines'); } };
const fill = part => { $('fill').style.width = '0'; setTimeout(() => $('fill').style.width = part * 100 + '%', 60); };

let round = 1;
const finish = s => {
  round = s.round;
  show([s.result]); fill(s.result.points / s.max);
  $('big').textContent = `${num(s.result.points)} points`;
  $('line').textContent = (s.result.pin ? `You were ${distance(s.result.metres)} away.` : 'You ran out of time.') + ` Total: ${num(s.score)}`;
  $('next').textContent = s.round < s.of ? 'Next round' : 'See your results';
  $('next').focus();
};
const summary = s => {
  clear(); show(s.summary); fill(s.score / (s.max * s.of));
  $('big').textContent = `${num(s.score)} / ${num(s.max * s.of)}`;
  $('line').textContent = 'Click a round to see the place.';
  $('list').replaceChildren(...s.summary.map((r, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), pts = document.createElement('b');
    b.className = 'plain'; pts.textContent = num(r.points);
    b.append(`Round ${i + 1}`, pts, r.pin ? distance(r.metres) : 'No guess');
    b.onclick = () => ask({ show: i + 1 }); li.append(b); return li;
  }));
  $('show').hidden = $('next').hidden = true; $('leave').hidden = $('again').hidden = false;
  $('again').focus();
};
$('show').onclick = () => ask({ show: round });
$('leave').onclick = () => ask({ leave: true });
for (const id of ['next', 'again']) $(id).onclick = async () => {
  $(id).disabled = true; const before = $('line').textContent;
  $('line').textContent = 'Finding a random spot…';
  const s = await ask({ [id]: true });
  if (s?.summary) summary(s);
  else if (!s?.ok) { $(id).disabled = false; $('line').textContent = `Couldn't find a spot (${s?.why ?? 'no answer'}). Try again.`; }
};

// ---- Mouse over the panel makes it grow
for (const [event, over] of [['pointerenter', true], ['pointerdown', true], ['pointerleave', false]])
  document.documentElement.addEventListener(event, e => { if (over || e.pointerType === 'mouse') tell({ over }); });

(async () => {
  const s = await ask({ state: true });
  if (!s?.round) { $('text').textContent = 'No game here. Click the extension to start one.'; return; }
  if (s.summary) return summary(s);
  if (s.result) return finish(s);
  playing = true;
  tell({ round: `${s.round} / ${s.of}`, score: num(s.score), move: s.move, left: null });
  if (s.left == null) return;
  const end = Date.now() + s.left;
  const tick = () => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); tell({ left }); if (!left) submit(); };
  tick(); clock = setInterval(tick, 250);
})();
