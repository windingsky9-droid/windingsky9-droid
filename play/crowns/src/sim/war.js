// Armies on the move, battles, sieges, and the wars around them.
import { clamp, km } from '../core/util.js'
import { ARMS, B, BUILDINGS, R, TERRAIN, UPKEEP } from './rules.js'
import { REBELS, TIE, armiesAt, armyName, atWar, bornCiv, endCiv, foeAdd, friends, has, indexArmies, isAtWar, menOf, news, regsOf, say, setOwner, setTruce, tie, truceLeft, wake } from './state.js'
import { SLOW, nodeName, route } from './world.js'
import { eraCost, valueOf } from './economy.js'

const NB = BUILDINGS.length

// ---------- where an army may go ----------
export function mayEnter(g, civ, node) {
  if (node >= g.w.P) return !g.w.deep[node - g.w.P] || g.civs[civ].tech[1] >= 2 || civ === REBELS
  const o = g.owner[node], k = g.ctrl[node]
  if (o <= 0 || o === civ || k === civ || civ === REBELS) return true
  return friends(g, civ, o) || atWar(g, civ, o) || atWar(g, civ, k) && k !== REBELS || has(g, o, civ, TIE.access) || has(g, civ, o, TIE.ally)
}
export function speedOf(g, a) {                                  // kilometres a day on open ground
  const c = g.civs[a.civ]
  return 19 * (1 + (c.tech?.[2] || 0) * .11) * (1 + (c.m.speed || 0)) * (a.regs[1] > a.regs[0] + a.regs[2] ? 1.2 : 1)
}
export function legCost(g, a, from, to) {
  const e = g.w.way[from].find(x => x.to === to)
  if (!e) return Infinity
  if (e.kind === 3) return e.km * .3 / (1 + (g.civs[a.civ].tech?.[1] || 0) * .06)
  if (e.kind === 2) return Math.min(e.km, 420) * .5 + 45
  const slow = to < g.w.P ? SLOW[g.w.terrain[to]] : 0, i = to * NB
  return e.km * (1 + slow) * (e.kind === 1 ? 1.4 : 1) * (g.has[i + B.railway] ? .6 : g.has[i + B.road] ? .8 : 1)
}
export function plan(g, a, to) {
  if (!mayEnter(g, a.civ, to)) return null
  return route(g.w, a.at, to, n => mayEnter(g, a.civ, n), 60000)
}
/** Days a march would take. */
export const daysFor = (g, a, path) => { let t = 0, at = a.at; for (const n of path) { t += legCost(g, a, at, n); at = n } return Math.max(1, Math.round(t / speedOf(g, a))) }
export function march(g, a, path) {
  a.path = path; a.still = 0
  if (!path.length) { a.state = 'idle'; a.left = 0; return }
  a.full = a.left = legCost(g, a, a.at, path[0]); a.state = 'move'
}
export const battleOf = (g, a) => a.fight ? g.battles.find(b => b.id === a.fight) : null

function moves(g) {
  for (const a of g.armies.values()) {
    if (a.fight) continue
    if (a.state !== 'move' && a.state !== 'flee' || !a.path.length) { a.still++; if (a.mor < 1) a.mor = Math.min(moraleCap(g, a), a.mor + .012); continue }
    const next = a.path[0]
    if (a.state === 'move' && !mayEnter(g, a.civ, next)) { a.path = []; a.state = 'idle'; continue }
    a.left -= speedOf(g, a) * (a.state === 'flee' ? 1.5 : 1)
    if (a.left > 0) continue
    const from = a.at
    a.at = next; a.path.shift(); a.from = from
    if (a.at >= g.w.P) seaRisk(g, a)
    if (a.path.length) a.full = a.left = legCost(g, a, a.at, a.path[0])
    else { a.state = 'idle'; a.left = 0; a.still = 0 }
  }
}
export const moraleCap = (g, a) => { const c = g.civs[a.civ]; return a.civ === REBELS ? .8 : UPKEEP[c.pay].morale * (1 + (c.m.morale || 0)) }

