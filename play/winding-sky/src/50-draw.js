/* =====================================================================
   5. The shaders that draw the world.
   ===================================================================== */
/* Land and sea share one grid of 32 x 32 cells. Every visible patch of the
   planet is an instance of it, so each of them is a single draw call. */
const PATCH = FACE + `
in vec3 aPos; in vec4 aI0;                 // grid corner and skirt; face, corner, size
uniform samplerCube uHt;
vec3 patchDir(out float skirt, out float lod) {
  vec2 g = aPos.xy; vec3 d = faceDir(int(aI0.x), aI0.yz + g / 32. * aI0.w);
  float cell = aI0.w * .78539816 / 32., far = distance(d * R, uCam.xyz) / (aI0.w * R * .7854), m = smoothstep(1.55, 2.25, far);
  if (aI0.w > 1.99) m = 0.; g -= mod(g, 2.) * m;   // slide odd corners onto the coarser grid before the level changes
  skirt = aPos.z; lod = max(0., log2(cell / uFx.z) + m); return faceDir(int(aI0.x), aI0.yz + g / 32. * aI0.w);
}
float grown(float h) { float g = uMisc.x; return h > 0. ? h * g - (1. - g) * 9. : h; }
`;
program('land', HEAD + AIR + PATCH + `
out vec3 vP; out vec3 vSunT;
void main() {
  float sk, lod; vec3 d = patchDir(sk, lod); float h = grown(textureLod(uHt, d, lod).x);
  vP = d * (R + h - sk * aI0.w * 26.); vSunT = toLight(d * (R + max(h, 0.)), uLgt.xyz); gl_Position = uVP * vec4(vP, 1.);
}`, HEAD + AIR + CLOUD + GROUND + SHADOW + `
in vec3 vP; in vec3 vSunT; uniform samplerCube uHt, uClm, uGlow; uniform sampler3D uG3; layout(location = 0) out vec4 o;
void main() {
  vec3 d = normalize(vP); vec4 hn = texture(uHt, d), at = texture(uClm, d); vec3 N = normalize(hn.yzw); float dist = distance(vP, uCam.xyz), h = length(vP) - R;
  if (h < -14.) { o = vec4(uPal[1].rgb * .02, 1.); return; }
  vec4 a = texture(uN3, vP * .0117), b = texture(uN3, vP * .063), c = texture(uN3, vP * .37);
  float fine = smoothstep(260., 60., dist), steep = smoothstep(.1, .34, 1. - dot(N, d)), close = smoothstep(26., 6., dist);
  Soil g = soil(vP, d, h, N, at, a.a, b.a, mix(.5, c.a, fine));
  /* cliffs are streaked and fluted down their height, so their detail is looked up with the height squeezed out */
  vec3 fall = d * (R + h * .16); vec4 s1 = texture(uN3, fall * .075), s2 = texture(uN3, fall * .23 + d * h * .05); g.c *= mix(1., (.52 + .75 * s1.b) * (.74 + .5 * mix(.5, s2.g, fine)), steep * (1. - g.snow)); if (close > 0.) g.c *= mix(1., .72 + .56 * texture(uN3, vP * 1.7).a, close);
  /* small bumps, from the stored slope of the noise */
  vec3 gr = (texture(uG3, fall * .055).rgb - .5) * mix(.35, 2.1, steep) + (texture(uG3, fall * .2 + d * h * .04).rgb - .5) * mix(.35, 1.7, steep) * fine;
  N = normalize(N - (gr - N * dot(gr, N)) * mix(1., .4, g.snow));
  float sh = shadowAt(vP, N) * cloudShade(vP), nl = dot(N, uLgt.xyz), up = dot(N, d);
  float ao = mix(1., mix(.55, 1.08, at.z), .8) * mix(1., .62, at.w * g.grass * smoothstep(20., 160., dist));
  vec3 key = vSunT * keyTint();
  vec3 L = key * max(nl, 0.) * sh + key * g.grass * .16 * sat(nl * .5 + .5) * sh + skyLight(d, N) * ao;
  vec3 col = g.c * L;
  if (h < .6 && h > -8.) {                 // sunlight dancing on the sea bed
    float k = 1. - abs(texture(uN3, vP * .11 + vec3(uTime.x * .03)).a - texture(uN3, vP * .13 - vec3(uTime.x * .025)).a) * 5.; col += g.c * key * pow(sat(k), 5.) * .8 * smoothstep(.4, -1., h) * sh;
  }
  vec3 Hv = normalize(uLgt.xyz + normalize(uCam.xyz - vP)); col += key * sh * pow(sat(dot(N, Hv)), mix(24., 90., g.snow)) * (g.snow * .12 + g.wet * .18) * step(0., nl);
  col += texture(uGlow, d).r * uTime.w * vec3(1.35, .74, .34) * g.c * mix(.3, 1.15, smoothstep(30., 260., dist));              // lamplight spilling out of the villages
  o = vec4(col, 1.);
}`);
program('landDepth', HEAD + PATCH + `uniform mat4 uM; void main() { float sk, lod; vec3 d = patchDir(sk, lod); gl_Position = uM * vec4(d * (R + grown(textureLod(uHt, d, lod).x) - sk * aI0.w * 26.), 1.); }`,
  HEAD + `void main() {}`);

