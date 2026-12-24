// One day after another: the order in which everything happens, and how a game ends.
import { Dice, monthDays, sum } from '../core/util.js'
import { B, BUILDINGS, SIGNS } from './rules.js'
import { addArmy, armiesAt, indexArmies, isAtWar, load, menOf, news, setOwner, top } from './state.js'
import { indexCivs, monthly, refresh, refreshAll, valueOf } from './economy.js'
import { answerCall, coalitions, driftOpinions, endPacts, findNeighbours, noteLand, sign } from './diplomacy.js'
import { daily, signPeace, sideOf, supply, warMonth } from './war.js'
import { command, stale, think } from './ai.js'
import { monthlyEvents } from './events.js'
import { missions } from './missions.js'
import { risings } from './revolt.js'

const NB = BUILDINGS.length

/** Everything a fresh game needs before its first day. */
export function begin(g) {
  indexArmies(g); indexCivs(g); findNeighbours(g); driftOpinions(g)
  if (!g.seats) {                                                  // the seat of a sign is the capital of its strongest faction on the first day
    g.seats = SIGNS.map(s => { const c = g.ranking.find(x => x.sign === s.i); return c ? c.cap : -1 })
  }
  g.events ||= []
  if (g.player) missions(g)
  if (!g.stats.length) chart(g)
  return g
}

/** A saved game, ready to go on. */
export function resume(w, text) {
  const g = load(w, text, Dice)
  indexArmies(g); indexCivs(g); findNeighbours(g); noteLand(g); refreshAll(g)
  g.mapDirty = true
  return g
}

export function step(g) {
  g.day++
  const d = g.date
  if (++d.d > monthDays(d.y, d.m)) { d.d = 1; if (++d.m > 12) { d.m = 1; d.y++ } }
  works(g)
  daily(g)
  if (d.d === 1) month(g)
  // governments think on their own day of the month, and generals look at the map every few days
  for (const c of g.civs) {
    if (!c?.id || !c.alive || !c.land.length) continue
    const mine = c.id === g.player
    if (!mine && c.id % 28 + 1 === d.d) think(g, c)
    if ((g.day + c.id) % (isAtWar(g, c.id) ? 4 : 12) === 0) command(g, c)
  }
  if (g.asks.length) stale(g)
}

function month(g) {
  monthly(g)
  supply(g)
  findNeighbours(g)
  driftOpinions(g)
  warMonth(g)
  endPacts(g)
  coalitions(g)
  risings(g)
  monthlyEvents(g)
  if (g.player) missions(g)
  if (g.date.m === 1) chart(g)
  if (g.date.m % 3 === 1) ending(g)
}

