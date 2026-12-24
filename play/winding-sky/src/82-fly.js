/* =====================================================================
   17. Flying. Left alone, the crane rides beside the river and shows you the
   planet. Touch the controls and it is yours: it banks into turns, lifts
   itself over ground it is about to hit, and the river carries it along.
   ===================================================================== */
const BIRD = { p: [0, 700, 0], f: [0, 0, 1], u: [0, 1, 0], v: 30, bank: 0, climb: 0, beat: 0, power: 1, s: 0, drift: 1, onRiver: -1, wake: 0, idle: 0, wet: 9 };
const PILOT = { x: 0, y: 0, boost: false, keys: new Set(), pull: 0, drag: null };       // what the hands are asking for, -1..1
const EYE = { p: [0, 0, 0], f: [0, 0, 1], u: [0, 1, 0], far: 1, want: 1, yaw: .4, tilt: .26, dist: 1880, spinning: .02, back: 10.5, side: 0, up: 3 };
const fA = [0, 0, 0], fB = [0, 0, 0], fC = [0, 0, 0], fU = [0, 0, 0], fR = [0, 0, 0], fF = [0, 0, 0], lag = [0, 0, 1], lagU = [0, 1, 0];
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
function startFlight() { BIRD.s = RIV.start; BIRD.drift = 1; BIRD.idle = 99; BIRD.onRiver = -1; const r = riverAt(BIRD.p, BIRD.f, BIRD.s); norm(BIRD.u, BIRD.p); madd(BIRD.p, BIRD.p, BIRD.u, r + 3); copy(lag, BIRD.f); FLOCK.length = 0; }
/* the place beside the river the crane keeps to when nobody is steering, t seconds into its weave */
function railAt(o, s, t) {
  const r = riverAt(o, fC, s); norm(fU, o); cross(fR, fC, fU); norm(fR, fR); const side = Math.sin(t * .19) * .92 + Math.sin(t * .083 + 1) * .45; madd(o, o, fR, side * r * 1.18); return madd(o, o, fU, r * (.80 + .34 * Math.sin(t * .23 + 2) + .18 * Math.abs(side)) + 1.1);
}
function fly(dt, t) {
  const B = BIRD, K = PILOT.keys, kx = (K.has('right') ? 1 : 0) - (K.has('left') ? 1 : 0), ky = (K.has('up') ? 1 : 0) - (K.has('down') ? 1 : 0), boost = PILOT.boost || K.has('boost'), hands = !!(kx || ky || PILOT.drag || boost);
  const free = EYE.want < .5; PILOT.x += ((PILOT.drag ? PILOT.drag.x : kx) - PILOT.x) * damp(7, dt); PILOT.y += ((PILOT.drag ? PILOT.drag.y : ky) - PILOT.y) * damp(7, dt);
  B.idle = hands && free ? 0 : B.idle + dt; B.onRiver = nearestOnRiver(B.p); const close = nearestOnRiver.d;
  const rest = CALM ? 3 : 13; if (B.idle === 0) B.drift = Math.max(0, B.drift - dt * 1.6); else if (B.idle > rest && close < 170) { if (B.drift === 0) B.s = B.onRiver + 6; B.drift = Math.min(1, B.drift + dt * .22); }
  norm(B.u, B.p); const D = sstep(0, 1, B.drift), pace = CALM ? 20 : 41; copy(fF, B.p);
  if (B.drift < 1) {                       // hands on
    const want = clamp(PILOT.x, -1, 1) * 1.02; B.bank += (want - B.bank) * damp(4.2, dt); spin(B.f, B.f, B.u, -Math.tan(B.bank) * 1.02 * dt * mix(1, .72, sstep(30, 60, B.v)));
    let rise = clamp(PILOT.y, -1, 1) * .78; const alt = len(B.p) - RADIUS;
    for (let k = 1; k < 4; k++) { madd(fA, B.p, B.f, B.v * .55 * k); norm(fA, fA); const need = Math.max(heightAt(fA), 0) + 2.6 + k * .8 - alt; rise = Math.max(rise, Math.atan2(need, B.v * .55 * k) * 1.25); }
    if (alt > 190) rise = Math.min(rise, (205 - alt) * .03); B.climb += (clamp(rise, -1, 1.15) - B.climb) * damp(3.4, dt);
    const ride = B.wet < 2.2 ? 1 : 0, pull = (boost ? 56 : 27) - Math.sin(B.climb) * 13 + ride * 24; B.v += (pull - B.v) * damp(1.3, dt);
    if (ride) { riverAt(fA, fB, B.onRiver); if (dot(fB, B.f) < 0) scale(fB, fB, -1); const k = damp(.9 * (1 - Math.min(1, Math.abs(PILOT.x) * 1.6)), dt); lerp3(B.f, B.f, fB, k); }
    tangent(B.f, B.f, B.u); const c = Math.cos(B.climb), s = Math.sin(B.climb); for (let k = 0; k < 3; k++) fF[k] = B.p[k] + (B.f[k] * c + B.u[k] * s) * B.v * dt; norm(fA, fF); const floor = RADIUS + Math.max(heightAt(fA), 0) + 1.5, l = len(fF); if (l < floor) scale(fF, fA, mix(l, floor, damp(12, dt)));
  }
  if (B.drift > 0) {                       // hands off
    B.s += pace * dt / RIV.len * RIV.n; railAt(fA, B.s, t); railAt(fB, B.s + .8 / RIV.len * RIV.n * 5, t + .1); for (let k = 0; k < 3; k++) fB[k] -= fA[k]; norm(fB, fB);
    cross(fR, B.f, fB); const turn = -dot(fR, B.u); lerp3(fF, fF, fA, B.drift >= 1 ? 1 : D * damp(3 + 30 * D, dt)); const k = B.drift >= 1 ? damp(9, dt) : D * damp(4, dt); lerp3(B.f, B.f, fB, k); norm(B.f, B.f); B.bank += (clamp(turn * 26 + Math.cos(t * .19) * .26, -.8, .8) - B.bank) * D * damp(2, dt); B.climb += (Math.asin(clamp(dot(fB, B.u), -1, 1)) - B.climb) * D * damp(4, dt); if (D > .5) B.v = mix(B.v, pace, damp(2, dt));
  }
  copy(B.p, fF); norm(B.u, B.p); B.wet = inRiver(B.p, B.onRiver);
  const work = clamp(.55 + B.climb * 1.5 + (boost ? .5 : 0) + Math.abs(B.bank) * .15, .12, 1.25); B.power += (work - B.power) * damp(1.6, dt); B.beat += dt * mix(2.2, 8.4, sat01(B.power)); B.wake += (((B.wet < 1.35 || len(B.p) - RADIUS < 1.9) ? 1 : 0) - B.wake) * damp(5, dt);
  set4(F.uBird, B.p[0], B.p[1], B.p[2], B.wake); passGates(); flockUp(dt, t);
}
const sat01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
let lastGate = -1;
function passGates() {
  for (let k = 0; k < 12; k++) { const r = riverAt(fA, fB, RIV.gate[k]); norm(fC, fA); madd(fA, fA, fC, r * .5); let x = 0, y = 0; for (let j = 0; j < 3; j++) { const q = BIRD.p[j] - fA[j]; x += q * fB[j]; y += q * q; } if (Math.abs(x) < 5 && y - x * x < r * r * 4) { if (lastGate !== k) { lastGate = k; const fresh = lightGate(k); GATE.flash[k] = 1; if (fresh) joinFlock(k); onGate(k, fresh); } return; } } lastGate = -1;
}
/* one small crane joins for every gate, and they fly in a loose skein behind the first */
const FLOCK = [];
function joinFlock(k) { const n = FLOCK.length; FLOCK.push({ p: [...BIRD.p], v: [0, 0, 0], side: (n & 1 ? 1 : -1) * (2.2 + (n >> 1) * 1.7), back: 2.4 + (n >> 1) * 2.1, up: .6 * Math.sin(n * 2.3), hue: 1 + n % 2, ph: n * 1.3 }); }
const kP = [0, 0, 0], kR = [0, 0, 0], kF = [0, 0, 0];
function flockUp(dt, t) {
  const H = PAPER.cranes, B = BIRD, g = F.uMisc[0]; cross(kR, B.f, B.u); norm(kR, kR); for (let k = 0; k < 3; k++) kF[k] = B.f[k] * Math.cos(B.climb) + B.u[k] * Math.sin(B.climb);
  H.n = 0; putThing(H, H.n++, B.p, 1 * g, kF, B.u, -B.bank, B.beat, .35 + .75 * sat01(B.power), 0, 0);
  for (let i = 0; i < FLOCK.length; i++) { const c = FLOCK[i], w = Math.sin(t * .7 + c.ph); for (let k = 0; k < 3; k++) kP[k] = B.p[k] + kR[k] * (c.side + w * .4) - B.f[k] * (c.back + w * .5) + B.u[k] * (c.up + .5 * Math.sin(t * .9 + c.ph * 2)); const q = damp(2.6, dt); for (let k = 0; k < 3; k++) { const d = (kP[k] - c.p[k]) * q; c.p[k] += d + B.f[k] * B.v * dt * (1 - q) * .9; } putThing(H, H.n++, c.p, .42 * g, kF, B.u, -B.bank * .8 + w * .1, B.beat * 1.35 + c.ph * 3, 1, 0, c.hue); }
  sendHerd(H);
}

