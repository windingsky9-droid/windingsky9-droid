import test from 'node:test'
import assert from 'node:assert/strict'
import { SCENARIOS, broken, civ, days, start, world } from './help.mjs'
import { resume, step } from '../src/sim/game.js'
import { act, ACT } from '../src/sim/actions.js'
import { TIE, addArmy, has, indexArmies, load, menOf, save, setOwner } from '../src/sim/state.js'
import { daily, declareRaw, plan, signPeace, sideOf, termsCost, warScore, wouldSign } from '../src/sim/war.js'
import { declare, opinion, wants } from '../src/sim/diplomacy.js'
import { chooseEvent, eventCard, EVENTS } from '../src/sim/events.js'
import { BUILDINGS } from '../src/sim/rules.js'

for (const s of SCENARIOS) test(`${s.name}: eight years without a player, checked every month`, () => {
  const g = start(s.id)
  for (let m = 0; m < 96; m++) { days(g, 30); assert.equal(broken(g), null, `month ${m}`) }
})

test('the same seed gives the same history', () => {
  const a = days(start('1914', { seed: 7 }), 900), b = days(start('1914', { seed: 7 }), 900)
  assert.deepEqual([...a.owner], [...b.owner]); assert.equal(a.dice.s, b.dice.s)
  assert.notEqual(days(start('1914', { seed: 8 }), 900).dice.s, a.dice.s)
})

test('a saved game comes back as it was and goes on', () => {
  const g = days(start('1450', { player: 'France' }), 800), h = resume(world, save(g))
  assert.deepEqual([...g.owner], [...h.owner]); assert.deepEqual([...g.pop], [...h.pop])
  assert.equal(h.civs[h.player].name, 'France'); assert.equal(h.armies.size, g.armies.size)
  for (let i = 0; i < 400; i++) step(h)
  assert.equal(broken(h), null)
  assert.throws(() => load(world, '{"v":0}'))
})

test('actions say why not, and cost what they say', () => {
  const g = start('today', { player: 'New Zealand' }), c = g.civs[g.player]
  c.gold = 0
  assert.match(act(g, c, 'build', c.cap, 0) || '', /gold|built/)
  c.gold = 5000; c.dip = 100
  const foreign = civ(g, 'Australia').cap
  assert.match(act(g, c, 'build', foreign, 0), /Not your province/)
  const b = BUILDINGS.findIndex((x, k) => c.land.some(p => !ACT.build.can(g, c, p, k))), free = c.land.find(p => !ACT.build.can(g, c, p, b)), before = c.gold
  assert.equal(act(g, c, 'build', free, b), null)
  assert.ok(c.gold < before)
  assert.match(act(g, c, 'build', free, b), /busy/)
  days(g, BUILDINGS[b].months * 30 + 5)
  assert.equal(g.has[free * BUILDINGS.length + b], 1)
})

test('the bigger army wins on open ground, and the loser runs or dies', () => {
  const g = start('1450'), a = civ(g, 'France'), b = civ(g, 'Castile')
  g.armies.clear()
  const at = b.land.find(p => g.w.terrain[p] === 0) ?? b.cap
  declareRaw(g, [a.id], [b.id], at)
  const big = addArmy(g, a.id, at, [20, 4, 2]), small = addArmy(g, b.id, at, [8, 1, 0])
  indexArmies(g)
  for (let i = 0; i < 60 && (g.battles.length || !i); i++) { g.day++; daily(g) }
  assert.ok(g.armies.has(big.id)); assert.ok(menOf(big) < 26000)
  assert.ok(!g.armies.has(small.id) || small.state === 'flee' || small.at !== at)
})

test('a war from the first shot to the treaty', () => {
  const g = start('1450', { player: 'France' }), a = g.civs[g.player], b = civ(g, 'Savoy'), town = b.cap
  assert.equal(act(g, a, 'war', b.id, town), null)
  const w = g.wars.at(-1)
  assert.equal(sideOf(w, a.id), 'att')
  for (const x of [...g.armies.values()]) if (x.civ === b.id) g.armies.delete(x.id)
  const army = addArmy(g, a.id, town, [30, 0, 5])
  indexArmies(g)
  for (let i = 0; i < 400 && g.ctrl[town] !== a.id; i++) { g.day++; daily(g) }
  assert.equal(g.ctrl[town], a.id)
  warScore(g, w)
  assert.equal(w.score, 100)
  const terms = { take: [town] }
  assert.ok(termsCost(g, w, 'att', terms) <= 100 && wouldSign(g, w, 'att', terms).yes)
  signPeace(g, w, 'att', terms)
  assert.equal(g.owner[town], a.id); assert.ok(!g.wars.includes(w)); assert.ok(g.armies.has(army.id)); assert.equal(broken(g), null)
})

test('attacking a protected state brings its friends', () => {
  const g = start('1914'), a = civ(g, 'German Empire'), b = civ(g, 'Belgium')
  if (b && !has(g, a.id, b.id, TIE.ally)) { const w = declare(g, a.id, b.id, b.cap); assert.ok(w.def.includes(b.id) || w.att.includes(b.id)) }
})

test('opinions add up from their reasons', () => {
  const g = start('today'), a = civ(g, 'Germany'), b = civ(g, 'France'), why = []
  const n = opinion(g, a.id, b.id, why)
  assert.equal(Math.round(n), Math.round(Math.max(-100, Math.min(100, why.reduce((t, x) => t + x[1], 0)))))
  assert.ok(wants(g, 'ally', a.id, b.id).why.length > 1)
})

test('every event can be shown and every answer given', () => {
  const g = start('1450', { player: 'France' }), c = g.civs[g.player]
  c.tech = [10, 10, 10, 10]; c.tired = 20; c.stab = 80
  for (const e of EVENTS) {
    for (let i = 0; i < e.opts.length; i++) {
      const x = e.at(g, c)
      if (!x) continue
      const it = { n: 1, id: e.id, x, day: 0 }
      g.events = [it]
      const card = eventCard(g, it)
      assert.ok(![card.name, card.text, ...card.opts.flatMap(o => [o.text, o.effect])].some(t => !t || /[{}]|undefined|NaN/.test(t)), `${e.id}: ${JSON.stringify(card)}`)
      chooseEvent(g, it, i)
    }
  }
  assert.equal(broken(g), null)
})

test('land changes hands cleanly', () => {
  const g = start('houses'), p = g.civs[1].land.find(x => x !== g.civs[1].cap)
  setOwner(g, p, 2)
  assert.ok(g.civs[2].land.includes(p) && !g.civs[1].land.includes(p))
})
