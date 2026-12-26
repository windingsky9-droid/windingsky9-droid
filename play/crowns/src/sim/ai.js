// How the computer governs: once a month a plan for each faction, every few days orders for its armies.
// It pays the same prices and follows the same rules as the player, because it uses the same actions.
import { Heap, clamp } from '../core/util.js'
import { B, BUILDINGS, INVEST, LAWS, legacyCost } from './rules.js'
import { REBELS, TIE, armiesAt, atWar, foeAdd, friends, has, isAtWar, menOf, regsOf, truceLeft, warsOf } from './state.js'
import { ecoGain, loanSize, payOf, valueOf, yieldOf } from './economy.js'
import { ACT, act, price } from './actions.js'
import { ask, close, comrades, countAllies, defenders, opinion, strength, wants } from './diplomacy.js'
import { SLOW } from './world.js'
import { march, mayEnter, moraleCap, sideOf, siegeNeed, signPeace, termsCost, warScore, wouldSign } from './war.js'

const NB = BUILDINGS.length

// ---------- the monthly plan ----------
export function think(g, c) {
  const war = isAtWar(g, c.id)
  purse(g, c, war)
  if (c.lord || !war) neighbours(g, c)
  if (war) { for (const w of [...g.wars]) if (w.att[0] === c.id) settlePeace(g, w, 'att'); else if (w.def[0] === c.id) settlePeace(g, w, 'def') } else schemes(g, c)
  spend(g, c, war)
}

function purse(g, c, war) {
  let unrest = 0
  for (const p of c.land) unrest += g.unrest[p]
  unrest /= Math.max(1, c.land.length)
  const poor = c.gold < c.inc.in * 1.5
  c.tax = unrest > 6.5 || c.stab < 22 ? 0 : unrest > 4 || c.stab < 38 ? 1 : (war || poor) && unrest < 3 ? 2 : 1
  c.pay = war ? 2 : c.inc.net < 0 && poor ? 0 : c.inc.net < c.inc.in * .1 && poor ? 1 : 2
  if (c.loans && c.gold > loanSize(c) * (war ? 3 : 1.6)) act(g, c, 'repay')
  if (c.loans > 5 && c.inc.net < 0) { const i = c.seats.findIndex(Boolean); if (i >= 0) act(g, c, 'unseat', i) }
  if (c.stab < 35 && c.leg > 25) act(g, c, 'calm')
  for (let i = 0; i < 4; i++) if (!c.seats[i] && !c.loans && c.gold > price.seat(c) * 2.5 && c.inc.net > c.inc.in * .15) { act(g, c, 'seat', i); break }
  if (c.leg >= legacyCost(c.legacies.reduce((a, b) => a + b, 0))) {
    const taste = [1.2, 1.4, .7 + c.bold * 1.5, 1.1 - c.bold * .4, 1]
    act(g, c, 'legacy', g.dice.weigh([0, 1, 2, 3, 4], i => c.legacies[i] < 4 ? taste[i] / (1 + c.legacies[i] * .4) : 0))
  }
  if (g.dice.chance(.03)) {                                       // a reform now and then
    const know = Math.max(c.tech[0], c.tech[3]), i = g.dice.int(0, 4)
    const want = [war && know >= 5 ? 2 : c.bold > .8 && know >= 5 ? 2 : 1, know >= 4 ? 2 : c.inc.tax > c.inc.prod ? 1 : 0, c.over > 1.25 && know >= 6 ? 3 : know >= 3 && unrest < 2 ? 2 : unrest > 5 ? 0 : 1, know >= 9 && c.inc.in > 40 ? 3 : know >= 5 && c.inc.in > 18 ? 2 : 1, c.bold > .75 ? 3 : c.bold < .35 ? 2 : 1][i]
    if (LAWS[i].opts[want] && c.laws[i] !== want) act(g, c, 'law', i, want)
  }
}

