/* Winding Sky Chess. Pieces carved in Blender by scripts/render/chessmen.py, stone and skies made in shaders,
   rules and computer player from play/war/engine.js. Everything lives in one file and works offline. */
import * as THREE from 'three';
import { OrbitControls, RoundedBoxGeometry, EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from 'addons';
import MEN from './men.json';
import GAMES from './games.json';
import PUZZLES from './puzzles.json';
import { Sky, SKIES } from './sky.js';
import { BOARDS, SETS, stone, metal } from './stone.js';

const { Chess, sqName, toUci, START } = window.WarEngine, $ = s => document.querySelector(s), PI = Math.PI;
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }, SIDE = { w: 'White', b: 'Black' };
const LEVEL = ['', 'Very easy', 'Easy', 'Medium', 'Hard', 'Expert'], CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HUE = { nebula: ['#ffe2c4', '#a07cff'], earth: ['#eaf3ff', '#4aa0ff'], galaxy: ['#ffe6bf', '#7f8cff'], zodiac: ['#ffdca0', '#5f86ff'], aurora: ['#e6fff2', '#37f0a0'], clouds: ['#ffd2a0', '#ff7a6a'], sea: ['#d8fbff', '#2fd0d0'], calm: ['#ffffff', '#8fb0ff'] };

/* ---------- what the person chose, kept in this browser ---------- */
const S = { board: 'ocean', set: 'marble', sky: 'nebula', level: 2, you: 'w', foe: 'cpu', easy: false, sound: true, voice: false, aspects: false, fly: !CALM };
const KEEP = 'wsky-chess-3d';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEEP) || '{}'); Object.assign(S, saved.S || {}) } catch { /* no storage here */ }
if (!BOARDS[S.board]) S.board = 'ocean'; if (!SETS[S.set]) S.set = 'marble'; if (!SKIES.some(s => s[0] === S.sky)) S.sky = 'nebula';
const save = () => { try { localStorage.setItem(KEEP, JSON.stringify({ S, game: ['cpu', 'two'].includes(G.mode) && G.line.length && !G.done ? { mode: G.mode, line: G.line, you: G.you } : null })) } catch { /* fine without */ } };
const look = () => S.easy ? { board: 'clear', set: 'clear', sky: 'calm' } : S;

/* ---------- the stage ---------- */
const canvas = $('#c'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: true });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 400), sky = new Sky(R, scene), ctl = new OrbitControls(cam, canvas);
Object.assign(ctl, { enablePan: false, minPolarAngle: .02, maxPolarAngle: 1.44, enableDamping: true, dampingFactor: .08, minDistance: 6, maxDistance: 60, autoRotateSpeed: .55 }); ctl.target.set(0, 0, 0);
const sun = new THREE.DirectionalLight('#fff', 2.5), rim = new THREE.DirectionalLight('#fff', .8), flash = new THREE.PointLight('#fff', 0, 9, 1.6), soften = new THREE.HemisphereLight('#fff', '#8890a8', 0);
sun.position.set(-5.5, 12, 6.5); rim.position.set(5, 5, -10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0003; sun.shadow.normalBias = .025; sun.shadow.radius = 5;
Object.assign(sun.shadow.camera, { left: -6.6, right: 6.6, top: 6.6, bottom: -6.6, near: 2, far: 28 }); scene.add(sun, rim, flash, soften);
const Q = { dpr: Math.min(window.devicePixelRatio || 1, 2), mirror: true, bloom: true }, pm = new THREE.PMREMGenerator(R);
let comp, bloom, env;
function room([key, edge]) { /* what polished things reflect: a dark studio with soft windows of light */
  const s = new THREE.Scene(), pane = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) };
  s.background = new THREE.Color('#04050b'); pane(9, 4, -6, 6.5, 6, key, 5.5); pane(5, 3, 7.5, 6, 3, '#ffffff', 3); pane(13, 2.6, 0, 3.6, -9, edge, 4); pane(2.4, 9, -9.5, 2, -2, edge, 2); pane(16, 16, 0, 13, 0, '#5a5870', 1);
  env?.dispose(); env = pm.fromScene(s, .025); scene.environment = env.texture; sun.color.set(key); rim.color.set(edge); sun.intensity = S.easy ? 1.5 : 2.5; rim.intensity = S.easy ? .25 : .8; soften.intensity = S.easy ? 1.1 : 0 }

/* ---------- pieces ---------- */
const GEO = {}, at = sq => new THREE.Vector3((sq & 7) - 3.5, 0, 3.5 - (sq >> 3));
const sqAt = (x, z) => { const f = Math.round(x + 3.5), r = Math.round(3.5 - z); return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : -1 };
async function unpack() {
  const raw = Uint8Array.from(atob(MEN.raw), c => c.charCodeAt(0)).buffer;
  for (const k in MEN.meta) GEO[k] = MEN.meta[k].map(([nv, ni, a, b, c]) => {
    const p = new Int16Array(raw, a, nv * 3), n = new Int8Array(raw, b, nv * 3), P3 = new Float32Array(nv * 3), N3 = new Float32Array(nv * 3);
    for (let i = 0; i < nv * 3; i += 3) { P3[i] = p[i] / 12000; P3[i + 1] = p[i + 2] / 12000; P3[i + 2] = -p[i + 1] / 12000; N3[i] = n[i] / 127; N3[i + 1] = n[i + 2] / 127; N3[i + 2] = -n[i + 1] / 127 }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(raw, c, ni), 1)); return g }) }
let MAT = {}, men = {}, orbit = [];
const mirrored = m => Object.assign(m, { stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 1, stencilZPass: THREE.KeepStencilOp });
function hull(c) { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide, toneMapped: false }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed+=normalize(normal)*.050;') }; return m }
function dress() { const T = SETS[look().set]; MAT = {}; for (const c of ['w', 'b']) { const [o, trim] = T[c]; MAT[c] = { a: stone(o), b: metal(trim, .17), a2: mirrored(stone(o)), b2: mirrored(metal(trim, .2)), line: T.line ? hull(c === 'w' ? '#000' : '#fff') : null, spark: T.s[c === 'w' ? 0 : 1] } } }
const big = () => 1, face = p => (p.color === 'w' ? 0 : PI) + (p.type === 'n' ? ((p.home ?? 1) & 7) < 4 ? -.5 : .5 : p.type === 'b' ? .35 : 0) * (p.color === 'w' ? 1 : -1);
function man(type, color, sq) {
  const M = MAT[color], g = new THREE.Group(), m = new THREE.Group(), [ga, gb] = GEO[type];
  for (const [geo, mat, ref] of [[ga, M.a, M.a2], [gb, M.b, M.b2]]) { const x = new THREE.Mesh(geo, mat); x.castShadow = x.receiveShadow = true; g.add(x); const y = new THREE.Mesh(geo, ref); y.renderOrder = -40; m.add(y) }
  if (M.line) g.add(new THREE.Mesh(ga, M.line));
  g.rotation.order = m.rotation.order = 'YXZ'; const p = { g, m, type, color, sq, home: sq }; stand(p); g.position.copy(spot(p, sq)); scene.add(g, m); return p }
/* Easy to see: every piece lies on its square with its outline facing up, as big as the square allows, like a printed diagram. */
const LIE = { k: [.80, .53, 1.80], q: [.80, .61, 1.52], b: [.80, .68, 1.33], n: [.82, .74, 1.24], r: [.86, .84, 1.0], p: [.88, .84, .90] };
const spot = (p, sq) => { const v = at(sq); if (!S.easy) return v; const [, h, t] = LIE[p.type]; v.y = .30; v.z += (G.flip ? -1 : 1) * h * t / 2; return v };
function stand(p) { if (S.easy) { const [w, h] = LIE[p.type]; p.g.scale.set(w, h, .7); p.g.rotation.set(-PI / 2, G.flip ? PI : 0, 0); p.g.children.forEach(c => { c.rotation.y = p.type === 'n' ? PI / 2 : 0 }) } else { p.g.scale.setScalar(1); p.g.rotation.set(0, face(p), 0) } }
const gone = p => { if (p) scene.remove(p.g, p.m) };
function setMen() { /* put the pieces where the rules say they are */
  Object.values(men).forEach(gone); orbit.forEach(gone); men = {}; orbit = [];
  G.pos.b.forEach((c, i) => { if (c) men[i] = man(c.toLowerCase(), c === c.toUpperCase() ? 'w' : 'b', i) });
  if (!S.easy) G.taken.forEach(([t, c]) => toOrbit(man(t, c, 0), true)); links() }
