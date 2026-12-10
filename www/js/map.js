'use strict';
// Procedural desert town. n x n blocks of 22m separated by 8m streets (pitch 30m).
const PL = [0xcfa574, 0xbf9565, 0xd8b183, 0xb48a5e, 0xc9b28a, 0xa98a6a, 0xd9c29a];
const ACC = [0x3b7a86, 0xa4452f, 0x5a7a45, 0x8a5a9a, 0xc79a2a, 0x6c7a86];

function buildMap(mode, seed) {
  const n = mode === 'br' ? 7 : 3, P = 30, half = n * P / 2, chunks = [], cols = [], loot = [];
  const rM = mulberry(seed);
  const cover = (x, z, w, d, h) => cols.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, top: h });

  const crate = (g, x, z, s, h, c) => { g.boxB(x, 0, z, s, h, s, c); for (const a of [-1, 1]) for (const b of [-1, 1]) g.boxB(x + a * s / 2, 0, z + b * s / 2, .13, h + .02, .13, 0x54381a, { nt: false });
    g.boxB(x, h * .45, z, s + .04, .1, s + .04, 0x54381a); cover(x, z, s, s, h); };
  const barrel = (g, x, z, c) => { g.cyl(x, .5, z, .38, .38, 1, c, 14); for (const y of [.22, .78]) g.cyl(x, y, z, .395, .395, .07, 0x2b2b2b, 14); cover(x, z, .8, .8, 1); };
  const container = (g, x, z, alongX, c) => { const w = alongX ? 6.2 : 2.5, d = alongX ? 2.5 : 6.2; g.boxB(x, 0, z, w, 2.6, d, c);
    for (let i = -2; i <= 2; i++) { if (alongX) g.boxB(x + i * 1.2, 0, z, .1, 2.64, 2.56, 0x00000000 + (c & 0xcfcfcf)); else g.boxB(x, 0, z + i * 1.2, 2.56, 2.64, .1, c & 0xcfcfcf); }
    cover(x, z, w, d, 2.6); };
  const car = (g, x, z, alongX, c) => { const w = alongX ? 4.4 : 1.9, d = alongX ? 1.9 : 4.4; g.boxB(x, .35, z, w, .75, d, c);
    g.boxB(x - (alongX ? .2 : 0), 1.1, z - (alongX ? 0 : .2), alongX ? 2.3 : 1.6, .6, alongX ? 1.6 : 2.3, c & 0xe8e8e8); g.boxB(x - (alongX ? .2 : 0), 1.15, z - (alongX ? 0 : .2), alongX ? 2.34 : 1.64, .45, alongX ? 1.64 : 2.34, 0x1b2a3a);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const wx = x + (alongX ? a * 1.5 : b * .95), wz = z + (alongX ? b * .95 : a * 1.5); g.push(); g.move(wx, .34, wz, alongX ? Math.PI / 2 : 0, 0, alongX ? 0 : Math.PI / 2); g.cyl(0, 0, 0, .34, .34, .26, 0x1a1a1c, 10); g.pop(); }
    cover(x, z, w, d, 1.45); };
  const barrier = (g, x, z, alongX) => { const w = alongX ? 3 : .6, d = alongX ? .6 : 3; g.boxB(x, 0, z, w, .95, d, 0xb0aca4); g.boxB(x, .95, z, w * .9, .1, d * .9, 0x8a867e); cover(x, z, w, d, .95); };
  const wall = (g, x, z, w, d, h, c) => { g.boxB(x, 0, z, w, h, d, c); g.boxB(x, h, z, w + .16, .2, d + .16, 0xa77f55); cover(x, z, w, d, h + .2); };
  const sandbags = (g, x, z, alongX) => { for (let i = -2; i <= 2; i++) for (let k = 0; k < 2; k++) { const px = alongX ? x + i * .7 + k * .3 : x, pz = alongX ? z : z + i * .7 + k * .3; g.boxB(px, k * .38, pz, alongX ? .75 : .55, .36, alongX ? .55 : .75, k ? 0xa8946a : 0x9a8660); } cover(x, z, alongX ? 3.6 : .9, alongX ? .9 : 3.6, .75); };

  function building(g, x, z, w, d, h, c, doorSign, r) {
    g.boxB(x, 0, z, w, h, d, c); g.boxB(x, h, z, w + .5, .4, d + .5, 0xa77f55); g.boxB(x, 2.85, z, w + .14, .2, d + .14, 0xe0c9a0); g.boxB(x, .0, z, w + .12, .5, d + .12, 0x8d7452);
    const floors = h > 6 ? [1.4, 4.2] : [1.6], gl = 0x1b2a3a, fr = 0xe6d2b0;
    for (const side of [-1, 1]) {
      for (const f of floors) {
        for (let i = 0; i < Math.floor((w - 2) / 3.2); i++) { const wx = x - w / 2 + 2.2 + i * 3.2;
          if (f === 1.6 && side === doorSign && Math.abs(wx - x) < 1.5) continue;
          g.boxB(wx, f, z + side * (d / 2 + .03), 1.5, 1.5, .09, fr); g.boxB(wx, f + .08, z + side * (d / 2 + .08), 1.2, 1.3, .08, gl); }
        for (let i = 0; i < Math.floor((d - 2) / 3.2); i++) { const wz = z - d / 2 + 2.2 + i * 3.2;
          g.boxB(x + side * (w / 2 + .03), f, wz, .09, 1.5, 1.5, fr); g.boxB(x + side * (w / 2 + .08), f + .08, wz, .08, 1.3, 1.2, gl); }
      }
    }
    const dz = z + doorSign * (d / 2 + .05); g.boxB(x, 0, dz, 1.7, 2.4, .12, 0x4f351f); g.boxB(x, 2.4, dz + doorSign * .3, 2.6, .12, 1.0, ACC[Math.floor(r() * ACC.length)]);
    if (r() < .6) { g.boxB(x - w / 4, h + .4, z, 1.8, 1.0, 1.4, 0x9aa0a6); }
    if (r() < .5) { g.cyl(x + w / 4, h + 1.4, z + d / 4, 1.0, 1.0, 2, 0x7a5a3a, 12); }
    if (r() < .4) { g.cyl(x + w / 3, h + 2.2, z - d / 3, .05, .05, 3.6, 0x333333, 5); }
    cover(x, z, w + .2, d + .2, h + .4);
  }

  function block(g, cx, cz, kind, r, fz) {
    const Wp = (lx, lz) => [cx + lx, cz + fz * lz], pc = () => PL[Math.floor(r() * PL.length)];
    if (kind === 'bld') {
      const w = 12 + Math.floor(r() * 7), d = 12 + Math.floor(r() * 6), h = 5 + Math.floor(r() * 5), o = Wp((r() - .5) * 2, (r() - .5) * 2);
      building(g, o[0], o[1], w, d, h, pc(), fz * (r() < .5 ? 1 : -1), r);
      const c1 = Wp(-9.2, 9.5); crate(g, c1[0], c1[1], 1.5, 1.3, 0xa8742f); const b1 = Wp(9.6, -9.6); barrel(g, b1[0], b1[1], 0xa4452f);
    } else if (kind === 'court') {
      const L = 10.5, T = .6, Hh = 2.6, c = pc();
      for (const s of [-1, 1]) {
        let a = Wp(-5.2 * s - 0, s * L); wall(g, a[0], a[1], 8.8, T, Hh, c); a = Wp(5.9 * s, s * L); wall(g, a[0], a[1], 8, T, Hh, c);
        a = Wp(s * L, -5.5); wall(g, a[0], a[1], T, 7.5, Hh, c); a = Wp(s * L, 6.5); wall(g, a[0], a[1], T, 6, Hh, c);
      }
      const h = Wp(-4, -3); building(g, h[0], h[1], 6, 5, 3.6, pc(), 1, r);
      const c1 = Wp(5, 4); crate(g, c1[0], c1[1], 1.6, 1.4, 0xa8742f); const c2 = Wp(6.7, 4.2); crate(g, c2[0], c2[1], 1.2, 1.1, 0x8e6226); const b1 = Wp(4.5, -5); barrel(g, b1[0], b1[1], 0x3f7a8a);
    } else if (kind === 'lot') {
      const a = Wp(-5, -6), b = Wp(4.5, 6), cc = Wp(0, 0), d = Wp(8, -7), e = Wp(-8, 8);
      container(g, a[0], a[1], r() < .5, ACC[Math.floor(r() * ACC.length)]); container(g, b[0], b[1], r() < .5, ACC[Math.floor(r() * ACC.length)]);
      car(g, cc[0], cc[1], r() < .5, [0x7a2f26, 0x3c5a7a, 0x6e6a4a][Math.floor(r() * 3)]); crate(g, d[0], d[1], 1.6, 1.4, 0xa8742f); barrel(g, e[0], e[1], 0xa4452f); const f = Wp(-8.6, 8.6); barrel(g, f[0], f[1], 0x3f7a8a);
    } else { // plaza of low walls and sandbags
      const a = Wp(0, 0); wall(g, a[0], a[1], 10, .5, 1.3, 0xc9b28a); wall(g, a[0], a[1] + 0, .5, 10, 1.3, 0xc9b28a);
      for (const [sx, sz] of [[-7.5, -7.5], [7.5, 7.5], [-7.5, 7.5], [7.5, -7.5]]) { const q = Wp(sx, sz); sandbags(g, q[0], q[1], r() < .5); }
      const t = Wp(8, 0); barrel(g, t[0], t[1], 0xa4452f); const u = Wp(-8, 0); barrel(g, u[0], u[1], 0xa4452f);
    }
  }

  // ground per cell (+ blocks)
  const kinds = ['bld', 'bld', 'court', 'lot', 'bld', 'lot', 'court', 'plaza'];
  const gx = (i) => (i - (n - 1) / 2) * P;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = gx(i), cz = gx(j), g = new Geo(100 + i * 31 + j * 7);
    const fz = (mode !== 'br' && j > (n - 1) / 2) ? -1 : 1, jj = (mode !== 'br' && j > (n - 1) / 2) ? n - 1 - j : j;
    const r = mulberry(seed * 977 + i * 131 + jj * 17), mid = (mode !== 'br' && jj === (n - 1) / 2);
    g.jit = 0.05;
    for (let tx = -5; tx < 5; tx++) for (let tz = -5; tz < 5; tz++) {
      const lx = tx * 3 + 1.5, lz = tz * 3 + 1.5, inner = Math.abs(lx) < 11 && Math.abs(lz) < 11;
      g.face([cx + tx * 3, 0, cz + tz * 3 + 3], [3, 0, 0], [0, 0, -3], [0, 1, 0], 1, 1, Geo.rgb(inner ? 0xd0ac78 : 0xb99b72), 1);
    }
    g.jit = 0; g.cell = 2.6; g.ao = true;
    for (let k = -3; k <= 3; k++) { g.boxB(cx + 15, 0, cz + k * 4, .25, .03, 1.6, 0xe9dcc0); g.boxB(cx + k * 4, 0, cz + 15, 1.6, .03, .25, 0xe9dcc0); }
    let kind = kinds[Math.floor(r() * kinds.length)]; if (mid) kind = 'plaza'; if (mode === 'br' && r() < .15) kind = 'lot';
    block(g, cx, cz, kind, r, fz);
    if (mode === 'br') { loot.push([cx + (r() - .5) * 14, cz + (r() - .5) * 14], [cx + 12 * (r() < .5 ? -1 : 1), cz + (r() - .5) * 24]); }
    // street clutter
    if (r() < .55) { if (r() < .5) car(g, cx + 15, cz + (r() - .5) * 16, false, [0x7a2f26, 0x3c5a7a, 0x6e6a4a][Math.floor(r() * 3)]); else barrier(g, cx + (r() - .5) * 16, cz + 15, true); }
    chunks.push({ mesh: R.mesh(g), c: [cx, 4, cz], r: 26 });
  }
  // boundary walls + skyline
  const bg = new Geo(55); bg.cell = 4;
  const bw = (x, z, w, d) => { bg.boxB(x, 0, z, w, 4.6, d, 0xb49568); bg.boxB(x, 4.6, z, w + .2, .4, d + .2, 0xa77f55); cover(x, z, w, d, 5); };
  bw(0, -half - .4, half * 2 + 2, .8); bw(0, half + .4, half * 2 + 2, .8); bw(-half - .4, 0, .8, half * 2); bw(half + .4, 0, .8, half * 2);
  const fg = new Geo(66); fg.cell = 0; const rr = mulberry(seed + 5);
  for (let k = 0; k < 70; k++) { const a = rr() * Math.PI * 2, dist = half + 30 + rr() * 90, h = 10 + rr() * 38;
    fg.boxB(Math.cos(a) * dist, 0, Math.sin(a) * dist, 10 + rr() * 22, h, 10 + rr() * 22, PL[Math.floor(rr() * PL.length)]); }
  const spawns = { A: [], B: [] };
  for (let k = 0; k < 8; k++) { const x = (k - 3.5) * 5; spawns.A.push([x, -half + 2.6, 0]); spawns.B.push([x, half - 2.6, Math.PI]); }
  return { mode, n, P, half, chunks, walls: R.mesh(bg), far: R.mesh(fg), cols, loot, spawns, seed, streets: Array.from({ length: n - 1 }, (_, k) => (k + 1 - n / 2) * P) };
}
