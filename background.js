// Runs the game. Finds random Street Views, keeps the answers and works out the points.
// The page only ever gets a photo's ID; the answer leaves here once a guess is in.
if (typeof Geo === 'undefined') importScripts('geo.js');
const api = globalThis.browser ?? chrome;
const SITE = 'https://www.google.com', ROUNDS = 5, MAX = 5000;
const FOV = { moving: 90, still: 89, nmpz: 88 };       // how the page knows the rules
// k: distance in km at which a guess is worth about a third of the points. b: [west, south, east, north].
const MAPS = {
  world: { name: 'World', k: 1491.7, b: [-170, -58, 180, 76] },
  EU: { name: 'Europe', k: 450, b: [-25, 34, 45, 72] },
  AS: { name: 'Asia', k: 850, b: [25, -11, 180, 78] },
  AF: { name: 'Africa', k: 800, b: [-20, -36, 52, 38] },
  NA: { name: 'North America', k: 750, b: [-170, 7, -50, 72] },
  SA: { name: 'South America', k: 700, b: [-83, -56, -33, 13] },
  OC: { name: 'Oceania', k: 600, b: [110, -48, 180, 0] }
};
// A single country as a map ("c:FR"). Its box covers the main land; far-off islands don't stretch it.
const countryMaps = {};
const mapOf = id => {
  if (MAPS[id]) return MAPS[id];
  if (countryMaps[id]) return countryMaps[id];
  const c = Geo.list?.find(c => 'c:' + c.c === id); if (!c) return MAPS.world;
  const boxes = c.p.map(p => p[0].reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]));
  const size = b => (b[2] - b[0]) * (b[3] - b[1]), most = Math.max(...boxes.map(size));
  const box = boxes.filter(b => size(b) >= most / 10).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  const across = metres([box[1], box[0]], [box[3], box[2]]) / 1000;
  return countryMaps[id] = { name: Geo.name(c.c), k: Math.max(0.5, across / 10), b: box, only: c.c };
};
const roundsOf = game => game.of ?? ROUNDS;
const DAILY = { mode: 'classic', kinds: ['official'], time: 120, moves: 'moving', map: 'world' };
const today = () => new Date().toLocaleDateString('en-CA');     // YYYY-MM-DD, local time

// ---- Random numbers. A game with a seed (the daily challenge) gets the same spots for everyone.
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const seeded = seed => {
  let a = hash(seed);
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
};

// ---- Random spots
const look = async (type, [lat, lng], radius) => {
  const pb = `!1m4!1smaps_sv.tactile!11m2!2m1!1b1!2m4!1m2!3d${lat.toFixed(5)}!4d${lng.toFixed(5)}!2d${radius}` +
    `!3m13!1m2!1m1!1e2!2m2!1sen!2sus!9m1!1e2!11m4!1m3!1e${type}!2b1!3e2!4m4!1e1!1e2!1e3!1e4`;
  const res = await fetch(`${SITE}/maps/photometa/si/v1?authuser=0&hl=en&gl=us&pb=${pb}`);
  if (!res.ok) throw new Error('Google said ' + res.status);
  const p = JSON.parse((await res.text()).replace(/^\)\]\}'\s*/, ''))[1];
  const place = p?.[5]?.[0]?.[1], at = place?.[0]?.slice(2, 4);
  if (!p?.[1]?.[1] || p[1][0] !== type || at?.length !== 2) return null;
  if (type === 2 && p[6]?.[5]?.[2] !== 'launch') return null;       // only Google's cars, not museums and footpaths
  const shape = Geo.list.some(c => c.c === place[4]) ? place[4] : Geo.at(...at);
  return { type, id: p[1][1], size: p[2]?.[2], at, country: place[4] || shape, shape };
};
const pickCountry = (list, weight, rand) => {
  let n = rand() * list.reduce((s, c) => s + weight(c), 0);
  return list.find(c => (n -= weight(c)) <= 0) ?? list[0];
};
const find = async game => {
  await Geo.load();
  const { kinds, rounds = [], map = 'world' } = game, { b: box, only } = mapOf(map);
  const rand = game.seed ? seeded(`${game.seed}:${rounds.length}${game.skips ? ':' + game.skips : ''}`) : Math.random;
  const type = kinds[Math.floor(rand() * kinds.length)] === 'unofficial' ? 10 : 2;
  const recent = rounds.slice(-5).map(r => r.hit.shape);
  const all = only ? Geo.list.filter(c => c.c === only) : Geo.list.filter(c => (type === 10 ? c.c !== 'AQ' : c.w) && (map === 'world' || c.r === map));
  const fresh = all.filter(c => !recent.includes(c.c)), list = fresh.length > 3 ? fresh : all;
  let error = null, failed = 0;
  for (let n = 0; n < 16; n++) {
    const country = pickCountry(list, c => type === 10 ? 300 + Math.sqrt(c.a) : c.w, rand);
    const radius = Math.round(Math.min(50000, Math.max(3000, Math.sqrt(country.a) * 40)));
    const tries = await Promise.allSettled(Array.from({ length: 8 }, () => Geo.inside(country, rand)).map(p => look(type, p, radius)));
    const hit = tries.map(r => r.value).find(h => only ? h?.shape === only : h?.shape && h.at[1] >= box[0] && h.at[0] >= box[1] && h.at[1] <= box[2] && h.at[0] <= box[3]);
    if (hit) return { ...hit, heading: Math.floor(rand() * 360) };
    if (tries.every(r => r.status === 'rejected')) { error = tries[0].reason; if (++failed > 1) break; }
  }
  throw error ?? new Error('no spot found');
};
// Position 0,0 marks a round, so the page never sees the real one.
const link = ({ type, id, size, heading }, { at = [0, 0], moves = 'moving' } = {}) => {
  const s = Array.isArray(size) ? `!7i${size[1]}!8i${size[0]}` : '';
  return `${SITE}/maps/@${at.join()},3a,${FOV[moves]}y,${heading}h,90t/data=!3m${s ? 6 : 4}!1e1!3m${s ? 4 : 2}` +
    `!1s${encodeURIComponent(id)}!2e${type === 10 ? 10 : 0}${s}`;
};

