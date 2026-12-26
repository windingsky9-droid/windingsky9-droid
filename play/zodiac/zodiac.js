import { press } from './press.js';
import { STARS, LINES } from './stars.js';

const $ = s => document.querySelector(s), TAU = Math.PI * 2, rad = d => d * Math.PI / 180, wrap = (d, n = 360) => ((d % n) + n) % n;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
const HOME = /^https?:$/.test(location.protocol) && !/^(localhost|127\.)/.test(location.hostname) ? location.origin + location.pathname : 'https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/zodiac.html';
const MONTHS = 'January February March April May June July August September October November December'.split(' ');

// Distances are rounded light-years from measured parallax. The stories are the old Greek ones.
const SIGNS = [
  ['aries', 'Aries', [3, 21], [4, 19], 'fire', 'Hamal', 66, 'The ram with the golden fleece, the prize Jason and the Argonauts sailed for.'],
  ['taurus', 'Taurus', [4, 20], [5, 20], 'earth', 'Aldebaran', 67, 'Zeus in disguise: a white bull who swam to Crete with Europa on his back.'],
  ['gemini', 'Gemini', [5, 21], [6, 20], 'air', 'Pollux', 34, 'Castor and Pollux. One twin was mortal and one was not, so they asked to share it.'],
  ['cancer', 'Cancer', [6, 21], [7, 22], 'water', 'Tarf', 300, 'The crab that pinched Hercules while he was busy with the Hydra. It got a place in the sky for trying.'],
  ['leo', 'Leo', [7, 23], [8, 22], 'fire', 'Regulus', 79, 'The Nemean lion, whose hide no weapon could cut. Hercules had to use his hands.'],
  ['virgo', 'Virgo', [8, 23], [9, 22], 'earth', 'Spica', 250, 'A goddess holding an ear of wheat. Her brightest star, Spica, is the wheat.'],
  ['libra', 'Libra', [9, 23], [10, 22], 'air', 'Zubeneschamali', 185, 'Once the claws of the scorpion next door. Its two main stars are still called the northern and the southern claw.'],
  ['scorpio', 'Scorpio', [10, 23], [11, 21], 'water', 'Antares', 550, 'Sent to sting Orion the hunter. The two never share the sky: as one rises, the other sets.'],
  ['sagittarius', 'Sagittarius', [11, 22], [12, 21], 'fire', 'Kaus Australis', 143, 'A centaur with a drawn bow. The arrow points almost at the centre of our galaxy.'],
  ['capricorn', 'Capricorn', [12, 22], [1, 19], 'earth', 'Deneb Algedi', 39, 'Pan jumped into the Nile to escape a monster and came out half goat, half fish.'],
  ['aquarius', 'Aquarius', [1, 20], [2, 18], 'air', 'Sadalsuud', 540, 'Ganymede, who poured the drinks for the gods on Olympus.'],
  ['pisces', 'Pisces', [2, 19], [3, 20], 'water', 'Alpherg', 350, 'Aphrodite and Eros turned into fish to escape a monster, tied by a cord so they would not lose each other.'],
].map(([key, name, from, to, el, star, ly, myth], i) => ({ i, key, name, from, to, el, star, ly, myth }));
const STAR_AT = { aries: [37.66, 9.97], taurus: [69.79, -5.47], gemini: [113.22, 6.68], cancer: [124.26, -10.29], leo: [149.83, .46], virgo: [203.84, -2.05], libra: [229.37, 8.5], scorpio: [249.76, -4.57], sagittarius: [275.08, -11.05], capricorn: [323.54, -2.6], aquarius: [323.4, 8.61], pisces: [26.82, 5.38] };
// where the Sun's path crosses the official constellation borders (J2000), checked with the PyEphem library
const BORDERS = [['Aries', 28.69], ['Taurus', 53.42], ['Gemini', 90.15], ['Cancer', 117.99], ['Leo', 138.04], ['Virgo', 173.86], ['Libra', 217.82], ['Scorpius', 241.05], ['Ophiuchus', 247.64], ['Sagittarius', 266.24], ['Capricornus', 299.66], ['Aquarius', 327.49], ['Pisces', 351.66]];
const PAIR = {
  0: ['The same sign', 'A mirror. You agree fast, and you argue about the same things.'],
  1: ['30° apart: next-door neighbours', 'Not much in common on paper. Tradition says that is the point: you learn from each other.'],
  2: ['60° apart: a sextile', 'A friendly angle. Easy company with a bit of a spark in it.'],
  3: ['90° apart: a square', 'The angle of friction. Nothing is ever boring, and nobody backs down first.'],
  4: ['120° apart: a trine', 'The easiest angle there is. You share an element, so half of it goes unsaid.'],
  5: ['150° apart: a quincunx', 'An odd angle for an odd couple. You will keep translating for each other.'],
  6: ['180° apart: opposite signs', 'Facing each other across the wheel. Each has what the other is missing.'],
};

