{
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const names = window.SAXON_NAMES || {};          // gamertags stay out of the public page
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, at, up) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); up?.append(n); return n; };

/* ---------- the war-band ----------
   A play is a cast with starting places and three steps. In a step: go = walk along these points, call = who is
   talking to whom, look = who watches whom, shot = who shoots whom, down = who falls, flag / heavy = who carries it.
   Places are table squares: x west to east, y from our fort (-10) to theirs (10), z height. */
const HI = 1.36, E = [4.6, -6.4, HI], W = [-4.6, -6.4, HI], KEEP = 1.03;
const BAND = [
  { k: 'sun', c: '#17408f', role: 'The Marksman', tag: 'You. The sun shield',
    what: 'Takes the high ground early and holds it. Calls every push, finishes with a headshot, and leaves the objective to the runners.',
    todo: 'The cost is closing: a won fight only counts when someone cashes it in. So talk, and let the band cash it.',
    nums: [['76%', 'of kills are headshots'], ['8.6', 'callouts a game, 7,177 in the career'], ['1.21', 'flag grabs a game. Not the job']],
    cast: { sun: [1, -9], boar: [-1.4, -8.4], horse: [2.8, -8.4], foe1: [-1.5, 8.2], foe2: [7, 8.4] },
    steps: [
      ['Skip the power weapon. Take the perch first.', { go: { sun: [[1, -9], [2.6, -8.8], [4.6, -9.3], [4.6, -8.2, .75], E], boar: [[-1.4, -8.4], [-1, -5.6], [0, -4.4]], horse: [[2.8, -8.4], [0, -7.6], [-6.4, -7.8], [-9.2, -4.4]] } }],
      ['Say what you see. Now everyone knows where to look.', { call: ['sun', 'boar', 'horse'], go: { foe1: [[-1.5, 8.2], [-2.4, 6.6], [2.9, 6.2], [4.6, 3.4]] } }],
      ['Shoot the first one who crosses, then step back before they find you.', { shot: [['sun', 'foe1']], down: ['foe1'], go: { sun: [E, E, [4.6, -7.6, .95]] } }]] },
  { k: 'boar', c: '#8e1d14', role: 'The Brawler', tag: 'The boar shield',
    what: 'Starts every fight up close, soaks up the pressure and still talks: the second-most callouts in the band. Career rank Hero over 2,484 matches.',
    todo: 'Let the Brawler open. You finish it from range while they are looking the wrong way.',
    nums: [['3.9', 'melee kills a game'], ['1,569', 'in Ranked Slayer, about 360 above their Arena rating'], ['32', 'games together']],
    cast: { sun: E, boar: [0, -8.6], foe1: [0, 6.4], foe2: [3.4, 7.4] },
    steps: [
      ['The Brawler walks straight at them through the middle.', { go: { boar: [[0, -8.6], [0, -4.4], [0, -2.2, KEEP], [0, -.9, KEEP]], foe1: [[0, 6.4], [0, 4.4], [0, 2.2, KEEP], [0, .9, KEEP]] } }],
      ['They all turn to face the closest threat.', { look: [['foe1', 'boar'], ['foe2', 'boar']], clash: ['boar'], go: { foe2: [[3.4, 7.4], [3.9, 5.2], [4.4, 1.6]] } }],
      ['Now their side is open to you. Take the heads.', { shot: [['sun', 'foe2'], ['sun', 'foe1']], down: ['foe2', 'foe1'] }]] },
  { k: 'wyrm', c: '#2d211d', d: '#fff1', role: 'The Siege-breaker', tag: 'The dragon shield',
    what: 'Lives on the power-weapon timer, at over three times your rate. Deals 4,434 damage a game and takes 4,442, so every push is a trade.',
    todo: 'Give them the heavy weapon, then cover the reload.',
    nums: [['8.4%', 'of kills with power weapons'], ['1.14', 'K/D'], ['28', 'games together']],
    cast: { sun: E, wyrm: [2.6, -8.8], foe1: [9.8, 8.8], foe2: [0, .9, KEEP] }, pad: 1,
    steps: [
      ['Call the timer. The Siege-breaker heads for the pad.', { call: ['sun', 'wyrm'], go: { wyrm: [[2.6, -8.8], [7.4, -8.6], [9.2, -4.6], [9.8, -2]] } }],
      ['Guard the pickup, so nobody steals it.', { go: { foe1: [[9.8, 8.8], [9.6, 3.6]], wyrm: [[9.8, -2], [10.1, 0, .35]] }, shot: [['sun', 'foe1']], down: ['foe1'], heavy: 'wyrm' }],
      ['They crash the keep. You cover the reload.', { go: { wyrm: [[10.1, 0, .35], [7.8, -1.2], [4.4, -1]] }, look: [['sun', 'wyrm']], blast: [0, .9, KEEP], from: 'wyrm', down: ['foe2'] }]] },
  { k: 'wolf', c: '#17492f', role: 'The Silent Reaver', tag: 'The wolf shield',
    what: 'The most output in the band: 17.6 kills and 5,385 damage a game, with 79% of kills on the head. And almost no words.',
    todo: 'Point them at a lane, then do the talking for them.',
    nums: [['17.6', 'kills a game'], ['79%', 'of kills are headshots'], ['0.1', 'callouts a game', 8.6, .1]],
    cast: { sun: W, wolf: [-1.6, -8.8], boar: [1.4, -8.6], foe1: [-9.6, 2.6], foe2: [-9.2, 7.8] },
    steps: [
      ['Give the Reaver one lane: the west edge.', { call: ['sun', 'wolf'], go: { wolf: [[-1.6, -8.8], [-7.6, -8.8], [-9.8, -6], [-9.9, -3]] } }],
      ['They clear it without a word.', { go: { wolf: [[-9.9, -3], [-9.6, -.4], [-9.4, 4.6]] }, shot: [['wolf', 'foe1'], ['wolf', 'foe2']], down: ['foe1', 'foe2'] }],
      ['So you say it: the lane is open, push now.', { call: ['sun', 'boar'], go: { boar: [[1.4, -8.6], [-6.6, -8.8], [-9.2, -5], [-9.2, 1.6]] } }]] },
  { k: 'horse', c: '#e9a52b', t: '#1c1305', d: '#1c130518', n: '#1c1305', m: '#fff', role: 'The Runner', tag: 'The horse shield',
    what: 'Grabs the flag nearly five times as often as you do. Often goes down for it, and shows you exactly where the enemy is standing.',
    todo: 'The Runner is the bait. You are the trade.',
    nums: [['5.93', 'flag grabs a game', 1.21, 5.93], ['0.58', 'K/D. They pay for the grabs'], ['14', 'games together, 42.9% won']],
    cast: { sun: E, horse: [-1, -8.8], foe1: [4.6, 3.6] }, flag: [0, 10.1],
    steps: [
      ['The Runner sprints for their flag.', { go: { horse: [[-1, -8.8], [-6.4, -7.8], [-5.9, -1.4], [-3.4, 3], [-1, 6.4], [0, 8.8]] }, late: 'horse' }],
      ['The Runner goes down. The shooter just gave away their spot.', { shot: [['foe1', 'horse']], down: ['horse'], mark: 'foe1' }],
      ['Drop the shooter before their shield comes back.', { shot: [['sun', 'foe1']], down: ['foe1'] }]] },
  { k: 'ship', c: '#0f6268', role: 'The Quiet Carrier', tag: 'The longship shield',
    what: 'The one who actually brings the flag home, and never says a word about it.',
    todo: 'When the Carrier has the flag, you are their radio.',
    nums: [['0.2', 'callouts a game', 8.6, .2], ['0.78', 'K/D'], ['6', 'games together, a small sample. 33.3% won']],
    cast: { sun: E, ship: [0, 8.8], foe1: [2.4, 8.4] }, carry: 'ship',
    steps: [
      ['The Carrier takes the flag the long way round.', { go: { ship: [[0, 8.8], [1.4, 8.2], [7, 8], [9.2, 4.6], [9, 1.6]] } }],
      ['Someone gives chase. The Carrier won’t call it, so you do.', { call: ['sun', 'ship'], look: [['foe1', 'ship']], go: { foe1: [[2.4, 8.4], [7, 8], [9.1, 5.4]], ship: [[9, 1.6], [9.2, -1.6]] } }],
      ['Stop the chaser. The flag gets home.', { shot: [['sun', 'foe1']], down: ['foe1'], go: { ship: [[9.2, -1.6], [8.8, -5.4], [6.8, -8.8], [2, -8.8], [0, -9.4]] }, home: 1 }]] },
  { k: 'raven', c: '#43307a', role: 'The Mirror', tag: 'The raven shield',
    what: 'Plays your job, with even sharper aim.',
    todo: 'Two marksmen on one sightline is one marksman. Take opposite perches.',
    nums: [['68%', 'accuracy', 56.5, 68], ['1.08', 'K/D'], ['6', 'games together, a small sample. 33.3% won']],
    cast: { sun: [4.1, -6.5, HI], raven: [5.2, -6.3, HI], foe1: [0, 7], foe2: [-3, 4.8] },
    steps: [
      ['Same perch, same view: one marksman’s worth of cover.', { look: [['sun', 'foe1'], ['raven', 'foe1']] }],
      ['Split. The Mirror takes the other perch.', { go: { raven: [[5.2, -6.3, HI], [4.6, -8.2, .75], [4.4, -9.3], [0, -7.8], [-4.4, -9.3], [-4.6, -8.2, .75], W], foe1: [[0, 7], [0, 5.2]] } }],
      ['Now the middle is seen from two sides. Nobody can face you both.', { shot: [['raven', 'foe1'], ['sun', 'foe1']], down: ['foe1'], look: [['raven', 'foe2']] }]] }];

