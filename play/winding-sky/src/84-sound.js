/* =====================================================================
   18. Sound, all of it made here: a slow chord, bells that wander over a
   five-note scale, wind that follows your speed and water that follows the
   river. Nothing is loaded, and nothing plays until you ask.
   ===================================================================== */
const SOUND = { on: true, ctx: null, next: 0, chord: 0, until: 0 };
const SCALES = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 2, 5, 7, 9], [0, 2, 3, 7, 9], [0, 4, 7, 9, 11]], CHORDS = [[0, 7, 12, 16], [-3, 4, 9, 16], [-5, 2, 7, 14], [-7, 5, 9, 12]];
function startSound() {
  if (SOUND.ctx || !SOUND.on) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const C = SOUND.ctx = new AC(), out = SOUND.out = C.createGain(), squash = C.createDynamicsCompressor(); out.gain.value = 0; out.connect(squash); squash.connect(C.destination);
  const rate = C.sampleRate, room = C.createBuffer(2, rate * 3.4, rate), hiss = C.createBuffer(1, rate * 4, rate); for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6) * (i < 900 ? i / 900 : 1); } const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  const hall = SOUND.hall = C.createConvolver(), wet = C.createGain(); hall.buffer = room; wet.gain.value = .55; hall.connect(wet); wet.connect(out);
  const noise = (type, f, q) => { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = hiss; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(0, Math.random() * 3); return { b, g }; };
  SOUND.wind = noise('bandpass', 420, .7); SOUND.water = noise('bandpass', 1500, .5); SOUND.surf = noise('lowpass', 420, .3);
  SOUND.pad = CHORDS[0].map((n, i) => { const g = C.createGain(), f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620 - i * 60; g.gain.value = .045 - i * .006; f.connect(g); g.connect(hall); const o = [-4, 5].map(cents => { const o = C.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.detune.value = cents; o.connect(f); o.start(); return o; }); return o; });
  SOUND.next = C.currentTime + 2; SOUND.until = 0;
}
const pitch = n => SOUND.root * Math.pow(2, n / 12);
function bell(n, when, loud, long = 2.6) {
  const C = SOUND.ctx, f = pitch(n), g = C.createGain(), g2 = C.createGain(), a = C.createOscillator(), b = C.createOscillator(), pan = C.createStereoPanner ? C.createStereoPanner() : C.createGain(); if (pan.pan) pan.pan.value = Math.random() * 1.2 - .6;
  a.frequency.value = f; b.frequency.value = f * 2.756; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + .006); g.gain.exponentialRampToValueAtTime(1e-4, when + long); g2.gain.setValueAtTime(loud * .5, when); g2.gain.exponentialRampToValueAtTime(1e-4, when + .32);
  a.connect(g); b.connect(g2); g.connect(pan); g2.connect(pan); pan.connect(SOUND.hall); const dry = C.createGain(); dry.gain.value = .32; pan.connect(dry); dry.connect(SOUND.out); a.start(when); b.start(when); a.stop(when + long); b.stop(when + .4);
}
function chime(k, all) { if (!SOUND.ctx || !SOUND.on) return; const S = SCALES[SOUND.scale || 0], t = SOUND.ctx.currentTime + .02; for (let i = 0; i < (all ? 14 : 6); i++) bell(12 + S[(k + i * 2) % 5] + 12 * Math.floor((k % 5 + i * 2) / 5 * .8), t + i * (all ? .11 : .075), .10 - i * .005, 3.6); }
function tuneSound(seed) { SOUND.scale = seed % SCALES.length; SOUND.root = 110 * Math.pow(2, (seed >>> 5) % 7 / 12); }
function hearWorld(speed, river, sea, night) {
  const C = SOUND.ctx; if (!C) return; const t = C.currentTime, set = (p, v, k = .4) => p.setTargetAtTime(v, t, k); set(SOUND.out.gain, SOUND.on ? .9 : 0, .25); if (!SOUND.on) return;
  set(SOUND.wind.g.gain, .012 + speed * .0011); set(SOUND.wind.b.frequency, 260 + speed * 13); set(SOUND.water.g.gain, .055 * river); set(SOUND.surf.g.gain, .16 * sea * (.7 + .3 * Math.sin(t * .6)));
  if (t > SOUND.until) { const c = CHORDS[SOUND.chord++ % 4]; SOUND.pad.forEach((v, i) => v.forEach(o => o.frequency.setTargetAtTime(pitch(c[i]) / (i ? 1 : 2), t, 1.4))); SOUND.until = t + 11; }
  if (t > SOUND.next) { const S = SCALES[SOUND.scale || 0], n = S[Math.random() * 5 | 0] + 12 * (1 + (Math.random() * 2 | 0)); bell(n, t + .03, .035 + Math.random() * .03); if (Math.random() < .35) bell(n + S[1 + (Math.random() * 4 | 0)], t + .22, .03); SOUND.next = t + (night ? 1.5 : .8) * (.4 + Math.random() * 2.2); }
}
