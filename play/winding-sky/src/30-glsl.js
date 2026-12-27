/* =====================================================================
   3. GLSL shared by every program: hashing, noise, the atmosphere, the
   clouds, the ground's colour and the light that falls on all of it.
   ===================================================================== */
const RADIUS = 600;                        // sea level, in metres; the whole world is 3,770 m around
const HEAD = `#version 300 es
precision highp float; precision highp int;
precision highp sampler2D; precision highp sampler3D; precision highp samplerCube; precision highp sampler2DShadow;
${FRAME.src}${WORLD.src}
const float R = ${RADIUS}.0, PI = 3.14159265;
float sat(float x) { return clamp(x, 0., 1.); }
vec3 sat(vec3 x) { return clamp(x, 0., 1.); }
float remap(float x, float a, float b) { return sat((x - a) / (b - a)); }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
/* integer hashing: identical on every GPU, so the same words build the same world everywhere */
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v;
}
vec3 h3(ivec3 p) { return vec3(pcg(uvec3(p))) * 2.3283064365386963e-10; }
vec3 h3(uint a, uint b) { return vec3(pcg(uvec3(a, b, 7u))) * 2.3283064365386963e-10; }
mat3 basis(vec3 d) {                       // east, up, north-ish frame standing on the ground at d
  vec3 a = abs(d.y) < .99 ? vec3(0, 1, 0) : vec3(1, 0, 0), e = normalize(cross(a, d));
  return mat3(e, d, cross(e, d));
}
`;
const NOISE = `
float gn(vec3 p) {                         // gradient noise, about -1..1
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  float a = dot(h3(i) * 2. - 1., f), b = dot(h3(i + ivec3(1,0,0)) * 2. - 1., f - vec3(1,0,0));
  float c = dot(h3(i + ivec3(0,1,0)) * 2. - 1., f - vec3(0,1,0)), d = dot(h3(i + ivec3(1,1,0)) * 2. - 1., f - vec3(1,1,0));
  float e = dot(h3(i + ivec3(0,0,1)) * 2. - 1., f - vec3(0,0,1)), g = dot(h3(i + ivec3(1,0,1)) * 2. - 1., f - vec3(1,0,1));
  float h = dot(h3(i + ivec3(0,1,1)) * 2. - 1., f - vec3(0,1,1)), k = dot(h3(i + ivec3(1,1,1)) * 2. - 1., f - vec3(1,1,1));
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z) * 1.35;
}
vec3 gn3(vec3 p) { return vec3(gn(p + 11.3), gn(p + 47.1), gn(p + 83.7)); }
float fbm(vec3 p, int n) { float s = 0., a = .5; for (int i = 0; i < n; i++) { s += a * gn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;
const FACE = `
vec3 cubeDir(int f, vec2 s) {
  if (f == 0) return vec3(1., -s.y, -s.x); if (f == 1) return vec3(-1., -s.y, s.x);
  if (f == 2) return vec3(s.x, 1., s.y);   if (f == 3) return vec3(s.x, -1., -s.y);
  if (f == 4) return vec3(s.x, -s.y, 1.);  return vec3(-s.x, -s.y, -1.);
}
vec3 faceDir(int f, vec2 ab) { return normalize(cubeDir(f, tan(ab * .78539816))); }
`;
/* The air. Rayleigh and Mie single scattering plus an ozone-like absorber, with
   Schueler's closed form for the light path so no inner ray march is needed. */
const AIR = `
uniform sampler2D uAmb;                    // sky light on the ground, by height of the sun
float chap(float X, float h, float c) {
  float a = sqrt(X + h);
  if (c >= 0.) return a / (a * c + 1.) * exp(-h);
  float x0 = sqrt(max(0., 1. - c * c)) * (X + h), c0 = sqrt(x0);
  return 2. * c0 * exp(min(X - x0, 30.)) - a / (1. - a * c) * exp(-h);
}
vec3 toLight(vec3 p, vec3 l) {             // how much of a distant light survives the trip through the air to p
  float r = length(p), c = dot(p, l) / r, h = max(r - R, 0.);
  float a = uBR.w * chap(R / uBR.w, h / uBR.w, c), b = uBM.w * chap(R / uBM.w, h / uBM.w, c);
  return exp(-min((uBR.rgb + uBO.rgb) * a + uBM.rgb * b, 60.));
}
/* the one light that casts shadows: the Sun by day, the Moon by night (sign of w) */
vec3 keyTint() { return uLgt.w > 0. ? uLgt.w * vec3(1., .965, .9) : -uLgt.w * vec3(.55, .72, 1.); }
vec3 keyLight(vec3 P) { return toLight(P, uLgt.xyz) * keyTint(); }
vec3 airBetween(vec3 ro, vec3 rd, float t) { // transmittance from the eye to a point at distance t
  vec3 p = ro + rd * t; float r0 = length(ro), r1 = length(p), c0 = dot(ro, rd) / r0, c1 = dot(p, rd) / r1;
  float h0 = max(r0 - R, 0.), h1 = max(r1 - R, 0.); vec2 od, H = vec2(uBR.w, uBM.w);
  if (c0 < 0. && c1 <= 0.) od = H * vec2(chap(R / H.x, h1 / H.x, -c1) - chap(R / H.x, h0 / H.x, -c0), chap(R / H.y, h1 / H.y, -c1) - chap(R / H.y, h0 / H.y, -c0));
  else od = H * vec2(chap(R / H.x, h0 / H.x, c0) - chap(R / H.x, h1 / H.x, c1), chap(R / H.y, h0 / H.y, c0) - chap(R / H.y, h1 / H.y, c1));
  od = max(od, 0.); return exp(-min(uBR.rgb * od.x + uBM.rgb * od.y, 60.));
}
vec2 sph(vec3 o, vec3 d, float r) {        // near and far distance to a sphere round the origin; far < 0 when missed
  float b = dot(o, d), c = dot(o, o) - r * r, q = b * b - c;
  if (q < 0.) return vec2(1e9, -1.); q = sqrt(q); return vec2(-b - q, -b + q);
}
float hg(float m, float g) { float k = 1. + g * g - 2. * g * m; return (1. - g * g) / (12.5663706 * k * sqrt(k)); }
vec3 skyLight(vec3 d, vec3 n) {            // ambient light at ground point d on a surface facing n
  float c = dot(d, uSun.xyz), u = sat((c + .4) / 1.4), up = dot(n, d);
  vec3 s = normalize(uSun.xyz - d * c + 1e-4); float side = dot(n, s) * .5 + .5;
  vec3 top = textureLod(uAmb, vec2(u, .125), 0.).rgb, a = textureLod(uAmb, vec2(u, .375), 0.).rgb, b = textureLod(uAmb, vec2(u, .625), 0.).rgb, g = textureLod(uAmb, vec2(u, .875), 0.).rgb;
  vec3 h = mix(b, a, side); return up > 0. ? mix(h, top, up) : mix(h, g, -up);
}
`;
/* scattering along a view ray, with cloud shadows giving the light shafts */
const SCATTER = `
vec3 scatterAt(vec3 p, vec3 rd, float muS, float muM, out vec2 rho) {
  float h = max(length(p) - R, 0.); rho = exp(-h / vec2(uBR.w, uBM.w));
  float pr = .0596831 * (1. + muS * muS), pm = hg(muS, .76);
  vec3 up = normalize(p); float c = dot(up, uSun.xyz), cm = dot(up, uMoon.xyz);
  vec3 S = toLight(p, uSun.xyz) * uSun.w, bR = uBR.rgb * rho.x, bM = uBM.rgb * rho.y;
  vec3 s = (bR * pr + bM * pm) * S;
  s += (bR + bM) * uSun.w * .045 * smoothstep(-.22, .35, c) * mix(vec3(.9, .62, .7), vec3(.62, .8, 1.), smoothstep(-.1, .4, c));  // light bounced more than once
  s += (bR * .0596831 * (1. + muM * muM) + bM * hg(muM, .7)) * uMoon.w * smoothstep(-.12, .2, cm) * vec3(.62, .78, 1.);
  s += (bR + bM * .4) * uBO.w * vec3(.45, .62, 1.);                                     // starlight and airglow
  return s;
}
`;
const CLOUD = `
uniform samplerCube uWx; uniform sampler3D uN3;
vec3 drift(vec3 p) { float a = uTime.x * .0035, c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
float dens(vec3 p, float lod, bool fine) {
  float a = (length(p) - R - uCl.x) / uCl.y; if (a < 0. || a > 1.) return 0.;
  vec3 q = drift(p); vec4 w = textureLod(uWx, q, lod * .5); if (w.r < .02) return 0.;
  float prof = smoothstep(0., .1, a) * smoothstep(1., mix(.3, .8, w.g), a), cov = w.r * prof;
  float n = textureLod(uN3, q * .0052 + vec3(0, uTime.x * .002, 0), lod).r;
  float b = sat((n - 1. + cov) / max(cov, .001)); if (b <= 0. || !fine) return b * cov;
  vec4 m = textureLod(uN3, q * .021 - vec3(uTime.x * .004), lod);
  float e = m.g * .62 + m.b * .38; if (lod < .9) e = mix(textureLod(uN3, q * .079 + vec3(uTime.x * .006), 0.).g, e, .62 + .38 * lod / .9); e = mix(1. - e, e, sat(a * 5.));
  float k = sat((b - e * .46) / (1. - e * .46)); return min(k * 1.9, .35 + k) * cov;
}
float cloudShade(vec3 p) {                 // sunlight left after the cloud layer, for anything below it
  float rq = R + uCl.x + uCl.y * .3, b = dot(p, uLgt.xyz), q = b * b + rq * rq - dot(p, p);
  if (q < 0. || dot(p, p) > rq * rq) return 1.;
  vec3 c = drift(p + uLgt.xyz * (sqrt(q) - b)); float w = textureLod(uWx, c, 0.).r;
  float n = textureLod(uN3, c * .0052 + vec3(0, uTime.x * .002, 0), 1.).r;
  return mix(1., exp(-sat((n - 1. + w) / max(w, .001)) * w * 5.), .82);
}
`;
/* What the ground is made of at a point: meadow, forest floor, sand, rock or snow. */
const GROUND = `
struct Soil { vec3 c; float grass, rough, snow, wet; };
Soil soil(vec3 P, vec3 d, float h, vec3 N, vec4 at, float n1, float n2, float n3) {
  Soil g; float sl = 1. - dot(N, d), v1 = n1 - .5, v2 = n2 - .5, v3 = n3 - .5;
  float lush = smoothstep(.25, .72, at.x + v1 * .7 + v2 * .2), wood = smoothstep(.3, .8, at.w + v2 * .5);
  vec3 c = mix(uPal[2].rgb, uPal[3].rgb, lush);
  c = mix(c, uPal[4].rgb, wood * .8); c *= 1. + v2 * .5 + v1 * .35 + v3 * .3;
  float dry = smoothstep(uClim.z, uClim.z - .14, at.x + v1 * .3);                       // too dry for grass
  float beach = 1. - smoothstep(.9, 2.3, h + v2 * 2.2);
  float sand = max(beach, dry); c = mix(c, uPal[0].rgb * (1. + v2 * .22 + v3 * .16), sand);
  float rk = smoothstep(.13, .3, sl + v2 * .13 + v3 * .06 + (at.z - .5) * .05);
  float band = .5 + .5 * sin(h * uPal[5].w + v1 * 11. + v2 * 3.);
  vec3 rock = mix(uPal[5].rgb, uPal[6].rgb, band * .75 + v2 * .5) * (.86 + v3 * .7) * mix(.62, 1.12, at.z);
  c = mix(c, rock, rk);
  float cold = uClim.w - at.y + v2 * .09 + v1 * .1;                                     // snow lies where it is cold and not too steep
  g.snow = smoothstep(0., .07, cold) * smoothstep(.5, .24, sl - v3 * .08) * smoothstep(.2, 1.4, h);
  c = mix(c, uPal[7].rgb * (.95 + v3 * .12), g.snow);
  float moss = rk * smoothstep(.62, .3, sl) * smoothstep(.45, .7, at.x + v2 * .4) * (1. - g.snow); c = mix(c, uPal[4].rgb * 1.1, moss * .55);
  g.wet = (1. - smoothstep(.15, .95, h + v2 * .7)); c *= mix(1., .55, g.wet);
  g.grass = (1. - rk) * (1. - smoothstep(.15, .6, sand)) * (1. - g.snow) * smoothstep(1.2, 2.4, h);
  g.c = max(c, 0.); g.rough = mix(.95, .35, g.wet * sand); return g;
}
`;
const SHADOW = `
uniform sampler2DShadow uShT0, uShT1;
float shTap(sampler2DShadow s, vec3 q, float e) {
  float a = texture(s, q + vec3(-.94 * e, -.4 * e, 0)) + texture(s, q + vec3(.95 * e, -.77 * e, 0)) + texture(s, q + vec3(-.09 * e, .93 * e, 0)) + texture(s, q + vec3(.34 * e, .29 * e, 0));
  return a * .25;
}
float shadowAt(vec3 P, vec3 N) {
  if (uFx.x < .5) return 1.;
  vec3 a = (uShA * vec4(P + N * .12, 1.)).xyz * .5 + .5; vec2 m = abs(a.xy - .5);
  if (max(m.x, m.y) < .47 && a.z < 1.) return shTap(uShT0, a - vec3(0, 0, .0006), uFx.y * 1.6);
  vec3 b = (uShB * vec4(P + N * .7, 1.)).xyz * .5 + .5; m = abs(b.xy - .5); float k = max(m.x, m.y);
  if (k < .49 && b.z < 1.) return mix(shTap(uShT1, b - vec3(0, 0, .0012), uFx.y * 1.4), 1., smoothstep(.4, .49, k));
  return 1.;
}
`;
const VFULL = `#version 300 es
out vec2 vUv; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 1., 1.); }`;
