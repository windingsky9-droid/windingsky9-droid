/* =====================================================================
   4. Growing a world. The GPU works out the height of the land, carves it
   with gullies that branch downhill, and writes it into cube maps that every
   later shader samples by direction. A small copy comes back to JavaScript
   for flying, planting and measuring.
   ===================================================================== */
const HEIGHT = `
float landness(vec3 d, out vec3 q) {       // above zero is land; the coastline is where this crosses it
  vec3 p = d * uLand.y + uSeed.xyz, w = gn3(p * 1.1) + .5 * gn3(p * 2.3 + 5.);
  q = p + w * uLand.z;
  return gn(q) * .9 + gn(q * 2.07 + 3.1) * .44 + gn(q * 4.21 + 7.7) * .22 + gn(q * 8.6 + 1.9) * .11 + gn(q * 18.7) * .036 + gn(q * 39.) * .012;
}
float ridge(vec3 p, int n) {
  float s = 0., a = .55, w = 1.;
  for (int i = 0; i < n; i++) { float v = 1. - abs(gn(p)) * 1.35; v = max(v, 0.); v *= v * w; w = sat(v * 1.6); s += v * a; p = p * 2.07 + 9.2; a *= .5; }
  return s;
}
/* height before erosion; k = coast distance, mountain share */
float relief(vec3 d, out vec2 k) {
  vec3 q; float c = landness(d, q) + uLand.x; k.x = c;
  float sea = -(1. - exp(min(c, 0.) * uLand.w)) * 30.;
  float cp = max(c, 0.), h = 2.3 * smoothstep(0., .035, cp) + 9. * pow(cp, 1.15);
  h += (gn(q * 6.3 + 9.) * .5 + .5) * uRel2.y * smoothstep(.03, .22, cp);
  float m = smoothstep(uRel2.z, uRel2.z + .36, c + .38 * gn(q * 1.7 + 31.)); k.y = m;
  if (uRel.x > 0.) h += m * ridge(q * 3.1 + 4.4, 5) * uRel.x;
  if (uRel.w > 0.) {                       // dunes: long crests leaning with the wind
    float dn = smoothstep(.05, .3, cp) * (1. - m) * smoothstep(-.1, .25, gn(q * 1.9 + 70.)); vec3 u = d * R;
    float a = dot(u, normalize(vec3(.8, .25, .55))) * .19 + gn(u * .03) * 3.4 + gn(u * .011) * 5., f = fract(a / 6.2831);
    h += dn * uRel.w * (f < .7 ? smoothstep(0., .7, f) : smoothstep(1., .7, f)) * (.55 + .45 * gn(u * .02 + 9.));
  }
  if (uVolc.w > 0.) {                      // one great cone with a crater
    float a = acos(clamp(dot(d, uVolc.xyz), -1., 1.)) * R, n = gn(d * 40.) * 6. + gn(d * 90.) * 2.5; a += n;
    float cone = uVolc.w * exp(-max(a - 14., 0.) / 46.); cone = a < 17. ? mix(uVolc.w * .66, cone, smoothstep(6., 17., a)) : cone;
    h = max(h, cone - 4. * smoothstep(60., 220., a)); k.y = max(k.y, smoothstep(150., 40., a)); if (a < 170.) sea = mix(cone, sea, smoothstep(110., 170., a));
  }
  return c < 0. && uVolc.w <= 0. ? sea : max(h * smoothstep(-.001, .02, c), sea);
}
/* a slice of gullies: stripes that run down the slope, blended from jittered cells so they fork and join */
vec2 gully(vec3 p, vec3 side) {
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i); float cs = 0., sn = 0., wt = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec3 o = ivec3(x, y, z); vec3 r = f - vec3(o) - (h3(i + o) * .8 + .1);
    float w = max(0., 1. - dot(r, r) * .5); w *= w * w; float a = dot(r, side) * 6.2831853;
    cs += cos(a) * w; sn += sin(a) * w; wt += w;
  }
  return vec2(cs, sn) / max(wt, 1e-4);
}
/* karst: limestone towers that stand up out of plain and sea alike */
float towers(vec3 d, float c, out float cap) {
  vec3 u = d * R; cap = 0.; if (uRel.y <= 0.) return -99.;
  float zone = smoothstep(.0, .2, gn(d * 2.7 + uSeed.zxy) * 1.25 + gn(d * 7.3 + uSeed.xzy) * .35 + uRel.y - .82) * smoothstep(-.3, -.1, c) * smoothstep(.55, .25, c); if (zone <= .04) return -99.;
  u += gn3(u * .035) * 5. + gn3(u * .13) * 1.3; vec3 p = u / 27.; ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i); float best = -99.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec3 o = ivec3(x, y, z); vec3 k = h3(i + o + 71), r = f - vec3(o) - (k * .7 + .15); vec3 k2 = h3(i + o + 913);
    float rad = mix(.2, .46, k2.x * k2.x) * mix(.6, 1., zone), t = length(r) / rad; if (t > 1.25 || k2.z > zone * 1.15) continue;
    float H = mix(16., 52., k2.y) * mix(.55, 1., zone) * mix(.7, 1.15, k2.x);
    float s = t < .8 ? H * (1. - .16 * pow(t / .8, 3.)) : mix(H * .84, -8., smoothstep(.8, 1.22, t)); if (s > best) { best = s; cap = smoothstep(.95, .5, t); }
  }
  return best;
}
`;
/* pass A: raw height plus masks for one face, with a border so the next pass can difference across edges */
program('height', VFULL, HEAD + NOISE + FACE + HEIGHT + `
uniform vec3 uTile; out vec4 o;            // face, size, border
void main() {
  vec2 s = (gl_FragCoord.xy - uTile.z) / uTile.y * 2. - 1.; vec3 d = normalize(cubeDir(int(uTile.x), s));
  vec2 k, k2; float h = relief(d, k), e = .5;
  if (k.x > -.02) {
    mat3 b = basis(d); float st = 2.6, hx = relief(normalize(d + b[0] * st / R), k2), hz = relief(normalize(d + b[2] * st / R), k2);
    vec3 g = (b[0] * (hx - h) + b[2] * (hz - h)) / st;
    float a = uRel2.x * (1.1 + 12. * k.y) * smoothstep(0., .09, k.x), f = 1. / 34., sum = 0., amp = 0.;
    for (int i = 0; i < 5; i++) {
      float sl = length(g); vec3 side = cross(d, g) / max(sl, 1e-4);
      vec2 r = gully(d * R * f + float(i) * 13.7, side); float w = a * smoothstep(.02, .34, sl);
      h += r.x * w; sum += r.x * w; amp += w; g -= side * r.y * 6.2831853 * f * w * .75; a *= .47; f *= 2.03;
    }
    e = amp > .001 ? sum / amp * .5 + .5 : .5;
  }
  float cap, tw = towers(d, k.x, cap); if (tw > h) { e = mix(.3, .75, cap); }
  float m = tw - h; h = m > -3. ? max(h, tw) + max(0., 1.2 - abs(m)) * .25 : h;
  if (uRel.z > 0. && h > 2.) { float s = 7.5, t = h / s, fl = floor(t), fr = t - fl; h = mix(h, (fl + smoothstep(.62, .98, fr) + fr * .12) * s, uRel.z * smoothstep(2., 8., h)); }
  o = vec4(h, e, k.x, max(k.y, tw > h - .5 ? 1. : 0.));
}`);
/* pass B: height and true normal, into a cube map */
program('normal', VFULL, HEAD + FACE + `
uniform sampler2D uRaw; uniform vec3 uTile; out vec4 o;
vec3 at(ivec2 p) { vec2 s = (vec2(p) + .5 - uTile.z) / uTile.y * 2. - 1.; return normalize(cubeDir(int(uTile.x), s)) * (R + texelFetch(uRaw, p, 0).r); }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) + int(uTile.z); vec3 a = at(p), n = cross(at(p + ivec2(1, 0)) - at(p - ivec2(1, 0)), at(p + ivec2(0, 1)) - at(p - ivec2(0, 1)));
  n = normalize(n); if (dot(n, a) < 0.) n = -n; o = vec4(texelFetch(uRaw, p, 0).r, n);
}`);
/* pass C: moisture, warmth, gullies, forest */
program('climate', VFULL, HEAD + NOISE + FACE + `
uniform sampler2D uRaw; uniform samplerCube uHt; uniform vec4 uTile; out vec4 o;
void main() {
  vec2 s = gl_FragCoord.xy / uTile.y * 2. - 1.; vec3 d = normalize(cubeDir(int(uTile.x), s));
  vec4 r = texelFetch(uRaw, ivec2(gl_FragCoord.xy * uTile.w) + int(uTile.z), 0); vec4 hn = textureLod(uHt, d, 0.); float h = r.r;
  float lat = abs(d.y), T = 1.02 - pow(lat, 1.7) * 1.05 - max(h, 0.) * .0088 + fbm(d * 4. + uSeed.yzx, 3) * .2 + uClim.x;
  float M = .5 + fbm(d * 3.3 + uSeed.zxy + 20., 4) * 1.15 + smoothstep(.3, 0., r.b) * .12 + (.5 - r.g) * .16 + uClim.y;
  float sl = 1. - dot(hn.yzw, d), F = smoothstep(-.12, .3, fbm(d * 9. + uSeed.xzy + 40., 3) + (M - .55) * .8 + uSeed.w);
  F *= smoothstep(1.6, 4., h) * smoothstep(.3, .14, sl) * smoothstep(uClim.w - .06, uClim.w + .1, T) * smoothstep(uClim.z - .04, uClim.z + .1, M);
  o = vec4(M, T, r.g, F);
}`);
/* pass D: a small float copy for JavaScript; pass E: just the coastline value, to place the sea level */
program('copy', VFULL, HEAD + FACE + `uniform samplerCube uSrc; uniform vec3 uTile; out vec4 o;
void main() { o = textureLod(uSrc, cubeDir(int(uTile.x), gl_FragCoord.xy / uTile.y * 2. - 1.), uTile.z); }`);
program('coast', VFULL, HEAD + NOISE + FACE + HEIGHT + `uniform vec3 uTile; out vec4 o;
void main() { vec3 q; o = vec4(landness(normalize(cubeDir(int(uTile.x), gl_FragCoord.xy / uTile.y * 2. - 1.)), q)); }`);
/* the weather: where clouds are, wound up around a few storms */
program('weather', VFULL, HEAD + NOISE + FACE + `uniform vec3 uTile; uniform vec4 uStorm[5]; out vec4 o;
void main() {
  vec3 d = normalize(cubeDir(int(uTile.x), gl_FragCoord.xy / uTile.y * 2. - 1.)); float eye = 1.;
  for (int i = 0; i < 5; i++) {
    float a = acos(clamp(dot(d, uStorm[i].xyz), -1., 1.)), w = uStorm[i].w, g = exp(-a * a * 16.) * w; vec3 k = uStorm[i].xyz;
    float c = cos(g), s = sin(g); d = d * c + cross(k, d) * s + k * dot(k, d) * (1. - c); eye *= 1. - .9 * exp(-a * a * 900.) * step(.1, abs(w));
  }
  vec3 p = d * 2.3 + uSeed.yzx * 1.7; p += gn3(p * 1.6) * .42;
  float n = fbm(p, 5) * 1.25 + fbm(p * 3.1 + 40., 4) * .55, big = gn(d * 1.4 + uSeed.zxy);
  float c = smoothstep(.34 - uCl.w, .92 - uCl.w, n + big * .32 + .42);
  o = vec4(c * eye, smoothstep(-.2, .5, big + n * .5), sat(n * .5 + .5), 1.);
}`);
/* tiling 3D noise: r = billowy base, g and b = finer billows, a = plain fbm */
program('noise3', VFULL, HEAD + `uniform float uZ, uN, uGrad; out vec4 o;
vec3 hp(ivec3 p, int m) { return h3(((p % m) + m) % m + m * 131); }
float pn(vec3 p, int m) {
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i), u = f * f * f * (f * (f * 6. - 15.) + 10.); float s = 0.;
  for (int k = 0; k < 8; k++) { ivec3 c = ivec3(k & 1, (k >> 1) & 1, k >> 2); vec3 w = mix(1. - u, u, vec3(c)); s += w.x * w.y * w.z * dot(hp(i + c, m) * 2. - 1., f - vec3(c)); }
  return s;
}
float wn(vec3 p, int m) {
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i); float b = 9.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec3 o = ivec3(x, y, z); vec3 r = vec3(o) + hp(i + o, m) - f; b = min(b, dot(r, r)); }
  return 1. - sat(sqrt(b));
}
float four(vec3 p) { float s = 0., a = .5; int m = 4; for (int i = 0; i < 4; i++) { s += a * pn(p * float(m), m); m *= 2; a *= .5; } return s; }
void main() {
  vec3 p = vec3(gl_FragCoord.xy, uZ + .5) / uN; float pf = four(p);
  if (uGrad > .5) { float e = .5 / uN; vec3 g = vec3(four(p + vec3(e, 0, 0)) - four(p - vec3(e, 0, 0)), four(p + vec3(0, e, 0)) - four(p - vec3(0, e, 0)), four(p + vec3(0, 0, e)) - four(p - vec3(0, 0, e))) / (2. * e); o = vec4(sat(g * .06 + .5), sat(pf * 1.25 + .5)); return; }
  float w1 = wn(p * 4., 4), w2 = wn(p * 8., 8), w3 = wn(p * 16., 16), w4 = wn(p * 28., 28);
  float base = w1 * .62 + w2 * .26 + w3 * .12, pn1 = sat(pf * 1.3 + .5);
  o = vec4(sat((pn1 - (base - 1.)) / (1. - (base - 1.)) * .55 + base * .62 - .12), w2 * .6 + w3 * .4, w3 * .55 + w4 * .45, sat(pf * 1.25 + .5));
}`);
/* light from the whole sky on a flat patch, a wall facing the sun, a wall facing away, and the ground's own bounce */
program('ambient', VFULL, HEAD + AIR + SCATTER + `in vec2 vUv; out vec4 o;
vec3 look(vec3 ro, vec3 rd) {
  float t1 = sph(ro, rd, R + uBR.w * 6.).y, tg = sph(ro, rd, R).x; if (tg > 0.) t1 = min(t1, tg); vec3 I = vec3(0), od = vec3(0); float dt = t1 / 14.;
  for (int i = 0; i < 14; i++) { vec3 p = ro + rd * dt * (float(i) + .5); vec2 rho; vec3 s = scatterAt(p, rd, dot(rd, uSun.xyz), -1., rho); vec3 e = uBR.rgb * rho.x + uBM.rgb * rho.y; od += e * dt; I += s * exp(-od) * dt; }
  return I;
}
void main() {
  float c = vUv.x * 1.4 - .4; int row = int(vUv.y * 4.); mat3 b = basis(uSun.xyz);
  vec3 d = uSun.xyz * c + b[0] * sqrt(max(0., 1. - c * c)), s = normalize(uSun.xyz - d * c + b[0] * 1e-4), n = row == 0 ? d : row == 1 ? s : -s, w = cross(d, s), sum = vec3(0); float k = 0.;
  for (int i = 0; i < 48; i++) {
    float z = (float(i) + .5) / 48., a = float(i) * 2.39996, r = sqrt(1. - z * z); vec3 v = d * z + (s * cos(a) + w * sin(a)) * r; float f = max(dot(v, n), 0.); if (f <= 0.) continue; sum += look(d * (R + 3.), v) * f; k += f;
  }
  sum *= (row == 0 ? 1. : .62) / max(k, 1.);
  vec3 g = toLight(d * (R + 2.), uSun.xyz) * uSun.w * max(c, 0.) * .3183 * vec3(.2, .23, .13);
  if (row == 3) sum = g * 1.6 + sum * .12; else if (row > 0) sum += g * .5;
  o = vec4(sum, 1.);
}`);

