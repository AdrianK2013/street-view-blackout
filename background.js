// Runs the game. Finds random Street Views, keeps the answers and works out the points.
// The page only ever gets a photo's ID; the answer leaves here once a guess is in.
const api = globalThis.browser ?? chrome;
const SITE = 'https://www.google.com', ROUNDS = 5, MAX = 5000;

// ---- Random spots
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
  const at = p?.[5]?.[0]?.[1]?.[0]?.slice(2, 4);
  return p?.[1]?.[1] && p[1][0] === type && at?.length === 2 ? { type, id: p[1][1], size: p[2]?.[2], at } : null;
};
const find = async kinds => {
  const type = kinds[Math.floor(Math.random() * kinds.length)] === 'unofficial' ? 10 : 2;
  let error = null;
  for (let n = 0; n < 12; n++) {
    const all = await Promise.allSettled(Array.from({ length: 8 }, () => look(type, 50000 + n * 15000)));
    const hits = all.filter(r => r.status === 'fulfilled' && r.value).map(r => r.value);
    if (hits.length) return { ...hits[Math.floor(Math.random() * hits.length)], heading: Math.floor(Math.random() * 360) };
    if (all.every(r => r.status === 'rejected')) { error = all[0].reason; break; }
  }
  throw error ?? new Error('no spot found');
};
// Position 0,0 marks a round. A 75 degree view marks a no-moving round.
const link = ({ type, id, size, heading }, { at = [0, 0], move = true } = {}) => {
  const s = Array.isArray(size) ? `!7i${size[1]}!8i${size[0]}` : '';
  return `${SITE}/maps/@${at.join()},3a,${move ? 90 : 75}y,${heading}h,90t/data=!3m${s ? 6 : 4}!1e1!3m${s ? 4 : 2}` +
    `!1s${encodeURIComponent(id)}!2e${type === 10 ? 10 : 0}${s}`;
};

// ---- Points
const metres = ([a, b], [c, d]) => {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
};
const points = m => m < 50 ? MAX : Math.round(MAX * Math.exp(-m / 2e6));

// ---- One game per tab
const key = id => 'game-' + id;
const load = async id => (await api.storage.session.get(key(id)))[key(id)];
const save = (id, game) => api.storage.session.set({ [key(id)]: game });
const now = game => game.rounds.at(-1);

const view = game => {
  const r = now(game);
  return {
    round: game.rounds.length, of: ROUNDS, max: MAX, move: game.move, left: r.deadline ? r.deadline - Date.now() : null,
    score: game.rounds.reduce((s, x) => s + (x.result?.points ?? 0), 0),
    result: r.result && { ...r.result, at: r.hit.at },
    summary: game.over ? game.rounds.map(x => ({ ...x.result, at: x.hit.at })) : null
  };
};
const play = async (msg, sender) => {
  const { kinds, time, move } = msg.play, hit = await find(kinds);
  const game = { kinds, time, move, over: false, rounds: [{ hit }] };
  const inGame = sender.url?.includes('/guess.html');
  let tab = inGame ? sender.tab : (await api.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  // tab.url is only readable on www.google.com, so any other tab is left alone.
  if (!inGame && !tab?.url?.startsWith(SITE + '/maps')) tab = await api.tabs.create({ url: 'about:blank' });
  await save(tab.id, game);
  await api.tabs.update(tab.id, { url: link(hit, { move }) });
  return { ok: true };
};
const actions = {
  play,
  state: async (_m, id) => {
    const game = await load(id); if (!game) return {};
    const r = now(game);
    if (game.time && !r.deadline && !r.result) { r.deadline = Date.now() + game.time * 1000; await save(id, game); }  // survives a refresh
    return view(game);
  },
  guess: async (msg, id) => {
    const game = await load(id); if (!game) return {};
    const r = now(game);
    if (!r.result) {
      const late = r.deadline && Date.now() > r.deadline + 3000;
      const pin = !late && Array.isArray(msg.guess) ? msg.guess : null, m = pin && metres(pin, r.hit.at);
      r.result = { pin, metres: m, points: pin ? points(m) : 0 };
      await save(id, game);
    }
    return view(game);
  },
  next: async (_m, id) => {
    const game = await load(id); if (!game || !now(game).result) return {};
    if (game.rounds.length >= ROUNDS) { game.over = true; await save(id, game); return view(game); }
    const hit = await find(game.kinds);
    game.rounds.push({ hit }); await save(id, game);
    await api.tabs.update(id, { url: link(hit, { move: game.move }) });
    return { ok: true };
  },
  start: async (_m, id) => {
    const game = await load(id);
    if (game) await api.tabs.update(id, { url: link(now(game).hit, { move: game.move }) });
    return { ok: true };
  },
  show: async (msg, id) => {                 // only spots that have been guessed
    const r = (await load(id))?.rounds[msg.show - 1];
    if (r?.result) await api.tabs.create({ url: link(r.hit, { at: r.hit.at }) });
    return { ok: true };
  },
  again: async (_m, id, sender) => {
    const game = await load(id); if (!game?.over) return {};
    return play({ play: game }, sender);
  },
  leave: async (_m, id) => {
    await api.storage.session.remove(key(id));
    await api.tabs.update(id, { url: SITE + '/maps' });
    return { ok: true };
  }
};
api.runtime.onMessage.addListener((msg, sender, reply) => {
  const name = Object.keys(actions).find(a => msg?.[a]);
  if (!name) return;
  const run = name === 'play' ? play(msg, sender) : actions[name](msg, sender.tab?.id, sender);
  run.then(reply, e => reply({ ok: false, why: String(e?.message ?? e) }));
  return true;
});
api.tabs.onRemoved.addListener(id => api.storage.session.remove(key(id)));
