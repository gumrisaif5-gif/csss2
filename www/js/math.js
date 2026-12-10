'use strict';
// Small math helpers: column-major 4x4 matrices, vectors, seeded RNG.
const M4 = {
  id() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); },
  mul(a, b, o) {
    o = o || new Float32Array(16);
    const r = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      r[i*4+j] = a[j]*b[i*4] + a[4+j]*b[i*4+1] + a[8+j]*b[i*4+2] + a[12+j]*b[i*4+3];
    }
    o.set(r); return o;
  },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t/asp,0,0,0, 0,t,0,0, 0,0,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]);
  },
  ortho(l, r, b, t, n, f) {
    return new Float32Array([2/(r-l),0,0,0, 0,2/(t-b),0,0, 0,0,-2/(f-n),0, -(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1]);
  },
  lookAt(e, c, u) {
    let z = V.norm(V.sub(e, c)), x = V.norm(V.cross(u, z)), y = V.cross(z, x);
    return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
      -V.dot(x,e), -V.dot(y,e), -V.dot(z,e), 1]);
  },
  // T * Ry * Rx * Rz * S
  trs(px, py, pz, rx, ry, rz, sx, sy, sz) {
    sx = sx === undefined ? 1 : sx; sy = sy === undefined ? sx : sy; sz = sz === undefined ? sx : sz;
    const cx = Math.cos(rx||0), sxn = Math.sin(rx||0), cy = Math.cos(ry||0), syn = Math.sin(ry||0), cz = Math.cos(rz||0), szn = Math.sin(rz||0);
    // Rz
    const a00 = cz, a01 = -szn, a10 = szn, a11 = cz;
    // Rx*Rz
    const b = [a00, a10*cx - 0, a10*sxn, a01, a11*cx, a11*sxn, 0, -sxn, cx];
    // columns of Rx*Rz: col0=(a00, a10*cx, a10*sxn) col1=(a01, a11*cx, a11*sxn) col2=(0,-sxn,cx)
    // Ry * (Rx*Rz)
    const c0 = [cy*b[0] + syn*b[2], b[1], -syn*b[0] + cy*b[2]];
    const c1 = [cy*b[3] + syn*b[5], b[4], -syn*b[3] + cy*b[5]];
    const c2 = [cy*b[6] + syn*b[8], b[7], -syn*b[6] + cy*b[8]];
    return new Float32Array([c0[0]*sx,c0[1]*sx,c0[2]*sx,0, c1[0]*sy,c1[1]*sy,c1[2]*sy,0, c2[0]*sz,c2[1]*sz,c2[2]*sz,0, px,py,pz,1]);
  },
  pt(m, x, y, z) {
    return [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14]];
  },
  dir(m, x, y, z) {
    return [m[0]*x+m[4]*y+m[8]*z, m[1]*x+m[5]*y+m[9]*z, m[2]*x+m[6]*y+m[10]*z];
  },
  frustum(m) {
    const p = [], r = (a, s) => [m[3]+s*m[a], m[7]+s*m[a+4], m[11]+s*m[a+8], m[15]+s*m[a+12]];
    for (const [a, s] of [[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]) {
      const q = r(a, s), l = Math.hypot(q[0], q[1], q[2]) || 1;
      p.push([q[0]/l, q[1]/l, q[2]/l, q[3]/l]);
    }
    return p;
  },
  inSphere(fr, x, y, z, rad) {
    for (const p of fr) if (p[0]*x + p[1]*y + p[2]*z + p[3] < -rad) return false;
    return true;
  }
};
const V = {
  sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
  add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]],
  mul: (a, k) => [a[0]*k, a[1]*k, a[2]*k],
  dot: (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; }
};
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (b - a) % (Math.PI*2); if (d > Math.PI) d -= Math.PI*2; if (d < -Math.PI) d += Math.PI*2; return d; };
