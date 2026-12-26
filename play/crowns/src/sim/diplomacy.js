// Who likes whom, and everything two governments can sign.
import { clamp } from '../core/util.js'
import { R, aspectOf } from './rules.js'
import { TIE, armiesAt, atWar, foeAdd, has, isAtWar, menOf, news, say, setOwner, setTruce, tie, truceLeft, warsOf } from './state.js'
import { valueOf } from './economy.js'
import { declareRaw, joinWar, leaveWar, sideOf, tidyAfter } from './war.js'

// ---------- neighbours ----------
/** g.next[id] = the factions that touch it by land; g.over[id] = those that share a sea with it. Rebuilt once a month. */
export function findNeighbours(g) {
  const land = Array.from({ length: g.N }, () => new Set()), sea = Array.from({ length: g.N }, () => new Set())
  const coast = new Map()
  for (let p = 0; p < g.w.P; p++) {
    const o = g.owner[p]
    if (o <= 0) continue
    for (const q of g.w.near[p]) if (g.owner[q] > 0 && g.owner[q] !== o) land[o].add(g.owner[q])
    for (const s of g.w.shore[p]) { let l = coast.get(s); if (!l) coast.set(s, l = new Set()); l.add(o) }
  }
  for (const l of coast.values()) for (const a of l) for (const b of l) if (a !== b && !land[a].has(b)) sea[a].add(b)
  g.next = land; g.over = sea
}
export const close = (g, a, b) => g.next[a].has(b) ? 2 : g.over[a].has(b) ? 1 : 0

// ---------- opinion ----------
/** What a thinks of b, from −100 to 100, with every reason. */
export function opinion(g, a, b, why = null) {
  const A = g.civs[a], C = g.civs[b], s = aspectOf(A.sign, C.sign)
  let t = 0
  const add = (n, text) => { if (Math.round(n)) { t += n; if (why) why.push([text, Math.round(n)]) } }
  add(s.op, `${s.name}: ${s.plain}`)
  add(g.rel[a * g.N + b], 'What has passed between us')
  add(A.gov === C.gov ? 6 : 0, 'Same kind of government')
  if (has(g, a, b, TIE.ally)) add(25, 'Allies')
  if (has(g, a, b, TIE.pact)) add(12, 'Defence pact')
  if (A.lord === b) add(-10 + (C.m.vassal || 0) * 20, 'They rule over us')
  if (C.lord === a) add(12, 'Our vassal')
  if (A.rivals.includes(b)) add(-35, 'Our rival')
  if (C.rivals.includes(a)) add(-25, 'They call us a rival')
  const near = g.next ? close(g, a, b) : 1
  if (C.ae > 5) add(-C.ae * [.15, .4, .8][near], 'They grab too much land')
  if (A.holdsCore?.has(b)) add(-22, 'They hold land that is ours')
  if (C.coveted?.has(a)) add(-14, 'They have claims on our land')
  if (g.foe[a * g.N + b] > 0) add(-45, 'At war')
  return clamp(t, -100, 100)
}

/** Monthly: old quarrels fade, and everyone notes who sits on whose land. */
export function driftOpinions(g) {
  const N = g.N, n = g.civs.length
  for (let a = 1; a < n; a++) if (g.civs[a].alive) for (let b = 1; b < n; b++) { const i = a * N + b, r = g.rel[i]; if (r) g.rel[i] = Math.abs(r) < .3 ? 0 : r - Math.sign(r) * (.12 + Math.abs(r) * .004) }
  noteLand(g)
}
export function noteLand(g) {
  for (const c of g.civs) if (c?.id && c.alive) { c.holdsCore = new Set(); c.coveted = new Set() }
  for (let p = 0; p < g.w.P; p++) { const o = g.owner[p]; if (o > 0) for (const x of g.cores[p]) if (x !== o && g.civs[x]?.alive) g.civs[x].holdsCore.add(o) }
  for (const c of g.civs) if (c?.id && c.alive) for (const p in c.claims) { const o = g.owner[p]; if (o > 0 && o !== c.id) c.coveted.add(o); else if (o === c.id) delete c.claims[p] }
}

export const strength = (g, id) => { const c = g.civs[id]; return Math.max(1, c.power) }
/** Everyone who would stand with `id` if it were attacked. */
export function defenders(g, id, by = 0) {
  const out = new Set([id]), c = g.civs[id]
  if (c.lord && c.lord !== by) out.add(c.lord)
  for (const v of c.vassals) out.add(v)
  for (let k = 1; k < g.civs.length; k++) if (k !== by && g.civs[k].alive && (has(g, id, k, TIE.ally) || has(g, id, k, TIE.pact) || has(g, k, id, TIE.guard))) out.add(k)
  out.delete(by)
  return out
}
export function comrades(g, id, against) {                        // who would come along on an attack
  const out = new Set([id]), c = g.civs[id]
  for (const v of c.vassals) out.add(v)
  for (let k = 1; k < g.civs.length; k++) if (g.civs[k].alive && has(g, id, k, TIE.ally) && !has(g, k, against, TIE.ally) && !truceLeft(g, k, against) && !g.civs[k].lord) out.add(k)
  return out
}

