'use strict';
// Geometry builder: merges boxes/cylinders/spheres into one vertex buffer (pos float3, normal int8x3, color u8x3, stride 20).
class Geo {
  constructor(seed) {
    this.P = []; this.N = []; this.C = []; this.M = M4.id(); this.stack = [];
    this.ao = false; this.jit = 0; this.cell = 0; this.rng = mulberry(seed || 11);
  }
  push() { this.stack.push(this.M); return this; }
  pop() { this.M = this.stack.pop(); return this; }
  xf(m) { this.M = M4.mul(this.M, m); return this; }
  move(x, y, z, rx, ry, rz) { return this.xf(M4.trs(x, y, z, rx || 0, ry || 0, rz || 0, 1, 1, 1)); }
  static rgb(c) { return [(c >> 16) & 255, (c >> 8) & 255, c & 255]; }

  vert(p, n, c) {
    const M = this.M, w = M4.pt(M, p[0], p[1], p[2]), d = M4.dir(M, n[0], n[1], n[2]), l = Math.hypot(d[0], d[1], d[2]) || 1;
    let k = 1;
    if (this.ao) k = 0.66 + 0.34 * clamp(w[1] / 1.1, 0, 1);
    this.P.push(w[0], w[1], w[2]); this.N.push(d[0] / l, d[1] / l, d[2] / l);
    this.C.push(c[0] * k, c[1] * k, c[2] * k);
  }
  tri(a, b, c, n, col) { this.vert(a, n, col); this.vert(b, n, col); this.vert(c, n, col); }

  face(o, u, v, n, nu, nv, col, mul) {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const j2 = this.jit ? 1 + (this.rng() - 0.5) * 2 * this.jit : 1, k = mul * j2;
      const c = [col[0] * k, col[1] * k, col[2] * k];
      const pt = (a, b) => [o[0] + u[0] * a / nu + v[0] * b / nv, o[1] + u[1] * a / nu + v[1] * b / nv, o[2] + u[2] * a / nu + v[2] * b / nv];
      const p00 = pt(i, j), p10 = pt(i + 1, j), p11 = pt(i + 1, j + 1), p01 = pt(i, j + 1);
      this.tri(p00, p10, p11, n, c); this.tri(p00, p11, p01, n, c);
    }
  }

  // centered box. opt: nb (skip bottom), nt (skip top)
  box(cx, cy, cz, w, h, d, color, opt) {
    opt = opt || {}; const col = typeof color === 'number' ? Geo.rgb(color) : color;
    const x = w / 2, y = h / 2, z = d / 2, cs = this.cell;
    const sg = (n) => cs ? clamp(Math.ceil(n / cs), 1, 12) : 1;
    const sx = sg(w), sy = sg(h), sz = sg(d);
    this.push(); this.move(cx, cy, cz);
    this.face([-x, -y, z], [w, 0, 0], [0, h, 0], [0, 0, 1], sx, sy, col, 0.9);
    this.face([x, -y, -z], [-w, 0, 0], [0, h, 0], [0, 0, -1], sx, sy, col, 0.78);
    this.face([x, -y, z], [0, 0, -d], [0, h, 0], [1, 0, 0], sz, sy, col, 0.7);
    this.face([-x, -y, -z], [0, 0, d], [0, h, 0], [-1, 0, 0], sz, sy, col, 1.0);
    if (!opt.nt) this.face([-x, y, z], [w, 0, 0], [0, 0, -d], [0, 1, 0], sx, sz, col, 1.18);
    if (!opt.nb) this.face([-x, -y, -z], [w, 0, 0], [0, 0, d], [0, -1, 0], sx, sz, col, 0.5);
    return this.pop();
  }
  boxB(cx, by, cz, w, h, d, color, opt) { return this.box(cx, by + h / 2, cz, w, h, d, color, Object.assign({ nb: true }, opt)); }

  // centered cylinder along Y (r1 bottom, r2 top)
  cyl(cx, cy, cz, r1, r2, h, color, seg, capTop) {
    const col = typeof color === 'number' ? Geo.rgb(color) : color; seg = seg || 12;
    this.push(); this.move(cx, cy, cz);
    const sl = (r1 - r2) / h;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const mid = (a0 + a1) / 2, sh = 0.82 + 0.28 * Math.cos(mid - 0.9);
      const k = [col[0] * sh, col[1] * sh, col[2] * sh];
      const nA = [c0, sl, s0], nB = [c1, sl, s1];
      const b0 = [c0 * r1, -h / 2, s0 * r1], b1 = [c1 * r1, -h / 2, s1 * r1], t0 = [c0 * r2, h / 2, s0 * r2], t1 = [c1 * r2, h / 2, s1 * r2];
      this.vert(b0, nA, k); this.vert(t1, nB, k); this.vert(b1, nB, k);
      this.vert(b0, nA, k); this.vert(t0, nA, k); this.vert(t1, nB, k);
      if (capTop !== false && r2 > 0) { const kt = [col[0] * 1.1, col[1] * 1.1, col[2] * 1.1]; this.tri([0, h / 2, 0], t1, t0, [0, 1, 0], kt); }
      if (r1 > 0 && capTop !== false) { const kb = [col[0] * .6, col[1] * .6, col[2] * .6]; this.tri([0, -h / 2, 0], b0, b1, [0, -1, 0], kb); }
    }
    return this.pop();
  }
  // capsule-ish limb between two points
  limb(a, b, r1, r2, color, seg) {
    const d = V.sub(b, a), h = V.len(d); if (h < 1e-5) return this;
    const y = V.mul(d, 1 / h), t = Math.abs(y[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
    const x = V.norm(V.cross(t, y)), z = V.cross(y, x), m = new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 1]);
    this.push(); this.xf(m); this.cyl(0, 0, 0, r1, r2, h, color, seg || 8); return this.pop();
  }
  // ellipsoid
  sph(cx, cy, cz, rx, ry, rz, color, la, lo) {
    const col = typeof color === 'number' ? Geo.rgb(color) : color; la = la || 7; lo = lo || 10;
    this.push(); this.move(cx, cy, cz);
    const pt = (i, j) => {
      const th = i / la * Math.PI, ph = j / lo * Math.PI * 2, s = Math.sin(th), x = s * Math.cos(ph), y = Math.cos(th), z = s * Math.sin(ph);
      return { p: [x * rx, y * ry, z * rz], n: V.norm([x / rx, y / ry, z / rz]) };
    };
    for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) {
      const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
      const sh = 0.86 + 0.3 * Math.max(0, a.n[1] * .7 + a.n[2] * .3), k = [col[0] * sh, col[1] * sh, col[2] * sh];
      if (i > 0) { this.vert(a.p, a.n, k); this.vert(d.p, d.n, k); this.vert(b.p, b.n, k); }
      if (i < la - 1) { this.vert(d.p, d.n, k); this.vert(c.p, c.n, k); this.vert(b.p, b.n, k); }
    }
    return this.pop();
  }

  pack() {
    const n = this.P.length / 3, buf = new ArrayBuffer(n * 20), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf);
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let v = 0; v < n; v++) {
      for (let k = 0; k < 3; k++) {
        const p = this.P[v * 3 + k]; f[v * 5 + k] = p; if (p < mn[k]) mn[k] = p; if (p > mx[k]) mx[k] = p;
        i8[v * 20 + 12 + k] = Math.round(clamp(this.N[v * 3 + k], -1, 1) * 127);
        u8[v * 20 + 16 + k] = clamp(this.C[v * 3 + k], 0, 255);
      }
    }
    const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    return { buf, n, c, r: Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 };
  }
}
