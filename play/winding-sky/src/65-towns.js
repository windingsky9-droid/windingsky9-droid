/* =====================================================================
   10b. People. Villages stand on level ground near water, a lighthouse on a
   cape, and after dark their windows light the grass around them.
   ===================================================================== */
const TOWN = { list: [], at: [], light: null };
const WINDOWS = `
float lampNight(vec3 P) { return smoothstep(.1, -.06, dot(normalize(P), uSun.xyz)); }
`;
program('house', HEAD + PLACE + `out vec3 vP, vN; out vec4 vU, vI; void main() { vec3 p = aPos.xyz * mix(.001, 1., uMisc.x); vP = place(p); vN = turn(aNor.xyz); vU = vec4(aUv.xy, aPos.w, aNor.w); vI = aI2; gl_Position = uVP * vec4(vP, 1.); }`,
  HEAD + AIR + CLOUD + SHADOW + LIT + WINDOWS + `in vec3 vP, vN; in vec4 vU, vI; layout(location = 0) out vec4 o;
void main() {
  vec3 N = normalize(vN), c, glow = vec3(0); float part = vU.z, seed = vI.w, night = lampNight(vP); vec2 u = vU.xy; float fine = smoothstep(120., 25., distance(vP, uCam.xyz));
  if (part < .5) {                         // walls, with doors and small lit windows
    c = mix(vec3(.80, .75, .66), vec3(.86, .85, .82), fract(seed * 3.7)); c = mix(c, vec3(.62, .70, .72), step(.82, fract(seed * 9.1))) * (.94 + .06 * texture(uN3, vP * .4).a);
    vec2 g = vec2(u.x * vU.w, u.y * 2.), f = fract(g) - .5; float win = step(abs(f.x), .15) * step(abs(f.y - .02), .21) * step(.5, u.y), bar = win * (1. - step(.018, abs(f.x)) * step(.018, abs(f.y - .05))), sill = step(abs(f.x), .185) * step(abs(f.y - .02), .245) * step(.5, u.y) * (1. - win), door = step(abs(u.x - .5) * vU.w, .17) * step(u.y, .70) * step(2.5, vU.w); win *= 1. - max(bar, door);
    float on = step(.3, fract(sin(dot(floor(g) + floor(seed * 57.), vec2(12.99, 78.23))) * 4375.5)); c = mix(c, vec3(.93, .92, .88), max(sill, bar) * (1. - door)); c = mix(c, vec3(.10, .12, .15), win); c = mix(c, vec3(.30, .17, .10), door); glow = vec3(1., .56, .2) * win * on * night * 1.5 + vec3(1., .5, .16) * door * night * .14;
    c *= mix(.72, 1., smoothstep(0., .25, u.y));
  } else if (part < 1.5) { float row = fract(u.y * 7.); c = vI.rgb * (.80 + .3 * smoothstep(0., .5, row) * fine) * (.85 + .3 * texture(uN3, vP * .5).a); }
  else if (part < 2.5) c = vec3(.45, .40, .37);
  else if (part < 3.5) { c = mix(vec3(.86, .87, .86), vec3(.72, .13, .09), step(.5, fract(u.y * 2.5 + .1))); c *= .93 + .07 * texture(uN3, vP * .3).a; }
  else { c = vec3(.2, .22, .25); glow = vec3(1., .82, .5) * night * 5.; }
  o = vec4(lit(vP, N, c, vec3(0)) + glow, 1.);
}`);
program('houseDepth', HEAD + PLACE + `uniform mat4 uTo; void main() { gl_Position = uTo * vec4(place(aPos.xyz * mix(.001, 1., uMisc.x)), 1.); }`, HEAD + `void main() {}`);
/* paper lanterns let go from the villages at night: a lantern is an instance number and nothing else */
program('lantern', HEAD + NOISE + `uniform vec4 uTown[8]; uniform vec2 uMany; out vec3 vP; out float vL; out vec2 vUv;
void main() {
  int i = gl_InstanceID, n = int(uMany.x); vec3 k = h3(uint(i) + 91u, 5u); vec4 T = uTown[i % n]; float life = fract(uTime.x * (.0045 + .003 * k.x) + k.y), H = life * 105.; mat3 b = basis(T.xyz);
  vec3 g = T.xyz * (R + T.w + 2.5 + H) + (b[0] * (k.x - .5) + b[2] * (k.z - .5)) * (16. + H * .5) + uWind.xyz * H * .5 + vec3(sin(uTime.x * .31 + k.x * 30.), 0., cos(uTime.x * .27 + k.z * 30.)) * 1.1;
  vL = smoothstep(.05, -.1, dot(T.xyz, uSun.xyz)) * smoothstep(0., .04, life) * smoothstep(1., .85, life) * uMisc.x; float s = .48 * step(.01, vL);
  int f = gl_VertexID / 6; vec2 c = vec2[6](vec2(-1,-1), vec2(1,-1), vec2(1,1), vec2(-1,-1), vec2(1,1), vec2(-1,1))[gl_VertexID % 6]; float a = float(f) * 1.5707963 + k.z * 6. + uTime.x * .2; vec3 o = vec3(cos(a), 0., sin(a)), t = vec3(-o.z, 0., o.x); float w = .72 + .22 * (c.y * .5 + .5);
  vec3 p = f < 4 ? (o * w + t * c.x * w) + vec3(0., c.y * 1.15, 0.) : vec3(c.x, 1.15, c.y) * .94; vUv = vec2(c.x, f < 4 ? c.y : 1.); vP = g + b * p * s; gl_Position = uVP * vec4(vP, 1.);
}`, HEAD + `in vec3 vP; in float vL; in vec2 vUv; layout(location = 0) out vec4 o; void main() { float h = vUv.y * .5 + .5, fl = .88 + .12 * sin(uTime.x * 7. + vP.x); o = vec4(mix(vec3(1.7, .74, .2), vec3(.85, .22, .05), h) * (1.15 - .35 * abs(vUv.x)) * vL * fl * .75, 1.); }`);
/* the lighthouse's two beams */
program('beam', HEAD + `uniform vec4 uLamp; uniform vec3 uAim; out vec2 vUv; void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec3 d = uAim * (gl_InstanceID == 0 ? 1. : -1.), m = uLamp.xyz + d * 60., s = normalize(cross(d, m - uCam.xyz)); vUv = vec2(c.x * 2. - 1., c.y); gl_Position = uVP * vec4(uLamp.xyz + d * c.y * 150. + s * vUv.x * mix(.35, 11., c.y), 1.); }`,
  HEAD + `uniform vec4 uLamp; in vec2 vUv; out vec4 o; void main() { float a = 1. - abs(vUv.x); o = vec4(vec3(1., .86, .6) * a * a * pow(1. - vUv.y, 2.2) * uLamp.w * .16, 1.); }`);
