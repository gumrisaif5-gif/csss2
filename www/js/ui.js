'use strict';
// Menus, settings screen, HUD, minimap, touch/keyboard/mouse input, FPS overlay.
const $ = (id) => document.getElementById(id);
const UI = {
  cfg: null, touch: false, input: { dx: 0, dy: 0, mx: 0, mz: 0, fire: false, ads: false, sprint: false, jump: false, reload: false, swap: 0, slot: -1 },
  kb: { mx: 0, mz: 0, fire: false, ads: false, sprint: false }, stk: { on: false, mx: 0, mz: 0, id: -1, ox: 0, oy: 0 }, btn: {}, look: {}, lastMode: 'tdm', c: {}, frameN: 0, from: 'menu',

  init() {
    this.cfg = Settings.v; this.touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0; document.body.classList.toggle('touch', this.touch);
    this.mm = $('mm').getContext('2d');
    document.querySelectorAll('#modes button').forEach(b => b.onclick = () => this.play(b.dataset.m));
    $('mSet').onclick = () => this.openSettings('menu'); $('mHelp').onclick = () => this.show('help'); $('hBack').onclick = () => this.show('menu');
    $('sBack').onclick = () => this.closeSettings(); $('sReset').onclick = () => { Settings.reset(); this.afterGfx(); this.buildSettings(); };
    $('pauseBtn').onclick = () => this.pause(true); $('pRes').onclick = () => this.pause(false); $('pSet').onclick = () => this.openSettings('pause'); $('pQuit').onclick = () => this.quit();
    $('rAgain').onclick = () => this.play(this.lastMode); $('rMenu').onclick = () => this.quit(); $('specQ').onclick = () => this.quit();
    this.buildSettings(); this.applyLayout(); this.bindInput();
    $('mInfo').textContent = 'جودة الرسوميات: ' + ({ low: 'منخفضة', med: 'متوسطة', high: 'عالية', ultra: 'فائقة' }[this.cfg.detected] || '—') + ' (تم اختيارها تلقائياً حسب جهازك)';
  },
  show(id) { for (const s of ['menu', 'settings', 'help']) $(s).hidden = s !== id; },
  play(mode) {
    this.lastMode = mode; this.cfg.mode = mode; Settings.save(); SND.init(); SND.setVol(this.cfg.sfx, this.cfg.mus);
    for (const s of ['menu', 'settings', 'help', 'pause', 'result']) $(s).hidden = true; $('hud').hidden = false; $('spec').hidden = true;
    Render.setRes(this.cfg.res); Perf.slow = Perf.fast = 0; G.start(mode);
  },
  quit() { G.running = false; G.over = true; for (const s of ['pause', 'result', 'settings', 'help']) $(s).hidden = true; $('hud').hidden = true; $('spec').hidden = true; $('menu').hidden = false; this.releaseLock(); this.input.fire = false; },
  pause(p) { if (!G.running || G.over) return; G.paused = p; $('pause').hidden = !p; if (p) this.releaseLock(); },
  openSettings(from) { this.from = from; this.buildSettings(); this.show('settings'); if (from === 'pause') $('pause').hidden = true; },
  closeSettings() { $('settings').hidden = true; if (this.from === 'pause') $('pause').hidden = false; else $('menu').hidden = false; Settings.save(); },
  releaseLock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { } },

  // ---------- settings ----------
  buildSettings() {
    const S = this.cfg = Settings.v, body = $('sBody'); body.innerHTML = '';
    const mk = (g) => { const d = document.createElement('div'); d.className = 'grp'; d.innerHTML = '<h3>' + g + '</h3>'; body.appendChild(d); return d; };
    const row = (grp, l, sub, ctl) => { const r = document.createElement('div'); r.className = 'set'; const lb = document.createElement('label'); lb.innerHTML = l + (sub ? '<small>' + sub + '</small>' : ''); r.appendChild(lb); r.appendChild(ctl); grp.appendChild(r); return r; };
    const GFX = ['res', 'shadow', 'view', 'particles', 'fpsCap'];
    const set = (k, v) => { S[k] = v; if (GFX.includes(k)) { if (k !== 'fpsCap') S.preset = 'custom'; if (k === 'res') S.lastRes = v; } Settings.save(); this.afterGfx(k); };
    const range = (g, k, l, min, max, step, fmt, sub) => { const w = document.createElement('div'); w.style.cssText = 'display:flex;align-items:center;gap:8px;width:55%'; const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = S[k]; i.style.width = '100%';
      const v = document.createElement('span'); v.className = 'val'; v.textContent = fmt ? fmt(S[k]) : S[k]; i.oninput = () => { const n = parseFloat(i.value); v.textContent = fmt ? fmt(n) : n; set(k, n); }; w.append(i, v); row(g, l, sub, w); };
    const bool = (g, k, l, sub) => { const b = document.createElement('button'); b.className = 'sw' + (S[k] ? ' on' : ''); b.onclick = () => { S[k] = !S[k]; b.classList.toggle('on', S[k]); set(k, S[k]); }; row(g, l, sub, b); };
    const sel = (g, k, l, opts, sub) => { const s = document.createElement('select'); for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = t === undefined ? v : t; if (String(S[k]) === String(v)) o.selected = true; s.appendChild(o); }
      s.onchange = () => { const v = isNaN(+s.value) ? s.value : +s.value; set(k, v); }; row(g, l, sub, s); };
    let g = mk('الرسوميات');
    const seg = document.createElement('div'); seg.className = 'seg';
    for (const [p, t] of [['auto', 'تلقائي'], ['low', 'منخفض'], ['med', 'متوسط'], ['high', 'عالٍ'], ['ultra', 'فائق']]) { const b = document.createElement('button'); b.textContent = t; if (S.preset === p) b.className = 'on'; b.onclick = () => { Settings.setPreset(p); this.afterGfx(); this.buildSettings(); }; seg.appendChild(b); }
    row(g, 'مستوى الجودة', 'التلقائي يختار الأنسب لجهازك', seg);
    range(g, 'res', 'دقة العرض', 0.4, 1, 0.05, v => Math.round(v * 100) + '%', 'أقل = فريمات أعلى');
    bool(g, 'adaptive', 'دقة تلقائية', 'تخفض الدقة مؤقتاً عند هبوط الفريمات وتعيدها بعد ذلك');
    sel(g, 'shadow', 'الظلال', [[0, 'إيقاف'], [1, 'منخفضة'], [2, 'متوسطة'], [3, 'عالية']]);
    sel(g, 'view', 'مدى الرؤية', [[90, 'قريب'], [120, 'متوسط'], [150, 'بعيد'], [190, 'أبعد']]);
    sel(g, 'particles', 'المؤثرات', [[0, 'قليلة'], [1, 'عادية'], [2, 'كثيرة']]);
    range(g, 'fov', 'زاوية الرؤية', 55, 100, 1, v => v + '°');
    g = mk('الأداء');
    sel(g, 'fpsCap', 'الحد الأقصى للفريمات', [[30, '30'], [45, '45'], [60, '60'], [90, '90'], [120, '120'], [240, 'غير محدود']], 'خفّضه لتوفير البطارية وتقليل السخونة');
    sel(g, 'fps', 'عداد الفريمات', [['off', 'مخفي'], ['simple', 'بسيط'], ['full', 'مفصل (FPS وزمن الإطار والدقة)']]);
    g = mk('التحكم');
    range(g, 'sensX', 'حساسية أفقية', 0.3, 3, 0.05, v => v.toFixed(2)); range(g, 'sensY', 'حساسية عمودية', 0.3, 3, 0.05, v => v.toFixed(2));
    bool(g, 'invY', 'عكس المحور العمودي'); bool(g, 'assist', 'مساعدة التصويب', 'تبطئ الحساسية قليلاً عند مرور المؤشر على عدو');
    range(g, 'stick', 'حجم عصا الحركة', 0.7, 1.5, 0.05, v => v.toFixed(2)); range(g, 'fire', 'حجم الأزرار', 0.7, 1.5, 0.05, v => v.toFixed(2)); range(g, 'hud', 'حجم الواجهة', 0.8, 1.4, 0.05, v => v.toFixed(2));
    bool(g, 'lefty', 'تخطيط لليد اليسرى', 'تبديل مكان الأزرار والعصا'); bool(g, 'vib', 'الاهتزاز');
    g = mk('الصوت'); range(g, 'sfx', 'المؤثرات الصوتية', 0, 1, 0.05, v => Math.round(v * 100) + '%'); range(g, 'mus', 'الموسيقى', 0, 1, 0.05, v => Math.round(v * 100) + '%');
    g = mk('اللعب'); sel(g, 'diff', 'صعوبة البوتات', [[0, 'سهل'], [1, 'متوسط'], [2, 'صعب']]);
    const ti = document.createElement('input'); ti.type = 'text'; ti.value = S.name; ti.maxLength = 12; ti.style.width = '140px'; ti.oninput = () => { S.name = ti.value || 'Player'; Settings.save(); }; row(g, 'اسمك', '', ti);
  },
  afterGfx() { Settings.apply(); this.cfg = Settings.v; Render.setRes(Settings.v.res); this.applyLayout(); },
  applyLayout() {
    const S = Settings.v; document.documentElement.style.fontSize = (16 * S.hud) + 'px'; document.body.classList.toggle('lefty', !!S.lefty);
    document.body.style.setProperty('--fs', S.stick); document.body.style.setProperty('--fb', S.fire);
    $('fps').hidden = S.fps === 'off';
  },

  // ---------- input ----------
  bindInput() {
    const I = this.input, press = (e, v) => { const a = e.target.dataset.a; if (!a) return; e.preventDefault(); };
    document.querySelectorAll('#ctl .tb2').forEach(b => {
      const a = b.dataset.a;
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.btn[a] = e.pointerId; if (a === 'jump') I.jump = true; if (a === 'reload') I.reload = true; if (a === 'swap') I.swap = 1; if (a === 'fire') { I.fire = true; this.look[e.pointerId] = { x: e.clientX, y: e.clientY, f: true }; } if (a === 'ads') I.ads = !I.ads; });
      b.addEventListener('pointermove', e => { const l = this.look[e.pointerId]; if (l && l.f) { I.dx += (e.clientX - l.x) * 1.3; I.dy += (e.clientY - l.y) * 1.3; l.x = e.clientX; l.y = e.clientY; } });
      const up = e => { if (a === 'fire') { I.fire = false; delete this.look[e.pointerId]; } delete this.btn[a]; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    const playing = () => G.running && !G.paused && !G.over;
    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || !playing()) return; const t = e.target; if (t.closest && t.closest('button,#buy,#spec,select,input')) return;
      const left = (e.clientX < window.innerWidth * 0.45) !== !!Settings.v.lefty;
      if (left && !this.stk.on) { Object.assign(this.stk, { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY }); const sb = $('stickBase'); sb.style.left = e.clientX + 'px'; sb.style.top = e.clientY + 'px'; sb.classList.add('on'); sb.firstElementChild.style.transform = ''; }
      else if (!left) this.look[e.pointerId] = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') return;
      if (this.stk.on && e.pointerId === this.stk.id) {
        const R_ = 60 * Settings.v.stick; let dx = e.clientX - this.stk.ox, dy = e.clientY - this.stk.oy; const m = Math.hypot(dx, dy);
        if (m > R_) { dx *= R_ / m; dy *= R_ / m; } this.stk.mx = dx / R_; this.stk.mz = -dy / R_; $('stickBase').firstElementChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      } else { const l = this.look[e.pointerId]; if (l && !l.f) { I.dx += (e.clientX - l.x) * 1.3; I.dy += (e.clientY - l.y) * 1.3; l.x = e.clientX; l.y = e.clientY; } }
    });
    const end = e => { if (this.stk.on && e.pointerId === this.stk.id) { this.stk.on = false; this.stk.mx = this.stk.mz = 0; $('stickBase').classList.remove('on'); } if (this.look[e.pointerId] && !this.look[e.pointerId].f) delete this.look[e.pointerId]; };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    // desktop
    const K = this.kb;
    window.addEventListener('keydown', e => {
      if (e.repeat || !playing()) { if (e.code === 'Escape' && G.running && !G.over) this.pause(!G.paused); return; }
      const c = e.code; if (c === 'KeyW' || c === 'ArrowUp') K.w = 1; if (c === 'KeyS' || c === 'ArrowDown') K.s = 1; if (c === 'KeyA' || c === 'ArrowLeft') K.a = 1; if (c === 'KeyD' || c === 'ArrowRight') K.d = 1;
      if (c === 'ShiftLeft') K.sprint = true; if (c === 'Space') { I.jump = true; e.preventDefault(); } if (c === 'KeyR') I.reload = true; if (c === 'KeyQ') I.swap = -1; if (c === 'KeyE') I.swap = 1;
      if (c === 'Digit1') I.slot = 0; if (c === 'Digit2') I.slot = 1; if (c === 'Digit3') I.slot = 2; if (c === 'Escape') this.pause(true);
    });
    window.addEventListener('keyup', e => { const c = e.code; if (c === 'KeyW' || c === 'ArrowUp') K.w = 0; if (c === 'KeyS' || c === 'ArrowDown') K.s = 0; if (c === 'KeyA' || c === 'ArrowLeft') K.a = 0; if (c === 'KeyD' || c === 'ArrowRight') K.d = 0; if (c === 'ShiftLeft') K.sprint = false; });
    window.addEventListener('mousedown', e => { if (!playing() || this.touch && !('pointerLockElement' in document && document.pointerLockElement)) return; if (e.target.closest('button,#buy,select,input')) return;
      if (!document.pointerLockElement) { try { Render.canvas.requestPointerLock(); } catch (x) { } return; } if (e.button === 0) K.fire = true; if (e.button === 2) K.ads = true; });
    window.addEventListener('mouseup', e => { if (e.button === 0) K.fire = false; if (e.button === 2) K.ads = false; });
    window.addEventListener('mousemove', e => { if (document.pointerLockElement && playing()) { I.dx += e.movementX; I.dy += e.movementY; } });
    window.addEventListener('wheel', e => { if (playing()) I.swap = e.deltaY > 0 ? 1 : -1; }, { passive: true });
    window.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.running && !G.over) this.pause(true); });
  },
  mergeInput() {
    const I = this.input, K = this.kb, S = this.stk, kmx = (K.d ? 1 : 0) - (K.a ? 1 : 0), kmz = (K.w ? 1 : 0) - (K.s ? 1 : 0), kl = Math.hypot(kmx, kmz) || 1;
    if (S.on) { I.mx = S.mx; I.mz = S.mz; I.sprint = Math.hypot(S.mx, S.mz) > 0.93; } else { I.mx = kmx / kl; I.mz = kmz / kl; I.sprint = !!K.sprint; }
    if (K.fire) I.fire = true; else if (!this.btn.fire) I.fire = false; if (!this.touch) I.ads = K.ads;
  },

  // ---------- HUD ----------
  clearFeed() { $('feed').innerHTML = ''; },
  feed(t, me, dead) { const d = document.createElement('div'); d.textContent = t; if (me) d.className = 'me'; if (dead) d.classList.add('dead'); $('feed').appendChild(d); while ($('feed').children.length > 5) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 5500); },
  banner(t, s, ms) { const b = $('banner'); b.firstElementChild.textContent = t; b.lastElementChild.textContent = s || ''; b.classList.add('on'); clearTimeout(this._bt); this._bt = setTimeout(() => b.classList.remove('on'), ms || 2000); },
  hitMark(head, kill) { const h = $('hitm'); h.className = 'on' + (kill || head ? ' k' : ''); setTimeout(() => h.className = '', 90); },
  dmg() { const d = $('dmg'); d.className = 'on'; setTimeout(() => d.className = '', 80); },
  showBuy(v) { $('buy').hidden = !v; if (v) this.buildBuy(); },
  buildBuy() {
    const L = $('buyList'); L.innerHTML = ''; const P = G.player;
    for (const t of ['rifle', 'smg', 'shotgun', 'sniper']) { const W = WEAPONS[t], b = document.createElement('button'); b.innerHTML = W.ar + '<small>$' + W.price + '</small>'; b.dataset.t = t; b.onclick = () => { if (G.buy(t)) this.buildBuy(); }; L.appendChild(b); }
    const a = document.createElement('button'); a.innerHTML = 'درع<small>$650</small>'; a.dataset.t = 'armor'; a.onclick = () => { if (G.buy('armor')) this.buildBuy(); }; L.appendChild(a);
    for (const b of L.children) { const t = b.dataset.t, price = t === 'armor' ? 650 : WEAPONS[t].price; if (P.money < price) b.classList.add('dis'); if (t === 'armor' ? P.ar >= 60 : P.guns.some(g => g.t === t)) b.classList.add('own'); }
    $('buyMoney').textContent = '$' + P.money;
  },
  onStart(mode) {
    this.c = {}; $('money').hidden = mode !== 'tdm'; $('zoneInfo').hidden = mode !== 'br'; $('sA').hidden = $('sB').hidden = mode !== 'tdm'; this.applyLayout();
    this.mmCols = null; this.input.fire = false; this.input.ads = false; this.stk.on = false; this.btn = {}; this.look = {};
  },
  onDeath() { SND.lose && SND.tone(160, .5, .4, 'sawtooth', 0, 50); if (G.mode === 'dm' || G.mode === 'gg') this.banner('تم إقصاؤك', 'ستعود خلال لحظات', 2500); else if (G.mode === 'tdm') this.banner('تم إقصاؤك', 'ستعود في الجولة التالية', 3000); },
  onRespawn() { this.banner('عدت!', '', 800); },
  spectate(place) { $('specT').textContent = 'انتهت لعبتك — المركز #' + place; $('spec').hidden = false; },
  endMatch(r) {
    $('hud').hidden = true; $('spec').hidden = true; $('result').hidden = false; this.releaseLock(); this.input.fire = false;
    $('rT').textContent = r.title; $('rS').textContent = r.sub || ''; $('rK').textContent = 'القتلى: ' + r.kills + '  ·  الوفيات: ' + r.deaths; $('rT').style.color = r.win ? '#7be08a' : '#e0584a';
  },
  fpsUpdate(p) {
    const S = Settings.v, el = $('fps'); if (S.fps === 'off') return;
    el.textContent = S.fps === 'simple' ? Math.round(p.fps) + ' FPS' : Math.round(p.fps) + ' FPS  |  1% ' + Math.round(p.low) + '  |  ' + p.ms.toFixed(1) + ' ms\nRES ' + Math.round(Render.res * 100) + '%  |  ' + R.stats.draws + ' draw  |  ' + Math.round(R.stats.tris / 1000) + 'k tri\n' + (S.preset === 'auto' ? 'auto(' + (S.detected || '') + ')' : S.preset) + '  |  cap ' + (S.fpsCap >= 240 ? '∞' : S.fpsCap);
    el.style.color = p.fps >= 55 ? '#9ff0a8' : p.fps >= 35 ? '#ffe08a' : '#ff8f80';
  },
  set(id, v) { if (this.c[id] !== v) { this.c[id] = v; $(id).textContent = v; } },
  frame(dt) {
    this.mergeInput(); this.frameN++; const P = G.player, g = P.guns[P.gi], W = WEAPONS[g.t], c = this.c;
    const hp = Math.max(0, Math.ceil(P.hp)); if (c.hp !== hp) { c.hp = hp; $('hpt').textContent = hp; $('hpb').style.width = hp + '%'; }
    if (c.ar !== Math.ceil(P.ar)) { c.ar = Math.ceil(P.ar); $('art').textContent = c.ar; $('arb').style.width = Math.min(100, P.ar) + '%'; }
    this.set('am', g.mag); this.set('ar', '/ ' + g.res); this.set('wn', W.ar);
    const sl = P.guns.map((q, i) => (i + 1) + '·' + WEAPONS[q.t].name + (i === P.gi ? '*' : '')).join('|'); if (c.sl !== sl) { c.sl = sl; $('slots').innerHTML = P.guns.map((q, i) => '<span class="' + (i === P.gi ? 'on' : '') + '">' + WEAPONS[q.t].name + '</span>').join(''); }
    const rb = $('rlbar'); rb.style.display = P.rl > 0 ? 'block' : 'none'; if (P.rl > 0) rb.firstElementChild.style.width = (100 - P.rl / W.reload * 100) + '%';
    const sc = G.vm.adsT > 0.85 && W.zoom >= 3 && P.alive; if (c.sc !== sc) { c.sc = sc; $('scope').classList.toggle('on', sc); document.querySelector('#cross').style.display = sc ? 'none' : ''; }
    const fm = (t) => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    if (G.mode === 'tdm' && G.round) { const R_ = G.round; this.set('sA', R_.score[0]); this.set('sB', R_.score[1]); this.set('tim', fm(R_.t)); this.set('sub', 'الجولة ' + R_.n + '  ·  ' + G.ents.filter(e => e.team === 0 && e.alive).length + ' ضد ' + G.ents.filter(e => e.team === 1 && e.alive).length); this.set('money', '$' + P.money); if (!$('buy').hidden && this.frameN % 10 === 0) this.buildBuy(); }
    else if (G.mode === 'br') { this.set('tim', String(G.ents.filter(e => e.alive).length) + ' 👥'); this.set('sub', 'القتلى ' + P.kills); const Z = G.zone; this.set('zoneInfo', (Z.shrinking ? 'تضيق: ' : 'ضيق بعد: ') + fm(Z.t) + (Math.hypot(P.x - Z.cx, P.z - Z.cz) > Z.r ? ' ⚠ خارج الدائرة' : '')); }
    else if (G.dm) { this.set('tim', fm(G.dm.limit - G.dm.t)); this.set('sub', G.mode === 'gg' ? 'المستوى ' + Math.min(P.lvl + 1, GG_SEQ.length) + '/' + GG_SEQ.length : 'قتلاك ' + P.kills + ' / ' + G.dm.goal); }
    if (this.frameN % 3 === 0) this.minimap();
  },
  minimap() {
    const m = this.mm, P = G.player, cx = 150, k = 150 / 58, s = Math.sin(P.yaw), co = Math.cos(P.yaw); m.clearRect(0, 0, 300, 300);
    const tr = (x, z) => { const dx = x - P.x, dz = z - P.z; return [cx + (-co * dx + s * dz) * k, cx - (s * dx + co * dz) * k]; };
    m.save(); m.beginPath(); m.arc(cx, cx, 148, 0, 7); m.clip();
    m.fillStyle = 'rgba(30,38,52,.9)'; m.fillRect(0, 0, 300, 300);
    if (G.zone) { m.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * 6.2832, p = tr(G.zone.cx + Math.cos(a) * G.zone.r, G.zone.cz + Math.sin(a) * G.zone.r); i ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1]); } m.strokeStyle = '#4aa8ff'; m.lineWidth = 4; m.stroke(); }
    m.fillStyle = '#6a7a96'; for (const c of World.near(P.x, P.z, 62, World._t2 || (World._t2 = []))) { if (c.top < .8) continue; const q = [tr(c.x0, c.z0), tr(c.x1, c.z0), tr(c.x1, c.z1), tr(c.x0, c.z1)]; m.beginPath(); q.forEach((p, i) => i ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1])); m.fill(); }
    for (const l of G.loot) { if (Math.abs(l.x - P.x) > 55 || Math.abs(l.z - P.z) > 55) continue; const p = tr(l.x, l.z); m.fillStyle = l.kind === 'gun' ? '#ffd24a' : '#9ae88a'; m.fillRect(p[0] - 3, p[1] - 3, 6, 6); }
    for (const e of G.ents) { if (!e.alive || e === P) continue; let col = null;
      if (G.teams) { if (e.team === P.team) col = '#4a8ee0'; else if (e.spot[P.team] > 0) col = '#e0584a'; }
      else if (Math.hypot(e.x - P.x, e.z - P.z) < 18 && e.moving) col = '#e0584a';
      if (!col) continue; const p = tr(e.x, e.z); m.fillStyle = col; m.beginPath(); m.arc(p[0], p[1], 8, 0, 7); m.fill(); }
    m.restore(); m.fillStyle = '#fff'; m.beginPath(); m.moveTo(cx, cx - 14); m.lineTo(cx - 9, cx + 9); m.lineTo(cx + 9, cx + 9); m.fill();
  }
};

// ---------- boot ----------
window.addEventListener('error', e => { const el = document.getElementById('err'); el.hidden = false; el.textContent += (e.message || e) + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno + '\n'; });
window.addEventListener('load', () => {
  Settings.load();
  if (!Render.init($('gl'))) { $('mInfo').textContent = 'هذا الجهاز لا يدعم WebGL.'; return; }
  Render.res = Settings.v.res; Render.resize(); Settings.apply(); UI.init(); Loop.go(); window.G = G;
});
