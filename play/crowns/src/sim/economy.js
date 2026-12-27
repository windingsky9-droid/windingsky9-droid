// Money, people, knowledge and unrest: everything that happens once a month.
import { clamp, km } from '../core/util.js'
import { ARMS, ASPECTS, B, BRANCHES, BUILDINGS, ELEMENTS, GOODS, GOVS, LAWS, LEGACIES, MAXTECH, MODES, R, SEATS, SIGNS, TAX, TERRAIN, TRANSITS, UPKEEP, price } from './rules.js'
import { atWar, bornCiv, endCiv, lost, menOf, news, regsOf, setOwner, wake } from './state.js'
import { skyAt } from './sky.js'

const NB = BUILDINGS.length
export const built = (g, p, id) => g.has[p * NB + B[id]] === 1

// ---------- modifiers: every bonus a faction has, with where it comes from ----------
const LEVELS = { 0: .3, 1: 0, 2: -.15 }                          // easy, fair, hard: only for the player's money and manpower
export function modsOf(g, c) {
  const why = [], add = (src, mods, k = 1) => { if (mods) for (const key in mods) if (mods[key]) why.push([key, mods[key] * k, src]) }
  const s = SIGNS[c.sign]
  add(GOVS[c.gov].name, GOVS[c.gov].mods)
  add(`${s.name}: ${ELEMENTS[s.el].name}`, ELEMENTS[s.el].mods); add(`${s.name}: ${MODES[s.mode].name}`, MODES[s.mode].mods)
  LAWS.forEach((l, i) => add(l.name, l.opts[c.laws[i]].mods))
  BRANCHES.forEach((b, i) => add(b.name, b.mods, c.tech[i]))
  c.seats.forEach((x, i) => { if (x) add(SEATS[i].name, SEATS[i].mods(x.skill)) })
  LEGACIES.forEach((l, i) => { for (let k = 0; k < c.legacies[i]; k++) add(l.steps[k][0], l.steps[k][1]) })
  if (c.ruler) add('Ruler', { stab: (c.ruler.rule - 3) * .06, dip: (c.ruler.word - 3) * .04, attack: (c.ruler.war - 3) * .015 })
  if (g.sky) {
    let boost = 1
    for (const [key, v] of why) if (key === 'transit') boost += v
    if (c.land.some(p => g.has[p * NB + B.observatory])) boost += .5
    for (const b of g.sky) {
      const t = TRANSITS[b.name]
      if (t && b.sign === c.sign) { const m = b.back && t.back ? t.back : t.mods, good = !(b.back && t.back) && b.name !== 'Saturn'; add(`${b.name} in ${s.name}${b.back ? ' (backwards)' : ''}`, m, good ? boost : 1) }
    }
  }
  for (const good in g.leaders) if (g.leaders[good] === c.id) add(`Largest producer of ${good}`, GOODS[good][1])
  add('Stability', { tax: (c.stab - 55) / 260, morale: (c.stab - 55) / 700 })
  if (c.tired > 2) add('War weariness', { unrest: c.tired / 14, morale: -c.tired / 900 })
  if (c.loans > 0) add('Debt', { stab: -Math.min(.3, c.loans / 60) })
  if (c.over > 1) add('Too much land', { unrest: (c.over - 1) * 8, tax: -Math.min(.45, (c.over - 1) * .8), research: -Math.min(.3, (c.over - 1) * .4), ae: .1 })
  if (c.apart) add('Cut off by the oceans', { research: -.5 })
  if (c.id === g.player && LEVELS[g.level]) add('Difficulty', { tax: LEVELS[g.level], manpower: LEVELS[g.level] })
  if (c.flags.golden > g.month) add('Good years', { prod: .08, growth: .1 })
  const m = { tax: 0, prod: 0, growth: 0, manpower: 0, research: 0, dip: 0, attack: 0, defence: 0, morale: 0, speed: 0, upkeep: 0, build: 0, core: 0, unrest: 0, ae: 0, fort: 0, claim: 0, stab: 0, vassal: 0, legacy: 0, over: 0, cav: 0, cavCost: 0, ships: 0, general: 0, liberty: 0, transit: 0 }
  for (const [key, v] of why) m[key] = (m[key] || 0) + v
  c.why = why; c.m = m
  return m
}