const RIPPLE = `
uniform sampler3D uG3;
vec3 ripple(vec3 P, vec3 d, float dist, out float crest) {   // the sea's surface normal: three sizes of wave, each one fetch
  float t = uTime.x; vec4 a = texture(uG3, P * .0083 + vec3(t * .006, t * .0045, 0)), b = texture(uG3, P * .037 - vec3(0, t * .017, t * .012)), c = texture(uG3, P * .17 + vec3(t * .045, 0, t * .038));
  vec3 g = (a.rgb - .5) * .34 + (b.rgb - .5) * .30 + (c.rgb - .5) * .26 * smoothstep(240., 30., dist); crest = b.a * .55 + a.a * .45; g *= mix(1., .16, smoothstep(320., 1100., dist)); crest = mix(crest, .5, smoothstep(320., 1100., dist));
  g -= d * dot(g, d); return normalize(d - g * uWind.w);
}
`;
/* what a mirror-like surface sees: a small picture of the sky around the eye, or the ambient table when that is too far away to be true */
const MIRROR = `
uniform sampler2D uEnv;
vec3 skyMirror(vec3 P, vec3 d, vec3 r, float rough) {
  vec3 l = transpose(mat3(uEnvM)) * r; float up = max(l.y, .0); vec2 uv = vec2(atan(l.z, l.x) / 6.2831853 + .5, sqrt(up) * .96 + .02);
  vec3 near = textureLod(uEnv, uv, rough * 4.).rgb, far = skyLight(d, normalize(r + d * .4)) * .34;
  return mix(near, far, smoothstep(70., 330., uCam.w));
}
`;
program('sea', HEAD + PATCH + `out vec3 vP; void main() { float sk, lod; vec3 d = patchDir(sk, lod); vP = d * (R - sk * aI0.w * 8.); gl_Position = uVP * vec4(vP, 1.); }`,
  HEAD + AIR + CLOUD + SHADOW + RIPPLE + MIRROR + `
in vec3 vP; uniform samplerCube uHt; uniform sampler2D uScene, uSceneZ; layout(location = 0) out vec4 o;
float eyeDist(vec2 uv) { float z = textureLod(uSceneZ, uv, 0.).r; vec4 q = uIVP * vec4(uv * 2. - 1., z * 2. - 1., 1.); return distance(q.xyz / q.w, uCam.xyz); }
void main() {
  vec3 d = normalize(vP), V = uCam.xyz - vP; float dist = length(V); V /= dist; float crest; vec3 N = ripple(vP, d, dist, crest);
  vec2 uv = gl_FragCoord.xy * uRes.zw; float bed = -textureLod(uHt, d, 0.).x * mix(1., 3., 1. - uMisc.x), depth = max(eyeDist(uv) - dist, 0.);
  vec2 off = vec2(dot(N - d, uCamR.xyz), dot(N - d, uCamU.xyz)) * sat(depth * .25) * .11; float d2 = eyeDist(uv + off);
  if (d2 > dist) depth = d2 - dist; else off = vec2(0.);
  vec3 under = textureLod(uScene, uv + off, 0.).rgb; depth = min(depth, max(bed, .02) / max(dot(V, d), .12) + 2.);
  vec3 key = keyLight(vP); float sh = shadowAt(vP, d) * cloudShade(vP); vec3 amb = skyLight(d, d), T = exp(-uWatA.rgb * depth);
  vec3 scat = uWatS.rgb * (key * max(dot(d, uLgt.xyz), 0.) * mix(.35, 1., sh) + amb) * .3183;
  scat *= 1. + .55 * crest * smoothstep(300., 40., dist) + .5 * pow(sat(dot(V, -uLgt.xyz)), 3.);
  vec3 col = under * T + scat * (1. - T);
  float f = .02 + .98 * pow(1. - sat(dot(N, V)), 5.); f = mix(f, f * .55, smoothstep(300., 900., dist)); vec3 r = reflect(-V, N); r += d * max(0., .02 - dot(r, d));
  col = mix(col, skyMirror(vP, d, normalize(r), .12 + smoothstep(100., 800., dist) * .5) * vec3(.74, .88, .98), f * .9);
  vec3 H = normalize(uLgt.xyz + V); float a = mix(.012, .09, smoothstep(30., 700., dist)), nh = sat(dot(N, H)), D = a / (nh * nh * (a - 1.) + 1.); D = D * D / (PI * a) * a;
  col += key * sh * min(D * (.02 + .98 * pow(1. - sat(dot(V, H)), 5.)) * 9., 60.) * smoothstep(-.02, .1, dot(d, uLgt.xyz));
  /* foam: two lines rolling in, and a lace along the shore */
  float n1 = texture(uN3, vP * .09 + vec3(uTime.x * .02)).a, n2 = texture(uN3, vP * .33 - vec3(uTime.x * .03)).g, s = bed + (n1 - .5) * 1.6;
  float roll = fract(s * .34 + uTime.x * .085), line = smoothstep(.0, .12, roll) * smoothstep(.42, .12, roll) * smoothstep(4.2, .6, s) * smoothstep(-.1, .3, s);
  float lace = smoothstep(.95, .1, s), foam = sat(max(line * .9, lace) * smoothstep(.25, .62, n2 + lace * .35 + line * .15) * uWatS.w * smoothstep(700., 250., dist));
  if (uBird.w > 0.) { vec3 q = vP - uBird.xyz; float r = length(q); foam = max(foam, uBird.w * smoothstep(3.5, .4, r + n2 * 2.)); }
  col = mix(col, (key * max(dot(d, uLgt.xyz), 0.) * sh + amb) * .3 * vec3(.96, .99, 1.), foam);
  o = vec4(col, 1.);
}`);

