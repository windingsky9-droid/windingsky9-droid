// The zodiac window as a menu. The wall is one path-traced picture; the light that falls through the glass is live:
// every pixel looks back along the sunbeams to see which piece of glass lit it.
const $ = (s, el = document) => el.querySelector(s), root = document.documentElement, TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = 'https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/';

const ROSE = { name: 'War Table', text: 'Chess in 3D where every piece is a soldier and every capture is a fight.', href: 'war-table.html', pic: 'war', c: '#e0245e', sign: 'Rose' };
const DOORS = [
  { sign: 'Aries', name: 'Watch a battle', text: 'Two armies play each other on the War Table. You sit back.', href: 'war-table.html?demo', pic: 'battle', c: '#d8323f' },
  { sign: 'Taurus', name: 'Sky Wheel', text: 'A chart of the real sky for any moment from 1800 to 2050.', href: R + 'portfolio/demos/sky-wheel.html', pic: 'wheel', c: '#1f9d63' },
  { sign: 'Gemini', name: 'WindingSkyy Arena', text: 'Rome against Greece, war horns, and puzzles from my own games.', href: 'chess.html', pic: 'arena', c: '#e77fae' },
  { sign: 'Cancer', name: 'My room', text: 'Walk round it in 3D and drag the slider from sundown to midnight.', href: 'room.html', pic: 'room', c: '#3d6fe0' },
  { sign: 'Leo', name: '3D Studio', text: 'My studio page, with two live 3D demos.', href: R + 'portfolio/index.html', pic: 'studio', c: '#d8323f' },
  { sign: 'Virgo', name: 'Systems Lab', text: 'Plain guides on APIs, demo mode, WebGL and working with AI.', href: 'https://sushir-systems-lab.netlify.app', pic: 'lab', c: '#1f9d63' },
  { sign: 'Libra', name: 'Market Observatory', text: 'A research dashboard. The numbers are demo data and say so.', href: R + 'public-demo/index.html', pic: 'market', c: '#e77fae' },
  { sign: 'Scorpio', name: 'Erebus', text: 'A black hole that bends the light behind it into a ring.', href: R + 'portfolio/demos/celestial-observatory-cinematic.html?shot=erebus', pic: 'erebus', c: '#3d6fe0' },
  { sign: 'Sagittarius', name: 'Halo Command Center', text: 'A 3D tactics map with replays and a Director Mode. Fan made, modelled numbers.', href: R + 'showcase/SUSHIR_HALO_TACTICAL_COMMAND_CENTER_V12_CINEMATIC_OPERATIONS.html', pic: 'halo', c: '#d8323f' },
  { sign: 'Capricorn', name: 'GitHub orrery', text: 'My GitHub as a star system: every repo a planet, every pull request a moon.', href: 'github.html', pic: 'orrery', c: '#1f9d63' },
  { sign: 'Aquarius', name: 'Celestial Observatory', text: 'Six worlds round one sun, with 3,232 real stars behind them.', href: R + 'portfolio/demos/celestial-observatory-cinematic.html', pic: 'observatory', c: '#e77fae' },
  { sign: 'Pisces', name: 'Winding Sky', text: 'Type a few words and a small living planet grows from them.', href: 'winding-sky.html', pic: 'planet', c: '#3d6fe0' },
];
const GLYPH = { // 24 x 24, one stroke
  Aries: 'M12 21V10M12 10C12 4 9 3 7 3S3.5 4.500 3.500 7s1.500 3.500 3 3.500M12 10c0-6 3-7 5-7s3.500 1.500 3.500 4-1.500 3.500-3 3.500', Taurus: 'M4 3c1 4 4 6 8 6s7-2 8-6M12 9a6 6 0 1 0 .01 0', Gemini: 'M4 3c5 2.500 11 2.500 16 0M4 21c5-2.500 11-2.500 16 0M8.500 4.500v15M15.500 4.500v15',
  Cancer: 'M3 9.500C6 4 15 3 21 7M7 7.200a3 3 0 1 0 .01 0M21 14.500C18 20 9 21 3 17M17 10.800a3 3 0 1 0 .01 0', Leo: 'M7.500 11a3 3 0 1 0 .01 0M9.500 11.800C7 7 8 3 12 3s6 4 4 8-4 9 0 10c2 .5 3.500-1 3.500-2.500', Virgo: 'M3 4c2 0 2.500 1.500 2.500 3v10M5.500 7c0-4 5-4 5 0v10M10.500 7c0-4 5-4 5 0v9c0 3 2 5 5 5M15.500 10c2-3 6-2 5.500 1.500S17 18.500 13 20.500',
  Libra: 'M3 20.500h18M3 15.500h6c-2-1.500-3-3-3-5a6 6 0 0 1 12 0c0 2-1 3.500-3 5h6', Scorpio: 'M3 4c2 0 2.500 1.500 2.500 3v10M5.500 7c0-4 5-4 5 0v10M10.500 7c0-4 5-4 5 0v9c0 3 1.500 4 5 4M18.200 17.500l2.600 2.500-2.600 2.500', Sagittarius: 'M4 20 20 4M12 4h8v8M7 11l6 6',
  Capricorn: 'M3 4c2.500 1 3.500 3 3.500 6v7M6.500 10c0-4 6-6.500 6-1v7c0 3-1 5-3.500 5.500M12.500 15.500a3.700 3.700 0 1 1 1 3', Aquarius: 'M3 10l3.500-3.500L10 10l3.500-3.500L17 10l4-3.500M3 17l3.500-3.500L10 17l3.500-3.500L17 17l4-3.500', Pisces: 'M6 3c4 5 4 13 0 18M18 3c-4 5-4 13 0 18M4.500 12h15',
  Rose: 'M12 12c0-2 3-2 3 .3S12 16 10 14s-1-6 2.500-6S18 11 17.500 14 13 19 9.500 17.500 5 12 7 8.500 14 3.500 17.500 6M8 20c2.500 1.500 6 1.500 8.500 0' };