// ---------- what one province gives in a month ----------
/** How far a province is from the capital, in thousands of kilometres, shortened by better administration. */
export const reachOf = (g, p, c) => { const d = km(g.w.lon[p], g.w.lat[p], g.w.lon[c.cap], g.w.lat[c.cap]) / 1000; return d / (1 + c.tech[0] * .16) }
export const farLoss = (g, p, c) => { const d = reachOf(g, p, c); return d < .5 ? 0 : 1 - 1 / (1 + (d - .5) * .16) }
export function yieldOf(g, p, c = g.civs[g.owner[p]]) {
  const m = c.m, has = id => g.has[p * NB + B[id]], free = (1 - g.auto[p] * .7) * (1 - farLoss(g, p, c)), whole = 1 - g.scar[p] * .75, held = g.ctrl[p] === g.owner[p] ? 1 : 0
  const tax = .55 * Math.pow(g.pop[p] / 100, .72) * g.taxe[p] * TAX[c.tax].tax * (1 + m.tax + has('market') * .15) * free * whole * held
  const good = g.w.goods[g.w.good[p]]
  const prod = .042 * g.eco[p] * price(good, g.date.y) * (1 + m.prod + has('workshop') * .2 + has('road') * .08 + has('port') * .15 + has('factory') * .4 + has('railway') * .15 + has('power') * .3) * (1 - g.auto[p] * .4) * whole * held
  return { tax: Math.max(0, tax), prod: Math.max(0, prod) }
}
export const menFrom = (g, p) => 1150 * Math.pow(g.pop[p] / 100, .8) * g.mpl[p] * (1 + g.has[p * NB + B.barracks] * .3) * (1 - g.auto[p] * .8)
export const valueOf = (g, p) => 1 + g.eco[p] * .12 + Math.pow(g.pop[p] / 100, .6) * .6 + g.fort[p] * .5

export const eraCost = c => 1 + c.tech[2] * .11
export function payOf(g, a) {                                    // monthly pay of one army
  const c = g.civs[a.civ], k = eraCost(c) * UPKEEP[c.pay].pay * Math.max(.3, 1 + (c.m.upkeep || 0))
  return (a.regs[0] * ARMS.inf.pay + a.regs[1] * ARMS.cav.pay + a.regs[2] * ARMS.art.pay) * k
}

/** The month's accounts for a faction, before anything is paid. */
export function budget(g, c) {
  const inc = { crown: R.crownIncome * eraCost(c), tax: 0, prod: 0, vassals: 0, armies: 0, ships: 0, forts: 0, seats: 0, office: 0, school: 0, interest: 0 }
  for (const p of c.land) { const y = yieldOf(g, p, c); inc.tax += y.tax; inc.prod += y.prod; inc.forts += g.ctrl[p] === c.id ? g.fort[p] * R.fortPay : 0 }
  for (const v of c.vassals) { const o = g.civs[v].inc; if (o) inc.vassals += (o.tax + o.prod) * .14 * (1 + c.m.vassal) }
  let regs = 0
  for (const a of g.byCiv?.get(c.id) || []) { inc.armies += payOf(g, a); regs += regsOf(a) }
  c.regs = regs
  if (regs > c.room) inc.armies *= 1 + (regs / c.room - 1) * 1.2
  inc.ships = c.ships * R.shipPay * eraCost(c)
  c.seats.forEach(x => { if (x) inc.seats += x.pay * (inc.tax + inc.prod) })
  inc.office = .035 * Math.pow(c.land.length, 1.18) * (1 + c.tech[0] * .05)
  inc.school = (inc.tax + inc.prod) * (LAWS[3].opts[c.laws[3]].cost || 0)
  inc.interest = c.loans * loanSize(c) * R.loanRate
  if (c.lord) { const o = g.civs[c.lord]; inc.tribute = (inc.tax + inc.prod) * .14 * (1 + (o.m?.vassal || 0)) }
  inc.in = inc.crown + inc.tax + inc.prod + inc.vassals
  inc.out = inc.armies + inc.ships + inc.forts + inc.seats + inc.office + inc.school + inc.interest + (inc.tribute || 0)
  inc.net = inc.in - inc.out
  c.inc = inc
  return inc
}
export const loanSize = c => Math.max(15, Math.round((c.inc ? c.inc.in : 5) * 5 / 5) * 5)