const pic = (k, dir = '') => `saxon/${dir}${k}.webp`;
$('#wall').innerHTML = BAND.map(b => `<a href="#${b.k}" aria-label="${b.role}"><img src="${pic(b.k, 'flat-')}" alt="" width="52" height="52"></a>`).join('');
$('#band').innerHTML = BAND.map(b => `<section class="mate" id="${b.k}" style="--c:${b.c};${b.t ? `--t:${b.t};` : ''}${b.d ? `--d:${b.d};` : ''}${b.n ? `--n:${b.n};--m:${b.m};` : ''}"><div class="in">
  <div class="shield" data-k="${b.k}"><img src="${pic(b.k)}" width="1000" height="1000" alt="${b.role}: ${b.tag.replace('You. ', '')}, painted boards with a golden emblem and a rim of runes" loading="lazy"><canvas width="560" height="560" aria-hidden="true"></canvas></div>
  <div><h2>${b.role}</h2><p class="tag">${names[b.k] ? names[b.k] + '. ' : ''}${b.tag}</p>
    <p class="what">${b.what}</p><p class="do">${b.todo}</p>
    <ul class="nums">${b.nums.map(n => `<li><b>${n[0]}</b><span>${n[1]}</span>${n[2] ? `<div class="vs"><i style="width:${n[3] / Math.max(n[2], n[3]) * 100}%"></i><em>them</em><i class="you" style="width:${n[2] / Math.max(n[2], n[3]) * 100}%"></i><em>you, ${n[2]}</em></div>` : ''}</li>`).join('')}</ul></div>
  <div class="play"><figure class="table"><img src="${pic('table')}" width="1500" height="1000" alt="A war table seen from above: two stone forts, a keep in the middle and wooden perches" loading="lazy"><svg viewBox="0 0 1500 1000" aria-hidden="true"></svg></figure>
    <div><ol class="steps">${b.steps.map(s => `<li><button type="button">${s[0]}</button></li>`).join('')}</ol><p style="margin-top:14px"><button class="pause" type="button">Pause</button></p></div></div>
</div></section>`).join('');

