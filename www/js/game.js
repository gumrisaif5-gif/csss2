'use strict';
// Game state, modes (tdm / br / dm / gg), physics and rules.
const NAMES = ['Rex', 'Mira', 'Bolt', 'Nova', 'Kane', 'Zed', 'Lyra', 'Orion', 'Vex', 'Juno', 'Atlas', 'Pike', 'Sable', 'Rook', 'Echo', 'Dune', 'Flint', 'Onyx'];
const GG_SEQ = ['shotgun', 'smg', 'rifle', 'pistol', 'sniper'];

const G = {
  ents: [], player: null, map: null, mode: 'tdm', teams: true, running: false, paused: false, over: false, frozen: false, t: 0,
  round: null, zone: null, loot: [], feedT: 0, camT: null, deadT: 0, rec: 0, vm: { kick: 0, bob: 0, adsT: 0, sw: 0, rl: 0 }, shake: 0,

  mkEnt(name, team, isP) {
    return { name, team, isP, x: 0, y: 0, z: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, ar: 0, alive: true, guns: [{ t: 'pistol', mag: 12, res: 48 }], gi: 0,
      cd: 0, rl: 0, sw: 0, fl: 0, kills: 0, deaths: 0, wish: [0, 0], moving: false, air: false, ads: false, walk: 0, deadT: 0, protect: 0, spot: [0, 0], money: 3000, hurtT: 0, lvl: 0, tint: [.9 + Math.random() * .2, .9 + Math.random() * .2, .9 + Math.random() * .2], place: 0 };
  },

  start(mode) {
    Combat.G = this; const S = Settings.v; this.mode = mode; this.teams = mode === 'tdm'; this.over = false; this.paused = false; this.t = 0; this.zone = null; this.loot = [];
    FX.tr.length = FX.sp.length = FX.pf.length = 0;
    if (this.map) { for (const c of this.map.chunks) R.gl.deleteBuffer(c.mesh.b); R.gl.deleteBuffer(this.map.walls.b); R.gl.deleteBuffer(this.map.far.b); }
    this.map = buildMap(mode === 'br' ? 'br' : 'tdm', 1 + Math.floor(Math.random() * 9999)); World.setMap(this.map);
    this.ents = []; const cnt = { tdm: 8, br: 16, dm: 8, gg: 8 }[mode];
    const P = this.player = this.mkEnt(S.name || 'Player', 0, true); this.ents.push(P);
    const nm = NAMES.slice().sort(() => Math.random() - .5);
    for (let i = 1; i < cnt; i++) { const b = this.mkEnt(nm[i], mode === 'tdm' ? (i < 4 ? 0 : 1) : i, false); BotAI.init(b, S.diff); this.ents.push(b); }
    if (!this.teams) for (const e of this.ents) e.team = this.ents.indexOf(e);
    this.feed = []; UI.clearFeed();
    if (mode === 'tdm') { this.round = { n: 0, phase: 'buy', t: 0, score: [0, 0], win: 5 }; this.startRound(); }
    else if (mode === 'br') this.startBR();
    else this.startDM();
    this.running = true; UI.onStart(mode);
  },

  // ---------- spawning ----------
  spawnAt(e, x, z, yaw) { e.x = x; e.z = z; e.y = 0; e.yaw = yaw; e.pitch = 0; e.vy = 0; e.vx = e.vz = 0; e.alive = true; e.hp = 100; e.deadT = 0; e.cd = e.rl = e.sw = 0; e.protect = 0; e.air = false; e.spot = [0, 0]; if (e.ai) { e.ai.t = null; e.ai.goal = null; e.ai.heard = null; e.ai.seen = 9; } },
  freePoint(far) {
    for (let k = 0; k < 40; k++) {
      const h = this.map.half - 4, x = (Math.random() * 2 - 1) * h, z = (Math.random() * 2 - 1) * h;
      if (!World.free(x, z, 1.2)) continue;
      if (far && this.ents.some(o => o.alive && Math.hypot(o.x - x, o.z - z) < far)) continue; return [x, z];
    }
    return [0, this.map.half - 2];
  },
  streetPoint() {
    const m = this.map, s = m.streets;
    for (let k = 0; k < 20; k++) {
      const a = s.length ? s[Math.floor(Math.random() * s.length)] : 0, b = (Math.random() * 2 - 1) * (m.half - 5), x = Math.random() < .5 ? a : b, z = x === a ? b : a;
      if (World.free(x, z, 1)) return [x, z];
    }
    return this.freePoint();
  },
  botGoal(e) {
    if (this.mode === 'br' && this.zone) {
      const z = this.zone, d = Math.hypot(e.x - z.cx, e.z - z.cz);
      if (d > z.r - 10) { for (let k = 0; k < 8; k++) { const a = Math.random() * 6.28, r = Math.random() * z.r * .6, x = z.cx + Math.cos(a) * r, zz = z.cz + Math.sin(a) * r; if (World.free(x, zz, 1)) return [x, zz]; } return [z.cx, z.cz]; }
      if (this.loot.length && (e.guns.length < 2 || Math.random() < .4)) { let best = null, bd = 1e9; for (const l of this.loot) { const dd = Math.hypot(l.x - e.x, l.z - e.z); if (dd < bd && Math.hypot(l.x - z.cx, l.z - z.cz) < z.r - 4) { bd = dd; best = l; } } if (best) return [best.x, best.z]; }
      return this.streetPoint();
    }
    if (this.mode === 'tdm' && Math.random() < .6) { const dir = e.team === 0 ? 1 : -1, x = (Math.random() - .5) * this.map.half, z = dir * (4 + Math.random() * (this.map.half - 8)); if (World.free(x, z, 1)) return [x, z]; }
    return this.streetPoint();
  },
  noise(e, r) { for (const o of this.ents) { if (!o.alive || o === e || !o.ai || (this.teams && o.team === e.team)) continue; if (Math.hypot(o.x - e.x, o.z - e.z) < r && (!o.ai.t || o.ai.seen > 1.5) && Math.random() < .5) { o.ai.heard = [e.x, e.z]; o.ai.hold = 0; } } },

  // ---------- team deathmatch with rounds ----------
  startRound() {
    const R_ = this.round; R_.n++; R_.phase = 'buy'; R_.t = 7; this.frozen = true; this.camT = null;
    const slots = [[], []];
    for (const e of this.ents) {
      const died = !e.alive, s = this.map.spawns[e.team === 0 ? 'A' : 'B'], k = slots[e.team].length; slots[e.team].push(e);
      const sp = s[(k * 2 + 1) % 8]; this.spawnAt(e, sp[0] + (Math.random() - .5), sp[1], sp[2]);
      if (died || e.lostGun) { e.guns = [{ t: 'pistol', mag: 12, res: 48 }]; e.ar = 0; e.lostGun = false; }
      for (const g of e.guns) { const W = WEAPONS[g.t]; g.mag = W.mag; g.res = Math.max(g.res, W.reserve); }
      e.gi = e.guns.length - 1; e.spot = [0, 0];
      if (e.ai) this.botBuy(e);
    }
    UI.banner('الجولة ' + R_.n, 'اشترِ سلاحك — تبدأ بعد لحظات', 2200); UI.showBuy(true);
  },
  botBuy(e) {
    let list = ['rifle', 'smg', 'shotgun', 'sniper', 'rifle', 'rifle']; if (e.guns.length > 1) { if (Math.random() < .7) return; }
    const t = list[Math.floor(Math.random() * list.length)], W = WEAPONS[t];
    if (e.money >= W.price) { e.money -= W.price; e.guns = [e.guns[0], { t, mag: W.mag, res: W.reserve }]; e.gi = 1; } else if (e.money >= WEAPONS.smg.price) { e.money -= 1250; e.guns = [e.guns[0], { t: 'smg', mag: 30, res: 120 }]; e.gi = 1; }
    if (e.money >= 650 && !e.ar) { e.money -= 650; e.ar = 60; }
  },
  buy(t) {
    const p = this.player, W = WEAPONS[t]; if (!this.round || this.round.phase !== 'buy' || !p.alive) return false;
    if (t === 'armor') { if (p.money < 650 || p.ar >= 60) return false; p.money -= 650; p.ar = 60; SND.pick(); return true; }
    if (p.money < W.price) return false; p.money -= W.price; SND.pick();
    if (t === 'pistol') return true;
    p.guns = [p.guns[0], { t, mag: W.mag, res: W.reserve }]; p.gi = 1; p.sw = .4; return true;
  },
  endRound(winner) {
    const R_ = this.round; if (R_.phase === 'end') return; R_.phase = 'end'; R_.t = 4; if (winner >= 0) R_.score[winner]++;
    for (const e of this.ents) if (e.team === winner) e.money = Math.min(9000, e.money + 2600); else e.money = Math.min(9000, e.money + 2000);
    const won = winner === this.player.team;
    UI.banner(winner < 0 ? 'تعادل' : won ? 'فزتم بالجولة' : 'خسرتم الجولة', R_.score[0] + ' - ' + R_.score[1], 2600); won ? SND.win() : SND.lose();
    if (R_.score[winner] >= R_.win && winner >= 0) { R_.phase = 'over'; setTimeout(() => this.finish(won, won ? 'فريقك الفائز!' : 'فاز الفريق الأحمر', R_.score[0] + ' - ' + R_.score[1]), 2400); }
  },
  checkRound() {
    const R_ = this.round; if (!R_ || R_.phase !== 'live') return;
    const a = this.ents.filter(e => e.alive && e.team === 0).length, b = this.ents.filter(e => e.alive && e.team === 1).length;
    if (a === 0 || b === 0) this.endRound(a === 0 && b === 0 ? -1 : a === 0 ? 1 : 0);
  },

  // ---------- free-for-all and gun game ----------
  startDM() {
    this.frozen = false; this.dm = { t: 0, limit: this.mode === 'gg' ? 480 : 300, goal: this.mode === 'gg' ? GG_SEQ.length : 20 };
    for (const e of this.ents) { const p = this.freePoint(25); this.spawnAt(e, p[0], p[1], Math.random() * 6.28); this.giveDM(e); e.protect = 2; }
    UI.banner(this.mode === 'gg' ? 'سباق الأسلحة' : 'قتال جماعي', this.mode === 'gg' ? 'كل قتل يمنحك سلاحاً جديداً' : 'أول من يصل إلى 20 قتلة', 2500);
  },
  giveDM(e) {
    if (this.mode === 'gg') { const t = GG_SEQ[Math.min(e.lvl, GG_SEQ.length - 1)], W = WEAPONS[t]; e.guns = [{ t, mag: W.mag, res: W.reserve * 3 }]; }
    else { e.guns = [{ t: 'pistol', mag: 12, res: 48 }, { t: ['rifle', 'smg', 'shotgun'][Math.floor(Math.random() * 3)], mag: 30, res: 150 }]; }
    for (const g of e.guns) g.mag = WEAPONS[g.t].mag; e.gi = e.guns.length - 1; e.sw = .3; e.hp = 100;
  },

  // ---------- battle royale ----------
  startBR() {
    this.frozen = false; const h = this.map.half;
    for (const e of this.ents) { const p = this.freePoint(42); this.spawnAt(e, p[0], p[1], Math.random() * 6.28); e.guns = [{ t: 'pistol', mag: 12, res: 24 }]; e.protect = 6; e.ar = 0; }
    const kinds = ['gun', 'gun', 'gun', 'ammo', 'med', 'armor'], wt = ['pistol', 'smg', 'smg', 'shotgun', 'shotgun', 'rifle', 'rifle', 'rifle', 'sniper'];
    for (const [x, z] of this.map.loot) { if (!World.free(x, z, .5)) continue; const k = kinds[Math.floor(Math.random() * kinds.length)]; this.loot.push({ kind: k, t: k === 'gun' ? wt[Math.floor(Math.random() * wt.length)] : null, x, z, a: Math.random() * 6 }); }
    const r0 = h * 1.45, st = [r0, h * .95, h * .6, h * .34, h * .14, 3];
    this.zone = { cx: 0, cz: 0, r: r0, st, ph: 0, wait: 45, shr: 0, from: [0, 0, r0], to: [0, 0, r0], dmg: [1.5, 3, 5, 8, 12, 16], shrinking: false, t: 45 };
    UI.banner('باتل رويال', 'اجمع الأسلحة وابقَ داخل الدائرة', 3000);
  },
  zoneUpdate(dt) {
    const Z = this.zone; if (!Z) return; Z.t -= dt;
    if (!Z.shrinking && Z.t <= 0 && Z.ph < Z.st.length - 1) {
      const nr = Z.st[Z.ph + 1], off = Math.max(0, Z.r - nr) * .8, a = Math.random() * 6.28, d = Math.random() * off;
      Z.from = [Z.cx, Z.cz, Z.r]; Z.to = [Z.cx + Math.cos(a) * d, Z.cz + Math.sin(a) * d, nr]; Z.shrinking = true; Z.t = 40 - Z.ph * 4; Z.len = Z.t; UI.banner('الدائرة تضيق!', '', 1800); SND.beep(520);
    } else if (Z.shrinking) {
      const k = 1 - clamp(Z.t / Z.len, 0, 1); Z.cx = lerp(Z.from[0], Z.to[0], k); Z.cz = lerp(Z.from[1], Z.to[1], k); Z.r = lerp(Z.from[2], Z.to[2], k);
      if (Z.t <= 0) { Z.shrinking = false; Z.ph++; Z.t = 30 - Z.ph * 3; }
    }
    for (const e of this.ents) if (e.alive && Math.hypot(e.x - Z.cx, e.z - Z.cz) > Z.r) { e.zt = (e.zt || 0) + dt; e.hp -= Z.dmg[Math.min(Z.ph, 5)] * dt; if (e.isP && Math.floor(e.zt * 2) !== Math.floor((e.zt - dt) * 2)) { SND.hurt(); UI.dmg(0); } if (e.hp <= 0) this.kill(e, null, false, 'zone'); }
  },
  pickup(e) {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i]; if (Math.abs(l.x - e.x) > 1.5 || Math.abs(l.z - e.z) > 1.5 || Math.hypot(l.x - e.x, l.z - e.z) > 1.5) continue;
      if (l.kind === 'med') { if (e.hp >= 100) continue; e.hp = Math.min(100, e.hp + 45); } else if (l.kind === 'armor') { if (e.ar >= 80) continue; e.ar = Math.min(80, e.ar + 50); }
      else if (l.kind === 'ammo') { for (const g of e.guns) g.res += WEAPONS[g.t].mag * 2; }
      else { const have = e.guns.find(g => g.t === l.t); if (have) have.res += WEAPONS[l.t].mag * 2; else { const W = WEAPONS[l.t]; if (e.guns.length >= 3) { const o = e.guns[e.gi]; if (o.t !== 'pistol' || e.guns.length >= 3) { this.loot.push({ kind: 'gun', t: o.t, x: e.x + 1.2, z: e.z + .4, a: 0 }); e.guns.splice(e.gi, 1); } } e.guns.push({ t: l.t, mag: W.mag, res: W.reserve }); e.gi = e.guns.length - 1; e.sw = .35; e.rl = 0; } }
      this.loot.splice(i, 1); if (e.isP) SND.pick();
    }
  },

  // ---------- kills ----------
  kill(v, a, head, wid) {
    if (!v.alive) return; v.alive = false; v.hp = 0; v.deadT = 0.001; v.deaths++; v.rl = 0; v.ads = false;
    if (a && a !== v) { a.kills++; if (a.isP) { SND.kill(); } if (this.teams) a.money = Math.min(9000, a.money + 300); if (this.mode === 'gg') { a.lvl++; if (a.lvl >= GG_SEQ.length) { this.finish(a.isP, a.isP ? 'أنهيت سباق الأسلحة!' : a.name + ' فاز بالسباق', ''); } else this.giveDM(a); } }
    const wn = wid === 'zone' ? '☢' : wid ? WEAPONS[wid].name : '✕'; UI.feed((a ? a.name : 'المنطقة') + '  [' + wn + (head ? ' ★' : '') + ']  ' + v.name, a && a.isP, v.isP);
    if (this.mode === 'br') { v.guns.forEach(g => { if (g.t !== 'pistol') this.loot.push({ kind: 'gun', t: g.t, x: v.x + (Math.random() - .5) * 1.4, z: v.z + (Math.random() - .5) * 1.4, a: 0 }); }); v.place = this.ents.filter(e => e.alive).length + 1; }
    if (v.isP) { this.camT = a && a.alive ? a : null; UI.onDeath(); }
    if (this.mode === 'tdm') this.checkRound();
    else if (this.mode === 'br') { const al = this.ents.filter(e => e.alive); if (al.length === 1) { al[0].place = 1; this.finish(al[0].isP, al[0].isP ? 'فزت بالباتل رويال!' : 'انتهت اللعبة', al[0].isP ? '#1' : '#' + this.player.place); } else if (v.isP) UI.spectate(v.place); }
    else if (this.mode === 'dm' && a && a.kills >= this.dm.goal) this.finish(a.isP, a.isP ? 'فزت بالقتال الجماعي!' : a.name + ' فاز', '');
    if ((this.mode === 'dm' || this.mode === 'gg') && !v.isP) setTimeout(() => this.respawn(v), 2500);
    if ((this.mode === 'dm' || this.mode === 'gg') && v.isP) setTimeout(() => this.respawn(v), 2800);
  },
  respawn(v) { if (this.over || !this.running) return; const p = this.freePoint(25); this.spawnAt(v, p[0], p[1], Math.random() * 6.28); this.giveDM(v); v.protect = 2.2; if (v.isP) { this.camT = null; UI.onRespawn(); } },
  finish(win, title, sub) {
    if (this.over) return; this.over = true; this.frozen = true; win ? SND.win() : SND.lose();
    const p = this.player; UI.endMatch({ win, title, sub, kills: p.kills, deaths: p.deaths, mode: this.mode });
  },

  // ---------- per-frame ----------
  physics(e, dt, wish, speed) {
    const gr = World.groundAt(e.x, e.z, .35, e.y), k = e.air ? 2.5 : 12;
    e.vx += (wish[0] * speed - e.vx) * Math.min(1, k * dt); e.vz += (wish[1] * speed - e.vz) * Math.min(1, k * dt);
    World.move(e, e.vx * dt, e.vz * dt, .36);
    e.moving = Math.hypot(e.vx, e.vz) > 1.2;
    if (e.air || e.y > gr + .001) { e.vy -= 17 * dt; e.y += e.vy * dt; const g2 = World.groundAt(e.x, e.z, .35, e.y + .3); if (e.y <= g2) { e.y = g2; e.vy = 0; e.air = false; } else e.air = true; }
    else { e.y = gr; e.air = false; }
    if (e.moving && !e.air) e.walk += dt * Math.hypot(e.vx, e.vz) * 1.7;
  },
  update(dt) {
    if (!this.running || this.paused) return; this.t += dt;
    const P = this.player, inp = UI.input, S = Settings.v;
    // round timers
    if (this.round) {
      const R_ = this.round; R_.t -= dt;
      if (R_.phase === 'buy' && R_.t <= 0) { R_.phase = 'live'; R_.t = 100; this.frozen = false; UI.showBuy(false); UI.banner('انطلقوا!', '', 900); SND.beep(990); }
      else if (R_.phase === 'live' && R_.t <= 0) { const a = this.ents.filter(e => e.alive && e.team === 0).length, b = this.ents.filter(e => e.alive && e.team === 1).length; this.endRound(a > b ? 0 : 1); }
      else if (R_.phase === 'end' && R_.t <= 0) this.startRound();
    }
    if (this.dm) { this.dm.t += dt; if (this.dm.t >= this.dm.limit && !this.over) { const top = this.ents.slice().sort((a, b) => b.kills - a.kills)[0]; this.finish(top.isP, top.isP ? 'انتهى الوقت — أنت الأول!' : 'انتهى الوقت — ' + top.name + ' الأول', ''); } }
    if (this.mode === 'br') this.zoneUpdate(dt);
    // player
    if (P.alive) {
      const ds = P.ads ? .45 : 1, W = WEAPONS[P.guns[P.gi].t];
      let sx = S.sensX * ds * 0.0032, sy = S.sensY * ds * 0.0032;
      if (S.assist && UI.touch && !this.frozen) { const d = aimDir(P.yaw, P.pitch), o = eyePos(P); for (const v of this.ents) { if (!v.alive || v === P || (this.teams && v.team === P.team)) continue; const dx = v.x - o[0], dy = v.y + 1.3 - o[1], dz = v.z - o[2], l = Math.hypot(dx, dy, dz); if (l < 70 && (dx * d[0] + dy * d[1] + dz * d[2]) / l > .9985) { sx *= .55; sy *= .55; break; } } }
      P.yaw -= inp.dx * sx; P.pitch = clamp(P.pitch - inp.dy * sy * (S.invY ? -1 : 1), -1.45, 1.45); inp.dx = inp.dy = 0;
      P.ads = inp.ads && P.rl <= 0 && P.sw <= 0 && !!W.zoom && !this.frozen;
      const sp = (inp.sprint && !P.ads ? 6.4 : 5.0) * W.speed * (P.ads ? .55 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw);
      const wish = this.frozen ? [0, 0] : [s * inp.mz - c * inp.mx, c * inp.mz + s * inp.mx];
      if (inp.jump && !P.air && !this.frozen) { P.vy = 5.4; P.air = true; P.y += .01; } inp.jump = false;
      this.physics(P, dt, wish, sp);
      if (P.moving && !P.air && this.t - (this.stepT || 0) > (inp.sprint ? .3 : .42)) { this.stepT = this.t; SND.step(); }
      if (inp.reload) { Combat.reload(P); } inp.reload = false;
      if (inp.swap) { this.swap(P, inp.swap); inp.swap = 0; }
      if (inp.slot >= 0) { if (P.guns[inp.slot]) this.swap(P, 0, inp.slot); inp.slot = -1; }
      if (inp.fire && !this.frozen) { const g = P.guns[P.gi], W2 = WEAPONS[g.t]; if (W2.auto || !this._fired) { if (Combat.shoot(P)) { this._fired = true; const k = W2.recoil; this.rec += k; P.pitch += k * (P.ads ? .6 : 1) * (.8 + Math.random() * .4); P.yaw += tri() * k * .35; this.vm.kick = 1; this.shake = Math.min(1, this.shake + W2.recoil * 6); if (S.vib && navigator.vibrate && W2.dmg > 20) navigator.vibrate(8); } } } else this._fired = false;
      if (this.mode === 'br') this.pickup(P);
    } else { this.deadT += dt; }
    // bots
    for (const e of this.ents) {
      if (e.isP) continue;
      if (e.alive) {
        if (!this.frozen) BotAI.update(e, dt); else e.wish = [0, 0];
        const sp = (e.sprint ? 5.2 : 4.0) * WEAPONS[e.guns[e.gi].t].speed * ((e.ai.t && e.ai.seen < 1) ? .8 : 1);
        this.physics(e, dt, e.wish, sp); if (e.jump && !e.air) { e.vy = 5.2; e.air = true; e.y += .01; }
        if (this.mode === 'br') this.pickup(e);
      } else e.deadT += dt;
    }
    for (const e of this.ents) {
      if (e.cd > 0) e.cd -= dt; if (e.fl > 0) e.fl -= dt; if (e.sw > 0) e.sw -= dt; if (e.protect > 0) e.protect -= dt; if (e.hurtT > 0) e.hurtT -= dt;
      if (e.spot[0] > 0) e.spot[0] -= dt; if (e.spot[1] > 0) e.spot[1] -= dt;
      if (e.rl > 0) { e.rl -= dt; if (e.rl <= 0) Combat.finishReload(e); }
      if (e.alive && e.hp < 100 && this.mode === 'dm' && e.hurtT <= 0) e.hp = Math.min(100, e.hp + dt * 4);
    }
    Combat.update(dt); this.rec *= Math.max(0, 1 - dt * 6); this.shake *= Math.max(0, 1 - dt * 9);
    const vm = this.vm; vm.kick *= Math.max(0, 1 - dt * 14); vm.adsT += ((P.ads ? 1 : 0) - vm.adsT) * Math.min(1, dt * 12);
    vm.bob += dt * (P.moving && !P.air ? Math.hypot(P.vx, P.vz) * 1.7 : 0);
  },
  swap(e, dir, idx) { if (e.guns.length < 2 && idx === undefined) return; const n = e.guns.length; e.gi = idx !== undefined ? idx : (e.gi + dir + n) % n; e.sw = .4; e.rl = 0; e.ads = false; if (e.isP) SND.reload && SND.tone(700, .04, .2, 'square'); }
};