export function limits(g, c) {
  let men = 0, room = 4, ports = 0
  for (const p of c.land) {
    if (g.ctrl[p] !== c.id) continue
    men += menFrom(g, p); room += .9 * Math.pow(g.pop[p] / 100, .6) * (1 - g.auto[p] * .6) + g.has[p * NB + B.barracks]
    if (g.w.shore[p].length) ports += 1.2 + g.has[p * NB + B.port] * 3
  }
  c.menMax = men * (1 + c.m.manpower); c.room = Math.round(room); c.shipMax = Math.round(ports * (1 + c.tech[1] * .12) + c.m.ships)
  c.landRoom = 14 * (g.wide || 1) * (1 + c.m.over) * (c.gov === 'E' ? 1.15 : 1); c.over = Math.max(1, .35 + weightOf(g, c) / c.landRoom * .65)
}
const weightOf = (g, c) => { let t = 0; for (const p of c.land) t += g.cores[p].includes(c.id) ? .35 : 1.4; return t }

export function indexCivs(g) {
  const m = new Map()
  for (const a of g.armies.values()) { const l = m.get(a.civ); if (l) l.push(a); else m.set(a.civ, [a]) }
  g.byCiv = m
}
export function refresh(g, c) { modsOf(g, c); limits(g, c); budget(g, c) }
export function refreshAll(g) {
  g.sky = skyAt(g.date); indexCivs(g); leaders(g)
  for (const c of g.civs) if (c && c.id && c.alive) { modsOf(g, c); limits(g, c) }
  for (const c of g.civs) if (c && c.id && c.alive) budget(g, c)
  for (const c of g.civs) if (c && c.id && c.alive && c.vassals.length) budget(g, c)
  scores(g)
}

function leaders(g) {                                             // the largest producer of each good
  const sums = {}
  for (let p = 0; p < g.w.P; p++) {
    const o = g.owner[p]
    if (o <= 0) continue
    const good = g.w.goods[g.w.good[p]], m = sums[good] ||= new Map()
    m.set(o, (m.get(o) || 0) + g.eco[p])
  }
  g.leaders = {}
  for (const good in sums) { let best = 0; for (const [o, v] of sums[good]) if (v > best) { best = v; g.leaders[good] = o } }
}

export function scores(g) {
  const list = []
  let all = 0, n = 0
  for (let p = 0; p < g.w.P; p++) if (g.owner[p] > 0) { all += valueOf(g, p); n++ }
  g.usual = Math.max(1, all / Math.max(1, n))                       // the value of an ordinary province this year
  for (const c of g.civs) if (c?.id && c.alive) {
    let land = 0
    for (const p of c.land) land += valueOf(g, p)
    c.weight = land
    c.power = (c.regs + Math.min(c.room, c.men / 1500)) * (1 + c.tech[2] * .12) * (1 + (c.m.attack || 0) * .5)
    c.score = land + c.power * .5 + (c.inc?.in || 0) * .6 + c.vassals.length * 5 + c.prestige * .4 + c.tech.reduce((a, b) => a + b, 0) * .6
    list.push(c)
  }
  list.sort((a, b) => b.score - a.score).forEach((c, i) => { c.rank = i + 1; c.best = c.best ? Math.min(c.best, c.rank) : c.rank })
  g.ranking = list
}

// ---------- research ----------
export function researchOf(g, c) {
  let eco = 0, schools = 0
  for (const p of c.land) if (g.ctrl[p] === c.id) { eco += g.eco[p]; schools += g.has[p * NB + B.school] + g.has[p * NB + B.power] * .5 }
  return (1 + .17 * Math.sqrt(eco) + 1.5 * Math.sqrt(schools)) * Math.max(.3, 1 + c.m.research)
}
export function techCost(g, c, b) {
  const l = c.tech[b] + 1
  if (l > MAXTECH) return Infinity
  const year = BRANCHES[b].steps[l][0], now = g.date.y + g.date.m / 12
  const early = year > now ? 1 + Math.pow((year - now) / 12, 1.6) : Math.max(.35, 1 - Math.max(0, now - year - 25) / 130)
  return Math.round(58 * Math.pow(1.155, l) * early)
}
export function pickTech(c, g) {                                  // cheapest first, with a taste for what is needed
  let best = 0, low = Infinity
  for (let b = 0; b < 4; b++) { const k = techCost(g, c, b) * (b === 2 ? .85 : b === 1 ? .92 : 1); if (k < low) { low = k; best = b } }
  return best
}