/* ---- the eye: behind the crane, or far away in space, or anywhere on the way between ---- */
function pose(o, f, u) { copy(CAM.p, o); norm(CAM.f, f); cross(CAM.r, CAM.f, u); norm(CAM.r, CAM.r); cross(CAM.u, CAM.r, CAM.f); }
const eA = [0, 0, 0], eF = [0, 0, 0], eU = [0, 0, 0], oA = [0, 0, 0], oF = [0, 0, 0], oU = [0, 0, 0], eX = [0, 0, 0];
function moveEye(dt, t, w, h) {
  const B = BIRD, tall = clamp(h / w, .5, 2.2); EYE.far += (EYE.want - EYE.far) * damp(EYE.want < .5 ? 1.05 : 1.5, dt); if (Math.abs(EYE.want - EYE.far) < .0004) EYE.far = EYE.want;
  /* near: follow with a little lag, look a little ahead, never go underground */
  lerp3(lag, lag, B.f, damp(3.2, dt)); tangent(lag, lag, B.u); const D = sstep(0, 1, B.drift) * (CALM ? .3 : 1), a = D * (.62 * Math.sin(t * .097) + .34 * Math.sin(t * .041 + 2)), back = EYE.back * (1 + .28 * D * Math.sin(t * .061 + 1)) * mix(1, 1.25, sstep(1, 1.9, tall)), lift = EYE.up + D * (1.2 + 1.9 * Math.sin(t * .073)) - B.climb * 4.5; spin(eF, lag, B.u, a);
  for (let k = 0; k < 3; k++) eA[k] = B.p[k] - eF[k] * back + B.u[k] * lift; norm(eX, eA); const floor = RADIUS + Math.max(heightAt(eX), 0) + 1.3, l = len(eA); if (l < floor) scale(eA, eX, floor);
  for (let k = 0; k < 3; k++) eF[k] = B.p[k] + lag[k] * 7 + B.u[k] * (1.5 + B.climb * 4) - eA[k]; norm(eF, eF); cross(eX, eF, B.u); norm(eX, eX); for (let k = 0; k < 3; k++) eU[k] = B.u[k] + eX[k] * Math.sin(B.bank) * .34; const fovN = (mix(56, 70, sstep(26, 62, B.v)) + sstep(1, 1.9, tall) * 14) * DEG;
  if (EYE.far > .0005) {
    /* far: a slow circle round the planet */
    if (!CALM && !PILOT.drag) EYE.yaw += dt * EYE.spinning * Math.cos(t * .045); const ct = Math.cos(EYE.tilt), dist = EYE.dist * Math.max(1, tall * 1.12); set3(oU, Math.cos(EYE.yaw) * ct, Math.sin(EYE.tilt), Math.sin(EYE.yaw) * ct); scale(oA, oU, dist); scale(oF, oU, -1); cross(eX, oF, NORTH); norm(eX, eX); cross(oU, eX, oF);
    /* leave the planet a little to one side so the words have room */
    const off = EYE.shift || 0, offY = EYE.shiftY || 0; for (let k = 0; k < 3; k++) oF[k] += eX[k] * off + oU[k] * offY; norm(oF, oF);
    const x = EYE.far, q = x * x * (3 - 2 * x), la = len(eA), lo = len(oA); norm(eX, eA); norm(fA, oA); const c = clamp(dot(eX, fA), -1, 1), an = Math.acos(c), sn = Math.sin(an), turn = Math.pow(q, 1.5), k1 = sn > 1e-3 ? Math.sin((1 - turn) * an) / sn : 1 - turn, k2 = sn > 1e-3 ? Math.sin(turn * an) / sn : turn;
    const alt = Math.exp(mix(Math.log(la - RADIUS + 8), Math.log(lo - RADIUS + 8), q)) - 8 + RADIUS; for (let k = 0; k < 3; k++) fB[k] = eX[k] * k1 + fA[k] * k2; norm(fB, fB); scale(eA, fB, alt); const look = sstep(.12, .92, q); lerp3(eF, eF, oF, look); lerp3(eU, eU, oU, look); CAM.fov = mix(fovN, EYE.fov || 40 * DEG, q);
  } else CAM.fov = fovN;
  pose(eA, eF, eU); const al = len(CAM.p) - RADIUS; CAM.near = clamp((al - 95) * .5, .28, 900); CAM.far = al + RADIUS * 2 + 260; if (al < 200) CAM.far = 3200; CAM.focus = EYE.far < .3 ? B.p : CAM.p;
}