function houseMesh() {
  const v = [], idx = [], quad = (a, b, c, d, part, wide) => { const e = [0, 1, 2].map(i => b[i] - a[i]), f = [0, 1, 2].map(i => d[i] - a[i]), n = norm([0, 0, 0], cross([0, 0, 0], e, f)), k = v.length / 12; [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]].forEach(([p, s, t]) => v.push(...p, part, ...n, wide, s, t, 0, 0)); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const x = .5, z = .38, h = .5, t = .86, o = .09, y = .47, q = .3;
  quad([-x, -q, z], [x, -q, z], [x, h, z], [-x, h, z], 0, 4); quad([x, -q, -z], [-x, -q, -z], [-x, h, -z], [x, h, -z], 0, 4); quad([x, -q, z], [x, -q, -z], [x, h, -z], [x, h, z], 0, 2); quad([-x, -q, -z], [-x, -q, z], [-x, h, z], [-x, h, -z], 0, 2);
  quad([x, h, z], [x, h, -z], [x, t, 0], [x, t, 0], 0, .01); quad([-x, h, -z], [-x, h, z], [-x, t, 0], [-x, t, 0], 0, .01);
  quad([-x - o, y, z + o], [x + o, y, z + o], [x + o, t + .03, 0], [-x - o, t + .03, 0], 1, 1); quad([x + o, y, -z - o], [-x - o, y, -z - o], [-x - o, t + .03, 0], [x + o, t + .03, 0], 1, 1); quad([x + o, y - .03, z + o], [-x - o, y - .03, z + o], [-x - o, t, 0], [x + o, t, 0], 2, 1); quad([-x - o, y - .03, -z - o], [x + o, y - .03, -z - o], [x + o, t, 0], [-x - o, t, 0], 2, 1);
  const cx = .26, cz = .14, w = .06, a = .55, b = 1.0; quad([cx - w, a, cz + w], [cx + w, a, cz + w], [cx + w, b, cz + w], [cx - w, b, cz + w], 2, 1); quad([cx + w, a, cz - w], [cx - w, a, cz - w], [cx - w, b, cz - w], [cx + w, b, cz - w], 2, 1); quad([cx + w, a, cz + w], [cx + w, a, cz - w], [cx + w, b, cz - w], [cx + w, b, cz + w], 2, 1); quad([cx - w, a, cz - w], [cx - w, a, cz + w], [cx - w, b, cz + w], [cx - w, b, cz - w], 2, 1); quad([cx - w, b, cz + w], [cx + w, b, cz + w], [cx + w, b, cz - w], [cx - w, b, cz - w], 2, 1);
  return [v, idx];
}
function towerMesh() {                     // a lighthouse, turned on a lathe
  const prof = [[.17, -.1, 3], [.155, 0, 3], [.12, .4, 3], [.098, .78, 3], [.135, .79, 3], [.135, .82, 3], [.07, .82, 4], [.07, .92, 4], [.1, .92, 3], [.0, 1.02, 3]], v = [], idx = [], S = 14;
  for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1, p] = prof[i + 1], k = v.length / 12, nl = Math.hypot(y1 - y0, r0 - r1) || 1; for (let j = 0; j <= S; j++) { const a = j / S * TAU, c = Math.cos(a), s = Math.sin(a), n = [c * (y1 - y0) / nl, (r0 - r1) / nl, s * (y1 - y0) / nl]; v.push(c * r0, y0, s * r0, p, ...n, 1, j / S, y0, 0, 0, c * r1, y1, s * r1, p, ...n, 1, j / S, y1, 0, 0); } for (let j = 0; j < S; j++) { const a = k + j * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
  return [v, idx];
}
function buildTowns() { TOWN.houses = herd(...houseMesh(), 160); TOWN.tower = herd(...towerMesh(), 1); MAPS.glow = texCube(128, gl.RGBA8, 1); TOWN.uni = new Float32Array(32); }
const nearHouse = (d, h, rad) => { const A = TOWN.at; for (let i = 0; i < A.length; i++) { const p = A[i], x = d[0] * RADIUS - p[0], y = d[1] * RADIUS - p[1], z = d[2] * RADIUS - p[2], q = p[3] + rad; if (x * x + y * y + z * z < q * q) return true; } return false; };
function settle(D, r) {
  const c = [0, 0, 0, 0, 0], e = [0, 0, 0], spots = [], capes = [], tan = [0, 0, 0], q = [0, 0, 0]; TOWN.list.length = TOWN.at.length = 0; TOWN.light = null;
  for (let i = 0; i < 2600; i++) {
    const d = i < 900 ? (riverAt(q, null, r() * RIV.n), norm(q, q), [0, 1, 2].map(k => q[k] + (r() - .5) * .36)) : r.dir(); norm(d, d); const h = heightAt(d); if (h < 1.9 || h > 30) continue; climateAt(d, c); if (c[4] < .93) continue;
    let sea = 0, rough = 0; tangent(tan, [.3, .9, .2], d); for (let k = 0; k < 8; k++) { spin(e, tan, d, k * PI / 4); for (let j = 0; j < 3; j++) e[j] = d[j] + e[j] * .045; const g = heightAt(norm(e, e)); if (g < 0) sea++; else rough += Math.abs(g - h); }
    const away = Math.acos(clamp(dot(d, RIV.dipDir), -1, 1)); if (sea >= 4 && h > 3.2) capes.push([sea * .3 + h * .05 - away * 3.2, d, h]); if (h < 11 && c[4] > .975) spots.push([(sea ? 1.1 : 0) - rough * .05 + (i < 900 ? .7 : 0) - (c[1] < D.cold ? .5 : 0) + (away < .3 ? 1.4 : 0) + r() * .5, d, h]);
  }
  spots.sort((a, b) => b[0] - a[0]); capes.sort((a, b) => b[0] - a[0]); if (capes.length) { const [, d, h] = capes[0]; TOWN.light = { d, h, s: 17 }; TOWN.at.push([d[0] * RADIUS, d[1] * RADIUS, d[2] * RADIUS, 4]); }
  for (const s of spots) { if (TOWN.list.length >= Math.min(8, D.towns)) break; if (TOWN.list.some(t => dot(t.d, s[1]) > Math.cos(.36))) continue; TOWN.list.push({ d: s[1], h: s[2], n: 0 }); }
  const H = TOWN.houses, roofs = D.roofs.map(hex); H.n = 0; const sea = [0, 0, 0];
  for (const t of TOWN.list) {
    const want = 8 + r() * 10 | 0; tangent(tan, [.3, .9, .2], t.d); set3(sea, 0, 0, 0); for (let k = 0; k < 16; k++) { spin(e, tan, t.d, k * PI / 8); const f = [e[0], e[1], e[2]]; for (let j = 0; j < 3; j++) e[j] = t.d[j] + e[j] * .05; if (heightAt(norm(e, e)) < 0) madd(sea, sea, f, 1); } if (len(sea) < .1) copy(sea, tan);
    for (let k = 0; k < 90 && t.n < want && H.n < H.max; k++) {
      const a = k * 2.39996 + r() * .5, w = 3.1 * Math.sqrt(k + .3) / RADIUS; spin(e, tan, t.d, a); const d = norm([0, 0, 0], [0, 1, 2].map(j => t.d[j] + e[j] * w)), h = heightAt(d); climateAt(d, c); if (h < 1.7 || h > 16 || c[4] < .955 || nearHouse(d, h, 3.1)) continue;
      const face = tangent([0, 0, 0], [sea[0], sea[1], sea[2]], d); spin(face, face, d, Math.round(r() * 1.4 - .7) * PI / 2 + r.range(-.25, .25)); const s = r.range(4.1, 6.2), roof = r.pick(roofs), p = [0, 0, 0]; scale(p, d, RADIUS + h - .1); putThing(H, H.n++, p, s, face, d, 0, roof[0], roof[1], roof[2], r()); TOWN.at.push([d[0] * RADIUS, d[1] * RADIUS, d[2] * RADIUS, s * .55]); t.n++;
    }
  }
  sendHerd(H); const L = TOWN.light; if (L) { TOWN.tower.n = 1; const p = scale([0, 0, 0], L.d, RADIUS + L.h - .5); putThing(TOWN.tower, 0, p, L.s, tangent([0, 0, 0], [0, 1, .1], L.d), L.d, 0, .5, .1, .1, .5); sendHerd(TOWN.tower); L.p = scale([0, 0, 0], L.d, RADIUS + L.h - .5 + L.s * .87); L.a = tangent([0, 0, 0], [0, 1, .1], L.d); } else TOWN.tower.n = 0;
  TOWN.list.forEach((t, i) => TOWN.uni.set([...t.d, t.h], i * 4));
  /* light on the ground, splatted once */
  const n = 128, px = new Uint8Array(n * n * 4), d = [0, 0, 0]; gl.activeTexture(gl.TEXTURE31); gl.bindTexture(gl.TEXTURE_CUBE_MAP, MAPS.glow);
  for (let f = 0; f < 6; f++) { px.fill(0); const Fc = FACES[f]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = (x + .5) / n * 2 - 1, v = (y + .5) / n * 2 - 1; for (let j = 0; j < 3; j++) d[j] = Fc[0][j] + Fc[1][j] * s + Fc[2][j] * v; norm(d, d); let g = 0; for (const t of TOWN.list) { if (dot(d, t.d) < .9965) continue; for (const p of TOWN.at) { const X = d[0] * RADIUS - p[0], Y = d[1] * RADIUS - p[1], Z = d[2] * RADIUS - p[2]; g += Math.exp(-(X * X + Y * Y + Z * Z) / 70); } } px[(y * n + x) * 4] = Math.min(255, g * 120); } gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, 0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); }
}
SOLIDS.push(() => {
  if (!TOWN.houses || !TOWN.houses.n) return; gl.disable(gl.CULL_FACE); use('house'); drawHerd(TOWN.houses); drawHerd(TOWN.tower);
  if (TOWN.list.length) { const P = use('lantern'), n = 26 * TOWN.list.length; gl.uniform4fv(P.u.uTown, TOWN.uni); gl.uniform2f(P.u.uMany, TOWN.list.length, 0); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, n); STATS.calls++; STATS.tris += n * 10; } gl.enable(gl.CULL_FACE);
});
SHADOWS.push(m => { if (!TOWN.houses || !TOWN.houses.n) return; const P = use('houseDepth'); gl.uniformMatrix4fv(P.u.uTo, false, m); drawHerd(TOWN.houses); drawHerd(TOWN.tower); });
const aim = [0, 0, 0];
GLASS.push(t => {
  const L = TOWN.light; if (!L || !TOWN.tower.n) return; const night = sstep(.05, -.08, dot(L.d, SKY.sun)); if (night < .02) return; const P = use('beam'); spin(aim, L.a, L.d, t * .55);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.uniform4f(P.u.uLamp, L.p[0], L.p[1], L.p[2], night * F.uMisc[0]); gl.uniform3f(P.u.uAim, aim[0], aim[1], aim[2]); gl.bindVertexArray(emptyVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 2); STATS.calls++; gl.depthMask(true); gl.disable(gl.BLEND);
});