// ---------- growth ----------
/** How many people a province can feed: a small part of today's number in 1450, half as much again as today at the end of the tree. */
export const roomFor = (g, p, c) => Math.max(3, g.w.people[p] * .1 * Math.pow(15, c.tech[3] / MAXTECH) * (1 + g.has[p * NB + B.farm] * .15))
/** The economy a province drifts towards by itself; money can push it past that. */
export const ecoFor = (g, p, c) => (4 + 3.2 * Math.sqrt(g.pop[p] / 100)) * (1 + c.tech[1] * .07)
/** What one round of investment adds: less and less above the natural level. */
export const ecoGain = (g, p, c) => (.9 + g.pop[p] / 3000 + g.w.km2[p] / 400000) * clamp(2 - g.eco[p] / ecoFor(g, p, c), .08, 1)

// ---------- the month itself ----------
export function monthly(g) {
  g.month++
  g.sky = skyAt(g.date)
  indexCivs(g); leaders(g)
  const { w, dice } = g
  for (let p = 0; p < w.P; p++) {
    const o = g.owner[p]
    if (g.scar[p] > 0) g.scar[p] = Math.max(0, g.scar[p] - .02)
    if (o <= 0) { g.pop[p] *= 1.0001; continue }
    const c = g.civs[o], t = TERRAIN[w.terrain[p]], m = c.m, held = g.ctrl[p] !== o
    const grow = t.grow * (1 + (m.growth || 0) + TAX[c.tax].growth + g.has[p * NB + B.farm] * .25) * (held ? -.5 : 1) - g.scar[p] * 1.5
    // people multiply until the land is full, and better farming makes more room; trade follows the people
    const full = g.pop[p] / roomFor(g, p, c)
    g.pop[p] = Math.max(1, g.pop[p] * (1 + (full < 1 ? Math.max(-1, grow) * .00031 * (1 - full) * (2.3 - 1.3 * full) : (1 - full) * .0004)))
    const aim = ecoFor(g, p, c)
    if (g.eco[p] < aim && !held) g.eco[p] += (aim - g.eco[p]) * .0011 * (1 + (g.has[p * NB + B.road] + g.has[p * NB + B.market]) * .15)
    if (g.auto[p] > 0) g.auto[p] = Math.max(g.cores[p].includes(o) ? 0 : .35, g.auto[p] - (g.has[p * NB + B.court] ? .012 : .008))
    unrest(g, p, c, held)
  }
  for (const c of g.civs) if (c && c.id && c.alive) {
    if (!c.land.length) { endCiv(g, c.id); continue }
    if (c.apart && g.next && [...g.next[c.id], ...g.over[c.id]].some(k => g.civs[k].alive && !g.civs[k].apart)) { c.apart = false; if (c.id === g.player) news(g, 'people', 'Ships from another continent have arrived. Your scholars have a lot of questions.', { p: c.cap, who: [c.id] }) }
    modsOf(g, c); limits(g, c)
    const inc = budget(g, c)
    c.gold += inc.net
    if (c.gold < 0) borrow(g, c)
    const war = g.wars.some(x => x.att.includes(c.id) || x.def.includes(c.id))
    c.men = clamp(c.men + c.menMax / 66, 0, c.menMax)
    c.dip = Math.min(100, c.dip + 1.6 * (1 + c.m.dip) + (c.ruler ? c.ruler.word * .1 : 0))
    c.leg += (.55 + Math.min(.6, c.prestige / 160)) * (1 + c.m.legacy)
    c.stab = clamp(c.stab + (55 - c.stab) * .02 + .12 + c.m.stab * .5 - c.tired * .012 - (c.over - 1) * 1.5, 0, 100)
    c.tired = clamp(c.tired + (war ? .5 : -.75), 0, 100)
    c.ae = Math.max(0, c.ae - .28)
    c.prestige *= .996
    if (c.ships > c.shipMax) c.ships = Math.max(c.shipMax, c.ships - 1)
    study(g, c)
    vassal(g, c)
    cores(g, c)
    if (!c.ruler || g.date.y - c.ruler.since > c.ruler.years) crown(g, c)
  }
  rebels(g)
  if (g.month % 3 === 0) scores(g)
}

