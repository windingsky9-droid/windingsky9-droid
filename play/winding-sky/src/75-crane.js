/* =====================================================================
   15. Paper. A crane folded from one sheet, the smaller cranes that join it
   at every gate, and paper boats on the sea. Facets are flat, creases show,
   and the sun shines through the wings.
   ===================================================================== */
const PAPER = {};
program('paper', HEAD + PLACE + `out vec3 vP, vB; out vec4 vU, vI; uniform mat4 uTo;
vec3 fold(vec3 p) {                        // wings bend at the shoulder and again half way out
  float s = sign(p.x), j = aPos.w; if (j < .5) return p; float ph = aI2.x, amp = aI2.y, a = .20 + sin(ph) * .52 * amp, b = a - .12 + sin(ph - 1.05) * .62 * amp; vec2 k = vec2(.1, .2) + vec2(cos(a), sin(a)) * .85; if (j > 1.5) k += vec2(cos(b), sin(b)) * 1.05; return vec3(k.x * s, k.y, p.z);
}
void main() { vec3 p = fold(aPos.xyz); if (aNor.w > .5) p.x += sin(aI2.x * .5) * .05 * abs(p.z) + aI2.z * p.z * p.z * .12; vP = place(p); vB = aNor.xyz; vU = vec4(aUv.xyz, 0.); vI = aI2; gl_Position = uTo * vec4(vP, 1.); }`,
  HEAD + AIR + CLOUD + SHADOW + LIT + `in vec3 vP, vB; in vec4 vU, vI; layout(location = 0) out vec4 o;
void main() {
  vec3 N = normalize(cross(dFdx(vP), dFdy(vP))), V = normalize(uCam.xyz - vP); if (dot(N, V) < 0.) N = -N; float side = (gl_FrontFacing ? 1. : 0.), fine = smoothstep(60., 14., distance(vP, uCam.xyz));
  /* washi: rows of waves printed on one side, plain vermilion on the other */
  vec2 u = vU.xy * vec2(5.2, 5.2); float row = floor(u.y * 2.); vec2 q = vec2(fract(u.x + .5 * mod(row, 2.)) - .5, fract(u.y * 2.) * .5); float r = length(q) * 2., w = smoothstep(.10, .02, abs(fract(r * 2.5) - .5) - .16) * step(r, 1.);
  vec3 ink = vI.w < .5 ? vec3(.055, .17, .33) : vI.w < 1.5 ? vec3(.70, .22, .16) : vec3(.10, .36, .33), front = mix(vec3(.90, .89, .85), ink, w * .62 * fine + .10), back = vI.w < .5 ? vec3(.76, .085, .045) : vI.w < 1.5 ? vec3(.86, .82, .74) : vec3(.88, .60, .16), c = mix(back, front, abs(side - vU.z));
  c *= .95 + .1 * texture(uN3, vP * 1.7).a; float e = min(vB.x, min(vB.y, vB.z)); c *= mix(.80, 1., smoothstep(0., .035, e)); o = vec4(lit(vP, N, c, c * vec3(.75, .62, .45) * .55), 1.);
}`);
function triangles(list) { const v = [], idx = []; for (const [a, b, c, flip = 0] of list) { const k = v.length / 12; [a, b, c].forEach((p, i) => v.push(p[0], p[1], p[2], p[3] || 0, i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0, p[4] || 0, p[0] * .5 + p[2] * .13, p[2] * .5 + p[1] * .33, flip, 0)); idx.push(k, k + 1, k + 2); } return [v, idx]; }
function buildPaper() {
  const K = [0, -.5, 0], fl = [-.1, .2, -.46], fr = [.1, .2, -.46], rl = [-.1, .2, .46], rr = [.1, .2, .46], n1 = [-.085, .1, -.4], n2 = [.085, .1, -.4], h = [0, 1.0, -1.34, 0, 1], beak = [0, .70, -1.80, 0, 1], chin = [0, .82, -1.24, 0, 1], t1 = [-.085, .1, .4], t2 = [.085, .1, .4], tail = [0, 1.12, 1.62, 0, 1], list = [];
  list.push([K, rl, fl], [K, fr, rr], [K, n1, h], [K, h, n2], [n1, n2, h], [h, chin, beak], [K, tail, t1], [K, t2, tail], [t1, tail, t2]);
  for (const s of [-1, 1]) { const a = s < 0 ? fl : fr, b = s < 0 ? rl : rr, m = [.95 * s, .2, -.44, 1], q = [.95 * s, .2, .34, 1], tip = [2 * s, .2, .16, 2]; if (s > 0) list.push([a, b, q], [a, q, m], [m, q, tip]); else list.push([a, q, b], [a, m, q], [m, tip, q]); }
  PAPER.cranes = herd(...triangles(list), 32);
  const bow = [0, .34, -1], stern = [0, .34, 1], l = [-.42, .22, 0], r = [.42, .22, 0], k0 = [0, -.12, -.42], k1 = [0, -.12, .42], mast = [0, .92, 0], s0 = [0, .1, -.5], s1 = [0, .1, .5];
  PAPER.boats = herd(...triangles([[bow, k0, l, 1], [k0, k1, l, 1], [k1, stern, l, 1], [bow, r, k0, 1], [k0, r, k1, 1], [k1, r, stern, 1], [s0, s1, mast]]), 14); PAPER.boat = [];
}
/* boats moor off the villages, wherever there is sea to float on */
function launchBoats(r) {
  PAPER.boat.length = 0; const d = [0, 0, 0], e = [0, 0, 0]; for (const t of TOWN.list) for (let i = 0, got = 0; i < 40 && got < 2 && PAPER.boat.length < 14; i++) { tangent(e, r.dir(), t.d); const w = r.range(.035, .12); for (let k = 0; k < 3; k++) d[k] = t.d[k] + e[k] * w; norm(d, d); if (heightAt(d) < -1.2) { PAPER.boat.push([d[0], d[1], d[2], r() * TAU, r()]); got++; } }
}
const bD = [0, 0, 0], bE = [0, 0, 0], bN = [0, 0, 0];
function floatBoats(t) {
  const B = PAPER.boats; B.n = PAPER.boat.length; for (let i = 0; i < B.n; i++) { const b = PAPER.boat[i]; set3(bD, b[0], b[1], b[2]); tangent(bE, NORTH, bD); spin(bE, bE, bD, b[3] + t * .02 + .25 * Math.sin(t * .3 + i)); madd(bN, bD, bE, .07 * Math.sin(t * .9 + i * 2)); norm(bN, bN); tangent(bE, bE, bN); scale(bD, bD, RADIUS + .12 + .10 * Math.sin(t * 1.1 + i)); putThing(B, i, bD, 1.9 * F.uMisc[0], bE, bN, .09 * Math.sin(t * .8 + i * 3), 0, 0, 0, i % 3); } sendHerd(B);
}
function drawPaper(m) { const P = use('paper'); gl.uniformMatrix4fv(P.u.uTo, false, m); drawHerd(PAPER.cranes); if (CAM.alt < 300) drawHerd(PAPER.boats); }
SOLIDS.push(t => { if (!PAPER.cranes || !RIV.tex) return; floatBoats(t); gl.disable(gl.CULL_FACE); drawPaper(F.uVP); gl.enable(gl.CULL_FACE); });
program('paperDepth', PROGS_SRC.paperV, HEAD + `void main() {}`);
SHADOWS.push(m => { if (!PAPER.cranes || !PAPER.cranes.n) return; const P = use('paperDepth'); gl.uniformMatrix4fv(P.u.uTo, false, m); drawHerd(PAPER.cranes); drawHerd(PAPER.boats); });
