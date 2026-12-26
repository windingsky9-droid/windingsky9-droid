/* kit.js: the sculptor's bench.
   Every unit on the War Table is modelled in code. A Sculpt collects primitives, hangs each one on a bone,
   bakes soft shadows into the corners, and hands back one skinned mesh that costs a single draw call. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/* Material slots. A unit stores a slot number per vertex, and the army's palette says what that slot looks like. */
export const SK = 0, CA = 1, CB = 2, MA = 3, MB = 4, LE = 5, DK = 6, WD = 7, G1 = 8, G2 = 9, ST = 10, PL = 11, GL = 12, BT = 13, BR = 14, HD = 15, TM = 16, FR = 17, HR = 18, LP = 19, EY = 20;
export const SLOTS = 21;
export const BASE_H = 0.07;

/* ---------- primitives (built once, reused everywhere) ---------- */
const memo = new Map();
const once = (k, f) => { let g = memo.get(k); if (!g) memo.set(k, g = f()); return g };
export const sph = (r = 1, w = 14, h = 10) => once(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
export const shell = (r, p0, pl, t0, tl, w = 14, h = 6) => once(`h${r},${p0},${pl},${t0},${tl},${w},${h}`, () => new THREE.SphereGeometry(r, w, h, p0, pl, t0, tl));
export const dome = (r, t = HP, w = 16, h = 7) => shell(r, 0, TAU, 0, t, w, h);
export const cap = (r, l, w = 10) => once(`c${r},${l},${w}`, () => new THREE.CapsuleGeometry(r, l, 4, w));
export const cyl = (rt, rb, h, w = 14, open = false, a0 = 0, al = TAU) => once(`y${rt},${rb},${h},${w},${open},${a0},${al}`, () => new THREE.CylinderGeometry(rt, rb, h, w, 1, open, a0, al));
export const cone = (r, h, w = 10) => cyl(0.0001, r, h, w);
export const box = (w, h, d, r = 0.008) => once(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.02, h / 2.02, d / 2.02)));
export const tor = (R, r, a = TAU, w = 18, h = 6) => once(`t${R},${r},${a},${w},${h}`, () => new THREE.TorusGeometry(R, r, h, w, a));
export const lat = (pts, w = 18) => once('l' + w + pts.join(), () => { const up = pts[0][1] > pts[pts.length - 1][1] ? pts.slice().reverse() : pts; return new THREE.LatheGeometry(up.map(p => new THREE.Vector2(p[0], p[1])), w) });
export const poly = (pts, d, bev = 0.006) => once('p' + d + ',' + bev + pts.join(), () => {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - 2 * bev, 0.0005), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -(d - 2 * bev) / 2); return g });
export const tube = (pts, r, seg = 16, w = 6) => once('u' + r + ',' + seg + pts.join(), () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, w));

/* A hanging sheet: capes, robes' backs, banners. It narrows at the shoulders, falls backwards and folds. */
export const drape = (w0, w1, h, back, folds = 4, wrap = 0.06, nx = 34, ny = 16) => once(`d${[w0, w1, h, back, folds, wrap, nx, ny]}`, () => {
  const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + .5, t = .5 - p.getY(i), w = lerp(w0, w1, Math.pow(t, .8)), c = u - .5;
    p.setXYZ(i, c * w, -t * h, -back * Math.pow(t, 1.25) + c * c * 4 * wrap * (1 - t * .5) + (Math.sin(u * folds * TAU) * .016 + Math.sin(u * (folds * 2 + 1) * TAU + t * 2.2) * .006 + Math.sin(u * 3 * TAU + 1.3 + t) * .007) * (.2 + t * 1.15));
  }
  g.computeVertexNormals(); return g });
export const flag = (w, h, nx = 14, ny = 6) => once(`f${w},${h}`, () => {
  const g = new THREE.PlaneGeometry(w, h, nx, ny); g.translate(w / 2, -h / 2, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w; p.setZ(i, Math.sin(x * 7) * .022 * x); p.setY(i, p.getY(i) - x * x * h * .12) }
  g.computeVertexNormals(); return g });
const leaf = (l, w, d = .008) => poly([[0, 0], [w * .42, l * .2], [w * .5, l * .55], [w * .3, l * .86], [0, l], [-w * .3, l * .86], [-w * .5, l * .55], [-w * .42, l * .2]], d, .002);
export const star = (n, r1, r2, d, bev = .004) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = i * PI / n + HP, r = i % 2 ? r2 : r1; p.push([+(Math.cos(a) * r).toFixed(4), +(Math.sin(a) * r).toFixed(4)]) } return poly(p, d, bev) };
/* Half-moon brush for helmets, with a ragged edge so it reads as horsehair. */
export const brush = (r1, r2, a0, a1, d) => { const p = [], n = 18; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), r = r2 * (i % 2 ? .955 : 1); p.push([+(Math.cos(a) * r).toFixed(4), +(Math.sin(a) * r).toFixed(4)]) }
  for (let i = 8; i >= 0; i--) { const a = lerp(a0, a1, i / 8); p.push([+(Math.cos(a) * r1).toFixed(4), +(Math.sin(a) * r1).toFixed(4)]) } return poly(p, d, .004) };