// ---------- the Sun and the Moon (Astronomical Almanac, low precision: the Sun to .01 degrees) ----------
const sn = d => Math.sin(rad(d));
function sky(ms) {
  const n = ms / 864e5 + 2440587.5 - 2451545, T = n / 36525, g = 357.528 + .9856003 * n;
  return { T, sun: wrap(280.46 + .9856474 * n + 1.915 * sn(g) + .02 * sn(2 * g)), moon: wrap(218.32 + 481267.881 * T + 6.29 * sn(135 + 477198.87 * T) - 1.27 * sn(259.3 - 413335.36 * T) + .66 * sn(235.7 + 890534.22 * T) + .21 * sn(269.9 + 954397.74 * T) - .19 * sn(357.5 + 35999.05 * T) - .11 * sn(186.5 + 966404.03 * T)) };
}
const slip = T => 1.39697 * T;                                          // how far the signs have moved against the stars since 2000
const behind = (lon, T) => { const l = wrap(lon - slip(T)); let c = 'Pisces'; for (const [n, b] of BORDERS) if (l >= b) c = n; return c };
const today = sky(Date.now());

// ---------- state ----------
const asked = new URLSearchParams(location.search), find = k => SIGNS.findIndex(s => s.key === (k || '').toLowerCase());
let me = find(asked.get('sign')), them = find(asked.get('with')), born = null;
if (me < 0) me = Math.floor(today.sun / 30);
const range = s => `${MONTHS[s.from[0] - 1]} ${s.from[1]} to ${MONTHS[s.to[0] - 1]} ${s.to[1]}`;

// ---------- the wheel ----------
const wheel = $('#wheel'), heart = $('#heart'), turning = document.createElement('div');
turning.className = 'turning'; wheel.prepend(turning); turning.append($('.dial'));
turning.insertAdjacentHTML('beforeend', SIGNS.map(s => `<button type="button" class="coin" style="--i:${s.i}" data-i="${s.i}" aria-pressed="false" aria-label="${s.name}, ${range(s)}"><img src="zodiac/s/${s.key}.webp" alt="" width="240" height="240" draggable="false"></button>`).join(''));
const mark = (lon, inner, title) => { const a = rad(lon - 15); return `<g transform="translate(${(60 * Math.sin(a)).toFixed(2)} ${(-60 * Math.cos(a)).toFixed(2)})"><g style="transform:rotate(calc(-1*var(--spin)))"><title>${title}</title>${inner}</g></g>` };
const moonPath = p => { const q = Math.cos(rad(p)) * 2.7, wax = p < 180; return `M0-2.7A2.700 2.700 0 0 ${wax ? 1 : 0} 0 2.700A${Math.abs(q).toFixed(2)} 2.700 0 0 ${(q > 0) === wax ? 0 : 1} 0-2.700Z` };
$('.dial').innerHTML = `<g style="transform:rotate(var(--spin))"><circle r="61.500" fill="none" stroke="#ffd27a" stroke-opacity=".5" stroke-width=".35"/>`
  + `<circle r="60.200" fill="none" stroke="#ffd27a" stroke-opacity=".55" stroke-width="1.500" pathLength="360" stroke-dasharray=".28 .72"/><circle r="59.700" fill="none" stroke="#ffd27a" stroke-opacity=".9" stroke-width="2.800" pathLength="360" stroke-dasharray=".5 29.500" transform="rotate(-105)"/>`
  + mark(today.sun, '<circle r="2.900" fill="#ffe39a" stroke="#7a3d12" stroke-width=".5"/><path d="M0-5.400v1.500M0 3.900v1.500M-5.400 0h1.500M3.900 0h1.500M-3.800-3.800l1 1M2.800 2.800l1 1M-3.800 3.800l1-1M2.800-2.800l1-1" stroke="#ffd16e" stroke-width=".9" stroke-linecap="round"/>', 'The Sun today')
  + mark(today.moon, `<circle r="3.400" fill="#2b2a48" stroke="#e9e0ff" stroke-width=".4"/><path d="${moonPath(wrap(today.moon - today.sun))}" fill="#fff6e4"/>`, 'The Moon today') + '</g>';
const coins = [...turning.querySelectorAll('.coin')];
let spin = -30 * me; turning.style.setProperty('--spin', spin + 'deg');

