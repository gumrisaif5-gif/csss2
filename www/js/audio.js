'use strict';
// Synthesized sound effects and a quiet ambient pad (no audio files).
const SND = {
  ctx: null, vol: 0.7, music: 0.3, nb: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.ctx = new A();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      const n = this.ctx.sampleRate, b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
      this.mg = this.ctx.createGain(); this.mg.gain.value = this.music * 0.12; this.mg.connect(this.ctx.destination); this.pad();
    } catch (e) { this.ctx = null; }
  },
  setVol(sfx, mus) { this.vol = sfx; this.music = mus; if (this.mg) this.mg.gain.value = mus * 0.12; },
  pad() {
    const c = this.ctx, ch = [[110, 138.6, 164.8], [98, 123.5, 146.8], [87.3, 110, 130.8], [98, 123.5, 146.8]]; let i = 0;
    const play = () => {
      if (!this.ctx) return; const t = c.currentTime, f = ch[i++ % ch.length];
      for (const hz of f) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = hz; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 2); g.gain.linearRampToValueAtTime(0, t + 6); o.connect(lp); lp.connect(g); g.connect(this.mg); o.start(t); o.stop(t + 6.2); }
      setTimeout(play, 5000);
    }; play();
  },
  noise(dur, freq, q, vol, type, delay, pan) {
    if (!this.ctx || this.vol <= 0) return; const c = this.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(); s.buffer = this.nb;
    const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.3), t + dur); f.Q.value = q || 1;
    const g = c.createGain(); g.gain.setValueAtTime(vol * this.vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    let out = g; if (pan !== undefined && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); out = p; }
    s.connect(f); f.connect(g); out.connect(this.master); s.start(t, Math.random() * 0.5, dur + 0.05);
  },
  tone(freq, dur, vol, type, delay, slide) {
    if (!this.ctx || this.vol <= 0) return; const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    g.gain.setValueAtTime(vol * this.vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  shot(type, dist, pan) {
    const k = clamp(1 - dist / 90, 0.12, 1), v = k;
    if (type === 'pistol') { this.noise(.12, 2400, 1, .5 * v, 'bandpass', 0, pan); this.tone(160, .1, .5 * v, 'triangle', 0, 70); }
    else if (type === 'smg') { this.noise(.09, 3000, 1, .45 * v, 'bandpass', 0, pan); this.tone(190, .07, .35 * v, 'triangle', 0, 80); }
    else if (type === 'rifle') { this.noise(.16, 1800, .8, .6 * v, 'bandpass', 0, pan); this.tone(120, .14, .6 * v, 'triangle', 0, 50); }
    else if (type === 'shotgun') { this.noise(.32, 1200, .6, .8 * v, 'lowpass', 0, pan); this.tone(90, .25, .7 * v, 'triangle', 0, 40); }
    else { this.noise(.5, 900, .5, .9 * v, 'lowpass', 0, pan); this.tone(70, .4, .8 * v, 'sine', 0, 35); this.noise(.3, 2500, 1, .3 * v, 'bandpass', .08, pan); }
  },
  hit() { this.tone(1300, .05, .35, 'square'); this.tone(1900, .05, .25, 'square', .04); },
  head() { this.tone(2000, .09, .4, 'square'); this.tone(2600, .12, .35, 'square', .05); },
  hurt() { this.noise(.18, 400, 1, .6, 'lowpass'); this.tone(110, .2, .4, 'sawtooth', 0, 60); },
  step() { this.noise(.07, 260, 1, .12, 'lowpass'); },
  reload() { this.tone(900, .03, .3, 'square'); this.noise(.05, 1600, 2, .25, 'bandpass', .02); this.tone(500, .05, .3, 'square', .9); this.noise(.06, 2200, 2, .3, 'bandpass', 1.0); },
  empty() { this.tone(500, .04, .25, 'square'); },
  pick() { this.tone(660, .08, .3, 'sine'); this.tone(990, .12, .3, 'sine', .07); },
  beep(f) { this.tone(f || 880, .12, .3, 'sine'); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .22, .35, 'triangle', i * .12)); },
  lose() { [392, 330, 262].forEach((f, i) => this.tone(f, .3, .35, 'triangle', i * .15)); },
  kill() { this.tone(700, .08, .3, 'triangle'); this.tone(1100, .1, .3, 'triangle', .06); }
};
