import { readFileSync } from 'node:fs'
import { loadWorld } from '../src/sim/world.js'
import { newGame } from '../src/sim/scenario.js'
import { begin, step } from '../src/sim/game.js'
import y1450 from '../src/data/y1450.js'
import y1914 from '../src/data/y1914.js'
import today from '../src/data/today.js'
import { HOUSES, SHATTERED } from '../src/data/made.js'

export const world = loadWorld(JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url))))
export const SCENARIOS = [y1450, y1914, today, HOUSES, SHATTERED]
export const scenario = id => SCENARIOS.find(s => s.id === id)
export const start = (id, opt = {}) => begin(newGame(world, scenario(id), { seed: 1, ...opt }))
export const days = (g, n) => { for (let i = 0; i < n; i++) step(g); return g }
export const civ = (g, name) => g.civs.find(c => c.name === name)

/** Everything that has to be true on every day of every game. Returns the first thing that is not. */
export function broken(g) {
  for (let p = 0; p < g.w.P; p++) {
    const o = g.owner[p]
    if (o > 0 && !g.civs[o].land.includes(p)) return `${g.pname[p]} is not in the list of ${g.civs[o].name}`
    if (o > 0 && !g.civs[o].alive) return `${g.pname[p]} belongs to ${g.civs[o].name}, which is gone`
    for (const k of ['pop', 'eco', 'taxe', 'unrest']) if (!Number.isFinite(g[k][p]) || g[k][p] < 0) return `${k} of ${g.pname[p]} is ${g[k][p]}`
  }
  for (const c of g.civs) {
    if (!c.id || !c.alive) continue
    for (const p of c.land) if (g.owner[p] !== c.id) return `${c.name} lists ${g.pname[p]}`
    if (c.land.length && g.owner[c.cap] !== c.id) return `the capital of ${c.name} is abroad`
    for (const k of ['gold', 'men', 'stab', 'leg', 'dip', 'tired', 'res']) if (!Number.isFinite(c[k])) return `${k} of ${c.name} is ${c[k]}`
    if (c.lord && !g.civs[c.lord].vassals.includes(c.id)) return `${c.name} has a lord who does not know it`
  }
  for (const a of g.armies.values()) {
    if (!(a.at >= 0 && a.at < g.w.N)) return `army ${a.id} stands nowhere`
    if (!a.men.every(m => m >= 0 && Number.isFinite(m))) return `army ${a.id} has ${a.men} men`
  }
  for (const w of g.wars) for (const x of w.att) if (w.def.includes(x)) return `${g.civs[x].name} fights itself`
  return null
}