const MAPS = {};                          // height, climate, weather, noise, ambient
function allocMaps(q) {
  const n = q.map, lv = Math.log2(n) - 2 | 0;
  Object.assign(MAPS, { n, cn: n / 2, border: 1, raw: tex2D(n + 2, n + 2, EXT.f32 ? gl.RGBA32F : gl.RGBA16F, gl.RGBA, EXT.f32 ? gl.FLOAT : gl.HALF_FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE),
    height: texCube(n, gl.RGBA16F, lv), climate: texCube(n / 2, gl.RGBA8, lv - 1), weather: texCube(256, gl.RGBA8, 6), glow: null,
    ambient: tex2D(128, 4, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE) });
  MAPS.rawFbo = fbo([MAPS.raw]); MAPS.ambFbo = fbo([MAPS.ambient]); MAPS.cubeFbo = gl.createFramebuffer();
  MAPS.noise = noiseVolume(q.noise, 0); MAPS.grad = noiseVolume(64, 1);
}
function noiseVolume(N, grad) {
  const t = gl.createTexture(), P = finish(PROGS.noise3); gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_3D, t); gl.texStorage3D(gl.TEXTURE_3D, Math.log2(N) - 1, gl.RGBA8, N, N, N);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); plainState();
  gl.useProgram(P.p); gl.uniform1f(P.u.uN, N); gl.uniform1f(P.u.uGrad, grad); gl.bindFramebuffer(gl.FRAMEBUFFER, MAPS.cubeFbo); gl.viewport(0, 0, N, N);
  for (let z = 0; z < N; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); gl.uniform1f(P.u.uZ, z); fullscreen(); }
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
  gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_3D, t); gl.generateMipmap(gl.TEXTURE_3D); return t;
}
const cubeTarget = (tex, f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, MAPS.cubeFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, tex, 0); };
function plainState() { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.disable(gl.SCISSOR_TEST); }

