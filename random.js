// Picks a random spot and opens it. Only the photo's ID is used, never its coordinates.
(() => {
  const api = globalThis.browser ?? chrome;
  const point = () => {
    const lo = Math.sin(-56 * Math.PI / 180), hi = Math.sin(72 * Math.PI / 180);
    return [Math.asin(lo + Math.random() * (hi - lo)) * 180 / Math.PI, Math.random() * 360 - 180];
  };
  const look = async (type, radius) => {
    const [lat, lng] = point();
    const pb = `!1m4!1smaps_sv.tactile!11m2!2m1!1b1!2m4!1m2!3d${lat.toFixed(5)}!4d${lng.toFixed(5)}!2d${radius}` +
      `!3m13!1m2!1m1!1e2!2m2!1sen!2sus!9m1!1e2!11m4!1m3!1e${type}!2b1!3e2!4m4!1e1!1e2!1e3!1e4`;
    try {
      const text = await (await fetch('/maps/photometa/si/v1?authuser=0&hl=en&gl=us&pb=' + pb)).text();
      const p = JSON.parse(text.replace(/^\)\]\}'\s*/, ''))[1];
      return p?.[1]?.[1] && p[1][0] === type ? { type, id: p[1][1], size: p[2]?.[2] } : null;
    } catch { return null; }
  };
  const find = async kinds => {
    const type = kinds[Math.floor(Math.random() * kinds.length)] === 'unofficial' ? 10 : 2;
    for (let round = 0; round < 12; round++) {
      const hits = (await Promise.all(Array.from({ length: 8 }, () => look(type, 50000 + round * 15000)))).filter(Boolean);
      if (hits.length) return hits[Math.floor(Math.random() * hits.length)];
    }
    return null;
  };
  api.runtime.onMessage.addListener((msg, _s, reply) => {
    if (msg?.go) {
      find(msg.go).then(hit => {
        reply({ ok: !!hit });
        if (!hit) return;
        const size = Array.isArray(hit.size) ? `!7i${hit.size[1]}!8i${hit.size[0]}` : '';
        const heading = Math.floor(Math.random() * 360);
        location.assign(`/maps/@0,0,3a,90y,${heading}h,90t/data=!3m${size ? 6 : 4}!1e1!3m${size ? 4 : 2}!1s${encodeURIComponent(hit.id)}!2e${hit.type === 10 ? 10 : 0}${size}`);
      });
      return true;
    }
  });
})();