function seaRisk(g, a) {                                          // enemy ships off their own coast can catch a convoy
  if (a.civ === REBELS) return
  const c = g.civs[a.civ], s = a.at - g.w.P
  let ships = 0, by = 0
  for (const e of g.w.way[a.at]) if (e.kind === 2) { const o = g.owner[e.to]; if (o > 0 && o !== by && atWar(g, o, a.civ)) { ships = Math.max(ships, g.civs[o].ships); by = o } }
  if (!by || ships <= c.ships * .6 || !g.dice.chance(Math.min(.4, .12 * (ships + 2) / (c.ships + 2)))) return
  const lost = .08 + g.dice.next() * .14
  a.men = a.men.map(m => m * (1 - lost)); a.mor *= .8
  g.civs[by].ships = Math.max(0, g.civs[by].ships - 1); c.ships = Math.max(0, c.ships - 1)
  news(g, 'battle', `Ships of ${say(g, by)} caught ${c.name}’s ${armyName(g, a)} in the ${g.w.seaName[s]}: ${Math.round(lost * 100)}% lost.`, { p: a.at, who: [a.civ, by] })
}

// ---------- battle ----------
function meet(g) {
  for (const [node, list] of g.at) {
    if (list.length < 2) continue
    let b = g.battles.find(x => x.at === node)
    if (b) {
      for (const a of list) if (!a.fight && a.state !== 'flee') {
        const foeA = b.a.some(id => { const x = g.armies.get(id); return x && atWar(g, x.civ, a.civ) }), foeD = b.d.some(id => { const x = g.armies.get(id); return x && atWar(g, x.civ, a.civ) })
        if (foeA && !foeD) { b.d.push(a.id); a.fight = b.id } else if (foeD && !foeA) { b.a.push(a.id); a.fight = b.id }
      }
      continue
    }
    const here = list.filter(a => a.state !== 'flee')
    pair: for (const x of here) for (const y of here) if (x.id < y.id && atWar(g, x.civ, y.civ)) {
      // whoever has been here longer defends
      const [att, def] = (x.still || 0) <= (y.still || 0) ? [x, y] : [y, x]
      b = { id: g.battleSeq = (g.battleSeq || 0) + 1, at: node, a: [att.id], d: [def.id], day: 0, dice: [0, 0], start: [0, 0], lost: [0, 0], sea: (att.from ?? -1) >= g.w.P, from: { a: att.civ, d: def.civ } }
      for (const z of here) if (z !== att && z !== def) { if (atWar(g, z.civ, def.civ) && !atWar(g, z.civ, att.civ)) b.a.push(z.id); else if (atWar(g, z.civ, att.civ) && !atWar(g, z.civ, def.civ)) b.d.push(z.id) }
      for (const id of [...b.a, ...b.d]) g.armies.get(id).fight = b.id
      b.start = [b.a, b.d].map(l => l.reduce((t, id) => t + menOf(g.armies.get(id)), 0))
      g.battles.push(b)
      if (b.from.a === g.player || b.from.d === g.player) news(g, 'battle', `Battle at ${nodeName(g, node)}: ${say(g, b.from.a)} attacks ${say(g, b.from.d)}.`, { p: node, who: [b.from.a, b.from.d] })
      break pair
    }
  }
}

