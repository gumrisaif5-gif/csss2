'use strict';
// Persistent settings, quality presets, and automatic first-run quality detection.
const PRESETS = {
  low:   { res: 0.55, shadow: 0, view: 90,  particles: 0, fpsCap: 60 },
  med:   { res: 0.75, shadow: 1, view: 120, particles: 1, fpsCap: 60 },
  high:  { res: 0.9,  shadow: 2, view: 150, particles: 2, fpsCap: 60 },
  ultra: { res: 1.0,  shadow: 3, view: 190, particles: 2, fpsCap: 90 }
};
const DEFAULTS = {
  preset: 'auto', res: 0.8, adaptive: true, fpsCap: 60, shadow: 1, view: 120, particles: 1, fov: 80,
  sensX: 1, sensY: 1, invY: false, assist: true, stick: 1, fire: 1, hud: 1, lefty: false, vib: true, sfx: 0.7, mus: 0.3,
  fps: 'simple', diff: 1, mode: 'tdm', name: 'Player', lastRes: 0.8
};
const Settings = {
  v: Object.assign({}, DEFAULTS),
  load() {
    try { const s = JSON.parse(localStorage.getItem('sh_cfg') || 'null'); if (s) Object.assign(this.v, s); else this.v.preset = 'auto'; } catch (e) { }
    if (this.v.preset === 'auto') this.autoDetect();
    return this.v;
  },
  save() { try { localStorage.setItem('sh_cfg', JSON.stringify(this.v)); } catch (e) { } },
  autoDetect() {
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4, dpr = window.devicePixelRatio || 1;
    let p = 'med'; if (cores <= 4 || mem <= 2) p = 'low'; else if (cores >= 8 && mem >= 6 && dpr <= 3) p = 'high';
    Object.assign(this.v, PRESETS[p]); this.v.detected = p;
  },
  setPreset(p) { this.v.preset = p; if (p === 'auto') this.autoDetect(); else Object.assign(this.v, PRESETS[p]); this.v.lastRes = this.v.res; this.save(); },
  reset() { this.v = Object.assign({}, DEFAULTS); this.autoDetect(); this.save(); },
  // push gfx related values into the renderer
  apply() {
    const v = this.v, sz = [0, 1024, 1024, 2048][v.shadow];
    R.cfg.shadow = v.shadow > 0 ? 1 : 0; R.cfg.pcf = v.shadow >= 2 ? 1 : 0; if (sz && sz !== R.cfg.shSize) R.setShadowSize(sz);
    R.cfg.fogFar = v.view; R.cfg.fogNear = v.view * 0.35; SND.setVol(v.sfx, v.mus);
  }
};
