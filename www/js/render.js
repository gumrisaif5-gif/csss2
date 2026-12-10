'use strict';
// Rendering of the scene, viewmodel, effects + frame loop with adaptive resolution and FPS stats.
const Render = {
  canvas: null, w: 1, h: 1, res: 0.8, meshes: null,
  init(canvas) {
    this.canvas = canvas; if (!R.init(canvas)) return false;
    const m = this.meshes = {};
    let g = new Geo(21); g.box(0, .18, 0, .5, .36, .32, 0xe8e6e0); g.box(0, .2, .17, .14, .2, .02, 0xc83a35); g.box(0, .2, .17, .2, .08, .02, 0xc83a35); m.med = R.mesh(g);
    g = new Geo(22); g.box(0, .22, 0, .46, .44, .22, 0x2f6fb5); g.box(0, .3, .12, .3, .14, .03, 0x1d4a80); m.armor = R.mesh(g);
    g = new Geo(23); g.box(0, .15, 0, .5, .3, .34, 0x5d6b3e); g.box(0, .31, 0, .46, .03, .3, 0x3b4430); g.box(0, .2, .18, .2, .1, .02, 0xd8c070); m.ammo = R.mesh(g);
    g = new Geo(24); g.cell = 0; for (const [x, z, r] of [[0, 0, 0]]) { g.cyl(0, .01, 0, 1.4, 1.4, .02, 0x000000, 16, false); } m.dot = R.mesh(g);
    this.resize(); window.addEventListener('resize', () => this.resize());
    return true;
  },
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), cw = window.innerWidth, ch = window.innerHeight, s = this.res;
    this.w = Math.max(160, Math.round(cw * dpr * s)); this.h = Math.max(90, Math.round(ch * dpr * s));
    this.canvas.width = this.w; this.canvas.height = this.h; this.canvas.style.width = cw + 'px'; this.canvas.style.height = ch + 'px';
  },
  setRes(r) { r = clamp(r, 0.4, 1); if (Math.abs(r - this.res) < 0.009) return; this.res = r; this.resize(); },

  cameraState() {
    const P = G.player, S = Settings.v; let pos, yaw = P.yaw, pitch = P.pitch, dead = false;
    if (P.alive) {
      const bob = Math.sin(G.vm.bob * 1.0) * 0.03 * (P.moving && !P.air ? 1 : 0), r = G.rec;
      pos = [P.x, P.y + EH + bob + (P.hurtT > 0 ? -0.03 : 0), P.z]; pitch = clamp(P.pitch + r * 0.0, -1.5, 1.5);
      if (G.shake > 0.01) { yaw += tri() * G.shake * 0.01; pitch += tri() * G.shake * 0.01; }
    } else {
      dead = true; const t = G.camT && G.camT.alive ? G.camT : null;
      if (t) { const f = aimDir(t.yaw, 0); pos = [t.x - f[0] * 3.2, t.y + 2.3, t.z - f[2] * 3.2]; yaw = t.yaw; pitch = -0.22; }
      else { pos = [P.x, P.y + Math.max(0.25, EH - G.deadT * 2.2), P.z]; pitch = Math.max(-0.5, P.pitch - G.deadT * 0.3); }
    }
    const W = WEAPONS[P.guns[P.gi].t], z = 1 + ((W.zoom || 1) - 1) * G.vm.adsT, base = S.fov * Math.PI / 180;
    return { pos, yaw, pitch, fov: 2 * Math.atan(Math.tan(base / 2) / z), dead };
  },

  drawEnt(e, shadow) {
    const cam = R.cam.pos, dx = e.x - cam[0], dz = e.z - cam[2];
    if (!e.alive && e.deadT > 6 && G.mode !== 'br') return;
    if (shadow) { if (!R.inShadow(e.x, 0, e.z, 2)) return; } else { if (dx * dx + dz * dz > 160 * 160 || !M4.inSphere(R.fr, e.x, e.y + .9, e.z, 1.5)) return; }
    if (e.isP && e.alive) return;
    const ti = G.teams ? e.team : 2, S = Models.soldier(ti), gun = Models.soldierGun(e.guns[e.gi].t, ti), mat = G.teams ? {} : { tint: e.tint };
    const fall = e.alive ? 0 : Math.min(1, e.deadT * 3.2), rx = -fall * 1.5, hy = e.alive ? 0 : -0.05 * fall;
    const root = M4.trs(e.x, e.y + hy, e.z, rx, e.yaw, 0, 1, 1, 1);
    const spd = e.alive && e.moving ? 0.75 : 0, sw = Math.sin(e.walk) * spd * (e.air ? 0.2 : 1);
    R.draw(S.body, root, mat);
    R.draw(S.legL, M4.mul(root, M4.trs(0, 0.95, 0, sw, 0, 0, 1, 1, 1)), mat); R.draw(S.legR, M4.mul(root, M4.trs(0, 0.95, 0, -sw, 0, 0, 1, 1, 1)), mat);
    const ab = M4.mul(root, M4.trs(0, 1.35, 0, e.alive ? -e.pitch * 0.9 : 0.2, 0, 0, 1, 1, 1));
    R.draw(gun.arms, ab, mat);
    const gm = M4.mul(ab, M4.trs(gun.off[0], gun.off[1], gun.off[2], 0, 0, 0, gun.sc, gun.sc, gun.sc));
    R.draw(gun.gun, gm, { spec: 0.7, gloss: 40, tint: mat.tint });
    if (!shadow && e.fl > 0) { const m = M4.pt(gm, 0, .01, WEAPONS[e.guns[e.gi].t].muzzle + .03); R.spark(true, m[0], m[1], m[2], .32, 1, .8, .4, 1); R.spark(true, m[0], m[1], m[2], .14, 1, 1, .8, 1); }
  },
  drawLoot(l, shadow) {
    if (shadow) return; const cam = R.cam.pos, dx = l.x - cam[0], dz = l.z - cam[2]; if (dx * dx + dz * dz > 70 * 70) return;
    l.a += 0.02; const y = .55 + Math.sin(l.a * 2) * .06, col = l.kind === 'gun' ? { pistol: [.9, .9, .9], smg: [.3, .8, 1], shotgun: [1, .6, .2], rifle: [1, .85, .3], sniper: [.8, .4, 1] }[l.t] : l.kind === 'med' ? [1, .3, .3] : l.kind === 'armor' ? [.3, .6, 1] : [.5, 1, .4];
    if (l.kind === 'gun') { const sc = .85 * WEAPONS[l.t].fpScale; R.draw(Models.weapon(l.t, false), M4.trs(l.x, y, l.z, 0, l.a, 0, sc, sc, sc), { spec: .5 }); }
    else R.draw(this.meshes[l.kind], M4.trs(l.x, y - .15, l.z, 0, l.a, 0, 1, 1, 1), {});
    R.beam(l.x, 0, l.z, l.x, 2.8, l.z, .14, col[0], col[1], col[2], .32);
  },
  drawWorld(shadow) {
    const m = G.map, cam = R.cam.pos, lim = Settings.v.view + 30;
    for (const c of m.chunks) {
      if (shadow) { if (!R.inShadow(c.c[0], 0, c.c[2], c.r)) continue; }
      else { const dx = c.c[0] - cam[0], dz = c.c[2] - cam[2]; if (dx * dx + dz * dz > (lim + c.r) * (lim + c.r) || !M4.inSphere(R.fr, c.c[0], c.c[1], c.c[2], c.r)) continue; }
      R.draw(c.mesh, this.I, {});
    }
    R.draw(m.walls, this.I, {}); if (!shadow) R.draw(m.far, this.I, { tint: [.95, .95, .98] });
    for (const e of G.ents) this.drawEnt(e, shadow);
    for (const l of G.loot) this.drawLoot(l, shadow);
  },
  zoneFx() {
    const Z = G.zone; if (!Z) return; const cam = R.cam.pos, n = 140, seg = Math.PI * 2 * Z.r / n;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Z.cx + Math.cos(a) * Z.r, z = Z.cz + Math.sin(a) * Z.r, d = Math.hypot(x - cam[0], z - cam[2]); if (d > 120) continue;
      R.beam(x, 0, z, x, 45, z, Math.max(1.6, seg * .6), .25, .55, 1, .12 * (1 - d / 140)); }
  },
  viewmodel(cs) {
    const P = G.player; if (!P.alive) return; const g = P.guns[P.gi], W = WEAPONS[g.t], vm = G.vm, ad = vm.adsT, sc = W.fpScale * 0.9;
    if (W.zoom >= 3 && ad > 0.85) return;
    const gl = R.gl; gl.clear(gl.DEPTH_BUFFER_BIT);
    const proj = M4.persp(1.0, this.w / this.h, 0.02, 12), vp = M4.mul(proj, R.view); R.useLit(vp, 0);
    const mv = P.moving && !P.air ? Math.min(1, Math.hypot(P.vx, P.vz) / 5) : 0, bx = Math.sin(vm.bob) * 0.012 * mv, by = Math.abs(Math.cos(vm.bob)) * 0.012 * mv;
    let x = lerp(-0.2, 0, ad) + bx * (1 - ad), y = lerp(-0.21, -0.1 * sc, ad) - by * (1 - ad), z = lerp(0.58, 0.46, ad), rx = 0.03 * (1 - ad), ry = lerp(0.1, 0, ad), rz = 0;
    z -= vm.kick * 0.045; rx -= vm.kick * 0.07; y += vm.kick * 0.006;
    if (P.rl > 0) { const t = 1 - P.rl / W.reload, k = Math.sin(Math.PI * clamp(t, 0, 1)); y -= k * 0.2; rx += k * 0.55; rz -= k * 0.25; x += k * 0.05; }
    if (P.sw > 0) { const k = P.sw / 0.4; y -= k * 0.3; rx += k * 0.5; }
    if (P.hurtT > 0) y -= 0.01;
    const cm = M4.trs(R.cam.pos[0], R.cam.pos[1], R.cam.pos[2], -cs.pitch, cs.yaw, 0, 1, 1, 1);
    const wl = M4.mul(cm, M4.trs(x, y, z, rx, ry, rz, sc, sc, sc));
    R.draw(Models.weapon(g.t, true), wl, { spec: 0.8, gloss: 40, recv: 0, tint: [1.05, 1.05, 1.05] });
    if (P.fl > 0) { const m = M4.pt(wl, 0, .01, W.muzzle + .04); R.spark(true, m[0], m[1], m[2], .26, 1, .8, .4, 1); R.spark(true, m[0], m[1], m[2], .1, 1, 1, .85, 1); R.flushParticles(vp); }
  },
  I: M4.id(),
  draw() {
    if (!G.map) return; const cs = this.cameraState(), P = G.player;
    R.setCamera(cs.pos, cs.yaw, cs.pitch, cs.fov, this.w / this.h, 0.1, Settings.v.view + 70);
    if (R.cfg.shadow) { R.setLight([cs.pos[0], 0, cs.pos[2]], Settings.v.shadow >= 3 ? 52 : 42); R.beginShadow(); this.drawWorld(true); R.endShadow(); } else R.setLight([cs.pos[0], 0, cs.pos[2]], 40);
    R.beginMain(this.w, this.h); this.drawWorld(false);
    Combat.draw(); this.zoneFx(); R.flushParticles(); this.viewmodel(cs);
  }
};