/** One side of a battle, lined up: a front as wide as the ground allows, horsemen on the flanks, guns behind. */
export function lineUp(g, ids, node, attacking, b) {
  const s = { men: [0, 0, 0], mor: 0, armies: [], gen: 0, tech: 0, atk: 0, def: 0, cavB: 0, lead: null }
  for (const id of ids) {
    const a = g.armies.get(id)
    if (!a) continue
    const c = g.civs[a.civ], n = menOf(a)
    s.armies.push(a); for (let k = 0; k < 3; k++) s.men[k] += a.men[k]
    s.mor += a.mor * n; s.tech += (c.tech?.[2] || 0) * n; s.atk += (c.m.attack || 0) * n; s.def += (c.m.defence || 0) * n; s.cavB += (c.m.cav || 0) * n
    if (a.gen) { const v = attacking ? a.gen.atk : a.gen.def; if (v > s.gen) { s.gen = v; s.lead = a.gen } }
  }
  s.n = s.men[0] + s.men[1] + s.men[2]
  if (s.n > 0) for (const k of ['mor', 'tech', 'atk', 'def', 'cavB']) s[k] /= s.n
  const T = node < g.w.P ? TERRAIN[g.w.terrain[node]] : TERRAIN[0]
  s.width = Math.round(clamp(14 + s.tech * 1.7, 14, 40) * T.width)
  const flank = Math.min(s.men[1] / 1000, s.width * .4), front = Math.min(s.men[0] / 1000, s.width - flank), more = Math.min(s.men[1] / 1000 - flank, s.width - flank - front), guns = Math.min(s.men[2] / 1000, s.width)
  s.front = front; s.flank = flank + Math.max(0, more); s.guns = guns; s.ground = attacking ? 0 : T.def + (b?.sea ? .15 : 0)
  return s
}
function rounds(g) {
  for (const b of [...g.battles]) {
    b.a = b.a.filter(id => g.armies.has(id)); b.d = b.d.filter(id => g.armies.has(id))
    const A = lineUp(g, b.a, b.at, true, b), D = lineUp(g, b.d, b.at, false, b)
    if (A.n < 50 || D.n < 50) { finish(g, b, A.n >= D.n ? 'a' : 'd'); continue }
    if (b.day % 4 === 0) b.dice = [g.dice.int(1, 9), g.dice.int(1, 9)]
    b.day++; b.start[0] = Math.max(b.start[0], A.n + b.lost[0]); b.start[1] = Math.max(b.start[1], D.n + b.lost[1])
    const opening = b.day <= 2                                     // two days of guns and skirmishers first
    const hit = (x, y, die) => {
      const people = opening ? x.guns * ARMS.art.atk * 1.2 + x.front * .25 : x.front * ARMS.inf.atk + x.flank * ARMS.cav.atk * (1 + x.cavB) + x.guns * ARMS.art.atk
      const skill = (22 + die * 1.6 + x.gen * 1.5) / 30, lore = (1 + x.atk) / (1 + y.def), edge = Math.pow(1.045, x.tech - y.tech)
      return people * skill * lore * edge * (.45 + .55 * Math.min(1, x.mor)) / (1 + y.ground)
    }
    const h = [hit(A, D, b.dice[0]), hit(D, A, b.dice[1])]
    const out = [[D, h[0], 1, A], [A, h[1], 0, D]]
    for (const [s, power, k] of out) {
      const men = Math.min(s.n * .16, power * 17 * (1 + b.day / 50)), share = men / s.n
      b.lost[k] += men
      const spread = [1, .8, opening ? .5 : .25], tot = s.men.reduce((t, m, i) => t + m * spread[i], 0) || 1
      // spirit falls with losses and with being outnumbered along the line
      const shake = .013 + share * 1.45 + clamp((power / Math.max(.1, k ? h[1] : h[0]) - 1) * .012, -.008, .03)
      for (const a of s.armies) { for (let i = 0; i < 3; i++) a.men[i] = Math.max(0, a.men[i] - men * a.men[i] * spread[i] / tot); a.mor = Math.max(0, a.mor - shake) }
    }
    if (b.at < g.w.P) g.scar[b.at] = Math.min(1, g.scar[b.at] + .004)
    const am = A.armies.reduce((t, a) => t + a.mor * menOf(a), 0) / Math.max(1, A.n), dm = D.armies.reduce((t, a) => t + a.mor * menOf(a), 0) / Math.max(1, D.n)
    if (am < R.retreatMorale || dm < R.retreatMorale) finish(g, b, dm < am ? 'a' : 'd')
  }
}
function finish(g, b, won) {
  g.battles.splice(g.battles.indexOf(b), 1)
  const winners = (won === 'a' ? b.a : b.d).map(id => g.armies.get(id)).filter(Boolean), losers = (won === 'a' ? b.d : b.a).map(id => g.armies.get(id)).filter(Boolean)
  const W = won === 'a' ? b.from.a : b.from.d, L = won === 'a' ? b.from.d : b.from.a, k = won === 'a' ? 0 : 1
  for (const a of winners) { a.fight = 0; a.still = 1; if (a.mor < .3) a.mor = .3 }
  const wMen = winners.reduce((t, a) => t + menOf(a), 0)
  for (const a of losers) {
    a.fight = 0
    // a small force broken at once is lost for good; so is one with nowhere to go
    const to = b.day < 9 && menOf(a) * 3 < wMen ? null : refuge(g, a)
    if (!to || menOf(a) < 120) { g.armies.delete(a.id); a.gone = true; continue }
    a.path = to; a.state = 'flee'; a.mor = Math.max(.05, a.mor); a.full = a.left = legCost(g, a, a.at, to[0]); a.still = 0
  }
  for (const a of winners) if (menOf(a) < 120) g.armies.delete(a.id)
  indexArmies(g)
  const gone = losers.length > 0 && losers.every(a => a.gone), size = Math.min(12, .6 + (b.lost[1 - k] / 1000) * .5 * (b.lost[1 - k] > b.lost[k] ? 1.1 : .7))
  const win = g.civs[W], lose = g.civs[L]
  if (W) { win.wins++; win.prestige = Math.min(150, win.prestige + size * .35) }
  if (L) { lose.losses++; lose.prestige = Math.max(-50, lose.prestige - size * .25); lose.tired = Math.min(100, lose.tired + b.lost[1 - k] / Math.max(4000, lose.menMax) * 30) }
  if (W) win.tired = Math.min(100, win.tired + b.lost[k] / Math.max(4000, win.menMax) * 20)
  for (const w of g.wars) { const s = sideOf(w, W); if (s && sideOf(w, L) === (s === 'att' ? 'def' : 'att')) { const scale = Math.max(8, Math.min(leadRoom(g, w.att[0]), leadRoom(g, w.def[0])) * .8); w.battle = clamp(w.battle + (s === 'att' ? 1 : -1) * Math.min(14, b.lost[1 - k] / 1000 / scale * 26 + 1), -45, 45) } }
  news(g, 'battle', `${say(g, W)} won at ${nodeName(g, b.at)}${gone ? ' and destroyed the enemy army' : ''}. Losses ${men(b.lost[k])} to ${men(b.lost[1 - k])}.`, { p: b.at, who: [W, L], weight: b.lost[0] + b.lost[1] > 40000 ? 1 : 0 })
}
const men = n => n >= 1000 ? (n / 1000).toFixed(1) + 'k' : Math.round(n)
const leadRoom = (g, id) => g.civs[id]?.room || 5
function refuge(g, a) {                                           // the nearest own or friendly ground without enemies
  const seen = new Map([[a.at, null]]), queue = [a.at]
  for (let i = 0; i < queue.length && i < 260; i++) {
    const n = queue[i]
    if (n !== a.at && n < g.w.P && (g.ctrl[n] === a.civ || g.ctrl[n] > 0 && friends(g, a.civ, g.ctrl[n]) || a.civ === REBELS || g.owner[n] <= 0) && !armiesAt(g, n).some(x => atWar(g, x.civ, a.civ))) {
      const path = []
      for (let k = n; k !== a.at; k = seen.get(k)) path.push(k)
      return path.reverse()
    }
    for (const e of g.w.way[n]) if (!seen.has(e.to) && mayEnter(g, a.civ, e.to) && !armiesAt(g, e.to).some(x => atWar(g, x.civ, a.civ) && x.state !== 'flee')) { seen.set(e.to, n); queue.push(e.to) }
  }
  return null
}

