// Finds a random Street View and opens it. The page only ever gets the photo's ID.
// The answer stays here, in the extension, until a guess is made.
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
  return p?.[1]?.[1] && p[1][0] === type ? { type, id: p[1][1], size: p[2]?.[2], at: p[5]?.[0]?.[1]?.[0]?.slice(2, 4) } : null;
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
const link = ({ type, id, size }, at = [0, 0]) => {
  const s = Array.isArray(size) ? `!7i${size[1]}!8i${size[0]}` : '';
  return `${SITE}/maps/@${at.join()},3a,90y,${Math.floor(Math.random() * 360)}h,90t/data=!3m${s ? 6 : 4}!1e1!3m${s ? 4 : 2}` +
    `!1s${encodeURIComponent(id)}!2e${type === 10 ? 10 : 0}${s}`;
};

const key = tabId => 'round-' + tabId;
const open = async (kinds, sender) => {
  const hit = await find(kinds), url = link(hit);
  const inRound = sender.url?.includes('/guess.html');
  const tab = inRound ? sender.tab : (await api.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  // tab.url is only readable on www.google.com, so any other tab is left alone.
  if (inRound || tab?.url?.startsWith(SITE + '/maps')) {
    await api.storage.session.set({ [key(tab.id)]: hit });
    await api.tabs.update(tab.id, { url });
  } else {
    const made = await api.tabs.create({ url: 'about:blank' });
    await api.storage.session.set({ [key(made.id)]: hit });
    await api.tabs.update(made.id, { url });
  }
  return { ok: true };
};
const round = async sender => {
  const k = key(sender.tab.id), hit = (await api.storage.session.get(k))[k];
  return { k, hit };
};
const actions = {
  go: (msg, sender) => open(msg.go, sender),
  guess: async (_msg, sender) => {
    const { k, hit } = await round(sender);
    if (!hit?.at) return {};
    await api.storage.session.set({ [k]: { ...hit, guessed: true } });
    api.tabs.sendMessage(sender.tab.id, { guessed: true }).catch(() => {});
    return { at: hit.at };
  },
  show: async (_msg, sender) => {           // only after guessing
    const { hit } = await round(sender);
    if (hit?.guessed) await api.tabs.update(sender.tab.id, { url: link(hit, hit.at) });
    return { ok: true };
  }
};
api.runtime.onMessage.addListener((msg, sender, reply) => {
  const act = Object.keys(actions).find(a => msg?.[a]);
  if (!act) return;
  actions[act](msg, sender).then(reply, e => reply({ ok: false, why: String(e?.message ?? e) }));
  return true;
});
api.tabs.onRemoved.addListener(id => api.storage.session.remove(key(id)));