/* ---------- the collector ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();
const mat = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => { typeof s === 'number' ? _s.set(s, s, s) : _s.set(...s); return new THREE.Matrix4().compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s) };

export class Sculpt {
  constructor() { this.bones = [{ name: 'root', p: -1, o: [0, 0, 0], w: [0, 0, 0] }]; this.ix = { root: 0 }; this.cur = 0; this.k = 1;
    this.P = []; this.N = []; this.S = []; this.W = []; this.B = []; this.I = []; this.pose = {}; this.meta = { kind: 'foot', atk: 'slash', h: 1 }; this.st = [new THREE.Matrix4()] }
  bone(name, parent, x, y, z) { const p = this.bones[this.ix[parent]], k = this.k, o = [x * k, y * k, z * k]; this.ix[name] = this.bones.length;
    this.bones.push({ name, p: this.ix[parent], o, w: [p.w[0] + o[0], p.w[1] + o[1], p.w[2] + o[2]] }); return this.on(name) }
  on(name) { if (!(name in this.ix)) throw new Error('no bone ' + name); this.cur = this.ix[name]; return this }
  in(p, r, s) { this.st.push(this.st[this.st.length - 1].clone().multiply(mat(p, r, s))); return this }
  out() { this.st.pop(); return this }
  a(slot, geo, p, r, s, sway = 0) {
    const M = _m.copy(this.st[this.st.length - 1]).multiply(mat(p, r, s)), flip = M.determinant() < 0; _n.getNormalMatrix(M);
    const pos = geo.attributes.position, nor = geo.attributes.normal, base = this.P.length / 3, w = this.bones[this.cur].w, k = this.k;
    for (let i = 0; i < pos.count; i++) { _v.fromBufferAttribute(pos, i); this.W.push(typeof sway === 'function' ? sway(_v.x, _v.y, _v.z) : sway); _v.applyMatrix4(M);
      this.P.push(_v.x * k + w[0], _v.y * k + w[1], _v.z * k + w[2]); _v.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize(); this.N.push(_v.x, _v.y, _v.z); this.S.push(slot); this.B.push(this.cur) }
    const id = geo.index, n = id ? id.count : pos.count;
    for (let i = 0; i < n; i += 3) { const a = id ? id.getX(i) : i, b = id ? id.getX(i + 1) : i + 1, c = id ? id.getX(i + 2) : i + 2; flip ? this.I.push(base + a, base + c, base + b) : this.I.push(base + a, base + b, base + c) }
    return this }
  /* the same part on both sides */
  two(slot, geo, p, r = [0, 0, 0], s = 1, sway = 0) { const q = typeof s === 'number' ? [s, s, s] : s; this.a(slot, geo, p, r, s, sway); return this.a(slot, geo, [-p[0], p[1], p[2]], [r[0], -r[1], -r[2]], [-q[0], q[1], q[2]], sway) }
  rest(o) { for (const k in o) this.pose[k] = o[k]; return this }

  /* ---------- posing: work out where a bone is, level a weapon hand, and let the other hand reach for it ---------- */
  chain(name) { const c = []; for (let i = this.ix[name]; i >= 0; i = this.bones[i].p) c.unshift(i); return c }
  where(name) { const M = new THREE.Matrix4(); for (const i of this.chain(name)) { const b = this.bones[i], r = this.pose[b.name] || [0, 0, 0]; M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(b.o[0] + (r[3] || 0), b.o[1] + (r[4] || 0), b.o[2] + (r[5] || 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])), new THREE.Vector3(1, 1, 1))) } return M }
  turn(name, q) { const e = new THREE.Euler().setFromQuaternion(q); this.pose[name] = [e.x, e.y, e.z]; return this }
  /* turn the forearm so that grip space lines up with the world: barrel forward, blade up */
  level(s, yaw = 0, pitch = 0, roll = 0) { const n = 'fore' + s, P = new THREE.Quaternion().setFromRotationMatrix(this.where('arm' + s)).invert(); return this.turn(n, P.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -HP))) }
  gripPoint(s, x, y, z) { return new THREE.Vector3(x * this.k, (-.16 - z) * this.k, (.004 + y) * this.k).applyMatrix4(this.where('fore' + s)) }
  reach(s, target, hint = [0, -1, -.3]) { const k = this.k, a = .165 * k, b = .16 * k, S0 = new THREE.Vector3().setFromMatrixPosition(this.where('arm' + s)), t = target.clone().sub(S0), d = Math.min(t.length(), (a + b) * .995); t.normalize();
    const h = new THREE.Vector3(...hint); h.addScaledVector(t, -h.dot(t)).normalize(); const x = (d * d + a * a - b * b) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x)), E = S0.clone().addScaledVector(t, x).addScaledVector(h, y), T = S0.clone().addScaledVector(t, d), dn = new THREE.Vector3(0, -1, 0);
    const c = new THREE.Quaternion().setFromRotationMatrix(this.where('chest')).invert(); this.turn('arm' + s, new THREE.Quaternion().setFromUnitVectors(dn, E.clone().sub(S0).normalize().applyQuaternion(c)));
    const f = new THREE.Quaternion().setFromRotationMatrix(this.where('arm' + s)).invert(); return this.turn('fore' + s, new THREE.Quaternion().setFromUnitVectors(dn, T.sub(E).normalize().applyQuaternion(f))) }
  hold(s, other, x, y, z, hint) { return this.reach(s, this.gripPoint(other, x, y, z), hint) }
  gun(z, y = .046, bone = 'foreR', x = 0) { this.meta.muzzle = { bone, p: [x * this.k, (-.16 - z) * this.k, (.004 + y) * this.k] }; return this }

  /* ---------- finishing: corner shadows and buffers ---------- */
  bake() {
    const nB = this.bones.length, M = [], N = this.P.length / 3, E = new THREE.Euler();
    this.bones.forEach((b, i) => { const r = this.pose[b.name] || [0, 0, 0], L = new THREE.Matrix4().compose(new THREE.Vector3(b.o[0] + (r[3] || 0), b.o[1] + (r[4] || 0), b.o[2] + (r[5] || 0)), new THREE.Quaternion().setFromEuler(E.set(r[0], r[1], r[2])), new THREE.Vector3(1, 1, 1)); M[i] = i ? new THREE.Matrix4().multiplyMatrices(M[b.p], L) : L });
    const X = new Float32Array(N * 3), D = new Float32Array(N * 3), v = new THREE.Vector3(), n3 = M.map(m => new THREE.Matrix3().setFromMatrix4(m));
    let lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < N; i++) { const b = this.B[i], w = this.bones[b].w; v.set(this.P[i * 3] - w[0], this.P[i * 3 + 1] - w[1], this.P[i * 3 + 2] - w[2]).applyMatrix4(M[b]); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z;
      [v.x, v.y, v.z].forEach((c, a) => { lo[a] = Math.min(lo[a], c); hi[a] = Math.max(hi[a], c) }); v.set(this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]).applyMatrix3(n3[b]); D[i * 3] = v.x; D[i * 3 + 1] = v.y; D[i * 3 + 2] = v.z }
    /* a coarse occupancy grid is enough to know which corners are hidden from the sky */
    const c = .034, dx = Math.ceil((hi[0] - lo[0]) / c) + 3, dy = Math.ceil((hi[1] - lo[1]) / c) + 3, dz = Math.ceil((hi[2] - lo[2]) / c) + 3, vox = new Uint8Array(dx * dy * dz);
    const cell = (x, y, z) => { const i = ((x - lo[0]) / c + 1) | 0, j = ((y - lo[1]) / c + 1) | 0, k = ((z - lo[2]) / c + 1) | 0; return i < 0 || j < 0 || k < 0 || i >= dx || j >= dy || k >= dz ? -1 : i + dx * (j + dy * k) };
    for (let t = 0; t < this.I.length; t += 3) { if (this.W[this.I[t]] > .3) continue; const a = this.I[t] * 3, b = this.I[t + 1] * 3, d = this.I[t + 2] * 3;
      const e = Math.max(Math.hypot(X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]), Math.hypot(X[d] - X[a], X[d + 1] - X[a + 1], X[d + 2] - X[a + 2])), n = Math.min(24, Math.ceil(e / (c * .8)) + 1);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, w = j / n, q = cell(X[a] + (X[b] - X[a]) * u + (X[d] - X[a]) * w, X[a + 1] + (X[b + 1] - X[a + 1]) * u + (X[d + 1] - X[a + 1]) * w, X[a + 2] + (X[b + 2] - X[a + 2]) * u + (X[d + 2] - X[a + 2]) * w); if (q >= 0) vox[q] = 1 } }
    const R = []; for (let i = 0; i < 16; i++) { const y = 1 - (i + .5) / 8, r = Math.sqrt(1 - y * y), a = i * 2.39996; R.push([Math.cos(a) * r, y, Math.sin(a) * r]) }
    const aux = new Float32Array(N * 4);
    const open = (i, f) => { const nx = D[i * 3] * f, ny = D[i * 3 + 1] * f, nz = D[i * 3 + 2] * f, ox = X[i * 3] + nx * c * 1.5, oy = X[i * 3 + 1] + ny * c * 1.5, oz = X[i * 3 + 2] + nz * c * 1.5; let hit = 0, tot = 0;
      for (const d of R) { const w = d[0] * nx + d[1] * ny + d[2] * nz; if (w <= .05) continue; tot += w; for (let s = 1; s <= 8; s++) { const l = s * c * 1.05, q = cell(ox + d[0] * l, oy + d[1] * l, oz + d[2] * l); if (oy + d[1] * l < .02 || (q >= 0 && vox[q])) { hit += w * (1 - (s - 1) / 9); break } } }
      return 1 - .9 * (tot ? hit / tot : 0) };
    for (let i = 0; i < N; i++) { aux[i * 4] = this.S[i]; aux[i * 4 + 1] = this.W[i]; aux[i * 4 + 2] = this.W[i] > 0 ? Math.max(open(i, 1), open(i, -1)) : open(i, 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('aux', new THREE.BufferAttribute(aux, 4));
    const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4); for (let i = 0; i < N; i++) { si[i * 4] = this.B[i]; sw[i * 4] = 1 }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(this.I);
    this.meta.h = hi[1]; return { geo: g, bones: this.bones, pose: this.pose, meta: this.meta, tris: this.I.length / 3, nB } }
}