function spend(g, c, war) {
  const inc = c.inc, dice = g.dice, reserve = war ? inc.in * 1.2 : 12 + inc.in * (c.scheme ? 3 : 1.6)
  const share = war ? 1.05 : (c.scheme ? .85 : .5) + c.bold * .15
  const target = Math.max(1, Math.round(c.room * share)), pay = inc.armies / Math.max(1, inc.in), broke = inc.net < 0 && c.loans > (war ? 7 : 2)
  const extra = Math.max(c.regs - c.room * (war ? 1.35 : 1.1), broke ? c.regs * (war ? .12 : .25) : 0)
  if (extra >= 1) cut(g, c, Math.round(extra))
  else if (!broke && c.regs < target && c.men > 1500 && c.gold > reserve * .5 && pay < (war ? .95 : .42)) raise(g, c, Math.min(target - c.regs, Math.ceil(c.regs * .35) + 1))
  if (war && c.gold < reserve * 2) return
  // land first becomes ours on paper, then it earns
  if (c.gold > reserve + 25) for (const p of c.land) if (!g.cores[p].includes(c.id) && !act(g, c, 'core', p)) { if (c.gold < reserve + 25) break }
  if (c.shipMax > c.ships && dice.chance(.4) && c.gold > reserve + 40 && inc.ships < inc.in * .12) act(g, c, 'ship', Math.max(1, Math.min(c.shipMax - c.ships, Math.floor(c.gold / 90))))
  if (g.month % 3 === c.id % 3 && c.tech[1] >= 1 && c.gold > reserve + 60) colonise(g, c)
  for (let n = 3 + Math.ceil(c.land.length / 6); n && c.gold > reserve + 45; n--) if (!develop(g, c, c.gold - reserve)) break
}
/** Send n regiments home, the smallest armies first and the dearest arms before the foot. */
function cut(g, c, n) {
  for (const a of (g.byCiv.get(c.id) || []).filter(x => g.armies.has(x.id) && !x.fight).sort((x, y) => regsOf(x) - regsOf(y))) {
    if (n < 1 || c.regs <= 1) return
    const r = regsOf(a)
    if (r <= n && r < c.regs) { act(g, c, 'disband', a); c.regs -= r; n -= r; continue }
    for (const i of [2, 1, 0]) { const k = Math.min(n, i ? Math.ceil(a.regs[i] / 2) : a.regs[i], regsOf(a) - 1); if (k > 0 && !act(g, c, 'dismiss', a, i, k)) { c.regs -= k; n -= k } }
  }
}
function raise(g, c, n) {
  const spots = [c.cap, ...(g.next[c.id].size ? c.land.filter(p => g.has[p * NB + B.barracks]) : [])].filter(p => g.owner[p] === c.id && g.ctrl[p] === c.id && !armiesAt(g, p).some(a => atWar(g, a.civ, c.id)))
  const p = spots.length ? g.dice.pick(spots) : c.land.find(q => g.ctrl[q] === c.id)
  if (p === undefined) return
  const cav = c.gov === 'H' ? .45 : c.gov === 'S' ? .28 : .18, art = c.tech[2] < 1 ? 0 : Math.min(.3, .08 + c.tech[2] * .018)
  for (const [arm, share] of [['art', art], ['cav', cav], ['inf', 1]]) {
    const k = arm === 'inf' ? n : Math.round(n * share + g.dice.next() * .4)
    if (k > 0 && !act(g, c, 'recruit', p, arm, Math.min(k, n))) n -= k
    if (n <= 0) break
  }
}
function colonise(g, c) {
  if (c.gov === 'C' && c.land.length > 5) return
  const seen = new Set()
  let best = -1, top = 0
  const look = p => { if (seen.has(p) || g.owner[p] > 0 || g.ctrl[p] > 0) return; seen.add(p); const v = valueOf(g, p) * (.6 + g.dice.next()); if (v > top) { top = v; best = p } }
  for (const p of c.land) for (const q of g.w.near[p]) look(q)
  if (c.tech[1] >= 2 && c.ships > 2) for (let k = 0; k < 14; k++) { const p = g.dice.int(0, g.w.P - 1); if (g.w.shore[p].length) look(p) }
  if (best >= 0) act(g, c, 'settle', best)
}
/** One purchase for the country: whatever pays back best among a few places. */
function develop(g, c, purse) {
  let best = null, top = .0009 * clamp(30 * c.inc.in / purse, .01, 1)      // a full treasury makes a builder less picky
  const tries = Math.min(c.land.length, 7)
  for (let k = 0; k < tries; k++) {
    const p = k === 0 ? c.cap : g.dice.pick(c.land)
    if (g.ctrl[p] !== c.id || g.owner[p] !== c.id) continue
    const y = yieldOf(g, p, c), h = i => g.has[p * NB + i]
    const gain = [y.tax * .14, y.prod * .04 + g.pop[p] / 60000, y.prod * .18, .06 + g.pop[p] / 24000, y.prod * .07 + .03, y.prod * .14 + .05, g.unrest[p] > 3 ? .5 : .05, .35 + c.inc.in * .004, .3, y.prod * .36, y.prod * .14 + .1, y.prod * .28 + .2]
    for (let b = 0; b < NB; b++) {
      if (h(b)) continue
      const cost = price.build(g, c, p, b)
      if (cost > purse || gain[b] / cost <= top || ACT.build.can(g, c, p, b)) continue
      best = ['build', p, b]; top = gain[b] / cost
    }
    const near = [...g.w.near[p]].some(q => g.owner[q] > 0 && atOdds(g, c, g.owner[q]))
    if ((near || p === c.cap) && g.fort[p] < 1 + c.tech[2] / 4) { const cost = price.fort(g, c, p), v = (p === c.cap ? .16 : .1) / (1 + g.fort[p]); if (cost < purse && v / cost > top && !ACT.fort.can(g, c, p)) { best = ['fort', p]; top = v / cost } }
    const cost = price.invest(g, c, p, 1), v = y.prod * ecoGain(g, p, c) / g.eco[p]
    if (cost < purse && v / cost > top) { best = ['invest', p, g.taxe[p] < .8 && y.tax * .06 > v ? 0 : 1]; top = v / cost }
  }
  return !!best && !act(g, c, ...best)
}
const atOdds = (g, c, id) => id !== c.id && (c.rivals.includes(id) || g.rel[c.id * g.N + id] < -20)

