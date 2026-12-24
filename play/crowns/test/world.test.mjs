import test from 'node:test'
import assert from 'node:assert/strict'
import { SCENARIOS, broken, start, world as w } from './help.mjs'

test('the map: every province has a border, a neighbour or a coast, and links run both ways', () => {
  assert.ok(w.P > 1000 && w.S > 200)
  for (let p = 0; p < w.P; p++) {
    assert.ok(w.rings[p].length, `${w.name[p]} has no outline`)
    assert.ok(w.near[p].length || w.shore[p].length, `${w.name[p]} cannot be reached`)
    for (const q of w.near[p]) assert.ok(w.near[q].includes(p), `${w.name[p]} – ${w.name[q]}`)
  }
})

test('all land can be reached from all other land', () => {
  const seen = new Set([0]), queue = [0]
  for (const n of queue) for (const e of w.way[n]) if (!seen.has(e.to)) { seen.add(e.to); queue.push(e.to) }
  assert.equal(seen.size, w.N)
})

for (const s of SCENARIOS) test(`${s.name}: loads clean`, () => {
  const g = start(s.id)
  assert.deepEqual(g.notes, [])
  assert.equal(broken(g), null)
  const alive = g.civs.filter(c => c.id && c.alive)
  assert.ok(alive.length >= 12)
  assert.equal(new Set(alive.map(c => c.name)).size, alive.length, 'two factions share a name')
  for (const c of alive) assert.ok(c.land.length && c.sign >= 0 && c.sign < 12, c.name)
  for (const n of s.start) assert.ok(alive.some(c => c.name === n), `suggested faction ${n}`)
})