/* The coastline is moved until the world has the share of land that was asked for. */
function placeSea(share) {
  const n = 48, t = tex2D(n, n, EXT.f32 ? gl.RGBA32F : gl.RGBA16F, gl.RGBA, EXT.f32 ? gl.FLOAT : gl.HALF_FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE), f = fbo([t]), P = finish(PROGS.coast);
  const px = new Float32Array(n * n * 4), all = []; plainState(); gl.useProgram(P.p); gl.viewport(0, 0, n, n);
  for (let i = 0; i < 6; i++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.uniform3f(P.u.uTile, i, n, 0); fullscreen(); gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, px);
    for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) { const s = (x + .5) / n * 2 - 1, v = (y + .5) / n * 2 - 1; all.push([px[k], Math.pow(1 + s * s + v * v, -1.5)]); }
  }
  all.sort((a, b) => b[0] - a[0]); let sum = 0, acc = 0; for (const a of all) sum += a[1];
  let sea = 0; for (const a of all) { acc += a[1]; if (acc > sum * share) { sea = a[0]; break; } }
  gl.deleteFramebuffer(f); gl.deleteTexture(t); return -sea;
}
/* One world, in slices small enough that no frame waits long. Yields its progress from 0 to 1. */
function* bakeWorld(q) {
  const n = MAPS.n, b = MAPS.border, tiles = q.tiles, step = Math.ceil((n + 2 * b) / tiles), total = 6 * tiles * tiles + 6; let done = 0;
  const H = finish(PROGS.height), N = finish(PROGS.normal), C = finish(PROGS.climate), X = finish(PROGS.weather);
  for (let f = 0; f < 6; f++) {
    for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) {
      plainState(); gl.bindFramebuffer(gl.FRAMEBUFFER, MAPS.rawFbo); gl.viewport(0, 0, n + 2 * b, n + 2 * b);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x * step, y * step, step, step); gl.useProgram(H.p); gl.uniform3f(H.u.uTile, f, n, b); fullscreen(); gl.disable(gl.SCISSOR_TEST);
      yield ++done / total;
    }
    plainState(); bind('uRaw', gl.TEXTURE_2D, MAPS.raw); cubeTarget(MAPS.height, f); gl.viewport(0, 0, n, n); gl.useProgram(N.p); gl.uniform3f(N.u.uTile, f, n, b); fullscreen();
    unbindAll(); bind('uRaw', gl.TEXTURE_2D, MAPS.raw); mipsBase(MAPS.height); bind('uHt', gl.TEXTURE_CUBE_MAP, MAPS.height);
    cubeTarget(MAPS.climate, f); gl.viewport(0, 0, MAPS.cn, MAPS.cn); gl.useProgram(C.p); gl.uniform4f(C.u.uTile, f, MAPS.cn, b, 2); fullscreen(); gl.activeTexture(gl.TEXTURE0 + unit('uHt')); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAX_LEVEL, 1000);
    yield ++done / total;
  }
  mips(gl.TEXTURE_CUBE_MAP, MAPS.height); mips(gl.TEXTURE_CUBE_MAP, MAPS.climate); unbindAll();
}
function mipsBase(t) { gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAX_LEVEL, 0); }
function bakeWeather(storms) {
  const X = finish(PROGS.weather); plainState(); gl.useProgram(X.p); gl.uniform4fv(X.u.uStorm, storms); gl.viewport(0, 0, 256, 256);
  for (let f = 0; f < 6; f++) { cubeTarget(MAPS.weather, f); gl.uniform3f(X.u.uTile, f, 256, 0); fullscreen(); }
  mips(gl.TEXTURE_CUBE_MAP, MAPS.weather);
  const A = finish(PROGS.ambient); gl.bindFramebuffer(gl.FRAMEBUFFER, MAPS.ambFbo); gl.viewport(0, 0, 128, 4); gl.useProgram(A.p); fullscreen(); unbindAll();
}
/* ---- the copy JavaScript keeps ---- */
const CPU = { n: 256, h: null, c: null };
function readBack() {
  const n = CPU.n, P = finish(PROGS.copy), t = tex2D(n, n, EXT.f32 ? gl.RGBA32F : gl.RGBA16F, gl.RGBA, EXT.f32 ? gl.FLOAT : gl.HALF_FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE), f = fbo([t]), px = new Float32Array(n * n * 4);
  CPU.h ??= new Float32Array(6 * n * n); CPU.nx ??= new Float32Array(6 * n * n); CPU.c ??= new Float32Array(6 * n * n * 4); plainState();
  for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); gl.useProgram(P.p); bind('uSrc', gl.TEXTURE_CUBE_MAP, k ? MAPS.climate : MAPS.height);
    gl.uniform3f(P.u.uTile, i, n, Math.max(0, Math.log2((k ? MAPS.cn : MAPS.n) / n))); fullscreen(); gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, px);
    if (k) CPU.c.set(px, i * n * n * 4);
    else for (let y = 0, j = 0; y < n; y++) for (let x = 0; x < n; x++, j++) {
      CPU.h[i * n * n + j] = px[j * 4];
      const s = (x + .5) / n * 2 - 1, v = (y + .5) / n * 2 - 1, q = FACES[i], X = q[0][0] + q[1][0] * s + q[2][0] * v, Y = q[0][1] + q[1][1] * s + q[2][1] * v, Z = q[0][2] + q[1][2] * s + q[2][2] * v, l = Math.hypot(X, Y, Z);
      CPU.nx[i * n * n + j] = (px[j * 4 + 1] * X + px[j * 4 + 2] * Y + px[j * 4 + 3] * Z) / l;   // steepness: 1 is level
    }
  }
  gl.deleteFramebuffer(f); gl.deleteTexture(t); unbindAll();
}
function cubeAt(d) {                       // direction -> face, column, row (floats)
  const x = d[0], y = d[1], z = d[2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), n = CPU.n; let f, s, t, m;
  if (ax >= ay && ax >= az) { m = ax; if (x > 0) { f = 0; s = -z; t = -y; } else { f = 1; s = z; t = -y; } }
  else if (ay >= az) { m = ay; if (y > 0) { f = 2; s = x; t = z; } else { f = 3; s = x; t = -z; } }
  else { m = az; if (z > 0) { f = 4; s = x; t = -y; } else { f = 5; s = -x; t = -y; } }
  cubeAt.f = f; cubeAt.x = clamp((s / m + 1) / 2 * n - .5, 0, n - 1.001); cubeAt.y = clamp((t / m + 1) / 2 * n - .5, 0, n - 1.001);
}
function heightAt(d) {
  cubeAt(d); const n = CPU.n, x = cubeAt.x | 0, y = cubeAt.y | 0, u = cubeAt.x - x, v = cubeAt.y - y, k = cubeAt.f * n * n + y * n + x, h = CPU.h;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v;
}
function climateAt(d, o) {                 // moisture, warmth, gully, forest, steepness
  cubeAt(d); const n = CPU.n, k = cubeAt.f * n * n + Math.round(cubeAt.y) * n + Math.round(cubeAt.x);
  o[0] = CPU.c[k * 4]; o[1] = CPU.c[k * 4 + 1]; o[2] = CPU.c[k * 4 + 2]; o[3] = CPU.c[k * 4 + 3]; o[4] = CPU.nx[k]; return o;
}