// ---------- friends, rivals and plans ----------
function neighbours(g, c) {
  const dice = g.dice
  if (!dice.chance(.3)) return
  const around = [...g.next[c.id], ...[...g.over[c.id]].slice(0, 12)].filter(k => g.civs[k].alive)
  if (!around.length) return
  const k = dice.pick(around), o = g.civs[k], like = opinion(g, c.id, k)
  if (c.rivals.length < 2 && !c.lord && like < -8 && close(g, c.id, k) && o.power > c.power * .5 && !has(g, c.id, k, TIE.ally) && !has(g, c.id, k, TIE.pact) && dice.chance(.35)) act(g, c, 'rival', k)
  c.rivals = c.rivals.filter(x => g.civs[x].alive && (opinion(g, c.id, x) < 10 || !dice.chance(.05)))
  if (c.lord || c.dip < 25) return
  // the enemy of my enemy, and whoever the sky says we get on with
  if (like > 5 && countAllies(g, c.id) < 2 + (c.bold > .6 ? 1 : 0) && c.scheme?.b !== k) {
    for (const kind of ['ally', 'pact', 'nap']) {
      if (ACT[kind].can(g, c, k)) continue
      if (k === g.player) { if (wants(g, kind, k, c.id).score > 0 && dice.chance(.5)) { ask(g, c.id, kind, {}, `${c.name} offers you ${{ ally: 'an alliance', pact: 'a defence pact', nap: 'a promise not to fight for ten years' }[kind]}.`) } break }
      if (wants(g, kind, c.id, k).score >= 0 && wants(g, kind, k, c.id).score >= 0) { act(g, c, kind, k); break }
    }
  }
  if (like > -15 && c.dip > 45 && g.rel[k * g.N + c.id] < 40 && dice.chance(.5)) act(g, c, 'praise', k)
  if (c.legacies[3] > 0 && c.power > o.power * 5 && dice.chance(.12) && o.land.length <= 3 && k !== g.player && wants(g, 'vassal', c.id, k).score >= 0) act(g, c, 'vassal', k)
  for (const v of c.vassals) if (dice.chance(.04) && c.gold > 150 && g.civs[v].land.length < c.land.length * .4) act(g, c, 'absorb', v)
}

