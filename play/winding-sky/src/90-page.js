/* =====================================================================
   19. The page round the world: its name, the controls, what it knows about
   itself, and the loop that keeps the frame rate by giving up pixels first.
   ===================================================================== */
const $ = id => document.getElementById(id);
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const APP = { t: 0, last: 0, grow: 0, to: 0, maker: null, next: null, ready: false, cost: 0, fps: 0, shown: 0 };
const PACE = { step: 0, best: 16.7, avg: 16.7, bad: 0, good: 0, roof: 0, roofUntil: 0, query: null, gpu: 0, dpr: 1 };
const SHARPNESS = [1, .88, .77, .67, .58, .5, .43, .36];

/* how much this machine can do: time one tile of ground and see */
function gauge() {
  const name = EXT.info ? String(gl.getParameter(EXT.info.UNMASKED_RENDERER_WEBGL)) : '', soft = /swiftshader|llvmpipe|software|basic render/i.test(name); PACE.name = name; if (soft) return 'low';
  const t = tex2D(192, 192, EXT.f32 ? gl.RGBA32F : gl.RGBA16F, gl.RGBA, EXT.f32 ? gl.FLOAT : gl.HALF_FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE), f = fbo([t]), P = finish(PROGS.height), px = new Float32Array(4); applyDream(dream('winding sky')); FRAME.push(); WORLD.push(); plainState(); gl.viewport(0, 0, 192, 192); gl.useProgram(P.p);
  let best = 1e9; for (let i = 0; i < 4; i++) { const a = performance.now(); gl.uniform3f(P.u.uTile, i, 192, 0); fullscreen(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); best = Math.min(best, performance.now() - a); } gl.deleteFramebuffer(f); gl.deleteTexture(t);
  const small = matchMedia('(pointer: coarse)').matches; return best > 14 ? 'low' : best > 5 || small ? 'mid' : 'high';
}
function sharpen(raw) {                    // called once a frame with the time since the last one, in milliseconds
  if (EXT.timer) { const E = EXT.timer, q = PACE.query; if (q && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(E.GPU_DISJOINT_EXT)) PACE.gpu = mix(PACE.gpu || 0, gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6, .2); gl.deleteQuery(q); PACE.query = null; } }
  if (raw > 250) return; PACE.avg = mix(PACE.avg, raw, .06); const now = performance.now(), late = PACE.avg > 19.5, spare = PACE.gpu ? PACE.gpu < 9 : PACE.avg < 17.4;
  PACE.bad = late ? PACE.bad + raw : 0; PACE.good = !late && spare ? PACE.good + raw : 0;
  if (PACE.bad > 700 && PACE.step < SHARPNESS.length - 1) { PACE.roof = PACE.step + 1; PACE.roofUntil = now + 20000; PACE.step += PACE.avg > 34 ? Math.min(2, SHARPNESS.length - 1 - PACE.step) : 1; PACE.bad = 0; PACE.avg = 16.7; }
  else if (PACE.good > 2600 && PACE.step > 0 && (now > PACE.roofUntil || PACE.step > PACE.roof)) { PACE.step--; PACE.good = 0; }
}
function fitCanvas() { const s = SHARPNESS[PACE.step] * PACE.dpr, w = Math.max(160, Math.round(innerWidth * s)), h = Math.max(120, Math.round(innerHeight * s)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }

/* ---- naming a world ---- */
function nameWorld(text) { APP.next = dream(text); APP.to = 0; say('world', titleOf(APP.next.name)); try { history.replaceState(null, '', '#' + APP.next.name.replace(/ /g, '-')); } catch (e) { /* a page inside a frame may not be allowed to */ } }
function say(id, text) { const e = $(id); if (e && e.textContent !== text) e.textContent = text; }
const hourAt = p => ((12 + Math.atan2(Math.sin(Math.atan2(SKY.sun[2], SKY.sun[0]) - Math.atan2(p[2], p[0])), Math.cos(Math.atan2(SKY.sun[2], SKY.sun[0]) - Math.atan2(p[2], p[0]))) * 12 / PI) % 24 + 24) % 24;
function setHour(p, h) { SKY.spin -= (h - hourAt(p)) * PI / 12; placeSky(); RT.cut = true; }
function settleIn() {                      // the ground is ready: put everyone in their places
  const D = DREAM; startFlight(); if (D.hour !== BASE.hour) setHour(BIRD.p, D.hour); tuneSound(D.seed); const d = RIV.dipDir; EYE.yaw = Math.atan2(d[2], d[0]) + .5; EYE.tilt = clamp(Math.asin(clamp(d[1], -1, 1)) * .5 + .1, -.4, .55);
  APP.to = 1; APP.ready = true; document.body.classList.add('ready'); const h = D.heard; say('heard', h.length ? `Heard: ${h.join(', ')}` : D.name === 'winding sky' ? 'Same words, same world' : 'No words I know, so your spelling decided it'); say('worldNow', titleOf(D.name)); showSigns(); showNotes(true);
}

/* ---- gates ---- */
function showSigns() { SIGNS.forEach((n, k) => { const e = $('s' + k); if (!e) return; e.classList.toggle('lit', !!GATE.lit[k]); e.setAttribute('aria-label', `${n}, ${GATE.lit[k] ? 'lit' : 'not lit yet'}`); }); }
let hush = 0;
function onGate(k, fresh) {
  chime(k, GATE.count >= 12 && fresh); showSigns(); if (EYE.want > .5) return; const c = GATE.of[k], d = [0, 0, 0]; let n = 0; ecliptic(d, (k + .5) / 12 * TAU, 0); const sun = Math.acos(clamp(dot(d, SKY.sun), -1, 1)) / DEG, up = dot(d, norm([0, 0, 0], BIRD.p)) > .7, dark = dot(BIRD.u, SKY.sun) < -.1;
  say('gateName', SIGNS[k]); say('gateNote', GATE.count >= 12 && fresh ? 'All twelve. Every constellation is lit now, all 88.' : sun < 32 ? 'Its stars are lost in the Sun this month' : up && dark ? 'Look up: these are its stars' : up ? 'Its stars are overhead, behind the daylight' : `${GATE.count} of 12 lit`);
  const T = $('gate'); T.classList.add('on'); clearTimeout(hush); hush = setTimeout(() => T.classList.remove('on'), GATE.count >= 12 && fresh ? 9000 : 3800);
}

/* ---- field notes ---- */
const nf = new Intl.NumberFormat('en-US');
const NOTES = {};
function showNotes(all) {
  if (all) {
    const S = SKY.eph, M = S.Moon, sign = b => SIGNS[Math.floor(((b.lon % 360) + 360) % 360 / 30)], up = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].map(n => `${n} in ${sign(S[n])}`).join(', ');
    say('nLand', `${(FACTS.land * 100).toFixed(1)}%`); say('nHigh', `${FACTS.high.toFixed(0)} m`); say('nRiver', `${nf.format(Math.round(FACTS.river))} m`); say('nTrees', nf.format(FACTS.trees)); say('nHouses', FACTS.houses ? `${FACTS.houses} in ${FACTS.towns} villages` : 'none'); say('nWhales', nf.format(FACTS.whales));
    say('nMoon', `${(M.lit * 100).toFixed(1)}% lit, ${M.waxing ? 'growing' : 'shrinking'}, in ${sign(M)}`); say('nSun', `in ${sign(S.Sun)}`); say('nPlanets', up); say('nStars', `${nf.format(STAR.n)} real stars, 88 constellations`);
  }
  say('nFps', `${Math.round(APP.fps)} a second`); say('nCpu', `${APP.cost.toFixed(2)} ms`); say('nCalls', `${STATS.calls}`); say('nTris', nf.format(Math.round(STATS.tris))); say('nSize', `${RT.w} × ${RT.h}`); say('nGpu', PACE.gpu ? `${PACE.gpu.toFixed(1)} ms` : 'not reported'); const h = hourAt(BIRD.p); say('hourText', `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`); if (document.activeElement !== $('hour')) $('hour').value = h.toFixed(2);
}

