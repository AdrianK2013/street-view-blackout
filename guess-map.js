const api = globalThis.browser ?? chrome;
const $ = id => document.getElementById(id);
maplibregl.setWorkerUrl(api.runtime.getURL('maplibre/maplibre-gl-csp-worker.js'));
const map = new maplibregl.Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/bright', center: [10, 20], zoom: 0,
  dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 19, attributionControl: { compact: true }
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
new ResizeObserver(() => map.resize()).observe($('map'));

const dot = (kind, at, draggable) => {
  const element = document.createElement('div');
  element.className = 'pin ' + kind;
  element.title = kind === 'mine' ? 'Your guess' : 'The answer';
  return new maplibregl.Marker({ element, draggable }).setLngLat(at).addTo(map);
};
let pin = null, done = false;
map.on('click', e => {
  if (done) return;
  if (pin) return pin.setLngLat(e.lngLat);
  pin = dot('mine', e.lngLat, true);
  $('guess').disabled = false;
  $('text').textContent = 'Drag it or click again to move it';
});

const distance = d => d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toLocaleString('en', { maximumFractionDigits: d < 1e5 ? 1 : 0 })} km`;
const ask = m => api.runtime.sendMessage(m).catch(e => ({ why: String(e?.message ?? e) }));

$('guess').onclick = async () => {
  if (!pin || done) return;
  done = true; $('guess').disabled = true;
  const r = await ask({ guess: true });
  $('guess').hidden = true; $('next').hidden = false;
  if (!r?.at) { $('text').textContent = "This spot's answer got lost."; return; }
  pin.setDraggable(false);
  const mine = pin.getLngLat().wrap(); let [lat, lng] = r.at;
  $('text').textContent = `You were ${distance(mine.distanceTo(new maplibregl.LngLat(lng, lat)))} away`;
  $('show').hidden = false;
  // Draw the short way round the world.
  while (lng - mine.lng > 180) lng -= 360;
  while (lng - mine.lng < -180) lng += 360;
  pin.setLngLat(mine);
  dot('answer', [lng, lat], false);
  const line = () => {
    if (map.getSource('line')) return;
    map.addSource('line', { type: 'geojson', data: { type: 'LineString', coordinates: [[mine.lng, mine.lat], [lng, lat]] } });
    map.addLayer({ id: 'line', type: 'line', source: 'line', paint: { 'line-color': '#111', 'line-width': 3, 'line-dasharray': [2, 2] } });
  };
  map.isStyleLoaded() ? line() : map.once('idle', line);
  const fit = () => map.fitBounds([[Math.min(mine.lng, lng), Math.min(mine.lat, lat)], [Math.max(mine.lng, lng), Math.max(mine.lat, lat)]],
    { padding: 45, maxZoom: 15, animate: false });
  map.resize(); fit(); setTimeout(fit, 700);     // again once the panel has finished growing
};
$('show').onclick = () => ask({ show: true });
$('next').onclick = async () => {
  $('next').disabled = true; $('text').textContent = 'Finding a random spot…';
  const { kinds } = await api.storage.local.get('kinds');
  const r = await ask({ go: Array.isArray(kinds) && kinds.length ? kinds : ['official'] });
  if (!r?.ok) { $('next').disabled = false; $('text').textContent = `Couldn't find a spot (${r?.why ?? 'no answer'})`; }
};

for (const [event, over] of [['pointerenter', true], ['pointerdown', true], ['pointerleave', false]])
  document.documentElement.addEventListener(event, e => {
    if (over || e.pointerType === 'mouse') parent.postMessage({ svbOver: over }, 'https://www.google.com');
  });