/* Clouds and light shafts, at reduced resolution. Marches the cloud shell, then the air. */
const MARCH = `
uniform ivec2 uSteps;
vec4 march(vec3 ro, vec3 rd, float ts, float jit, bool solid, out float tc) {
  tc = min(ts, 4000.); vec2 at = sph(ro, rd, R + uBR.w * 6.); if (at.y <= 0.) return vec4(0, 0, 0, 1);
  float muS = dot(rd, uSun.xyz), muM = dot(rd, uMoon.xyz), Tr = 1., thick = uCl.z * mix(1., .34, smoothstep(250., 1000., uCam.w)); vec3 C = vec3(0); float tw = 0., ww = 0.;
  vec2 ou = sph(ro, rd, R + uCl.x + uCl.y), inn = sph(ro, rd, R + uCl.x);
  if (ou.y > 0. && uCl.z > 0.) {
    float c0 = max(ou.x, 0.), c1 = min(ou.y, ts), edge = abs(dot(rd, normalize(ro + rd * c0))); thick *= mix(1., (.12 + .88 * smoothstep(.05, .6, edge)) * smoothstep(1.13, .99, length(cross(ro, rd)) / R), smoothstep(250., 1000., uCam.w)); float h0 = 1e9, h1 = 1e9; if (inn.y > 0.) { h0 = max(inn.x, 0.); h1 = inn.y; }
    float L1 = max(0., min(h0, c1) - c0), L2 = max(0., c1 - max(h1, c0)), L = min(L1 + L2, 900.);
    if (L > .5) {
      int n = uSteps.x; float inv = 1. / float(n); vec3 key = vec3(0); float a1 = hg(dot(rd, uLgt.xyz), .78), a2 = hg(dot(rd, uLgt.xyz), -.12), ph = mix(a2, a1, .55) * 1.15, ph2 = .0796 * 1.15; bool first = true; vec3 aT, aB; float skip = 0.;
      for (int k = 0; k < n; k++) {
        float x = (float(k) + jit) * inv, s = L * x * (.45 + .55 * x), ds = L * (.45 + 1.1 * x) * inv, t = s < L1 ? c0 + s : max(h1, c0) + s - L1; if (t > ts) break;
        vec3 p = ro + rd * t; float lod = clamp(log2(ds * .12), 0., 3.), de = dens(p, lod, true); if (de < .004) continue;
        if (first) { first = false; vec3 u = normalize(p); key = keyLight(p); aT = skyLight(u, u); aB = skyLight(u, -u) + aT * .35; }
        float od = 0., st = uCl.y * .055; vec3 lp = p; for (int j = 0; j < 4; j++) { lp += uLgt.xyz * st; od += dens(lp, lod + .5 + float(j) * .5, j < 2) * st; lp += uLgt.xyz * st * .3; st *= 1.9; }
        od *= uCl.z * 2.6; float dd = de * ds * thick, b = exp(-od), b2 = exp(-od * .26), a = sat((length(p) - R - uCl.x) / uCl.y);
        vec3 S = key * (ph * b + ph2 * b2 * .75 + .02 * exp(-od * .06)) * (uLgt.w < 0. ? 1.2 : 3.3) * (1. - .62 * exp(-de * 7.)) + mix(aB, aT, a * .85 + .15) * vec3(.20, .24, .30) * (.38 + .62 * a) * (.5 + .5 * exp(-de * 2.5));
        float tr = exp(-dd); C += Tr * S * (1. - tr); tw += t * Tr * (1. - tr); ww += Tr * (1. - tr); Tr *= tr; if (Tr < .015) { Tr = 0.; break; }
      }
      if (ww > .0001) tc = tw / ww;
    }
  }
  float t0 = max(at.x, 0.), t1 = min(at.y, ts), gnd = sph(ro, rd, R - 2.).x; if (!solid && gnd > 0.) t1 = min(t1, gnd);
  vec3 I = vec3(0), od = vec3(0); int m = uSteps.y; float im = 1. / float(m), L = max(t1 - t0, 0.);
  for (int k = 0; k < m; k++) {
    float x = (float(k) + jit) * im, t = t0 + L * x * (.35 + .65 * x), dt = L * (.35 + 1.3 * x) * im; vec3 p = ro + rd * t; vec2 rho; vec3 s = scatterAt(p, rd, muS, muM, rho), e = uBR.rgb * rho.x + uBM.rgb * rho.y;
    float shaft = t < 1200. ? mix(.3, 1., cloudShade(p)) : 1.; od += e * dt * .5; I += s * shaft * exp(-od) * dt * (t > tc ? Tr : 1.); od += e * dt * .5;
  }
  vec3 Tc = ww > .0001 ? airBetween(ro, rd, tc) : vec3(1.); return vec4(I + C * Tc, Tr);
}
`;
program('volume', VFULL, HEAD + AIR + SCATTER + CLOUD + MARCH + `
in vec2 vUv; uniform sampler2D uSceneZ; layout(location = 0) out vec4 o; layout(location = 1) out vec4 oz;
void main() {
  float z = textureLod(uSceneZ, vUv, 0.).r; vec4 q = uIVP * vec4(vUv * 2. - 1., z * 2. - 1., 1.); vec3 rd = q.xyz / q.w - uCam.xyz; float ts = length(rd); rd /= ts; bool solid = z < 1.; if (!solid) ts = 1e5;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uTime.z * .61803399), tc; o = march(uCam.xyz, rd, ts, jit, solid, tc); oz = vec4(tc, min(ts, 9000.), 0., 1.);
}`);
/* the same sky, wrapped round the eye at postage-stamp size for reflections */
program('envmap', VFULL, HEAD + AIR + SCATTER + CLOUD + MARCH + `
in vec2 vUv; layout(location = 0) out vec4 o;
void main() {
  float a = (vUv.x - .5) * 6.2831853, y = max(vUv.y - .02, 0.) / .96; y *= y; y = min(y, 1.); vec3 l = vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y)), rd = mat3(uEnvM) * l, ro = normalize(uCam.xyz) * (R + clamp(uCam.w, 2., 60.)); float tc;
  o = vec4(march(ro, normalize(rd + normalize(ro) * .01), 1e5, .5, false, tc).rgb, 1.);
}`);
/* blend this frame's clouds into the running average, following the camera */
program('steady', VFULL, HEAD + `
in vec2 vUv; uniform sampler2D uVol, uVolZ, uHist; uniform vec2 uKeep; layout(location = 0) out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 c = texelFetch(uVol, p, 0), lo = c, hi = c, m1 = c, m2 = c * c; ivec2 mx = textureSize(uVol, 0) - 1;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { if (x == 0 && y == 0) continue; vec4 s = texelFetch(uVol, clamp(p + ivec2(x, y), ivec2(0), mx), 0); m1 += s; m2 += s * s; }
  m1 /= 9.; vec4 sd = sqrt(max(m2 / 9. - m1 * m1, 0.)); lo = m1 - sd * 1.6; hi = m1 + sd * 1.6;
  vec2 zz = texelFetch(uVolZ, p, 0).rg; float t = c.a < .97 ? zz.x : min(zz.y, 1500.);
  vec4 q = uIVP * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(q.xyz / q.w - uCam.xyz); vec4 h = uPVP * vec4(uCam.xyz + rd * t, 1.); vec2 u = h.xy / h.w * .5 + .5;
  float k = uKeep.x; if (h.w <= 0. || u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) k = 0.;
  vec4 old = textureLod(uHist, u, 0.); if (uKeep.y < .5) old = clamp(old, lo, hi); o = mix(c, old, k);
}`);
/* Space: the real stars are points drawn on top of this; here are the Milky Way, the Moon and the Sun's disc */
program('space', VFULL, HEAD + NOISE + `
in vec2 vUv; out vec4 o; uniform sampler3D uN3;
void main() {
  vec4 q = uIVP * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(q.xyz / q.w - uCam.xyz), s = transpose(mat3(uSkyM)) * rd;
  vec3 gp = vec3(-.8676661, -.1980764, .4559838), gc = vec3(-.0548755, -.8734371, -.4838350); float lat = dot(s, gp), lon = dot(s, gc);
  float n = texture(uN3, s * 1.1).a * .6 + texture(uN3, s * 2.9).a * .4, n2 = texture(uN3, s * 6.3 + .3).a, w = mix(.09, .19, sat(lon * .5 + .5));
  float band = exp(-lat * lat / (w * w)) * (.35 + .65 * sat(lon * .6 + .55)), dust = smoothstep(.34, .62, n + exp(-lat * lat / .0016) * .16 - .02);
  vec3 c = mix(vec3(.55, .66, 1.), vec3(1., .82, .62), sat(lon)) * band * (.25 + n2 * 1.1) * mix(1., .22, dust * exp(-lat * lat / .012)) * .0105 + vec3(.0007, .0009, .0016); c *= mix(1., 7., smoothstep(300., 1000., uCam.w));
  float m = dot(rd, uMoon.xyz), rad = .021;          // the Moon, with tonight's phase
  if (m > cos(rad)) {
    vec3 x = normalize(cross(uMoon.xyz, vec3(0, 1, 0))), y = cross(x, uMoon.xyz); vec2 u = vec2(dot(rd, x), dot(rd, y)) / rad; float z = sqrt(max(0., 1. - dot(u, u))); vec3 nn = x * u.x + y * u.y - uMoon.xyz * z;
    float mare = smoothstep(.35, .7, texture(uN3, nn * .16 + .37).a), cr = texture(uN3, nn * .9).g; vec3 sf = vec3(1., .97, .9) * mix(.5, 1., mare) * (.8 + .35 * cr);
    float lit = smoothstep(-.03, .12, dot(nn, uSun.xyz)); c = mix(c, sf * (lit * .85 + .012), smoothstep(1., .96, length(u)));
  }
  o = vec4(c * uFx.w, 1.);
}`);
program('stars', HEAD + `in vec4 aPos; uniform vec4 uStar; out vec3 vC;     // direction (celestial), brightness; colour index in aNor.x
in vec4 aNor; void main() {
  vec3 d = mat3(uSkyM) * aPos.xyz; gl_Position = uVP * vec4(uCam.xyz + d * 3000., 1.); gl_Position.z = gl_Position.w * .999999;
  float b = aPos.w, tw = .82 + .18 * sin(uTime.x * (3. + aNor.y * 5.) + aNor.y * 90.), bv = aNor.x; tw = mix(1., tw, uStar.y);
  vec3 c = bv < .4 ? mix(vec3(.62, .74, 1.), vec3(1.), sat((bv + .3) / .7)) : mix(vec3(1.), vec3(1., .7, .42), sat((bv - .4) / 1.2));
  float s = clamp(pow(b, .30) * uStar.x, 1.7, 11.); gl_PointSize = s; vC = c * pow(b, .74) * tw * uStar.z / (s * s) * uFx.w;
}`, HEAD + `in vec3 vC; out vec4 o; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; o = vec4(vC * (1. - r) * (1. - r) * 3., 1.); }`);
/* light of everything solid, dimmed by the air, plus what the half-size pass gathered */
program('compose', VFULL, HEAD + AIR + `
in vec2 vUv; uniform sampler2D uScene, uSceneZ, uVol, uVolZ; out vec4 o;
void main() {
  float z = textureLod(uSceneZ, vUv, 0.).r; vec4 q = uIVP * vec4(vUv * 2. - 1., z * 2. - 1., 1.); vec3 rd = q.xyz / q.w - uCam.xyz; float ts = length(rd); rd /= ts; bool sky = z >= 1.; if (sky) ts = 9000.; ts = min(ts, 9000.);
  vec3 c = textureLod(uScene, vUv, 0.).rgb; vec2 vs = vec2(textureSize(uVol, 0)), g = vUv * vs - .5, f = fract(g); ivec2 i = ivec2(floor(g)), mx = ivec2(vs) - 1; vec4 v = vec4(0); float w = 0.;
  for (int k = 0; k < 4; k++) { ivec2 e = ivec2(k & 1, k >> 1), p = clamp(i + e, ivec2(0), mx); float zz = texelFetch(uVolZ, p, 0).g, b = (e.x == 1 ? f.x : 1. - f.x) * (e.y == 1 ? f.y : 1. - f.y); b = (b + .002) / (.02 + abs(zz - ts) / ts); v += texelFetch(uVol, p, 0) * b; w += b; }
  v /= w; vec3 T = vec3(1.); vec2 at = sph(uCam.xyz, rd, R + uBR.w * 6.);
  if (at.y > 0.) { float te = min(ts, at.y); vec2 gd = sph(uCam.xyz, rd, R); if (sky && gd.x > 0. && gd.y > 0.) T = vec3(0.); else T = at.x > 0. ? airBetween(uCam.xyz + rd * at.x, rd, max(te - at.x, 0.)) : airBetween(uCam.xyz, rd, te); }
  if (sky) { float m = dot(rd, uSun.xyz), a = acos(clamp(m, -1., 1.)); c += uSun.w * vec3(1., .95, .86) * (smoothstep(.0205, .0185, a) * 26. * (.55 + .45 * sqrt(max(0., 1. - a * a / .0004))) + .035 * exp(-a * 24.)); }
  o = vec4(c * T * v.a + v.rgb, 1.);
}`);
program('down', VFULL, `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uSrcT; uniform vec4 uPx; out vec4 o;
vec3 s(float x, float y) { return textureLod(uSrcT, vUv + vec2(x, y) * uPx.xy, 0.).rgb; }
void main() {
  vec3 a = (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125 + (s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.)) * .03125 + (s(0., -2.) + s(-2., 0.) + s(2., 0.) + s(0., 2.)) * .0625 + s(0., 0.) * .125;
  if (uPx.z > 0.) { a = min(a, vec3(40.)); float b = max(a.r, max(a.g, a.b)), k = max(b - uPx.z, 0.); k = k * k / (k + uPx.z); a *= k / max(b, 1e-4); } o = vec4(a, 1.);
}`);
program('up', VFULL, `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uSrcT; uniform vec4 uPx; out vec4 o;
vec3 s(float x, float y) { return textureLod(uSrcT, vUv + vec2(x, y) * uPx.xy, 0.).rgb; }
void main() { o = vec4((s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.) + 2. * (s(0., -1.) + s(-1., 0.) + s(1., 0.) + s(0., 1.)) + 4. * s(0., 0.)) / 16. * uPx.z, 1.); }`);
/* film: exposure, bloom, a filmic curve with rich colour, a touch of vignette, and dither against banding */
program('film', VFULL, HEAD + `
in vec2 vUv; uniform sampler2D uSrcT, uBloom; uniform vec4 uGrade; out vec4 o;
vec3 curve(vec3 c) {                       // a shoulder fitted on this world by eye: luminous skies, clean whites, greens that stay green
  float l = lum(c); c = max(l + (c - l) * uGrade.z, 0.); c = min(c * (1.9 * c + .03) / (c * (1.75 * c + .55) + .14), 1.);
  return mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
void main() {
  vec3 c = textureLod(uSrcT, vUv, 0.).rgb + textureLod(uBloom, vUv, 0.).rgb * uGrade.y; vec2 e = vUv - .5; c *= 1. - dot(e, e) * .5; c = curve(c * uGrade.x);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); o = vec4(c + (n - .5) / 255., 1.);
}`);