/* ---------- the shared shader: palette lookup, wear, weave, holograms and burning away ---------- */
export const TIME = { value: 0 }, DETAIL = { on: true };
const NOISE = `float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.13+7.)*.3+vn(p*4.31+3.)*.15;}`;
export { NOISE };
/* style numbers: 0 plain, 1 cloth, 2 hologram, 3 marble, 4 wood, 5 hide */
export function palette(def) { const col = [], pm = []; for (let i = 0; i < SLOTS; i++) { const d = def[i] || [0xff00ff, 0, .5, 0, 0], c = new THREE.Color(d[0]); col.push(new THREE.Vector4(c.r, c.g, c.b, 1)); pm.push(new THREE.Vector4(d[1], d[2], d[3] || 0, d[4] || 0)) } return { col, pm } }
export function unitMaterial(pal) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 1, roughness: 1 });
  const u = m.userData.u = { uPal: { value: pal.col }, uPM: { value: pal.pm }, uTime: TIME, uDis: { value: 0 }, uEdge: { value: new THREE.Color(1, .45, .1) }, uFlash: { value: 0 }, uSel: { value: 0 }, uSelC: { value: new THREE.Color(1, .8, .35) }, uSeed: { value: Math.random() * 40 }, uMud: { value: pal.mud ?? 1 }, uRim: { value: new THREE.Color(.35, .45, .7) }, uMove: { value: 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 aux;uniform float uTime,uSeed,uMove;varying vec4 vAux;varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;vAux=aux;vObj=position;
      if(aux.y>.001){float sw=aux.y,t=uTime*(1.7+uMove*2.)+uSeed;transformed.x+=sin(t+position.y*7.+position.z*5.)*.030*sw;transformed.z+=(cos(t*.8+position.y*5.+position.x*6.)*.026-uMove*.10*sw)*sw;transformed.y+=sin(t*1.3+position.x*9.)*.010*sw;}`);
    s.fragmentShader = `uniform vec4 uPal[${SLOTS}];uniform vec4 uPM[${SLOTS}];uniform float uTime,uDis,uFlash,uSel,uSeed,uMud;uniform vec3 uEdge,uSelC,uRim;varying vec4 vAux;varying vec3 vObj;\n${NOISE}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `int sl=int(vAux.x+.5);vec4 pC=uPal[sl],pM=uPM[sl];float dn=uDis>0.?fbm(vObj*10.+uSeed)*.75+vObj.y*.22:1.;float cut=uDis*1.15-.02;if(uDis>0.&&dn<cut)discard;
        float nz=fbm(vObj*24.+uSeed);vec3 tint=pC.rgb*(.82+.36*nz);
        if(pM.w==1.){float we=sin(vObj.x*420.)*sin(vObj.y*420.+vObj.z*420.);tint*=.95+.07*we;}
        else if(pM.w==3.){float vv=fbm(vObj*5.+fbm(vObj*9.)*2.);tint=mix(pC.rgb,pC.rgb*.55,smoothstep(.06,.0,abs(vv-.5))*.7);}
        else if(pM.w==4.){float gr=fbm(vec3(vObj.x*34.,vObj.y*6.,vObj.z*34.)+uSeed);tint=pC.rgb*(.66+.66*gr);}
        else if(pM.w==5.){tint=pC.rgb*(.78+.4*fbm(vec3(vObj.x*60.,vObj.y*22.,vObj.z*60.)));}
        else if(pM.w==6.){float bl=vn(vObj*46.+uSeed);tint=pC.rgb*(.93+.12*nz)*mix(vec3(1.),vec3(1.10,.90,.86),bl*.55);}
        float mud=uMud*smoothstep(.34,.05,vObj.y)*smoothstep(.30,.62,nz+.12*vn(vObj*9.+uSeed));tint=mix(tint,vec3(.34,.27,.19),mud*(pM.z>.5?0.:.42)*step(sl==13||sl==14||sl==16?1.:0.,.5));
        diffuseColor.rgb=tint;`)
      .replace('#include <roughnessmap_fragment>', 'float scr=pM.x>.5?vn(vec3(vObj.x*260.,vObj.y*17.,vObj.z*260.)+uSeed):.5;float roughnessFactor=clamp(pM.y+(nz-.5)*.32+(scr-.5)*.22+mud*.3,.05,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pM.x*(1.-mud*.6);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef WAR_DETAIL
        {float px=length(fwidth(vObj)),fd=1.-smoothstep(.0016,.0075,px);if(fd>.01){vec3 q=vObj;float wv=1.-smoothstep(.0007,.0026,px);float hh=pM.x>.5?fbm(q*34.+uSeed)*.0009+scr*.00035*wv:pM.w==1.?(sin(q.x*300.)*sin(q.y*300.+q.z*300.))*.00020*wv+fbm(vec3(q.x*20.,q.y*7.,q.z*20.)+uSeed)*.0046:pM.w==5.?vn(vec3(q.x*190.,q.y*52.,q.z*190.))*.0013:pM.w==6.?vn(q*170.)*.00042+fbm(q*30.)*.0011:fbm(q*52.)*.0013;
        vec3 vp=-vViewPosition,sx=dFdx(vp),sy2=dFdy(vp),r1=cross(sy2,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gr=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(dt)*normal-gr*fd);}}
        #endif
        float cv=smoothstep(25.,150.,length(fwidth(normal))/max(length(fwidth(vViewPosition)),1e-5));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.45+.06,cv*.7*metalnessFactor);roughnessFactor=mix(roughnessFactor,.24,cv*.5*metalnessFactor);diffuseColor.rgb*=mix(1.,.55+.45*vAux.z,.8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.4);
        if(pM.w==2.){float sc=.72+.28*sin(vObj.y*210.-uTime*5.);float gl=step(.985,fract(sin(floor(uTime*9.)+floor(vObj.y*30.))*43758.));diffuseColor.rgb*=.05;totalEmissiveRadiance+=pC.rgb*(.16+fr*1.7+gl*.8)*sc*pM.z;}
        else totalEmissiveRadiance+=pC.rgb*pM.z*(.9+.1*sin(uTime*3.+vObj.y*20.));
        totalEmissiveRadiance+=uRim*fr*.22*(.4+.6*vAux.z);totalEmissiveRadiance+=uSelC*uSel*(.05+fr*1.1);totalEmissiveRadiance+=vec3(1.,.82,.55)*uFlash*1.4;
        if(uDis>0.)totalEmissiveRadiance+=uEdge*smoothstep(.10,0.,dn-cut)*3.6;`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vAux.z;reflectedLight.indirectSpecular*=mix(.25,1.,vAux.z);reflectedLight.directDiffuse*=mix(.72,1.,vAux.z);') };
  if (DETAIL.on) m.defines.WAR_DETAIL = 1; m.customProgramCacheKey = () => 'war-unit' + DETAIL.on; return m }

/* A living copy of a model: its own bones and its own uniforms, sharing geometry and program. */
export function spawn(model, pal) {
  const bones = model.bones.map(b => { const o = new THREE.Bone(); o.name = b.name; o.position.set(...b.o); return o });
  model.bones.forEach((b, i) => { if (i) bones[b.p].add(bones[i]) });
  const mesh = new THREE.SkinnedMesh(model.geo, unitMaterial(pal)); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  const J = {}; bones.forEach((b, i) => { J[b.name] = b; const r = model.pose[b.name] || [0, 0, 0]; b.userData.r = [r[0], r[1], r[2]]; b.userData.o = [model.bones[i].o[0] + (r[3] || 0), model.bones[i].o[1] + (r[4] || 0), model.bones[i].o[2] + (r[5] || 0)] });
  const unit = { mesh, J, bones, meta: model.meta, u: mesh.material.userData.u, relax() { for (const b of bones) { const d = b.userData; b.rotation.set(d.r[0], d.r[1], d.r[2]); b.position.set(d.o[0], d.o[1], d.o[2]); b.scale.set(1, 1, 1) } } };
  unit.relax(); return unit }

/* ---------- bases ---------- */
export function base(S, tier = 0) { S.on('root'); S.k = 1;
  S.a(BR, lat([[0, 0], [.385, 0], [.392, .008], [.392, .024], [.372, .036], [.366, .052], [.35, .06], [0, .06]], 36)); S.a(TM, tor(.381, .0065, TAU, 40, 5), [0, .037, 0], [HP, 0, 0]);
  S.a(BT, cyl(.345, .35, .012, 32), [0, .062, 0]); if (tier) { S.a(BR, lat([[0, 0], [.29, 0], [.296, .01], [.29, .026], [.27, .036], [0, .036]], 32), [0, .062, 0]); S.a(MB, tor(.283, .006, TAU, 36, 5), [0, .088, 0], [HP, 0, 0]) }
  let r = 7 + tier; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = .2 + rnd() * .12; S.a(BT, sph(1, 6, 4), [Math.cos(a) * d, .068, Math.sin(a) * d], [rnd() * 3, rnd() * 3, 0], [.012 + rnd() * .014, .008 + rnd() * .01, .012 + rnd() * .012]) }
  return S }

/* ---------- people ----------
   Modelled one unit tall and scaled by k. They face +z. Hands work in "grip space": inside grip() the weapon's
   barrel or thrust runs along +z and its blade or pole along +y, once the elbow is bent. */
const PEL = [[0, -.07], [.06, -.066], [.092, -.02], [.09, .04], [.08, .09], [0, .095]], TOR = [[0, -.03], [.078, -.03], [.083, .005], [.098, .06], [.116, .12], [.118, .16], [.1, .198], [.06, .222], [.038, .24], [0, .245]];
/* ---------- sculpted people ----------
   WHO.f picks the figure: 0 a man, 1 to 3 a woman with a ponytail, a braid or loose hair. WHO.m picks a man's beard. WHO.n counts the people built. */
export const WHO = { f: 0, m: 0, n: 0 };
const PELF = [[0, -.07], [.064, -.066], [.098, -.022], [.092, .032], [.072, .09], [0, .095]], TORF = [[0, -.03], [.072, -.03], [.069, .008], [.078, .05], [.102, .10], [.109, .14], [.094, .19], [.054, .222], [.034, .24], [0, .245]];
const g2 = (x, w) => Math.exp(-(x * x) / (w * w)), sst = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) };
/* a grid of points wrapped into a surface; keep() can cut a shape out of it, such as a hairline */
const wrapGrid = (nu, nv, f, keep) => { const P = [], I = [], id = (i, j) => j * (nu + 1) + i, ok = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(...p); ok.push(!keep || keep(p)) } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); if (ok[a] && ok[b] && ok[c]) I.push(a, b, c); if (ok[b] && ok[d] && ok[c]) I.push(b, d, c) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g };
/* a head: an egg with brow, eye sockets, nose, cheekbones, mouth and chin pushed in and out of it. u runs round from the back, denser at the face */
const face = (u, v, F, k = 1) => { u = u * 2 - 1; const th = Math.sign(u) * Math.pow(Math.abs(u), 1.5) * PI, ph = (v - .5) * PI, sy = Math.sin(ph), cy = Math.cos(ph), cx = Math.sin(th) * cy, cz = Math.cos(th) * cy; let x = cx * (F ? .0535 : .0565) * k, y = sy * .069 * k, z = cz * .0625 * k; const low = sst(0, 1, -sy), fr = Math.max(0, cz), ax = Math.abs(x);
  x *= 1 + (F ? -.07 : .09) * g2(sy + .6, .3); if (z > 0) z += fr * low * .009; else z *= 1 - .34 * low; y -= fr * low * .007; if (cz > .15) { z += (F ? .0018 : .0048) * g2(y - .0165, .0075) * sst(.045, .018, ax); z -= .0105 * g2(ax - .0208, .0108) * g2(y - .003, .0080); const t = Math.min(1, Math.max(0, (.012 - y) / .0285)), h = y > .012 ? .0038 * g2(y - .012, .007) : y < -.0165 ? .0168 * g2(y + .0165, .0044) : lerp(.0038, .0168, Math.pow(t, 1.15)); z += h * (F ? .8 : 1) * g2(x, lerp(.0050, .0080, t)); const ch = g2(ax - .032, .012) * g2(y + .009, .011); z += .0032 * ch; x += Math.sign(x) * .0018 * ch; z += .0038 * g2(x, .019) * g2(y + .032, .012); z += (F ? .003 : .0058) * g2(x, .015) * g2(y + .06, .012); if (!F) z -= .0026 * g2(ax - .035, .011) * g2(y + .031, .014) } return [x, y, z] };
export const headGeo = F => once('head' + F, () => wrapGrid(38, 30, (u, v) => face(u, v, F)));
const hairline = p => p[2] > .012 ? p[1] > .034 + Math.abs(p[0]) * .06 : p[2] > -.012 ? p[1] > .006 : p[1] > -.036;
export const hairGeo = (F, k = 1.055) => once('hair' + F + k, () => wrapGrid(40, 30, (u, v) => { const p = face(u, v, 1, k), w = 1 + .018 * Math.sin(u * 150 + v * 9) + .02 * Math.sin(u * 61); return [p[0] * w, p[1] * (p[1] > 0 ? 1.03 : 1), (p[2] > 0 ? Math.min(p[2], .064) : p[2] * 1.05) * w] }, hairline));
export const beardGeo = full => once('beard' + full, () => wrapGrid(44, 34, (u, v) => { const p = face(u, v, 0, 1.03), d = sst(-.018, -.06, p[1]), w = 1 + .02 * Math.sin(u * 170); return [p[0] * w, p[1] - d * (full ? .020 : .003), p[2] * w + d * (full ? .010 : .004)] }, p => p[2] > -.004 && p[1] < -.018 - (Math.abs(p[0]) < .019 ? .020 : 0) + Math.max(0, Math.abs(p[0]) - .034) * 1.6 && !(Math.abs(p[0]) < .0155 && p[1] > -.0455)));
/* limbs are rings: height, half width, half depth, and how far the ring sits off the bone */
export const limb = (R, n = 14) => once('limb' + n + R.join(), () => { const g = wrapGrid(n, R.length - 1, (u, v) => { const r = R[Math.round(v * (R.length - 1))], a = u * TAU; return [Math.sin(a) * r[1] + (r[3] || 0), r[0], Math.cos(a) * r[2] + (r[4] || 0)] }); const N = g.attributes.normal; for (let j = 0; j < R.length; j++) { const a = j * (n + 1), b = a + n; const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l) } return g });
const up = R => R.slice().reverse();
const L_ARM = up([[.046, .008, .008], [.038, .033, .034], [.018, .0455, .046, .002], [-.008, .0465, .0465, .002], [-.04, .041, .044, 0, .002], [-.075, .0385, .046, 0, .005], [-.105, .036, .041, 0, .003], [-.135, .0325, .034], [-.165, .0315, .0325, 0, -.001], [-.18, .012, .012]]), L_FORE = up([[.016, .008, .008], [.006, .030, .030], [-.012, .0355, .0345], [-.034, .0375, .036, 0, .002], [-.06, .0355, .0335, 0, .002], [-.09, .029, .0272, 0, .001], [-.12, .0235, .0205], [-.14, .0225, .0185], [-.152, .012, .010]]);
const L_THIGH = up([[.034, .010, .010], [.026, .040, .040], [.008, .056, .057], [-.02, .0605, .0625, 0, .002], [-.065, .057, .063, 0, .005], [-.115, .0505, .056, 0, .005], [-.165, .044, .047, 0, .002], [-.2, .0405, .042], [-.232, .0395, .041, 0, .002], [-.252, .014, .014]]), L_SHIN = up([[.030, .010, .010, 0, .004], [.022, .030, .031, 0, .005], [.004, .0392, .041, 0, .005], [-.018, .0378, .0385, 0, .002], [-.045, .0405, .044, 0, -.006], [-.078, .0402, .0465, 0, -.010], [-.115, .034, .038, 0, -.007], [-.155, .0275, .029, 0, -.002], [-.19, .0255, .0275], [-.22, .027, .031, 0, .001], [-.24, .012, .012]]);
const L_FOOT = [[-.046, .006, .006], [-.043, .014, .013], [-.034, .023, .023], [-.012, .0265, .037], [.014, .026, .031], [.04, .029, .022], [.064, .031, .0165], [.081, .026, .0125], [.09, .012, .007], [.092, .004, .004]].map(([l, w, h]) => [l, w, h, 0, .021 - h]);
/* cloth with folds: rings again, with pleats that deepen towards the hem */
export const pleat = (R, n, amp, seg = 72) => once('pleat' + [n, amp, seg] + R.join(), () => wrapGrid(seg, (R.length - 1) * 3, (u, v) => { const q = v * (R.length - 1), i = Math.min(R.length - 2, q | 0), t = q - i, r = lerp(R[i][0], R[i + 1][0], t), y = lerp(R[i][1], R[i + 1][1], t), a = u * TAU, d = 1 - v, f = Math.sin(a * n) * .7 + Math.sin(a * (n * 2 + 1) + 1) * .2 + Math.sin(a * 3 + .7) * .3; const k = r * (1 + amp * d * f); return [Math.sin(a) * k, y - Math.sin(a * 5) * .006 * d, Math.cos(a) * k] }));
/* a fist round whatever the hand holds: four fingers curl under the shaft, the thumb closes over them */
function hand(S, s, sk, b) { const o = s === 'L' ? 1 : -1, r = b < .95 ? .92 : 1; S.on('fore' + s).a(sk, box(.021 * r, .046, .047 * r, .0095), [o * .0165, -.148, .004], [0, 0, o * -.12]); for (let i = 0; i < 4; i++) S.a(sk, tor(.0172, .0064 * r * (i === 3 ? .88 : 1), 3.9, 12, 6), [0, -.163, .0215 - i * .0118], [0, 0, o > 0 ? -3.5 : 2.75]); return S.a(sk, tor(.0168, .0068 * r, 2.3, 8, 6), [-o * .003, -.158, .0335], [.35, o * .35, o > 0 ? 1.5 : -.6]) }
const sandal = (S, s, b) => { S.a(LE, box(.062, .011, .138, .005), [0, -.2665, .023]); for (const [z, y, r] of [[.05, -.249, .0305], [.022, -.243, .0325]]) S.a(LE, tor(r, .0042, PI, 12, 5), [0, -.268, z], [0, 0, 0], [1, (y + .268) / r + .42, 1]); return S.a(LE, tor(.0305 * b, .0045, TAU, 14, 5), [0, -.205, .001], [HP + .15, 0, 0], [.95, 1.08, 1]).a(LE, tor(.032 * b, .0045, TAU, 14, 5), [0, -.178, -.001], [HP - .1, 0, 0], [.9, 1.0, 1]) };
const tresses = (S, f) => { S.on('head'); if (f === 1) { S.a(CA, tor(.016, .006, TAU, 10, 5), [0, .128, -.070], [.5, 0, 0]); for (let i = 0; i < 9; i++) S.a(HR, sph(1, 10, 7), [Math.sin(i * 1.1) * .003, .127 - i * .031, -.082 - Math.sin(i * .40) * .032], [.2, 0, 0], [.025 - i * .0019, .027, .022 - i * .0016], .05 + i * i * .012) }
  else if (f === 2) { for (let i = 0; i < 11; i++) S.a(HR, sph(1, 9, 7), [(i % 2 ? .0068 : -.0068) + .03, .045 - i * .023, -.050 + Math.min(i, 3) * .004 + i * .010], [0, 0, i % 2 ? .55 : -.55], [.0205 - i * .001, .0172, .0185 - i * .0006], .02 + i * .009); S.a(MB, tor(.0125, .004, TAU, 10, 5), [.03, -.21, .066], [HP, 0, 0]) }
  else S.a(HR, pleat([[.050, -.115], [.060, -.05], [.063, .02], [.058, .07], [.034, .098]], 11, .07, 44), [0, .058, -.018], [.05, 0, 0], [1.03, 1, .86], (x, y, z) => z > .02 ? 0 : Math.max(0, .04 - y) * .5) };
export function human(S, o = {}) {
  WHO.n++; const F = WHO.f; const k = S.k = o.k || .8, L = (o.lift ?? BASE_H) / k, par = o.parent || 'root', at = o.at || [0, .52 + L, 0], b = (o.bulk || 1) * (F ? .87 : 1), w = (o.wide || 1) * (F ? .92 : 1), sk = o.skin ?? SK;
  S.bone('hips', par, ...at).bone('chest', 'hips', 0, .09, 0).bone('head', 'chest', 0, .24, 0);
  const sx = .146 * w; S.bone('armL', 'chest', sx, .186, 0).bone('foreL', 'armL', 0, -.165, 0).bone('armR', 'chest', -sx, .186, 0).bone('foreR', 'armR', 0, -.165, 0);
  S.on('hips').a(o.pelvis ?? o.torso ?? CA, lat(F ? PELF : PEL, 24), [0, 0, 0], [0, 0, 0], [1.05 * w, 1, .82]); S.on('chest').a(o.torso ?? CA, lat(F ? TORF : TOR, 26), [0, 0, 0], [0, 0, 0], [1.08 * w, 1, .74]); if (F) S.two(o.torso ?? CA, sph(.043, 14, 10), [.044, .128, .048], [0, 0, 0], [1, .92, .78]);
  if (!o.noneck) S.a(sk, lat([[.066, -.012], [.046, .012], [.0365, .034], [F ? .0325 : .0365, .075]], 18), [0, .206, -.002], [.06, 0, 0], [1, 1, .94]);
  if (!o.nohead) { S.on('head').a(sk, headGeo(F ? 1 : 0), [0, .083, 0]).two(EY, sph(.0097, 12, 9), [.0208, .0857, .0452]).two(DK, sph(.0050, 9, 7), [.0204, .0852, .0512], [0, 0, 0], [1, 1, .85]).two(sk, shell(.0109, 0, TAU, 0, 1.12, 16, 7), [.0208, .0857, .0450], [F ? .12 : .22, 0, 0]).two(sk, shell(.0107, 0, TAU, 0, .95, 16, 5), [.0208, .0857, .0450], [2.86, 0, 0]);
    if (F) S.two(DK, tor(.0106, .0011, 2.3, 12, 4), [.0208, .0868, .0466], [-.15, 0, .42], [1, .62, 1]); S.two(HR, tube([[.0085, .0998, .0590], [.021, .1034, .0572], [.0355, .0985, .0470]], F ? .0019 : .0031, 8, 5), [0, 0, 0]).two(sk, sph(.0052, 8, 6), [.0068, .0655, .0650], [0, 0, 0], [.9, .8, 1.1]);
    S.a(LP, tube([[-.0140, .0508, .0560], [-.005, .0532, .0624], [0, .0522, .0630], [.005, .0532, .0624], [.0140, .0508, .0560]], F ? .0031 : .0024, 12, 5)).a(LP, tube([[-.0128, .0502, .0562], [0, .0465, .0632], [.0128, .0502, .0562]], F ? .0037 : .0029, 10, 5)).two(sk, tor(.0105, .0036, 5.0, 12, 5), [.0565, .080, -.004], [0, HP - .25, .5], [.8, 1.25, 1]).two(sk, sph(.0085, 8, 6), [.0555, .078, -.003], [0, 0, 0], [.4, 1.1, .8]);
    if (!o.bald) S.a(HR, hairGeo(F ? 1 : 0), [0, .083, 0]); if (F) tresses(S, F); else if (WHO.m && !o.shaved) { S.a(HR, beardGeo(WHO.m > 1), [0, .083, 0]); S.two(HR, tube([[.001, .0572, .0655], [.010, .0555, .0635], [.0185, .049, .0560]], .0033, 8, 5), [0, 0, 0]) } }
  for (const s of ['L', 'R']) { const up = o.sleeve ?? sk, lo = o.fore ?? sk, m = s === 'L' ? 1 : -1;
    S.on('arm' + s).a(up, limb(L_ARM), [0, 0, 0], [0, 0, 0], [b * m, 1, b]); if (o.sleeve !== undefined && lo === sk && !o.long) S.a(up, pleat([[.0445, -.02], [.043, .03], [.036, .055]], 7, .08, 30), [0, -.135, 0], [0, 0, 0], [b, 1, b]); S.on('fore' + s).a(lo, limb(L_FORE), [0, 0, 0], [0, 0, 0], [b * m, 1, b]); hand(S, s, o.hand ?? sk, b) }
  if (!o.robe) { const hx = .066 * w; S.bone('legL', 'hips', hx, -.02, 0).bone('shinL', 'legL', 0, -.23, 0).bone('legR', 'hips', -hx, -.02, 0).bone('shinR', 'legR', 0, -.23, 0);
    for (const s of ['L', 'R']) { const th = o.thigh ?? sk, sh = o.shin ?? sk, bare = o.boot === undefined && o.shin === undefined, bt = o.boot ?? (bare ? sk : LE);
      S.on('leg' + s).a(th, limb(L_THIGH, 16), [0, 0, 0], [0, 0, 0], [b, 1, b]); S.on('shin' + s).a(sh, limb(L_SHIN, 16), [0, 0, 0], [0, 0, 0], [b, 1, b]).a(bt, limb(L_FOOT), [0, -.25, .002], [HP, 0, 0]); if (bare) sandal(S, s, b); else S.a(bt, lat([[.034, -.03], [.0365, 0], [.0345, .035]], 16), [0, -.2, 0], [0, 0, 0], [b, 1, b * 1.08]).a(DK, box(.063, .012, .139, .005), [0, -.2665, .023]) } }
  if (o.skirt !== undefined) S.on('hips').a(o.skirt, pleat([[.176, -.185], [.160, -.11], [.143, -.045], [.119, .01], [.089, .055]], 13, .085), [0, 0, 0], [0, 0, 0], [w * Math.max(1, b * .97), 1, .84 * b], (x, y) => y < -.05 ? .16 : 0);
  if (o.robe) S.on('hips').a(o.robe, pleat([[.205, -.515], [.198, -.5], [.165, -.36], [.127, -.2], [.1, -.05], [.09, .06]], 9, .12, 84), [0, 0, 0], [0, 0, 0], [1, 1, .95], (x, y) => Math.max(0, -y - .2) * .22);
  return S }
export const grip = (S, s, f, fwd = 0) => { S.on('fore' + s).in([0, -.16 - fwd, .004], [HP, 0, 0]); f(S); return S.out() };

/* standing poses */
export const STAND = { legL: [-.10, .12, .05], shinL: [.10, 0, 0], legR: [.12, -.16, -.05], shinR: [.12, 0, 0] };
export const POSE = {
  spear: { ...STAND, armR: [-.32, 0, -.20], foreR: [-1.22, 0, 0], armL: [-.45, 0, .16], foreL: [-1.1, 0, 0], head: [0, .12, 0] },
  sword: { ...STAND, armR: [-.12, 0, -.32], foreR: [-1.1, 0, -.1], armL: [-.5, 0, .14], foreL: [-1.05, 0, 0], chest: [.03, .14, 0], head: [0, -.12, 0] },
  aim: { legL: [-.28, .15, .05], shinL: [.30, 0, 0], legR: [.26, -.3, -.07], shinR: [.18, 0, 0], chest: [.10, -.34, 0], head: [.02, .30, -.06], armR: [-.52, .15, -.34], foreR: [-1.32, 0, .5], armL: [-1.12, 0, -.34], foreL: [-.55, 0, -.38] },
  staff: { ...STAND, armR: [-.5, 0, -.32], foreR: [-1.05, 0, 0], armL: [.05, 0, .16], foreL: [-.35, 0, 0], head: [0, .1, 0] },
  hail: { ...STAND, armR: [-2.5, 0, -.35], foreR: [-.35, 0, 0], armL: [.12, 0, .3], foreL: [-1.2, 0, -.6], head: [-.08, -.1, 0] },
  ride: { legL: [-1.15, .15, .52], shinL: [1.15, 0, -.18], legR: [-1.15, -.15, -.52], shinR: [1.15, 0, .18], armR: [-.42, 0, -.34], foreR: [-1.1, 0, 0], armL: [-.7, 0, .1], foreL: [-.8, 0, -.2] },
};

/* ---------- classical armour ---------- */
export function lorica(S, m = MA, t = MB) { S.on('chest'); [[.096, 0], [.105, .04], [.114, .08], [.121, .12], [.12, .158]].forEach(([r, y]) => S.a(m, cyl(r + .004, r + .010, .043, 22, true), [0, y, 0], [0, 0, 0], [1.08, 1, .8])); S.a(m, lat([[.128, .166], [.112, .196], [.07, .226], [.05, .236]], 22), [0, 0, 0], [0, 0, 0], [1.05, 1, .8]);
  for (let i = 0; i < 4; i++) S.a(t, box(.024, .010, .008, .003), [0, .012 + i * .04, .088 + i * .0055]); for (const s of ['L', 'R']) { S.on('arm' + s); [[.067, .014], [.063, -.008], [.058, -.030]].forEach(([r, y]) => S.a(m, dome(r, 1.45, 14, 5), [0, y, 0], [0, 0, s === 'L' ? -.18 : .18])) } return S }
export function muscle(S, m = MB, t = MA) { S.on('chest').a(m, lat([[.088, -.035], [.092, 0], [.104, .06], [.123, .12], [.126, .162], [.104, .2], [.068, .222]], 22), [0, 0, 0], [0, 0, 0], [1.09, 1, .79]); S.two(m, sph(.05), [.045, .135, .066], [0, 0, 0], [1.08, .72, .5]); for (let i = 0; i < 3; i++) S.two(m, sph(.02, 8, 6), [.018, .078 - i * .032, .076 - i * .004], [0, 0, 0], [1, .8, .5]);
  S.a(t, tor(.092, .006), [0, -.03, 0], [HP, 0, 0], [1.1, .82, 1]).a(t, tor(.067, .005), [0, .222, 0], [HP, 0, 0], [1.1, .8, 1]); for (const s of ['L', 'R']) S.on('arm' + s).a(m, dome(.06, 1.35, 14, 5), [0, .008, 0], [0, 0, s === 'L' ? -.2 : .2]); return S }
export function pteruges(S, slot = LE, stud = MB, n = 14, len = .1, r = .104, y = -.075) { S.on('hips'); for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.sin(a), z = Math.cos(a); S.in([x * r * 1.62, y - .012, z * r * 1.36], [-z * .2, a, x * .2]).a(slot, box(.036, len, .011, .003), [0, 0, 0], [0, 0, 0], 1, .06).a(stud, sph(.0085, 6, 4), [0, -len * .36, .007]).out() } return S }
export function belt(S, slot = LE, buckle = MB) { return S.on('hips').a(slot, tor(.092, .0125, TAU, 22, 6), [0, .062, 0], [HP, 0, 0], [1.08, .86, 1.2]).a(buckle, box(.04, .03, .014, .004), [0, .062, .084]) }
export function greaves(S, m = MB) { for (const s of ['L', 'R']) S.on('shin' + s).a(m, cyl(.047, .034, .19, 12, true, -1.9, 3.8), [0, -.105, .001]).a(m, sph(.036, 8, 6), [0, .004, .016], [0, 0, 0], [1, 1.1, .8]); return S }
export function bracers(S, m = LE) { for (const s of ['L', 'R']) S.on('fore' + s).a(m, cyl(.038, .031, .085, 10), [0, -.09, 0]); return S }
export function cape(S, slot = CA, o = {}) { S.on('chest').a(slot, drape(o.w0 || .27, o.w1 || .44, o.h || .56, o.back || .16, o.folds || 4, .075), [0, .215, o.z ?? -.066], [0, 0, 0], 1, (x, y) => { const t = -y / (o.h || .56); return t * t }); return S.two(MB, sph(.018, 8, 6), [.09, .208, .058], [0, 0, 0], [1, 1, .5]) }
export function galea(S, o = {}) { S.on('head').a(MA, dome(.078, 1.72, 18, 8), [0, .088, 0], [0, 0, 0], [.98, 1.06, 1.1]).a(MB, tor(.078, .0065, PI, 16, 5), [0, .092, .006], [HP, 0, 0], [1, 1.1, 1.3]).a(MA, cyl(.082, .118, .026, 16, true, HP + .35, PI - .7), [0, .036, -.006]).a(MB, tor(.115, .004, PI - .7, 14, 4), [0, .024, -.006], [HP, 0, 0], [1, -1, 1]);
  S.two(MA, poly([[0, .06], [.05, .055], [.055, .015], [.035, -.03], [.008, -.018], [-.004, .02]], .010, .003), [.064, .034, .046], [0, -HP + .22, 0]).a(MB, cyl(.008, .011, .03, 6), [0, .176, 0]);
  if (o.crest !== 0) S.a(PL, brush(.094, .158, .35, PI - .35, .036), [0, .082, 0], [0, o.across ? 0 : HP, 0], 1, (x, y) => Math.max(0, y - .1) * 1.6).a(MB, tor(.092, .0055, PI - .7, 14, 4), [0, .082, 0], [0, o.across ? 0 : HP, .35], 1); return S }
export function corinthian(S, o = {}) { S.on('head').a(o.m ?? MB, lat([[.058, -.022], [.068, .0], [.074, .035], [.079, .075], [.078, .112], [.062, .15], [.03, .168], [0, .172]], 20), [0, 0, 0], [0, 0, 0], [.98, 1, 1.1]);
  S.two(DK, sph(.018, 8, 6), [.028, .079, .072], [0, .25, .12], [1.25, .62, .5]).a(DK, box(.014, .075, .02, .004), [0, .022, .078]).a(MA, box(.013, .055, .014, .004), [0, .066, .088], [-.08, 0, 0]).a(MA, tor(.079, .005, 2.2, 14, 4), [0, .108, 0], [HP, 0, HP - 1.1], [1, 1.1, 1]);
  if (o.crest !== 0) S.a(PL, brush(.09, .165, -.25, PI - .1, .034), [0, .082, -.004], [0, HP, 0], 1, (x, y) => Math.max(0, y - .08 + Math.max(0, x) * .6) * 1.5).a(MA, tor(.088, .006, PI, 14, 4), [0, .082, -.002], [0, HP, 0]); return S }
export function aspis(S, emblem = 'lambda', face = CA) { return grip(S, 'L', () => { S.in([.0, .0, .05]); S.a(face, dome(.42, .43, 26, 5), [0, 0, -.378], [HP, 0, 0]).a(MB, tor(.175, .012, TAU, 30, 6), [0, 0, .0]).a(LE, cyl(.17, .17, .006, 24), [0, 0, -.004], [HP, 0, 0]);
  if (emblem === 'lambda') S.a(MB, box(.026, .2, .012, .003), [.042, .0, .038], [-.02, .1, .4]).a(MB, box(.026, .2, .012, .003), [-.042, .0, .038], [-.02, -.1, -.4]); else if (emblem === 'sun') S.a(MB, star(8, .115, .05, .014), [0, 0, .042]); else S.a(MB, star(5, .11, .045, .014), [0, 0, .042]); S.out() }) }
export function scutum(S) { return grip(S, 'L', () => { S.in([.01, -.05, -.20]); const a = .62, R = .27; S.a(CA, cyl(R, R, .43, 14, true, -a, a * 2), [0, 0, 0]).a(LE, cyl(R - .008, R - .008, .425, 14, true, -a, a * 2), [0, 0, 0]);
  for (const y of [-.215, .215]) S.a(MB, tor(R - .002, .008, a * 2, 14, 5), [0, y, 0], [HP, 0, HP - a]); for (const s of [-1, 1]) S.a(MB, cyl(.008, .008, .43, 6), [Math.sin(a) * R * s, 0, Math.cos(a) * R]);
  S.a(MB, dome(.042, HP, 14, 5), [0, 0, R - .004], [HP, 0, 0]).a(MB, tor(.05, .005, TAU, 16, 4), [0, 0, R]); for (const s of [-1, 1]) for (const t of [-1, 1]) { S.a(MB, leaf(.13, .032), [s * .02, t * .058, R + .001], [0, s * .18, -s * (t > 0 ? .32 : PI - .32)]).a(MB, leaf(.10, .028), [s * .048, t * .048, R - .003], [0, s * .32, -s * (t > 0 ? .85 : PI - .85)]) } S.out() }) }

/* ---------- arms ---------- */
export const spear = (S, s, len = .95, o = {}) => grip(S, s, () => { S.a(WD, cyl(.0095, .0105, len, 7), [0, len * .5 - (o.low ?? .36), 0]); const y = len - (o.low ?? .36); S.a(MA, poly([[0, 0], [.021, .03], [.017, .055], [0, .13], [-.017, .055], [-.021, .03]], .012, .004), [0, y - .01, 0]).a(MB, cyl(.0135, .0115, .035, 7), [0, y - .016, 0]).a(MB, cone(.0115, .05, 6), [0, -(o.low ?? .36) - .02, 0], [PI, 0, 0]) });
export const sword = (S, s, l = .3, o = {}) => grip(S, s, () => { const w = o.w || .021; S.a(o.m ?? MA, poly([[w, 0], [w * .86, l * .55], [w, l * .78], [0, l], [-w, l * .78], [-w * .86, l * .55], [-w, 0]], .012, .0045), [0, .04, 0]).a(MB, box(.082, .017, .024, .006), [0, .035, 0]).a(LE, cyl(.0105, .0105, .066, 7), [0, -.004, 0]).a(MB, sph(.0165, 8, 6), [0, -.043, 0]) });
export const blade = (S, s, l = .44, slot = G1) => grip(S, s, () => { S.a(slot, poly([[-.012, 0], [.02, .05], [.034, l * .45], [.022, l * .8], [-.018, l], [-.004, l * .72], [.004, l * .4], [-.014, .08]], .014, .006), [0, .03, 0]).a(MA, cyl(.013, .016, .1, 8), [0, -.015, 0]).a(MB, tor(.02, .005, TAU, 10, 5), [0, .032, 0], [HP, 0, 0]) });
export const staff = (S, s, len, top) => grip(S, s, () => { S.a(WD, cyl(.011, .013, len, 7), [0, len * .5 - .5, 0]); S.in([0, len - .5, 0]); top(S); S.out() });
/* guns point along +z in grip space; the stock sits back towards the shoulder */
export function rifle(S, s, o = {}) { const l = o.l || .3, b = o.body ?? DK; return grip(S, s, () => { S.in([o.x || 0, .036, o.z ?? .02]); S.a(b, box(.03, .046, .17, .006), [0, 0, 0]).a(b, box(.026, .035, .12, .008), [0, .004, .125]).a(DK, cyl(.0072, .0072, l, 8), [0, .010, .15 + l * .4], [HP, 0, 0]).a(DK, cyl(.011, .011, .04, 8), [0, .010, .15 + l * .9], [HP, 0, 0]);
  S.a(b, box(.024, .05, .1, .008), [0, -.006, -.13], [-.12, 0, 0]).a(o.mag ?? DK, box(.02, .085, .034, .005), [0, -.055, .035], [o.curve || .12, 0, 0]).a(b, box(.02, .05, .026, .006), [0, -.04, -.045], [-.3, 0, 0]); if (o.scope) S.a(DK, cyl(.013, .013, .11, 10), [0, .046, .01], [HP, 0, 0]).a(o.glass ?? G1, cyl(.0115, .0115, .006, 10), [0, .046, .067], [HP, 0, 0]).a(DK, box(.012, .02, .03, .003), [0, .03, .01]); else S.a(DK, box(.012, .018, .032, .003), [0, .031, .0]).a(o.glass ?? G1, box(.009, .009, .004, .001), [0, .033, .018]);
  if (o.wood) S.a(WD, box(.029, .033, .11, .010), [0, .0, .12]).a(WD, box(.026, .05, .105, .010), [0, -.006, -.13], [-.12, 0, 0]); if (o.bipod) S.two(DK, cyl(.004, .004, .1, 5), [.02, -.04, .24], [0, 0, .4]); if (o.box) S.a(o.mag ?? DK, box(.05, .06, .05, .006), [.0, -.055, .03]); if (o.under) S.a(DK, cyl(.012, .012, .09, 8), [0, -.022, .16], [HP, 0, 0]); S.out() }) }
export const launcher = (S, s) => grip(S, s, () => { S.a(MA, cyl(.03, .03, .42, 12), [0, .07, .02], [HP, 0, 0]).a(DK, cyl(.038, .032, .06, 12), [0, .07, -.2], [HP, 0, 0]).a(CB, cone(.036, .11, 12), [0, .07, .28], [HP, 0, 0]).a(DK, box(.02, .06, .026, .006), [0, .02, .03]).a(DK, box(.02, .04, .05, .004), [.03, .1, .08]).a(G1, box(.012, .014, .004, .001), [.03, .1, .107]) });

/* ---------- modern and future kit ---------- */
export function vest(S, o = {}) { const c = o.c ?? CB; S.on('chest').a(c, box(.2, .17, .165, .03), [0, .09, 0]).a(c, box(.15, .06, .15, .02), [0, .185, 0]); for (let i = -1; i <= 1; i++) S.a(o.pouch ?? c, box(.05, .066, .028, .008), [i * .057, .05, .092]).a(DK, box(.04, .012, .006, .002), [i * .057, .078, .106]); S.a(DK, box(.036, .07, .024, .006), [.075, .145, .086]).a(DK, cyl(.003, .003, .1, 5), [.088, .215, .086]);
  if (o.patch !== undefined) S.a(o.patch, box(.048, .03, .006, .002), [-.045, .142, .086]); if (o.pack) S.a(o.pack, box(.17, .21, .09, .025), [0, .09, -.115]).a(o.pack, cyl(.03, .03, .19, 10), [0, .21, -.115], [0, 0, HP]).a(o.pack, box(.1, .08, .04, .014), [0, .05, -.17]); S.on('hips').a(DK, tor(.093, .012, TAU, 20, 5), [0, .05, 0], [HP, 0, 0], [1.08, .88, 1.3]).a(DK, box(.035, .07, .05, .008), [-.115, -.015, 0]).a(c, box(.05, .05, .04, .008), [.1, .03, -.02]); return S }
export function kneepads(S, c = DK) { for (const s of ['L', 'R']) S.on('shin' + s).a(c, box(.068, .07, .03, .014), [0, .004, .036]); return S }
export function ballistic(S, o = {}) { S.on('head').a(o.c ?? CB, dome(.082, 1.62, 18, 8), [0, .086, -.002], [0, 0, 0], [.98, 1.02, 1.1]); if (o.rail !== 0) S.two(DK, box(.012, .026, .07, .005), [.078, .092, -.004]).a(DK, box(.03, .034, .016, .004), [0, .132, .078], [-.35, 0, 0]); if (o.mask) S.a(o.mask, sph(.0645, 14, 10), [0, .072, .002], [0, 0, 0], [.95, 1.1, 1.02]); if (o.goggles) S.a(DK, box(.108, .036, .03, .012), [0, .09, .054]).a(o.goggles, box(.094, .025, .012, .006), [0, .09, .068]);
  if (o.nvg) S.a(DK, box(.05, .03, .03, .006), [0, .145, .086]).two(DK, cyl(.0125, .0125, .05, 8), [.018, .15, .115], [HP, 0, 0]).two(o.nvg, cyl(.0105, .0105, .004, 8), [.018, .15, .142], [HP, 0, 0]); if (o.ears) S.two(DK, sph(.024, 8, 6), [.07, .068, 0], [0, 0, 0], [.6, 1.2, 1]); if (o.gas) S.a(DK, sph(.034, 10, 8), [0, .044, .062], [0, 0, 0], [1, 1, .9]).a(DK, cyl(.02, .02, .03, 10), [.0, .036, .095], [HP, 0, 0]).two(DK, cyl(.017, .017, .03, 8), [.034, .034, .07], [HP, .6, 0]); return S }
export function powerArmour(S, o = {}) { const m = o.m ?? MA, t = o.t ?? MB;
  S.on('chest').a(m, box(.25, .13, .18, .04), [0, .145, 0]).two(m, box(.108, .1, .05, .022), [.058, .142, .084], [-.12, .16, .05]).a(DK, box(.17, .11, .13, .03), [0, .035, 0]); for (let i = 0; i < 3; i++) S.a(m, box(.09 - i * .012, .03, .03, .008), [0, .062 - i * .034, .066 - i * .003]); S.a(t, box(.02, .055, .012, .004), [0, .145, .114]).a(DK, tor(.06, .018, TAU, 16, 6), [0, .222, 0], [HP, 0, 0], [1.1, .9, 1]);
  S.a(m, box(.18, .19, .08, .025), [0, .11, -.108]).a(DK, box(.1, .13, .03, .01), [0, .11, -.15]).two(G1, box(.012, .07, .008, .003), [.036, .12, -.166]); S.on('hips').a(m, box(.08, .07, .05, .018), [0, .0, .075], [.1, 0, 0]).two(m, box(.05, .1, .1, .018), [.105, -.02, 0], [0, 0, .16]).a(DK, tor(.092, .014, TAU, 18, 6), [0, .058, 0], [HP, 0, 0], [1.08, .88, 1.2]);
  for (const s of ['L', 'R']) { const q = s === 'L' ? 1 : -1; S.on('arm' + s).a(m, box(.115, .105, .125, .036), [q * .02, .012, 0], [0, 0, -q * .16]).a(t, box(.014, .055, .07, .005), [q * .08, .012, 0], [0, 0, -q * .16]).a(m, box(.074, .075, .074, .02), [0, -.105, 0]); S.on('fore' + s).a(m, box(.076, .11, .078, .02), [0, -.076, 0]).a(DK, sph(.038, 10, 8), [0, 0, 0]).a(t, box(.02, .06, .012, .004), [q * .036, -.075, 0]);
    if (!o.robe) { S.on('leg' + s).a(m, box(.108, .15, .112, .03), [q * .004, -.11, .006]); S.on('shin' + s).a(m, box(.084, .064, .06, .02), [0, .004, .034]).a(m, box(.092, .15, .1, .028), [0, -.125, .002]).a(t, box(.02, .08, .012, .004), [0, -.12, .054]).a(m, box(.082, .06, .15, .022), [0, -.246, .024]) } } return S }
export function visorHelm(S, o = {}) { const m = o.m ?? MA; S.on('head').a(m, sph(.083, 18, 12), [0, .086, -.004], [0, 0, 0], [.94, 1.04, 1.1]).a(o.v ?? GL, shell(.086, HP - 1.02, 2.04, 1.12, .74, 16, 7), [0, .082, .002], [0, 0, 0], [.95, 1, 1.12]).a(m, box(.066, .044, .062, .016), [0, .03, .052], [.12, 0, 0]).two(DK, box(.012, .026, .03, .004), [.026, .024, .078], [0, .3, 0]).two(m, cyl(.026, .03, .02, 10), [.08, .074, 0], [0, 0, HP]).two(o.lamp ?? G1, box(.008, .018, .012, .003), [.083, .112, .034]);
  S.a(m, poly([[-.09, .0], [.075, .0], [.06, .024], [-.055, .03], [-.092, .018]], .034, .008), [0, .158, -.006], [0, -HP, 0]); if (o.peak) S.a(m, box(.12, .012, .06, .005), [0, .128, .078], [.22, 0, 0]); return S }

/* ---------- beasts ---------- */
export function horse(S, o = {}) { S.k = o.k || .92; const L = BASE_H / S.k, h = o.hide ?? HD; S.bone('body', 'root', 0, .47 + L, 0).bone('neck', 'body', 0, .075, .205).bone('muzz', 'neck', 0, .205, .1).bone('tail', 'body', 0, .07, -.27);
  for (const [n, x, z] of [['fl', .072, .175], ['fr', -.072, .175], ['bl', .078, -.18], ['br', -.078, -.18]]) S.bone(n, 'body', x, -.045, z).bone(n + '2', n, 0, -.205, 0);
  S.on('body').a(h, sph(.128, 18, 12), [0, 0, 0], [0, 0, 0], [.93, .98, 1.85]).a(h, sph(.118), [0, .012, .165], [0, 0, 0], [.94, 1.06, .95]).a(h, sph(.13), [0, .018, -.17], [0, 0, 0], [.98, 1, .98]);
  S.on('neck').a(h, cyl(.056, .1, .28, 14), [0, .088, .042], [.46, 0, 0], [.8, 1, 1.12]).a(h, sph(.092), [0, -.01, -.008], [0, 0, 0], [.85, 1, 1]); for (let i = 0; i < 8; i++) { const t = i / 7; S.a(o.mane ?? PL, leaf(.13, .055, .02), [0, .02 + t * .19, -.062 + t * .092], [-1.75 + t * .25, 0, .28 * (i % 2 ? 1 : -1)], 1, (x, y) => y * 3.2) }
  S.on('muzz').a(h, sph(.062, 14, 10), [0, .012, .012], [0, 0, 0], [.8, .95, 1.12]).a(h, cyl(.036, .052, .15, 12), [0, -.036, .088], [HP + .52, 0, 0], [.86, 1, 1]).a(h, sph(.038, 10, 8), [0, -.074, .152], [0, 0, 0], [.9, .92, .95]).two(DK, sph(.0095, 6, 5), [.045, .018, .042]).two(DK, sph(.007, 5, 4), [.018, -.07, .186]).two(h, cone(.017, .058, 6), [.03, .078, -.012], [-.2, 0, -.18]).a(o.mane ?? PL, leaf(.09, .05, .02), [0, .072, .0], [2.4, 0, 0], 1, (x, y) => y * 2);
  S.on('tail').a(o.mane ?? PL, tube([[0, 0, 0], [0, .03, -.06], [0, -.05, -.12], [0, -.2, -.13], [0, -.3, -.1]], .024, 14, 7), [0, 0, 0], [0, 0, 0], [1.2, 1, 1], (x, y) => Math.max(0, -y) * 2.4);
  for (const n of ['fl', 'fr', 'bl', 'br']) { const back = n[0] === 'b'; S.on(n).a(h, cyl(back ? .068 : .054, .034, .215, 12), [0, -.09, 0], [0, 0, 0], [.82, 1, 1.1]); S.on(n + '2').a(h, sph(.034, 10, 8)).a(h, cyl(.03, .021, .165, 10), [0, -.085, 0]).a(h, sph(.027, 8, 6), [0, -.168, 0]).a(o.hoof ?? DK, cyl(.026, .037, .042, 10), [0, -.2, .006]) }
  if (o.cloth !== undefined) S.on('body').a(o.cloth, cyl(.134, .162, .2, 22, true, -HP * 1.05, PI * 1.05), [0, -.008, -.01], [HP, 0, HP], [1.12, 1.12, 1.05]).a(MB, tor(.142, .006, PI, 20, 4), [0, -.01, .092], [0, 0, 0], [.95, 1.0, 1]).a(MB, tor(.142, .006, PI, 20, 4), [0, -.01, -.112], [0, 0, 0], [.95, 1.0, 1]).a(LE, box(.1, .035, .15, .015), [0, .132, -.01]);
  if (o.barding !== undefined) { S.on('body').a(o.barding, shell(.126, HP - 1.15, 2.3, 1.12, .82, 16, 6), [0, .004, .172], [0, 0, 0], [.94, 1.06, 1]).a(o.barding, tor(.123, .006, 2.3, 16, 4), [0, .062, .168], [HP, 0, HP - 1.15], [.9, .9, 1]); for (let i = -2; i <= 2; i++) S.a(MA, sph(.0105, 7, 5), [Math.sin(i * .42) * .116, .008, .172 + Math.cos(i * .42) * .126]); S.on('muzz').a(o.barding, box(.05, .15, .016, .007), [0, -.008, .112], [-1.02, 0, 0]).a(o.barding, sph(.03, 8, 6), [0, .042, .05], [0, 0, 0], [1, 1, .6]) } return S }
export const REAR = { body: [-.42, 0, 0, 0, .05, -.05], neck: [.12, 0, 0], muzz: [.22, 0, 0], fl: [-1.25, 0, 0], fl2: [1.75, 0, 0], fr: [-.8, 0, 0], fr2: [1.55, 0, 0], bl: [.62, 0, 0], bl2: [-.28, 0, 0], br: [.42, 0, 0], br2: [-.02, 0, 0], tail: [.35, 0, 0] };
export const TROT = { neck: [.05, 0, 0], fl: [-.55, 0, 0], fl2: [.95, 0, 0], br: [-.18, 0, 0], br2: [.25, 0, 0] };
export function wings(S, parent, x, y, z, o = {}) { const k = o.span || .5, sl = o.slot ?? MB, s2 = o.slot2 ?? sl;
  for (const s of [1, -1]) { const n = s > 0 ? 'wingL' : 'wingR'; S.bone(n, parent, s * x, y, z); S.a(sl, tube([[0, 0, 0], [s * k * .2, k * .24, -.02], [s * k * .5, k * .36, -.03]], .017, 10, 6)); const ft = [[11, 1, .125, sl], [9, .7, .1, s2], [7, .44, .09, sl]];
    ft.forEach(([c, l, w, slot], row) => { for (let i = 0; i < c; i++) { const t = i / (c - 1), ang = lerp(2.75, 1.05, Math.pow(t, .8)), bx = lerp(.02, k * .5, t), by = lerp(.0, k * .36, Math.sqrt(t)); S.a(slot, leaf(k * l * lerp(.62, 1, t), w * k * 1.4, .009), [s * bx, by, -.02 + row * .010 + t * .004], [0, s * .05, -s * ang + (s > 0 ? 0 : 0)], 1, (xx, yy) => yy * .35) } }) } return S }