// ---------- sieges ----------
export const siegeNeed = (g, p) => 900 + g.fort[p] * 2600
export function siegeRate(g, p, list) {                           // percent a day
  const m = list.reduce((t, a) => t + menOf(a), 0), guns = list.reduce((t, a) => t + a.men[2], 0) / 1000, need = siegeNeed(g, p)
  if (m < need) return 0
  const f = g.fort[p], own = g.civs[g.owner[p]], gen = Math.max(0, ...list.map(a => a.gen?.sge || 0))
  return Math.min(30, (f ? 2.8 / (1 + f * .95) : 5.5) * Math.min(2.2, Math.sqrt(m / need)) * (1 + Math.min(1.4, guns * .07) + gen * .08) / (1 + (own?.m?.fort || 0)))
}
function sieges(g) {
  for (const [node, list] of g.at) {
    if (node >= g.w.P) continue
    const hold = g.ctrl[node]
    if (hold < 0) continue
    const foes = list.filter(a => !a.fight && a.state === 'idle' && atWar(g, a.civ, hold) && a.civ !== hold)
    if (!foes.length || list.some(a => a.fight || !foes.includes(a) && a.state !== 'flee' && atWar(g, a.civ, foes[0].civ))) continue
    const lead = foes.reduce((x, y) => menOf(x) >= menOf(y) ? x : y)
    // friends of the owner free a town at once when nobody defends it
    const own = g.owner[node], freeing = own === lead.civ || friends(g, own, lead.civ)
    if (g.siegeBy[node] !== lead.civ) { g.siegeBy[node] = lead.civ; if (!freeing) g.siege[node] = Math.min(g.siege[node], 20) }
    const rate = freeing ? Math.max(20, siegeRate(g, node, foes)) : siegeRate(g, node, foes)
    g.siege[node] += rate * (.7 + g.dice.next() * .6)
    g.scar[node] = Math.min(1, g.scar[node] + .0016)
    if (g.siege[node] < 100) continue
    g.siege[node] = 0; g.siegeBy[node] = -1; g.held[node] = 0
    g.ctrl[node] = freeing ? own : lead.civ
    g.mapDirty = true; g.unrest[node] = Math.min(12, g.unrest[node] + 1)
    news(g, 'siege', freeing ? `${say(g, lead.civ)} freed ${g.pname[node]}.` : `${say(g, lead.civ)} took ${g.pname[node]}${own > 0 && own !== lead.civ ? ' from ' + say(g, own) : ''}.`, { p: node, who: [lead.civ, own, hold], weight: g.civs[own]?.cap === node ? 1 : 0 })
  }
  if (g.day % 5 === 0) for (let p = 0; p < g.w.P; p++) if (g.siege[p] > 0 && !(g.at.get(p) || []).some(a => a.civ === g.siegeBy[p])) { g.siege[p] = Math.max(0, g.siege[p] - 6); if (!g.siege[p]) g.siegeBy[p] = -1 }
}