/* ---- the loop ---- */
function tick(now) {
  requestAnimationFrame(tick); const raw = now - APP.last; APP.last = now; if (document.hidden || gl.isContextLost()) return; const start = performance.now(), dt = Math.min(raw / 1000, .05); APP.t += dt; APP.fps = mix(APP.fps || 60, 1000 / Math.max(raw, 1), .08);
  APP.grow = APP.to > APP.grow ? Math.min(APP.to, APP.grow + dt / (CALM ? .6 : 3.4)) : Math.max(APP.to, APP.grow - dt / .75);
  if (APP.next && APP.grow <= 0 && !APP.maker) { APP.maker = growWorld(APP.next); APP.next = null; }
  if (APP.maker) { const until = performance.now() + 9; let r; do { r = APP.maker.next(); if (!r.done) grown(r.value); } while (!r.done && performance.now() < until); if (r.done) { APP.maker = null; if (!APP.next) settleIn(); } gl.flush(); }
  if (!APP.ready) return; const g = APP.grow; F.uMisc[0] = g * g * (3 - 2 * g);
  if (RIV.tex && !APP.maker) fly(dt, APP.t); fitCanvas(); const w = canvas.width, h = canvas.height; moveEye(dt, APP.t, w, h);
  let q = null; if (EXT.timer && !PACE.query) { q = gl.createQuery(); gl.beginQuery(EXT.timer.TIME_ELAPSED_EXT, q); } if (!APP.maker || APP.grow > 0) renderFrame(APP.t, dt, w, h, STILL); if (q) { gl.endQuery(EXT.timer.TIME_ELAPSED_EXT); PACE.query = q; }
  if (!APP.maker) sharpen(raw); if ((RT.frame & 7) === 0) hearWorld(BIRD.v, EYE.far < .5 ? sstep(40, 6, nearestOnRiver.d) : 0, sstep(60, 6, CAM.alt) * (heightAt(BIRD.u) < 0 ? 1 : .15), dot(BIRD.u, SKY.sun) < -.05);
  APP.cost = mix(APP.cost || 1, performance.now() - start, .05); if (now - APP.shown > 500 && $('notes').classList.contains('open')) { APP.shown = now; showNotes(false); }
}
const STILL = {};
function grown(p) { $('bar').style.transform = `scaleX(${p})`; say('stage', p < .1 ? 'Placing the coast' : p < .74 ? 'Raising and carving the land' : p < .9 ? 'Measuring it' : 'Laying the river, planting trees'); document.body.classList.toggle('growing', p < 1); }

