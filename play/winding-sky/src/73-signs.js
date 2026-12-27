/* =====================================================================
   14. Twelve gates, one for each sign of the zodiac, standing on the river
   under the part of the sky they are named after. Flying through one draws
   its real figure among the real stars.
   ===================================================================== */
const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const FIGURE_OF = ['Ari', 'Tau', 'Gem', 'Cnc', 'Leo', 'Vir', 'Lib', 'Sco', 'Sgr', 'Cap', 'Aqr', 'Psc'];
const GATE = { lit: new Float32Array(12), flash: new Float32Array(12), count: 0, figures: [], fig: new Float32Array(88) };
program('ring', HEAD + PLACE + `out vec3 vP, vN; out vec4 vI, vU; void main() { vec3 p = aPos.xyz * mix(.001, 1., uMisc.x); vP = place(p); vN = turn(aNor.xyz); vI = aI2; vU = aUv; gl_Position = uVP * vec4(vP, 1.); }`,
  HEAD + AIR + CLOUD + SHADOW + LIT + `in vec3 vP, vN; in vec4 vI, vU; layout(location = 0) out vec4 o;
void main() { vec3 N = normalize(vN), V = normalize(uCam.xyz - vP), d = normalize(vP); float band = smoothstep(.42, .5, abs(fract(vU.x * 48.) - .5)), inner = smoothstep(.2, .9, -vU.z); vec3 c = mix(vec3(.80, .78, .73), vec3(.55, .50, .42), band * .7) * (.85 + .3 * texture(uN3, vP * .35).a);
  float day = smoothstep(-.1, .3, dot(d, uSun.xyz)); vec3 g = mix(uRivG.rgb, vec3(1., .72, .32), .75); o = vec4(lit(vP, N, c, vec3(0)) + g * (vI.y * (.35 + inner) + vI.z * 1.5) * mix(.10, 1.5, day), 1.); }`);
program('sigil', HEAD + PLACE + `out vec2 vUv; out vec4 vI; out vec3 vP; void main() { vUv = aUv.xy; vI = aI2; vP = place(aPos.xyz); gl_Position = uVP * vec4(vP, 1.); }`,
  HEAD + `in vec2 vUv; in vec4 vI; in vec3 vP; uniform sampler2D uGlyph; out vec4 o;
void main() { float i = floor(vI.x + .5), near = distance(vP, uCam.xyz); vec2 u = vec2((mod(i, 4.) + vUv.x) / 4., (floor(i / 4.) + vUv.y) / 3.); float sd = (texture(uGlyph, u).r - .5) * 2. * .2, w = max(fwidth(sd), .002), ink = smoothstep(-w, w, sd), halo = exp(min(sd, 0.) * 26.) * smoothstep(-.19, -.10, sd); float r = length(vUv - .5) * 2., day = smoothstep(-.1, .3, dot(normalize(vP), uSun.xyz)), ring = smoothstep(.10, .0, abs(r - (1. - vI.z) * 1.1)) * vI.z;
  float a = (1. - ink) * halo * mix(.22, .6, vI.y) + ring * 1.2 + smoothstep(1., .2, r) * .05; a *= smoothstep(5., 24., near) * smoothstep(600., 260., near); o = vec4(mix(vec3(.85, 1., 1.), vec3(1., .80, .42), vI.y) * a * mix(.05, 1.25, day) * uMisc.x, 1.); }`);
program('sign', PROGS_SRC.sigilV, HEAD + AIR + `in vec2 vUv; in vec4 vI; in vec3 vP; uniform sampler2D uGlyph; uniform float uMs; out vec4 o;
void main() { float i = floor(vI.x + .5), near = distance(vP, uCam.xyz); vec2 u = vec2((mod(i, 4.) + vUv.x) / 4., (floor(i / 4.) + vUv.y) / 3.); float sd = (texture(uGlyph, u).r - .5) * .4, a = sat(sd / max(fwidth(sd), .0015) + .5) * smoothstep(6., 20., near);
  if (uMs > .5 ? a < .02 : a < .35 + .5 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; vec3 d = normalize(vP); float day = smoothstep(-.1, .3, dot(d, uSun.xyz)); vec3 c = mix(vec3(.62, .86, .92), vec3(1., .66, .20), vI.y); o = vec4(c * (keyLight(vP) * .16 + skyLight(d, d) * .55 + mix(.05, 1.1, day) * vI.y * .9 + .012), a); }`);
