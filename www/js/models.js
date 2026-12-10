'use strict';
// Procedural models: weapons (with optional first-person hands) and soldiers (split into animated bones).
const Models = {
  cache: {},

  // Weapon in local space, +Z forward, origin near the receiver.
  weapon(type, fp) {
    const key = 'w' + type + (fp ? 'fp' : ''); if (this.cache[key]) return this.cache[key];
    const W = WEAPONS[type], g = new Geo(3), m = W.color, ac = W.accent, dk = 0x15171a, mt = 0x383d45, RX = Math.PI / 2;
    const cylZ = (x, y, z, r1, r2, len, col, seg) => { g.push(); g.move(x, y, z, RX, 0, 0); g.cyl(0, 0, 0, r1, r2, len, col, seg || 10); g.pop(); };
    const bx = (x, y, z, w, h, d, col, rx) => { g.push(); g.move(x, y, z, rx || 0, 0, 0); g.box(0, 0, 0, w, h, d, col); g.pop(); };
    if (type === 'pistol') {
      bx(0, .022, .02, .034, .042, .21, m); bx(0, -.012, 0, .03, .03, .17, 0x1d1f23); cylZ(0, .02, .125, .009, .009, .03, dk);
      bx(0, -.07, -.06, .034, .1, .05, 0x3b2a1c, .2); bx(0, -.04, .02, .01, .02, .06, dk); bx(0, .047, .1, .008, .012, .008, ac); bx(0, .047, -.07, .02, .012, .01, dk);
      bx(0, -.0, .0, .036, .01, .17, ac);
    } else if (type === 'smg') {
      bx(0, 0, 0, .052, .075, .3, m); bx(0, .05, -.02, .03, .02, .3, 0x1d1f23); cylZ(0, .01, .3, .012, .012, .16, dk); bx(0, .005, .2, .06, .06, .14, mt);
      bx(0, -.12, .03, .032, .17, .05, 0x1f2126, -.05); bx(0, -.085, -.07, .04, .1, .05, 0x2a2a2d, .3); bx(0, 0, -.22, .03, .05, .16, mt);
      bx(0, .075, .1, .012, .02, .04, dk); bx(0, .01, .2, .064, .012, .14, ac); bx(.03, .02, .03, .012, .02, .03, dk);
    } else if (type === 'rifle') {
      bx(0, 0, 0, .06, .1, .36, m); bx(0, .06, -.02, .05, .03, .2, 0x1d1f23); bx(0, .063, .1, .034, .014, .66, 0x25282d);
      cylZ(0, .005, .3, .038, .036, .34, mt); for (const z of [.2, .31, .42]) cylZ(0, .005, z, .041, .041, .022, ac);
      cylZ(0, .01, .64, .013, .013, .3, dk); cylZ(0, .01, .81, .022, .02, .075, dk);
      bx(0, .05, .66, .01, .05, .014, dk); bx(0, .045, .55, .03, .025, .04, 0x25282d);
      cylZ(0, .105, .04, .034, .034, .15, 0x0e0f12, 12); cylZ(0, .105, .135, .043, .034, .035, 0x0e0f12, 12);
      bx(0, .105, .156, .05, .05, .004, 0x2a7a8a); bx(0, .075, 0, .02, .035, .03, 0x1d1f23); bx(0, .075, .09, .02, .035, .03, 0x1d1f23);
      bx(0, -.02, -.3, .048, .115, .25, 0x25282d, -.12); bx(0, -.035, -.43, .056, .14, .03, dk, -.12);
      bx(0, -.1, -.12, .042, .12, .055, 0x3a2a1c, .38); bx(0, -.13, .07, .042, .12, .075, 0x1f2126, -.1); bx(0, -.22, .095, .042, .09, .075, 0x1f2126, -.28);
      bx(.032, .03, .02, .012, .02, .03, dk);
    } else if (type === 'shotgun') {
      bx(0, 0, 0, .06, .09, .3, m); cylZ(0, .02, .42, .02, .02, .5, 0x1d1f23, 10); cylZ(0, -.025, .36, .018, .018, .42, mt, 8);
      bx(0, -.04, .3, .056, .05, .15, 0x7a4a26); bx(0, -.02, -.3, .052, .12, .28, 0x7a4a26, -.1); bx(0, -.035, -.45, .058, .15, .03, dk, -.1);
      bx(0, .045, .66, .008, .02, .008, ac); bx(0, -.09, -.12, .04, .1, .05, 0x3a2a1c, .32); cylZ(0, .02, .7, .024, .024, .06, dk);
      for (const z of [.12, .2]) bx(0, .06, z, .02, .018, .03, dk);
    } else { // sniper
      bx(0, 0, 0, .056, .095, .5, m); cylZ(0, .01, .5, .02, .014, .62, 0x15171a, 10); cylZ(0, .01, .84, .02, .02, .08, dk);
      cylZ(0, .115, .05, .04, .04, .3, 0x0e0f12, 14); cylZ(0, .115, .21, .052, .04, .05, 0x0e0f12, 14); cylZ(0, .115, -.1, .045, .04, .06, 0x0e0f12, 14);
      bx(0, .115, .236, .06, .06, .004, 0x2a7a8a); bx(0, .07, .0, .02, .045, .035, dk); bx(0, .07, .14, .02, .045, .035, dk);
      bx(0, -.01, -.34, .055, .13, .32, 0x2b3326, -.08); bx(0, .05, -.36, .05, .035, .2, 0x2b3326, -.08); bx(0, -.035, -.51, .06, .15, .035, dk);
      bx(.05, .02, -.05, .03, .014, .014, dk); bx(.07, .02, -.05, .02, .02, .02, mt); bx(0, -.1, -.17, .04, .1, .05, 0x2b3326, .34); bx(0, -.075, .05, .04, .07, .08, 0x1f2126);
      bx(0, -.03, .45, .05, .04, .22, 0x2b3326);
    }
    if (fp) {
      const gl = 0x1b1d21, sl = 0x4a5a44, gp = W.grip, fr = W.fore;
      g.sph(gp[0], gp[1], gp[2], .036, .048, .042, gl, 6, 8); for (let i = 0; i < 3; i++) g.box(gp[0] + .014, gp[1] + .028 - i * .028, gp[2] + .05, .05, .022, .026, gl);
      g.limb([gp[0], gp[1] - .01, gp[2] - .02], [gp[0] + .1, gp[1] - .36, gp[2] - .5], .036, .056, sl);
      g.sph(fr[0], fr[1], fr[2], .042, .036, .07, gl, 6, 8); for (let i = 0; i < 4; i++) g.sph(fr[0] - .03, fr[1] + .02, fr[2] + .035 + i * .016, .014, .016, .016, gl, 4, 6);
      g.limb([fr[0], fr[1] - .02, fr[2] - .04], [fr[0] - .14, fr[1] - .34, fr[2] - .52], .034, .054, sl);
    }
    return this.cache[key] = R.mesh(g);
  },

  // Soldier bones (team: 0 blue, 1 red, 2 olive). Bone-local origin documented per bone.
  soldier(team) {
    const key = 's' + team; if (this.cache[key]) return this.cache[key];
    const shirt = [0x2f5f9e, 0x9a3328, 0x5d6b3e][team], sk = 0xd9a77e, pants = [0x4a5568, 0x6e5e47, 0x5b5a40][team], vest = 0x2a2c30, dk = 0x1c1d20, helm = [0x2a3a52, 0x343c2c, 0x3b4430][team];
    const body = new Geo(5);
    body.sph(0, .985, 0, .2, .1, .13, 0x2b2822, 6, 8);
    body.cyl(0, 1.26, 0, .17, .2, .46, shirt, 12);
    body.box(0, 1.3, .1, .4, .42, .17, vest); for (const px of [-.11, 0, .11]) body.box(px, 1.17, .2, .09, .13, .05, dk);
    body.box(0, 1.42, .2, .1, .07, .03, 0x8a8d93); body.box(0, 1.3, -.1, .36, .4, .1, 0x2f3236);
    body.sph(-.26, 1.46, 0, .08, .07, .08, vest, 5, 8); body.sph(.26, 1.46, 0, .08, .07, .08, vest, 5, 8);
    body.box(0, 1.28, -.2, .3, .38, .15, 0x30332c); body.cyl(0, 1.52, -.21, .07, .07, .3, 0x3a3d33, 10);
    body.cyl(0, 1.55, 0, .055, .06, .1, sk, 8); body.sph(0, 1.665, .01, .095, .115, .105, sk, 6, 9);
    body.sph(0, 1.72, 0, .14, .115, .15, helm, 7, 11); body.box(0, 1.662, .118, .2, .058, .05, 0x0d1118);
    body.box(0, 1.585, .1, .17, .075, .05, 0x1a1c20); body.box(0, 1.826, 0, .045, .014, .22, 0xc9c3b8); body.box(0, 1.78, .14, .07, .05, .05, 0x1d1f23);
    for (const s of [-1, 1]) { body.box(s * .21, .94, .06, .08, .11, .12, dk); }
    const legs = [];
    for (const s of [-1, 1]) {
      const q = new Geo(6);
      q.limb([s * .11, .95, 0], [s * .115, .52, .06], .1, .08, pants);
      q.limb([s * .115, .52, .06], [s * .12, .1, .08], .075, .055, pants);
      q.sph(s * .115, .52, .07, .075, .075, .075, dk, 5, 7); q.box(s * .12, .06, .15, .13, .12, .3, dk);
      legs.push(this._shift(q, 0, -.95, 0));
    }
    const out = { body: R.mesh(body), legL: R.mesh(legs[0]), legR: R.mesh(legs[1]) };
    return this.cache[key] = out;
  },
  _shift(geo, dx, dy, dz) { const P = geo.P; for (let i = 0; i < P.length; i += 3) { P[i] += dx; P[i + 1] += dy; P[i + 2] += dz; } return geo; },

  // arms + gun of a soldier, local origin = chest (0,1.35,0); gun held low-ready, pointing +Z
  soldierGun(type, team) {
    const key = 'g' + type + team; if (this.cache[key]) return this.cache[key];
    const W = WEAPONS[type], sc = 0.78, sh = [0x2f5f9e, 0x9a3328, 0x5d6b3e][team], gl = 0x1c1d20;
    const hr = [.06, -.115, .2], gp = W.grip, fr = W.fore;
    const off = [hr[0] - gp[0] * sc, hr[1] - gp[1] * sc, hr[2] - gp[2] * sc], hl = [off[0] + fr[0] * sc, off[1] + fr[1] * sc, off[2] + fr[2] * sc];
    const g = new Geo(8);
    g.limb([.26, .1, 0], [.31, -.12, .1], .056, .046, sh); g.limb([.31, -.12, .1], hr, .046, .038, sh);
    g.limb([-.26, .1, 0], [-.31, -.14, .18], .056, .046, sh); g.limb([-.31, -.14, .18], hl, .046, .038, sh);
    g.sph(hr[0], hr[1], hr[2], .045, .045, .045, gl, 5, 7); g.sph(hl[0], hl[1], hl[2], .045, .045, .045, gl, 5, 7);
    g.box(.31, .0, .02, .08, .03, .08, 0xe8e2d6);
    const arms = R.mesh(g), gm = this.weapon(type, false);
    return this.cache[key] = { arms, gun: gm, off, sc };
  }
};
