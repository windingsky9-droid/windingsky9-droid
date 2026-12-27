/* dev harness only */
window.DEV = {
  /* let the autopilot fly for so many seconds and leave the camera where it ends up */
  pilot(sec, w = 16, h = 9) { onGate = () => {}; startFlight(); EYE.want = 0; EYE.far = 0; copy(lag, BIRD.f); let t = 0; const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { t = i / 60; fly(1 / 60, t); moveEye(1 / 60, t, w, h); } RT.cut = true; return { gates: GATE.count, sun: +dot(BIRD.u, SKY.sun).toFixed(2), alt: +(len(BIRD.p) - RADIUS).toFixed(0), s: +(BIRD.s - RIV.dip).toFixed(1) }; },
  async init(tier = 'high', opts = {}) {
    const t0 = performance.now(); Q = { ...TIERS[tier], ...opts }; for (const k in PROGS) finish(PROGS[k]); const t1 = performance.now(); buildAll();
    SKY.eph = ephemeris(new Date('2026-12-23T19:00:00Z')); return { compile: t1 - t0, total: performance.now() - t0 };
  },
  make(over = {}) {
    const D = typeof over === 'string' ? dream(over) : { ...BASE, seed: hashText('winding sky'), ...over }, t0 = performance.now(); let step = t0, slow = 0; for (const p of growWorld(D)) { const n = performance.now(); slow = Math.max(slow, n - step); step = n; }
    gl.finish(); F.uMisc[0] = 1; RT.cut = true; return { ms: performance.now() - t0, slow, ...FACTS };
  },
  /* look from above ground point (lat, lon) */
  ground(lat, lon, alt, yaw, pitch, fov = 60) {
    const la = lat * DEG, lo = lon * DEG, d = [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)], h = Math.max(heightAt(d), 0) + alt;
    scale(CAM.p, d, RADIUS + h); let e = cross([0, 0, 0], [0, 1, 0], d); norm(e, e); const n = cross([0, 0, 0], d, e); const a = yaw * DEG, p = pitch * DEG;
    const f = [0, 1, 2].map(i => (n[i] * Math.cos(a) + e[i] * Math.sin(a)) * Math.cos(p) + d[i] * Math.sin(p)); norm(CAM.f, f); cross(CAM.r, CAM.f, d); norm(CAM.r, CAM.r); cross(CAM.u, CAM.r, CAM.f); CAM.fov = fov * DEG; CAM.near = clamp(alt * .02, .2, 20); CAM.far = 4000; RT.cut = true; return h - alt;
  },
  orbit(lat, lon, dist, fov = 40) {
    const la = lat * DEG, lo = lon * DEG, d = [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)]; scale(CAM.p, d, dist); scale(CAM.f, d, -1); cross(CAM.r, CAM.f, [0, 1, 0]); norm(CAM.r, CAM.r); cross(CAM.u, CAM.r, CAM.f); CAM.fov = fov * DEG; CAM.near = Math.max(1, (dist - 760) * .5); CAM.far = dist + 800; RT.cut = true;
  },
  shot(w, h, n = 12, t = 10) { canvas.width = w; canvas.height = h; const a = performance.now(); for (let i = 0; i < n; i++) renderFrame(t, 1 / 60, w, h, { still: i + 1 }); gl.finish(); return { ms: performance.now() - a, ...STATS, nLand, nSea, nShadow, err: gl.getError() }; },
  hdr() { const w = RT.w, h = RT.h, a = new Float32Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.fOut); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); const o = new Uint16Array(w * h * 3); for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = Math.min(65535, Math.max(0, Math.log2(Math.max(a[i * 4 + k], 1e-6)) + 20) * 2200); let s = ''; const b = new Uint8Array(o.buffer); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return { w, h, e: exposure, d: btoa(s) }; },
  /* beside the river: s samples from the dip, side and up in metres, looking along it */
  river(s, side, up, yaw = 0, pitch = 0, fov = 62) {
    const c = [0, 0, 0], t = [0, 0, 0]; riverAt(c, t, RIV.dip + s); const d = norm([0, 0, 0], c), r = norm([0, 0, 0], cross([0, 0, 0], t, d)); madd(CAM.p, c, r, side); madd(CAM.p, CAM.p, d, up);
    const l = Math.max(len(CAM.p), RADIUS + Math.max(heightAt(norm([0, 0, 0], CAM.p)), 0) + 1.5); norm(CAM.p, CAM.p); scale(CAM.p, CAM.p, l); norm(d, CAM.p);
    const f = tangent([0, 0, 0], t, d); spin(f, f, d, -yaw * DEG); const x = cross([0, 0, 0], f, d); spin(f, f, norm(x, x), pitch * DEG); copy(CAM.f, f); cross(CAM.r, CAM.f, d); norm(CAM.r, CAM.r); cross(CAM.u, CAM.r, CAM.f); CAM.fov = fov * DEG; CAM.near = .3; CAM.far = 4000; RT.cut = true;
    return { alt: len(CAM.p) - RADIUS, len: RIV.len, wet: RIV.wet };
  },
  look(p, q, fov = 55) { copy(CAM.p, p); const d = norm([0, 0, 0], p); for (let k = 0; k < 3; k++) CAM.f[k] = q[k] - p[k]; norm(CAM.f, CAM.f); cross(CAM.r, CAM.f, d); norm(CAM.r, CAM.r); cross(CAM.u, CAM.r, CAM.f); CAM.fov = fov * DEG; CAM.near = .3; CAM.far = 4000; RT.cut = true; },
  /* stand dist metres from direction d at bearing a, up metres high, looking at a point lift metres above it */
  at(d, h, dist, a, up, lift = 2, fov = 55) { const t = tangent([0, 0, 0], [.3, .9, .2], d); spin(t, t, d, a * DEG); const e = [0, 1, 2].map(k => d[k] + t[k] * dist / RADIUS); norm(e, e); const g = Math.max(heightAt(e), 0); DEV.look(scale([0, 0, 0], e, RADIUS + Math.max(g + up, h)), scale([0, 0, 0], d, RADIUS + h + lift), fov); return { ground: g, sun: dot(d, SKY.sun) }; },
  town(i, dist, a, up, fov) { const t = TOWN.list[i]; return DEV.at(t.d, t.h, dist, a, up, 2, fov); },
  crane(ahead, side, up, turnBy = 0, bank = 0, ph = 1) { const p = [0, 1, 2].map(k => CAM.p[k] + CAM.f[k] * ahead + CAM.r[k] * side + CAM.u[k] * up), d = norm([0, 0, 0], p), f = tangent([0, 0, 0], CAM.f, d); spin(f, f, d, turnBy * DEG); putThing(PAPER.cranes, 0, p, 1, f, d, bank, ph, 1, 0, 0); PAPER.cranes.n = 1; sendHerd(PAPER.cranes); set4(F.uBird, p[0], p[1], p[2], 0); },
  /* put the sun at a given hour for longitude lon */
  hour(lon, h) { for (let i = 0; i < 2; i++) { SKY.spin = 0; placeSky(); const sl = Math.atan2(SKY.sun[2], SKY.sun[0]), want = lon * DEG + (h - 12) / 12 * PI; SKY.spin = sl - want; placeSky(); const g = Math.atan2(SKY.sun[2], SKY.sun[0]); if (Math.abs(Math.sin((g - want) / 2)) > .02) { SKY.spin = -(sl - want); placeSky(); } } return SKY.sun; },
};
