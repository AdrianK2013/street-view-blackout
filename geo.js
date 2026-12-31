// Country shapes, shared by the background script and the guess map.
const Geo = (() => {
  let list = null;
  const box = poly => poly.b ??= poly[0].reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]);
  const inRing = (x, y, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = ring[i], [c, d] = ring[j];
      if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) inside = !inside;
    }
    return inside;
  };
  const inPoly = (x, y, poly) => {
    const b = box(poly);
    return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && inRing(x, y, poly[0]) && !poly.slice(1).some(h => inRing(x, y, h));
  };
  const exact = (lat, lng) => list.find(c => c.p.some(p => inPoly(lng, lat, p)))?.c ?? null;
  return {
    async load() { return list ??= await (await fetch((globalThis.browser ?? chrome).runtime.getURL('countries.json'))).json(); },
    get list() { return list; },
    // Shapes are rough at the coast, so look a little way around too.
    at(lat, lng, slack = 0.5) {
      let hit = exact(lat, lng);
      for (const r of [0.03, 0.08, 0.2, 0.5]) {
        if (hit || r > slack) break;
        for (let a = 0; a < 8 && !hit; a++) hit = exact(lat + r * Math.sin(a * Math.PI / 4), lng + r * Math.cos(a * Math.PI / 4));
      }
      return hit;
    },
    // A random point inside a country, as [lat, lng].
    inside(country) {
      const size = p => { const b = box(p); return (b[2] - b[0]) * (b[3] - b[1]); };
      let pick = Math.random() * country.p.reduce((s, p) => s + size(p), 0), poly = country.p[0];
      for (const p of country.p) if ((pick -= size(p)) <= 0) { poly = p; break; }
      const b = box(poly);
      for (let i = 0; i < 300; i++) {
        const x = b[0] + Math.random() * (b[2] - b[0]), y = b[1] + Math.random() * (b[3] - b[1]);
        if (inPoly(x, y, poly)) return [y, x];
      }
      return [poly[0][0][1], poly[0][0][0]];
    },
    name(code) { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code); } catch { return code; } },
    flag(code) { return /^[A-Z]{2}$/.test(code ?? '') ? String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0))) : ''; }
  };
})();
