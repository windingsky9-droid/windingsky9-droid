/* =====================================================================
   13. Whales that swim in the sky's river, koi inside it, and whatever is
   falling through the air: petals, snow, rain, leaves, fireflies.
   ===================================================================== */
const LIFE = {};
program('beast', HEAD + PLACE + `out vec3 vP, vN, vO; out vec4 vU, vI;
void main() {
  vec3 p = aPos.xyz, n = aNor.xyz; float z = p.z * .5 + .5, ph = aI2.x, koi = aI2.w; vO = p;
  if (koi < .5) { float k = z * z * .17; p.y += sin(ph - z * 2.6) * k + aUv.z * sin(ph * .5 + .6) * .13; n.z -= cos(ph - z * 2.6) * k * 1.4 * n.y; }
  else { p.x += sin(ph - z * 3.6) * (.02 + z * z * .15); p.y *= 1.25; }
  vP = place(p); vN = turn(n); vU = aUv; vI = aI2; gl_Position = uVP * vec4(vP, 1.);
}`, HEAD + AIR + CLOUD + SHADOW + LIT + `in vec3 vP, vN, vO; in vec4 vU, vI; layout(location = 0) out vec4 o;
void main() {
  vec3 N = normalize(vN), V = normalize(uCam.xyz - vP), d = normalize(vP), c, glow = vec3(0); float n1 = texture(uN3, vO * .7 + vI.y).a, n2 = texture(uN3, vO * 3.1 + vI.y).a;
  if (vI.w < .5) {
    float belly = smoothstep(.03, -.07, vO.y - .02 + (n1 - .5) * .1 - smoothstep(.1, .8, vO.z) * .06) * step(vU.z, .001), pleat = .5 + .5 * sin(vU.y * 6.2831853 * 26.); c = mix(vec3(.045, .10, .165), vec3(.10, .19, .27), n2) * mix(.75, 1.2, n1); c = mix(c, vec3(.72, .79, .82) * mix(.62, 1., pleat * step(vO.z, .1) + step(.1, vO.z)), belly);
    float eye = smoothstep(.022, .016, distance(vec3(abs(vO.x), vO.y, vO.z), vec3(.226, .0, -.70))); c = mix(c, vec3(.01), eye); float dots = smoothstep(.655, .72, texture(uN3, vO * 2.3 + 4.).b) * (1. - belly); c = mix(c, vec3(.5, .62, .7), dots * .35);
    glow = uRivG.rgb * dots * smoothstep(.1, -.12, dot(d, uSun.xyz)) * .20;                                           // after dark they carry their own stars
  } else { float a = smoothstep(.50, .56, texture(uN3, vec3(vO.x * .5, 0., vO.z * .42) + vI.y).a), b = smoothstep(.60, .64, texture(uN3, vec3(vO.x * .7, .4, vO.z * .7) + vI.y * 3.).a); c = mix(vec3(.88, .86, .80), vec3(.85, .16, .03), a); c = mix(c, vec3(.03), b * step(.5, vI.z)); }
  float f = pow(1. - sat(dot(N, V)), 4.); o = vec4(lit(vP, N, c, vec3(0)) + skyLight(d, reflect(-V, N)) * (.04 + .5 * f) + glow, 1.);
}`);
program('beastDepth', HEAD + PLACE + `uniform mat4 uTo; void main() { vec3 p = aPos.xyz; float z = p.z * .5 + .5; if (aI2.w < .5) p.y += sin(aI2.x - z * 2.6) * z * z * .17; gl_Position = uTo * vec4(place(p), 1.); }`, HEAD + `void main() {}`);
/* a body lofted through stations [z, half width, half height, y, sweep], and thin fins laid through [from, to, chord, u] */
function loft(st, sides, rings, fins) {
  const v = [], idx = [], at = (t, k) => { const x = clamp(t * (st.length - 1), 0, st.length - 1.0001), i = Math.floor(x), f = x - i, g = j => st[clamp(j, 0, st.length - 1)][k], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
  const put = (P, U, V, uv) => { const base = v.length / 12, w = V + 1; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const p = P(i, j), a = P(Math.min(i + 1, U), j), b = P(Math.max(i - 1, 0), j), c = P(i, j + 1), e = P(i, j - 1), n = cross([0, 0, 0], [c[0] - e[0], c[1] - e[1], c[2] - e[2]], [a[0] - b[0], a[1] - b[1], a[2] - b[2]]); norm(n, n); v.push(...p, 0, ...n, 0, ...uv(i, j)); } for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = base + i * w + j, b = a + w; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
  put((i, j) => { const t = i / rings, a = j / sides * TAU, w = Math.max(at(t, 1), .001), h = Math.max(at(t, 2), .001), c = Math.cos(a), s = Math.sin(a); return [c * w, at(t, 3) + s * h, at(t, 0) + at(t, 4) * Math.abs(c) * Math.abs(c)]; }, rings, sides, (i, j) => [i / rings, j / sides, 0, 0]);
  for (const f of fins) put((i, j) => { const u = i / 7, a = j / 8 * TAU, w = f.chord * (1 - .72 * u * u) * (i === 7 ? .25 : 1); return [mix(f.a[0], f.b[0], u), mix(f.a[1], f.b[1], u) + Math.sin(a) * w * .13, mix(f.a[2], f.b[2], u * u * .4 + u * .6) + Math.cos(a) * w * f.s]; }, 7, 8, i => [.5, 0, i / 7, 0]);
  return [v, idx];
}
function buildLife() {
  const whale = [[-1, .015, .01, -.03, 0], [-.965, .12, .07, -.025, 0], [-.86, .195, .14, -.012, 0], [-.62, .245, .205, 0, 0], [-.3, .25, .222, 0, 0], [0, .215, .19, .008, 0], [.3, .15, .137, .024, 0], [.56, .085, .086, .036, 0], [.75, .05, .053, .04, 0], [.83, .075, .034, .04, .02], [.88, .24, .02, .04, .10], [.91, .36, .011, .04, .16], [.97, .34, .006, .04, .12], [.965, .03, .003, .04, 0]];
  LIFE.whales = herd(...loft(whale, 28, 56, [1, -1].map(s => ({ a: [.19 * s, -.09, -.46], b: [.66 * s, -.24, -.06], chord: .125, s })).concat([{ a: [0, .19, .22], b: [0, .27, .33], chord: .06, s: 1 }])), 12);
  const koi = [[-1, .02, .02, 0, 0], [-.92, .11, .10, 0, 0], [-.6, .17, .17, 0, 0], [-.15, .165, .18, 0, 0], [.3, .10, .12, 0, 0], [.56, .045, .06, 0, 0], [.68, .02, .07, 0, 0], [.95, .01, .2, 0, 0], [.99, .005, .1, 0, 0]];
  LIFE.koi = herd(...loft(koi, 8, 16, [1, -1].map(s => ({ a: [.13 * s, -.06, -.5], b: [.4 * s, -.12, -.2], chord: .12, s }))), 70);
}
const wA = [0, 0, 0], wB = [0, 0, 0], wT = [0, 0, 0], wU = [0, 0, 0], wS = [0, 0, 0], wF = [0, 0, 0];
/* where swimmer i is at time t: along the river, weaving, rising out of the water and going under again */
function swim(o, t, s, speed, side, lift, i) {
  const r = riverAt(o, wT, s + t * speed / RIV.len * RIV.n); norm(wU, o); cross(wS, wT, wU); norm(wS, wS); madd(o, o, wS, side * r); return madd(o, o, wU, lift(t, i) * r);
}
const whaleLift = (t, i) => .62 + .95 * Math.sin(t * .11 + i * 2.1) + .25 * Math.sin(t * .23 + i), koiLift = (t, i) => .22 * Math.sin(i * 7.7) + .10 * Math.sin(t * .5 + i);
function stirLife(t) {
  const W = LIFE.whales, K = LIFE.koi, n = RIV.n; if (!W || !RIV.tex) return; W.n = DREAM.whales; K.n = Q.koi;
  for (let i = 0; i < W.n; i++) {
    const s = RIV.start + 46 + i * n / W.n * .97 + (i % 2) * 11, side = .7 * Math.sin(t * .07 + i * 1.9), v = 5.2 + i % 3 * .6; swim(wA, t, s, v, side, whaleLift, i); swim(wB, t + .5, s, v, .7 * Math.sin((t + .5) * .07 + i * 1.9), whaleLift, i);
    for (let k = 0; k < 3; k++) wF[k] = wB[k] - wA[k]; norm(wF, wF); norm(wU, wA); putThing(W, i, wA, (10.5 + (i * 5 % 4) * 1.5) * F.uMisc[0], wF, wU, .22 * Math.sin(t * .13 + i * 3), t * 1.15 + i * 2.3, i * .37, 0, 0);
  }
  for (let i = 0; i < K.n; i++) {
    const near = eyeOn < 0 ? RIV.start : eyeOn, s0 = near - 6 + (((i * 37 % 100) / 100 * 42 + t * .42 + i * .13) % 42 + 42) % 42, side = .78 * Math.sin(i * 3.3 + t * .16); swim(wA, t, s0, 0, side, koiLift, i); copy(wF, wT); madd(wF, wF, wS, .35 * Math.cos(i * 3.3 + t * .16)); norm(wF, wF); norm(wU, wA); putThing(K, i, wA, .85 + (i % 5) * .16, wF, wU, 0, t * 7 + i * 1.7, i * .73, i % 3 === 0 ? 1 : 0, 1);
  }
  sendHerd(W); sendHerd(K);
}
SOLIDS.push(t => { if (!LIFE.whales) return; stirLife(t); gl.disable(gl.CULL_FACE); use('beast'); drawHerd(LIFE.whales); if (CAM.alt < 300) drawHerd(LIFE.koi); gl.enable(gl.CULL_FACE); });
SHADOWS.push((m, i) => { if (!i || !LIFE.whales) return; const P = use('beastDepth'); gl.uniformMatrix4fv(P.u.uTo, false, m); drawHerd(LIFE.whales); });

/* What falls: a box of flakes that travels with the eye, each one an instance number wrapped into the box. */
const FALLS = { none: -1, petals: 0, snow: 1, rain: 2, leaves: 3, ash: 4 };
program('flake', HEAD + NOISE + `uniform vec4 uFall, uDrop; out vec2 vUv; out vec4 vC; out float vK;    // uFall: how far everything has drifted, kind. uDrop: box, brightness
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec3 k = h3(uint(gl_InstanceID) + 5u, 17u), k2 = h3(uint(gl_InstanceID) + 5u, 71u); float L = uDrop.x, t = uTime.x; int kind = int(uFall.w); vec3 up = normalize(uCam.xyz), e = uCam.xyz + uCamF.xyz * L * .34;
  vec3 p = k * L + uFall.xyz * (.7 + .6 * k2.x); if (kind != 2) p += vec3(sin(t * .7 + k.x * 40.), sin(t * .9 + k.y * 40.), sin(t * .8 + k.z * 40.)) * .8; p = e + mod(p - e, L) - L * .5; float dist = distance(p, uCam.xyz), edge = smoothstep(.5, .36, length(p - e) / L), dark = smoothstep(.08, -.12, dot(up, uSun.xyz));
  float h = length(p) - R; vUv = c; vK = uFall.w; float a = t * (1.2 + k2.y * 2.) + k2.z * 40.; vec3 x = uCamR.xyz, y = uCamU.xyz; float s = kind == 1 ? .035 + .04 * k2.y : kind == 3 ? .14 : kind == 4 ? .04 : .085; vec4 col = vec4(1.);
  bool fly = dark > .5 && (kind == 0 || kind == 3); if (fly) { vK = 9.; s = .055 + .03 * k2.y; }            // after dark petals become fireflies
  if (!fly && (kind == 0 || kind == 3)) { edge *= smoothstep(20., 8., dist); x = normalize(vec3(cos(a), sin(a * .7), sin(a))); y = normalize(cross(x, vec3(sin(a * .5), cos(a), .3))); }
  if (kind == 2) { y = up * 13. + uWind.xyz * uWind.w * 3.; x = normalize(cross(y, p - uCam.xyz)) * .55; s = .032; col = vec4(.75, .85, .95, .30); }
  col.rgb = kind == 0 ? mix(uLeaf[1].rgb, vec3(1.), .35 * k2.x) : kind == 3 ? mix(uLeaf[5].rgb, uLeaf[0].rgb, k2.x * .7) : kind == 4 ? vec3(.12, .1, .1) : col.rgb;
  float sun = smoothstep(-.1, .3, dot(up, uSun.xyz)); col.rgb *= mix(.012, 2.6, sun); if (fly) { float b = pow(sat(sin(t * (1. + k.x) + k.y * 50.)), 6.); col = vec4(vec3(1., .85, .3) * b * .5, 0.); }
  vC = col; vC.a *= edge * smoothstep(.4, 1.6, dist) * uDrop.y; if (fly) vC.rgb *= edge * uDrop.y; gl_Position = h < .2 ? vec4(2., 2., 2., 1.) : uVP * vec4(p + (x * c.x + y * c.y) * s, 1.);
}`, HEAD + `in vec2 vUv; in vec4 vC; in float vK; layout(location = 0) out vec4 o;
void main() { vec2 u = vUv; float r = dot(u, u), a; if (vK > 8.) { a = sat(1. - r); o = vec4(vC.rgb * a * a, 0.); return; } if (vK < .5) { float n = length(vec2(u.x * 1.5, u.y + .1)) + smoothstep(.55, 1., u.y) * (1. - abs(u.x) * 3.) * .6; a = smoothstep(1., .85, n); } else if (vK > 2.5 && vK < 3.5) a = smoothstep(1., .85, abs(u.x) * 2.2 / max(1. - u.y * u.y, .02)); else if (vK > 1.5 && vK < 2.5) a = (1. - abs(u.x)) * (1. - u.y * u.y); else a = sat(1.3 - r * 1.3); a *= vC.a; o = vec4(vC.rgb * a, a); }`);
const fall = [0, 0, 0];
GLASS.push(t => {
  if (CAM.alt > 170 || !DREAM) return; const kind = FALLS[DREAM.fall]; if (kind == null || kind < 0) return; const v = [.9, 1.5, 30, 1.6, .5][kind], dt = F.uTime[1], P = use('flake'), n = Math.round(Q.flakes * DREAM.fallAmount * (kind === 2 ? 1.6 : 1));
  for (let k = 0; k < 3; k++) fall[k] = (fall[k] - F.uCam[k] / eyeR * v * dt + F.uWind[k] * F.uWind[3] * (kind === 2 ? 5 : 1.7) * dt) % 4400;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform4f(P.u.uFall, fall[0], fall[1], fall[2], kind); gl.uniform4f(P.u.uDrop, kind === 2 || kind === 1 ? 34 : 28, F.uMisc[0], 0, 0); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); STATS.calls++; STATS.tris += n * 2; gl.depthMask(true); gl.disable(gl.BLEND);
});
