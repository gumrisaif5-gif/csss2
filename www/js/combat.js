'use strict';
// Shooting, damage, and short-lived effects (tracers, sparks, dust).
const EH = 1.62;
const FX = { tr: [], sp: [], pf: [], fl: [] };
const aimDir = (yaw, pitch) => { const c = Math.cos(pitch); return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c]; };
const tri = () => Math.random() + Math.random() - 1;
const eyePos = (e) => [e.x, e.y + EH, e.z];

const Combat = {
  G: null,
  // ray vs a soldier (head sphere + body cylinder). returns {t, head} or null
  rayEnt(o, d, maxT, e) {
    let best = null;
    const hc = [e.x, e.y + 1.68, e.z], r = 0.19, oc = V.sub(o, hc), b = V.dot(oc, d), c = V.dot(oc, oc) - r * r, disc = b * b - c;
    if (disc >= 0) { const t = -b - Math.sqrt(disc); if (t > 0 && t < maxT) best = { t, head: true }; }
    const ox = o[0] - e.x, oz = o[2] - e.z, a = d[0] * d[0] + d[2] * d[2];
    if (a > 1e-8) {
      const bb = ox * d[0] + oz * d[2], cc = ox * ox + oz * oz - 0.33 * 0.33, ds = bb * bb - a * cc;
      if (ds >= 0) { const t = (-bb - Math.sqrt(ds)) / a, y = o[1] + d[1] * t - e.y; if (t > 0 && t < maxT && y > 0.02 && y < 1.55 && (!best || t < best.t)) best = { t, head: false }; }
    }
    return best;
  },
  muzzle(e) {
    const W = WEAPONS[e.guns[e.gi].t], d = aimDir(e.yaw, e.pitch);
    if (e.isP) { const r = [Math.cos(e.yaw), 0, -Math.sin(e.yaw)]; return [e.x + d[0] * 0.8 - r[0] * 0.2, e.y + EH + d[1] * 0.8 - 0.12, e.z + d[2] * 0.8 - r[2] * 0.2]; }
    const m = W.muzzle * 0.78 + 0.1; return [e.x + d[0] * m + Math.cos(e.yaw) * 0.06, e.y + 1.3 + d[1] * m, e.z + d[2] * m - Math.sin(e.yaw) * 0.06];
  },
  shoot(e, extraSpread) {
    const g = e.guns[e.gi], W = WEAPONS[g.t], G = this.G;
    if (e.cd > 0 || e.rl > 0 || e.sw > 0) return false;
    if (g.mag <= 0) { if (e.isP) SND.empty(); this.reload(e); e.cd = 0.25; return false; }
    g.mag--; e.cd = W.rate; e.fl = 0.07;
    const o = eyePos(e), d0 = aimDir(e.yaw, e.pitch), right = V.norm(V.cross(d0, [0, 1, 0])), up = V.cross(right, d0), mz = this.muzzle(e);
    let sp = W.spread * (e.moving ? 1.7 : 1) * (e.ads ? 0.45 : 1) * (e.air ? 2.5 : 1) + (extraSpread || 0);
    for (let p = 0; p < W.pellets; p++) {
      const k = W.pellets > 1 ? 1 : 1, rx = tri() * sp * k, ry = tri() * sp * k;
      const d = V.norm([d0[0] + right[0] * rx + up[0] * ry, d0[1] + right[1] * rx + up[1] * ry, d0[2] + right[2] * rx + up[2] * ry]);
      const range = 140; let tw = World.ray(o[0], o[1], o[2], d[0], d[1], d[2], range), hit = null, hv = null;
      for (const v of G.ents) {
        if (!v.alive || v === e || (G.teams && v.team === e.team)) continue;
        if (Math.abs(v.x - e.x) > range || Math.abs(v.z - e.z) > range) continue;
        const h = this.rayEnt(o, d, tw, v); if (h && (!hit || h.t < hit.t)) { hit = h; hv = v; }
      }
      const t = hit ? hit.t : tw, ex = o[0] + d[0] * t, ey = o[1] + d[1] * t, ez = o[2] + d[2] * t;
      FX.tr.push({ a: mz, b: [ex, ey, ez], life: 0.07, w: e.isP ? 0.012 : 0.02 });
      if (hit) {
        let dmg = W.dmg * (hit.head ? W.head : 1);
        if (W.pellets > 1) dmg *= clamp(1 - (t - 6) / 20, 0.2, 1); else dmg *= clamp(1 - Math.max(0, t - 40) / 150, 0.6, 1);
        this.spark(ex, ey, ez, 5, [1, .25, .15], 3.5); this.hurt(hv, dmg, e, hit.head, g.t);
      } else if (t < range - 1) { this.spark(ex, ey, ez, 4, [1, .85, .45], 4); FX.pf.push({ x: ex, y: ey, z: ez, vx: 0, vy: .6, vz: 0, life: .5, s: .25 }); }
    }
    G.noise(e, W.id === 'sniper' ? 70 : 45);
    const dist = G.player ? Math.hypot(e.x - G.player.x, e.z - G.player.z) : 0, pan = G.player ? Math.sin(Math.atan2(e.x - G.player.x, e.z - G.player.z) - G.player.yaw) : 0;
    SND.shot(g.t, e.isP ? 0 : dist, e.isP ? 0 : pan);
    return true;
  },
  reload(e) {
    const g = e.guns[e.gi], W = WEAPONS[g.t]; if (e.rl > 0 || g.mag >= W.mag || g.res <= 0 || e.sw > 0) return;
    e.rl = W.reload; e.ads = false; if (e.isP) SND.reload();
  },
  finishReload(e) { const g = e.guns[e.gi], W = WEAPONS[g.t], n = Math.min(W.mag - g.mag, g.res); g.mag += n; g.res -= n; },
  hurt(v, dmg, a, head, wid) {
    const G = this.G; if (!v.alive || G.frozen) return;
    if (v.protect > 0) return;
    if (v.ar > 0 && !head) { const ab = Math.min(v.ar, dmg * 0.5); v.ar -= ab; dmg -= ab * 0.6; } else if (v.ar > 0) { v.ar = Math.max(0, v.ar - dmg * 0.2); dmg *= 0.85; }
    v.hp -= dmg; v.lastHit = a; v.hurtT = 0.25;
    if (a && a.ai) a.ai.t = a.ai.t || null;
    if (v.isP) { SND.hurt(); UI.dmg(Math.atan2(a.x - v.x, a.z - v.z) - v.yaw); if (UI.cfg.vib && navigator.vibrate) navigator.vibrate(30); }
    else if (v.ai) BotAI.onHurt(v, a);
    if (a && a.isP) { UI.hitMark(head, v.hp <= 0); head ? SND.head() : SND.hit(); }
    if (v.hp <= 0) G.kill(v, a, head, wid);
  },
  spark(x, y, z, n, c, sp) {
    for (let i = 0; i < n * (UI.cfg.particles + 1) / 2 | 0; i++) FX.sp.push({ x, y, z, vx: tri() * sp, vy: Math.random() * sp * .8, vz: tri() * sp, life: .35 + Math.random() * .25, c });
  },
  update(dt) {
    for (let i = FX.tr.length - 1; i >= 0; i--) { if ((FX.tr[i].life -= dt) <= 0) FX.tr.splice(i, 1); }
    for (let i = FX.sp.length - 1; i >= 0; i--) { const s = FX.sp[i]; s.life -= dt; s.vy -= 9 * dt; s.x += s.vx * dt; s.y = Math.max(0.02, s.y + s.vy * dt); s.z += s.vz * dt; if (s.life <= 0) FX.sp.splice(i, 1); }
    for (let i = FX.pf.length - 1; i >= 0; i--) { const s = FX.pf[i]; s.life -= dt; s.y += s.vy * dt; s.s += dt * .6; if (s.life <= 0) FX.pf.splice(i, 1); }
  },
  draw() {
    for (const t of FX.tr) R.beam(t.a[0], t.a[1], t.a[2], t.b[0], t.b[1], t.b[2], t.w, 1, .85, .45, clamp(t.life / .07, 0, 1) * .8);
    for (const s of FX.sp) R.spark(true, s.x, s.y, s.z, .035, s.c[0], s.c[1], s.c[2], clamp(s.life * 3, 0, 1));
    for (const s of FX.pf) R.spark(false, s.x, s.y, s.z, s.s, .85, .75, .6, clamp(s.life, 0, .5) * .5);
  }
};