/* every line of every figure is an instance; the block of numbers says which figures are drawn */
program('figure', HEAD + `in vec4 aI0, aI1; uniform vec4 uOn[22]; out vec2 vUv; out float vA;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); int k = int(aI1.w); float on = uOn[k / 4][k % 4]; vec3 a = mat3(uSkyM) * aI0.xyz, b = mat3(uSkyM) * aI1.xyz; float grow = sat(on * 1.6 - aI0.w * .6); b = normalize(mix(a, b, .06 + .88 * grow)); a = normalize(mix(a, b, .06));
  vec4 A = uVP * vec4(uCam.xyz + a * 3000., 1.), B = uVP * vec4(uCam.xyz + b * 3000., 1.); if (on < .004 || A.w <= 0. || B.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); vUv = vec2(0.); vA = 0.; return; }
  vec2 s = normalize((B.xy / B.w - A.xy / A.w) * uRes.xy), n = vec2(-s.y, s.x) * uRes.zw * max(3., uRes.y / 260.); vec4 P = mix(A, B, c.y); P.xy += n * (c.x * 2. - 1.) * P.w; P.z = P.w * .999998; gl_Position = P; vUv = vec2(c.x * 2. - 1., c.y); vA = sat(on * 1.4);
}`, HEAD + `in vec2 vUv; in float vA; out vec4 o; void main() { float d = abs(vUv.x), a = smoothstep(.45, .12, d) + .22 * (1. - d); o = vec4(vec3(.72, .88, 1.) * a * vA * mix(.55, .055, sat(uTime.w)), 1.); }`);
/* The signs as distance fields, worked out from their outlines: sharp at any size, and no canvas to read back
   (some browsers blur or scramble what they hand back, to stop pages telling visitors apart). */