const svg = s => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPH[s]}"/></svg>`;
const pos = i => { const a = TAU / 4 - i * TAU / 12; return [3.5 * Math.cos(a), 3.5 * Math.sin(a)] };

// ---------- the sky right now ----------
const rad = d => d * Math.PI / 180, wrap = d => ((d % 360) + 360) % 360, s = d => Math.sin(rad(d));
export function sky(ms) { // low precision formulas from the Astronomical Almanac: Sun to .01 degrees, Moon to about .3
  const n = ms / 864e5 + 2440587.5 - 2451545, T = n / 36525, g = 357.528 + .9856003 * n;
  const sun = wrap(280.46 + .9856474 * n + 1.915 * s(g) + .02 * s(2 * g));
  const moon = wrap(218.32 + 481267.881 * T + 6.29 * s(135 + 477198.87 * T) - 1.27 * s(259.3 - 413335.36 * T) + .66 * s(235.7 + 890534.22 * T) + .21 * s(269.9 + 954397.74 * T) - .19 * s(357.5 + 35999.05 * T) - .11 * s(186.5 + 966404.03 * T));
  return { sun, moon, phase: wrap(moon - sun) };
}
const now = sky(Date.now()), SUN = Math.floor(now.sun / 30), MOON = Math.floor(now.moon / 30);
const rim = d => { const a = TAU / 4 - rad(d - 15); return [5.585 * Math.cos(a), 5.585 * Math.sin(a)] };

// ---------- the page ----------
const win = $('#window'), at = ([x, z]) => `--x:${x.toFixed(3)};--z:${z.toFixed(3)}`;
win.innerHTML = `<a class="rose" href="${ROSE.href}" style="--x:0;--z:0" data-i="12" aria-label="Play War Table: ${ROSE.text}"><span>Play</span><small>War Table</small></a>`
  + DOORS.map((d, i) => `<a href="${d.href}" style="${at(pos(i))}" data-i="${i}" aria-label="${d.sign}: ${d.name}. ${d.text}"></a>`).join('')
  + `<span class="body" style="${at(rim(now.sun))}" title="The Sun, right now"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.500" fill="#ffe39a" stroke="#7a3d12"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4.200 4.200l2.100 2.100M17.700 17.700l2.100 2.100M4.200 19.800l2.100-2.100M17.700 6.300l2.100-2.100" stroke="#ffd16e" stroke-width="2" stroke-linecap="round"/></svg></span>`
  + `<span class="body" style="${at(rim(now.moon))}" title="The Moon, right now"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#3a3558"/><path d="${phase(now.phase)}" fill="#fff6e4"/><circle cx="12" cy="12" r="8" fill="none" stroke="#e9e0ff" stroke-width=".8"/></svg></span>`
  + `<button type="button" class="cat" style="--x:-11.5;--z:1.05" aria-label="Pet the cat"></button>`;
