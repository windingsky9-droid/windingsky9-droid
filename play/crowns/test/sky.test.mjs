import test from 'node:test'
import assert from 'node:assert/strict'
import { gap, place, skyAt } from '../src/sim/sky.js'
import { julianDay, monthDays } from '../src/core/util.js'
import { aspectOf } from '../src/sim/rules.js'
import { signOfDay } from '../src/sim/scenario.js'

const jd = (y, m, d, h = 0) => julianDay(y, m, d) - .5 + h / 24

test('the calendar', () => {
  assert.equal(julianDay(2000, 1, 1), 2451545)
  assert.equal(monthDays(1900, 2), 28); assert.equal(monthDays(2000, 2), 29)
})
test('the Sun stands at 0° at the March equinox and 90° at the June solstice', () => {
  assert.ok(gap(place('Sun', jd(2026, 3, 20, 14.8)).lon, 0) < .05)
  assert.ok(gap(place('Sun', jd(2026, 6, 21, 8.4)).lon, 90) < .05)
})
test('Jupiter met Saturn on 21 December 2020, about a tenth of a degree apart', () => {
  assert.ok(gap(place('Jupiter', jd(2020, 12, 21, 18)).lon, place('Saturn', jd(2020, 12, 21, 18)).lon) < .15)
})
test('the Moon covered the Sun on 8 April 2024', () => {
  const m = place('Moon', jd(2024, 4, 8, 18.3)), s = place('Sun', jd(2024, 4, 8, 18.3))
  assert.ok(gap(m.lon, s.lon) < .2 && Math.abs(m.lat) < .6)
})
test('Mercury ran backwards in April 2024 and forwards in June', () => {
  const at = d => skyAt(d).find(b => b.name === 'Mercury').back
  assert.equal(at({ y: 2024, m: 4, d: 12 }), true); assert.equal(at({ y: 2024, m: 6, d: 12 }), false)
})
test('signs and the angles between them', () => {
  assert.equal(signOfDay(7, 14), 3); assert.equal(signOfDay(10, 3), 6)
  assert.equal(aspectOf(0, 4).name, 'Trine'); assert.equal(aspectOf(11, 0).deg, 30); assert.equal(aspectOf(2, 8).name, 'Opposition')
})