function schemes(g, c) {
  const dice = g.dice
  if (c.lord || c.stab < 38 || c.tired > 30 || c.over > 1.25 || c.ae > 38 + c.bold * 20) { c.scheme = null; return }
  if (c.scheme) {
    const { b, p } = c.scheme
    const gone = g.owner[p] !== b || !g.civs[b].alive || has(g, c.id, b, TIE.ally) || truceLeft(g, c.id, b) || g.month > c.scheme.until || g.civs[b].lord === c.id
    if (gone) { c.scheme = null; return }
    const owned = c.claims[p] || g.cores[p].includes(c.id)
    if (!owned) { if (!g.jobs.some(j => j.kind === 'claim' && j.civ === c.id && j.p === p)) act(g, c, 'claim', p); return }
    if (c.regs < c.room * .55 || c.gold < c.inc.in * 1.2) return
    if (odds(g, c, b) > 1.62 - c.bold * .68 - (c.rivals.includes(b) ? .15 : 0)) { act(g, c, 'war', b, p); c.scheme = null; c.rest = g.month + 12 + dice.int(0, 36) }
    return
  }
  if (g.month < (c.rest || 0) || !dice.chance(.07 + c.bold * .14)) return
  const list = [...g.next[c.id]]
  if (c.ships > 4 && c.tech[1] >= 2) list.push(...g.over[c.id])
  let best = null, top = 0
  for (const b of list) {
    const o = g.civs[b]
    if (!o?.alive || o.lord === c.id || friends(g, c.id, b) || has(g, c.id, b, TIE.ally) || has(g, c.id, b, TIE.pact) || has(g, c.id, b, TIE.nap) || truceLeft(g, c.id, b)) continue
    if ((b === g.player || o.lord === g.player) && g.month < [72, 36, 12][g.level]) continue
    const like = opinion(g, c.id, b)
    if (like > 40) continue
    const r = odds(g, c, b)
    if (r < 1.28 - c.bold * .42 - (c.rivals.includes(b) ? .15 : 0)) continue
    let prize = -1, worth = 0
    for (const p of o.land) {
      const own = g.cores[p].includes(c.id) || c.claims[p], touch = g.w.near[p].some(q => g.owner[q] === c.id)
      if (!own && !touch && !(g.over[c.id].has(b) && g.w.shore[p].length)) continue
      const v = valueOf(g, p) * (own ? 2.2 : 1) * (g.w.country[g.w.land[p]].region === g.w.country[g.w.land[c.cap]].region ? 1.25 : .8) * (p === o.cap ? .7 : 1)
      if (v > worth) { worth = v; prize = p }
    }
    if (prize < 0) continue
    const s = worth * Math.min(2.5, r) * (1 - like / 130) * (c.rivals.includes(b) ? 1.5 : 1) * (g.next[c.id].has(b) ? 1 : .35) * (.7 + dice.next() * .6)
    if (s > top) { top = s; best = { b, p: prize, until: g.month + 30 } }
  }
  if (best && top > 1.5) c.scheme = best
}
/** Our side's strength against theirs, counting who would come. */
export function odds(g, c, b) {
  const target = g.civs[b].lord && g.civs[b].lord !== c.id ? g.civs[b].lord : b
  let us = 0, them = 0
  for (const k of comrades(g, c.id, target)) us += strength(g, k) * (k === c.id ? 1 - (isAtWar(g, k) ? .4 : 0) : g.civs[k].lord === c.id ? .7 : .5)
  for (const k of defenders(g, target, c.id)) them += strength(g, k) * (k === target ? isAtWar(g, k) ? .6 : 1 : .6)
  return us / Math.max(1, them)
}

