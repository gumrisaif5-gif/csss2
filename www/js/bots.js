'use strict';
// Simple but lively bot AI: spot, engage with strafing, burst fire, wander toward goals.
const BotAI = {
  D: [{ react: .75, err: .05, turn: 3.0, sight: 45, burst: .8 }, { react: .45, err: .028, turn: 4.6, sight: 60, burst: .55 }, { react: .22, err: .014, turn: 7, sight: 80, burst: .35 }],
  init(e, diff) {
    e.ai = { d: this.D[clamp(diff, 0, 2)], t: null, seen: 9, react: 0, goal: null, goalT: 0, st: 1, stT: 0, think: Math.random() * .2, stuck: 0, lx: e.x, lz: e.z, burst: 0, pause: 0, hold: 0, last: null, heard: null, lookT: 0, lookYaw: 0 };
    e.spot = [0, 0];
  },
  onHurt(v, a) { const ai = v.ai; if (!a || a === v) return; if (!ai.t || ai.seen > 0.8) { ai.last = [a.x, a.z]; ai.heard = [a.x, a.z]; ai.hold = 0; ai.turnTo = Math.atan2(a.x - v.x, a.z - v.z); } },
  update(e, dt) {
    const G = Combat.G, ai = e.ai, D = ai.d; e.wish = [0, 0]; e.jump = false; e.sprint = false;
    ai.think -= dt; ai.react -= dt; ai.pause -= dt; ai.stT -= dt; ai.goalT -= dt; ai.seen += dt;
    const W = WEAPONS[e.guns[e.gi].t], eye = eyePos(e);
    if (ai.think <= 0) {
      ai.think = 0.16 + Math.random() * 0.08; let best = null, bd = 1e9;
      const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw);
      for (const v of G.ents) {
        if (!v.alive || v === e || (G.teams && v.team === e.team) || v.protect > 0) continue;
        const dx = v.x - e.x, dz = v.z - e.z, d = Math.hypot(dx, dz);
        if (d > D.sight || d >= bd) continue;
        if (d > 7 && (dx * fx + dz * fz) / d < 0.35) continue;
        if (!World.clear(eye, [v.x, v.y + 1.3, v.z])) continue;
        best = v; bd = d;
      }
      if (best) { if (ai.t !== best) ai.react = D.react * (0.8 + Math.random() * 0.5); ai.t = best; ai.seen = 0; ai.last = [best.x, best.z]; best.spot[e.team] = 2; }
      else if (ai.seen > 4) ai.t = null;
    }
    let wx = 0, wz = 0, tyaw = e.yaw, tpitch = 0;
    const engaged = ai.t && ai.t.alive && ai.seen < 1.2;
    if (engaged) {
      const t = ai.t, dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz) || 1; tyaw = Math.atan2(dx, dz);
      tpitch = Math.atan2((t.y + 1.45) - (e.y + 1.5), d);
      const want = { pistol: 14, smg: 11, rifle: 20, shotgun: 6, sniper: 38 }[W.id] || 15, f = d > want + 5 ? 1 : d < want - 5 ? -.8 : 0;
      if (ai.stT <= 0) { ai.st = Math.random() < .5 ? -1 : 1; ai.stT = .5 + Math.random() * 1.2; if (Math.random() < .25) ai.st = 0; }
      const fx = dx / d, fz = dz / d; wx = fx * f + fz * ai.st * .75; wz = fz * f - fx * ai.st * .75;
      const err = Math.abs(angDiff(e.yaw, tyaw));
      if (ai.react <= 0 && err < .1 && ai.pause <= 0) {
        const g = e.guns[e.gi];
        if (g.mag <= 0) Combat.reload(e);
        else if (Combat.shoot(e, D.err * (1 + Math.min(d, 60) / 40) * (e.moving ? 1.4 : 1))) {
          ai.burst++; if ((W.auto && ai.burst >= 3 + Math.floor(Math.random() * 5)) || !W.auto) { ai.burst = 0; ai.pause = D.burst * (W.id === 'sniper' ? 2 : 1) * (0.6 + Math.random()); }
        }
      }
    } else {
      if (e.guns[e.gi].mag < WEAPONS[e.guns[e.gi].t].mag * 0.3) Combat.reload(e);
      const gl = ai.heard && ai.hold <= 0 ? ai.heard : ai.goal;
      if (ai.turnTo !== undefined) { tyaw = ai.turnTo; if (Math.abs(angDiff(e.yaw, tyaw)) < .1) ai.turnTo = undefined; }
      else {
        if (!ai.goal || ai.goalT <= 0 || Math.hypot(ai.goal[0] - e.x, ai.goal[1] - e.z) < 2.5) { ai.goal = G.botGoal(e); ai.goalT = 10 + Math.random() * 6; ai.heard = null; }
        const tg = ai.heard || ai.goal, dx = tg[0] - e.x, dz = tg[1] - e.z, d = Math.hypot(dx, dz) || 1; tyaw = Math.atan2(dx, dz);
        if (ai.heard && d < 3) ai.heard = null;
        wx = dx / d; wz = dz / d; e.sprint = true; void gl;
        if (Math.abs(angDiff(e.yaw, tyaw)) > 1.2) { wx *= .2; wz *= .2; }
      }
    }
    // turn toward desired yaw/pitch
    const dy = angDiff(e.yaw, tyaw), mx = D.turn * dt; e.yaw += clamp(dy, -mx, mx); e.pitch += clamp(tpitch - e.pitch, -mx, mx);
    e.wish = [wx, wz];
    // stuck handling
    const mv = Math.hypot(e.x - ai.lx, e.z - ai.lz); ai.lx = e.x; ai.lz = e.z;
    if (Math.hypot(wx, wz) > .3 && mv < dt * 0.9) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt);
    if (ai.stuck > .5) { e.jump = Math.random() < .5; if (ai.stuck > .9) { ai.goal = G.botGoal(e); ai.goalT = 8; ai.stuck = 0; ai.heard = null; ai.st = -ai.st || 1; ai.stT = 1; } }
  }
};
