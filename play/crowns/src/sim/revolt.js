// Nations that were swallowed do not forget. A tired or overstretched empire can lose a whole region at once.
import { addArmy, indexArmies, isAtWar, lost, news, setOwner, wake } from './state.js'
import { refresh } from './economy.js'
import { declareRaw } from './war.js'

/** Once a month: each large realm runs a small risk that a nation inside it stands up. */
export function risings(g) {
  for (const c of g.civs) {
    if (!c?.id || !c.alive || c.land.length < 12 || g.dice.next() > riskOf(g, c)) continue
    // who could rise: dead nations that still have at least two provinces' hearts here
    const lands = new Map()
    for (const p of c.land) if (p !== c.cap && g.ctrl[p] === c.id) for (const x of lost(g, p)) { const l = lands.get(x); if (l) l.push(p); else lands.set(x, [p]) }
    const list = [...lands].filter(([, l]) => l.length >= 2 || l.length === 1 && g.pop[l[0]] > 2000)
    if (list.length) rise(g, c, ...g.dice.weigh(list, ([, l]) => l.length * (1 + l.reduce((t, p) => t + g.unrest[p], 0) / l.length)))
  }
}
/** Chance in a month. Size, unhappiness and the age of nations all add to it. */
export function riskOf(g, c) {
  let away = 0                                                     // provinces whose own nation is only asleep
  if (g.date.y > 1770) for (const p of c.land) if (g.cores[p].some(x => x !== c.id && g.civs[x].asleep && !g.civs[x].alive)) away++
  const size = c.over - .85 + Math.max(0, c.land.length - 40) / 160 + Math.min(1.2, away / 60), mood = Math.max(.15, (62 - c.stab) / 24) + c.tired / 40 + c.loans / 20
  return Math.max(0, size) * mood * (g.date.y < 1770 ? .006 : g.date.y < 1990 ? .0125 : .009) * (c.id === g.player ? .6 : 1)
}
export function rise(g, c, id, land) {
  const n = wake(g, id, c.id)
  land.sort((a, b) => g.pop[b] - g.pop[a])
  n.gold += land.length * 12; n.rivals = [c.id]
  for (const p of land) { setOwner(g, p, id); g.auto[p] = 0; g.unrest[p] = 0 }
  n.cap = land.includes(n.seat) ? n.seat : land[0]
  refresh(g, n)
  n.men = n.menMax * .5
  // half of its people's regiments are standing on the first morning
  const regs = Math.max(2, Math.round(n.room * .75)), stacks = Math.min(land.length, Math.max(1, Math.round(regs / 14)))
  for (let k = 0; k < stacks; k++) { const r = Math.max(1, Math.round(regs / stacks)), art = c.tech[2] > 2 ? Math.round(r * .12) : 0, a = addArmy(g, id, land[k], [r - art, 0, art]); a.men = a.men.map(m => m * .85) }
  for (const a of [...g.armies.values()]) if (a.civ === 0 && land.includes(a.at)) a.civ = id
  indexArmies(g)
  c.stab = Math.max(0, c.stab - 6); c.prestige -= 6
  g.rel[id * g.N + c.id] = -60; g.rel[c.id * g.N + id] = -40
  const w = declareRaw(g, [c.id, ...c.vassals], [id], n.cap)
  w.name = `${n.name}’s war of independence`; w.free = true
  news(g, 'people', `${n.name} declares its independence from ${c.name} with ${land.length} province${land.length > 1 ? 's' : ''}.`, { p: n.cap, who: [c.id, id], weight: 2 })
  g.mapDirty = true
  return w
}
export { isAtWar }