const SIGN = { cell: 48, reach: .2 };
function flatten(d) {                      // "M x y L ... Q ... Z" -> a flat list of line segments
  const out = [], T = d.match(/[MLHVQZ]|-?[\d.]+/g); let i = 0, c = 'M', x = 0, y = 0, sx = 0, sy = 0; const num = () => +T[i++], to = (a, b) => { if (a !== x || b !== y) out.push(x, y, a, b); x = a; y = b; };
  while (i < T.length) {
    if (/[A-Z]/.test(T[i])) c = T[i++];
    if (c === 'M') { x = sx = num(); y = sy = num(); c = 'L'; } else if (c === 'L') to(num(), num()); else if (c === 'H') to(num(), y); else if (c === 'V') to(x, num()); else if (c === 'Z') to(sx, sy);
    else { const x0 = x, y0 = y, a = num(), b = num(), p = num(), q = num(); for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; to(u * u * x0 + 2 * u * t * a + t * t * p, u * u * y0 + 2 * u * t * b + t * t * q); } }
  } return out;
}
function paintSigns() {
  const s = SIGN.cell, w = s * 4, o = new Uint8Array(w * s * 3);
  GLYPHS.forEach((g, k) => {
    const L = flatten(g.d), [x0, y0, x1, y1] = g.b, unit = Math.max(x1 - x0, y1 - y0) / .6, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const px = mx + ((i + .5) / s - .5) * unit, py = my - ((j + .5) / s - .5) * unit; let best = 1e18, wind = 0;
      for (let q = 0; q < L.length; q += 4) {
        const ax = L[q], ay = L[q + 1], dx = L[q + 2] - ax, dy = L[q + 3] - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1), ex = ax + dx * t - px, ey = ay + dy * t - py; best = Math.min(best, ex * ex + ey * ey);
        if ((ay <= py) !== (ay + dy <= py) && (px - ax) * dy < (py - ay) * dx === dy > 0) wind += dy > 0 ? 1 : -1;
      }
      o[((k >> 2) * s + j) * w + (k & 3) * s + i] = clamp(Math.round(127.5 + (wind ? 1 : -1) * Math.sqrt(best) / unit / SIGN.reach * 127.5), 0, 255);
    }
  });
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); GATE.tex = tex2D(w, s * 3, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR, gl.CLAMP_TO_EDGE, o);
}
function buildSigns() {
  paintSigns(); const v = [], idx = [], A = 96, B = 10; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = i / A * TAU, b = j / B * TAU, c = Math.cos(a), s = Math.sin(a), e = Math.cos(b), z = Math.sin(b), r = 1 + e * .052; v.push(c * r, s * r, z * .075, 0, c * e, s * e, z, 0, i / A, j / B, e, 0); } for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = i * (B + 1) + j, b = a + B + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  GATE.rings = herd(v, idx, 12); const q = .7; GATE.sheets = herd([-q, -q, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, q, -q, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, q, q, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, -q, q, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], [0, 1, 2, 0, 2, 3], 12);
  /* figures: "Id:Name:hh,hh,hh;hh,hh|..." chains of star numbers in hexadecimal */
  const seg = []; FIGURES.trim().split('|').filter(Boolean).forEach((f, k) => { const [id, name, lines] = f.split(':'); GATE.figures.push({ id, name }); const L = []; lines.split(';').filter(Boolean).forEach(l => l.split(',').map(x => parseInt(x, 16) * 3).forEach((b, i, all) => { if (i) L.push([all[i - 1], b]); })); L.forEach(([a, b], j) => seg.push(STAR.dir[a], STAR.dir[a + 1], STAR.dir[a + 2], j / L.length, STAR.dir[b], STAR.dir[b + 1], STAR.dir[b + 2], k)); });
  GATE.segs = seg.length / 8; GATE.of = FIGURE_OF.map(id => GATE.figures.findIndex(f => f.id === id)); GATE.vao = gl.createVertexArray(); gl.bindVertexArray(GATE.vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(seg), gl.STATIC_DRAW); for (let j = 0; j < 2; j++) { gl.enableVertexAttribArray(4 + j); gl.vertexAttribPointer(4 + j, 4, gl.FLOAT, false, 32, j * 16); gl.vertexAttribDivisor(4 + j, 1); } gl.bindVertexArray(null);
}
const gP = [0, 0, 0], gT = [0, 0, 0], gU = [0, 0, 0];
function placeGates(dt) {
  for (let k = 0; k < 12; k++) { const r = riverAt(gP, gT, RIV.gate[k]); norm(gU, gP); GATE.flash[k] = Math.max(0, GATE.flash[k] - dt * .7); const lit = GATE.lit[k] > 0 ? 1 : 0; GATE.lit[k] = lit; madd(gP, gP, gU, r * .5); putThing(GATE.rings, k, gP, r * 1.95, gT, gU, 0, k, lit, GATE.flash[k], 0); madd(gP, gP, gU, r * .96); putThing(GATE.sheets, k, gP, r * 1.95, gT, gU, 0, k, lit, GATE.flash[k], 0); }
  GATE.rings.n = GATE.sheets.n = 12; sendHerd(GATE.rings); sendHerd(GATE.sheets);
  const all = GATE.count >= 12; for (let i = 0; i < 88; i++) { let want = all ? 1 : 0; for (let k = 0; k < 12; k++) if (GATE.of[k] === i && GATE.lit[k]) want = 1; GATE.fig[i] += clamp(want - GATE.fig[i], -dt * 2, dt * (all && !GATE.of.includes(i) ? .12 + (i % 7) * .03 : .55)); }
}
function lightGate(k) { if (GATE.lit[k]) return false; GATE.lit[k] = 1; GATE.flash[k] = 1; GATE.count++; return true; }
function darkenGates() { GATE.lit.fill(0); GATE.flash.fill(0); GATE.count = 0; }
SOLIDS.push(() => { if (!GATE.rings || !RIV.tex) return; placeGates(F.uTime[1]); gl.disable(gl.CULL_FACE); use('ring'); drawHerd(GATE.rings); if (CAM.alt < 500) { const P = use('sign'); bind('uGlyph', gl.TEXTURE_2D, GATE.tex); gl.uniform1f(P.u.uMs, Q.samples ? 1 : 0); if (Q.samples) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); drawHerd(GATE.sheets); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); } gl.enable(gl.CULL_FACE); });
GLASS.push(() => { if (!GATE.sheets || !GATE.sheets.n || CAM.alt > 500) return; use('sigil'); bind('uGlyph', gl.TEXTURE_2D, GATE.tex); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); drawHerd(GATE.sheets); gl.depthMask(true); gl.disable(gl.BLEND); });
function drawFigures() { if (!GATE.segs) return; let any = 0; for (let i = 0; i < 88; i++) any += GATE.fig[i]; if (any < .01) return; const P = use('figure'); gl.uniform4fv(P.u.uOn, GATE.fig); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(GATE.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, GATE.segs); STATS.calls++; STATS.tris += GATE.segs * 2; gl.disable(gl.BLEND); }