// drag the ring to spin it; it settles on the nearest sign
let grab = null;
const angle = e => { const r = wheel.getBoundingClientRect(); return Math.atan2(e.clientY - r.y - r.height / 2, e.clientX - r.x - r.width / 2) * 360 / TAU };
wheel.addEventListener('pointerdown', e => { if (heart.contains(e.target) || e.button) return; grab = { a: angle(e), spin, moved: 0, id: e.pointerId } });
addEventListener('pointermove', e => { if (!grab || e.pointerId !== grab.id) return; const d = wrap(angle(e) - grab.a + 180) - 180; grab.moved = Math.max(grab.moved, Math.abs(d)); if (grab.moved > 4) { wheel.classList.add('held'); spin = grab.spin + d; turning.style.setProperty('--spin', spin + 'deg') } });
const drop = () => { if (!grab) return; const g = grab; grab = null; wheel.classList.remove('held'); if (g.moved > 4) { justDragged = performance.now(); choose(wrap(Math.round(-spin / 30), 12)) } };
let justDragged = -1e4;
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
turning.addEventListener('click', e => { const c = e.target.closest('.coin'); if (c && performance.now() - justDragged > 250) choose(+c.dataset.i) });
turning.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const i = wrap(me + d, 12); choose(i); coins[i].focus({ preventScroll: true }) } });

// ---------- the big medal ----------
const canvas = $('#press'); let gold = null;
try { gold = press(canvas) } catch (e) { console.warn(e) }
let from = null, to = null, elFrom = SIGNS[me].el, turn = 1, turnAt = 0, seen = true, dirty = true;
const aim = [0, 0], tilt = [.18, .10]; let touched = -1e4;
async function strike(s) {
  if (!gold) { heart.innerHTML = `<img src="zodiac/${s.key}.webp" alt="">`; return }
  const m = await gold.load(s.key); if (SIGNS[me] !== s) return;
  from = to || m; elFrom = strike.el || s.el; strike.el = s.el; to = m; turnAt = calm || from === m ? 0 : performance.now(); turn = turnAt ? 0 : 1; dirty = true;
  [1, 11].forEach(d => setTimeout(() => gold.load(SIGNS[(s.i + d) % 12].key), 900));
}
const place = () => { const c = canvas.getBoundingClientRect(), h = heart.getBoundingClientRect(), k = canvas.width / c.width; return { mid: [(h.x + h.width / 2 - c.x) * k, (h.y + h.height / 2 - c.y) * k], R: h.width / 2 / 1.012 * k } };
const fit = () => { const k = Math.min(devicePixelRatio || 1, 1.75), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; dirty = true } };
function lean(e) { const h = heart.getBoundingClientRect(); aim[0] = Math.max(-1, Math.min(1, (e.clientX - h.x - h.width / 2) / (h.width * 1.1))) * .42; aim[1] = Math.max(-1, Math.min(1, (e.clientY - h.y - h.height / 2) / (h.height * 1.1))) * -.34; touched = performance.now() }
$('.hero').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !grab) lean(e) });
heart.addEventListener('pointerdown', e => { heart.setPointerCapture(e.pointerId); lean(e) });
heart.addEventListener('pointermove', e => { if (heart.hasPointerCapture(e.pointerId)) lean(e) });
const gyro = e => { if (e.gamma == null) return; aim[0] = Math.max(-1, Math.min(1, e.gamma / 32)) * .42; aim[1] = Math.max(-1, Math.min(1, (e.beta - 48) / 32)) * -.34; touched = performance.now() };
if (touch && 'DeviceOrientationEvent' in window) {
  const ask = DeviceOrientationEvent.requestPermission, b = $('#phone');
  if (ask) { b.hidden = false; b.onclick = async () => { if (await ask.call(DeviceOrientationEvent).catch(() => '') === 'granted') { addEventListener('deviceorientation', gyro); b.hidden = true } } } else addEventListener('deviceorientation', gyro);
}
const ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
function frame(t) {
  requestAnimationFrame(frame);
  if (!gold || !to || !seen) return;
  fit();
  if (!calm && t - touched > 2600) { aim[0] = Math.sin(t / 1900) * .30; aim[1] = Math.sin(t / 2700 + 1) * .17 }
  const move = Math.abs(aim[0] - tilt[0]) + Math.abs(aim[1] - tilt[1]); tilt[0] += (aim[0] - tilt[0]) * .075; tilt[1] += (aim[1] - tilt[1]) * .075;
  if (turnAt) { turn = Math.min(1, (t - turnAt) / 1050); if (turn === 1) turnAt = 0; dirty = true }
  if (move < .0006 && !dirty) return; dirty = false;
  gold.draw({ from, to, el0: elFrom, el: SIGNS[me].el, turn: turnAt ? ease(turn) : 1, fade: turnAt ? ease(turn) : 1, tilt, ...place() });
}
new IntersectionObserver(e => { seen = e[0].isIntersecting; dirty = true }).observe(canvas);
addEventListener('resize', () => { dirty = true; charts() });
requestAnimationFrame(frame);