/* ---------- shields that turn ---------- */
const N = 13, COLS = 5, REST = 3, SIZE = 560;
const turners = $$('.shield').map(box => {
  const ctx = $('canvas', box).getContext('2d'), t = { box, ctx, at: REST, want: REST, img: null, last: 0, ready: false };
  t.draw = () => { const f = Math.round(t.at); if (f === t.shown || !t.ready) return; t.shown = f; ctx.clearRect(0, 0, SIZE, SIZE); ctx.drawImage(t.img, f % COLS * SIZE, (f / COLS | 0) * SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE); };
  t.turn = p => { t.want = Math.max(0, Math.min(N - 1, p * (N - 1))); t.last = performance.now(); wake(); };
  if (!calm) {
    box.closest('section').addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const r = box.getBoundingClientRect(); t.turn(.5 + (e.clientX - r.left - r.width / 2) / (r.width * 1.5)); } });
    box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') { const r = box.getBoundingClientRect(); t.turn((e.clientX - r.left) / r.width); } });
  }
  return t;
});
const near = new IntersectionObserver(es => es.forEach(e => {
  const t = turners.find(t => t.box === e.target); t.near = e.isIntersecting;
  if (t.near && !t.img && !calm) { t.img = new Image(); t.img.onload = () => { t.ready = true; t.draw(); }; t.img.src = pic(t.box.dataset.k, 'turn-'); }
  if (!t.near && t.img) { t.img.src = ''; t.img = null; t.ready = false; t.shown = -1; t.box.classList.remove('turning'); }
}), { rootMargin: '500px' });
turners.forEach(t => near.observe(t.box));
let awake = 0;
const wake = () => { if (!awake) awake = requestAnimationFrame(spin); };
function spin(now) {
  awake = 0; let busy = false;
  for (const t of turners) {
    if (!t.ready) continue;
    if (now - t.last > 900) t.want = REST;
    const d = t.want - t.at; t.at += Math.abs(d) < .02 ? d : d * .16; t.draw();
    const resting = t.want === REST && Math.abs(t.at - REST) < .3 && now - t.last > 900;
    t.box.classList.toggle('turning', !resting);
    if (!resting) busy = true;
  }
  if (busy) wake();
}
let lastY = scrollY;
addEventListener('scroll', () => {
  const v = scrollY - lastY; lastY = scrollY;
  if (calm || Math.abs(v) < 1 || matchMedia('(hover:hover)').matches) return;
  for (const t of turners) if (t.near) { const r = t.box.getBoundingClientRect(); t.turn((r.top + r.height / 2) / innerHeight); }
}, { passive: true });

