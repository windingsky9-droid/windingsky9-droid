// Turns a scenario file into a running game: who owns what, how many people live there, who is friends with whom.
import { Dice, hash, clamp, km } from '../core/util.js'
import { BRANCHES, MAXTECH, SIGN_ID, B, BUILDINGS, GOODS, R } from './rules.js'
import { TIE, blank, makeCiv, setOwner, tie, foeAdd } from './state.js'
import { declareRaw } from './war.js'
import { refreshAll } from './economy.js'

const FIRST = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22]      // the day in each month when the Sun enters a new sign
export const signOfDay = (m, d) => (m + 8 + (d >= FIRST[m - 1] ? 1 : 0)) % 12

function lots(names) {                                          // deal the twelve signs evenly to everyone without one
  let k = hash(names.join('')) % 12
  return new Map([...names].sort((a, b) => hash(a) - hash(b)).map(n => [n, k++ * 5 % 12]))
}

/** "FRA:Paris,Lyon;BEL:*" → province numbers. Named towns are taken before stars, whoever comes first in the file. */
function landOf(w, lines, bad) {
  const owner = new Int16Array(w.P).fill(-1), star = []
  lines.forEach((l, i) => {
    for (const part of l[5].split(';')) {
      const [code, list] = part.split(':')
      if (list === '*') { star.push([code, i]); continue }
      for (const town of list.split(',')) {
        const p = w.byName.get(code + ':' + town)
        if (p === undefined) { bad.push(`${l[0]}: no town ${code}:${town}`); continue }
        if (owner[p] >= 0) bad.push(`${code}:${town} is claimed by ${lines[owner[p]][0]} and ${l[0]}`)
        owner[p] = i
      }
    }
  })
  for (const [code, i] of star) {
    let n = 0
    for (let p = 0; p < w.P; p++) if (w.code[p] === code) { n++; if (owner[p] < 0) owner[p] = i }
    if (!n) bad.push(`${lines[i][0]}: no country ${code}`)
  }
  return owner
}

const PALETTE = ['c4574a', '5f8fd0', '6fae5f', 'd9a441', '8f6fb8', '4fae9f', 'cf7f9f', '9f8f4f', '7fb8d8', 'b8734f', '5f7f5f', 'a8b84f', 'c85f8f', '6f6fae', 'd8c07f', '4f8f8f', 'e0906f', '8fa0b0', 'a05f5f', '7fcf9f']
function dealColours(w, owner, list) {
  const next = list.map(() => new Set())
  for (let p = 0; p < w.P; p++) if (owner[p] >= 0) for (const q of w.near[p]) if (owner[q] >= 0 && owner[q] !== owner[p]) next[owner[p]].add(owner[q])
  list.forEach((l, i) => {
    if (l.col) return
    const used = new Set([...next[i]].map(j => list[j].col)), from = hash(l.name) % PALETTE.length
    for (let k = 0; k < PALETTE.length; k++) { const c = PALETTE[(from + k * 7) % PALETTE.length]; if (!used.has(c)) { l.col = c; break } }
    l.col ||= PALETTE[from]
  })
}

