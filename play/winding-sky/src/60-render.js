/* =====================================================================
   7. The frame. Order: choose patches, shadows, solids, resolve, water,
   resolve, half-size sky, join, bloom, film.
   ===================================================================== */
const TIERS = {
  high: { map: 1024, noise: 64, tiles: 4, shadow: 2048, samples: 4, vol: .5, steps: [40, 12], split: 2.3, minCell: .9, grass: 1, trees: 1, treeNear: 1, koi: 60, flakes: 1100, dpr: 1.75 },
  mid: { map: 1024, noise: 64, tiles: 4, shadow: 2048, samples: 4, vol: .42, steps: [28, 9], split: 2.0, minCell: 1.2, grass: .55, trees: .8, treeNear: .8, koi: 44, flakes: 800, dpr: 1.35 },
  low: { map: 512, noise: 32, tiles: 4, shadow: 1024, samples: 0, vol: .34, steps: [18, 7], split: 1.7, minCell: 1.8, grass: .28, trees: .5, treeNear: .5, koi: 24, flakes: 420, dpr: 1.1 },
};
let Q = TIERS.high;
const CAM = { p: [0, 0, 1500], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1], fov: 50 * DEG, near: 1, far: 5000, alt: 900 };
const RT = { w: 0, h: 0 };
const mP = M4.make(), mV = M4.make(), tmpM = M4.make(), tA = [0, 0, 0], tB = [0, 0, 0], tC = [0, 0, 0];

function targets(w, h) {
  if (RT.w === w && RT.h === h) return;
  for (const k of ['cA', 'cB', 'zA', 'zB', 'vol0', 'vol1', 'volZ', 'hist0', 'hist1', 'out']) if (RT[k]) gl.deleteTexture(RT[k]);
  for (const k of ['rbC', 'rbZ']) if (RT[k]) gl.deleteRenderbuffer(RT[k]);
  for (const k of ['fMS', 'fA', 'fB', 'fVol', 'fH0', 'fH1', 'fOut']) if (RT[k]) gl.deleteFramebuffer(RT[k]);
  if (RT.bl) for (const b of RT.bl) { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); }
  const HF = gl.HALF_FLOAT, C = gl.CLAMP_TO_EDGE, col = () => tex2D(w, h, gl.RGBA16F, gl.RGBA, HF, gl.LINEAR, C), z = () => tex2D(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST, C);
  RT.w = w; RT.h = h; RT.cA = col(); RT.zA = z(); RT.cB = col(); RT.zB = z(); RT.fA = fbo([RT.cA], RT.zA); RT.fB = fbo([RT.cB], RT.zB);
  const rb = f => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Q.samples, f, w, h); return b; };
  RT.rbC = rb(gl.RGBA16F); RT.rbZ = rb(gl.DEPTH_COMPONENT24); RT.fMS = fbo([{ rb: RT.rbC }], { rb: RT.rbZ });
  const vw = RT.vw = Math.max(16, Math.round(w * Q.vol)), vh = RT.vh = Math.max(16, Math.round(h * Q.vol)), vt = () => tex2D(vw, vh, gl.RGBA16F, gl.RGBA, HF, gl.LINEAR, C);
  RT.vol0 = vt(); RT.volZ = tex2D(vw, vh, EXT.f32 ? gl.RG32F : gl.RG16F, gl.RG, HF, gl.NEAREST, C); RT.fVol = fbo([RT.vol0, RT.volZ]); RT.hist0 = vt(); RT.hist1 = vt(); RT.fH0 = fbo([RT.hist0]); RT.fH1 = fbo([RT.hist1]);
  RT.out = col(); RT.fOut = fbo([RT.out]); RT.bl = [];
  for (let i = 0, a = w >> 1, b = h >> 1; i < 6 && a > 6 && b > 6; i++, a >>= 1, b >>= 1) { const t = tex2D(a, b, EXT.f32 ? gl.R11F_G11F_B10F : gl.RGBA16F, EXT.f32 ? gl.RGB : gl.RGBA, HF, gl.LINEAR, C); RT.bl.push({ t, f: fbo([t]), w: a, h: b }); }
  RT.cut = true; unbindAll();
}
function fixedTargets() {
  const s = Q.shadow, mk = () => { const t = tex2D(s, s, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return { t, f: fbo([], t) }; };
  RT.sh = [mk(), mk()];
  RT.env = tex2D(192, 96, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE, null, 6); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); RT.fEnv = fbo([RT.env]);
}

