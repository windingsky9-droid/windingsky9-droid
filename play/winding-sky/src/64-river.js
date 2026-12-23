/* =====================================================================
   10. The winding river. It keeps to the ecliptic, the road the Sun, the
   Moon and the planets take across the sky, so there is always a sign of the
   zodiac above it. It clears the mountains and, once a lap, falls into the sea.
   ===================================================================== */
const RIV = { n: 512, p: new Float32Array(2048), t: new Float32Array(2048), len: 1, dip: 0, start: 0, dipDir: [0, 1, 0], gate: new Float32Array(12) };
const ECL = 23.4393 * DEG;
/* ecliptic longitude and latitude (radians) -> direction in the world, by the sky as it stands now */
function ecliptic(o, L, B) {
  const m = F.uSkyM, cb = Math.cos(B), x = cb * Math.cos(L), y0 = cb * Math.sin(L), z0 = Math.sin(B), y = y0 * Math.cos(ECL) - z0 * Math.sin(ECL), z = y0 * Math.sin(ECL) + z0 * Math.cos(ECL);
  return set3(o, m[0] * x + m[4] * y, z, m[2] * x + m[6] * y);
}
/* the ground a lap would pass over at this hour: how good is it to look at in the morning light? */
function chooseHour(r) {
  const sun = SKY.eph.Sun.lon * DEG, d = [0, 0, 0], e = [0, 0, 0]; let best = -1e9, at = 0;
  for (let k = 0; k < 72; k++) {
    SKY.spin = k / 72 * TAU; placeSky(); ecliptic(d, sun - 50 * DEG, 0); const b0 = cross([0, 0, 0], [0, 1, 0], d); norm(b0, b0); const b1 = cross([0, 0, 0], d, b0);
    let wet = 0, land = 0, high = 0; for (let i = 0; i < 60; i++) { const a = i * 2.39996, q = Math.sqrt((i + .5) / 60) * .34; for (let j = 0; j < 3; j++) e[j] = d[j] + (b0[j] * Math.cos(a) + b1[j] * Math.sin(a)) * q; const h = heightAt(norm(e, e)); if (q < .085) wet += h < -2 ? 1 : -1.5; else if (h > 1) { land++; high = Math.max(high, h); } }
    const s = wet * 1.2 + 12 - Math.abs(land / 56 - .5) * 34 + high * .12 + r() * 1.5; if (s > best) { best = s; at = SKY.spin; }
  }
  SKY.spin = at; placeSky(); return at;
}
function layRiver(r) {
  const n = RIV.n, P = RIV.p, T = RIV.t, top = new Float32Array(n), alt = new Float32Array(n), tmp = new Float32Array(n), dirs = new Float32Array(n * 3), d = [0, 0, 0], e = [0, 0, 0], g = [0, 0, 0], sun = SKY.eph.Sun.lon * DEG, wob = [];
  for (let k = 2; k < 7; k++) wob.push([k, r.range(.07, .2) / Math.pow(k - 1, .45), r() * TAU]);
  const ease = L => sstep(0, .5, Math.abs(Math.atan2(Math.sin(L - sun + 50 * DEG), Math.cos(L - sun + 50 * DEG))));   // straight through the chosen bay
  for (let i = 0; i < n; i++) { const L = i / n * TAU; let B = 0; for (const w of wob) B += w[1] * Math.sin(w[0] * L + w[2]); ecliptic(d, L, B * ease(L)); dirs.set(d, i * 3); }
  /* the tallest ground near each point, then a height that clears it, smoothed until it reads as water and not as a graph */
  for (let i = 0; i < n; i++) { let h = -30; for (let j = -5; j <= 5; j++) { const k = ((i + j + n) % n) * 3; set3(d, dirs[k], dirs[k + 1], dirs[k + 2]); h = Math.max(h, heightAt(d)); } top[i] = Math.max(h, 0); }
  const ph = r() * TAU, base = i => 45 + 13 * Math.sin(i / n * TAU * 3 + ph) + 7 * Math.sin(i / n * TAU * 7 + ph * 2);
  for (let i = 0; i < n; i++) alt[i] = Math.max(base(i), top[i] + 24);
  RIV.dip = Math.round(((sun - 50 * DEG) / TAU % 1 + 1) % 1 * n) % n; set3(RIV.dipDir, dirs[RIV.dip * 3], dirs[RIV.dip * 3 + 1], dirs[RIV.dip * 3 + 2]);
  const wet = top[RIV.dip] <= 0; for (let pass = 0; pass < 34; pass++) {
    for (let i = 0; i < n; i++) tmp[i] = (alt[(i + n - 1) % n] + 2 * alt[i] + alt[(i + 1) % n]) / 4;
    for (let i = 0; i < n; i++) { alt[i] = Math.max(tmp[i], top[i] + 19); if (wet) { let k = Math.abs(i - RIV.dip); k = Math.min(k, n - k); if (k < 9) alt[i] = mix(alt[i], 0, .5); } }
  }
  if (wet) for (let i = 0; i < n; i++) { let k = Math.abs(i - RIV.dip); k = Math.min(k, n - k); alt[i] = mix(-1.5, alt[i], sstep(5, 22, k)); if (k > 14) alt[i] = Math.max(alt[i], Math.min(top[i] + 14, 60) * sstep(14, 24, k)); }
  for (let pass = 0; pass < 3; pass++) { for (let i = 0; i < n; i++) tmp[i] = (alt[(i + n - 1) % n] + 2 * alt[i] + alt[(i + 1) % n]) / 4; alt.set(tmp); }
  RIV.wet = wet; RIV.start = RIV.dip - 62; let s = 0; const a = r() * TAU;
  for (let i = 0; i < n; i++) { const R = RADIUS + alt[i], k = i * 4, near = sstep(26, 4, Math.min(Math.abs(i - RIV.dip), n - Math.abs(i - RIV.dip))); P[k] = dirs[i * 3] * R; P[k + 1] = dirs[i * 3 + 1] * R; P[k + 2] = dirs[i * 3 + 2] * R; P[k + 3] = (8.4 + 1.5 * Math.sin(i / n * TAU * 9 + a) + 1.1 * Math.sin(i / n * TAU * 23 + a * 3)) * (1 + .35 * near); }
  for (let i = 0; i < n; i++) { const k = i * 4, b = (i + n - 1) % n * 4, c = (i + 1) % n * 4; set3(d, P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]); norm(d, d); T.set(d, k); T[k + 3] = s; s += Math.hypot(P[c] - P[k], P[c + 1] - P[k + 1], P[c + 2] - P[k + 2]); }
  RIV.len = s; for (let i = 0; i < n; i++) T[i * 4 + 3] /= s;
  gl.activeTexture(gl.TEXTURE31); if (!RIV.tex) RIV.tex = tex2D(n, 2, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE); gl.bindTexture(gl.TEXTURE_2D, RIV.tex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, 1, gl.RGBA, gl.FLOAT, P); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 1, n, 1, gl.RGBA, gl.FLOAT, T);
  for (let k = 0; k < 12; k++) RIV.gate[k] = (k + .5) / 12 * n;                      // the middle of each sign's 30 degrees
}
/* centre of the river at sample s (any real number, it wraps); returns the radius there */
function riverAt(o, dir, s) {
  const n = RIV.n; s = ((s % n) + n) % n; const i = Math.floor(s), f = s - i, a = i * 4, b = (i + 1) % n * 4, P = RIV.p, T = RIV.t;
  o[0] = mix(P[a], P[b], f); o[1] = mix(P[a + 1], P[b + 1], f); o[2] = mix(P[a + 2], P[b + 2], f);
  if (dir) { dir[0] = mix(T[a], T[b], f); dir[1] = mix(T[a + 1], T[b + 1], f); dir[2] = mix(T[a + 2], T[b + 2], f); norm(dir, dir); } return mix(P[a + 3], P[b + 3], f);
}
/* the sample nearest to p, and how far away it is */
function nearestOnRiver(p) {
  const P = RIV.p; let best = 1e18, at = 0; for (let i = 0; i < RIV.n; i++) { const k = i * 4, x = P[k] - p[0], y = P[k + 1] - p[1], z = P[k + 2] - p[2], q = x * x + y * y + z * z; if (q < best) { best = q; at = i; } }
  nearestOnRiver.d = Math.sqrt(best); return at;
}