export function daily(g) {
  moves(g); indexArmies(g); meet(g); rounds(g); sieges(g)
}

/** Once a month: tired men go home, new men arrive, hunger bites far from home. */
export function supply(g) {
  for (const a of [...g.armies.values()]) {
    const c = g.civs[a.civ]
    if (a.civ === REBELS) { if (menOf(a) < 300 || a.still > 900) g.armies.delete(a.id); continue }
    const land = a.at < g.w.P, home = land && (g.ctrl[a.at] === a.civ || friends(g, a.civ, g.ctrl[a.at]))
    const crowd = menOf(a) / 1000 / (12 + (land ? Math.sqrt(g.eco[a.at]) * 5 : 30) * (1 + c.tech[2] * .06))
    if (!home || crowd > 1) { const loss = (home ? 0 : .012) + Math.max(0, crowd - 1) * .03 + (land && [3, 7, 8].includes(g.w.terrain[a.at]) && !home ? .012 : 0); a.men = a.men.map(m => m * (1 - Math.min(.12, loss))) }
    if (!a.fight && (home || a.at >= g.w.P === false)) {
      const k = home ? .22 : .07, cost = [ARMS.inf.cost, ARMS.cav.cost, ARMS.art.cost]
      for (let i = 0; i < 3; i++) {
        const want = Math.min(a.regs[i] * 1000 - a.men[i], a.regs[i] * 1000 * k, c.men)
        if (want <= 0 || c.gold < 5) continue
        a.men[i] += want; c.men -= want; c.gold -= want / 1000 * cost[i] * .35 * eraCost(c)
      }
    }
    if (menOf(a) < 80) g.armies.delete(a.id)
  }
  indexArmies(g)
}