// ---------- who holds what ----------
function fromLines(w, s, bad) {
  const lines = s.factions.trim().split('\n').map(l => l.split('|')), owner = landOf(w, lines, bad)
  const list = lines.map(l => ({ name: l[0], sign: l[1] === '-' ? -1 : SIGN_ID[l[1]], col: l[2], gov: l[3], seat: l[4] }))
  return { list, owner }
}
function fromCountries(w, s) {
  const days = Object.fromEntries((s.days.match(/[A-Z]{3} \d{4}/g) || []).map(x => x.split(' ')))
  const join = Object.fromEntries(s.join.split(';').map(x => x.split('>'))), names = Object.fromEntries(s.names.split(';').map(x => [x.slice(0, 3), x.slice(4)]))
  const colours = Object.fromEntries((s.colours.match(/[A-Z]{3} [0-9a-f]{6}/g) || []).map(x => x.split(' ')))
  const owner = new Int16Array(w.P).fill(-1), index = new Map(), list = []
  const kings = new Set(s.monarchies.split(' ')), moved = Object.fromEntries(s.move.split(';').map(x => x.split('>')))
  for (let p = 0; p < w.P; p++) {
    let c = moved[w.code[p] + ':' + w.name[p]] || w.code[p]
    c = join[c] || c
    if (!index.has(c)) {
      index.set(c, list.length)
      const day = days[c], land = w.country.find(x => x.code === c)
      list.push({ code: c, name: names[c] || land?.name || c, sign: day ? signOfDay(+day.slice(0, 2), +day.slice(2)) : -1, col: colours[c], gov: kings.has(c) ? 'M' : 'R', seat: null, day })
    }
    owner[p] = index.get(c)
  }
  return { list, owner }
}
function fromHouses(w, s) {
  const seeds = s.seats.split(';').map(x => { const m = x.match(/^(\w{3}) (.+) ([0-9a-f]{6})$/); return { sign: SIGN_ID[m[1]], seat: m[2], col: m[3] } })
  const NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
  const list = seeds.map(x => ({ name: 'House of ' + NAMES[x.sign], sign: x.sign, col: x.col, gov: 'MERTSC'[x.sign % 6], seat: x.seat }))
  // grow all twelve at once, always feeding the house with the fewest people, so they end up level
  const owner = new Int16Array(w.P).fill(-1), weight = new Float64Array(12), edge = seeds.map(() => new Set()), worth = p => 1 + Math.sqrt(w.people[p] / 400)
  const take = (i, p) => { owner[p] = i; weight[i] += worth(p); for (const e of edge) e.delete(p); for (const q of w.near[p]) if (owner[q] < 0) edge[i].add(q) }
  const start = seeds.map(x => w.byName.get(x.seat))
  start.forEach((p, i) => take(i, p))
  let left = w.P - 12
  while (left) {
    let i = -1
    for (let k = 0; k < 12; k++) if (edge[k].size && (i < 0 || weight[k] < weight[i])) i = k
    let best = -1, cost = Infinity
    if (i >= 0) { for (const p of edge[i]) { const d = km(w.lon[p], w.lat[p], w.lon[start[i]], w.lat[start[i]]); if (d < cost) { cost = d; best = p } } } else {
      for (let p = 0; p < w.P; p++) if (owner[p] < 0) for (let k = 0; k < 12; k++) { const d = km(w.lon[p], w.lat[p], w.lon[start[k]], w.lat[start[k]]) * (1 + weight[k] / 400); if (d < cost) { cost = d; best = p; i = k } }
    }
    take(i, best); left--
  }
  return { list, owner }
}
function fromPieces(w, s, dice) {
  const owner = new Int16Array(w.P).fill(-1), order = [...w.name.keys()].sort((a, b) => w.people[b] * (.4 + dice.next()) - w.people[a] * (.4 + dice.next())), list = []
  // the best towns first, but never two next door while there is room elsewhere
  for (const pass of [0, 1]) for (const p of order) {
    if (list.length >= s.count) break
    if (owner[p] >= 0 || !pass && w.near[p].some(q => owner[q] >= 0)) continue
    owner[p] = list.length
    list.push({ name: w.name[p], sign: -1, gov: 'MRCTS'[dice.int(0, 4)], seat: p })
  }
  for (let turn = 0, more = true; more && turn < 40; turn++) {
    more = false
    for (const p of order) if (owner[p] < 0) { const q = w.near[p].find(x => owner[x] >= 0 && w.code[x] === w.code[p]) ?? w.near[p].find(x => owner[x] >= 0); if (q !== undefined) { owner[p] = owner[q]; more = true } }
  }
  return { list, owner }
}