// ---------- star charts: seen from the ground, so east is on the left ----------
const middle = {}; for (const k in LINES) { const p = LINES[k].flat(), x = p.map(q => wrap(q[0] - p[0][0] + 180) - 180), y = p.map(q => q[1]); const c = [wrap(p[0][0] + (Math.min(...x) + Math.max(...x)) / 2), (Math.min(...y) + Math.max(...y)) / 2]; middle[k] = { c, r: Math.max(...p.map(q => apart(c, q))) } }
function apart(a, b) { return Math.acos(Math.min(1, sn(a[1]) * sn(b[1]) + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(a[0] - b[0])))) * 360 / TAU }
function flat(c, lon, lat) { const l = rad(lon - c[0]), b = rad(lat), b0 = rad(c[1]), cb = Math.cos(b), k = 2 / (1 + Math.sin(b0) * Math.sin(b) + Math.cos(b0) * cb * Math.cos(l)); return [-k * cb * Math.sin(l), -k * (Math.cos(b0) * Math.sin(b) - Math.sin(b0) * cb * Math.cos(l)), k] }
const hue = bv => { const t = Math.max(0, Math.min(1, (bv + .3) / 2)); return `rgb(${[t < .35 ? .68 + t * .9 : 1, t < .35 ? .8 + t * .57 : 1 - (t - .35) * .5, Math.max(.45, t < .3 ? 1 : 1 - (t - .3) * 1.05)].map(v => Math.round(v * 255)).join(' ')})` };
function chart(ctx, w, h, key, { lines = 1, turn = 0, label = '', zoom = 1, field = 1, rim = 1, bold = 1 } = {}) {
  const { c, r } = middle[key], half = Math.min(w, h) / 2, k = half * .80 * zoom / (2 * Math.tan(rad(r) / 2)), u = half / 300, ct = Math.cos(turn), st = Math.sin(turn);
  const at = (lon, lat) => { const [x, y] = flat(c, lon, lat); return [w / 2 + (x * ct - y * st) * k, h / 2 + (x * st + y * ct) * k] };
  if (rim) {
    const R = half * .975, g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, R); g.addColorStop(0, '#16204a'); g.addColorStop(.75, '#0b1030'); g.addColorStop(1, '#060818');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w / 2, h / 2, R, 0, TAU); ctx.fill(); ctx.save(); ctx.clip();
  }
  if (lines > 0) {
    const segs = LINES[key].flatMap(p => p.slice(1).map((q, i) => [at(...p[i]), at(...q)])), all = segs.reduce((n, [a, b]) => n + Math.hypot(a[0] - b[0], a[1] - b[1]), 0); let left = all * lines;
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2.4 * u * bold; ctx.lineCap = 'round'; ctx.globalAlpha = .85; ctx.beginPath();
    for (const [a, b] of segs) { const L = Math.hypot(a[0] - b[0], a[1] - b[1]); if (left <= 0) break; const f = Math.min(1, left / L); left -= L; const g = Math.min(.42, 9 * u / L); if (f <= g) continue; ctx.moveTo(a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g); const e = Math.min(f, 1 - g); ctx.lineTo(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e) }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  const mine = LINES[key].flat();
  for (const s of STARS) {
    if (Math.abs(s.lat - c[1]) > 50 || Math.abs(wrap(s.lon - c[0] + 180) - 180) > 62) continue;
    const on = mine.some(q => Math.abs(q[0] - s.lon) < .07 && Math.abs(q[1] - s.lat) < .07); if (!field && !on) continue;
    const [x, y] = at(s.lon, s.lat); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
    const q = Math.max(1, 6.8 * 10 ** (-.135 * s.mag)) * u * bold; ctx.globalAlpha = on || !lines ? 1 : 1 - .3 * lines;
    if (s.mag < 3.4) { const g = ctx.createRadialGradient(x, y, 0, x, y, q * 4.6), a = ctx.globalAlpha; g.addColorStop(0, hue(s.bv)); g.addColorStop(1, 'transparent'); ctx.globalAlpha = a * .38; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, q * 4.6, 0, TAU); ctx.fill(); ctx.globalAlpha = a }
    ctx.fillStyle = hue(s.bv); ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (label) { // the name goes on the side the lines leave free
    const me = STAR_AT[key], [x, y] = at(...me), near = (p, q) => Math.abs(p[0] - q[0]) < .07 && Math.abs(p[1] - q[1]) < .07; let px = 0, py = 0;
    LINES[key].forEach(p => p.forEach((q, i) => { if (near(q, me)) for (const o of [p[i - 1], p[i + 1]]) if (o) { const [a, b] = at(...o), L = Math.hypot(a - x, b - y); px += (a - x) / L; py += (b - y) / L } }));
    ctx.font = `600 ${Math.max(16 * w / (ctx.canvas.clientWidth || w), 19 * u)}px Barlow, sans-serif`;
    const wide = ctx.measureText(label).width, right = x + wide + 30 * u > w * .93 ? false : x - wide - 30 * u < w * .07 ? true : px <= .15;
    ctx.fillStyle = '#fff8ea'; ctx.strokeStyle = '#070915'; ctx.lineWidth = 5 * u; ctx.lineJoin = 'round'; ctx.textAlign = right ? 'left' : 'right'; ctx.textBaseline = 'middle';
    const X = x + (right ? 18 : -18) * u, Y = y + (py > 0 ? -16 : 16) * u; ctx.strokeText(label, X, Y); ctx.fillText(label, X, Y);
  }
  if (rim) {
    ctx.restore(); const c0 = w / 2, c1 = h / 2; ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.arc(c0, c1, half * .975, 0, TAU); ctx.stroke(); ctx.globalAlpha = .75; ctx.lineWidth = 1.4 * u; ctx.beginPath();
    for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, d = i % 10 ? .953 : .93; ctx.moveTo(c0 + Math.cos(a) * half * .967, c1 + Math.sin(a) * half * .967); ctx.lineTo(c0 + Math.cos(a) * half * d, c1 + Math.sin(a) * half * d) }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
}
const sheet = cv => { const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h } const x = cv.getContext('2d'); x.clearRect(0, 0, w, h); return [x, w, h] };
let drawn = 0, drawing = 0;
function charts(slow) {
  cancelAnimationFrame(drawing); const s = SIGNS[me], t0 = performance.now();
  const go = t => { drawn = slow && !calm ? Math.min(1, Math.max(0, (t - t0) / 1500)) : 1; chart(...sheet($('#chart')), s.key, { lines: ease(drawn), label: s.star }); if (drawn < 1) drawing = requestAnimationFrame(go) };
  go(t0);
}
new IntersectionObserver(e => { if (e[0].isIntersecting) charts(true) }, { threshold: .25 }).observe($('#chart'));