// ---- Points: 5,000 for the right spot, falling off with distance. Smaller maps are stricter.
const metres = ([a, b], [c, d]) => {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
};
const points = (m, map) => { const k = mapOf(map).k * 1000; return m < k / 10000 ? MAX : Math.round(MAX * Math.exp(-m / k)); };

// ---- One game per tab
const key = id => 'game-' + id;
const load = async id => (await api.storage.session.get(key(id)))[key(id)];
const save = (id, game) => api.storage.session.set({ [key(id)]: game });
const last = game => game.rounds.at(-1);
const total = game => game.mode === 'streak' ? game.rounds.filter(x => x.result?.right).length : game.rounds.reduce((s, x) => s + (x.result?.points ?? 0), 0);
const bestKey = g => `best-${g.mode}-${g.map}-${g.moves}-${g.time}` + (g.mode === 'classic' && roundsOf(g) !== ROUNDS ? `-${roundsOf(g)}` : '');
const answer = r => ({ ...r.result, at: r.hit.at, shape: r.hit.shape, country: r.hit.country });

const view = async game => {
  await Geo.load();
  const r = last(game), m = mapOf(game.map);
  return {
    mode: game.mode, moves: game.moves, map: game.map, bounds: m.b, mapName: m.name, daily: game.daily ?? null,
    round: game.rounds.length, of: roundsOf(game), max: MAX, score: total(game),
    left: r.deadline ? r.deadline - (r.pausedAt ?? Date.now()) : null, paused: !!r.pausedAt, over: game.over, record: !!game.record,
    best: (await api.storage.local.get(bestKey(game)))[bestKey(game)] ?? 0,
    result: r.result && answer(r),
    summary: game.over && game.mode === 'classic' ? game.rounds.map(answer) : null
  };
};
const finish = async game => {
  if (game.over) return;
  game.over = true;
  const score = total(game), k = bestKey(game), old = await api.storage.local.get([k, 'games']);
  if (score > (old[k] ?? 0) && !game.daily) { game.record = true; await api.storage.local.set({ [k]: score }); }
  const games = [...(old.games ?? []), { when: Date.now(), mode: game.mode, map: game.map, score, of: roundsOf(game), daily: !!game.daily }].slice(-200);
  await api.storage.local.set({ games });
  if (game.daily) await api.storage.local.set({ daily: { date: game.daily, score, points: game.rounds.map(r => r.result.points) } });
};
// The next spot is looked up while the player reads the result.
const ahead = {};
const nextHit = async (id, game) => { const hit = await ahead[id]; delete ahead[id]; return hit ?? find(game); };