function unrest(g, p, c, held) {
  const m = c.m, core = g.cores[p].includes(c.id)
  let want = 1 + TAX[c.tax].unrest + (m.unrest || 0) + (core ? 0 : 5) + Math.min(2.5, reachOf(g, p, c) * .45) + g.scar[p] * 4 + (50 - c.stab) / 12 - g.has[p * NB + B.court] * 1.5 + (p === c.cap ? -2 : 0)
  if (g.cores[p].some(x => x !== c.id && g.civs[x]?.alive)) want += 1
  for (const a of g.at?.get(p) || []) if (a.civ === c.id) want -= Math.min(4, regsOf(a) * .3)
  g.unrest[p] = clamp(g.unrest[p] + (want - g.unrest[p]) * .14, 0, 20)
  if (held || g.unrest[p] < 7) return
  if (g.dice.chance((g.unrest[p] - 6.5) * .006) && !(g.at?.get(p) || []).some(a => a.civ === 0)) rise(g, p)
}
function rise(g, p) {
  const c = g.civs[g.owner[p]], n = Math.max(2, Math.round(2 + Math.pow(g.pop[p] / 100, .6) * .7 + g.dice.next() * 2))
  const a = g.army(0, p, [n, 0, 0])
  a.men[0] = n * 800; a.mor = .85
  g.unrest[p] = Math.max(2, g.unrest[p] - 6)
  news(g, 'war', `Revolt in ${g.pname[p]}: ${(menOf(a) / 1000).toFixed(1)}k rebels against ${c.name}.`, { p, who: [c.id] })
}
function rebels(g) {                                              // a town that rebels hold for a year goes its own way
  for (let p = 0; p < g.w.P; p++) {
    if (g.owner[p] <= 0 || g.ctrl[p] !== 0) { if (g.held[p] && g.ctrl[p] === g.owner[p]) g.held[p] = 0; continue }
    if (++g.held[p] < 12) continue
    const from = g.owner[p], c = g.civs[from], old = lost(g, p)[0] || g.cores[p].find(x => x !== from && g.civs[x].alive)
    const near = [p, ...g.w.near[p].filter(q => g.owner[q] === from && g.ctrl[q] === 0)]
    let to = old
    if (!to) { to = bornCiv(g, `Free ${g.pname[p]}`, p, PALE[g.dice.int(0, PALE.length - 1)], from); if (!to) continue }
    const n = g.civs[to]
    if (!n.alive) { wake(g, to, from); n.cap = near[0] }
    for (const q of near) { if (q === c.cap && c.land.length > 1) c.cap = c.land.filter(x => !near.includes(x)).sort((a, b) => g.pop[b] - g.pop[a])[0] ?? c.cap; setOwner(g, q, to); g.auto[q] = .1; g.unrest[q] = 1; if (!g.cores[q].includes(to)) g.cores[q].push(to) }
    for (const a of [...g.armies.values()]) if (a.civ === 0 && near.includes(a.at)) { a.civ = to; a.no = n.armyNo = (n.armyNo || 0) + 1 }
    modsOf(g, n); limits(g, n); budget(g, n)
    news(g, 'people', `${n.name} breaks away from ${c.name}.`, { p, who: [from, to], weight: 2 })
    if (!c.land.length) endCiv(g, from)
  }
}
const PALE = ['c9a27f', '9fb7c9', 'a9c98f', 'c99fb7', 'b7b78f', '8fc0b0', 'd0b0a0', 'a0a0c8']