// ---------- making peace ----------
/** What the winner would like: the goal, then what it can hold, up to what the war has earned. */
export function demands(g, w, side) {
  const other = side === 'att' ? 'def' : 'att', win = g.civs[w[side][0]], lose = g.civs[w[other][0]]
  const terms = { take: [], give: {} }, have = wouldSign(g, w, side, terms).have
  const ours = new Set(w[side]), list = []
  for (const id of w[other]) for (const p of g.civs[id].land) {
    if (!ours.has(g.ctrl[p]) && p !== w.goal) continue
    const heir = w[side].find(x => g.cores[p].includes(x)), touch = g.w.near[p].some(q => ours.has(g.owner[q]))
    list.push([p, (p === w.goal ? 100 : 0) + (heir ? 40 : 0) + (win.claims[p] ? 30 : 0) + (touch ? 15 : -10) + valueOf(g, p) - (p === g.civs[id].cap ? 8 : 0), heir])
  }
  list.sort((a, b) => b[1] - a[1])
  const small = lose.land.length <= 6 && list.length >= lose.land.length * .6
  if (small && !lose.lord && !win.lord && win.land.length > lose.land.length * 3 && !lose.vassals.length && win.gov !== 'C' && termsCost(g, w, side, { vassal: true }) <= have - 4 && (g.scar.length && hashy(w.id) % 4 < 1)) return { vassal: true }
  const most = clamp(1 + Math.floor(win.land.length / 7) + (win.bold > .6 ? 1 : 0), 1, 7) + (lose.land.length <= 3 ? 3 : 0)
  for (const [p, , heir] of list) {
    if (terms.take.length >= most) break
    terms.take.push(p)
    if (heir && heir !== win.id) terms.give[p] = heir
    if (termsCost(g, w, side, terms) > Math.min(100, have - 4)) { terms.take.pop(); delete terms.give[p] }
  }
  const left = Math.min(100, have - 4) - termsCost(g, w, side, terms)
  if (left > 12 && lose.gold > 20) terms.gold = Math.round(Math.min(lose.gold, (left - 2) / 12 * Math.max(8, lose.inc.in * 6)))
  return terms
}
const hashy = n => Math.imul(n, 2654435761) >>> 8

function settlePeace(g, w, side) {
  const sign = side === 'att' ? 1 : -1, score = warScore(g, w) * sign, other = side === 'att' ? 'def' : 'att', me = g.civs[w[side][0]], foe = w[other][0], months = g.month - w.month
  if (score >= 8 && (months > 5 || score > 60)) {
    const terms = demands(g, w, side), cost = termsCost(g, w, side, terms), enough = terms.vassal || w.goal < 0 || (side === 'def' ? terms.take.length > 0 || terms.gold : terms.take.includes(w.goal))
    // stop when we have what we came for, when it cannot get better, or when the war drags on
    if ((enough && (cost > 45 || score > 75 || months > 16) || months > 48 || score > 96) && (cost > 0 || months > 40)) {
      if (foe === g.player) { ask(g, me.id, 'peace', { war: w.id, side, terms }, `${me.name} offers peace, on its terms.`, 30); return }
      if (wouldSign(g, w, side, terms).yes) return signPeace(g, w, side, terms)
    }
  }
  const ruin = me.loans > 9 && me.inc.net < 0 && months > 5 && score < 25 && score > -30
  if (months > 26 && Math.abs(score) < 18 || months > 70 || ruin) {   // nobody is getting anywhere, or the money is gone
    if (foe === g.player) { if (g.dice.chance(.25)) ask(g, me.id, 'peace', { war: w.id, side, terms: {} }, `${me.name} is tired of this war and offers to stop where it started.`, 30) } else if (me.tired > 22 && g.civs[foe].tired > 22 || months > 70 || ruin && (score >= 0 || g.civs[foe].loans > 4 || g.dice.chance(.2))) signPeace(g, w, side, {})
    return
  }
  if (score < -35 && foe === g.player && g.dice.chance(.18)) {     // beaten by the player: offer what they fight for
    const terms = demands(g, w, other)
    if (terms.vassal || terms.take?.length || terms.gold) ask(g, me.id, 'offer', { war: w.id, side: other, terms }, `${me.name} asks for peace and offers to pay for it.`, 30)
  }
}

