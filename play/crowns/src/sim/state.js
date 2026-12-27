// The state of a game and the few functions that may change who owns, holds or befriends what.
import { clamp } from '../core/util.js'
import { BUILDINGS, GOVS } from './rules.js'

export const TIE = { ally: 1, pact: 2, nap: 4, access: 8, guard: 16 }   // ally, pact, nap run both ways; access and guard are "a gives b"
export const REBELS = 0

export function blank(w, factions) {
  const P = w.P, N = factions + 1 + 90                                  // room for ninety breakaway states
  const g = {
    w, N, day: 0, month: 0, date: null, player: 0, level: 1, log: [], logSeq: 0, asks: [],
    owner: new Int16Array(P), ctrl: new Int16Array(P), pop: new Float32Array(P), eco: new Float32Array(P), taxe: new Float32Array(P), mpl: new Float32Array(P).fill(1),
    fort: new Uint8Array(P), unrest: new Float32Array(P), scar: new Float32Array(P), auto: new Float32Array(P), siege: new Float32Array(P), siegeBy: new Int16Array(P).fill(-1), held: new Int16Array(P),
    has: new Uint8Array(P * BUILDINGS.length), cores: Array.from({ length: P }, () => []), pname: [...w.name], plon: Float32Array.from(w.lon.subarray(0, P)), plat: Float32Array.from(w.lat.subarray(0, P)),
    rel: new Float32Array(N * N), ties: new Uint8Array(N * N), foe: new Uint8Array(N * N), truce: new Int32Array(N * N),
    civs: [], armies: new Map(), armySeq: 1, wars: [], warSeq: 1, battles: [], jobs: [], settle: [], sky: null, leaders: {}, stats: [], houses: null,
  }
  g.civs[0] = { ...makeCiv(0, 'Rebels', 0, '5a5148', 'C', 0), alive: false }
  g.army = (civ, at, men) => addArmy(g, civ, at, men)
  return g
}

export function makeCiv(id, name, sign, col, gov, cap) {
  return {
    id, name, sign, col, gov, cap, seat: cap, alive: true, land: [], gold: 50, men: 0, menMax: 0, res: 0, leg: 15, dip: 20, stab: 60, tired: 0, ae: 0, loans: 0,
    tech: [0, 0, 0, 0], branch: -1, laws: [1, 0, 1, 1, 1], lawDay: -9999, tax: 1, pay: 2, seats: [null, null, null, null], lord: 0, vassals: [], liberty: 20, rivals: [], claims: {}, legacies: [0, 0, 0, 0, 0],
    ships: 0, ruler: null, m: {}, why: [], inc: null, room: 5, regs: 0, over: 1, warScore: 0, bold: .5, missions: [], done: 0, prestige: 0, wins: 0, losses: 0, best: 0, flags: {},
  }
}

export function setOwner(g, p, to) {
  const from = g.owner[p]
  if (from === to) return
  if (from > 0) { const c = g.civs[from]; c.land = c.land.filter(x => x !== p) }
  g.owner[p] = to; g.ctrl[p] = to; g.siege[p] = 0; g.siegeBy[p] = -1; g.held[p] = 0
  if (to > 0) g.civs[to].land.push(p)
  g.mapDirty = true
}

// ---------- ties ----------
export const has = (g, a, b, t) => (g.ties[a * g.N + b] & t) !== 0
export function tie(g, a, b, t, on) {
  const both = t === TIE.ally || t === TIE.pact || t === TIE.nap
  for (const [x, y] of both ? [[a, b], [b, a]] : [[a, b]]) { const i = x * g.N + y; g.ties[i] = on ? g.ties[i] | t : g.ties[i] & ~t }
}
export const atWar = (g, a, b) => a !== b && a >= 0 && b >= 0 && (a === REBELS || b === REBELS || g.foe[a * g.N + b] > 0)
export function foeAdd(g, a, b, n) { if (a && b && a !== b) { g.foe[a * g.N + b] += n; g.foe[b * g.N + a] += n } }
export const truceLeft = (g, a, b) => Math.max(0, g.truce[a * g.N + b] - g.month)
export function setTruce(g, a, b, months) { g.truce[a * g.N + b] = g.truce[b * g.N + a] = g.month + months }
export const top = (g, id) => { let k = id, n = 0; while (g.civs[k]?.lord && n++ < 5) k = g.civs[k].lord; return k }
export const warsOf = (g, id) => g.wars.filter(w => w.att.includes(id) || w.def.includes(id))
export const isAtWar = (g, id) => g.wars.some(w => w.att.includes(id) || w.def.includes(id))
/** Same side of some war, or lord and vassal: they may stand on each other's land and fight together. */
export function friends(g, a, b) {
  if (a === b) return true
  if (a <= 0 || b <= 0) return false
  if (g.civs[a].lord === b || g.civs[b].lord === a || g.civs[a].lord && g.civs[a].lord === g.civs[b].lord) return true
  return g.wars.some(w => w.att.includes(a) && w.att.includes(b) || w.def.includes(a) && w.def.includes(b))
}