// ---------- offers: score says how much they want it; at 0 or more they say yes ----------
const REASONS = {
  ally(g, a, b, why) {                                            // would b become a's ally?
    const A = g.civs[a], C = g.civs[b], like = opinion(g, b, a)
    why.push(['They like us', Math.round(like * .8)], ['Being cautious', -25])
    const r = strength(g, a) / strength(g, b)
    why.push([r > 1 ? 'We are strong' : 'We are small', Math.round(clamp(Math.log2(r) * 9, -30, 20))])
    const foes = C.rivals.filter(x => A.rivals.includes(x)).length
    if (foes) why.push(['We share a rival', 15 * foes])
    const n = countAllies(g, b)
    if (n) why.push(['They already have allies', -9 * n])
    const m = countAllies(g, a)
    if (m > 2) why.push(['We already have many allies', -8 * (m - 2)])
    if (!close(g, a, b)) why.push(['Too far away', -22])
    if (C.lord || A.lord) why.push(['A vassal cannot sign this', -200])
  },
  pact(g, a, b, why) {
    REASONS.ally(g, a, b, why)
    why.push(['Only for defence', 12])
  },
  nap(g, a, b, why) {
    const like = opinion(g, b, a), A = g.civs[a], C = g.civs[b]
    why.push(['They like us', Math.round(like * .5)], ['A quiet border helps', 8])
    if (C.coveted?.has(a) || Object.keys(C.claims).some(p => g.owner[p] === a)) why.push(['They want our land', -30])
    if (isAtWar(g, b)) why.push(['They have a war already', 12])
    if (strength(g, a) > strength(g, b) * 1.4) why.push(['We are strong', 14])
    if (C.rivals.includes(a) || A.rivals.includes(b)) why.push(['Rivals', -40])
  },
  access(g, a, b, why) {
    why.push(['They like us', Math.round(opinion(g, b, a) * .6)], ['Strange soldiers on the road', -12])
    if (warsOf(g, b).length) why.push(['They have a war of their own', -5])
  },
  vassal(g, a, b, why) {
    const A = g.civs[a], C = g.civs[b], r = strength(g, a) / strength(g, b)
    why.push(['They like us', Math.round(opinion(g, b, a) * .7)], ['They would rather be free', -85], ['We are much stronger', Math.round(clamp((r - 3) * 7, -40, 45))])
    if (C.land.length > 3) why.push(['They are not small', -(C.land.length - 3) * 9])
    if (A.gov === 'E') why.push(['We are an empire', 10])
    if (C.lord || C.vassals.length) why.push(['Not free to choose', -200])
    if (isAtWar(g, b) && !isAtWar(g, a)) why.push(['They need help', 15])
    if (!close(g, a, b)) why.push(['Too far away', -40])
  },
}
export const countAllies = (g, id) => { let n = 0; for (let k = 1; k < g.civs.length; k++) if (has(g, id, k, TIE.ally)) n++; return n }
export function wants(g, kind, a, b) {
  const why = []
  REASONS[kind](g, a, b, why)
  if (atWar(g, a, b)) why.push(['At war with us', -500])
  return { score: why.reduce((t, x) => t + x[1], 0), why }
}

