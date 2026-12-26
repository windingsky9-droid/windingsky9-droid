/* =====================================================================
   1. Small maths. Vectors are plain arrays or typed arrays, matrices are
   column-major Float32Arrays, and the hot paths write into an output
   argument so a frame allocates nothing.
   ===================================================================== */
const PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]);
const set3 = (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; return o; };
const copy = (o, a) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; };
const madd = (o, a, b, k) => { o[0] = a[0] + b[0] * k; o[1] = a[1] + b[1] * k; o[2] = a[2] + b[2] * k; return o; };
const scale = (o, a, k) => { o[0] = a[0] * k; o[1] = a[1] * k; o[2] = a[2] * k; return o; };
const lerp3 = (o, a, b, t) => { o[0] = mix(a[0], b[0], t); o[1] = mix(a[1], b[1], t); o[2] = mix(a[2], b[2], t); return o; };
const cross = (o, a, b) => {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0];
  o[0] = x; o[1] = y; o[2] = z; return o;
};
const norm = (o, a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; o[0] = a[0] / l; o[1] = a[1] / l; o[2] = a[2] / l; return o; };
/* remove from a its component along unit n, then normalise: "the part of a that is level ground here" */
const tangent = (o, a, n) => { const k = dot(a, n); return norm(o, set3(o, a[0] - n[0] * k, a[1] - n[1] * k, a[2] - n[2] * k)); };
/* rotate a about unit axis k */
const spin = (o, a, k, ang) => {
  const c = Math.cos(ang), s = Math.sin(ang), d = dot(a, k) * (1 - c);
  const x = a[0] * c + (k[1] * a[2] - k[2] * a[1]) * s + k[0] * d;
  const y = a[1] * c + (k[2] * a[0] - k[0] * a[2]) * s + k[1] * d;
  const z = a[2] * c + (k[0] * a[1] - k[1] * a[0]) * s + k[2] * d;
  return set3(o, x, y, z);
};
const M4 = {
  make: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(o, a, b) {
    for (let c = 0; c < 4; c++) {
      const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
      for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w;
    }
    return o;
  },
  persp(o, fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2); o.fill(0);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o;
  },
  ortho(o, w, h, n, f) { o.fill(0); o[0] = 1 / w; o[5] = 1 / h; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  view(o, p, r, u, f) {           // right, up, forward basis at p
    o[0] = r[0]; o[4] = r[1]; o[8] = r[2]; o[12] = -dot(r, p);
    o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[13] = -dot(u, p);
    o[2] = -f[0]; o[6] = -f[1]; o[10] = -f[2]; o[14] = dot(f, p);
    o[3] = o[7] = o[11] = 0; o[15] = 1; return o;
  },
  inv(o, m) {
    const b00 = m[0] * m[5] - m[1] * m[4], b01 = m[0] * m[6] - m[2] * m[4], b02 = m[0] * m[7] - m[3] * m[4], b03 = m[1] * m[6] - m[2] * m[5],
      b04 = m[1] * m[7] - m[3] * m[5], b05 = m[2] * m[7] - m[3] * m[6], b06 = m[8] * m[13] - m[9] * m[12], b07 = m[8] * m[14] - m[10] * m[12],
      b08 = m[8] * m[15] - m[11] * m[12], b09 = m[9] * m[14] - m[10] * m[13], b10 = m[9] * m[15] - m[11] * m[13], b11 = m[10] * m[15] - m[11] * m[14];
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7], m8 = m[8], m9 = m[9], mA = m[10], mB = m[11], mC = m[12], mD = m[13], mE = m[14], mF = m[15];
    o[0] = (m5 * b11 - m6 * b10 + m7 * b09) * d; o[1] = (m2 * b10 - m1 * b11 - m3 * b09) * d; o[2] = (mD * b05 - mE * b04 + mF * b03) * d; o[3] = (mA * b04 - m9 * b05 - mB * b03) * d;
    o[4] = (m6 * b08 - m4 * b11 - m7 * b07) * d; o[5] = (m0 * b11 - m2 * b08 + m3 * b07) * d; o[6] = (mE * b02 - mC * b05 - mF * b01) * d; o[7] = (m8 * b05 - mA * b02 + mB * b01) * d;
    o[8] = (m4 * b10 - m5 * b08 + m7 * b06) * d; o[9] = (m1 * b08 - m0 * b10 - m3 * b06) * d; o[10] = (mC * b04 - mD * b02 + mF * b00) * d; o[11] = (m9 * b02 - m8 * b04 - mB * b00) * d;
    o[12] = (m5 * b07 - m4 * b09 - m6 * b06) * d; o[13] = (m0 * b09 - m1 * b07 + m2 * b06) * d; o[14] = (mD * b01 - mC * b03 - mE * b00) * d; o[15] = (m8 * b03 - m9 * b01 + mA * b00) * d;
    return o;
  },
};
/* A seeded generator: the same words must always give the same world. */
function hashText(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; h = Math.imul(h, 3266489909) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  f.dir = () => { const z = f() * 2 - 1, p = f() * TAU, r = Math.sqrt(1 - z * z); return [r * Math.cos(p), z, r * Math.sin(p)]; };
  return f;
}
const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const hex = h => [lin(parseInt(h.slice(1, 3), 16) / 255), lin(parseInt(h.slice(3, 5), 16) / 255), lin(parseInt(h.slice(5, 7), 16) / 255)];

/* Cube-sphere: the same six faces, in the same orientation, as a GL cube map. */
const FACES = [
  [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]];
/* a, b in [-1, 1] on face f, with the tan() warp that makes cells nearly equal in area */
function faceDir(o, f, a, b) {
  const F = FACES[f], s = Math.tan(a * PI / 4), t = Math.tan(b * PI / 4);
  return norm(o, set3(o, F[0][0] + F[1][0] * s + F[2][0] * t, F[0][1] + F[1][1] * s + F[2][1] * t, F[0][2] + F[1][2] * s + F[2][2] * t));
}