// The game that is still being played, if any. Games whose tab has gone elsewhere are forgotten.
const running = async () => {
  for (const [k, game] of Object.entries(await api.storage.session.get(null))) {
    if (!k.startsWith('game-') || game.over) continue;
    const id = Number(k.slice(5)), tab = await api.tabs.get(id).catch(() => null);
    if (tab?.url?.startsWith(SITE + '/maps#hidden') || tab?.url?.startsWith(SITE + '/maps/@0,0,') || tab?.pendingUrl?.startsWith(SITE + '/maps/@0,0,')) return { id, tab, game };
    delete ahead[id]; await api.storage.session.remove(k);
  }
};
const play = async (msg, sender) => {
  const inGame = sender.url?.includes('/guess.html');
  if (!inGame && await running()) return { ok: false, why: 'finish your game first' };
  let o = msg.play;
  if (o.daily) {
    const date = today(), done = (await api.storage.local.get('daily')).daily;
    if (done?.date === date) return { ok: false, why: 'you already played today' };
    o = { ...DAILY, daily: date, seed: 'daily-' + date };
  }
  await Geo.load();
  const { mode = 'classic', kinds = ['official'], time = 0, moves = 'moving' } = o;
  const country = mode === 'classic' && Geo.list.some(c => 'c:' + c.c === o.map);
  const map = MAPS[o.map] || country ? o.map : 'world';
  const of = o.daily ? ROUNDS : Math.min(20, Math.max(1, Math.round(Number(o.of ?? o.rounds) || ROUNDS)));
  const game = { mode, kinds, time, moves, map, of, daily: o.daily, seed: o.seed, over: false, rounds: [] };
  const hit = inGame && !game.seed ? await nextHit(sender.tab.id, game) : await find(game);
  game.rounds.push({ hit });
  let tab = inGame ? sender.tab : (await api.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  // tab.url is only readable on www.google.com, so any other tab is left alone.
  if (!inGame && !tab?.url?.startsWith(SITE + '/maps')) tab = await api.tabs.create({ url: 'about:blank' });
  delete ahead[tab.id];
  await save(tab.id, game);
  await api.tabs.update(tab.id, { url: link(hit, game) });
  return { ok: true };
};
const unpause = r => { if (!r.pausedAt) return false; if (r.deadline) r.deadline += Date.now() - r.pausedAt; delete r.pausedAt; return true; };
const actions = {
  play,
  focus: async () => { const r = await running(); if (r) { await api.tabs.update(r.id, { active: true }); await api.windows.update(r.tab.windowId, { focused: true }).catch(() => {}); } return { ok: true }; },
  busy: async () => {
    const r = await running(); if (!r) return {};
    const g = r.game, n = g.rounds.length;
    return { game: g.mode === 'streak' ? `round ${n} of a country streak` : `round ${n} of ${roundsOf(g)}${g.daily ? ' of the daily challenge' : ''}` };
  },
  countries: async () => {                   // countries Google's cars have covered, for the Map list
    await Geo.load();
    return { list: Geo.list.filter(c => c.w).map(c => [c.c, Geo.name(c.c)]).sort((a, b) => a[1].localeCompare(b[1])) };
  },
  peek: async (_m, id) => { const game = await load(id); return game ? view(game) : {}; },
  begin: async (_m, id) => {                 // the photo is on screen: start the clock, once
    const game = await load(id); if (!game) return {};
    const r = last(game);
    if (game.time && !r.deadline && !r.result) r.deadline = Date.now() + game.time * 1000;
    if (!r.begun) { r.begun = true; await save(id, game); }
    return view(game);
  },
  guess: async (msg, id) => {
    const game = await load(id); if (!game) return {};
    const r = last(game);
    await Geo.load();
    unpause(r);
    if (!r.result) {
      const late = r.deadline && Date.now() > r.deadline + 3000;
      const pin = !late && Array.isArray(msg.guess) ? msg.guess : null, m = pin && metres(pin, r.hit.at);
      const picked = !late && msg.country || null;
      r.result = { pin, metres: m, points: pin ? points(m, game.map) : 0, picked, right: !!picked && picked === r.hit.shape };
      if (game.mode === 'streak' && !r.result.right) await finish(game);
      await save(id, game);
      if (game.mode === 'streak' ? !game.over : game.rounds.length < roundsOf(game)) ahead[id] = find(game).catch(() => null);
    }
    return view(game);
  },
  next: async (_m, id) => {
    const game = await load(id); if (!game || !last(game).result || game.over) return game ? view(game) : {};
    if (game.mode === 'classic' && game.rounds.length >= roundsOf(game)) { await finish(game); await save(id, game); return view(game); }
    const hit = await nextHit(id, game);
    game.rounds.push({ hit }); game.skips = 0; await save(id, game);
    await api.tabs.update(id, { url: link(hit, game) });
    return { ok: true };
  },
  // Pausing stops the clock. The page hides the photo meanwhile, so a pause is no extra thinking time.
  pause: async (_m, id) => {
    const game = await load(id); if (!game) return {};
    const r = last(game);
    if (r.begun && !r.result && !r.pausedAt) { r.pausedAt = Date.now(); await save(id, game); }
    return view(game);
  },
  resume: async (_m, id) => {
    const game = await load(id); if (!game) return {};
    if (unpause(last(game))) await save(id, game);
    return view(game);
  },
  skip: async (_m, id) => {                  // the photo never loaded: swap this round's spot for another. Not once the round has begun.
    const game = await load(id); if (!game || game.over) return {};
    const r = last(game); if (r.begun || r.result) return { ok: false, why: 'this round has already started' };
    game.rounds.pop(); game.skips = (game.skips ?? 0) + 1;
    const hit = await find(game);
    game.rounds.push({ hit }); await save(id, game);
    await api.tabs.update(id, { url: link(hit, game) });
    return { ok: true };
  },
  show: async (msg, id) => {                 // only spots that have been guessed
    const r = (await load(id))?.rounds[msg.show - 1];
    if (r?.result) await api.tabs.create({ url: link(r.hit, { at: r.hit.at }) });
    return { ok: true };
  },
  again: async (_m, id, sender) => {
    const game = await load(id); if (!game?.over || game.daily) return {};
    return play({ play: { ...game, rounds: game.of } }, sender);
  },
  leave: async (_m, id) => {
    delete ahead[id];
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
api.tabs.onRemoved.addListener(id => { delete ahead[id]; api.storage.session.remove(key(id)); });