function toOrbit(p, now) { p.g.scale.setScalar(.44); p.slot = orbit.filter(o => o.color === p.color).length; p.free = !!now; orbit.push(p); return p }
const orbitAt = (p, t) => { /* a rounded square just outside the frame */ const a = p.slot * .17 + t * .075 + (p.color === 'w' ? 3.7 : .5), c = Math.cos(a), z = Math.sin(a), r = 5.72 / Math.pow(Math.pow(Math.abs(c), 9) + Math.pow(Math.abs(z), 9), 1 / 9); return new THREE.Vector3(c * r, .10 + .05 * Math.sin(t * 1.3 + p.slot), z * r * (G.flip ? -1 : 1)) };

/* ---------- the board ---------- */
let board, tiles = [], labels = [];
function text(ch, col, back) { const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'); x.font = '700 128px Cinzel, Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (back) { x.lineWidth = 16; x.strokeStyle = back; x.strokeText(ch, 80, 86) } x.fillStyle = col; x.fillText(ch, 80, 86); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
function lay() {
  if (board) { scene.remove(board); board.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose() }) }
  const B = BOARDS[look().board], g = board = new THREE.Group(), M = new THREE.Matrix4(), tile = new RoundedBoxGeometry(.986, .12, .986, 2, .02), flat = B.flat ? { rough: .6, coat: 0, env: .5 } : { rough: .15, coat: .9 }; tiles = []; labels = [];
  [B.d, B.l].forEach((o, k) => { const mat = stone({ scale: 1.15, ...flat, ...o }), im = new THREE.InstancedMesh(tile, mat, 32); let n = 0; for (let s = 0; s < 64; s++) if (((s & 7) + (s >> 3)) % 2 === k) { const v = at(s); im.setMatrixAt(n++, M.makeTranslation(v.x, -.06, v.z)) } im.receiveShadow = true; im.renderOrder = -10; im.frustumCulled = false; tiles.push(im); g.add(im) });
  const gold = metal(B.t, .2), rock = stone({ scale: .8, rough: .14, coat: 1, ...B.f }), bar = (m, w, h, d, x, y, z, r = .03) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o) };
  for (let i = 1; i < 8; i++) { bar(gold, .02, .05, 8, i - 4, -.034, 0, .004); bar(gold, 8, .05, .02, 0, -.034, i - 4, .004) }
  for (const s of [-1, 1]) { bar(rock, .94, .36, 10, s * 4.53, -.15, 0); bar(rock, 8.2, .36, .94, 0, -.15, s * 4.53); for (const [r, w, y] of [[4.035, .07, .05], [5.03, .10, .06]]) { bar(gold, w, .4, 2 * r + w, s * r, y - .2, 0, .02); bar(gold, 2 * r + w, .4, w, 0, y - .2, s * r, .02) } for (const t of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.2, 32, 20), gold); o.scale.y = .7; o.position.set(s * 4.53, .03, t * 4.53); o.castShadow = true; g.add(o) } }
  const keel = new THREE.Mesh(new THREE.CylinderGeometry(6.9, 2.2, 1.3, 4, 1, true, PI / 4), rock); keel.position.y = -.98; g.add(keel);
  const put = (ch, x, z, s) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: text(ch, B.c, S.easy ? '#000' : 0), transparent: true, depthWrite: false, toneMapped: false })); o.rotation.x = -PI / 2; o.position.set(x, .038, z); labels.push(o); g.add(o) }, sz = S.easy ? .98 : .82;
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { put('ABCDEFGH'[i], i - 3.5, s * 4.53, sz); put(String(i + 1), s * 4.53, 3.5 - i, sz) }
  scene.add(g); turnLabels(); mirror() }
const turnLabels = () => labels.forEach(o => { o.rotation.z = G.flip ? PI : 0 });
const mirror = () => { const on = Q.mirror && !S.easy; tiles.forEach(t => { t.material.transparent = on; t.material.opacity = on ? .80 : 1; t.material.needsUpdate = true }); glass.visible = on };
const glass = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp })); glass.rotation.x = -PI / 2; glass.position.y = -.002; glass.renderOrder = -50; scene.add(glass);

/* ---------- marks on the squares ---------- */
const shape = f => { const c = document.createElement('canvas'); c.width = c.height = 192; const x = c.getContext('2d'); x.translate(96, 96); f(x); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t };
const TEX = {
  frame: shape(x => { x.lineWidth = 20; x.strokeStyle = '#fff'; x.beginPath(); x.roundRect(-82, -82, 164, 164, 20); x.stroke() }),
  fill: shape(x => { x.fillStyle = '#fff'; x.fillRect(-94, -94, 188, 188) }),
  dot: shape(x => { x.fillStyle = 'rgba(0,0,0,.8)'; x.beginPath(); x.arc(0, 0, 36, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 27, 0, 7); x.fill() }),
  ring: shape(x => { x.lineWidth = 26; x.strokeStyle = 'rgba(0,0,0,.75)'; x.beginPath(); x.arc(0, 0, 74, 0, 7); x.stroke(); x.lineWidth = 15; x.strokeStyle = '#fff'; x.stroke() }) };
const pool = [], flatGeo = new THREE.PlaneGeometry(1, 1); let used = 0;
function mark(tex, sq, col, op = 1, k = 1) { let o = pool[used]; if (!o) { o = new THREE.Mesh(flatGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); o.rotation.x = -PI / 2; pool.push(o); scene.add(o) } used++; o.visible = true; o.material.map = TEX[tex]; o.material.color.set(col); o.material.opacity = op; o.material.needsUpdate = true; const v = at(sq); o.position.set(v.x, .010 + used * .0004, v.z); o.renderOrder = used; o.scale.setScalar(k); return o }
let hover = -1, hint = null, pulse = null;
function marks() {
  pool.forEach(o => { o.visible = false }); used = 0; pulse = null; const E = S.easy, last = G.line[G.line.length - 1];
  if (last) { const a = (last.charCodeAt(0) - 97) + (last[1] - 1) * 8, b = (last.charCodeAt(2) - 97) + (last[3] - 1) * 8; mark('fill', a, E ? '#ff9a1f' : '#ffd21f', E ? .85 : .42); mark('fill', b, E ? '#ff9a1f' : '#ffd21f', E ? .85 : .52) }
  if (!G.done && G.pos.inCheck()) pulse = mark('fill', G.pos.kingSq(G.pos.turn), '#ff1f2e', .8);
  if (hint) for (const s of [hint.from, hint.to]) mark('frame', s, '#3dffb0');
  if (G.sel >= 0) { mark('fill', G.sel, '#2bff88', E ? .9 : .5); mark('frame', G.sel, E ? '#000' : '#eafff2'); for (const m of legal(G.sel)) mark(m.cap ? 'ring' : 'dot', m.to, m.cap ? '#ff4a3d' : '#49ff9b', 1, !m.cap && E ? 1.7 : 1) }
  if (hover >= 0) mark('frame', hover, '#ffffff');
  if (cursor >= 0) { mark('frame', cursor, '#000', 1, 1.02); mark('frame', cursor, '#ffffff', 1, .92) } }