function borrow(g, c) {
  const size = loanSize(c)
  let n = 0
  while (c.gold < 0 && n < 4) { c.gold += size; c.loans++; n++ }
  if (c.id === g.player) news(g, 'money', `The treasury ran dry. You took ${n === 1 ? 'a loan' : n + ' loans'} of ${size} gold.`, { who: [c.id] })
  if (c.loans > 14) {                                              // bankrupt: debts gone, and so is everyone's trust
    c.loans = 0; c.gold = 20; c.stab = Math.max(0, c.stab - 35); c.prestige -= 20
    for (const a of g.byCiv.get(c.id) || []) { a.mor *= .5; a.men = a.men.map(x => x * .7) }
    news(g, 'money', `${c.name} is bankrupt.`, { p: c.cap, who: [c.id], weight: 1 })
  }
}
function study(g, c) {
  c.resIn = researchOf(g, c)
  c.res += c.resIn
  if (c.branch < 0) c.branch = pickTech(c, g)
  const cost = techCost(g, c, c.branch)
  if (c.res < cost) return
  c.res -= cost
  const b = BRANCHES[c.branch], l = ++c.tech[c.branch]
  if (c.id === g.player) news(g, 'tech', `New knowledge: ${b.steps[l][1]}.`, { who: [c.id] })
  c.branch = c.id === g.player && !c.flags.autoTech ? (c.tech[c.branch] < MAXTECH ? c.branch : -1) : -1
  if (c.branch < 0) c.branch = pickTech(c, g)
}
function vassal(g, c) {
  if (!c.lord) { c.liberty = 20; return }
  const l = g.civs[c.lord], strong = c.power / Math.max(1, l.power)
  const want = 18 + strong * 55 + (l.m.liberty || 0) - Math.max(0, g.rel[c.id * g.N + l.id]) * .25 + l.tired * .2 + (l.vassals.length > 4 ? (l.vassals.length - 4) * 3 : 0)
  c.liberty = clamp(c.liberty + (want - c.liberty) * .06, 0, 100)
  if (c.liberty > 80 && c.id !== g.player && g.dice.chance(.02) && !atWar(g, c.id, l.id)) {
    l.vassals = l.vassals.filter(x => x !== c.id); c.lord = 0
    g.rel[c.id * g.N + l.id] -= 40
    news(g, 'peace', `${c.name} no longer answers to ${l.name}.`, { p: c.cap, who: [c.id, l.id], weight: 1 })
  }
}
function cores(g, c) {                                            // integration, one province after another
  for (const j of [...g.jobs]) if (j.kind === 'core' && j.civ === c.id) {
    if (g.owner[j.p] !== c.id) { g.jobs.splice(g.jobs.indexOf(j), 1); continue }
    j.left -= g.has[j.p * NB + B.court] ? 1.2 : 1
    if (j.left > 0) continue
    g.jobs.splice(g.jobs.indexOf(j), 1)
    if (!g.cores[j.p].includes(c.id)) g.cores[j.p].push(c.id)
    if (c.id === g.player) news(g, 'build', `${g.pname[j.p]} is now a full part of ${c.name}.`, { p: j.p, who: [c.id] })
  }
}
export const coreCost = (g, c, p) => Math.round((R.coreGold + valueOf(g, p) * 4.2) * Math.max(.3, 1 + c.m.core))

const TITLES = { M: 'King or Queen', E: 'Emperor', R: 'Council', T: 'High priest', S: 'Sultan', H: 'Khan', C: 'Elders' }
function crown(g, c) {                                            // rulers have three skills from 1 to 5 and no names: they are nobody in particular
  const first = !c.ruler
  c.ruler = { rule: g.dice.int(1, 5), word: g.dice.int(1, 5), war: g.dice.int(1, 5), since: g.date.y - (first ? g.dice.int(0, 15) : 0), years: c.gov === 'R' ? g.dice.int(8, 14) : g.dice.int(12, 38), title: TITLES[c.gov] }
  if (first) return
  c.stab = Math.max(0, c.stab - (c.gov === 'R' ? 2 : 6))
  if (c.id === g.player) news(g, 'event', `A new ruler: rule ${c.ruler.rule}, word ${c.ruler.word}, war ${c.ruler.war}.`, { p: c.cap, who: [c.id] })
}
export { ASPECTS }