// ---------- orders for the armies ----------
/** Everything an army can reach within `limit` kilometres of easy ground: node → [cost, came from]. */
function reach(g, a, limit, sea) {
  const w = g.w, out = new Map([[a.at, [0, -1]]]), heap = new Heap(), ok = new Map()
  const enter = n => {
    const key = n >= w.P ? -1 - (w.deep[n - w.P] ? 1 : 0) : (g.owner[n] + 2) * 2000 + g.ctrl[n] + 1
    let v = ok.get(key)
    if (v === undefined) ok.set(key, v = mayEnter(g, a.civ, n))
    return v
  }
  heap.push(0, a.at)
  while (heap.size) {
    const [c, n] = heap.pop()
    if (c > out.get(n)[0] || c > limit) continue
    for (const e of w.way[n]) {
      if (e.kind >= 2 && !sea || !enter(e.to)) continue
      const t = c + e.km * (e.kind === 2 ? 1.6 : e.kind === 3 ? .45 : 1 + (e.to < w.P ? SLOW[w.terrain[e.to]] : 0)), old = out.get(e.to)
      if (!old || t < old[0]) { out.set(e.to, [t, n]); heap.push(t, e.to) }
    }
  }
  return out
}
const pathTo = (tree, n) => { const out = []; for (let k = n; tree.get(k)[1] !== -1; k = tree.get(k)[1]) out.push(k); return out.reverse() }
const punch = (g, a) => menOf(a) * (.35 + .65 * a.mor) * (1 + (g.civs[a.civ].tech?.[2] || 0) * .09) * (1 + a.regs[2] / Math.max(4, regsOf(a)) * .5)