/* ---------- aspects: who attacks whom (red) and who protects whom (green), like the lines in a star chart ---------- */
const web = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .03, .05), new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }), 200); web.frustumCulled = false; web.count = 0; web.renderOrder = 40; scene.add(web);
function links() {
  web.count = 0; if (!S.aspects) return; const b = G.pos.b, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), red = new THREE.Color('#ff3a2e'), green = new THREE.Color('#0fae72'); let n = 0;
  const J = { n: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], k: [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }; J.q = J.k;
  for (let s = 0; s < 64; s++) { const c = b[s]; if (!c) continue; const w = c === c.toUpperCase(), t = c.toLowerCase(), far = 'brq'.includes(t) ? 7 : 1; for (const [dx, dy] of t === 'p' ? [[1, w ? 1 : -1], [-1, w ? 1 : -1]] : J[t]) for (let i = 1; i <= far; i++) { const f = (s & 7) + dx * i, r = (s >> 3) + dy * i; if (f < 0 || f > 7 || r < 0 || r > 7) break; const h = b[r * 8 + f]; if (!h) continue; if (n < 200) { const foe = (h === h.toUpperCase()) !== w, A = at(s), B = at(r * 8 + f), d = B.clone().sub(A), L = d.length() - .5; q.setFromAxisAngle(up, Math.atan2(-d.z, d.x)); web.setMatrixAt(n, M.compose(A.add(B).multiplyScalar(.5).setY(foe ? .10 : .06), q, new THREE.Vector3(L, 1, foe ? 1.5 : .8))); web.setColorAt(n++, foe ? red : green) } break } }
  web.count = n; web.instanceMatrix.needsUpdate = true; if (web.instanceColor) web.instanceColor.needsUpdate = true }

/* ---------- sparks, rings of light, shaking ---------- */
const N = 1600, sp = { p: new Float32Array(N * 3), v: new Float32Array(N * 3), c: new Float32Array(N * 3), s: new Float32Array(N), l: new Float32Array(N), d: new Float32Array(N), g: new Float32Array(N), z: new Float32Array(N) }; let si = 0;
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(sp.p, 3)); spGeo.setAttribute('color', new THREE.BufferAttribute(sp.c, 3)); spGeo.setAttribute('aS', new THREE.BufferAttribute(sp.s, 1));
const spMat = new THREE.ShaderMaterial({ uniforms: { uH: { value: 900 } }, vertexShader: 'attribute float aS;attribute vec3 color;varying vec3 c;uniform float uH;void main(){c=color;vec4 v=modelViewMatrix*vec4(position,1.);gl_PointSize=min(64.,aS*uH/-v.z);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*exp(-r*r*4.5),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
const spark = new THREE.Points(spGeo, spMat); spark.frustumCulled = false; spark.renderOrder = 60; scene.add(spark); const tint = new THREE.Color(), rnd = (a = 1, b = -a) => b + Math.random() * (a - b);
function burst(v, n, col, { speed = 2, up = 1.5, size = .10, life = 1, grav = 3.4, spread = .12, hot = 1.6 } = {}) { if (CALM || S.easy) n = Math.ceil(n / 5); tint.set(col); for (let i = 0; i < n; i++) { const k = si++ % N, a = rnd(PI), e = Math.random(), w = speed * (.3 + .7 * Math.random()); sp.p.set([v.x + rnd(spread), v.y + rnd(spread), v.z + rnd(spread)], k * 3); sp.v.set([Math.cos(a) * w * (1 - e * .5), up * (.3 + e), Math.sin(a) * w * (1 - e * .5)], k * 3); const m = hot * (.5 + .8 * Math.random()); sp.c.set([tint.r * m + .06, tint.g * m + .06, tint.b * m + .06], k * 3); sp.z[k] = size * (.5 + Math.random()); sp.l[k] = sp.d[k] = life * (.5 + .7 * Math.random()); sp.g[k] = grav } }
const rings = Array.from({ length: 8 }, () => { const o = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 72), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); o.rotation.x = -PI / 2; o.visible = false; o.renderOrder = 50; scene.add(o); return { o, t: 9 } }); let ri = 0, shake = 0;
const ring = (v, col, size = 1.6, sec = .8) => { const r = rings[ri++ % 8]; Object.assign(r, { t: 0, sec, size }); r.o.visible = true; r.o.position.set(v.x, .05, v.z); r.o.material.color.set(col) };
const glowAt = (v, col, k) => { if (CALM || S.easy) return; flash.color.set(col); flash.position.set(v.x, 1.4, v.z); flash.intensity = k };

/* ---------- time: every wait and every move runs on the same clock as the picture ---------- */
let TW = [], clock = 0; const soft = x => x * x * (3 - 2 * x), quick = () => CALM || !S.fly && S.easy;
const tween = (sec, fn, ease = soft) => new Promise(r => TW.push({ t: 0, sec: Math.max(.001, quick() ? Math.min(sec, .25) : sec), fn, ease, r })), wait = sec => new Promise(r => TW.push({ t: 0, sec, fn() { }, ease: x => x, r }));

/* ---------- sound and voice ---------- */
let AC; const hear = f => { if (!S.sound) return; try { AC ??= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); f(AC, AC.currentTime + .01) } catch { /* silent */ } };
const tone = (f, d, v = .1, type = 'sine', w = 0, to) => hear((a, t) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + w); if (to) o.frequency.exponentialRampToValueAtTime(to, t + w + d); g.gain.setValueAtTime(.0001, t + w); g.gain.exponentialRampToValueAtTime(v, t + w + .012); g.gain.exponentialRampToValueAtTime(.0001, t + w + d); o.connect(g).connect(a.destination); o.start(t + w); o.stop(t + w + d + .03) });
const knock = (v = .35, f = 1100, d = .07) => hear((a, t) => { const n = a.createBuffer(1, a.sampleRate * d | 0, a.sampleRate), x = n.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = rnd() * Math.pow(1 - i / x.length, 3); const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.4; g.gain.value = v; s.connect(b).connect(g).connect(a.destination); s.start(t) });
const NOTE = { p: 392, n: 523, b: 587, r: 196, q: 659, k: 294 }, chime = (l, v = .09, g = .09) => l.forEach((f, i) => tone(f, .7, v, 'triangle', i * g));
function say(t, { loud = false } = {}) { $('#say').textContent = t; if ((S.voice || loud) && 'speechSynthesis' in window) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/\b([a-h])([1-8])\b/g, (_, f, r) => f.toUpperCase() + ' ' + r)); u.rate = S.easy ? .88 : 1; speechSynthesis.speak(u) } catch { /* no voice here */ } } }
const words = (m, side) => { if (m.flag === 'k' || m.flag === 'q') return `${SIDE[side]} castles ${m.flag === 'k' ? 'king' : 'queen'} side`; const t = NAME[m.piece.toLowerCase()]; return `${SIDE[side]} ${t} ${m.cap ? `takes ${NAME[m.cap.toLowerCase()]} on` : 'to'} ${sqName(m.to)}` + (m.promo ? ` and becomes a ${NAME[m.promo]}` : '') };