const Perf = {
  ft: new Float32Array(120), n: 0, fps: 60, low: 60, ms: 16, acc: 0, aT: 0, slow: 0, fast: 0,
  sample(ms) {
    this.ft[this.n++ % 120] = ms; this.acc += ms; this.aT += ms;
    if (this.acc >= 500) {
      const c = Math.min(this.n, 120), a = Array.from(this.ft.subarray(0, c)).sort((x, y) => x - y), avg = a.reduce((s, v) => s + v, 0) / c;
      this.ms = avg; this.fps = 1000 / avg; this.low = 1000 / a[Math.min(c - 1, Math.floor(c * 0.99))]; this.acc = 0;
      UI.fpsUpdate(this);
      if (Settings.v.adaptive && G.running) {
        const target = Math.min(Settings.v.fpsCap, 60);
        if (this.fps < target * 0.86) { this.slow++; this.fast = 0; } else if (this.fps > target * 0.96) { this.fast++; this.slow = 0; } else { this.slow = 0; this.fast = 0; }
        if (this.slow >= 2) { Render.setRes(Render.res - 0.06); this.slow = 0; }
        else if (this.fast >= 8 && Render.res < Settings.v.res - 0.01) { Render.setRes(Render.res + 0.03); this.fast = 0; }
      }
    }
  }
};

const Loop = {
  last: 0,
  frame(now) {
    requestAnimationFrame(Loop.frame);
    const cap = Settings.v.fpsCap, minDt = cap >= 240 ? 0 : 1000 / cap - 1.5;
    if (Loop.last && now - Loop.last < minDt) return;
    let dt = Loop.last ? (now - Loop.last) / 1000 : 0.016; Loop.last = now; Perf.sample(dt * 1000); dt = Math.min(dt, 0.1);
    if (G.running && !G.paused) { if (dt > 0.034) { G.update(dt / 2); G.update(dt / 2); } else G.update(dt); Render.draw(); UI.frame(dt); }
    else if (G.map && G.running) Render.draw();
  },
  go() { requestAnimationFrame(Loop.frame); }
};