// ---------- wars ----------
export const sideOf = (w, id) => w.att.includes(id) ? 'att' : w.def.includes(id) ? 'def' : null
export function declareRaw(g, att, def, goal = -1) {
  const a = g.civs[att[0]], d = g.civs[def[0]]
  const w = { id: g.warSeq++, att: [...att], def: [...def], goal, start: g.day, month: g.month, battle: 0, tick: 0, score: 0, name: goal >= 0 ? `War for ${g.pname[goal]}` : `${a.name} against ${d.name}`, from: { ...g.date } }
  for (const x of att) for (const y of def) { foeAdd(g, x, y, 1); parting(g, x, y) }
  g.wars.push(w)
  return w
}
function parting(g, x, y) {
  for (const t of [TIE.ally, TIE.pact, TIE.nap]) tie(g, x, y, t, false)
  for (const t of [TIE.access, TIE.guard]) { tie(g, x, y, t, false); tie(g, y, x, t, false) }
}
export function joinWar(g, w, id, side) {
  if (sideOf(w, id)) return
  w[side].push(id)
  for (const o of w[side === 'att' ? 'def' : 'att']) { foeAdd(g, id, o, 1); parting(g, id, o) }
}
export function leaveWar(g, w, id) {
  const s = sideOf(w, id)
  if (!s) return
  w[s] = w[s].filter(x => x !== id)
  for (const o of w[s === 'att' ? 'def' : 'att']) foeAdd(g, id, o, -1)
}
export function warScore(g, w) {                                  // −100 … 100, positive when the attackers are winning
  const part = (side, by) => {
    const lead = g.civs[w[side][0]]
    if (!lead) return 0
    let all = 0, lost = 0
    for (const p of lead.land) { const v = valueOf(g, p) * (p === lead.cap ? 2 : 1); all += v; if (w[by].includes(g.ctrl[p])) lost += v }
    let more = 0
    for (const id of w[side].slice(1)) for (const p of g.civs[id].land) if (w[by].includes(g.ctrl[p])) more += valueOf(g, p)
    return all ? Math.min(1, lost / all + more / all * .35) : 1
  }
  const d = part('def', 'att'), a = part('att', 'def')
  w.score = Math.round(d >= .995 ? 100 : a >= .995 ? -100 : clamp((d - a) * 100 + w.battle + w.tick, -99, 99))
  return w.score
}
export function warMonth(g) {
  for (const w of g.wars) {
    if (w.goal >= 0) { const k = g.ctrl[w.goal]; w.tick = clamp(w.tick + (w.att.includes(k) ? .8 : g.month - w.month > 8 ? -.35 : 0), -25, 25) }
    warScore(g, w)
  }
}