/* ---------- each piece has its own way of moving ---------- */
async function travel(p, to, sec, step) { const A = p.g.position.clone(), B = spot(p, to), dir = Math.atan2(-(B.x - A.x), -(B.z - A.z)), base = face(p); await tween(sec, (k, raw) => { p.g.position.lerpVectors(A, B, k); step?.(k, raw, B, dir, base) }); p.g.position.copy(B); stand(p); p.sq = to }
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
async function fly(m, side, held) {
  const p = men[m.from], D = at(m.from).distanceTo(at(m.to)), t = p.type, bin = m.flag === 'e' ? m.to + (side === 'w' ? -8 : 8) : m.cap ? m.to : -1, foe = bin >= 0 ? men[bin] : null, col = MAT[p.color].spark, B = at(m.to), plain = S.easy || CALM; let hit = !foe;
  delete men[m.from]; if (foe) delete men[bin]; men[m.to] = p; const smack = () => { if (!hit) { hit = true; smash(foe, B, p) } };
  if (held) { p.g.position.copy(spot(p, m.to)); p.sq = m.to; stand(p); smack() }
  else if (plain) await travel(p, m.to, .55, (k, r) => { p.g.position.y += .5 * Math.sin(PI * r); if (r > .8) smack() });
  else if (t === 'n') { chime([523, 784], .05, .12); await travel(p, m.to, .95, (k, r, _, dir, base) => { p.g.position.y = 1.9 * Math.sin(PI * r); p.g.rotation.set(-.55 * Math.sin(PI * 2 * r), turnTo(base, dir, Math.sin(PI * r)), 0); if (r < .2 || r > .75) burst(p.g.position, 2, col, { speed: .5, up: .2, life: .5 }); if (r > .86) smack() }); shake = .10 }
  else if (t === 'b') { tone(880, .5 + .05 * D, .05, 'sine', 0, 440); await travel(p, m.to, .42 + .10 * D, (k, r) => { p.g.position.y = .28 * Math.sin(PI * r); p.g.rotation.x = -.16 * Math.sin(PI * r); const v = p.g.position.clone(); v.y += .5; burst(v, 5, '#8fd0ff', { speed: .22, up: .12, life: 1.1, size: .16, grav: -.1, spread: .10 }); if (r > .82) smack() }) }
  else if (t === 'r') { tone(70, .5 + .08 * D, .16, 'sawtooth', 0, 48); await travel(p, m.to, .38 + .10 * D, (k, r) => { p.g.rotation.x = .07 * Math.sin(PI * r); shake = .035; burst(p.g.position, 3, '#ffb45a', { speed: 1.3, up: .5, life: .45, size: .07, spread: .3 }); if (r > .84) smack() }); shake = .13 }
  else if (t === 'q') { chime([659, 784, 988], .05, .1); await travel(p, m.to, .75 + .09 * D, (k, r, _, dir, base) => { p.g.position.y = .85 * Math.sin(PI * r); p.g.rotation.y = base + PI * 2 * k; for (let i = 0; i < 3; i++) { const a = r * 14 + i * 2.09, v = p.g.position.clone(); v.x += Math.cos(a) * .6; v.z += Math.sin(a) * .6; v.y += .9 + .3 * Math.sin(a * 2); burst(v, 1, '#ffd76a', { speed: .05, up: .02, life: .8, size: .2, grav: 0, spread: .01 }) } if (r > .86) smack() }) }
  else if (t === 'k') await travel(p, m.to, .7, (k, r) => { p.g.position.y = .16 * Math.abs(Math.sin(PI * 2 * r)); if (r > .84) smack() });
  else await travel(p, m.to, .45, (k, r) => { p.g.position.y = .30 * Math.sin(PI * r); if (r > .8) smack() });
  smack(); knock(.4, t === 'r' ? 420 : 1000); tone(NOTE[t], .35, .06, 'triangle'); ring(B, t === 'k' ? '#ffcf6a' : col, t === 'q' || t === 'k' ? 1.5 : .95, .6); if (!plain) burst(B, t === 'p' ? 8 : 20, col, { speed: 1.4, up: .7, life: .5, size: .07 });
  if (m.flag === 'k' || m.flag === 'q') { const f = m.flag === 'k' ? m.from + 3 : m.from - 4, g = m.flag === 'k' ? m.from + 1 : m.from - 1, r = men[f]; delete men[f]; men[g] = r; await travel(r, g, .6, (k, w) => { if (!plain) r.g.position.y = 1.7 * Math.sin(PI * w) }); knock(.4, 420); ring(at(g), '#ffcf6a') }
  if (m.promo) { const up = man(m.promo, p.color, m.to), s1 = up.g.scale.clone(), s0 = p.g.scale.clone(); up.g.scale.setScalar(.01); glowAt(B, '#ffe39a', 26); chime([523, 659, 784, 1046, 1318]); ring(B, '#ffe08a', 2.4, 1.1); await tween(.9, k => { p.g.scale.copy(s0).multiplyScalar(1.001 - k); up.g.scale.copy(s1).multiplyScalar(k + .001); if (!S.easy) up.g.rotation.y = face(up) + (1 - k) * 6; burst(B, 8, '#ffe08a', { speed: .5, up: 4.2, life: .9, size: .13, grav: .6 }) }); gone(p); men[m.to] = up } }
function smash(foe, B, by) { /* a taken piece bursts into light, then circles the board like a small moon */
  const col = MAT[foe.color].spark, from = foe.g.position.clone(); knock(.6, 700, .12); tone(140, .5, .16, 'triangle', 0, 60); burst(B.clone().setY(.6), 90, col, { speed: 3, up: 3, life: 1.1, size: .13 }); burst(B.clone().setY(.4), 30, '#ffb35a', { speed: 2, up: 2.4, life: .8 }); ring(B, '#ff7a5a', 1.9, .7); glowAt(B, '#ffb070', 20); shake = Math.max(shake, .12);
  if (S.easy) { const z = foe.g.scale.clone(); tween(.35, k => foe.g.scale.copy(z).multiplyScalar(1.001 - k)).then(() => gone(foe)); return }
  toOrbit(foe); const s0 = big(); foe.g.scale.setScalar(s0); tween(1.7, k => { const to = orbitAt(foe, clock); foe.g.position.lerpVectors(from, to, k); foe.g.position.y += 2.6 * Math.sin(PI * k); foe.g.scale.setScalar(s0 + (.44 - s0) * k); foe.g.rotation.set(k * 5, foe.g.rotation.y + .05, k * 3) }).then(() => { foe.free = true }) }
async function topple(c) { const k = Object.values(men).find(p => p.type === 'k' && p.color === c); if (!k) return; const s = rnd() > 0 ? 1 : -1; await wait(.35); await tween(1.1, x => { if (S.easy) { k.g.rotation.z = s * 1.4 * x; return } k.g.rotation.z = s * 1.5 * x; k.g.position.y = .34 * Math.sin(Math.min(1, x) * PI / 2) }, x => x < .72 ? 1.38 * x * x * 1.4 : 1 - .06 * Math.sin((x - .72) * 11) * (1 - x) * 3); knock(.7, 300, .16); shake = .12 }

/* ---------- the game ---------- */
const G = { id: 0, pos: new Chess(), mode: 'cpu', you: 'w', line: [], taken: [], sel: -1, busy: false, flip: false, done: null, list: null, run: false, show: 0 }; let cursor = -1;
const legal = sq => G.pos.moves().filter(m => m.from === sq), mine = () => !G.busy && !G.done && (G.mode === 'two' || (G.mode === 'cpu' || G.mode === 'puzzle') && G.pos.turn === G.you);
let W = null, wid = 0; const asked = {};
try { W = new Worker(URL.createObjectURL(new Blob([$('#engine').textContent], { type: 'text/javascript' }))); W.onmessage = e => { asked[e.data.id]?.(e.data); delete asked[e.data.id] }; W.onerror = () => { W = null; for (const k in asked) { asked[k](null); delete asked[k] } } } catch { W = null }
async function brain(q) { const local = () => { const p = new Chess(q.fen); p.keys = q.keys; const r = q.kind === 'think' ? WarEngine.think(p, Math.min(3, q.level), q.line) : WarEngine.analyse(p, { depth: 5, time: 700 }); return { uci: r.move ? toUci(r.move) : null, score: r.score } }; if (!W) { await wait(.05); return local() } const r = await new Promise(res => { const id = ++wid; asked[id] = res; W.postMessage({ ...q, id }) }); return r || local() }
function begin(mode, { fen, you = 'w', flip, line = [] } = {}) {
  G.id++; TW = []; Object.assign(G, { pos: new Chess(fen), mode, you, line: [], taken: [], sel: -1, busy: false, done: null, list: null, run: false, fen: fen || START, flip: flip ?? you === 'b' }); hint = null; hover = -1; ctl.autoRotate = false; $('#big').hidden = true;
  for (const u of line) { const m = G.pos.fromUci(u); if (!m) break; note(m); G.pos.play(m); G.line.push(u) }
  document.body.dataset.mode = mode; setMen(); turnLabels(); marks(); moves(); view(1.1); return G.id }