/* ---------- the war table ---------- */
const M = /*CAMERA*/[[1.194444, 0.323152, -0.38154, 21.800652], [0.0, -1.092504, -1.482272, 17.778601], [0.0, 0.646305, -0.763079, 43.601303]]/*END*/;
const dot = (r, p) => r[0] * p[0] + r[1] * p[1] + r[2] * (p[2] || 0) + r[3];
const W0 = dot(M[2], [0, 0, 0]);
const put = p => { const w = dot(M[2], p); return [dot(M[0], p) / w * 1500, dot(M[1], p) / w * 1000, W0 / w]; };
const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
const along = (pts, t) => {
  if (pts.length < 2) return pts[0];
  const L = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), all = L.reduce((a, b) => a + b, 0) || 1;
  let d = t * all;
  for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) { const f = L[i] ? Math.min(1, d / L[i]) : 1, a = pts[i], b = pts[i + 1]; return [0, 1, 2].map(j => (a[j] || 0) + ((b[j] || 0) - (a[j] || 0)) * f); } d -= L[i]; }
};
const LONG = 3000, HOLD = 700, chest = 34;
class Play {
  constructor(b, sec) {
    Object.assign(this, { b, i: 0, t: 0, on: false, paused: calm });
    this.svg = $('.table svg', sec); this.btns = $$('.steps button', sec); this.pause = $('.pause', sec);
    this.under = el('g', {}, this.svg); this.over = el('g', {}, this.svg); this.top = el('g', {}, this.svg);
    this.men = {};
    for (const k in b.cast) {
      const foe = k.startsWith('foe'), g = el('g', {}, this.over);
      el('ellipse', { cx: 0, cy: 3, rx: 30, ry: 10, fill: '#000', opacity: .5 }, g);
      const s = el('g', {}, g); el('image', { href: pic(foe ? 'foe' : k, 'flat-'), x: -39, y: -74, width: 78, height: 78 }, s);
      if (foe) el('circle', { cx: 0, cy: -35, r: 37, fill: 'none', stroke: '#ff5a45', 'stroke-width': 4 }, s);
      if (k === 'sun') el('circle', { cx: 0, cy: -35, r: 40, fill: 'none', stroke: '#ffcf6b', 'stroke-width': 4 }, s);
      this.men[k] = { g, s };
    }
    // where everyone stands when each step begins
    this.start = [{ at: b.cast, down: [], flag: b.carry || null, heavy: null }];
    for (const [, a] of b.steps) {
      const p = this.start.at(-1), at = { ...p.at };
      for (const k in a.go || {}) at[k] = a.go[k].at(-1);
      this.start.push({ at, down: [...p.down, ...(a.down || [])], flag: a.home ? null : p.flag, heavy: a.heavy || p.heavy, home: a.home });
    }
    this.btns.forEach((x, i) => x.addEventListener('click', () => { this.i = i; this.t = 0; this.paused = calm; this.label(); calm ? this.draw(1) : run(); }));
    this.pause.addEventListener('click', () => { this.paused = !this.paused; this.label(); run(); });
    this.label(); this.draw(calm ? 1 : 0);
  }
  label() { this.pause.textContent = this.paused ? 'Play' : 'Pause'; this.btns.forEach((x, i) => { i === this.i ? x.setAttribute('aria-current', 'step') : x.removeAttribute('aria-current'); if (i !== this.i) x.style.setProperty('--p', 0); }); }
  tick(dt) {
    this.t += dt;
    if (this.t > LONG + HOLD) { this.t = 0; this.i = (this.i + 1) % this.b.steps.length; this.label(); }
    this.btns[this.i].style.setProperty('--p', Math.min(100, this.t / LONG * 100));
    this.draw(Math.min(1, this.t / LONG));
  }
  draw(t) {
    const st = this.start[this.i], a = this.b.steps[this.i][1], pos = {}, fight = a.shot || a.blast, gone = fight ? .55 : .5;
    this.under.replaceChildren(); this.top.replaceChildren();
    for (const k in this.men) {
      const path = a.go?.[k]; pos[k] = path ? along(path, ease(Math.min(1, t / (fight && !path.slow ? .8 : .95)))) : st.at[k];
      if (path && !k.startsWith('foe')) {
        const n = 26, f = ease(Math.min(1, t / (fight ? .8 : .95)));
        el('path', { d: 'M' + [...Array(n + 1)].map((_, i) => put(along(path, f * i / n)).slice(0, 2).map(v => v.toFixed(1)).join(' ')).join('L'), fill: 'none', stroke: '#ffcf6b', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-dasharray': '2 13', opacity: .95 }, this.under);
      }
    }
    const down = new Set(st.down), order = Object.keys(pos).sort((x, y) => pos[y][1] - pos[x][1]);
    const line = (p, q, at) => { const A = put(pos[p]), B = put(pos[q]); return el('line', { x1: A[0], y1: A[1] - chest * A[2], x2: B[0], y2: B[1] - chest * B[2], 'stroke-linecap': 'round', ...at }, this.top); };
    for (const [p, q] of a.look || []) if (t > .12) line(p, q, { stroke: p.startsWith('foe') ? '#ff5a45' : '#ffcf6b', 'stroke-width': 4, 'stroke-dasharray': '4 12', opacity: Math.min(.95, (t - .12) * 6) });
    (a.shot || []).forEach(([p, q], i) => {
      const s = gone + i * .16 - .06; if (t < s) return;
      const o = Math.max(0, 1 - (t - s) / .3), c = p.startsWith('foe') ? '#ff5a45' : '#fff3cf';
      line(p, q, { stroke: c, 'stroke-width': 4 + 9 * o, opacity: .25 + .75 * o });
    });
    (a.down || []).forEach((k, i) => { if (t > gone + i * .16) down.add(k); });
    if (a.call) {
      const [p, ...to] = a.call, A = put(pos[p]);
      for (let i = 0; i < 3; i++) { const r = (t * 2.6 + i / 3) % 1; el('circle', { cx: A[0], cy: A[1] - chest * A[2], r: 44 + r * 96, fill: 'none', stroke: '#fff', 'stroke-width': 5 * (1 - r), opacity: 1 - r }, this.top); }
      to.forEach(q => line(p, q, { stroke: '#fff', 'stroke-width': 4, 'stroke-dasharray': '1 11', opacity: Math.min(.9, t * 5) }));
    }
    if (a.blast && t > .5) {
      const B = put(a.blast), r = Math.min(1, (t - .5) / .4); line(a.from, 'foe2', { stroke: '#ff9a3a', 'stroke-width': 10 * (1 - r) + 1, opacity: 1 - r });
      for (const [q, c] of [[1, '#ff7a2e'], [.6, '#ffd77c']]) el('circle', { cx: B[0], cy: B[1] - 26, r: 26 + 105 * r * q, fill: c, opacity: .75 * (1 - r) }, this.top);
    }
    if (a.clash) { const A = put([0, 0, KEEP]); for (let i = 0; i < 8; i++) { const w = i * .785 + t * 3, r = 20 + 34 * Math.abs(Math.sin(t * 16 + i)); el('line', { x1: A[0] + Math.cos(w) * 14, y1: A[1] - 34 + Math.sin(w) * 14, x2: A[0] + Math.cos(w) * r, y2: A[1] - 34 + Math.sin(w) * r, stroke: '#ffe2a0', 'stroke-width': 4, 'stroke-linecap': 'round' }, this.top); } }
    if (a.mark && t > .6) { const A = put(pos[a.mark]); el('circle', { cx: A[0], cy: A[1] - chest * A[2], r: 56 + 6 * Math.sin(t * 24), fill: 'none', stroke: '#ffcf6b', 'stroke-width': 6, 'stroke-dasharray': '22 12' }, this.top); }
    for (const k of order) {
      const m = this.men[k], P = put(pos[k]), d = down.has(k);
      this.over.append(m.g);
      m.g.setAttribute('transform', `translate(${P[0].toFixed(1)} ${P[1].toFixed(1)}) scale(${P[2].toFixed(3)})`);
      m.s.setAttribute('transform', d ? 'translate(0 -6) scale(1 .42) rotate(24)' : ''); m.g.setAttribute('opacity', d ? .55 : 1);
    }
    // the flag and the heavy weapon
    const flag = (x, y, s) => { const g = el('g', { transform: `translate(${x} ${y}) scale(${s})` }, this.top); el('path', { d: 'M0 0V-62', stroke: '#e9d6b0', 'stroke-width': 6, 'stroke-linecap': 'round' }, g); el('path', { d: 'M2-62h40l-10 13 10 13H2z', fill: '#d9331f', stroke: '#fff', 'stroke-width': 2.5 }, g); };
    const who = a.late === 'horse' && t > .93 ? 'horse' : st.flag;
    if (who) { const P = put(pos[who]); flag(P[0] + 26 * P[2], P[1] - 34 * P[2], P[2]); }
    if (a.home && t > .9) { const H = put([0, -9.4]); for (const r of [70, 100]) el('circle', { cx: H[0], cy: H[1] - 30, r, fill: 'none', stroke: '#ffcf6b', 'stroke-width': 6, opacity: (t - .9) * 9 }, this.top); }
    if (this.b.pad) {
      const got = st.heavy || (a.heavy && t > .82), P = put(got ? pos.wyrm : [10.1, 0, .5]);
      const g = el('g', { transform: `translate(${P[0] + (got ? 30 : 0)} ${P[1] - (got ? 66 : 30)})` }, this.top);
      el('circle', { r: 21 + 2 * Math.sin(this.t / 160), fill: '#ff7a2e', stroke: '#fff', 'stroke-width': 3 }, g);
      el('path', { d: 'M-9 8 5-6M1-10 9-2', stroke: '#fff', 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
    }
  }
}
const plays = BAND.map(b => new Play(b, document.getElementById(b.k)));
let running = 0, then = 0;
const run = () => { if (!running) { then = performance.now(); running = requestAnimationFrame(beat); } };
function beat(now) { running = 0; const dt = Math.min(60, now - then); then = now; let any = false; for (const p of plays) if (p.on && !p.paused) { p.tick(dt); any = true; } if (any) running = requestAnimationFrame(beat); }
const seen = new IntersectionObserver(es => { for (const e of es) plays.find(p => p.svg.parentNode === e.target).on = e.isIntersecting; run(); }, { threshold: .35 });
plays.forEach(p => seen.observe(p.svg.parentNode));

/* which shield is the reader at */
const links = $$('#wall a');
const place = new IntersectionObserver(es => { for (const e of es) links.find(a => a.hash === '#' + e.target.id).toggleAttribute('aria-current', e.isIntersecting); }, { rootMargin: '-45% 0px -54% 0px' });
$$('.mate').forEach(s => place.observe(s));

/* ---------- charts ---------- */
const pct = v => v.toFixed(1).replace('.0', '') + '%';
$('#lineups').innerHTML = [
  [['sun', 'boar'], 'With the Brawler', 8, 5, 1.22, '#8e1d14'], [['sun', 'boar', 'wyrm'], 'With both regulars', 6, 4, 1.36, '#b5451a'],
  [['sun'], 'With strangers only', 5, 5, 1.47, '#17408f'], [['sun', 'wyrm'], 'With the Siege-breaker', 5, 6, 1.16, '#2d211d']]
  .map(([s, n, w, l, kd, c]) => `<div class="line"><div class="who"><span>${s.map(k => `<img src="${pic(k, 'flat-')}" alt="" width="46" height="46">`).join('')}</span>${n}</div><div class="track"><i style="width:${w / (w + l) * 100}%;--b:${c}">${w} won, ${l} lost</i></div><div><b>${kd.toFixed(2)}</b> your K/D</div></div>`).join('');
const bars = (id, rows, mark) => $(id).innerHTML = rows.map(([n, v], i) => `<div class="${mark(i, rows.length)}"><span>${n}</span><s><i style="width:${v}%"></i></s><span>${pct(v)}</span></div>`).join('');
const ends = (i, n) => i === 0 ? 'top' : i === n - 1 ? 'low' : '';
bars('#modes', [['Oddball', 48.7], ['Slayer', 48.2], ['King of the Hill', 46.6], ['Capture the Flag', 46.1], ['Strongholds', 44.2]], ends);
bars('#maps', [['Streets', 72.7], ['Empyrean', 63.6], ['Live Fire', 61.1], ['Recharge', 37.5], ['Solitude', 33.3], ['Aquarius', 20]], ends);
$('#months').innerHTML = [['May', 1.16], ['June', 1], ['July', 1.26], ['August', 1.36]].map(([m, v]) => `<div style="--h:${v / 1.36 * 100}"><b>${v.toFixed(2)}</b>${m}</div>`).join('');
$('#session').innerHTML = [...Array(14)].map((_, i) => `<i class="${i > 8 ? 'late' : ''}">${i + 1}</i>`).join('');
$('#spree').innerHTML = [['Killing Spree', 5, 211], ['Killing Frenzy', 10, 13], ['Running Riot', 15, 1], ['Rampage', 20, 1], ['Nightmare', 25, 1], ['Boogeyman', 30, 1], ['Grim Reaper', 35, 1], ['Demon', 40, 1]]
  .map(([n, k, c], i) => `<div style="--h:${36 + k * 1.6};--o:${i}"><b>${k}</b>${n}<small>${c === 1 ? 'once' : c + ' times'}</small></div>`).join('');
$('#medalrow').innerHTML = [['923', 'Shot Caller', 'A headshot moments after marking the enemy'], ['829', 'Perfect', 'A precision kill with no wasted shot'], ['785', 'Double Kill', 'Two in quick succession'], ['293', 'Reversal', 'Killed an enemy who shot first'], ['174', 'Killjoy', 'Ended someone’s spree'], ['118', 'Wingman', 'Ten assists in a game'], ['5', 'Overkill', 'Four in quick succession. Mythic'], ['1', 'Perfection', 'Won with 15 or more kills and no deaths. Mythic']]
  .map(([n, t, d]) => `<li><b>${n}</b><strong>${t}</strong>${d}</li>`).join('');
$('#facts').innerHTML = [['75.2 to 76.8%', 'Your headshot share in each of your five main modes. Across 1,500+ games it moves by 1.6 points. Your aim does not care what you are playing.'], ['+570K', 'More damage dealt than taken over your career, 7.92M to 7.35M, on a 46.6% win rate. You win fights more often than games.'], ['39.5 seconds', 'Your average life. Short for someone who shoots this well, so your deaths are worth a look in your next replay.'], ['81%', 'Headshots in your last 25 ranked games, with 60.6% accuracy, even during a 9 and 11 stretch.'], ['37, 18, 10', 'Kills, deaths and assists in your best August game, on Lattice: 33 of 37 kills on the head and 9,304 damage.'], ['6.2%', 'Of your flag grabs become captures: 161 from 2,598. Hand it to the Carrier.']]
  .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

const ORDERS = [['Take the perch, then talk', 'Your calls are worth more alive on high ground than spent on a flag grab.'], ['Trade the shooter', 'When the Runner drops, shoot whoever did it. Leave the flag to the Runner and the Carrier.'], ['Queue Slayer with the Brawler', 'It is their strongest playlist and your best record together.'], ['Ask for Oddball and the hill', 'Guarding one spot is your game, and those modes pay for it.'], ['Split from the Mirror', 'Opposite perches, always.'], ['Dodge Aquarius when you can', 'The one map where your gunfights do not turn into wins.'], ['Stop at nine', 'From game ten on, your aim pays the price.']];
let done = []; try { done = JSON.parse(localStorage.getItem('saxon-orders')) || []; } catch { }
$('#orders').innerHTML = ORDERS.map(([a, b], i) => `<li><label><input type="checkbox" id="order-${i}" ${done.includes(i) ? 'checked' : ''}><span><b>${a}</b>${b}</span></label></li>`).join('');
$('#orders').addEventListener('change', () => { try { localStorage.setItem('saxon-orders', JSON.stringify($$('#orders input').flatMap((x, i) => x.checked ? [i] : []))); } catch { } });
$('#weeks').innerHTML = [['Angles', 'In Theater, pause at your first death in ten losses. Was it the angle, the timing or the missing trade? Pick three off-angles per map.', 'Deaths a game under 14.1'], ['Power and grenades', 'Throw before every planned peek. Learn when power weapons return on Aquarius, Live Fire and Recharge.', 'Grenade kills from 0.25 to 0.5 a game'], ['Movement', 'Twenty minutes a day on a parkour map. In drills, never stand still.', 'Ranked Snipers K/D above 1.25'], ['Two as one', 'Queue Doubles with one partner. Agree callouts first, then review three losses together.', 'Doubles past the 1,277 peak']]
  .map(([t, d, g]) => `<div><b>${t}</b><p>${d}</p><p>Goal: ${g}</p></div>`).join('');

/* ---------- the angle trainer ---------- */
$('#rules').innerHTML = [['Aim at head height', 'Rest your aim where a head will appear, not on the floor. The first shot lands without a flick.'], ['Know your way out', 'Before you peek, know the cover you will drop behind when your shield pops.'], ['Never peek the same spot twice', 'After a miss they are aimed at your last place. Move first.'], ['One at a time', 'Stand where one enemy can see you. One against three is winnable as three single fights.'], ['Two sides beat one', 'With a friend, cover the same lane from two places. They cannot face you both.']]
  .map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('');
{
  const yard = $('#yard'), WALLS = [[0, 236, 150, 26], [232, 236, 178, 26], [500, 236, 130, 26], [712, 236, 88, 26], [292, 98, 30, 84], [560, 84, 84, 28], [120, 372, 92, 30], [356, 356, 30, 96], [540, 392, 116, 28]];
  const FOES = [[96, 86], [430, 60], [716, 104]], R0 = 22, STEP = 30;
  const tile = el('pattern', { id: 'tile', width: 40, height: 40, patternUnits: 'userSpaceOnUse' }, el('defs', {}, yard)); el('path', { d: 'M40 0H0V40', fill: 'none', stroke: '#fff', opacity: .07 }, tile);
  el('rect', { width: 800, height: 520, fill: 'url(#tile)' }, yard);
  const sight = el('g', {}, yard);
  for (const [x, y, w, h] of WALLS) { el('rect', { x: x + 5, y: y + 9, width: w, height: h, fill: '#0008' }, yard); el('rect', { x, y, width: w, height: h, rx: 3, fill: '#b7aa93' }, yard); el('rect', { x, y, width: w, height: 6, rx: 3, fill: '#e2d8c4' }, yard); }
  for (const [x, y] of FOES) { el('image', { href: pic('foe', 'flat-'), x: x - 24, y: y - 24, width: 48, height: 48 }, yard); el('circle', { cx: x, cy: y, r: 25, fill: 'none', stroke: '#ff5a45', 'stroke-width': 4 }, yard); }
  const me = el('g', { class: 'you', tabindex: 0, role: 'button', 'aria-label': 'Your shield. Arrow keys move it.' }, yard);
  el('circle', { r: 44, fill: 'transparent' }, me); el('circle', { r: 28, fill: '#0b1020' }, me); el('image', { href: pic('sun', 'flat-'), x: -27, y: -27, width: 54, height: 54 }, me); el('circle', { r: 28, fill: 'none', stroke: '#ffcf6b', 'stroke-width': 4 }, me);
  const hit = (a, b, [x, y, w, h], pad = 0) => { let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]], lo = [x - pad, y - pad], hi = [x + w + pad, y + h + pad]; for (const i of [0, 1]) { if (Math.abs(d[i]) < 1e-9) { if (a[i] < lo[i] || a[i] > hi[i]) return false; continue; } let p = (lo[i] - a[i]) / d[i], q = (hi[i] - a[i]) / d[i]; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) return false; } return true; };
  const sees = p => FOES.map(f => !WALLS.some(w => hit(f, p, w)));
  const free = p => p[0] > R0 && p[0] < 800 - R0 && p[1] > 150 && p[1] < 520 - R0 && !WALLS.some(w => hit(p, p, w, R0));
  const cover = p => { for (let r = 0; r <= 180; r += 10) for (let i = 0; i < 24; i++) { const q = [p[0] + r * Math.cos(i * .2618), p[1] + r * Math.sin(i * .2618)]; if (free(q) && !sees(q).includes(true) && !WALLS.some(w => hit(p, q, w, R0 - 4))) return Math.round(r / STEP * 2) / 2; } return 9; };
  const START = [330, 208]; let at = [...START], pick = 0, glide = 0;
  const steps = n => n <= 1 ? 'one step' : n + ' steps';
  const show = () => {
    me.setAttribute('transform', `translate(${at[0]} ${at[1]})`);
    const s = sees(at), n = s.filter(Boolean).length, c = cover(at); sight.replaceChildren();
    FOES.forEach((f, i) => el('line', { x1: f[0], y1: f[1], x2: at[0], y2: at[1], stroke: s[i] ? '#ff5a45' : '#fff', 'stroke-width': s[i] ? 6 : 2, 'stroke-dasharray': s[i] ? '' : '3 10', opacity: s[i] ? .95 : .28 }, sight));
    $('#verdict').textContent = n === 0 ? 'Nobody can see you. Safe, but you can’t shoot either.' : n === 1 && c <= 2 ? `That’s the spot. One fight at a time, and cover is ${steps(c)} away.` : n === 1 ? `One fight at a time. But cover is ${c > 6 ? 'far away' : steps(c) + ' away'}: what if you lose the first shot?` : n === 2 ? 'Two of them can shoot you. Move until one line is left.' : 'All three can see you. This is how a life ends in 39.5 seconds.';
  };
  const go = p => { if (free(p)) { at = p; show(); return true; } for (const q of [[p[0], at[1]], [at[0], p[1]]]) if (free(q)) { at = q; show(); return true; } };
  const pt = e => { const r = yard.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 800, (e.clientY - r.top) / r.height * 520]; };
  let hold = false;
  yard.addEventListener('pointerdown', e => { hold = true; cancelAnimationFrame(glide); yard.setPointerCapture(e.pointerId); go(pt(e)); });
  yard.addEventListener('pointermove', e => { if (hold) go(pt(e)); });
  for (const x of ['pointerup', 'pointercancel']) yard.addEventListener(x, () => { hold = false; });
  me.addEventListener('keydown', e => { const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (d) { e.preventDefault(); go([at[0] + d[0], at[1] + d[1]]); } });
  const move = q => { cancelAnimationFrame(glide); const from = [...at], t0 = performance.now(); const f = now => { const t = calm ? 1 : Math.min(1, (now - t0) / 700), k = ease(t); at = [from[0] + (q[0] - from[0]) * k, from[1] + (q[1] - from[1]) * k]; show(); if (t < 1) glide = requestAnimationFrame(f); }; glide = requestAnimationFrame(f); };
  let spots;
  $('#good').addEventListener('click', () => {
    if (!spots) { spots = []; for (let y = 160; y < 500; y += 14) for (let x = 30; x < 780; x += 14) { const p = [x, y]; if (free(p) && sees(p).filter(Boolean).length === 1 && cover(p) <= 1.5 && !spots.some(q => Math.hypot(q[0] - x, q[1] - y) < 130)) spots.push(p); } }
    move(spots[pick++ % spots.length]);
  });
  $('#reset').addEventListener('click', () => move(START));
  show();
}