function phase(p) { const q = Math.cos(rad(p)) * 8, wax = p < 180; return `M12 4A8 8 0 0 ${wax ? 1 : 0} 12 20A${Math.abs(q).toFixed(2)} 8 0 0 ${(q > 0) === wax ? 0 : 1} 12 4Z` }
const deg = d => Math.floor(d % 30) + '°', half = now.phase < 180 ? 'growing' : 'shrinking', lit = Math.round((1 - Math.cos(rad(now.phase))) * 50);
$('#now').innerHTML = `Right now the Sun is in <i>${DOORS[SUN].sign} ${deg(now.sun)}</i>,<br> the Moon in <i>${DOORS[MOON].sign} ${deg(now.moon)}</i>, ${lit}% lit and ${half}.`;
$('#doors').innerHTML = [ROSE, ...DOORS].map(d => `<li><a class="card" href="${d.href}" style="--c:${d.c}"><img src="hub/${d.pic}.webp" alt="" loading="lazy" width="480" height="330"><div><span class="sign">${svg(d.sign)}</span><strong>${d.name}</strong></div><p>${d.text}</p></a></li>`).join('');

const links = [...win.querySelectorAll('a')], plaque = $('#plaque');
let sel = 12, held = false, idle = 0;
function show(i) { const d = i === 12 ? ROSE : DOORS[i]; sel = i; links.forEach(a => a.classList.toggle('on', +a.dataset.i === i && held)); plaque.href = d.href; const g = $('i', plaque); g.className = 'sign'; g.style.setProperty('--c', d.c); g.innerHTML = svg(d.sign); $('b', plaque).textContent = d.name; $('small', plaque).textContent = d.text; $('em', plaque).textContent = i === 12 ? 'Play' : 'Open' }
show(12);
for (const a of links) {
  const i = +a.dataset.i, on = () => { held = true; clearTimeout(idle); if (sel !== i || !a.classList.contains('on')) { show(i); bell(i) } }, off = () => { clearTimeout(idle); idle = setTimeout(() => { held = false; show(sel) }, 2600) };
  a.addEventListener('pointerenter', on); a.addEventListener('focus', on); a.addEventListener('pointerleave', off); a.addEventListener('blur', off);
  a.addEventListener('keydown', e => { const st = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (st) { e.preventDefault(); links[1 + (i === 12 ? (st > 0 ? 0 : 11) : (i + st + 12) % 12)].focus() } });
}
const hearts = []; let blink = 0;
$('.cat').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); blink = performance.now() + 700; if (!calm) for (let i = 0; i < 9; i++) hearts.push({ x: r.x + r.width * (.3 + .4 * Math.random()), y: r.y + r.height * .25, vx: (Math.random() - .5) * 70, vy: -60 - Math.random() * 80, s: 7 + Math.random() * 9, t: 0 }); $('b', plaque).textContent = 'Purr'; $('small', plaque).textContent = 'The cat likes you, and is not moving.'; bell(5); bell(7, .12) };
// on a touch screen the first tap shows what a light is, the second one opens it
let tapped = -1;
win.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || !matchMedia('(hover: none)').matches) return; const i = +a.dataset.i; if (i !== 12 && tapped !== i) { e.preventDefault(); tapped = i; held = true; show(i); bell(i); clearTimeout(idle) } });