const note = m => { if (m.cap) G.taken.push([m.cap.toLowerCase(), m.cap === m.cap.toUpperCase() ? 'w' : 'b']) };
async function play(m, held) { /* one move, start to finish */
  const id = G.id, side = G.pos.turn; G.busy = true; G.sel = -1; hint = null; hover = -1; const w = words(m, side); note(m); G.pos.play(m); G.line.push(toUci(m)); marks(); moves(); web.count = 0;
  const st = G.pos.status(), chk = G.pos.inCheck(); say(w + (st === 'checkmate' ? '. Checkmate!' : chk ? '. Check!' : '.')); await fly(m, side, held); if (id !== G.id) return false;
  if (chk && !st) { const v = at(G.pos.kingSq(G.pos.turn)); ring(v, '#ff2a35', 2.1, 1); chime([440, 415], .09, .13) } G.busy = false; if (st) G.done = st; marks(); links(); save(); if (st) over(st, side); return id === G.id }
async function over(st, winner) {
  const id = G.id, t = st === 'checkmate' ? `Checkmate. ${SIDE[winner]} wins!` : { stalemate: 'A draw. No moves left.', fifty: 'A draw. Fifty quiet moves.', insufficient: 'A draw. Not enough pieces left.', repetition: 'A draw. The same position three times.', agreed: 'A draw. The two computers shake hands.' }[st];
  if (st === 'checkmate') { chime([523, 659, 784, 1046, 1318, 1568], .11, .13); topple(winner === 'w' ? 'b' : 'w'); if (!CALM && !S.easy) for (let i = 0; i < 9; i++) wait(.4 + i * .42).then(() => { if (id === G.id) burst(new THREE.Vector3(rnd(4), 2.2 + rnd(.8), rnd(4)), 90, ['#ffd76a', '#7fd0ff', '#ff8ad0', '#7dffb8'][i % 4], { speed: 3.4, up: 2.4, life: 1.7, size: .15, grav: 1.6 }) }) } else chime([392, 330, 262]);
  $('#big b').textContent = st === 'checkmate' ? 'Checkmate' : 'Draw'; $('#big span').textContent = st === 'checkmate' ? `${SIDE[winner]} wins` : t.replace('A draw. ', ''); $('#big').hidden = false; say(t);
  await wait(S.show || G.mode === 'watch' ? 7 : 4.5); if (id !== G.id) return; $('#big').hidden = true; if (S.show) return parade(); if (G.mode === 'watch') return watch(); say(`${t} Press New game to play again.`) }
async function turn(id) { /* whose move is it, and does the computer play it? */
  while (id === G.id && !G.done) {
    if (G.mode === 'watch' && G.line.length >= 120) { G.done = 'agreed'; return over('agreed') }
    const auto = G.mode === 'watch' || G.mode === 'cpu' && G.pos.turn !== G.you; if (!auto) { if (!G.busy) prompt(); return }
    G.busy = true; if (G.mode === 'cpu') $('#say').textContent = 'The computer is thinking…'; const t0 = performance.now(), r = await brain({ kind: 'think', fen: G.pos.fen(), keys: G.pos.keys, level: G.mode === 'watch' ? 3 + (Math.random() < .5) : S.level, line: G.fen === START ? G.line.join(' ') : undefined }); if (id !== G.id) return;
    const left = (G.mode === 'watch' ? .9 : .5) - (performance.now() - t0) / 1000; if (left > 0) await wait(left); if (id !== G.id) return; const m = r.uci && G.pos.fromUci(r.uci) || G.pos.moves()[0]; if (!m || !await play(m)) return } }
const prompt = () => { const c = SIDE[G.pos.turn], k = G.pos.inCheck() ? ' You are in check.' : ''; if (G.mode === 'two') $('#say').textContent += ` ${c} to move.`; else if (G.mode === 'cpu') $('#say').textContent = (G.line.length ? $('#say').textContent + ' ' : '') + `Your move.${k}` };
async function mineMove(m, held) { const id = G.id; if (m.promo && !m.sure) { m = await pickPromo(m); if (!m || id !== G.id) { setMen(); marks(); return } }
  if (G.mode === 'puzzle') { const right = toUci(m) === G.puzzle.best; if (!await play(m, held)) return; if (right) { G.done = 'solved'; chime([659, 784, 988, 1318]); burst(at(m.to).setY(1), 120, '#ffd76a', { speed: 3, up: 3.4, life: 1.6 }); say(`Yes! ${words(m, G.you)} is the move.${G.puzzle.kind === 'mate' ? ` It is checkmate in ${G.puzzle.n}.` : ''} I missed it in my real game.`) } else { say('Not that one. Try again.'); await wait(1.1); if (id !== G.id) return; G.pos.undo(); G.line.pop(); if (m.cap) G.taken.pop(); G.done = null; $('#big').hidden = true; setMen(); marks(); moves() } return }
  if (await play(m, held)) turn(id) }
const pickPromo = m => new Promise(res => { const d = $('#promo'), end = p => { d.hidden = true; d.onclick = null; res(p ? { ...G.pos.moves().find(x => x.from === m.from && x.to === m.to && x.promo === p), sure: 1 } : null) }; d.hidden = false; d.querySelector('button').focus(); say('Choose what your pawn becomes.'); d.onclick = e => { const b = e.target.closest('button'); if (b) end(b.dataset.p) } });
function choose(sq) { if (!mine()) return; const m = G.sel >= 0 && legal(G.sel).find(x => x.to === sq); if (m) return mineMove(m); const c = G.pos.b[sq], own = c && (c === c.toUpperCase() ? 'w' : 'b') === G.pos.turn; G.sel = own && sq !== G.sel ? sq : -1; if (G.sel >= 0) { const n = legal(sq).length; tone(NOTE[c.toLowerCase()], .16, .05, 'triangle'); say(`${NAME[c.toLowerCase()]} on ${sqName(sq)}. ${n ? `${n} place${n > 1 ? 's' : ''} to go.` : 'It cannot move now.'}`.replace(/^./, x => x.toUpperCase())) } marks() }

/* ---------- things that run by themselves ---------- */
const newGame = () => { S.show = 0; press(); if (S.foe === 'two') { begin('two'); say('White starts.') } else { const you = S.you === 'r' ? Math.random() < .5 ? 'w' : 'b' : S.you, id = begin('cpu', { you }); say(you === 'w' ? 'You are white. Your move.' : 'You are black. The computer starts.'); if (you === 'b') turn(id) } save() };
const watch = () => { const id = begin('watch'); say('The computer plays itself.'); if (S.fly) ctl.autoRotate = true; wait(1.4).then(() => turn(id)) };
async function replay(i) { const g = GAMES[i], id = begin('replay', { flip: g.flip }); G.list = g.uci.split(' '); G.run = true; press(); say(`${g.name}: ${g.by}.`); if (S.fly && S.show) ctl.autoRotate = true; await wait(1.8); roll(id) }
async function roll(id) { while (id === G.id && G.run && G.list && G.line.length < G.list.length) { if (G.busy) { await wait(.1); continue } if (!await play(G.pos.fromUci(G.list[G.line.length]))) return; await wait(S.easy ? 1.6 : .55) } press() }
async function puzzle(k) { const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), p = PUZZLES[((k ?? day) % PUZZLES.length + PUZZLES.length) % PUZZLES.length], you = p.fen.split(' ')[1]; S.show = 0; begin('puzzle', { fen: p.fen, you }); G.puzzle = p; G.pick = k ?? day; press(); say(`Today's puzzle. ${SIDE[you]} to move. ${p.kind === 'mate' ? `Find checkmate in ${p.n}.` : p.kind === 'capture' ? 'Find the winning capture.' : 'Find the one winning move.'}`) }
let tour = Math.floor(Math.random() * 40);
function parade() { /* show mode: never ends. A new sky, board and set for every game, my own games between the great ones */
  S.show = 1; tour++; if (!S.easy) { const b = Object.keys(BOARDS).filter(k => k !== 'clear'), s = Object.keys(SETS).filter(k => k !== 'clear'); S.board = b[tour % b.length]; S.set = s[(tour * 2 + 1) % s.length]; S.sky = SKIES[(tour * 3) % (SKIES.length - 1)][0]; restyle() } tour % 3 === 2 ? watch() : replay(tour % GAMES.length); press() }
