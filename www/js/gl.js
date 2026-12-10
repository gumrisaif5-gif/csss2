'use strict';
// Minimal WebGL1 renderer: lit meshes, shadow map, sky, billboard particles.
const R = {
  gl: null, canvas: null, stats: { draws: 0, tris: 0 },
  cfg: { shadow: 1, shSize: 1024, pcf: 0, fogNear: 40, fogFar: 140 },
  sun: V.norm([0.55, 0.75, -0.35]), sunCol: [1.0, 0.9, 0.74], sky: [0.62, 0.72, 0.95], ground: [0.55, 0.45, 0.34],
  fogCol: [0.87, 0.70, 0.54],
  cam: { pos: [0,0,0], right: [1,0,0], up: [0,1,0], fwd: [0,0,1], fov: 1.2, asp: 1 },
  VP: M4.id(), LVP: M4.id(), fr: null, prog: null, progs: {}, curKey: '',

  init(canvas) {
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) return false;
    this.canvas = canvas;
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    this.buildPrograms();
    this.quad = gl.createBuffer();
    this.pBuf = gl.createBuffer(); this.pData = new Float32Array(4096 * 6 * 9); this.pN = [0, 0];
    this.pAdd = new Float32Array(2048 * 6 * 9); this.pAN = 0;
    this.setShadowSize(this.cfg.shSize);
    return true;
  },

  compile(vs, fs, defs) {
    const gl = this.gl, mk = (t, s) => {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const pre = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, defs + 'precision highp float;\n' + vs));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, defs + pre + fs));
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNrm'); gl.bindAttribLocation(p, 2, 'aCol');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return { p, u: {} };
  },

  buildPrograms() {
    const VS = `attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol;
uniform mat4 uVP, uM, uLVP; varying vec3 vN, vC, vW; varying vec4 vS;
void main(){ vec4 w = uM*vec4(aPos,1.0); vW = w.xyz; vN = mat3(uM)*aNrm; vC = aCol;
 #ifdef SHADOW
 vS = uLVP*w;
 #else
 vS = vec4(0.0);
 #endif
 gl_Position = uVP*w; }`;
    const FS = `varying vec3 vN, vC, vW; varying vec4 vS;
uniform vec3 uSun, uSunCol, uSky, uGround, uCam, uFogC, uEmit, uTint; uniform vec2 uFog; uniform float uFogMax, uSpec, uGloss, uRecv, uTexel;
uniform sampler2D uSh;
float unp(vec4 c){ return c.r + c.g/255.0; }
void main(){
 vec3 n = normalize(vN); float df = max(dot(n,uSun),0.0); float sh = 1.0;
 #ifdef SHADOW
 vec3 sc = vS.xyz/vS.w*0.5+0.5;
 if(sc.x>0.0 && sc.x<1.0 && sc.y>0.0 && sc.y<1.0 && sc.z<1.0){
  float d = sc.z - 0.0035 - (1.0-df)*0.004;
  #ifdef PCF
  sh = 0.0;
  sh += d > unp(texture2D(uSh, sc.xy + vec2(-uTexel,-uTexel))) ? 0.0 : 1.0;
  sh += d > unp(texture2D(uSh, sc.xy + vec2( uTexel,-uTexel))) ? 0.0 : 1.0;
  sh += d > unp(texture2D(uSh, sc.xy + vec2(-uTexel, uTexel))) ? 0.0 : 1.0;
  sh += d > unp(texture2D(uSh, sc.xy + vec2( uTexel, uTexel))) ? 0.0 : 1.0;
  sh *= 0.25;
  #else
  sh = d > unp(texture2D(uSh, sc.xy)) ? 0.0 : 1.0;
  #endif
 }
 sh = mix(1.0, sh, uRecv);
 #endif
 float hm = n.y*0.5+0.5; vec3 amb = mix(uGround, uSky, hm);
 vec3 col = vC*uTint*(amb*0.82 + uSunCol*df*sh*0.95);
 if(uSpec>0.0){ vec3 h = normalize(uSun + normalize(uCam - vW)); col += uSunCol*pow(max(dot(n,h),0.0), uGloss)*uSpec*sh; }
 col += uEmit;
 float d = length(uCam - vW); col = mix(col, uFogC, smoothstep(uFog.x, uFog.y, d)*uFogMax);
 gl_FragColor = vec4(col, 1.0); }`;
    this.progs.flat = this.compile(VS, FS, '');
    this.progs.sh = this.compile(VS, FS, '#define SHADOW\n');
    this.progs.shp = this.compile(VS, FS, '#define SHADOW\n#define PCF\n');
    this.progs.depth = this.compile(
      `attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol; uniform mat4 uVP, uM; varying float vD;
void main(){ gl_Position = uVP*uM*vec4(aPos,1.0); vD = gl_Position.z/gl_Position.w*0.5+0.5; }`,
      `varying float vD; void main(){ float d = clamp(vD,0.0,0.9999); float hi = floor(d*255.0)/255.0; gl_FragColor = vec4(hi, (d-hi)*255.0, 0.0, 1.0); }`, '');
    this.progs.sky = this.compile(
      `attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol; varying vec2 vP; void main(){ vP = aPos.xy; gl_Position = vec4(aPos.xy, 0.9999, 1.0); }`,
      `varying vec2 vP; uniform vec3 uF, uR, uU, uSun, uSunCol; uniform vec2 uT;
void main(){ vec3 r = normalize(uF + uR*vP.x*uT.x + uU*vP.y*uT.y); float h = r.y;
 vec3 top = vec3(0.20,0.34,0.62), mid = vec3(0.93,0.66,0.43), low = vec3(0.96,0.82,0.60);
 vec3 c = mix(low, mid, smoothstep(-0.05, 0.12, h)); c = mix(c, top, smoothstep(0.1, 0.65, h));
 float s = max(dot(r, uSun), 0.0); c += uSunCol*(pow(s, 600.0)*1.2 + pow(s, 12.0)*0.35 + pow(s, 3.0)*0.12);
 gl_FragColor = vec4(c, 1.0); }`, '');
    this.progs.part = this.compile(
      `attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol; uniform mat4 uVP; varying vec2 vU; varying vec4 vC;
void main(){ gl_Position = uVP*vec4(aPos,1.0); vU = aNrm.xy; vC = vec4(aCol, aNrm.z); }`,
      `varying vec2 vU; varying vec4 vC; void main(){ float d = length(vU); float a = clamp(1.0-d, 0.0, 1.0); a = a*a*(3.0-2.0*a); gl_FragColor = vec4(vC.rgb, a*vC.a); }`, '');
  },

  use(key) {
    if (this.curKey === key) return this.prog;
    this.curKey = key; this.prog = this.progs[key]; this.gl.useProgram(this.prog.p); return this.prog;
  },
  U(name) {
    const p = this.prog; let l = p.u[name];
    if (l === undefined) l = p.u[name] = this.gl.getUniformLocation(p.p, name);
    return l;
  },

  setShadowSize(s) {
    const gl = this.gl; this.cfg.shSize = s;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.shTex); gl.deleteRenderbuffer(this.shRb); }
    this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, s, s, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.shRb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.shRb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, s, s);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.shRb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },

  // Build a GPU mesh from a Geo (see geo.js).
  mesh(geo) {
    const gl = this.gl, d = geo.pack(), b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.buf, gl.STATIC_DRAW);
    return { b, n: d.n, c: d.c, r: d.r };
  },

  setCamera(pos, yaw, pitch, fov, asp, near, far) {
    const cp = Math.cos(pitch), f = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
    const right = V.norm(V.cross(f, [0, 1, 0])), up = V.cross(right, f);
    Object.assign(this.cam, { pos, right, up, fwd: f, fov, asp });
    const view = M4.lookAt(pos, V.add(pos, f), [0, 1, 0]);
    this.view = view; this.proj = M4.persp(fov, asp, near || 0.1, far || 260);
    this.VP = M4.mul(this.proj, view); this.fr = M4.frustum(this.VP);
  },

  setLight(focus, ext) {
    const s = this.cfg.shSize, e = ext || 45, L = V.add(focus, V.mul(this.sun, 120));
    const lv = M4.lookAt(L, focus, [0, 1, 0]), lp = M4.ortho(-e, e, -e, e, 1, 260), m = M4.mul(lp, lv);
    const ox = m[12] * s / 2, oy = m[13] * s / 2;
    m[12] += (Math.round(ox) - ox) * 2 / s; m[13] += (Math.round(oy) - oy) * 2 / s;
    this.LVP = m; this.shFocus = focus; this.shExt = e;
  },

  inShadow(x, y, z, r) { const f = this.shFocus, e = this.shExt + r; return Math.abs(x - f[0]) < e && Math.abs(z - f[2]) < e; },

  beginShadow() {
    const gl = this.gl, s = this.cfg.shSize;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, s, s);
    gl.clearColor(1, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.cullFace(gl.FRONT); this.use('depth'); gl.uniformMatrix4fv(this.U('uVP'), false, this.LVP); this.inShadowPass = true;
  },
  endShadow() { const gl = this.gl; gl.cullFace(gl.BACK); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.inShadowPass = false; this.curKey = ''; },

  beginMain(w, h) {
    const gl = this.gl; gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    this.stats.draws = 0; this.stats.tris = 0; this.curKey = '';
    // sky
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const p = this.use('sky'), c = this.cam, t = Math.tan(c.fov / 2);
    gl.uniform3fv(this.U('uF'), c.fwd); gl.uniform3fv(this.U('uR'), c.right); gl.uniform3fv(this.U('uU'), c.up);
    gl.uniform3fv(this.U('uSun'), this.sun); gl.uniform3fv(this.U('uSunCol'), this.sunCol); gl.uniform2f(this.U('uT'), t * c.asp, t);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,0, 1,-1,0, -1,1,0, 1,-1,0, 1,1,0, -1,1,0]), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    this.useLit(this.VP, 1);
  },

  useLit(vp, fogMax) {
    const gl = this.gl, c = this.cfg, key = c.shadow ? (c.pcf ? 'shp' : 'sh') : 'flat';
    this.curKey = ''; this.use(key);
    gl.uniformMatrix4fv(this.U('uVP'), false, vp); gl.uniformMatrix4fv(this.U('uLVP'), false, this.LVP);
    gl.uniform3fv(this.U('uSun'), this.sun); gl.uniform3fv(this.U('uSunCol'), this.sunCol);
    gl.uniform3fv(this.U('uSky'), this.sky); gl.uniform3fv(this.U('uGround'), this.ground);
    gl.uniform3fv(this.U('uCam'), this.cam.pos); gl.uniform3fv(this.U('uFogC'), this.fogCol);
    gl.uniform2f(this.U('uFog'), c.fogNear, c.fogFar); gl.uniform1f(this.U('uFogMax'), fogMax);
    gl.uniform1f(this.U('uTexel'), 1 / c.shSize);
    if (c.shadow) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(this.U('uSh'), 0); }
    gl.uniform3f(this.U('uTint'), 1, 1, 1); gl.uniform3f(this.U('uEmit'), 0, 0, 0);
    gl.uniform1f(this.U('uSpec'), 0); gl.uniform1f(this.U('uGloss'), 30); gl.uniform1f(this.U('uRecv'), 1);
  },

  // material: {spec, gloss, tint:[r,g,b], emit:[r,g,b], recv}
  draw(mesh, M, mat) {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.U('uM'), false, M);
    if (!this.inShadowPass) {
      mat = mat || {};
      gl.uniform1f(this.U('uSpec'), mat.spec || 0); gl.uniform1f(this.U('uGloss'), mat.gloss || 30);
      const t = mat.tint || [1, 1, 1], e = mat.emit || [0, 0, 0];
      gl.uniform3f(this.U('uTint'), t[0], t[1], t[2]); gl.uniform3f(this.U('uEmit'), e[0], e[1], e[2]);
      gl.uniform1f(this.U('uRecv'), mat.recv === undefined ? 1 : mat.recv);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.b);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 12);
    gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 20, 16);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
    this.stats.draws++; this.stats.tris += mesh.n / 3;
  },

  // ---- particles ----
  quadAt(arr, n, x, y, z, rx, ry, rz, ux, uy, uz, r, g, b, a) {
    const c = [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];
    for (let i = 0; i < 6; i++) {
      const [sx, sy] = c[i], o = (n + i) * 9;
      arr[o] = x + rx*sx + ux*sy; arr[o+1] = y + ry*sx + uy*sy; arr[o+2] = z + rz*sx + uz*sy;
      arr[o+3] = sx; arr[o+4] = sy; arr[o+5] = a; arr[o+6] = r; arr[o+7] = g; arr[o+8] = b;
    }
  },
  spark(add, x, y, z, size, r, g, b, a) {
    const c = this.cam, arr = add ? this.pAdd : this.pData, k = add ? 0 : 1, n = this.pN[k];
    if ((n + 6) * 9 > arr.length) return;
    this.quadAt(arr, n, x, y, z, c.right[0]*size, c.right[1]*size, c.right[2]*size, c.up[0]*size, c.up[1]*size, c.up[2]*size, r, g, b, a);
    this.pN[k] += 6;
  },
  beam(x1, y1, z1, x2, y2, z2, w, r, g, b, a) {
    const arr = this.pAdd, n = this.pN[0]; if ((n + 6) * 9 > arr.length) return;
    const dx = x2-x1, dy = y2-y1, dz = z2-z1, c = this.cam.pos, mx = (x1+x2)/2-c[0], my = (y1+y2)/2-c[1], mz = (z1+z2)/2-c[2];
    let s = V.norm(V.cross([dx, dy, dz], [mx, my, mz]));
    const hx = dx/2, hy = dy/2, hz = dz/2, sx = s[0]*w, sy = s[1]*w, sz = s[2]*w;
    const P = [[x1-sx,y1-sy,z1-sz,-1,-1],[x2-sx,y2-sy,z2-sz,1,-1],[x2+sx,y2+sy,z2+sz,1,1],[x1-sx,y1-sy,z1-sz,-1,-1],[x2+sx,y2+sy,z2+sz,1,1],[x1+sx,y1+sy,z1+sz,-1,1]];
    for (let i = 0; i < 6; i++) { const o = (n + i) * 9, p = P[i];
      arr[o]=p[0]; arr[o+1]=p[1]; arr[o+2]=p[2]; arr[o+3]=0; arr[o+4]=(i===0||i===3||i===1)?-0.0+(p[4]>0?0.9:0):(0.0); arr[o+5]=a; arr[o+6]=r; arr[o+7]=g; arr[o+8]=b;
      arr[o+4] = p[4] * 0.9; }
    this.pN[0] += 6; void hx; void hy; void hz;
  },
  flushParticles(vp) {
    const gl = this.gl; this.use('part'); gl.uniformMatrix4fv(this.U('uVP'), false, vp || this.VP);
    gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.enable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pBuf);
    for (let k = 0; k < 2; k++) {
      const n = this.pN[k]; if (!n) continue;
      gl.blendFunc(gl.SRC_ALPHA, k === 0 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.bufferData(gl.ARRAY_BUFFER, (k === 0 ? this.pAdd : this.pData).subarray(0, n * 9), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
      gl.drawArrays(gl.TRIANGLES, 0, n); this.stats.draws++;
      this.pN[k] = 0;
    }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
  }
};