// ---------- the belt: the signs against the real constellations ----------
const COL = { fire: '#a5242c', earth: '#0b7443', air: '#6c37a0', water: '#1c56ac' };
function belt(lon, T) {
  const X = l => l * 4, back = slip(T); let g = SIGNS.map(s => `<rect x="${X(s.i * 30) + 1}" y="40" width="118" height="50" rx="8" fill="${COL[s.el]}"/><text x="${X(s.i * 30 + 15)}" y="71">${s.name}</text>`).join('');
  BORDERS.forEach(([n, b], i) => { const a = wrap(b + back), w = wrap(BORDERS[(i + 1) % 13][1] - b); const cut = a + w > 360 ? [[a, 360 - a], [0, a + w - 360]] : [[a, w]]; const odd = n === 'Ophiuchus';
    cut.forEach(([p, q], j) => { g += `<rect x="${X(p) + 1}" y="100" width="${X(q) - 2}" height="50" rx="8" fill="${odd ? '#b78a1e' : '#2a3058'}"/>`; if (j === 0 || q > 24) g += q * 4 > 62 ? `<text x="${X(p + q / 2)}" y="131">${n}</text>` : j === 0 ? `<text x="${X(p + q / 2)}" y="172" style="font-size:15px">${n}</text>` : '' }) });
  const x = X(lon); g += `<path d="M${x} 26V158" stroke="#ffe39a" stroke-width="4"/><circle cx="${x}" cy="17" r="13" fill="#ffe39a" stroke="#7a3d12" stroke-width="2"/>`;
  $('#belt').innerHTML = g; const sc = $('.belt .scroll'); sc.scrollLeft = (sc.scrollWidth * lon / 360) - sc.clientWidth / 2;
}