async function askHint() { if (!mine()) return; const id = G.id, fen = G.pos.fen(); if (G.mode === 'puzzle') { hint = G.pos.fromUci(G.puzzle.best); hint = { from: hint.from, to: hint.from }; marks(); say(`Look at the ${NAME[G.pos.b[hint.from].toLowerCase()]} on ${sqName(hint.from)}.`); return } say('Looking for a good move…'); const r = await brain({ kind: 'look', fen, keys: G.pos.keys, depth: 12, time: 900 }); if (id !== G.id || fen !== G.pos.fen()) return; const m = r.uci && G.pos.fromUci(r.uci); if (m) { hint = m; marks(); say(`Try ${words(m, G.pos.turn).replace(/^\w+ /, '')}.`) } }
function undo() { if (G.mode === 'replay') { G.run = false; if (!G.line.length) return press() } else if (!['cpu', 'two'].includes(G.mode) || !G.line.length) return; G.id++; TW = []; G.busy = false; G.done = null; $('#big').hidden = true; do { const m = G.pos.undo(); G.line.pop(); if (m?.cap) G.taken.pop() } while (G.mode === 'cpu' && G.line.length && G.pos.turn !== G.you); G.sel = -1; hint = null; setMen(); marks(); moves(); press(); say(G.mode === 'replay' ? 'One move back.' : 'Took it back. Your move.'); if (G.mode === 'cpu' && G.pos.turn !== G.you) turn(G.id); save() }

/* ---------- camera ---------- */
const room2 = () => { const w = innerWidth, h = innerHeight, side = w >= 980 && !document.body.classList.contains('shut') ? $('#panel').offsetWidth + 24 : 0; return { w, h, r: side, t: Math.max(66, $('#say').getBoundingClientRect().bottom + 4), b: w >= 980 ? 14 : $('#bar').offsetHeight + 10 } };
const place = (th, ph, d) => cam.position.set(Math.sin(ph) * Math.sin(th) * d, Math.cos(ph) * d, Math.sin(ph) * Math.cos(th) * d);
function fit(th, ph) { const o = room2(), keep = cam.position.clone(), kq = cam.quaternion.clone(), pts = []; for (const x of [-5.08, 5.08]) for (const z of [-5.08, 5.08]) pts.push(new THREE.Vector3(x, 0, z)); for (const x of [-3.9, 3.9]) for (const z of [-3.9, 3.9]) pts.push(new THREE.Vector3(x, 1.6 * big(), z)); let d = 9; const v = new THREE.Vector3(); for (; d < 58; d *= 1.02) { place(th, ph, d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); if (pts.every(p => { v.copy(p).project(cam); return v.x > -.985 && v.x < .985 - 2 * o.r / o.w && v.y < 1 - 2 * o.t / o.h && v.y > -1 + 2 * o.b / o.h })) break } cam.position.copy(keep); cam.quaternion.copy(kq); cam.updateMatrixWorld(); return d }
let shift = [0, 0]; const tall = () => innerHeight > innerWidth * 1.1;
function view(sec = 0) { const th = G.flip ? PI : 0, ph = S.easy ? .10 : tall() ? .40 : .66, d = fit(th, ph), a = new THREE.Spherical().setFromVector3(cam.position); if (!sec || CALM) { place(th, ph, d); cam.lookAt(0, 0, 0); ctl.update(); return } const p0 = a.phi, d0 = a.radius, t0 = a.theta; tween(sec, k => { place(turnTo(t0, th, k), p0 + (ph - p0) * k, d0 + (d - d0) * k); cam.lookAt(0, 0, 0) }) }
function size() { const o = room2(); R.setPixelRatio(Q.dpr); R.setSize(o.w, o.h, false); cam.aspect = o.w / o.h; const x = o.r / 2, y = (o.b - o.t) / 2; cam.setViewOffset(o.w, o.h, x, y, o.w, o.h); shift = [2 * x / o.w, -2 * y / o.h]; const W2 = o.w * Q.dpr, H2 = o.h * Q.dpr; sky.size(W2, H2, Q.dpr > 1.2 ? 3.2 : 2.4); sky.su.uP.value = Math.max(1, Q.dpr); spMat.uniforms.uH.value = H2 * 1.75;
  comp?.dispose(); const rt = new THREE.WebGLRenderTarget(W2, H2, { type: THREE.HalfFloatType, samples: 4, stencilBuffer: true }); comp = new EffectComposer(R, rt); comp.setPixelRatio(1); comp.setSize(W2, H2); comp.addPass(new RenderPass(scene, cam)); bloom = new UnrealBloomPass(new THREE.Vector2(W2 / 2, H2 / 2), .34, .55, .95); bloom.enabled = Q.bloom && !S.easy; comp.addPass(bloom); comp.addPass(new OutputPass()) }

/* ---------- every frame ---------- */
const lerp = (a, b, k) => a + (b - a) * k;
function tick(dt) {
  clock += dt; for (const w of [...TW]) { w.t += dt; const r = Math.min(1, w.t / w.sec); w.fn(w.ease(r), r); if (r >= 1) { const i = TW.indexOf(w); if (i >= 0) TW.splice(i, 1); w.r() } }
  for (const p of orbit) if (p.free) { p.g.position.copy(orbitAt(p, clock)); p.g.rotation.set(.16, clock * .5 + p.slot, .1) }
  const mir = glass.visible; for (const p of Object.values(men)) { p.m.visible = mir; if (mir) { const q = p.g.position; p.m.position.set(q.x, -q.y - .004, q.z); p.m.rotation.set(-p.g.rotation.x, p.g.rotation.y, -p.g.rotation.z); const s = p.g.scale.x; p.m.scale.set(s, -s, s) } } for (const p of orbit) p.m.visible = false;
  for (let i = 0; i < N; i++) if (sp.l[i] > 0) { sp.l[i] -= dt; const j = i * 3; sp.v[j + 1] -= sp.g[i] * dt; for (let a = 0; a < 3; a++) sp.p[j + a] += sp.v[j + a] * dt; if (sp.p[j + 1] < .03 && Math.abs(sp.p[j]) < 5 && Math.abs(sp.p[j + 2]) < 5 && sp.v[j + 1] < 0) { sp.p[j + 1] = .03; sp.v[j + 1] *= -.35; sp.v[j] *= .7; sp.v[j + 2] *= .7 } sp.s[i] = sp.l[i] > 0 ? sp.z[i] * Math.min(1, 1.6 * sp.l[i] / sp.d[i]) : 0 } spGeo.attributes.position.needsUpdate = spGeo.attributes.color.needsUpdate = spGeo.attributes.aS.needsUpdate = true;
  for (const r of rings) if (r.o.visible) { r.t += dt; const k = r.t / r.sec; if (k >= 1) r.o.visible = false; else { r.o.scale.setScalar(.35 + r.size * (1 - Math.pow(1 - k, 3))); r.o.material.opacity = (S.easy ? .5 : .85) * (1 - k) } }
  flash.intensity *= Math.exp(-dt * 5); if (pulse) pulse.material.opacity = CALM ? .8 : .62 + .2 * Math.sin(clock * 3.2);
  if (!TW.some(w => w.sec > 1 && w.cam)) ctl.update(dt); shake *= Math.exp(-dt * 7); const s = CALM || S.easy ? 0 : shake; if (s > .002) { cam.position.x += rnd(s) * .3; cam.position.y += rnd(s) * .3 }
  cam.updateMatrixWorld(); sky.tick(CALM ? 0 : dt, cam); sky.u.uF.value.addScaledVector(sky.u.uR.value, shift[0]).addScaledVector(sky.u.uU.value, shift[1]); sky.stars.position.copy(cam.position) }
