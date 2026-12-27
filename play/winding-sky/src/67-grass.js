/* =====================================================================
   12. Grass. No blade is stored anywhere: a blade is an instance number.
   Tiles of blades sit on a grid fixed to the ground; the vertex shader asks
   the maps how high the ground is there, and whether grass grows on it.
   ===================================================================== */
const GRASS = { max: 700, n: [0, 0], tile: [0, 0], blades: [0, 0] };
program('grass', HEAD + AIR + CLOUD + GROUND + SHADOW + FACE + `
in vec4 aI0; uniform samplerCube uHt, uClm; uniform vec4 uBlade; out vec3 vC, vThru;    // aI0: face, corner, size. uBlade: blades per side, corners per blade, width, reach
float grown(float h) { float g = uMisc.x; return h > 0. ? h * g - (1. - g) * 9. : h; }
void main() {
  int per = int(uBlade.y), b = gl_VertexID / per, v = gl_VertexID % per, side = int(uBlade.x); vec2 c = vec2(b % side, b / side); uvec2 id = uvec2(ivec2((aI0.yz + 2.) / aI0.w * uBlade.x + c + .5)); vec3 k = h3(id.x * 7u + uint(aI0.x), id.y);
  vec3 d = faceDir(int(aI0.x), aI0.yz + (c + k.xy) / uBlade.x * aI0.w); vec4 hn = textureLod(uHt, d, 0.); float h = hn.x, dist = distance(d * (R + h), uCam.xyz), fade = smoothstep(uBlade.w, uBlade.w * .72, dist); gl_Position = vec4(2., 2., 2., 1.); vC = vThru = vec3(0.); if (h < .9 || fade <= 0.) return;
  vec3 N = normalize(hn.yzw), g0 = d * (R + grown(h)); vec4 at = textureLod(uClm, d, 0.); Soil s = soil(g0, d, h, N, at, textureLod(uN3, g0 * .0117, 0.).a, textureLod(uN3, g0 * .063, 0.).a, .5);
  if (s.grass < .25 + k.z * .5) return; float lush = smoothstep(.2, .75, at.x), tall = mix(.34, .82, lush) * mix(.6, 1.35, fract(k.z * 7.3)) * s.grass * fade * (1. + .6 * step(.985, k.x)); bool flower = k.x > .955 && at.x > .33;
  float a = k.z * 40., u = per == 3 ? (v == 2 ? 1. : 0.) : float(v / 2) / 3., w = (per == 3 ? (v == 0 ? -1. : v == 1 ? 1. : 0.) : v == 6 ? 0. : float(v % 2) * 2. - 1.) * uBlade.z * (1. - u * u * .8);
  mat3 B = basis(d); vec3 side3 = B[0] * cos(a) + B[2] * sin(a), lean = B[0] * sin(a) - B[2] * cos(a);
  /* wind comes in gusts that cross the meadow; the air under a wing presses the grass flat */
  float gust = textureLod(uN3, g0 * .017 - uWind.xyz * uTime.x * .05, 0.).a; vec3 push = uWind.xyz * uWind.w * (smoothstep(.4, .75, gust) * .75 + .1 + .06 * sin(uTime.x * 4. + a)); vec3 away = g0 - uBird.xyz; float near = length(away); push += (away - d * dot(away, d)) / max(near, .1) * smoothstep(6., 1., near) * 1.4;
  vec3 P = g0 + d * (tall * u * (1. - .25 * dot(push, push) * u)) + (lean * .32 + push * .8) * tall * u * u + side3 * w; gl_Position = uVP * vec4(P, 1.);
  float sh = shadowAt(g0 + d * .3, d) * cloudShade(g0); vec3 key = keyLight(g0) * sh, Nb = normalize(d + lean * .35 * u); vec3 col = s.c * mix(.55, 1.55, u) * mix(.85, 1.2, k.y); col = mix(col, col * vec3(1.3, 1.12, .7), u * u * .5);
  if (flower && u > .7) { int f = int(k.y * 3.); col = mix(f == 0 ? vec3(.95, .93, .88) : f == 1 ? uLeaf[1].rgb : uLeaf[5].rgb, vec3(1.), .1) * 1.05; }
  vC = col * (key * (sat(dot(Nb, uLgt.xyz)) * .75 + .15) + skyLight(d, d) * mix(.55, 1.1, u)); vec3 V = normalize(uCam.xyz - P); vThru = col * vec3(1.1, 1.15, .45) * key * pow(sat(dot(-V, uLgt.xyz)), 4.) * u * .7;
}`, HEAD + `in vec3 vC, vThru; layout(location = 0) out vec4 o; void main() { o = vec4(vC + vThru, 1.); }`);
function buildGrass() {
  GRASS.data = new Float32Array(GRASS.max * 8); GRASS.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, GRASS.buf); gl.bufferData(gl.ARRAY_BUFFER, GRASS.data.byteLength, gl.DYNAMIC_DRAW);
  /* near: seven-cornered blades, one index list for a whole tile. far: single triangles */
  const S = GRASS.side = [Math.round(18 * Math.sqrt(Q.grass)), Math.round(20 * Math.sqrt(Q.grass))], idx = []; for (let b = 0; b < S[0] * S[0]; b++) { const o = b * 7; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5, o + 4, o + 5, o + 6); }
  const ib = gl.createBuffer(); GRASS.count = idx.length;
  GRASS.vao = [0, 1].map(k => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, GRASS.buf); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 16, k * GRASS.max * 16); gl.vertexAttribDivisor(4, 1); if (!k) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); } return a; }); gl.bindVertexArray(null);
}
const gD = [0, 0, 0];
function pickGrass(k, tiles, reach) {      // tiles per face side; how far, in metres
  cubeAt(CAM.p); const f = cubeAt.f, size = 2 / tiles, D = GRASS.data; let n = 0; gD[0] = CAM.p[0] / eyeR; gD[1] = CAM.p[1] / eyeR; gD[2] = CAM.p[2] / eyeR;
  const a = Math.atan((cubeAt.x + .5) / CPU.n * 2 - 1) / (PI / 4), b = Math.atan((cubeAt.y + .5) / CPU.n * 2 - 1) / (PI / 4), w = Math.ceil(reach / (RADIUS * PI / 4 * size)), i0 = Math.floor((a + 1) / size), j0 = Math.floor((b + 1) / size);
  for (let j = j0 - w; j <= j0 + w; j++) for (let i = i0 - w; i <= i0 + w; i++) {
    const u = (i + .5) * size - 1, v = (j + .5) * size - 1; faceDir(gD, f, u, v); const h = heightAt(gD); if (h < .6) continue; const m = RADIUS + h, x = gD[0] * m, y = gD[1] * m, z = gD[2] * m, dx = x - CAM.p[0], dy = y - CAM.p[1], dz = z - CAM.p[2], half = size * RADIUS * .6 + 1.5;
    if (dx * dx + dy * dy + dz * dz > (reach + half) * (reach + half) || !inView(x, y, z, half) || n >= GRASS.max) continue; const o = (k * GRASS.max + n++) * 4; D[o] = f; D[o + 1] = i * size - 1; D[o + 2] = j * size - 1; D[o + 3] = size;
  }
  if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, GRASS.buf); gl.bufferSubData(gl.ARRAY_BUFFER, k * GRASS.max * 16, D, k * GRASS.max * 4, n * 4); } return n;
}
SOLIDS.push(() => {
  if (CAM.alt > 150 || !Q.grass || !CPU.h) return; const P = use('grass'); gl.disable(gl.CULL_FACE); let n = pickGrass(0, 160, 30);
  if (n) { gl.uniform4f(P.u.uBlade, GRASS.side[0], 7, .034 / Math.sqrt(Q.grass), 30); gl.bindVertexArray(GRASS.vao[0]); gl.drawElementsInstanced(gl.TRIANGLES, GRASS.count, gl.UNSIGNED_SHORT, 0, n); STATS.calls++; STATS.tris += n * GRASS.count / 3; }
  n = pickGrass(1, 64, 92); if (n) { const c = GRASS.side[1] * GRASS.side[1] * 3; gl.uniform4f(P.u.uBlade, GRASS.side[1], 3, .085 / Math.sqrt(Q.grass), 92); gl.bindVertexArray(GRASS.vao[1]); gl.drawArraysInstanced(gl.TRIANGLES, 0, c, n); STATS.calls++; STATS.tris += n * c / 3; } gl.enable(gl.CULL_FACE);
});