export function command(g, c) {
  const list = (g.byCiv.get(c.id) || []).filter(a => g.armies.has(a.id) && !a.fight && a.state !== 'flee' && (c.id !== g.player || a.auto))
  if (!list.length) return
  const war = isAtWar(g, c.id)
  if (!war) return garrison(g, c, list)
  const taken = new Map()                                          // where our other armies are already going
  for (const a of g.byCiv.get(c.id)) { const goal = a.path.length ? a.path.at(-1) : a.at; taken.set(goal, (taken.get(goal) || 0) + menOf(a)) }
  const goals = new Set(warsOf(g, c.id).map(w => w.goal))
  for (const a of list) {
    const size = menOf(a), full = regsOf(a) * 1000, might = punch(g, a), here = a.at < g.w.P
    const worn = a.mor < .45 * moraleCap(g, a) || size < full * .4
    const hold = here ? g.ctrl[a.at] : -1, sieging = here && hold >= 0 && atWar(g, c.id, hold) && size >= siegeNeed(g, a.at)
    const tree = reach(g, a, worn ? 700 : 1500, false)
    let danger = 0
    for (const [n, [cost]] of tree) if (cost < 420) for (const e of armiesAt(g, n)) if (e.civ !== c.id && atWar(g, e.civ, c.id)) danger += punch(g, e)
    let friend = might
    for (const [n, [cost]] of tree) if (cost < 420) for (const e of armiesAt(g, n)) if (e !== a && (e.civ === c.id || friends(g, e.civ, c.id))) friend += punch(g, e) * .7
    if (sieging && danger < friend * 1.25 && !worn) continue
    let best = -1, top = -Infinity
    for (const [n, [cost]] of tree) {
      if (n >= g.w.P || n === a.at && !here) continue
      let foe = 0, foeMen = 0
      for (const e of armiesAt(g, n)) if (atWar(g, e.civ, c.id)) { foe += punch(g, e); foeMen += menOf(e) }
      const k = g.ctrl[n], enemy = k >= 0 && k !== c.id && atWar(g, c.id, k), home = g.owner[n] === c.id
      let s
      if (worn || danger > friend * 1.5) s = k === c.id && !foe ? 40 - cost / 14 + (g.fort[n] ? 6 : 0) + (n === c.cap ? 4 : 0) : -Infinity     // fall back and refill
      else if (foe) s = foe < friend * .82 ? 34 + Math.min(20, foeMen / 1500) + (home ? 22 : 0) - cost / 13 : -Infinity
      else if (enemy && size >= siegeNeed(g, n)) s = 26 + valueOf(g, n) * .8 + (goals.has(n) ? 26 : 0) + (home ? 30 : 0) + (n === g.civs[g.owner[n]]?.cap ? 10 : 0) - g.fort[n] * 5 - cost / 11 - (n !== a.at && taken.get(n) ? 22 : 0) - (k === REBELS ? 6 : 0)
      else continue
      if (n === a.at) s += 6
      if (s > top) { top = s; best = n }
    }
    if (best >= 0 && best !== a.at && top > -40) { const path = pathTo(tree, best); if (path.length && path.at(-1) !== a.path.at(-1)) { march(g, a, path); taken.set(best, (taken.get(best) || 0) + size) } continue }
    if (best === a.at) { if (a.path.length) march(g, a, []); continue }
    if (a.path.length) continue
    // too small for any siege: walk to a bigger army of ours; nothing in reach: go by sea
    let mate = null, near = Infinity
    for (const b of g.byCiv.get(c.id)) if (b !== a && menOf(b) >= size && tree.has(b.at) && tree.get(b.at)[0] < near) { near = tree.get(b.at)[0]; mate = b }
    if (mate && mate.at !== a.at && size < 12000) march(g, a, pathTo(tree, mate.at))
    else if (!worn && size > 3500 && c.ships > 0 && g.dice.chance(.3)) byWater(g, c, a, goals, taken)
  }
  tidy(g, c, list)
}
function byWater(g, c, a, goals, taken) {
  const tree = reach(g, a, 5200, true)
  let best = -1, top = -Infinity
  for (const [n, [cost]] of tree) {
    if (n >= g.w.P || !g.w.shore[n].length) continue
    const k = g.ctrl[n]
    if (k <= 0 || k === c.id || !atWar(g, c.id, k) || menOf(a) < siegeNeed(g, n) * 1.3) continue
    let foe = 0
    for (const e of armiesAt(g, n)) if (atWar(g, e.civ, c.id)) foe += punch(g, e)
    if (foe > punch(g, a) * .6) continue
    const s = 20 + valueOf(g, n) + (goals.has(n) ? 40 : 0) - g.fort[n] * 7 - cost / 90 - (taken.get(n) ? 5 : 0)
    if (s > top) { top = s; best = n }
  }
  if (best >= 0) march(g, a, pathTo(tree, best))
}
/** Armies of ours in the same place become one, up to what the ground can feed. */
function tidy(g, c, list) {
  for (const a of list) {
    if (!g.armies.has(a.id) || a.path.length) continue
    const same = armiesAt(g, a.at).filter(b => b !== a && b.civ === c.id && !b.fight && b.state === 'idle' && !b.path.length)
    if (same.length && regsOf(a) + same.reduce((t, b) => t + regsOf(b), 0) < 26 + c.tech[2] * 4) act(g, c, 'merge', a)
    if (!a.gen && regsOf(a) >= 7 && c.gold > 90 && g.dice.chance(.2)) act(g, c, 'general', a)
  }
}
function garrison(g, c, list) {                                   // at peace: come home, stand together, watch the likely border
  tidy(g, c, list)
  const watch = c.scheme && g.owner[c.scheme.p] === c.scheme.b ? c.land.find(p => g.w.near[p].includes(c.scheme.p)) : undefined
  for (const a of list) {
    if (!g.armies.has(a.id) || a.path.length) continue
    const home = a.at < g.w.P && g.owner[a.at] === c.id
    const rebels = c.land.find(p => g.ctrl[p] === REBELS || armiesAt(g, p).some(e => e.civ === REBELS))
    if (rebels !== undefined && menOf(a) > 1500) { if (a.at !== rebels) act(g, c, 'move', a, rebels); continue }
    if (!home) { act(g, c, 'move', a, c.cap); continue }
    if (watch !== undefined && a.at !== watch && regsOf(a) >= 3) { act(g, c, 'move', a, watch); continue }
    if (regsOf(a) < 4 && g.dice.chance(.3)) { const b = list.find(x => x !== a && g.armies.has(x.id) && regsOf(x) >= regsOf(a) && x.at !== a.at && g.owner[x.at] === c.id); if (b) act(g, c, 'move', a, b.at) }
  }
}

/** The player's asks that nobody answered are taken as a no. */
export function stale(g) { for (const a of [...g.asks]) if (g.day > a.until) g.asks.splice(g.asks.indexOf(a), 1) }
export { INVEST, foeAdd, payOf, sideOf }