const draw = () => { sky.draw(); comp.render() };
let t0 = 0, slow = 0, n = 0; function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - t0) / 1000 || .016); if (t0 && t - t0 < 400) { slow = lerp(slow || t - t0, t - t0, .06); if (++n > 70 && slow > 27) { n = 0; ease() } } t0 = t; tick(dt); draw() }
function ease() { if (Q.dpr > 1.25) Q.dpr = Math.max(1, Q.dpr * .72); else if (Q.mirror) { Q.mirror = false; mirror(); return } else if (Q.bloom) { Q.bloom = false; bloom.enabled = false; return } else if (Q.dpr > .7) Q.dpr *= .8; else if (sun.castShadow) { sun.castShadow = false; return } else return; size() }

/* ---------- hands: mouse, finger, keyboard, typing, speaking ---------- */
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), aim = e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam) }, floor = y => { ground.constant = -y; const v = new THREE.Vector3(); return ray.ray.intersectPlane(ground, v) ? v : null };
const TALL = { p: .9, n: 1.24, b: 1.33, r: 1, q: 1.5, k: 1.8 };
function under(e) { /* the piece under the finger, and the square behind it */ aim(e); if (S.easy) { const f = floor(0), s = f ? sqAt(f.x, f.z) : -1; return [s, s] } let best = -1, near = 1e9; const o = ray.ray.origin, d = ray.ray.direction; for (const p of Object.values(men)) { const h = TALL[p.type] * big(), a = p.g.position; for (let y = .1; y < h; y += .14) { const w = new THREE.Vector3(a.x, y, a.z).sub(o), t = w.dot(d), m = w.addScaledVector(d, -t).length(); if (m < (y < h * .3 ? .38 : .24) * big() && t < near) { near = t; best = p.sq } } } const f = floor(0); return [best, f ? sqAt(f.x, f.z) : -1] }
let grab = null; const own = sq => { const c = G.pos.b[sq]; return c && (c === c.toUpperCase() ? 'w' : 'b') === G.pos.turn };
canvas.addEventListener('pointerdown', e => { cursor = -1; const [a, b] = under(e); grab = { x: e.clientX, y: e.clientY, a, b, sq: a >= 0 ? a : b }; if (mine() && grab.sq >= 0 && own(grab.sq) && !(G.sel >= 0 && legal(G.sel).some(m => m.to === b))) { grab.p = men[grab.sq]; ctl.enabled = false } }, { capture: true });
canvas.addEventListener('pointermove', e => { if (!grab) { if (e.pointerType === 'mouse') { const [a, b] = under(e), s = mine() ? a >= 0 ? a : b : -1, h = s >= 0 && (own(s) || G.sel >= 0 && legal(G.sel).some(m => m.to === s)) ? s : -1; canvas.style.cursor = h >= 0 ? 'pointer' : 'grab'; if (h !== hover) { hover = h; marks() } } return } if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 9) grab.moved = true; if (grab.p && grab.moved && mine()) { if (!grab.on) { grab.on = true; G.sel = grab.sq; marks() } aim(e); const v = floor(.45); if (v) { grab.p.g.position.set(v.x, .45, v.z); const s = sqAt(v.x, v.z), h = legal(grab.sq).some(m => m.to === s) ? s : -1; if (h !== hover) { hover = h; marks() } } } });
const drop = e => { ctl.enabled = true; const g = grab; grab = null; if (!g) return; if (g.on) { const v = g.p.g.position, m = mine() && legal(g.sq).find(x => x.to === sqAt(v.x, v.z)); hover = -1; if (m) return mineMove(m, !m.promo); const a = v.clone(), b = spot(g.p, g.sq); G.sel = -1; marks(); tween(.25, k => g.p.g.position.lerpVectors(a, b, k)); return } if (g.moved || e.type === 'pointercancel') return; if (!mine()) return; const go = G.sel >= 0 ? [g.a, g.b].find(s => s >= 0 && legal(G.sel).some(m => m.to === s)) : undefined; choose(go ?? g.sq) };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); canvas.addEventListener('pointerleave', () => { if (hover >= 0 && !grab) { hover = -1; marks() } });
const tellSq = s => { const c = G.pos.b[s]; return `${sqName(s)}, ${c ? `${SIDE[c === c.toUpperCase() ? 'w' : 'b'].toLowerCase()} ${NAME[c.toLowerCase()]}` : 'empty'}` };
canvas.addEventListener('keydown', e => { const D = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (D) { e.preventDefault(); if (cursor < 0) cursor = G.flip ? 51 : 12; else { const s = G.flip ? -1 : 1, f = (cursor & 7) + D[0] * s, r = (cursor >> 3) + D[1] * s; if (f >= 0 && f < 8 && r >= 0 && r < 8) cursor = r * 8 + f } marks(); say(tellSq(cursor)) } else if ((e.key === 'Enter' || e.key === ' ') && cursor >= 0) { e.preventDefault(); choose(cursor) } else if (e.key === 'Escape') { G.sel = -1; cursor = -1; marks() } });
canvas.addEventListener('blur', () => { cursor = -1; marks() });
function read(t) { /* "knight to f3", "e4", "queen takes d5", "castle" */ const raw = t.trim(); let s = ' ' + raw.toLowerCase().replace(/[,.!?]/g, ' ') + ' '; const num = { one: 1, two: 2, to: '', too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8 }, ms = G.pos.moves(), clean = m => G.pos.san(m).replace(/[+#=]/g, ''); const hit = ms.find(m => clean(m) === raw.replace(/[+#=]/g, '')); if (hit) return [hit];
  if (/castl|o-o|0-0/.test(s)) return ms.filter(m => m.flag === (/long|queen|o-o-o|0-0-0/.test(s) ? 'q' : 'k')); s = s.replace(/\b(be|bee)\b/g, 'b').replace(/\b(see|sea)\b/g, 'c').replace(/\b(dee)\b/g, 'd').replace(/\bbefore\b/g, 'b4').replace(/\b([a-h])\s+(one|two|too|three|four|for|five|six|seven|eight|ate|[1-8])\b/g, (_, f, r) => f + (num[r] ?? r)); const q = [...s.matchAll(/([a-h][1-8])/g)].map(x => x[1]), to = q.pop(), pc = /king/.test(s) ? 'k' : /queen(?!ing)/.test(s.split(to)[0] || '') ? 'q' : /knight|night|horse/.test(s) ? 'n' : /bishop/.test(s) ? 'b' : /rook|tower/.test(s) ? 'r' : /pawn/.test(s) ? 'p' : null; let l = ms.filter(m => sqName(m.to) === to && (!m.promo || m.promo === 'q')); if (q.length) l = l.filter(m => sqName(m.from) === q[0]); else if (pc) l = l.filter(m => m.piece.toLowerCase() === pc); else { const k = raw.match(/^([a-h])x/i); l = k ? l.filter(m => 'abcdefgh'[m.from & 7] === k[1].toLowerCase()) : /^[nbrqk]/i.test(raw) && raw.length > 2 ? l.filter(m => m.piece.toLowerCase() === raw[0].toLowerCase()) : l.filter(m => m.piece.toLowerCase() === 'p') } return l }
function told(t) { if (!t.trim()) return; if (!mine()) return say('Wait for your turn, or press New game.'); const l = read(t); if (l.length === 1) { say(words(l[0], G.pos.turn)); mineMove({ ...l[0], sure: 1 }) } else say(l.length ? `Two pieces can go there. Say which square it starts on.` : `I can't play "${t.trim().slice(0, 24)}" here. Try: knight to f3.`) }

/* ---------- buttons ---------- */
const chips = (id, list, key) => { $(id).innerHTML = list.map(([k, n, a, b]) => `<button type="button" data-v="${k}" aria-pressed="false"><i style="background:linear-gradient(135deg,${a} 50%,${b} 50%)"></i>${n}</button>`).join(''); $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; S[key] = b.dataset.v; if (S.easy) setEasy(false); restyle(); press(); save() } };
chips('#boards', Object.entries(BOARDS).filter(([k]) => k !== 'clear').map(([k, v]) => [k, v.n, ...v.s]), 'board'); chips('#sets', Object.entries(SETS).filter(([k]) => k !== 'clear').map(([k, v]) => [k, v.n, ...v.s]), 'set'); chips('#skies', SKIES.map(([k, n, c]) => [k, n, ...c.split(',')]), 'sky');
$('#games').innerHTML = GAMES.map((g, i) => `<option value="${i}">${g.name}: ${g.by}</option>`).join('');
let worn = ''; function restyle() { const L = look(), key = L.set + S.easy; if (key !== worn) { worn = key; dress(); setMen() } lay(); sky.set(L.sky); room(HUE[L.sky]); marks(); links() }
function setEasy(on) { S.easy = on; document.body.classList.toggle('easy', on); if (on) S.voice = true; restyle(); requestAnimationFrame(() => { size(); view(.8) }); press(); save() }
const TOG = { aspects: '#tAsp', sound: '#tSnd', voice: '#tVoi', fly: '#tFly' };
function press() { const on = (q, v) => $(q)?.setAttribute('aria-pressed', !!v); for (const k in TOG) on(TOG[k], S[k]); on('#easy', S.easy); on('#show', S.show); $('#easy span').textContent = S.easy ? 'On' : 'Off'; for (const [id, k] of [['#boards', 'board'], ['#sets', 'set'], ['#skies', 'sky']]) document.querySelectorAll(id + ' button').forEach(b => b.setAttribute('aria-pressed', !S.easy && b.dataset.v === S[k])); $('#foe').value = S.foe === 'two' ? 'two' : String(S.level); $('#you').value = S.you; const rp = G.mode === 'replay'; document.querySelectorAll('.rp').forEach(b => { b.hidden = !rp }); document.querySelectorAll('.pl').forEach(b => { b.hidden = rp || G.mode === 'watch' }); $('#run').textContent = G.run ? 'Pause' : 'Play'; $('#again').hidden = G.mode !== 'puzzle' }
function moves() { const l = [], p = new Chess(G.fen); G.line.forEach((u, i) => { const m = p.fromUci(u); if (!m) return; if (p.turn === 'w' || !i) l.push(`<b>${p.full}.</b>`); l.push(`<span>${p.san(m)}</span>`); p.play(m) }); $('#list').innerHTML = l.join(' ') || 'No moves yet.'; $('#list').scrollTop = 1e6 }
const act = { new: newGame, undo, hint: askHint, turn() { G.flip = !G.flip; turnLabels(); if (S.easy) setMen(); marks(); view(1); say(G.flip ? 'Black is at the bottom.' : 'White is at the bottom.') }, watch() { S.show = 0; watch(); press() }, show() { if (S.show) { S.show = 0; ctl.autoRotate = false; press(); say('Show stopped after this game.') } else parade() }, puzzle: () => puzzle(), again: () => puzzle((G.pick ?? 0) + 1), replay() { S.show = 0; replay(+$('#games').value) }, run() { G.run = !G.run; press(); if (G.run) roll(G.id) }, async next() { G.run = false; press(); if (!G.busy && G.list && G.line.length < G.list.length) play(G.pos.fromUci(G.list[G.line.length])) }, easy: () => setEasy(!S.easy), menu() { document.body.classList.toggle('open') }, mix() { const r = o => { const k = Object.keys(o).filter(x => x !== 'clear'); return k[Math.random() * k.length | 0] }; S.board = r(BOARDS); S.set = r(SETS); S.sky = SKIES[Math.random() * (SKIES.length - 1) | 0][0]; if (S.easy) setEasy(false); restyle(); press(); save() }, full() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()?.catch?.(() => { }) } catch { /* not allowed here */ } } };
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; const k = b.dataset.do; act[k]?.(); if (innerWidth < 980 && k !== 'menu' && k !== 'easy' && b.closest('#panel')) document.body.classList.remove('open') });
for (const k in TOG) $(TOG[k]).onclick = () => { S[k] = !S[k]; if (k === 'voice' && !S.voice) window.speechSynthesis?.cancel(); if (k === 'aspects') links(); if (k === 'fly' && !S.fly) ctl.autoRotate = false; press(); save(); say({ aspects: S.aspects ? 'Red lines attack. Green lines protect.' : 'Lines are off.', sound: `Sound is ${S.sound ? 'on' : 'off'}.`, voice: `Voice is ${S.voice ? 'on' : 'off'}.`, fly: `Camera moves are ${S.fly ? 'on' : 'off'}.` }[k]) };
$('#foe').onchange = e => { const v = e.target.value; S.foe = v === 'two' ? 'two' : 'cpu'; if (v !== 'two') S.level = +v; save(); if (S.foe === 'two' !== (G.mode === 'two') || !['cpu', 'two'].includes(G.mode)) newGame(); else say(`The computer is now ${LEVEL[S.level].toLowerCase()}.`) }; $('#you').onchange = e => { S.you = e.target.value; newGame() };
$('#type').onsubmit = e => { e.preventDefault(); const i = $('#word'); told(i.value); i.value = '' };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (SR && !window.claude) { const b = $('#mic'); b.hidden = false; b.onclick = () => { try { const r = new SR(); r.lang = 'en-US'; r.maxAlternatives = 5; b.textContent = 'Listening…'; r.onresult = e => { const a = [...e.results[0]].map(x => x.transcript); told(a.find(x => read(x).length === 1) || a[0]) }; r.onerror = () => say('I could not hear you. You can type the move instead.'); r.onend = () => { b.textContent = 'Say a move' }; r.start() } catch { b.hidden = true } } }
addEventListener('resize', () => { size(); view() });