/* ---- hands ---- */
function goDown() { EYE.want = 0; BIRD.idle = 99; document.body.classList.add('flying'); $('poster').inert = true; $('hud').inert = false; canvas.focus({ preventScroll: true }); startSound(); if (SOUND.ctx) SOUND.ctx.resume(); }
function goUp() { EYE.want = 1; document.body.classList.remove('flying'); $('poster').inert = false; $('hud').inert = true; $('gate').classList.remove('on'); openNotes(false); $('fly').focus({ preventScroll: true }); }
function openNotes(on) { $('notes').classList.toggle('open', on); $('notes').inert = !on; $('notesBtn').setAttribute('aria-expanded', String(on)); if (on) { showNotes(true); $('closeNotes').focus(); } }
function setSound(on) { SOUND.on = on; for (const id of ['sound', 'sound2']) { const b = $(id); b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = on ? 'Sound on' : 'Sound off'; } if (on && document.body.classList.contains('flying')) { startSound(); if (SOUND.ctx) SOUND.ctx.resume(); } }
function wire() {
  const signs = $('signs'); GLYPHS.forEach((g, k) => { const li = document.createElement('li'), [x0, y0, x1, y1] = g.b, s = Math.max(x1 - x0, y1 - y0) * 1.1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; li.id = 's' + k; li.setAttribute('role', 'img'); li.innerHTML = `<svg viewBox="${cx - s / 2} ${-cy - s / 2} ${s} ${s}" aria-hidden="true"><path transform="scale(1 -1)" d="${g.d}"/></svg>`; signs.append(li); });
  $('name').addEventListener('submit', e => { e.preventDefault(); const v = $('words').value.trim(); if (v) nameWorld(v); $('words').blur(); }); $('ideas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { $('words').value = b.textContent; nameWorld(b.textContent); } });
  $('fly').addEventListener('click', goDown); $('leave').addEventListener('click', goUp); $('notesBtn').addEventListener('click', () => openNotes(!$('notes').classList.contains('open'))); $('closeNotes').addEventListener('click', () => { openNotes(false); $('notesBtn').focus(); }); for (const id of ['sound', 'sound2']) $(id).addEventListener('click', () => setSound(!SOUND.on)); $('hour').addEventListener('input', e => { setHour(BIRD.p, +e.target.value); showNotes(false); });
  const KEY = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'boost', Shift: 'boost' }, K = PILOT.keys, busy = e => /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
  addEventListener('keydown', e => { if (busy(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { if ($('notes').classList.contains('open')) openNotes(false); else if (EYE.want < .5) goUp(); return; } const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || EYE.want > .5) return; if (e.target.tagName === 'BUTTON' && e.key === ' ') return; K.add(k); e.preventDefault(); });
  addEventListener('keyup', e => { const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) K.delete(k); }); addEventListener('blur', () => { K.clear(); PILOT.drag = null; PILOT.boost = false; });
  const down = new Map(); canvas.addEventListener('pointerdown', e => { down.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } if (down.size === 1) PILOT.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; else PILOT.boost = true; });
  canvas.addEventListener('pointermove', e => { const D = PILOT.drag, p = down.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (EYE.want > .5) { EYE.yaw += dx * .0052; EYE.tilt = clamp(EYE.tilt + dy * .004, -1.2, 1.2); } else if (D && D.id === e.pointerId) { D.x = clamp((e.clientX - D.x0) / 110, -1, 1); D.y = clamp((D.y0 - e.clientY) / 110, -1, 1); } });
  const up = e => { down.delete(e.pointerId); if (down.size < 2) PILOT.boost = false; if (PILOT.drag && PILOT.drag.id === e.pointerId) PILOT.drag = null; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, up);
  let far = 0; canvas.addEventListener('wheel', e => { e.preventDefault(); const k = clamp(e.deltaY, -120, 120); if (EYE.want > .5) { EYE.dist = clamp(EYE.dist * Math.exp(k * .0012), 1180, 3200); if (EYE.dist <= 1190 && k < 0) { EYE.dist = 1880; goDown(); } } else { EYE.back = clamp(EYE.back * Math.exp(k * .0014), 6.5, 34); far = EYE.back >= 33.9 && k > 0 ? far + k : 0; if (far > 360) { far = 0; EYE.back = 10.5; goUp(); } } }, { passive: false });
  addEventListener('hashchange', () => { const n = fromHash(); if (n && n !== DREAM.name) nameWorld(n); }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); document.body.classList.add('lost'); }); const fit = () => { PACE.dpr = Math.min(devicePixelRatio || 1, Q.dpr); const wide = innerWidth > 860 && innerWidth > innerHeight * 1.05; EYE.shift = wide ? -.185 : 0; EYE.shiftY = wide ? 0 : -.30 * clamp(innerHeight / innerWidth / 1.6, .6, 1.05); EYE.fov = (wide ? 42 : 46) * DEG; }; addEventListener('resize', fit); fit();
}
const fromHash = () => decodeURIComponent(location.hash.slice(1)).replace(/-/g, ' ').trim();
async function start() {
  if (!gl || !(EXT.f32 || EXT.f16)) { document.body.classList.add('none'); return; } const pause = () => new Promise(r => setTimeout(r, 0)); say('stage', 'Folding the paper'); await pause();
  const all = Object.values(PROGS); if (EXT.par) for (let n = 0; n < all.length;) { n = all.filter(linked).length; $('bar').style.transform = `scaleX(${n / all.length * .3})`; await new Promise(r => setTimeout(r, 40)); }
  for (let i = 0; i < all.length; i++) { finish(all[i]); if (i % 6 === 5) await pause(); } const tier = new URLSearchParams(location.search).get('tier'); Q = TIERS[tier] || TIERS[gauge()]; buildAll(); SKY.eph = ephemeris(new Date()); wire(); setSound(true); const name = fromHash() || 'winding sky'; $('words').value = name === 'winding sky' ? '' : name; nameWorld(name); APP.last = performance.now(); requestAnimationFrame(tick);
}