// ---------- signing ----------
export function sign(g, kind, a, b) {
  const A = g.civs[a], C = g.civs[b], N = g.N
  if (kind === 'ally') { tie(g, a, b, TIE.ally, true); tie(g, a, b, TIE.pact, false); bump(g, a, b, 12) } else if (kind === 'pact') { tie(g, a, b, TIE.pact, true); bump(g, a, b, 8) } else if (kind === 'nap') { tie(g, a, b, TIE.nap, true); g.napEnd ||= {}; g.napEnd[Math.min(a, b) * N + Math.max(a, b)] = g.month + 120 } else if (kind === 'access') tie(g, b, a, TIE.access, true)
  else if (kind === 'vassal') { C.lord = a; A.vassals.push(b); C.liberty = 25; bump(g, a, b, 15); A.prestige += 5 }
  const text = { ally: 'are now allies', pact: 'promise to defend each other', nap: 'promise not to fight for ten years', access: '', vassal: '' }[kind]
  news(g, 'peace', kind === 'access' ? `${C.name} lets ${A.name}’s armies through.` : kind === 'vassal' ? `${C.name} becomes a vassal of ${A.name}.` : `${A.name} and ${C.name} ${text}.`, { p: C.cap, who: [a, b], weight: kind === 'vassal' ? 1 : 0 })
}
export const bump = (g, a, b, n) => { g.rel[a * g.N + b] = clamp(g.rel[a * g.N + b] + n, -100, 100); g.rel[b * g.N + a] = clamp(g.rel[b * g.N + a] + n, -100, 100) }
export function breakTie(g, a, b, kind) {
  const t = TIE[kind]
  if (kind === 'access') tie(g, a, b, t, false); else tie(g, a, b, t, false)
  if (kind === 'ally' || kind === 'pact') g.rel[b * g.N + a] -= 25
  if (kind === 'nap') g.rel[b * g.N + a] -= 15
  news(g, 'peace', `${say(g, a)} ends its ${{ ally: 'alliance', pact: 'defence pact', nap: 'non-aggression pact', guard: 'guarantee', access: 'free passage' }[kind]} with ${say(g, b)}.`, { p: g.civs[b].cap, who: [a, b] })
}
export function endPacts(g) {                                     // ten years are over
  for (const k in g.napEnd || {}) if (g.napEnd[k] <= g.month) { const a = Math.floor(k / g.N), b = k % g.N; tie(g, a, b, TIE.nap, false); delete g.napEnd[k] }
}

// ---------- starting a war ----------
/** What an attack would cost, in plain points, before anyone marches. */
export function warPrice(g, a, b, goal) {
  const A = g.civs[a], claim = goal >= 0 && (A.claims[goal] || g.cores[goal].includes(a))
  return { claim, stab: claim ? 0 : 14, ae: claim ? 3 : 12, broken: truceLeft(g, a, b) > 0 ? 25 : 0 }
}
export function declare(g, a, b, goal = -1) {
  const cost = warPrice(g, a, b, goal), A = g.civs[a], target = g.civs[b].lord && g.civs[b].lord !== a ? g.civs[b].lord : b
  A.stab = clamp(A.stab - cost.stab - cost.broken, 0, 100); A.ae = Math.min(100, A.ae + cost.ae)
  if (cost.broken) A.prestige -= 15
  const att = [a, ...A.vassals], def = [target, ...g.civs[target].vassals.filter(v => v !== a)]
  const w = declareRaw(g, att, def, goal)
  for (const d of def) g.rel[d * g.N + a] -= 40
  for (let k = 1; k < g.civs.length; k++) if (g.civs[k].alive && g.next?.[b].has(k) && !cost.claim) g.rel[k * g.N + a] -= 6
  news(g, 'war', `${A.name} declares war on ${say(g, target)}${goal >= 0 ? ` over ${g.pname[goal]}` : ''}.`, { p: goal >= 0 ? goal : g.civs[target].cap, who: [a, target], weight: A.rank < 12 || g.civs[target].rank < 12 ? 2 : 1 })
  // calls to arms: the attacked side first
  for (const id of defenders(g, target, a)) if (!sideOf(w, id)) call(g, w, id, 'def', target)
  for (const id of comrades(g, a, target)) if (!sideOf(w, id)) call(g, w, id, 'att', a)
  return w
}
function call(g, w, id, side, friend) {
  const c = g.civs[id]
  if (w[side === 'def' ? 'att' : 'def'].some(x => c.lord === x || g.civs[x].lord === id)) return
  if (id === g.player) { ask(g, friend, 'arms', { war: w.id, side }, `${say(g, friend)} asks you to join the war against ${say(g, w[side === 'def' ? 'att' : 'def'][0])}.`); return }
  const enemy = w[side === 'def' ? 'att' : 'def'][0], like = opinion(g, id, friend), dread = strength(g, enemy) / strength(g, id)
  const heart = like + (side === 'def' ? 25 : -15) - c.tired * .5 - Math.max(0, dread - 2) * 6 - (isAtWar(g, id) ? 30 : 0) - Math.max(0, opinion(g, id, enemy)) * .5 + g.dice.next() * 20
  answerCall(g, w, id, side, friend, heart > 10)
}
export function answerCall(g, w, id, side, friend, yes) {
  if (!g.wars.includes(w) || sideOf(w, id)) return
  if (yes) {
    joinWar(g, w, id, side)
    for (const v of g.civs[id].vassals) joinWar(g, w, v, side)
    bump(g, id, friend, 10)
    news(g, 'war', `${say(g, id)} joins the war on the side of ${say(g, friend)}.`, { p: g.civs[id].cap, who: [id, friend, ...w.att.slice(0, 1), ...w.def.slice(0, 1)] })
  } else {
    if (has(g, id, friend, TIE.ally)) tie(g, id, friend, TIE.ally, false)
    if (has(g, id, friend, TIE.pact)) tie(g, id, friend, TIE.pact, false)
    tie(g, id, friend, TIE.guard, false)
    g.rel[friend * g.N + id] -= 35; g.civs[id].prestige -= 6
    news(g, 'war', `${say(g, id)} leaves ${say(g, friend)} to fight alone.`, { p: g.civs[id].cap, who: [id, friend] })
  }
}
/** A side member goes home early. The others remember it. */
export function walkOut(g, w, id) {
  const side = sideOf(w, id), other = side === 'att' ? 'def' : 'att', friend = w[side][0]
  for (const x of w[other]) setTruce(g, id, x, 24)
  leaveWar(g, w, id)
  for (const v of g.civs[id].vassals) if (sideOf(w, v)) leaveWar(g, w, v)
  g.rel[friend * g.N + id] -= 40; tie(g, id, friend, TIE.ally, false); g.civs[id].prestige -= 8
  tidyAfter(g, [id])
  news(g, 'peace', `${say(g, id)} walks out of the war.`, { p: g.civs[id].cap, who: [id, friend, w[other][0]] })
}