// ---------- choose a sign, or work it out from a birthday ----------
function choose(i, by) {
  const s = SIGNS[i]; me = i; if (!by) born = null;
  spin = Math.round(spin / 30) * 30; spin += wrap(-30 * i - spin + 180) - 180; turning.style.setProperty('--spin', spin + 'deg');
  coins.forEach((c, j) => { c.setAttribute('aria-pressed', j === i); c.tabIndex = j === i ? 0 : -1 });
  document.body.dataset.el = s.el; const h = $('#name'); h.textContent = s.name; h.classList.toggle('long', s.name.length > 7);
  $('#dates').textContent = range(s); $('#myth').textContent = s.myth; document.title = `${s.name}, in gold`;
  if (!by) { $('#bornsay').textContent = 'Your birthday stays on this page.'; $('#day').value = ''; $('#month').value = '' }
  strike(s); heavens(s); if ($('#chart').width > 300) charts(true); pair(); poster();
  try { history.replaceState(null, '', `?sign=${s.key}${them >= 0 ? '&with=' + SIGNS[them].key : ''}${location.hash}`) } catch (e) { }
}
function heavens(s) {
  const year = new Date().getFullYear() - s.ly, about = s.ly > 200 || s.ly === 185 ? 'about ' : '';
  $('#starname').textContent = s.star;
  $('#startext').textContent = `It is the brightest star in ${s.name}, ${about}${s.ly} light-years away. The light you see tonight left it around ${about ? Math.round(year / 10) * 10 : year}.`;
  const w = born || { lon: today.sun, T: today.T, say: 'Today' }, sign = SIGNS[Math.floor(w.lon / 30)].name, real = behind(w.lon, w.T), same = { Scorpius: 'Scorpio', Capricornus: 'Capricorn' }[real] || real;
  $('#real-h').textContent = same === sign ? `${w.say}, the calendar and the sky agree` : `${w.say}, the Sun is really in front of ${real}`;
  $('#realtext').textContent = `${same === sign ? `Both say ${sign}, which is rarer than you would think.` : `The calendar says ${sign}. Look up, and it stands in front of the stars of ${real}.`} The signs were fixed to the seasons about 2,000 years ago. Earth wobbles slowly as it spins, so the stars have slipped by nearly a whole sign since.${real === 'Ophiuchus' ? ' Ophiuchus, the serpent bearer, is the thirteenth constellation on the Sun’s path. It never got a sign.' : ''}`;
  belt(w.lon, w.T);
}
const day = $('#day'), month = $('#month');
day.innerHTML = '<option value="">Day</option>' + Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join('');
month.innerHTML = '<option value="">Month</option>' + MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
$('#born').onsubmit = e => e.preventDefault();
$('#born').onchange = () => {
  const d = +day.value, m = +month.value; if (!d || !m) return;
  if (d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]) { $('#bornsay').textContent = `${MONTHS[m - 1]} has no day ${d}. Try another.`; return }
  const votes = new Map(); // which sign was the Sun in, on that day, in every year someone alive could have been born?
  for (let y = 1925; y <= today.T * 100 + 2000; y++) { if (d === 29 && m === 2 && (y % 4 || y === 1900)) continue; for (const h of [0, 24]) { const k = Math.floor(sky(Date.UTC(y, m - 1, d, h)).sun / 30); votes.set(k, (votes.get(k) || 0) + 1) } }
  const [[best], next] = [...votes].sort((a, b) => b[1] - a[1]), at = sky(Date.UTC(d === 29 && m === 2 ? 2000 : 2001, m - 1, d, 12));
  let lon = at.sun; if (Math.floor(lon / 30) !== best) lon = wrap(best * 30 + (wrap(lon - best * 30 + 180) - 180 < 0 ? .2 : 29.8));
  born = { lon, T: at.T, say: `On ${d} ${MONTHS[m - 1]}` };
  choose(best, true);
  $('#bornsay').textContent = next ? `You are on the border with ${SIGNS[next[0]].name}. The year and the hour decide it, and the Sky Wheel below can tell you exactly.` : `${SIGNS[best].name} by the calendar. Scroll down to see where the Sun really was.`;
};