// ---------- armies ----------
export function addArmy(g, civ, at, regs) {
  const id = g.armySeq++
  const a = { id, civ, at, regs: [...regs], men: regs.map(r => r * 1000), mor: 1, path: [], left: 0, full: 0, state: 'idle', gen: null, no: 0, still: 0, auto: false }
  const c = g.civs[civ]
  a.no = (c.armyNo = (c.armyNo || 0) + 1)
  g.armies.set(id, a)
  return a
}
export const menOf = a => a.men[0] + a.men[1] + a.men[2]
export const regsOf = a => a.regs[0] + a.regs[1] + a.regs[2]
const nth = n => n + (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th')
export const armyName = (g, a) => a.civ === REBELS ? 'Rebels' : `${nth(a.no)} Army`
export const armiesAt = (g, node) => g.at?.get(node) || []
export function indexArmies(g) {
  const at = new Map()
  for (const a of g.armies.values()) { const l = at.get(a.at); if (l) l.push(a); else at.set(a.at, [a]) }
  g.at = at
  return at
}

// ---------- news ----------
/** kind: war, peace, battle, siege, build, tech, money, event, people, sky. weight 2 = tell the player even when it is about others. */
export function news(g, kind, text, { p = -1, who = [], weight = 0 } = {}) {
  const mine = who.includes(g.player)
  g.log.push({ n: ++g.logSeq, day: g.day, date: { ...g.date }, kind, text, p, who, weight, mine })
  if (g.log.length > 400) g.log.splice(0, 100)
}
export const say = (g, id) => g.civs[id].name

// ---------- a state dies or is born ----------
export function endCiv(g, id, by) {
  const c = g.civs[id]
  if (!c.alive) return
  c.alive = false
  for (const v of c.vassals) g.civs[v].lord = 0
  c.vassals = []
  if (c.lord) { const l = g.civs[c.lord]; l.vassals = l.vassals.filter(x => x !== id); c.lord = 0 }
  for (const a of [...g.armies.values()]) if (a.civ === id) g.armies.delete(a.id)
  for (let k = 0; k < g.N; k++) { g.ties[id * g.N + k] = g.ties[k * g.N + id] = 0 }
  for (const w of [...g.wars]) {
    for (const [side, other] of [['att', 'def'], ['def', 'att']]) if (w[side].includes(id)) { w[side] = w[side].filter(x => x !== id); for (const o of w[other]) foeAdd(g, id, o, -1) }
    if (!w.att.length || !w.def.length) g.wars.splice(g.wars.indexOf(w), 1)
  }
  g.jobs = g.jobs.filter(j => j.civ !== id); g.settle = g.settle.filter(j => j.civ !== id)
  news(g, 'war', by ? `${c.name} is no more. ${g.civs[by].name} took the last of it.` : `${c.name} is no more.`, { p: c.cap, who: [id, by || 0], weight: 2 })
  g.mapDirty = true
}
export function bornCiv(g, name, p, col, like) {
  let id = g.civs.findIndex((c, i) => i && c && !c.alive && !c.land.length && c.name === name)
  if (id < 0) { id = g.civs.length; if (id >= g.N) return 0 }
  const from = g.civs[like], sign = g.dice.int(0, 11)
  const c = makeCiv(id, name, from ? sign : 0, col, from?.gov === 'E' ? 'M' : from?.gov || 'M', p)
  c.byLot = true; c.tech = [...(from?.tech || [0, 0, 0, 0])]; c.bold = .2 + g.dice.next() * .5; c.gold = 60; c.born = g.date.y
  g.civs[id] = c
  for (let k = 0; k < g.N; k++) { g.rel[id * g.N + k] = g.rel[k * g.N + id] = 0; g.foe[id * g.N + k] = g.foe[k * g.N + id] = 0; g.ties[id * g.N + k] = g.ties[k * g.N + id] = 0; g.truce[id * g.N + k] = g.truce[k * g.N + id] = 0 }
  return id
}

/** A nation that was gone, or not there yet, stands up again with what its last rulers taught it. */
export function wake(g, id, last) {
  const n = g.civs[id], from = g.civs[last]
  Object.assign(n, { alive: true, asleep: false, lord: 0, vassals: [], gold: 60, stab: 62, tired: 0, ae: 0, loans: 0, branch: -1, prestige: 5, claims: {}, scheme: null, seats: [null, null, null, null], ruler: null, laws: [1, 0, 1, 1, 1], tax: 1, pay: 2, tech: n.tech.map((t, i) => Math.max(t, (from?.tech[i] || 0) - (g.dice.chance(.3) ? 1 : 0))) })
  if (g.date.y > 1800 && 'MSHC'.includes(n.gov) && g.dice.chance(.7)) n.gov = 'R'
  return n
}
/** Nations with a right to this province that could still appear: dead ones, and later ones whose time has come. */
export const lost = (g, p) => g.cores[p].filter(x => x !== g.owner[p] && !g.civs[x].alive && (g.civs[x].from || 0) <= g.date.y)

// ---------- saving: numbers as base64, everything else as JSON ----------
const ARRAYS = { owner: Int16Array, ctrl: Int16Array, pop: Float32Array, eco: Float32Array, taxe: Float32Array, mpl: Float32Array, fort: Uint8Array, unrest: Float32Array, scar: Float32Array, auto: Float32Array, siege: Float32Array, siegeBy: Int16Array, held: Int16Array, has: Uint8Array, plon: Float32Array, plat: Float32Array }
const PAIRS = { rel: Float32Array, ties: Uint8Array, foe: Uint8Array, truce: Int32Array }
const enc = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s) }
const dec = (T, s) => { const r = atob(s), b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return new T(b.buffer) }
const PLAIN = ['N', 'wide', 'day', 'month', 'date', 'player', 'level', 'scen', 'seed', 'end', 'cores', 'pname', 'armySeq', 'wars', 'warSeq', 'battles', 'battleSeq', 'jobs', 'settle', 'log', 'logSeq', 'asks', 'askSeq', 'stats', 'leaders', 'usual', 'seats', 'events', 'eventSeq', 'lastMeet', 'spent', 'napEnd', 'won', 'told']
const LEFT_OUT = ['why', 'm', 'holdsCore', 'coveted']                 // worked out again after loading
export function save(g) {
  const o = { v: 1, dice: g.dice.s, armies: [...g.armies.values()], arrays: {}, pairs: {} }
  for (const k of PLAIN) o[k] = g[k]
  o.civs = g.civs.map(c => { const d = { ...c }; for (const k of LEFT_OUT) delete d[k]; return d })
  for (const k in ARRAYS) o.arrays[k] = enc(g[k])
  for (const k in PAIRS) { const i = [], v = []; g[k].forEach((x, n) => { if (x) { i.push(n); v.push(k === 'rel' ? Math.round(x * 100) / 100 : x) } }); o.pairs[k] = [i, v] }
  return JSON.stringify(o)
}
/** The bare state. `resume` in game.js works out the rest, so nothing derived is ever read from a file. */
export function load(w, text, Dice) {
  const o = JSON.parse(text)
  if (o.v !== 1) throw new Error('This save is from another version of the game.')
  const g = blank(w, o.N - 91)
  for (const k of PLAIN) if (o[k] !== undefined) g[k] = o[k]
  g.civs = o.civs
  for (const k in ARRAYS) g[k] = dec(ARRAYS[k], o.arrays[k])
  for (const k in PAIRS) { g[k] = new PAIRS[k](o.N * o.N); o.pairs[k][0].forEach((n, i) => { g[k][n] = o.pairs[k][1][i] }) }
  g.dice = new Dice(1); g.dice.s = o.dice
  g.armies = new Map(o.armies.map(a => [a.id, a]))
  for (const c of g.civs) { c.m = {}; c.why = [] }
  return g
}
export const govName = c => GOVS[c.gov].name
export { clamp }