// ---------- the new game ----------
export function newGame(w, s, { seed = 1, player = null, level = 1 } = {}) {
  const dice = new Dice(hash(s.id) ^ seed * 2654435761), bad = []
  const { list, owner } = s.id === 'today' ? fromCountries(w, s) : s.id === 'houses' ? fromHouses(w, s) : s.id === 'shattered' ? fromPieces(w, s, dice) : fromLines(w, s, bad)
  dealColours(w, owner, list)
  const lot = lots(list.filter(l => l.sign < 0).map(l => l.name))
  const g = blank(w, list.length + (s.nations ? 200 : 0))
  Object.assign(g, { scen: s.id, seed, dice, level, date: { y: s.year, m: s.month || 1, d: s.day || 1 }, end: s.end, wide: s.wide || 1, notes: bad })

  // people, wealth and land quality
  const table = s.people || {}, year = s.year, wealth = s.wealth
  for (let p = 0; p < w.P; p++) {
    const c = w.country[w.land[p]], region = c.region
    const europe = /Europe/.test(region)
    const k = table[c.code] ?? table[region] ?? (europe ? table.Europe : undefined) ?? table.world ?? (s.id === 'today' ? 1 : .06)
    g.pop[p] = Math.max(1.2, w.people[p] * (s.id === 'today' ? 1 : k))
    const rich = wealth ? wealth[c.code] ?? wealth[region] ?? wealth.world : s.id === 'today' ? clamp(.45 + Math.sqrt(headOf(w, c)) / 5, .5, 2.6) : 1
    g.eco[p] = (4 + 3.2 * Math.sqrt(g.pop[p] / 100)) * rich
    g.taxe[p] = clamp((.42 + dice.next() * .16 + (year - 1450) / 2400 + Math.min(.12, g.pop[p] / 9000)) * Math.pow(rich, .8), .2, .95)
    g.owner[p] = -1; g.ctrl[p] = -1
  }

  // factions
  const back = new Int16Array(list.length)
  list.forEach((l, i) => {
    let cap = typeof l.seat === 'number' ? l.seat : l.seat ? [...w.name.keys()].find(p => owner[p] === i && w.name[p] === l.seat) : undefined
    if (cap === undefined) {
      let best = -1
      for (let p = 0; p < w.P; p++) if (owner[p] === i && (cap === undefined || w.people[p] * (isCapital(w, p) ? 50 : 1) > best)) { best = w.people[p] * (isCapital(w, p) ? 50 : 1); cap = p }
      if (l.seat) bad.push(`${l.name}: its seat ${l.seat} is not on its land`)
    }
    if (cap === undefined) { bad.push(`${l.name} has no land`); return }
    const id = back[i] = g.civs.length, c = makeCiv(id, l.name, l.sign < 0 ? lot.get(l.name) : l.sign, l.col, l.gov, cap)
    c.byLot = l.sign < 0; c.day = l.day; c.code = w.code[cap]
    g.civs.push(c)
  })
  const id = new Map(g.civs.slice(1).map(c => [c.name, c.id]))
  for (let p = 0; p < w.P; p++) if (owner[p] >= 0) { setOwner(g, p, back[owner[p]]); g.cores[p] = [back[owner[p]]] }

  if (s.nations) sleepers(g, s)

  // towns had other names once
  for (const part of (s.rename || '').split(';')) {
    const m = part.match(/^(.+?)>(.+?)(?:@(-?[\d.]+),(-?[\d.]+))?$/)
    if (!m) continue
    const p = w.name.indexOf(m[1])
    if (p < 0) { if (m[1] !== m[2]) bad.push('rename: no town ' + m[1]); continue }
    g.pname[p] = m[2]
    if (m[3]) { g.plat[p] = +m[3]; g.plon[p] = +m[4] }
  }

  // knowledge: on time for the year, or a few decades behind it
  const late = new Map((s.late || '').split(';').map(x => x.match(/^(.+) (\d+)$/)).filter(Boolean).map(m => [m[1], +m[2]]))
  const quiet = new Set((s.quiet || '').split(';'))
  for (const n of late.keys()) if (!id.has(n)) bad.push('late: no faction called ' + n)
  for (const c of g.civs.slice(1)) {
    if (c.asleep) continue
    const lag = late.get(c.name) ?? (s.id === 'today' ? clamp(26 - headOf(w, w.country[w.land[c.cap]]) * .9, 0, 24) : year < 1700 ? (c.gov === 'C' ? 45 : c.gov === 'H' ? 20 : 0) : 0)
    BRANCHES.forEach((b, k) => { let l = 0; while (l < MAXTECH && b.steps[l + 1] && b.steps[l + 1][0] <= year - lag + 2) l++; c.tech[k] = l })
    const big = c.land.length
    c.apart = !!s.apart && /America|Caribbean|Australia|nesia/.test(w.country[w.land[c.cap]].region) && w.country[w.land[c.cap]].region !== 'South-Eastern Asia' && w.country[w.land[c.cap]].code !== 'GRL'
    c.bold = clamp(.25 + dice.next() * .6 + ([0, 7].includes(c.sign) ? .2 : [1, 6, 11].includes(c.sign) ? -.12 : 0) + (c.gov === 'H' ? .15 : c.gov === 'C' ? -.15 : 0), .1, 1.1) * (quiet.has(c.name) ? .3 : 1)
    c.rest = dice.int(6, s.year < 1800 ? 130 : 60)                // months before its first plan, so that not everyone marches in the first spring
    c.ships = c.land.some(p => w.shore[p].length) ? Math.round(2 + c.land.filter(p => w.shore[p].length).length * (c.gov === 'C' ? .5 : 1.4)) : 0
    // the older the year, the fewer the buildings
    const n = Math.max(0, (year - 1350) / 100)
    for (const p of c.land) {
      const rank = g.pop[p] * (p === c.cap ? 3 : 1)
      const fits = BUILDINGS.map((b, k) => k).filter(k => (BUILDINGS[k].at <= c.tech[BUILDINGS[k].branch === 3 ? 3 : 1] - 1) && !(BUILDINGS[k].coast && !w.shore[p].length) && !BUILDINGS[k].one)
      let want = Math.min(fits.length, Math.floor(n * .55 + (p === c.cap ? 2 : 0) + Math.min(2, rank / 2500) + dice.next() * .9))
      if (c.gov === 'C') want = Math.min(want, p === c.cap ? 1 : 0)
      while (want-- > 0) { const k = fits.splice(dice.int(0, fits.length - 1), 1)[0]; g.has[p * BUILDINGS.length + k] = 1 }
      g.fort[p] = p === c.cap ? (c.gov === 'C' || big < 2 && g.pop[p] < 900 ? 1 : Math.min(4, 1 + Math.floor(c.tech[2] / 4) + (big > 6 ? 1 : 0))) : dice.chance(big > 2 && c.gov !== 'C' ? .2 : .06) ? 1 + Math.floor(c.tech[2] / 5) : 0
      g.mpl[p] = 1
    }
  }

  // ties
  const who = n => { const k = id.get(n.trim()); if (!k && n.trim()) bad.push('no faction called ' + n); return k }
  const pairs = (text, sep, f) => { for (const x of (text || '').split(';')) { const [a, b] = x.split(sep); if (a && b) { const i = who(a), j = who(b); if (i && j) f(g.civs[i], g.civs[j]) } } }
  pairs(s.vassals, '>', (a, b) => { b.lord = a.id; a.vassals.push(b.id); g.rel[b.id * g.N + a.id] += 20 })
  pairs(s.allies, '+', (a, b) => { tie(g, a.id, b.id, TIE.ally, true); g.rel[a.id * g.N + b.id] += 45; g.rel[b.id * g.N + a.id] += 45 })
  pairs(s.rivals, '/', (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (x.rivals.length < 3) x.rivals.push(y.id); g.rel[x.id * g.N + y.id] -= 45 } })
  // everyone else starts with small likes and dislikes of their neighbours
  for (const c of g.civs.slice(1)) if (c.alive) for (const o of neighboursOf(g, c)) g.rel[c.id * g.N + o] += dice.next() * 24 - 14

  if (player != null) g.player = typeof player === 'number' ? player : id.get(player) || 0
  refreshAll(g)
  // standing armies and fleets
  for (const c of g.civs.slice(1)) {
    if (!c.alive) continue
    c.ships = Math.round(Math.min(c.ships, c.shipMax * .7)); c.gold = 40 + c.inc.in * (4 + dice.next() * 3)
    c.men = c.menMax * (.45 + dice.next() * .3)
    const regs = Math.max(1, Math.round(c.room * (.42 + dice.next() * .22)))
    const spots = [c.cap, ...c.land.filter(p => p !== c.cap && w.near[p].some(q => g.owner[q] !== c.id)).sort((a, b) => g.pop[b] - g.pop[a])]
    const stacks = clamp(Math.round(regs / Math.min(24, 8 + c.tech[2] * 2)), 1, Math.min(spots.length, 14))
    for (let k = 0; k < stacks; k++) {
      const n = Math.max(1, Math.round(regs / stacks)), cav = Math.round(n * (c.gov === 'H' ? .5 : .18)), art = c.gov === 'C' || c.tech[2] < 1 ? 0 : Math.round(n * Math.min(.3, .06 + c.tech[2] * .02))
      g.army(c.id, spots[k], [Math.max(1, n - cav - art), cav, art])
    }
  }
  for (const line of (s.wars || '').split(';')) {
    const m = line.match(/^(.+?)>(.+?)(?::(.+))?$/)
    if (!m) continue
    const a = m[1].split(',').map(who).filter(Boolean), b = m[2].split(',').map(who).filter(Boolean)
    if (a.length && b.length) declareRaw(g, a, b, m[3] ? g.pname.indexOf(m[3]) >= 0 ? g.pname.indexOf(m[3]) : w.name.indexOf(m[3]) : -1)
  }
  refreshAll(g)
  g.log.length = 0
  return g
}
/** Nations of a later time sleep in the provinces where their people live. A revolt or a treaty can wake them up. */
function sleepers(g, s) {
  const { w } = g, { list, owner } = fromCountries(w, s.nations), taken = new Set(g.civs.map(c => c.name)), home = new Set(g.civs.map(c => c.code))
  list.forEach((l, i) => {
    const land = []
    for (let p = 0; p < w.P; p++) if (owner[p] === i) land.push(p)
    if (taken.has(l.name) || s.oneEach && home.has(l.code) || s.newborn && !s.newborn.test(w.country[w.land[land[0]]].region)) return
    const id = g.civs.length, cap = land.find(p => isCapital(w, p)) ?? land.reduce((a, b) => w.people[b] > w.people[a] ? b : a), sign = l.sign < 0 ? hash(l.name) % 12 : l.sign
    g.civs.push({ ...makeCiv(id, l.name, sign, l.col || PALETTE[hash(l.name) % PALETTE.length], l.gov, cap), alive: false, asleep: true, from: s.wake || 0, day: l.day, code: l.code })
    for (const p of land) if (!g.cores[p].includes(id)) g.cores[p].push(id)
  })
}
/** Output per person today, in thousands of dollars, straight from the map's own figures. */
function headOf(w, land) {
  w.head ||= {}
  if (w.head[land.code] === undefined) { let t = 0; for (let p = 0; p < w.P; p++) if (w.code[p] === land.code) t += w.people[p]; w.head[land.code] = Math.max(0, land.gdp / Math.max(1, t)) }
  return w.head[land.code]
}
const isCapital = (w, p) => !!w.cap?.[p]
export function neighboursOf(g, c) {
  const out = new Set()
  for (const p of c.land) for (const q of g.w.near[p]) { const o = g.owner[q]; if (o > 0 && o !== c.id) out.add(o) }
  return out
}