// ---------- two signs ----------
const friends = $('#friends');
friends.innerHTML = SIGNS.map(s => `<button type="button" data-i="${s.i}" aria-label="${s.name}" aria-pressed="false"><img src="zodiac/s/${s.key}.webp" alt="" loading="lazy" width="240" height="240"></button>`).join('');
friends.onclick = e => { const b = e.target.closest('button'); if (b) { them = +b.dataset.i; pair(); try { history.replaceState(null, '', `?sign=${SIGNS[me].key}&with=${SIGNS[them].key}${location.hash}`) } catch (e) { } } };
function pair() {
  const a = SIGNS[me], b = SIGNS[them < 0 ? wrap(me + 4, 12) : them], gap = Math.min(wrap(b.i - a.i, 12), wrap(a.i - b.i, 12)), [head, line] = PAIR[gap];
  $('#ma').src = `zodiac/${a.key}.webp`; $('#ma').alt = a.name; $('#mb').src = `zodiac/${b.key}.webp`; $('#mb').alt = b.name;
  friends.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', i === b.i));
  $('#verdict').innerHTML = `<b>${a.name} and ${b.name}</b>${head}. ${line}`;
  const p = (i, r) => { const t = rad(i * 30 - 90); return `${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}` };
  let g = '<circle r="100" fill="none" stroke="#ffd27a" stroke-opacity=".5" stroke-width="1.200"/>';
  for (let i = 0; i < 12; i++) { const on = i === a.i || i === b.i; g += `<circle cx="${p(i, 100).split(' ')[0]}" cy="${p(i, 100).split(' ')[1]}" r="${on ? 8 : 3}" fill="${on ? '#ffd27a' : '#fff8ea'}" fill-opacity="${on ? 1 : .6}"/>` }
  if (gap) { const big = wrap(b.i - a.i, 12) <= 6; g += `<path d="M${p(a.i, 100)}L0 0L${p(b.i, 100)}" fill="none" stroke="#ffd27a" stroke-width="3" stroke-linejoin="round"/><path d="M${p(a.i, 30)}A30 30 0 0 ${big ? 1 : 0} ${p(b.i, 30)}" fill="none" stroke="#ffd27a" stroke-width="2"/>` }
  const midway = !gap ? 6 : gap === 6 ? a.i - 3 : a.i + (wrap(b.i - a.i, 12) <= 6 ? gap : -gap) / 2 + 6;
  const [tx, ty] = p(midway, 52).split(' '); g += `<text x="${tx}" y="${+ty + 9}" text-anchor="middle" font-family="Meta, serif" font-size="30" fill="#fff8ea">${gap * 30}°</text>`;
  $('#arc').innerHTML = g;
}
async function send(data, say) { try { if (navigator.share && touch) { await navigator.share(data); return } await navigator.clipboard.writeText(data.url); say.textContent = 'Link copied. Paste it anywhere.' } catch (e) { if (e.name !== 'AbortError') say.textContent = data.url } }
$('#sendpair').onclick = () => { const a = SIGNS[me], b = SIGNS[them < 0 ? wrap(me + 4, 12) : them], bt = $('#sendpair'); send({ title: `${a.name} and ${b.name}`, text: `${a.name} and ${b.name}: ${PAIR[Math.min(wrap(b.i - a.i, 12), wrap(a.i - b.i, 12))][0]}`, url: `${HOME}?sign=${a.key}&with=${b.key}#match` }, { set textContent(v) { bt.textContent = v; setTimeout(() => bt.textContent = 'Send them this match', 3200) } }) };

// ---------- read the sky ----------
const quiz = $('#quiz'), answers = $('#answers'), go = $('#go'), score = $('#score'), ask = $('#ask'); let game = null;
const mix = a => { a = [...a]; for (let i = a.length - 1; i; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a };
const show = (key, lines, turn, label = '') => chart(...sheet(quiz), key, { lines, turn, label });
function round() {
  const s = game.list[game.n]; game.turn = (Math.random() - .5) * 1.1; game.open = true; show(s.key, 0, game.turn);
  ask.textContent = `Sky ${game.n + 1} of 12. Whose stars are these?`; go.hidden = true;
  answers.innerHTML = mix([s, ...mix(SIGNS.filter(x => x !== s)).slice(0, 3)]).map(x => `<button type="button" data-i="${x.i}"><img src="zodiac/s/${x.key}.webp" alt="" width="240" height="240">${x.name}</button>`).join('');
}
answers.onclick = e => {
  const b = e.target.closest('button'); if (!b || !game.open) return; game.open = false;
  const s = game.list[game.n], ok = +b.dataset.i === s.i; if (ok) game.right++;
  answers.querySelectorAll('button').forEach(x => { x.disabled = true; if (+x.dataset.i === s.i) x.classList.add('yes'); else if (x === b) x.classList.add('no') });
  const t0 = performance.now(), run = t => { const f = calm ? 1 : Math.min(1, (t - t0) / 900); show(s.key, ease(Math.max(0, f)), game.turn, f === 1 ? s.star : ''); if (f < 1) requestAnimationFrame(run) }; run(t0);
  ask.textContent = ok ? `Yes, ${s.name}. The bright one is ${s.star}.` : `That is ${s.name}. The bright one is ${s.star}.`;
  score.textContent = `${game.right} right out of ${++game.n}`; go.hidden = false; go.textContent = game.n < 12 ? 'Next sky' : 'See my score'; go.focus({ preventScroll: true });
};
go.onclick = () => {
  if (game && game.done) { if (game.sent) { game = null } else { send({ title: 'Read the sky', text: `I read ${game.right} of 12 skies by their stars alone.`, url: `${HOME}#read` }, score); game.sent = true; go.textContent = 'Play again'; return } }
  if (!game) { game = { list: mix(SIGNS), n: 0, right: 0 }; score.textContent = ''; return round() }
  if (game.n < 12) return round();
  let best = 0; try { best = +localStorage.getItem('sky-best') || 0; localStorage.setItem('sky-best', Math.max(best, game.right)) } catch (e) { }
  game.done = true; answers.innerHTML = ''; ask.textContent = game.right === 12 ? 'Twelve out of twelve. Sailors used to be paid for that.' : game.right > 8 ? 'You know your way around up there.' : game.right > 4 ? 'A good start. The stars will be there tomorrow.' : 'Hard, isn’t it? Orion is easier. Try again.';
  score.textContent = `You read ${game.right} of 12 skies.${best > game.right ? ` Your best is ${best}.` : ''}`; go.textContent = 'Share my score';
};
const preview = () => { if (!game) { const x = sheet(quiz); chart(...x, 'scorpio', { lines: 0, turn: .3 }) } };
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { preview(); o.disconnect() } }).observe(quiz);
addEventListener('resize', () => { if (game && game.open) show(game.list[game.n].key, 0, game.turn); else if (!game) preview() });