// ---------- sound: each light is a bell ----------
let ac = null, bus = null; const snd = $('#sound'), NOTES = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89, 50];
snd.onclick = () => { const on = snd.getAttribute('aria-pressed') !== 'true'; snd.setAttribute('aria-pressed', on); snd.textContent = on ? 'Sound on' : 'Sound off'; if (on && !ac) { ac = new AudioContext(); bus = ac.createGain(); const wet = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); wet.delayTime.value = .31; fb.gain.value = .42; lp.frequency.value = 2400; bus.connect(ac.destination); bus.connect(wet); wet.connect(lp); lp.connect(fb); fb.connect(wet); lp.connect(ac.destination) } if (on) { ac.resume(); [0, 4, 7].forEach((n, k) => bell(n, k * .13)) } };
function bell(i, wait = 0) { if (!ac || snd.getAttribute('aria-pressed') !== 'true') return; const f = 440 * 2 ** ((NOTES[i] - 69) / 12), t = ac.currentTime + wait; for (const [m, v, d] of [[1, .085, 2.8], [2.01, .04, 1.9], [2.76, .022, 1.1], [5.4, .010, .5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(g).connect(bus); o.start(t); o.stop(t + d + .05) } }

// ---------- layout: one number says how many pixels a unit of the scene is ----------
let U = 72, CY = 450, W = 0, H = 0, tall = false;
function layout() { W = root.clientWidth; H = innerHeight; tall = W / H < 1.15; U = tall ? W / 13.2 : Math.min(W / 26, .9 * H / 12.4); CY = (tall ? 9.9 : 6.2) * U; root.style.setProperty('--u', U + 'px'); root.style.setProperty('--cy', CY + 'px'); document.body.style.minHeight = $('main').offsetTop + $('main').offsetHeight + 'px'; need = true }
let need = true;

// ---------- the light ----------
const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes, uC, uSun, uHand; uniform float uU, uT, uHold, uShut; uniform vec4 uRect; uniform float uLit[13]; uniform sampler2D uGlass, uWall, uAir;
out vec4 o;
const float FOOT = 6.2;
float gain(vec2 w){ float r = length(w), a = mod(atan(w.x, w.y) / 6.2831853 * 12. + 12.5, 12.); int i = int(a); float f = fract(a), e = smoothstep(0., .07, f) * smoothstep(1., .93, f);
  return r < 1.62 ? uLit[12] : r < 4.55 ? uLit[i] * e : .0; }
vec3 glass(vec2 w, float l){ if (dot(w, w) > 25.6) return vec3(0.); vec3 c = textureLod(uGlass, vec2(w.x, -w.y) / 10.1 + .5, l).rgb; return c * c * (.42 + 2.3 * gain(w)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
`;
const AIR = HEAD + `void main(){ vec2 w = (gl_FragCoord.xy - uC) / uU; vec3 s = vec3(0.); float j = hash(gl_FragCoord.xy + fract(uT) * 7.);
  for (int i = 0; i < 26; i++) { float t = (float(i) + j) * .30; vec2 q = w + vec2(-uSun.x, uSun.y) * t; float d = .45 + 1.1 * noise(w * .9 + vec2(t * .55 - uT * .10, t * .8 + uT * .05)); s += glass(q, 2.6 + t * .46) * exp(-t * .20) * d; }
  o = vec4(s * .038, 1.); }`;
const LOOK = HEAD + `
vec3 stone(vec2 w){ return texture(uWall, vec2((w.x - uRect.x) / uRect.z + .5, .5 - (w.y - uRect.y) / uRect.w)).rgb; }
void main(){ vec2 w = (gl_FragCoord.xy - uC) / uU; vec3 c; vec2 d = uHand - w;
  if (w.y > -FOOT) { c = stone(w); float e = .045, L = dot(c, vec3(.35)); c *= c;
    vec2 g = vec2(dot(stone(w + vec2(e, 0)) - stone(w - vec2(e, 0)), vec3(.35)), dot(stone(w + vec2(0, e)) - stone(w - vec2(0, e)), vec3(.35)));
    vec2 eye = vec2(abs(w.x + 11.92) - .110, w.y - 1.59); c *= 1. - uShut * smoothstep(.095, .06, length(eye)) * .93;
    float r = length(w), in_ = smoothstep(5.08, 4.98, r); c *= mix(1., .80 + 1.15 * gain(w), in_ * smoothstep(.10, .30, L));
    c *= mix(vec3(1.), vec3(1., .40, .58), smoothstep(1.60, 1.45, r));
    float near = exp(-dot(d, d) * .16), rel = max(dot(normalize(vec3(-g * 5.5, 1.)), normalize(vec3(d, 1.1))), 0.);   // a candle in your hand
    c += (c + .010) * uHold * near * vec3(2.5, 1.45, .85) * pow(rel, 1.6);
    c *= 1. - .35 * smoothstep(8., 13.5, abs(w.x)); }
  else { float k = -FOOT - w.y, D = k * 1.16; vec2 q = vec2(w.x, D), t = mat2(.7071, -.7071, .7071, .7071) * q / 1.35, id = floor(t), f = abs(fract(t) - .5); float n = fbm(q * 2.3 + id * 3.7), line = smoothstep(.494, .478, max(f.x, f.y)), odd = mod(id.x + id.y, 2.);
    vec3 a = mix(vec3(.105, .062, .125), vec3(.20, .135, .215), odd) * (.55 + .9 * n) * (.35 + .65 * line);
    vec2 h = vec2(w.x - uSun.x * D, -FOOT + uSun.y * D);
    vec3 li = glass(h + (n - .5) * .05, 1.2 + D * .16) * 5.2, sh = glass(vec2(w.x + (n - .5) * .5, -FOOT + k * 1.02), 3.6) * .10 * line;
    c = a * (vec3(.20, .15, .30) + li) + sh; float near = exp(-dot(d, d) * .12); c += a * uHold * near * vec3(1.5, .8, .42); c *= mix(.45, 1., smoothstep(0., 1.1, k)); c *= 1. - .3 * smoothstep(8., 14., abs(w.x)); }
  c += texture(uAir, gl_FragCoord.xy / uRes).rgb * vec3(1., .92, 1.05);
  c = c / (1. + max(c - .55, 0.) * .75); c = sqrt(max(c, 0.)); c += (hash(gl_FragCoord.xy) - .5) / 190.; o = vec4(c, 1.); }`;

const cv = $('#light'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src });
const lights = new Float32Array(13).fill(.1); const sun = [.16, 1.3], hand = { x: 0, y: 0, on: 0, seen: false }; let scale = 1;
async function begin() {
  const face = () => load(tall ? 'hub/wall-phone.webp' : 'hub/wall.webp'), was = tall, [wall, pane] = await Promise.all([face(), load('hub/glass.webp')]);
  const prog = fs => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, src); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (const n of ['uRes', 'uC', 'uSun', 'uHand', 'uU', 'uT', 'uHold', 'uRect', 'uShut', 'uLit', 'uGlass', 'uWall', 'uAir']) u[n] = gl.getUniformLocation(p, n); return { p, u } };
  const air = prog(AIR), look = prog(LOOK), tex = (img, wrapS) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapS); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t };
  let tw = tex(wall, gl.MIRRORED_REPEAT), shape = was, busy = false; const tg = tex(pane, gl.CLAMP_TO_EDGE), ta = gl.createTexture(), fb = gl.createFramebuffer(), buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  let w = 0, h = 0, aw = 0, ah = 0, last = 0, slow = 0, frames = 0;
  const size = () => { const r = Math.min(devicePixelRatio || 1, 2) * scale; w = Math.round(cv.clientWidth * r); h = Math.round(cv.clientHeight * r); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; aw = Math.ceil(w / r / 3); ah = Math.ceil(h / r / 3); gl.bindTexture(gl.TEXTURE_2D, ta); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, aw, ah, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ta, 0) } return w / cv.clientWidth };
  const set = (g, W2, H2, t) => { const k = W2 / cv.clientWidth, cy = H2 - (CY - scrollY) * k, c = cv.clientWidth / 2 * k; gl.useProgram(g.p); gl.uniform2f(g.u.uRes, W2, H2); gl.uniform2f(g.u.uC, c, cy); gl.uniform2f(g.u.uSun, sun[0], sun[1]); gl.uniform1f(g.u.uU, U * k); gl.uniform1f(g.u.uT, t); gl.uniform1fv(g.u.uLit, lights); gl.uniform2f(g.u.uHand, (hand.x - cv.clientWidth / 2) / U, (CY - scrollY - hand.y) / U); gl.uniform1f(g.u.uHold, hand.on); gl.uniform4f(g.u.uRect, 0, shape ? 1.1 : 0, shape ? 13.2 : 26, shape ? 17.6 : 12.4); gl.uniform1f(g.u.uShut, performance.now() < blink ? 1 : 0); gl.uniform1i(g.u.uGlass, 0); gl.uniform1i(g.u.uWall, 1); gl.uniform1i(g.u.uAir, 2) };
  const draw = ms => {
    const t = ms / 1000, dt = Math.min(.1, t - last || .016); last = t;
    const run = calm ? -1 : (t / 1.15) % 12, ease = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < 13; i++) { let v = i === SUN ? .34 : i === MOON ? .22 : .08; if (i === 12) v = sel === 12 ? .24 + (calm ? 0 : .10 * Math.sin(t * 2.1)) : .10; else if (!held && run >= 0) { const d = Math.abs((run - i + 18) % 12 - 6); v += .55 * Math.exp(-d * d * 1.3) } if (held && sel === i) v = 1; lights[i] += (v - lights[i]) * ease }
    const mx = hand.seen ? (hand.x / W - .5) : calm ? .1 : .22 * Math.sin(t * .13), my = hand.seen ? (hand.y / H - .5) : 0; sun[0] += (.42 * mx - sun[0]) * ease * .35; sun[1] += (1.3 + .5 * my - sun[1]) * ease * .35; hand.on += ((hand.seen ? 1 : 0) - hand.on) * ease * .5;
    if (shape !== tall && !busy) { busy = true; const to = tall; face().then(i => { gl.deleteTexture(tw); gl.activeTexture(gl.TEXTURE1); tw = tex(i, gl.MIRRORED_REPEAT); shape = to; busy = false; need = true }) }
    size(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tg); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tw); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, aw, ah); set(air, aw, ah, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, ta); gl.viewport(0, 0, w, h); set(look, w, h, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let prev = 0; const loop = ms => { requestAnimationFrame(loop); if (document.hidden) return; const d = ms - prev; prev = ms; if (frames++ > 20 && d < 400) { slow = slow * .95 + d * .05; if (slow > 30 && scale > .5) { scale = Math.max(.5, scale * .8); slow = 0; frames = 0 } } if (calm && !need && !held && hand.on < .01) return; need = false; draw(ms) };
  addEventListener('scroll', () => need = true, { passive: true }); root.classList.add('gl'); window.HUB = { draw, lights, hand, sky, now }; requestAnimationFrame(loop);
}
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; hand.x = e.clientX; hand.y = e.clientY; hand.seen = true; need = true }); root.addEventListener('pointerleave', () => { hand.seen = false; need = true });

// ---------- petals ----------
async function petals() {
  if (calm) return; const c = $('#petals'), g = c.getContext('2d'), sheet = await load('hub/petals.webp'), N = Math.min(26, 10 + innerWidth / 90 | 0), P = Array.from({ length: N }, () => ({ x: Math.random(), y: Math.random() * 1.2 - .1, n: .35 + Math.random() ** 1.6 * .9, f: Math.random() * 24, s: (Math.random() < .5 ? -1 : 1) * (5 + Math.random() * 8), a: Math.random() * TAU })); let last = 0;
  const step = ms => { requestAnimationFrame(step); if (document.hidden) return; const dt = Math.min(.05, (ms - last) / 1000); last = ms; const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * r), h = Math.round(innerHeight * r); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } g.clearRect(0, 0, w, h);
    for (const p of P) { p.y += dt * (.045 + .075 * p.n); p.f += dt * p.s; if (p.y > 1.08) { p.y = -.08; p.x = Math.random() } const z = 46 * p.n * r, x = (p.x + .018 * Math.sin(ms / 1400 + p.a)) * w, k = ((p.f | 0) % 24 + 24) % 24; g.drawImage(sheet, k * 96, 0, 96, 96, x, p.y * h, z, z) }
    for (const q of hearts) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy *= .985; const a = Math.max(0, 1 - q.t / 1.9), z = q.s * r; g.save(); g.translate(q.x * r, q.y * r); g.scale(z, z); g.globalAlpha = a; g.fillStyle = '#ff5b9d'; g.beginPath(); g.moveTo(0, .9); g.bezierCurveTo(-1.5, -.1, -.9, -1.1, 0, -.35); g.bezierCurveTo(.9, -1.1, 1.5, -.1, 0, .9); g.fill(); g.restore() } while (hearts.length && hearts[0].t > 1.9) hearts.shift() };
  requestAnimationFrame(step);
}
addEventListener('resize', layout); layout(); addEventListener('load', layout); document.fonts?.ready.then(layout);
if (gl) begin().catch(e => { console.warn('The live light could not start, showing the still picture.', e) }); petals().catch(() => 0);