// ---------- peace ----------
/** What each demand costs in war score. terms: { take:[p…], gold, vassal, free:[civ…] } made by `side` on the leader of the other side. */
export function termsCost(g, w, side, terms) {
  const other = side === 'att' ? 'def' : 'att', lose = g.civs[w[other][0]], win = g.civs[w[side][0]]
  let all = 0
  for (const p of lose.land) all += valueOf(g, p) * (p === lose.cap ? 1.6 : 1)
  let cost = 0
  for (const p of terms.take || []) {
    const o = g.civs[g.owner[p]], own = o === lose
    const soft = win.claims[p] || g.cores[p].includes(win.id) || p === w.goal
    cost += Math.max(1.5, 100 * valueOf(g, p) * (p === o.cap ? 1.6 : 1) / Math.max(own ? all : all * 1.2, 12) * 1.05) * (soft ? .7 : 1)
  }
  if (terms.vassal) cost += clamp(35 + all / Math.max(20, win.weight || 20) * 60, 35, 160)
  if (terms.gold) cost += terms.gold / Math.max(8, (lose.inc?.in || 5) * 6) * 12
  cost += (terms.free || []).length * 14
  return Math.round(cost)
}
/** Would the other side sign? Returns { yes, need, have, why }. */
export function wouldSign(g, w, side, terms) {
  const other = side === 'att' ? 'def' : 'att', sign = side === 'att' ? 1 : -1, lose = g.civs[w[other][0]]
  const score = w.score * sign, cost = termsCost(g, w, side, terms), months = g.month - w.month
  const have = Math.round(score + lose.tired * .35 + Math.min(18, months * .25) + (lose.regs < 1 ? 15 : 0)), empty = !(terms.take?.length || terms.gold || terms.vassal || terms.free?.length)
  if (cost > 100 && !terms.vassal) return { yes: false, need: cost, have, why: 'No treaty can ask for more than 100 points.' }
  const need = empty ? (score < -20 ? 30 : 0) : cost + 4
  const yes = empty ? have >= need && (months > 5 || score > 10) : have >= need && score > 0
  return { yes, need, have, cost, why: yes ? 'They will sign.' : empty ? 'They still hope to win more.' : score <= 0 ? 'You are not winning.' : `They would sign at ${need} points; you have ${have}.` }
}
export function signPeace(g, w, side, terms) {
  const other = side === 'att' ? 'def' : 'att', win = g.civs[w[side][0]], lose = g.civs[w[other][0]]
  const names = [], took = []
  let worry = 0
  for (const p of terms.take || []) {
    const from = g.owner[p], to = terms.give?.[p] || win.id
    worry += valueOf(g, p) * (win.claims[p] || g.cores[p].includes(to) ? .45 : 1)
    const c = g.civs[from]
    if (c?.cap === p && c.land.length > 1) c.cap = c.land.filter(x => x !== p && !terms.take.includes(x)).sort((a, b) => g.pop[b] - g.pop[a])[0] ?? c.cap
    setOwner(g, p, to)
    g.auto[p] = g.cores[p].includes(to) ? .1 : .6; g.unrest[p] = g.cores[p].includes(to) ? 2 : 6
    delete win.claims[p]; names.push(g.pname[p]); took.push(p)
  }
  if (terms.gold) { const n = Math.min(terms.gold, Math.max(0, lose.gold) + (lose.inc?.in || 5) * 10); lose.gold -= n; win.gold += n }
  if (terms.vassal && lose.land.length) {
    if (lose.lord) { const l = g.civs[lose.lord]; l.vassals = l.vassals.filter(x => x !== lose.id) }
    lose.lord = win.id; if (!win.vassals.includes(lose.id)) win.vassals.push(lose.id)
    lose.liberty = 45; worry += (lose.weight || 20) * .35
  }
  for (const id of terms.free || []) {
    const back = lose.land.filter(p => g.cores[p].includes(id) && p !== lose.cap)
    if (!back.length) continue
    const f = wake(g, id, lose.id)
    for (const p of back) { setOwner(g, p, id); g.auto[p] = 0; g.unrest[p] = 0; worry += .5 }
    f.cap = f.land.includes(f.seat) ? f.seat : f.land.sort((a, b) => g.pop[b] - g.pop[a])[0]
    g.rel[id * g.N + win.id] += 80; g.rel[id * g.N + lose.id] -= 60
  }
  const share = worry / g.usual * 4.2                               // about four points for each ordinary province
  win.ae = Math.min(100, win.ae + Math.max(0, share) * Math.max(.3, 1 + win.m.ae))
  if (took.length || terms.vassal) { win.prestige += Math.min(12, 3 + worry * .3); lose.prestige -= 6 }
  // everyone goes home
  for (const id of [...w.att, ...w.def]) { const c = g.civs[id]; c.tired *= .72; if (id === lose.id) c.stab = Math.max(0, c.stab - (took.length ? 8 : 2)) }
  for (const a of w.att) for (const d of w.def) { foeAdd(g, a, d, -1); setTruce(g, a, d, R.truce); g.rel[d * g.N + a] -= a === win.id || d === win.id ? 18 : 4 }
  g.wars.splice(g.wars.indexOf(w), 1)
  tidyAfter(g, [...w.att, ...w.def])
  const what = [names.length ? `${win.name} gains ${list(names)}` : '', terms.vassal ? `${lose.name} becomes a vassal of ${win.name}` : '', terms.gold ? `${lose.name} pays ${Math.round(terms.gold)} gold` : '', ...(terms.free || []).map(id => `${g.civs[id].name} is free again`)].filter(Boolean)
  news(g, 'peace', `Peace between ${win.name} and ${lose.name}. ${what.length ? what.join('. ') + '.' : 'Nobody gains anything.'}`, { p: took[0] ?? lose.cap, who: [...w.att, ...w.def], weight: took.length > 2 || terms.vassal ? 2 : 1 })
  for (const c of [lose, ...w.att.map(i => g.civs[i]), ...w.def.map(i => g.civs[i])]) if (c.alive && !c.land.length) endCiv(g, c.id, win.id)
  g.mapDirty = true
}
const list = n => n.length > 4 ? `${n.slice(0, 3).join(', ')} and ${n.length - 3} more` : n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0]