/* ---- the patch grid ---- */
const GRID = {};
function buildGrid() {
  const G = 32, v = [], idx = [], id = (x, y) => y * (G + 1) + x;
  for (let y = 0; y <= G; y++) for (let x = 0; x <= G; x++) v.push(x, y, 0);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) (x + y) & 1 ? idx.push(id(x, y), id(x + 1, y), id(x, y + 1), id(x + 1, y), id(x + 1, y + 1), id(x, y + 1)) : idx.push(id(x, y), id(x + 1, y), id(x + 1, y + 1), id(x, y), id(x + 1, y + 1), id(x, y + 1));
  const ring = []; for (let i = 0; i < G; i++) ring.push([i, 0]); for (let i = 0; i < G; i++) ring.push([G, i]); for (let i = G; i > 0; i--) ring.push([i, G]); for (let i = G; i > 0; i--) ring.push([0, i]);
  const base = v.length / 3; for (const [x, y] of ring) v.push(x, y, 1);
  for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length, a = id(...ring[i]), b = id(...ring[j]); idx.push(a, base + i, b, b, base + i, base + j); }
  const coarse = []; for (let y = 0; y < G; y += 4) for (let x = 0; x < G; x += 4) coarse.push(id(x, y), id(x + 4, y), id(x + 4, y + 4), id(x, y), id(x + 4, y + 4), id(x, y + 4));
  GRID.count = idx.length; GRID.coarse = coarse.length; GRID.max = 1400;
  GRID.inst = gl.createBuffer(); GRID.data = new Float32Array(GRID.max * 4 * 3);
  gl.bindBuffer(gl.ARRAY_BUFFER, GRID.inst); gl.bufferData(gl.ARRAY_BUFFER, GRID.data.byteLength, gl.DYNAMIC_DRAW);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  const ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx.concat(coarse)), gl.STATIC_DRAW);
  GRID.vao = [0, 1, 2].map(k => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, GRID.inst); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, k * GRID.max * 16); gl.vertexAttribDivisor(4, 1); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); return a;
  }); gl.bindVertexArray(null);
  /* lowest and highest ground under every node of the quadtree, so patches can be thrown away early */
  GRID.lv = 7; GRID.lo = []; GRID.hi = []; for (let l = 0; l < GRID.lv; l++) { GRID.lo.push(new Float32Array(6 << (2 * l))); GRID.hi.push(new Float32Array(6 << (2 * l))); }
}
function measureNodes() {
  const L = GRID.lv - 1, n = 1 << L, d = [0, 0, 0];
  for (let f = 0; f < 6; f++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let lo = 1e9, hi = -1e9; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const h = heightAt(faceDir(d, f, (x + i / 4) / n * 2 - 1, (y + j / 4) / n * 2 - 1)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const k = (f * n + y) * n + x; GRID.lo[L][k] = lo - 3; GRID.hi[L][k] = hi + 6;
  }
  for (let l = L - 1; l >= 0; l--) { const m = 1 << l; for (let f = 0; f < 6; f++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let lo = 1e9, hi = -1e9; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = (f * m * 2 + y * 2 + j) * m * 2 + x * 2 + i; lo = Math.min(lo, GRID.lo[l + 1][k]); hi = Math.max(hi, GRID.hi[l + 1][k]); } const k = (f * m + y) * m + x; GRID.lo[l][k] = lo; GRID.hi[l][k] = hi; } }
}
const planes = new Float32Array(24);
function frustum(m) {
  for (let i = 0; i < 6; i++) { const s = i & 1 ? -1 : 1, a = i >> 1; let x = m[3] + s * m[a], y = m[7] + s * m[4 + a], z = m[11] + s * m[8 + a], w = m[15] + s * m[12 + a]; const l = Math.hypot(x, y, z); planes[i * 4] = x / l; planes[i * 4 + 1] = y / l; planes[i * 4 + 2] = z / l; planes[i * 4 + 3] = w / l; }
}
function inView(x, y, z, r) { for (let i = 0; i < 24; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return false; return true; }
const nd = [0, 0, 0]; let nLand = 0, nSea = 0, nShadow = 0, maxLv = 5, eyeR = 1, eyeRim = 0, reach = 1;
function put(o, f, x, y, n, size) { const D = GRID.data; D[o] = f; D[o + 1] = x / n * 2 - 1; D[o + 2] = y / n * 2 - 1; D[o + 3] = size; }
function pick(f, l, x, y) {
  const n = 1 << l, a = (x + .5) / n * 2 - 1, b = (y + .5) / n * 2 - 1, L = Math.min(l, GRID.lv - 1), s = l - L, k = (f * (1 << L) + (y >> s)) * (1 << L) + (x >> s), lo = GRID.lo[L][k], hi = GRID.hi[L][k];
  faceDir(nd, f, a, b); const size = 2 / n, half = size * RADIUS * .5554 + (hi - lo) * .5, c = RADIUS + (lo + hi) * .5, px = nd[0] * c, py = nd[1] * c, pz = nd[2] * c;
  const dx = px - CAM.p[0], dy = py - CAM.p[1], dz = pz - CAM.p[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  /* over the horizon: compare the angle to the node with how far this eye can see a peak that high */
  const ca = (nd[0] * CAM.p[0] + nd[1] * CAM.p[1] + nd[2] * CAM.p[2]) / eyeR;
  if (Math.acos(clamp(ca, -1, 1)) > eyeRim + Math.acos(clamp((RADIUS - 4) / (RADIUS + Math.max(hi, 1)), -1, 1)) + size * .62) return;
  const v = inView(px, py, pz, half); if (!v && d >= 260) return;
  if (l < maxLv && d < reach * size + (hi - lo) * .5) { x *= 2; y *= 2; pick(f, l + 1, x, y); pick(f, l + 1, x + 1, y); pick(f, l + 1, x, y + 1); pick(f, l + 1, x + 1, y + 1); return; }
  const M = GRID.max;
  if (v && hi > -26 && nLand < M) put(4 * nLand++, f, x, y, n, size);
  if (v && lo < 1.5 && nSea < M) put(4 * (M + nSea++), f, x, y, n, size);
  if (d < 260 && hi > 0 && nShadow < M) put(4 * (2 * M + nShadow++), f, x, y, n, size);
}
function pickPatches() {
  frustum(F.uVP); nLand = nSea = nShadow = 0; eyeR = RADIUS + CAM.alt; eyeRim = Math.acos(clamp((RADIUS - 4) / eyeR, -1, 1)); reach = Q.split * (CAM.alt > 420 ? 2.1 : 1) * RADIUS * .7854; maxLv = Math.min(8, Math.max(2, Math.round(Math.log2(2 * RADIUS * .7854 / 32 / Q.minCell))));
  for (let f = 0; f < 6; f++) pick(f, 0, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, GRID.inst); const M = GRID.max * 4;
  if (nLand) gl.bufferSubData(gl.ARRAY_BUFFER, 0, GRID.data, 0, nLand * 4); if (nSea) gl.bufferSubData(gl.ARRAY_BUFFER, M * 4, GRID.data, M, nSea * 4); if (nShadow) gl.bufferSubData(gl.ARRAY_BUFFER, M * 8, GRID.data, M * 2, nShadow * 4);
}
function drawGrid(k, n, count = GRID.count, off = 0) { if (!n) return; gl.bindVertexArray(GRID.vao[k]); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, off, n); STATS.calls++; STATS.tris += n * count / 3; }

/* ---- where everything in the sky is, and what the light is doing ---- */
const SKY = { spin: 0, sun: [0, 0, 1], moon: [0, 0, -1], lit: 1, planets: [] };
function placeSky() {                      // celestial (x to the equinox, z to the pole) -> world (y up the axis), turned by the hour
  const c = Math.cos(SKY.spin), s = Math.sin(SKY.spin), m = F.uSkyM; m.fill(0); m[0] = c; m[2] = -s; m[4] = -s; m[6] = -c; m[9] = 1; m[15] = 1;
  const at = (o, e) => { const a = e.ra * DEG, d = e.dec * DEG, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d); return set3(o, m[0] * x + m[4] * y, z, m[2] * x + m[6] * y); };
  at(SKY.sun, SKY.eph.Sun); at(SKY.moon, SKY.eph.Moon); SKY.lit = SKY.eph.Moon.lit;
}
let exposure = .4;
const set4 = (v, a, b, c, d) => { v[0] = a; v[1] = b; v[2] = c; v[3] = d; };
const NORTH = [0, 1, 0], EAST = [1, 0, 0], bF = [0, 0, 0], bR = [0, 0, 0], bU = [0, 0, 0], bP = [0, 0, 0];
function frameUniforms(t, dt, w, h) {
  const C = CAM, D = DREAM; C.alt = len(C.p) - RADIUS;
  F.uPVP.set(F.uVP); M4.persp(mP, C.fov, w / h, C.near, C.far); M4.view(mV, C.p, C.r, C.u, C.f); M4.mul(F.uVP, mP, mV); M4.inv(F.uIVP, F.uVP);
  F.uCam.set(C.p); F.uCam[3] = C.alt; F.uCamR.set(C.r); F.uCamU.set(C.u); F.uCamF.set(C.f);
  norm(tA, C.p); const sc = dot(tA, SKY.sun), mc = dot(tA, SKY.moon), night = sstep(.06, -.16, sc), far = sstep(200, 900, C.alt), moonE = .5 * (.12 + .88 * SKY.lit);
  F.uSun.set(SKY.sun); F.uSun[3] = D.sun; F.uMoon.set(SKY.moon); F.uMoon[3] = moonE;
  const useMoon = far < .5 && sc < -.1; F.uLgt.set(useMoon ? SKY.moon : SKY.sun); F.uLgt[3] = useMoon ? -Math.max(moonE / PI * 1.9 * sstep(-.1, -.2, sc), 1e-4) : D.sun / PI;
  set4(F.uTime, t, dt, RT.frame % 1024, mix(night, .55, far)); set4(F.uRes, w, h, 1 / w, 1 / h);
  F.uFx[0] = C.alt < 420 ? 1 : 0; F.uFx[1] = 1 / Q.shadow; F.uFx[2] = PI / 2 / MAPS.n; F.uFx[3] = mix(mix(.05, 1.5, night), .85, far);
  exposure = mix(mix(mix(.62, .36, sstep(0, .35, sc)), 5.2, night), .5, far);
  cross(tB, NORTH, tA); if (len(tB) < .05) set3(tB, 1, 0, 0); norm(tB, tB); cross(tC, tB, tA); const e = F.uEnvM; e.fill(0); e.set(tB, 0); e.set(tA, 4); e.set(tC, 8); e[15] = 1;
  set4(F.uWind, tB[0], tB[1], tB[2], D.wind);
}
/* one shadow map: a box round the eye's focus, looking down the light, snapped to whole texels so edges do not crawl */
function shadowBox(o, centre, half) {
  const l = F.uLgt; set3(bF, -l[0], -l[1], -l[2]); cross(bR, bF, Math.abs(bF[1]) < .95 ? NORTH : EAST); norm(bR, bR); cross(bU, bR, bF);
  const tx = half * 2 / Q.shadow, a = Math.round(dot(centre, bR) / tx) * tx, b = Math.round(dot(centre, bU) / tx) * tx, dist = half * 2 + 120, d = dot(centre, bF) - dist;
  for (let i = 0; i < 3; i++) bP[i] = bR[i] * a + bU[i] * b + bF[i] * d;
  M4.view(tmpM, bP, bR, bU, bF); M4.mul(o, M4.ortho(mP, half, half, 1, dist * 2), tmpM);
}
const EARLY = [], SOLIDS = [], SHADOWS = [], GLASS = [];  // extra things to draw: functions registered by the rest of the page
function use(name) { const P = PROGS[name]; gl.useProgram(P.p); return P; }
function maps() {
  bind('uHt', gl.TEXTURE_CUBE_MAP, MAPS.height); bind('uClm', gl.TEXTURE_CUBE_MAP, MAPS.climate); bind('uWx', gl.TEXTURE_CUBE_MAP, MAPS.weather); bind('uGlow', gl.TEXTURE_CUBE_MAP, MAPS.glow);
  bind('uN3', gl.TEXTURE_3D, MAPS.noise); bind('uG3', gl.TEXTURE_3D, MAPS.grad); bind('uAmb', gl.TEXTURE_2D, MAPS.ambient); bind('uShT0', gl.TEXTURE_2D, RT.sh[0].t); bind('uShT1', gl.TEXTURE_2D, RT.sh[1].t); bind('uEnv', gl.TEXTURE_2D, RT.env);
}
const blit = (a, b, mask) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, RT.w, RT.h, 0, 0, RT.w, RT.h, mask, gl.NEAREST); };
function renderFrame(t, dt, w, h, opt = {}) {
  targets(w, h); STATS.calls = STATS.tris = 0; RT.frame = (RT.frame || 0) + 1; frameUniforms(t, dt, w, h); if (RT.cut) F.uPVP.set(F.uVP);
  if (F.uFx[0]) { const c = CAM.focus || CAM.p; shadowBox(F.uShA, c, 58); if (RT.frame % 3 === 1 || RT.cut) { RT.shB = true; shadowBox(F.uShB, c, 240); } else RT.shB = false; }
  FRAME.push(); pickPatches(); for (let k = 0; k < EARLY.length; k++) EARLY[k](t);
  /* shadows */
  if (F.uFx[0]) {
    unbindAll(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    for (let i = 0; i < 2; i++) {
      if (i && !RT.shB) continue; gl.bindFramebuffer(gl.FRAMEBUFFER, RT.sh[i].f); gl.viewport(0, 0, Q.shadow, Q.shadow); gl.clear(gl.DEPTH_BUFFER_BIT); const m = i ? F.uShB : F.uShA;
      bind('uHt', gl.TEXTURE_CUBE_MAP, MAPS.height); const P = use('landDepth'); gl.uniformMatrix4fv(P.u.uM, false, m); drawGrid(2, nShadow);
      for (let k = 0; k < SHADOWS.length; k++) SHADOWS[k](m, i);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  /* the little sky for reflections */
  unbindAll(); plainState();
  if (CAM.alt < 420) { bind('uWx', gl.TEXTURE_CUBE_MAP, MAPS.weather); bind('uN3', gl.TEXTURE_3D, MAPS.noise); bind('uAmb', gl.TEXTURE_2D, MAPS.ambient); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fEnv); gl.viewport(0, 0, 192, 96); const P = use('envmap'); gl.uniform2i(P.u.uSteps, 14, 8); fullscreen(); mips(gl.TEXTURE_2D, RT.env); }
  /* solids */
  maps(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fMS); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
  for (let k = 0; k < SOLIDS.length; k++) SOLIDS[k](t);
  gl.disable(gl.CULL_FACE); use('land'); drawGrid(0, nLand);
  gl.depthMask(false); use('space'); fullscreen(); drawStars(); drawFigures(); gl.depthMask(true);
  blit(RT.fMS, RT.fA, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  /* water and other things that look through to what is behind them */
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fMS); bind('uScene', gl.TEXTURE_2D, RT.cA); bind('uSceneZ', gl.TEXTURE_2D, RT.zA); use('sea'); drawGrid(1, nSea);
  blit(RT.fMS, RT.fA, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fMS);   // so the river can look through to the sea
  for (let k = 0; k < GLASS.length; k++) GLASS[k](t);
  blit(RT.fMS, RT.fB, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  /* clouds and air, small, then steadied against the last frames */
  plainState(); bind('uSceneZ', gl.TEXTURE_2D, RT.zB); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fVol); gl.viewport(0, 0, RT.vw, RT.vh); let P = use('volume'); gl.uniform2i(P.u.uSteps, Q.steps[0], Q.steps[1]); fullscreen();
  const a = RT.frame & 1; bind('uVol', gl.TEXTURE_2D, RT.vol0); bind('uVolZ', gl.TEXTURE_2D, RT.volZ); bind('uHist', gl.TEXTURE_2D, a ? RT.hist0 : RT.hist1); gl.bindFramebuffer(gl.FRAMEBUFFER, a ? RT.fH1 : RT.fH0);
  P = use('steady'); gl.uniform2f(P.u.uKeep, RT.cut ? 0 : opt.still ? 1 - 1 / Math.min(opt.still, 40) : .9, opt.still ? 1 : 0); fullscreen(); RT.cut = false;
  bind('uScene', gl.TEXTURE_2D, RT.cB); bind('uVol', gl.TEXTURE_2D, a ? RT.hist1 : RT.hist0); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fOut); gl.viewport(0, 0, w, h); use('compose'); fullscreen();
  /* bloom */
  let src = RT.out, sw = w, sh = h; P = use('down');
  for (let i = 0; i < RT.bl.length; i++) { const b = RT.bl[i]; bind('uSrcT', gl.TEXTURE_2D, src); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.uniform4f(P.u.uPx, 1 / sw, 1 / sh, i ? 0 : 1.1 / exposure, 0); fullscreen(); src = b.t; sw = b.w; sh = b.h; }
  P = use('up'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = RT.bl.length - 1; i > 0; i--) { const s = RT.bl[i], d = RT.bl[i - 1]; bind('uSrcT', gl.TEXTURE_2D, s.t); gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); gl.uniform4f(P.u.uPx, 1 / s.w, 1 / s.h, .85, 0); fullscreen(); }
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); bind('uSrcT', gl.TEXTURE_2D, RT.out); bind('uBloom', gl.TEXTURE_2D, RT.bl[0].t); P = use('film'); gl.uniform4f(P.u.uGrade, exposure, .055, 1.12, 0); fullscreen();
}