const RIVER = `
uniform sampler2D uRiv;
struct Bend { vec3 c, t, u, s; float r, along; };
Bend bendAt(float x) {                     // x in samples
  int n = textureSize(uRiv, 0).x, i = int(floor(x)); float f = x - float(i); int a = i % n, b = (i + 1) % n;
  vec4 p = mix(texelFetch(uRiv, ivec2(a, 0), 0), texelFetch(uRiv, ivec2(b, 0), 0), f), t0 = texelFetch(uRiv, ivec2(a, 1), 0), t1 = texelFetch(uRiv, ivec2(b, 1), 0);
  if (b == 0) t1.w = 1.; vec4 t = mix(t0, t1, f); Bend k; k.c = p.xyz; k.r = p.w; k.t = normalize(t.xyz); k.along = t.w; k.s = normalize(cross(k.t, k.c)); k.u = cross(k.s, k.t); return k;
}
`;
const RING = 24, REACH = 1024;             // sides of the ribbon, steps along it
const WIDE = 1.25, FLAT = .5;              // half width and half depth, as shares of the river's size
program('river', HEAD + RIVER + `
uniform sampler3D uN3; out vec3 vP, vU, vS, vT; out vec4 vQ;      // vQ: along (0..1), cosine and sine round the ribbon, size
void main() {
  int i = gl_VertexID / ${RING + 1}, j = gl_VertexID % ${RING + 1}; Bend b = bendAt(float(i) * ${RIV.n}. / ${REACH}.); float a = float(j) / ${RING}. * 6.2831853, c = cos(a), s = sin(a), t = uTime.x;
  float w = textureLod(uN3, vec3(b.along * 24. - t * .05, c * .16 + .5, s * .16 + .5), 0.).a + textureLod(uN3, vec3(b.along * 47. - t * .11, c * .2, s * .2), 0.).a * .3 - .65;
  float r = b.r * mix(.02, 1., uMisc.x) * mix(1., 1.7, smoothstep(300., 1200., uCam.w)); vP = b.c + (b.u * c * ${FLAT} * (1. + w * .9) + b.s * s * ${WIDE} * (1. + w * .5)) * r; vU = b.u; vS = b.s; vT = b.t; vQ = vec4(b.along, c, s, r); gl_Position = uVP * vec4(vP, 1.);
}`, HEAD + AIR + CLOUD + SHADOW + MIRROR + `
in vec3 vP, vU, vS, vT; in vec4 vQ; uniform sampler3D uG3; uniform sampler2D uScene, uSceneZ; uniform vec4 uRivK; layout(location = 0) out vec4 o;   // uRivK: whole turns of pattern along the river, eye is inside
float eyeDist(vec2 uv) { float z = textureLod(uSceneZ, uv, 0.).r; vec4 q = uIVP * vec4(uv * 2. - 1., z * 2. - 1., 1.); return distance(q.xyz / q.w, uCam.xyz); }
void main() {
  vec3 d = normalize(vP), V = uCam.xyz - vP; float dist = length(V), t = uTime.x; V /= dist; vec3 T = normalize(vT), U = normalize(vU), S = normalize(vS); vec2 a = normalize(vQ.yz), ax = vec2(${FLAT}, ${WIDE}) * vQ.w;
  vec3 N0 = normalize(U * a.x / ax.x + S * a.y / ax.y); if (uRivK.w > .5) N0 = -N0;
  /* silk: ripples drawn out along the current. Each scale fits the river a whole number of times, so there is no seam */
  float fine = smoothstep(170., 15., dist); vec4 g1 = texture(uG3, vec3(vQ.x * uRivK.x - t * .05, a * .3 + .5)), g2 = texture(uG3, vec3(vQ.x * uRivK.y - t * .13, a * .8 + .2)), g3 = texture(uG3, vec3(vQ.x * uRivK.z - t * .36, a * 2.1));
  vec3 g = (g1.rgb - .5) * .62 + (g2.rgb - .5) * .46 + (g3.rgb - .5) * .34 * fine, N = normalize(N0 - (T * g.x * .3 + U * g.y + S * g.z) * .5); if (dot(N, V) < .03) N = normalize(N + V * (.03 - dot(N, V)));
  /* how much water the eye looks through: the chord of an ellipse, or less when something is swimming in it */
  float nv = sat(dot(N0, V)); vec2 v = -vec2(dot(V, U), dot(V, S)) / ax, p = a; float chord = max(-2. * dot(p, v) / max(dot(v, v), 1e-5), 0.);
  vec2 uv = gl_FragCoord.xy * uRes.zw; float open = max(eyeDist(uv) - dist, 0.), deep = min(min(chord, open), 60.);
  vec3 bent = N - N0 * .8; vec2 edge = smoothstep(0., .1, uv) * smoothstep(1., .9, uv), off = -vec2(dot(bent, uCamR.xyz), dot(bent, uCamU.xyz)) * vec2(uRes.y * uRes.z, 1.) * min(.13, vQ.w * .6 / dist) * sat(deep * .2) * edge.x * edge.y; float d2 = eyeDist(uv + off); if (d2 < dist) off = vec2(0.); else deep = min(min(chord, 60.), max(d2 - dist, 0.));
  vec3 under = textureLod(uScene, uv + off, 0.).rgb, A = exp(-(uRivA.rgb + .034) * deep), key = keyLight(vP) * cloudShade(vP), amb = skyLight(d, d); if (textureLod(uSceneZ, uv + off, 0.).r >= 1.) under += skyMirror(vP, d, -V, .1);   // nothing behind but sky, which is painted later
  /* light gathered inside, and bright threads where the ripples focus it */
  float th = 1. - abs(g1.a - .5) * 11., th2 = 1. - abs(g2.a - .47) * 13., threads = pow(sat(th), 3.) * .5 + pow(sat(th2), 3.) * .8, fwd = pow(sat(dot(-V, uLgt.xyz)), 3.), rim = pow(1. - nv, 3.);
  float far = smoothstep(250., 900., uCam.w); vec3 tint = mix(uWatS.rgb, uRivG.rgb, .34) + .03, sunny = key * (.62 + .9 * fwd + .55 * sat(dot(N, uLgt.xyz))), body = tint * (sunny + amb * 2.2) * .42;
  float thick = 1. - exp(-deep * .095); vec3 col = under * A * mix(1., .80, thick) + body * thick + (key * .075 + amb * .16) * mix(uRivG.rgb, vec3(1.), .62) * (threads * smoothstep(0., .3, nv) * (.35 + thick) + rim * .8);
  col = mix(col, mix(mix(uWatS.rgb, uRivG.rgb, .7), vec3(.8, 1., .98), .16 + .34 * threads) * (key * .21 + amb * .6), far * .85);
  float f = .02 + .98 * pow(1. - sat(dot(N, V)), 5.); vec3 r = reflect(-V, normalize(mix(N0, N, .6))); col = mix(col, skyMirror(vP, d, normalize(r + d * max(0., .03 - dot(r, d)) * 1.5), .25) * vec3(.80, .96, 1.), f * .45);
  vec3 H = normalize(uLgt.xyz + V); float nh = sat(dot(N, H)), al = mix(.02, .1, smoothstep(30., 700., dist)), D = al / (nh * nh * (al - 1.) + 1.); col += key * min(D * D * 1.6, 20.) * step(0., dot(N0, uLgt.xyz) + .3);
  /* where it meets the sea, and where a wing touches it, it turns white; at night it carries its own light */
  float lift = length(vP) - R, n = texture(uN3, vP * .11 - T * t * .5).g, foam = smoothstep(3.2, .3, abs(lift) + n * 2.6 - .8); if (uBird.w > 0.) foam = max(foam, uBird.w * smoothstep(3.6, .6, distance(vP, uBird.xyz) + n * 2.2));
  col = mix(col, (key * .7 + amb) * .83, sat(foam) * .8);
  float dark = smoothstep(.12, -.12, dot(d, uSun.xyz)); col += uRivG.rgb * dark * uRivA.w * (threads * 1.5 + .22 * (1. - A.r) + rim * .5) * .12;
  o = vec4(col, 1.);
}`);
function buildRiver() {
  const idx = new Uint16Array(REACH * RING * 6); let k = 0;
  for (let i = 0; i < REACH; i++) for (let j = 0; j < RING; j++) { const a = i * (RING + 1) + j, b = a + RING + 1; idx[k++] = a; idx[k++] = b; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = b; idx[k++] = b + 1; }
  RIV.vao = gl.createVertexArray(); gl.bindVertexArray(RIV.vao); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); RIV.count = k;
}
/* how far p is from the middle of the water at sample i: below 1 is wet */
const rA = [0, 0, 0], rB = [0, 0, 0], rC = [0, 0, 0];
function inRiver(p, i) {
  const r = riverAt(rA, rB, i); for (let k = 0; k < 3; k++) rC[k] = p[k] - rA[k]; const along = dot(rC, rB); if (Math.abs(along) > 40) return 9;
  cross(rA, rB, rA); norm(rA, rA); const side = dot(rC, rA); cross(rA, rA, rB); return Math.hypot(side / (r * WIDE), dot(rC, rA) / (r * FLAT));
}
let eyeOn = -1;
GLASS.push(() => {
  if (!RIV.tex) return; const P = use('river'); bind('uRiv', gl.TEXTURE_2D, RIV.tex);
  eyeOn = nearestOnRiver(CAM.p); const inside = inRiver(CAM.p, eyeOn) < .9;
  gl.uniform4f(P.u.uRivK, Math.round(RIV.len * .0042), Math.round(RIV.len * .0105), Math.round(RIV.len * .034), inside ? 1 : 0);
  gl.enable(gl.CULL_FACE); gl.cullFace(inside ? gl.BACK : gl.FRONT); gl.bindVertexArray(RIV.vao); gl.drawElements(gl.TRIANGLES, RIV.count, gl.UNSIGNED_SHORT, 0); STATS.calls++; STATS.tris += RIV.count / 3; gl.disable(gl.CULL_FACE); gl.cullFace(gl.BACK);
});