/* ---------- embers over the first picture ---------- */
if (!calm) {
  const cv = $('#embers'), g = cv.getContext('2d'); let on = true, w, h, id = 0;
  const E1 = [...Array(46)].map(() => ({ x: Math.random(), y: Math.random(), s: .5 + Math.random() * 1.6, v: .00002 + Math.random() * .00005, p: Math.random() * 9 }));
  const size = () => { const d = Math.min(2, devicePixelRatio); w = cv.width = cv.clientWidth * d; h = cv.height = cv.clientHeight * d; };
  const roSize = new ResizeObserver(size); roSize.observe(cv); let last = 0;
  const step = now => {
    id = 0; const dt = Math.min(50, now - last); last = now; g.clearRect(0, 0, w, h);
    for (const e of E1) { e.y -= e.v * dt; e.x += Math.sin(now / 1500 + e.p) * .00004 * dt; if (e.y < -.02) { e.y = 1.02; e.x = Math.random(); } g.globalAlpha = (.45 + .55 * Math.sin(now / 260 + e.p)) * Math.min(1, e.y * 4); g.fillStyle = e.s > 1.3 ? '#ffd08a' : '#ff8a35'; g.beginPath(); g.arc(e.x * w, e.y * h, e.s * w / 900 + .5, 0, 7); g.fill(); }
    if (on) id = requestAnimationFrame(step);
  };
  const heroSeen = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !id) id = requestAnimationFrame(step); }); heroSeen.observe(cv);
}
}