// ---------- the card to keep ----------
const card = $('#poster'), pen = card.getContext('2d'); let plate = null, wanted = false, made = '';
const lines = (text, width) => { const out = ['']; for (const w of text.split(' ')) { const t = (out.at(-1) + ' ' + w).trim(); if (pen.measureText(t).width > width) out.push(w); else out[out.length - 1] = t } return out };
async function poster() {
  if (!wanted) return; const s = SIGNS[me]; if (made === s.key) return; made = s.key;
  await Promise.all([document.fonts.load('80px Meta'), document.fonts.load('600 30px Barlow')]).catch(() => { });
  if (!plate) { const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; plate = { c, p: null }; try { plate.p = press(c) } catch (e) { } }
  if (plate.p) { const m = await plate.p.load(s.key); if (SIGNS[me] !== s) return; plate.p.draw({ from: m, to: m, el0: s.el, el: s.el, mid: [540, 452], R: 372, tilt: [.16, .10], turn: 1 }); pen.drawImage(plate.c, 0, 0) }
  else { const i = new Image(); i.src = `zodiac/${s.key}.webp`; await i.decode().catch(() => { }); pen.fillStyle = '#0a0b16'; pen.fillRect(0, 0, 1080, 1350); pen.drawImage(i, 130, 42, 820, 820) }
  const g = pen.createLinearGradient(0, 760, 0, 1350); g.addColorStop(0, 'transparent'); g.addColorStop(.34, '#070915d8'); g.addColorStop(1, '#070915'); pen.fillStyle = g; pen.fillRect(0, 760, 1080, 590);
  pen.save(); pen.translate(600, 880); chart(pen, 430, 420, s.key, { field: 0, rim: 0, zoom: 1.12, bold: 1.8 }); pen.restore();
  pen.textAlign = 'left'; pen.textBaseline = 'alphabetic'; pen.fillStyle = '#fff8ea'; let size = 150; do { pen.font = `${size}px Meta, serif`; size -= 6 } while (pen.measureText(s.name).width > 535); pen.fillText(s.name, 62, 1026);
  pen.fillStyle = '#ffd27a'; pen.font = '600 35px Barlow, sans-serif'; pen.fillText(range(s), 68, 1102);
  pen.fillStyle = '#fff8ea'; pen.font = '400 34px Barlow, sans-serif'; lines(s.myth, 540).forEach((l, i) => pen.fillText(l, 68, 1160 + i * 44));
  pen.fillStyle = '#e6dccb'; pen.font = '600 27px Barlow, sans-serif'; pen.fillText('github.com/windingsky9-droid', 68, 1316);
}
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { wanted = true; poster(); o.disconnect() } }, { rootMargin: '600px' }).observe(card);
const file = () => new Promise(r => card.toBlob(b => r(new File([b], `${SIGNS[me].key}-in-gold.png`, { type: 'image/png' })), 'image/png'));
$('#save').onclick = async () => { const f = await file(), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); $('#cardsay').textContent = 'Saved. It is in your downloads.' };
$('#share').onclick = async () => { const f = await file(), data = { title: `${SIGNS[me].name}, in gold`, url: `${HOME}?sign=${SIGNS[me].key}` }; if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ ...data, files: [f] }) } catch (e) { } } else send(data, $('#cardsay')) };

// ---------- begin ----------
choose(me, true);
if (asked.get('with')) pair();
