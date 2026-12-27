/* =====================================================================
   11. Forests. Where a tree grows comes from the climate the GPU worked out.
   A crown is a cloud of leaf cards that always face the eye but are lit as
   one round thing; far away the same tree is drawn with fewer, larger cards.
   ===================================================================== */
const TREE = { n: 0, data: null, cells: [], lod: [[42, 1], [17, 1.42], [7, 2.05]] };
/* leaves, painted once: red = broad leaves, green = needles, blue = a palm frond, alpha = light and shade between them */
function paintLeaves() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(77), out = new Uint8Array(n * n * 4);
  const layer = (paint, ch) => { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, n, n); paint(); const d = g.getImageData(0, 0, n, n).data; for (let i = 0; i < n * n; i++) { out[i * 4 + ch] = d[i * 4]; if (d[i * 4] > 90 && !ch) out[i * 4 + 3] = d[i * 4 + 1]; } };
  const leaf = (x, y, a, l, w, v) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(255,${v},${v})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w, l, 0); g.quadraticCurveTo(0, w, -l, 0); g.fill(); g.restore(); };
  layer(() => { for (let i = 0; i < 230; i++) { const a = r() * TAU, q = Math.pow(r(), .62) * 100, v = 90 + i / 230 * 150 + r() * 16 | 0; leaf(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, a + r.range(-.9, .9), r.range(9, 17), r.range(9, 15), Math.min(v, 255)); } }, 0);
  layer(() => { for (let i = 0; i < 300; i++) { const a = r() * TAU, q = Math.pow(r(), .6) * 84; leaf(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, a + r.range(-.35, .35), r.range(20, 36), 5, 200); } }, 1);
  layer(() => { for (let i = 0; i < 34; i++) for (const s of [-1, 1]) { const x = i / 34 * 250; leaf(x + 14, 128 + s * 36 * Math.sqrt(1 - Math.pow(i / 34, 3)), s * 1.0, 46 * Math.sqrt(1 - Math.pow(i / 36, 3)), 8, 220); } g.fillStyle = '#fff'; g.fillRect(0, 124, 250, 8); }, 2);
  TREE.leaf = tex2D(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.CLAMP_TO_EDGE, out, 7); mips(gl.TEXTURE_2D, TREE.leaf);
}
/* kinds: 0 broad, 1 blossom, 2 pine, 3 palm, 4 poplar, 5 bare */
const TREES = `
in vec4 aPos, aI0, aI1; uniform vec4 uWho;  // aPos: corner, card (or ring), trunk or leaf. aI0: foot and height. aI1: kind, turn, shade, lean
uniform mat4 uTo;
vec3 crownAt(float k, float seed, float kind, out vec3 n, out float size) {
  vec3 h = h3(uint(k * 7.) + 3u, uint(seed * 997.)); float z = 1. - 2. * fract(k * .618034 + seed), a = k * 2.39996 + seed * 40., q = sqrt(max(0., 1. - z * z)), rad = mix(.68, 1., h.x); vec3 v = vec3(cos(a) * q, z, sin(a) * q); n = v; size = .235;
  if (kind < .5) { float j = mod(k, 4.), b = j * 1.7 + seed * 50.; vec3 m = j < .5 ? vec3(0., .80, 0.) : vec3(cos(b) * .20, .55 + .07 * j * fract(seed * 7.), sin(b) * .20); v = v * vec3(.25, .20, .25) * rad + m; n = normalize(v - vec3(0., .48, 0.)); size = .205; }
  else if (kind < 1.5) { float j = mod(k, 5.), b = j * 1.2566 + seed * 50.; vec3 m = vec3(cos(b) * .30, .66 + .05 * sin(j * 2. + seed * 9.), sin(b) * .30); v = v * vec3(.27, .15, .27) * rad + m; n = normalize(v - vec3(0., .42, 0.)); size = .21; }
  else if (kind < 2.5) { float u = fract(k * .618034 + seed), w = (1. - u) * .3 + .03; v = vec3(cos(a) * w, .16 + u * .8 - w * .3, sin(a) * w) * vec3(mix(.75, 1., h.x), 1., mix(.75, 1., h.x)); n = normalize(vec3(v.x, .16, v.z) + 1e-4); size = mix(.2, .1, u); }
  else { v *= vec3(.12, .42, .12) * rad; v.y += .56; size = .15; }
  return v;
}
/* a point of the tree standing at the origin, one unit tall; k is its size again */
vec3 treeAt(vec3 eyeR, vec3 eyeU, mat3 B, out vec3 n, out vec2 uv, out float leaf, out float deep) {
  float kind = aI1.x, seed = aI1.z, card = aPos.z, sway = sin(uTime.x * 1.3 + seed * 40.) * .012 * uWind.w; vec2 c = aPos.xy; vec3 p; uv = c * .5 + .5; leaf = aPos.w; deep = 1.;
  if (leaf < .5) {                         // trunk: a tapering tube, five sides, three rings
    float y = card, r = mix(.03, .012, y) * (kind > 2.5 && kind < 3.5 ? .62 : kind > 3.5 ? .7 : 1.) * (1. + .8 * exp(-y * 14.)), top = kind < .5 ? .62 : kind < 1.5 ? .64 : kind < 2.5 ? .9 : kind < 3.5 ? .9 : .5; n = vec3(c.x, 0., c.y); p = vec3(c.x * r, y * top, c.y * r); if (kind < 1.5 && kind > .5) p.x += sin(y * 3.1 + seed * 9.) * .045 * y;
  } else if (kind > 2.5 && kind < 3.5) {   // palm: fronds of three pieces that arch and hang
    float fr = floor(card / 3.), s = mod(card, 3.) + c.x * .5 + .5, u = s / 3., a = fr * 2.39996 + seed * 9.; vec3 o = vec3(cos(a), 0., sin(a)), sd = vec3(-o.z, 0., o.x); float up = .55 - fract(fr * .37) * .75;
    p = vec3(0., .9, 0.) + (o * u + vec3(0., up * u - u * u * .85, 0.)) * .42 + sd * c.y * .085; n = normalize(vec3(0., 1., 0.) + o * .3 + sd * c.y * .5); uv = vec2(u, uv.y); p.y += sway * u * 2.; deep = .8;
  } else {
    float size; vec3 q = crownAt(card, seed, kind, n, size); float a = card * 1.7 + seed * 20.; vec2 k = mat2(cos(a), sin(a), -sin(a), cos(a)) * c * size * uWho.y; deep = mix(.62, 1.06, sat((q.y - .42) * 1.7 + .2)) * mix(.8, 1.05, sat(length(q.xz) * 3.2));
    p = q + (eyeR * k.x + eyeU * k.y); p.x += sway * (1. + 4. * q.y) + sin(uTime.x * 3.1 + card) * .003; n = normalize(n * vec3(1., .8, 1.) + vec3(0., .25, 0.));
  }
  p.xz += p.y * p.y * aI1.w * vec2(.10, .06) * (kind > 2.5 && kind < 3.5 ? 2.2 : 1.); return p;
}
mat3 stand(vec3 d, float a) { mat3 b = basis(d); float c = cos(a), s = sin(a); return mat3(b[0] * c + b[2] * s, d, b[2] * c - b[0] * s); }
`;
const LEAF = `
uniform sampler2D uLeafT;
float leafAlpha(vec2 uv, float kind, float leaf, out float tone) { vec4 t = texture(uLeafT, uv); tone = t.a; return leaf < .5 ? 1. : kind > 2.5 && kind < 3.5 ? t.b : kind > 1.5 && kind < 2.5 ? t.g : t.r; }
`;
program('tree', HEAD + AIR + CLOUD + SHADOW + TREES + `
out vec3 vC, vThru; out vec4 vU; out vec3 vK;  // colour, light through leaves, (uv, kind, leaf), (tone, card shade, sun)
void main() {
  vec3 d = normalize(aI0.xyz); mat3 B = stand(d, aI1.y); vec3 n; vec2 uv; float leaf, deep; float H = aI0.w * uMisc.x; vec3 V = normalize(uCam.xyz - aI0.xyz - d * H * .6);
  vec3 er = normalize(cross(d, V)), eu = cross(V, er), p = treeAt(er * B, eu * B, B, n, uv, leaf, deep), P = aI0.xyz + B * p * H, N = normalize(B * n); gl_Position = uTo * vec4(P, 1.);
  float kind = aI1.x, seed = aI1.z, sh = shadowAt(aI0.xyz + d * H * (.25 + p.y * .8) + uLgt.xyz * H * .3, d) * cloudShade(P); vec3 key = keyLight(P) * sh; int k = int(kind + .5);
  vec3 a = uLeaf[k].rgb, b = k == 0 ? (fract(seed * 7.3) < .12 ? uLeaf[5].rgb : uLeaf[6].rgb) : k == 1 ? mix(a, vec3(1.), .45) : k == 4 ? uLeaf[7].rgb : a * vec3(1.25, 1.15, .8);
  vec3 c = leaf < .5 ? mix(vec3(.085, .06, .045), vec3(.30, .26, .22), kind > 2.5 ? .55 : .15) : mix(a, b, fract(seed * 13.7) * .8) * mix(.78, 1.22, fract(seed * 5.1));
  float nl = dot(N, uLgt.xyz); vC = c * (key * (sat(nl * .75 + .25)) * deep + skyLight(d, N) * mix(.55, 1.05, deep)); vThru = leaf < .5 ? vec3(0.) : c * vec3(1.15, 1.1, .5) * key * pow(sat(dot(-V, uLgt.xyz)), 3.) * .9; vU = vec4(uv, kind, leaf); vK = vec3(deep, seed, 0.);
}`, HEAD + LEAF + `in vec3 vC, vThru; in vec4 vU; in vec3 vK; uniform float uMs; layout(location = 0) out vec4 o;
void main() {
  float tone, a = leafAlpha(vU.xy, vU.z, vU.w, tone); vec2 q = vU.xy * 256.; float mip = max(0., .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); a *= 1. + mip * .3;
  if (vU.w > .5) { a = (a - .42) / max(fwidth(a), .02) + .5; if (uMs < .5 ? a < .5 : a < .02) discard; } else a = 1.;
  float t = vU.w < .5 ? 1. : mix(.74, 1.2, tone); o = vec4(vC * t + vThru * tone, sat(a));
}`);
program('treeDepth', HEAD + TREES + `out vec4 vU; void main() { vec3 d = normalize(aI0.xyz); mat3 B = stand(d, aI1.y); vec3 n; vec2 uv; float leaf, deep; vec3 V = uLgt.xyz, er = normalize(cross(d, V) + 1e-4), eu = cross(V, er), p = treeAt(er * B, eu * B, B, n, uv, leaf, deep); vU = vec4(uv, aI1.x, leaf); gl_Position = uTo * vec4(aI0.xyz + B * p * aI0.w * uMisc.x, 1.); }`,
  HEAD + LEAF + `in vec4 vU; void main() { float t; if (leafAlpha(vU.xy, vU.z, vU.w, t) < .4) discard; }`);