/** Neighbours who have seen enough: one shared war against whoever took too much. */
export function coalitions(g) {
  for (const c of g.civs) {
    if (!c?.id || !c.alive || c.ae < R.aeLimit || isAtWar(g, c.id) || g.dice.next() > (c.ae - R.aeLimit) / 260) continue
    const angry = [...g.next[c.id], ...g.over[c.id]].filter(k => { const o = g.civs[k]; return o.alive && !o.lord && k !== g.player && !truceLeft(g, k, c.id) && !has(g, k, c.id, TIE.ally) && !isAtWar(g, k) && o.tired < 45 && opinion(g, k, c.id) < -35 })
    if (angry.length < 2) continue
    const might = angry.reduce((t, k) => t + strength(g, k), 0)
    if (might < strength(g, c.id) * 1.15) continue
    angry.sort((x, y) => strength(g, y) - strength(g, x))
    const lead = angry[0], prize = c.land.filter(p => g.w.near[p].some(q => g.owner[q] === lead)).sort((x, y) => valueOf(g, y) - valueOf(g, x))[0] ?? -1
    const w = declareRaw(g, angry.slice(0, 9), [c.id, ...c.vassals], prize)
    w.name = `Coalition against ${c.name}`; w.coalition = true
    c.ae *= .75
    news(g, 'war', `${angry.length > 2 ? angry.length + ' neighbours form a coalition' : say(g, angry[0]) + ' and ' + say(g, angry[1]) + ' unite'} against ${c.name}: it has taken too much land.`, { p: c.cap, who: [c.id, ...angry], weight: 2 })
    for (const id of defenders(g, c.id, lead)) if (!sideOf(w, id)) call(g, w, id, 'def', c.id)
  }
}

// ---------- letters to the player ----------
export function ask(g, from, kind, data, text, days = 45) {
  if (g.asks.some(a => a.from === from && a.kind === kind)) return
  g.asks.push({ id: g.askSeq = (g.askSeq || 0) + 1, from, kind, data, text, until: g.day + days })
}

// ---------- vassals ----------
export function release(g, c, id) {
  const v = g.civs[id]
  v.lord = 0; c.vassals = c.vassals.filter(x => x !== id); bump(g, c.id, id, 20)
  news(g, 'peace', `${c.name} sets ${v.name} free.`, { p: v.cap, who: [c.id, id], weight: 1 })
}
export function absorb(g, c, id) {                                // a loyal vassal becomes part of the realm
  const v = g.civs[id], name = v.name, land = [...v.land]
  for (const a of [...g.armies.values()]) if (a.civ === id) { a.civ = c.id; a.no = c.armyNo = (c.armyNo || 0) + 1 }
  c.gold += Math.max(0, v.gold); c.ships += v.ships
  for (const p of land) { setOwner(g, p, c.id); g.auto[p] = .35; g.unrest[p] = 3; if (!g.cores[p].includes(c.id)) g.cores[p].push(c.id) }
  c.vassals = c.vassals.filter(x => x !== id); v.lord = 0; v.alive = false; v.land = []
  for (const o of c.vassals) g.rel[o * g.N + c.id] -= 15
  news(g, 'peace', `${name} is now part of ${c.name}.`, { p: v.cap, who: [c.id], weight: 1 })
}
export { armiesAt, foeAdd, menOf }
