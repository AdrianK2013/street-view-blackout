// Finds a random Street View and opens it. Only the photo's ID is used, never its coordinates.
const api = globalThis.browser ?? chrome;
const SITE = 'https://www.google.com';

const point = () => {
  const lo = Math.sin(-56 * Math.PI / 180), hi = Math.sin(72 * Math.PI / 180);
  return [Math.asin(lo + Math.random() * (hi - lo)) * 180 / Math.PI, Math.random() * 360 - 180];
};
const look = async (type, radius) => {
  const [lat, lng] = point();
  const pb = `!1m4!1smaps_sv.tactile!11m2!2m1!1b1!2m4!1m2!3d${lat.toFixed(5)}!4d${lng.toFixed(5)}!2d${radius}` +
    `!3m13!1m2!1m1!1e2!2m2!1sen!2sus!9m1!1e2!11m4!1m3!1e${type}!2b1!3e2!4m4!1e1!1e2!1e3!1e4`;
  const res = await fetch(`${SITE}/maps/photometa/si/v1?authuser=0&hl=en&gl=us&pb=${pb}`);
  if (!res.ok) throw new Error('Google said ' + res.status);
  const p = JSON.parse((await res.text()).replace(/^\)\]\}'\s*/, ''))[1];
  return p?.[1]?.[1] && p[1][0] === type ? { type, id: p[1][1], size: p[2]?.[2] } : null;
};
const find = async kinds => {
  const type = kinds[Math.floor(Math.random() * kinds.length)] === 'unofficial' ? 10 : 2;
  let error = null;
  for (let round = 0; round < 12; round++) {
    const all = await Promise.allSettled(Array.from({ length: 8 }, () => look(type, 50000 + round * 15000)));
    const hits = all.filter(r => r.status === 'fulfilled' && r.value).map(r => r.value);
    if (hits.length) return hits[Math.floor(Math.random() * hits.length)];
    if (all.every(r => r.status === 'rejected')) { error = all[0].reason; break; }
  }
  throw error ?? new Error('No spot found');
};
const link = ({ type, id, size }) => {
  const s = Array.isArray(size) ? `!7i${size[1]}!8i${size[0]}` : '';
  return `${SITE}/maps/@0,0,3a,90y,${Math.floor(Math.random() * 360)}h,90t/data=!3m${s ? 6 : 4}!1e1!3m${s ? 4 : 2}` +
    `!1s${encodeURIComponent(id)}!2e${type === 10 ? 10 : 0}${s}`;
};

api.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (!msg?.go) return;
  (async () => {
    const url = link(await find(msg.go));
    const [tab] = await api.tabs.query({ active: true, lastFocusedWindow: true });
    // tab.url is only readable on www.google.com, so any other tab is left alone.
    if (tab?.url?.startsWith(SITE + '/maps')) await api.tabs.update(tab.id, { url });
    else await api.tabs.create({ url });
  })().then(() => reply({ ok: true }), e => reply({ ok: false, why: String(e?.message ?? e) }));
  return true;
});