function buildTrees() {
  paintLeaves(); const v = [], idx = [], K = TREE.lod[0][0];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; v.push(Math.cos(a), Math.sin(a), r / 2, 0); }
  const trunk = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) { const a = r * 5 + i, b = r * 5 + (i + 1) % 5; trunk.push(a, a + 5, b, b, a + 5, b + 5); }
  for (let k = 0; k < K; k++) { const b = v.length / 4; v.push(-1, -1, k, 1, 1, -1, k, 1, 1, 1, k, 1, -1, 1, k, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const all = trunk.concat(idx); TREE.counts = TREE.lod.map((l, i) => (i < 2 ? trunk.length : 0) + l[0] * 6); TREE.skip = [0, 0, trunk.length * 2]; TREE.max = 9000; TREE.out = new Float32Array(TREE.max * 8 * 3); TREE.live = [0, 0, 0];
  TREE.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, TREE.buf); gl.bufferData(gl.ARRAY_BUFFER, TREE.out.byteLength, gl.DYNAMIC_DRAW);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); const ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(all), gl.STATIC_DRAW);
  TREE.vao = [0, 1, 2].map(k => {
    const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, TREE.buf);
    for (let j = 0; j < 2; j++) { gl.enableVertexAttribArray(4 + j); gl.vertexAttribPointer(4 + j, 4, gl.FLOAT, false, 32, k * TREE.max * 32 + j * 16); gl.vertexAttribDivisor(4 + j, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); return a;
  }); gl.bindVertexArray(null);
}
/* Plant the world: a jittered grid on each face, thinned by how wooded, wet, warm and steep the ground is. */
function plantTrees(D, r) {
  const G = 20, side = Math.round(150 * Math.sqrt(Q.trees)), d = [0, 0, 0], c = [0, 0, 0, 0, 0], T = D.trees, rows = []; TREE.cells.length = 0;
  for (let f = 0; f < 6; f++) for (let cy = 0; cy < G; cy++) for (let cx = 0; cx < G; cx++) {
    const from = rows.length; let hi = 0; const y0 = Math.ceil(cy * side / G), y1 = Math.ceil((cy + 1) * side / G), x0 = Math.ceil(cx * side / G), x1 = Math.ceil((cx + 1) * side / G);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const kindRoll = r(), keep = r(), size = r(), turn = r() * TAU, shade = r(), lean = r() * 2 - 1; faceDir(d, f, (x + r()) / side * 2 - 1, (y + r()) / side * 2 - 1);
      const h = heightAt(d); if (h < 1.1) continue; climateAt(d, c); const wet = c[0], warm = c[1], wood = c[3], level = c[4]; if (level < .84) continue; const snow = warm < D.cold + .03;
      const beach = h < 2.7; let p = beach ? .34 * T.palm * sstep(.55, .75, warm) : .05 + wood * .95; if (wet < D.dry) p *= .12; if (snow) p *= .45; if (keep > p * D.canopy) continue;
      const grove = Math.sin(d[0] * 23 + d[1] * 31) + Math.sin(d[2] * 27 - d[1] * 19 + 2);                   // kinds keep company
      const w = [T.broad * 1, T.blossom * (grove > .75 ? 2.4 : .05), T.pine * (warm < .5 ? 2.2 : warm < .66 ? .5 : .04), T.palm * (warm > .72 && h < 9 ? .8 : 0), T.poplar * (grove < -.9 ? 1.7 : .06), T.dead * (wet < D.dry + .05 ? 2 : .1)]; if (beach) { w.fill(0); w[3] = 1; } if (snow) { w.fill(0); w[2] = 1; w[5] = T.dead; }
      let s = 0; for (const q of w) s += q; if (s <= 0) continue; let k = 0, q = kindRoll * s; while (k < 5 && (q -= w[k]) > 0) k++;
      const tall = [6.4, 5.6, 8.4, 7.4, 9.2, 5][k] * (.62 + .72 * size) * D.tall; if (nearHouse(d, h, tall * .32)) continue; rows.push(d[0] * (RADIUS + h - .12), d[1] * (RADIUS + h - .12), d[2] * (RADIUS + h - .12), tall, k, turn, shade, lean); hi = Math.max(hi, h + tall);
    }
    if (rows.length > from) { faceDir(d, f, (cx + .5) / G * 2 - 1, (cy + .5) / G * 2 - 1); TREE.cells.push([d[0], d[1], d[2], hi, from, rows.length]); }
  }
  TREE.data = new Float32Array(rows); TREE.n = rows.length / 8;
}
/* choose this frame's trees: cells over the horizon or behind the eye cost one test each */
const TREE_R = RADIUS * .062;
function pickTrees() {
  const O = TREE.out, D = TREE.data, M = TREE.max, live = TREE.live, far = CAM.alt > 420; live[0] = live[1] = live[2] = 0; if (!D) return;
  for (let i = 0; i < TREE.cells.length; i++) {
    const c = TREE.cells[i], m = RADIUS + c[3] * .5, x = c[0] * m, y = c[1] * m, z = c[2] * m, dx = x - CAM.p[0], dy = y - CAM.p[1], dz = z - CAM.p[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (Math.acos(clamp((c[0] * CAM.p[0] + c[1] * CAM.p[1] + c[2] * CAM.p[2]) / eyeR, -1, 1)) > eyeRim + Math.acos(clamp(RADIUS / (RADIUS + c[3]), -1, 1)) + .07) continue;
    if (!inView(x, y, z, TREE_R + c[3] * .5) && d > 70) continue; const l = far ? 2 : d < 85 * Q.treeNear ? 0 : d < 230 * Q.treeNear ? 1 : 2; let o = (l * M + live[l]) * 8;
    for (let j = c[4]; j < c[5] && live[l] < M; j++) { O[o++] = D[j]; if ((j & 7) === 7) live[l]++; }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, TREE.buf); for (let l = 0; l < 3; l++) if (live[l]) gl.bufferSubData(gl.ARRAY_BUFFER, l * M * 32, O, l * M * 8, live[l] * 8);
}
function drawTrees(P, to, from, ends) {
  gl.uniformMatrix4fv(P.u.uTo, false, to); bind('uLeafT', gl.TEXTURE_2D, TREE.leaf);
  for (let l = from; l < ends; l++) { const n = TREE.live[l]; if (!n) continue; gl.uniform4f(P.u.uWho, TREE.lod[l][0], TREE.lod[l][1], 0, 0); gl.bindVertexArray(TREE.vao[l]); gl.drawElementsInstanced(gl.TRIANGLES, TREE.counts[l], gl.UNSIGNED_SHORT, TREE.skip[l], n); STATS.calls++; STATS.tris += n * TREE.counts[l] / 3; }
}
EARLY.push(pickTrees);
SOLIDS.push(() => { if (!TREE.n) return; const P = use('tree'); gl.uniform1f(P.u.uMs, Q.samples ? 1 : 0); gl.disable(gl.CULL_FACE); if (Q.samples) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); drawTrees(P, F.uVP, 0, 3); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.CULL_FACE); });
SHADOWS.push((m, i) => { if (TREE.n) drawTrees(use('treeDepth'), m, 0, i ? 2 : 1); });