/** Builders, recruiters, envoys and settlers: all count in days. */
function works(g) {
  for (const j of [...g.jobs]) {
    if (j.kind === 'core') continue                                // integration counts in months, with the economy
    const c = g.civs[j.civ], here = j.kind === 'claim' || g.owner[j.p] === j.civ
    if (!c.alive || !here) { drop(g.jobs, j); continue }
    if (j.kind !== 'claim' && g.ctrl[j.p] !== j.civ) continue        // no work while the enemy holds the town
    if (--j.left > 0) continue
    drop(g.jobs, j)
    const mine = j.civ === g.player, name = g.pname[j.p]
    if (j.kind === 'build') { g.has[j.p * NB + j.b] = 1; if (mine) news(g, 'build', `${BUILDINGS[j.b].name} finished in ${name}.`, { p: j.p, who: [j.civ] }) }
    else if (j.kind === 'fort') { g.fort[j.p]++; if (mine) news(g, 'build', `New walls stand in ${name}.`, { p: j.p, who: [j.civ] }) }
    else if (j.kind === 'claim') { if (g.owner[j.p] > 0 && g.owner[j.p] !== j.civ) { c.claims[j.p] = 1; if (mine) news(g, 'peace', `Your envoys found a claim on ${name}.`, { p: j.p, who: [j.civ] }) } }
    else if (j.kind === 'recruit') {
      const old = armiesAt(g, j.p).find(a => a.civ === j.civ && !a.fight && a.state === 'idle')
      if (old) for (let i = 0; i < 3; i++) { old.regs[i] += j.regs[i]; old.men[i] += j.regs[i] * 1000 }
      else { const a = addArmy(g, j.civ, j.p, j.regs); a.mor = .5; indexArmies(g) }
      if (mine) news(g, 'build', `${sum(j.regs)} new regiment${sum(j.regs) > 1 ? 's' : ''} in ${name}.`, { p: j.p, who: [j.civ] })
    }
  }
  for (const s of [...g.settle]) {
    if (g.owner[s.p] > 0 || !g.civs[s.civ].alive) { drop(g.settle, s); continue }
    if (--s.left > 0) continue
    drop(g.settle, s)
    const c = g.civs[s.civ]
    setOwner(g, s.p, s.civ)
    g.cores[s.p] = [s.civ]; g.auto[s.p] = 0; g.unrest[s.p] = 0; g.pop[s.p] = Math.max(6, g.pop[s.p] * 1.15); g.taxe[s.p] = .45
    refresh(g, c)
    news(g, 'people', `${c.name} settles ${g.pname[s.p]}.`, { p: s.p, who: [s.civ] })
  }
}
const drop = (list, x) => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1) }

/** Once a year: the numbers behind the history charts. */
function chart(g) {
  const row = c => [c.id, Math.round(c.score), c.land.length, Math.round(sum(c.land, p => g.pop[p])), Math.round((c.inc?.in || 0) * 10) / 10, Math.round(c.power)]
  const list = g.ranking.filter(c => c.alive).slice(0, 12), me = g.civs[g.player]
  if (g.player && me.alive && !list.includes(me)) list.push(me)
  g.stats.push({ y: g.date.y, n: g.civs.filter(c => c?.id && c.alive).length, rows: list.map(row) })
}

// ---------- endings ----------
export const heldSeats = (g, id) => g.seats.map(p => p >= 0 && g.owner[p] > 0 && top(g, g.owner[p]) === id)
export function peopleShare(g, id) {
  let all = 0, mine = 0
  for (let p = 0; p < g.w.P; p++) { all += g.pop[p]; if (g.owner[p] > 0 && top(g, g.owner[p]) === id) mine += g.pop[p] }
  return mine / all
}
function ending(g) {
  if (g.won) return
  const win = (c, how) => { g.won = { id: c.id, how, date: { ...g.date } }; news(g, 'event', `${c.name} wins: ${how}.`, { p: c.cap, who: [c.id], weight: 2 }) }
  // only a player can win early; the computer's empires have to last until the final day
  const c = g.civs[g.player]
  if (g.player && c.alive && !c.lord) {
    if (heldSeats(g, c.id).every((x, i) => x || g.seats[i] < 0)) return win(c, 'the seats of all twelve signs answer to it')
    if (peopleShare(g, c.id) >= .4) return win(c, 'four out of ten people on Earth live under its laws')
  }
  if (g.date.y >= g.end) win(g.ranking.find(c => c.alive), `it leads the world in ${g.date.y}`)
}

/** The player's answer to a letter. */
export function reply(g, letter, yes) {
  const i = g.asks.indexOf(letter)
  if (i < 0) return
  g.asks.splice(i, 1)
  const { from, kind, data } = letter, me = g.player
  if (!g.civs[from].alive) return
  if (kind === 'ally' || kind === 'pact' || kind === 'nap') { if (yes) sign(g, kind, from, me); else g.rel[from * g.N + me] -= 5; return }
  const w = g.wars.find(x => x.id === data.war)
  if (!w) return
  if (kind === 'arms') answerCall(g, w, me, data.side, from, yes)
  if ((kind === 'peace' || kind === 'offer') && yes && sideOf(w, me)) signPeace(g, w, data.side, data.terms)
}
export { B, menOf, valueOf }
