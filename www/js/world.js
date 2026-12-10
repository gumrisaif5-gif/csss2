'use strict';
// Collision and ray queries over axis-aligned boxes (uniform grid).
const World = {
  cols: [], grid: new Map(), CS: 10, half: 45,
  setMap(map) {
    this.cols = map.cols; this.half = map.half; this.grid.clear();
    for (const c of this.cols) {
      for (let ix = Math.floor(c.x0 / this.CS); ix <= Math.floor(c.x1 / this.CS); ix++)
        for (let iz = Math.floor(c.z0 / this.CS); iz <= Math.floor(c.z1 / this.CS); iz++) {
          const k = (ix + 100) * 1000 + (iz + 100); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(c);
        }
    }
  },
  near(x, z, r, out) {
    out.length = 0; const s = new Set();
    for (let ix = Math.floor((x - r) / this.CS); ix <= Math.floor((x + r) / this.CS); ix++)
      for (let iz = Math.floor((z - r) / this.CS); iz <= Math.floor((z + r) / this.CS); iz++) {
        const a = this.grid.get((ix + 100) * 1000 + (iz + 100)); if (a) for (const c of a) if (!s.has(c)) { s.add(c); out.push(c); }
      }
    return out;
  },
  _t: [],
  pushOut(e, r) {
    for (const c of this.near(e.x, e.z, r + 1, this._t)) {
      if (e.y >= c.top - 0.08) continue;
      const nx = clamp(e.x, c.x0, c.x1), nz = clamp(e.z, c.z0, c.z1), dx = e.x - nx, dz = e.z - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; e.x += dx * k; e.z += dz * k; e.hit = true; }
      else {
        const l = e.x - c.x0, rr = c.x1 - e.x, t = e.z - c.z0, b = c.z1 - e.z, m = Math.min(l, rr, t, b);
        if (m === l) e.x = c.x0 - r; else if (m === rr) e.x = c.x1 + r; else if (m === t) e.z = c.z0 - r; else e.z = c.z1 + r; e.hit = true;
      }
    }
  },
  move(e, dx, dz, r) {
    e.hit = false; const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < steps; i++) { e.x += dx / steps; e.z += dz / steps; this.pushOut(e, r); }
    const lim = this.half - 0.6; e.x = clamp(e.x, -lim, lim); e.z = clamp(e.z, -lim, lim);
  },
  groundAt(x, z, r, y) {
    let g = 0; for (const c of this.near(x, z, r, this._t)) {
      if (x > c.x0 - r * .3 && x < c.x1 + r * .3 && z > c.z0 - r * .3 && z < c.z1 + r * .3 && c.top <= y + 0.1 && c.top > g) g = c.top;
    }
    return g;
  },
  _s: [],
  // distance along ray to first obstacle (ground or box), else maxT
  ray(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT;
    if (dy < -1e-6) { const t = -oy / dy; if (t > 0 && t < best) best = t; }
    const seen = new Set();
    for (let t = 0; t <= Math.min(best, maxT) + 8; t += 8) {
      for (const c of this.near(ox + dx * t, oz + dz * t, 4, this._s)) {
        if (seen.has(c)) continue; seen.add(c);
        let t0 = 0, t1 = best;
        const sl = (o, d, a, b) => { if (Math.abs(d) < 1e-9) return o >= a && o <= b; let u = (a - o) / d, v = (b - o) / d; if (u > v) { const w = u; u = v; v = w; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); return t0 <= t1; };
        if (sl(ox, dx, c.x0, c.x1) && sl(oy, dy, 0, c.top) && sl(oz, dz, c.z0, c.z1) && t0 > 0 && t0 < best) best = t0;
      }
    }
    return best;
  },
  clear(a, b) { // line of sight between two points
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2]);
    return this.ray(a[0], a[1], a[2], d[0] / l, d[1] / l, d[2] / l, l) >= l - 0.05;
  },
  free(x, z, r) { for (const c of this.near(x, z, r + 1, this._t)) if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return false; return Math.abs(x) < this.half - 1.5 && Math.abs(z) < this.half - 1.5; }
};