/** After a treaty, land goes back to its owner and armies leave where they have no business any more. */
export function tidyAfter(g, ids) {
  for (let p = 0; p < g.w.P; p++) {
    const o = g.owner[p], k = g.ctrl[p]
    if (o > 0 && k > 0 && k !== o && !atWar(g, o, k)) { g.ctrl[p] = o; g.siege[p] = 0; g.held[p] = 0 }
  }
  for (const b of [...g.battles]) {
    const sideA = b.a.map(i => g.armies.get(i)).filter(Boolean), sideD = b.d.map(i => g.armies.get(i)).filter(Boolean)
    if (!sideA.some(x => sideD.some(y => atWar(g, x.civ, y.civ)))) { for (const a of [...sideA, ...sideD]) a.fight = 0; g.battles.splice(g.battles.indexOf(b), 1) }
  }
  for (const a of g.armies.values()) {
    if (a.fight || a.at >= g.w.P || a.civ === REBELS) continue
    if (a.path.length && !a.path.every(n => mayEnter(g, a.civ, n))) { a.path = []; a.state = 'idle' }
    if (mayEnter(g, a.civ, a.at)) continue
    const home = g.civs[a.civ].land.length ? nearestHome(g, a) : -1
    if (home < 0) { g.armies.delete(a.id); continue }
    a.at = home; a.path = []; a.state = 'idle'                      // escorted to the border under the flag of truce
  }
  indexArmies(g)
}
function nearestHome(g, a) {
  let best = -1, d = Infinity
  for (const p of g.civs[a.civ].land) if (g.ctrl[p] === a.civ) { const k = km(g.plon[p], g.plat[p], g.plon[a.at] ?? g.w.lon[a.at], g.plat[a.at] ?? g.w.lat[a.at]); if (k < d) { d = k; best = p } }
  return best
}
export { truceLeft, isAtWar, bornCiv }