/* ---------- start ---------- */
(async () => {
  const tag = location.hash.slice(1).toLowerCase(), hold = new URLSearchParams(location.search).has('hold');
  try { await Promise.all([unpack(), document.fonts?.load('700 40px Cinzel')]) } catch { $('#say').textContent = 'This browser is too old for the 3D board. Please try a newer one.'; return }
  if (tag === 'easy') S.easy = true; document.body.classList.toggle('easy', S.easy); if (S.easy) S.voice = saved.S ? S.voice : true; if (innerWidth < 980) document.body.classList.remove('open');
  dress(); worn = look().set + S.easy; size(); lay(); sky.set(look().sky, true); room(HUE[look().sky]); place(.5, 1.1, 30); cam.lookAt(0, 0, 0);
  const old = saved.game; if (tag === 'show') parade(); else if (tag === 'puzzle') puzzle(); else if (tag === 'watch') { watch(); press() } else if (old?.line?.length && !tag) { const id = begin(old.mode, { you: old.you, line: old.line }); if (G.pos.status()) newGame(); else { say('Welcome back. Your game is where you left it.'); press(); turn(id) } } else newGame();
  $('#wait')?.remove(); if (!hold) requestAnimationFrame(loop); window.chess3d = { G, S, Q, act, tick, draw, view, size, setEasy, restyle, told, replay, puzzle, parade, press, men: () => men, cam, ctl, choose, R, scene, sky }; document.body.dataset.ready = 1 })();
