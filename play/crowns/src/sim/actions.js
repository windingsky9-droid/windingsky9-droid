// Everything a government can decide. Each action answers `can` with null (allowed) or the reason why not,
// so the player's buttons and the computer's plans obey exactly the same rules.
import { clamp } from '../core/util.js'
import { ARMS, B, BUILDINGS, BRANCHES, FORTS, INVEST, LAWS, LEGACIES, MAXTECH, R, SEATS, legacyCost } from './rules.js'
import { TIE, addArmy, armiesAt, atWar, friends, has, indexArmies, isAtWar, menOf, news, regsOf, truceLeft } from './state.js'
import { coreCost, ecoGain, eraCost, loanSize, valueOf } from './economy.js'
import { bump, countAllies, declare, opinion, release, absorb, sign, wants, breakTie, close } from './diplomacy.js'
import { march, plan, siegeNeed } from './war.js'

const NB = BUILDINGS.length, need = (c, gold) => c.gold >= gold ? null : `Needs ${Math.ceil(gold)} gold.`
const mine = (g, c, p) => g.owner[p] !== c.id ? 'Not your province.' : g.ctrl[p] !== c.id ? 'An enemy holds it.' : null
const busy = (g, p, kind) => g.jobs.some(j => j.p === p && j.kind === kind)
const talk = (c, n) => c.dip >= n ? null : `Needs ${n} diplomacy.`

export const price = {
  build: (g, c, p, b) => Math.round(BUILDINGS[b].cost * Math.max(.4, 1 + c.m.build) * (1 + c.tech[1] * .08) * (.65 + Math.min(2.2, g.eco[p] / 32))),
  fort: (g, c, p) => Math.round(R.fortCost * (1 + g.fort[p] * .8) * (1 + c.m.build)),
  invest: (g, c, p, k) => Math.round((14 + valueOf(g, p) * 2.6) * (1 + (g.spent?.[p] || 0) * .16) * (1 + c.tech[1] * .05)),
  unit: (g, c, arm) => ARMS[arm].cost * eraCost(c) * (arm === 'cav' ? 1 + c.m.cavCost : 1),
  ship: c => R.shipCost * eraCost(c),
  seat: c => Math.round(20 + (c.inc?.in || 5) * 1.5),
}

export const ACT = {
  // ---------- the realm ----------
  tax: { can: () => null, do: (g, c, k) => { c.tax = k } },
  pay: { can: () => null, do: (g, c, k) => { c.pay = k } },
  law: {
    can(g, c, i, k) {
      const o = LAWS[i].opts[k]
      if (c.laws[i] === k) return 'Already the law.'
      if (o.tech && Math.max(c.tech[0], c.tech[3]) < o.tech) return `Needs Administration or Society level ${o.tech}.`
      const wait = (c.lawMonth ?? -99) + 24 - g.month
      return wait > 0 ? `The last reform is still settling in (${wait} months).` : c.stab < 25 ? 'The country is too unstable for reform.' : null
    },
    do(g, c, i, k) { c.laws[i] = k; c.lawMonth = g.month; c.stab = Math.max(0, c.stab - 8); news(g, 'event', `${c.name} changes its law: ${LAWS[i].opts[k].name}.`, { p: c.cap, who: [c.id] }) },
  },
  legacy: {
    can: (g, c, i) => c.legacies[i] >= 4 ? 'All four steps are done.' : c.leg < legacyCost(c.legacies.reduce((a, b) => a + b, 0)) ? `Needs ${legacyCost(c.legacies.reduce((a, b) => a + b, 0))} legacy.` : null,
    do(g, c, i) { c.leg -= legacyCost(c.legacies.reduce((a, b) => a + b, 0)); c.legacies[i]++; news(g, 'event', `${c.name} is known for its ${LEGACIES[i].steps[c.legacies[i] - 1][0].toLowerCase()}.`, { p: c.cap, who: [c.id] }) },
  },
  tech: { can: (g, c, b) => c.tech[b] >= MAXTECH ? 'Nothing left to learn here.' : null, do: (g, c, b) => { c.branch = b } },
  seat: {
    can: (g, c, i) => need(c, price.seat(c)),
    do(g, c, i, skill) { c.gold -= price.seat(c); const s = skill || clamp(Math.round(1 + g.dice.next() * 3 + g.dice.next() * 1.4), 1, 5); c.seats[i] = { skill: s, pay: +(.014 + s * .008).toFixed(3) } },
  },
  capital: {
    can: (g, c, p) => mine(g, c, p) || (p === c.cap ? 'It is the capital.' : isAtWar(g, c.id) ? 'Not during a war.' : c.leg < 30 ? 'Needs 30 legacy.' : need(c, (c.inc?.in || 5) * 5)),
    do(g, c, p) { c.leg -= 30; c.gold -= (c.inc?.in || 5) * 5; c.cap = p; c.stab = Math.max(0, c.stab - 5); g.mapDirty = true; news(g, 'event', `${g.pname[p]} is the new capital of ${c.name}.`, { p, who: [c.id] }) },
  },
  unseat: { can: (g, c, i) => c.seats[i] ? null : 'The seat is empty.', do: (g, c, i) => { c.seats[i] = null } },
  loan: { can: (g, c) => c.loans >= 12 ? 'No bank will lend you more.' : null, do: (g, c) => { c.gold += loanSize(c); c.loans++ } },
  repay: { can: (g, c) => !c.loans ? 'You owe nothing.' : need(c, loanSize(c)), do: (g, c) => { c.gold -= loanSize(c); c.loans-- } },
  calm: { can: (g, c) => c.stab >= 95 ? 'The country is calm.' : c.leg < 25 ? 'Needs 25 legacy.' : null, do: (g, c) => { c.leg -= 25; c.stab = Math.min(100, c.stab + 12) } },
  ship: { can: (g, c, n = 1) => c.ships + n > c.shipMax ? 'No room. Build ports.' : need(c, price.ship(c) * n), do: (g, c, n = 1) => { c.gold -= price.ship(c) * n; c.ships += n } },
  scrap: { can: (g, c) => c.ships > 0 ? null : 'No ships.', do: (g, c) => { c.ships-- } },

  // ---------- provinces ----------
  build: {
    can(g, c, p, b) {
      const x = BUILDINGS[b]
      return mine(g, c, p) || (g.has[p * NB + b] ? 'Already built.' : busy(g, p, 'build') ? 'Builders are busy here.' : x.coast && !g.w.shore[p].length ? 'Needs a coast.' : x.one && c.land.some(q => g.has[q * NB + b]) ? 'One is enough.'
        : c.tech[x.branch ?? 1] < x.at ? `Needs ${BRANCHES[x.branch ?? 1].name} level ${x.at}.` : need(c, price.build(g, c, p, b)))
    },
    do(g, c, p, b) { c.gold -= price.build(g, c, p, b); g.jobs.push({ kind: 'build', civ: c.id, p, b, left: BUILDINGS[b].months * 30, all: BUILDINGS[b].months * 30 }) },
  },
  fort: {
    can: (g, c, p) => mine(g, c, p) || (g.fort[p] >= Math.min(FORTS.length - 1, 1 + Math.floor(c.tech[2] / 2.5)) ? 'Needs a higher Military level.' : busy(g, p, 'fort') ? 'Already being raised.' : need(c, price.fort(g, c, p))),
    do(g, c, p) { c.gold -= price.fort(g, c, p); g.jobs.push({ kind: 'fort', civ: c.id, p, left: 360, all: 360 }) },
  },
  invest: {
    can: (g, c, p, k) => mine(g, c, p) || (k === 0 && g.taxe[p] >= .99 ? 'Taxes are as good as they get.' : need(c, price.invest(g, c, p, k))),
    do(g, c, p, k) { c.gold -= price.invest(g, c, p, k); g.spent ||= {}; g.spent[p] = (g.spent[p] || 0) + 1; if (k === 0) g.taxe[p] = Math.min(1, g.taxe[p] + .04); else if (k === 1) g.eco[p] += ecoGain(g, p, c); else g.pop[p] *= 1 + .03 / (1 + g.spent[p] * .1) },
  },
  core: {
    can: (g, c, p) => mine(g, c, p) || (g.cores[p].includes(c.id) ? 'Already a full part of the country.' : busy(g, p, 'core') ? 'Already under way.' : need(c, coreCost(g, c, p))),
    do(g, c, p) { c.gold -= coreCost(g, c, p); g.jobs.push({ kind: 'core', civ: c.id, p, left: R.coreMonths, all: R.coreMonths }) },
  },
  recruit: {
    can(g, c, p, arm, n = 1) {
      return mine(g, c, p) || (arm === 'art' && c.tech[2] < 1 ? 'Needs Military level 1.' : c.men < n * 1000 ? `Needs ${n * 1000} manpower.` : need(c, price.unit(g, c, arm) * n))
    },
    do(g, c, p, arm, n = 1) {
      c.gold -= price.unit(g, c, arm) * n; c.men -= n * 1000
      const i = ['inf', 'cav', 'art'].indexOf(arm), j = g.jobs.find(x => x.kind === 'recruit' && x.p === p && x.civ === c.id && x.all - x.left < 1)
      if (j) j.regs[i] += n; else { const regs = [0, 0, 0]; regs[i] = n; g.jobs.push({ kind: 'recruit', civ: c.id, p, regs, left: R.recruitDays, all: R.recruitDays }) }
    },
  },
  settle: {
    can(g, c, p) {
      if (g.owner[p] > 0) return 'Someone owns it.'
      const near = g.w.near[p].some(q => g.owner[q] === c.id), sea = c.tech[1] >= 2 && c.ships > 0 && g.w.shore[p].length && c.land.some(q => g.w.shore[q].length)
      return !near && !sea ? 'Too far: it must touch your land, or you need ships and Economy level 2.' : g.settle.some(s => s.p === p && s.civ === c.id) ? 'Settlers are on their way.' : g.settle.filter(s => s.civ === c.id).length >= 1 + Math.floor(c.tech[1] / 2) ? 'All your settlers are busy.' : need(c, R.settleGold * eraCost(c))
    },
    do(g, c, p) { c.gold -= R.settleGold * eraCost(c); g.settle.push({ civ: c.id, p, left: R.settleMonths * 30, all: R.settleMonths * 30 }) },
  },

  // ---------- armies ----------
  move: {
    can(g, c, a, to) { return a.civ !== c.id ? 'Not your army.' : a.fight ? 'It is in a battle.' : a.state === 'flee' ? 'It is running away.' : null },
    do(g, c, a, to) { const path = plan(g, a, to); if (path) march(g, a, path); return path },
  },
  halt: { can: (g, c, a) => a.fight || a.state === 'flee' ? 'Not now.' : null, do: (g, c, a) => march(g, a, []) },
  split: {
    can: (g, c, a) => regsOf(a) < 2 ? 'Too small to split.' : a.fight || a.state === 'flee' ? 'Not now.' : null,
    do(g, c, a) {
      const half = a.regs.map(r => Math.floor(r / 2)), n = regsOf(a)
      if (!half.some(Boolean)) half[0] = 1
      const b = addArmy(g, c.id, a.at, half)
      b.men = half.map((r, i) => a.regs[i] ? a.men[i] * r / a.regs[i] : 0); b.mor = a.mor
      a.regs = a.regs.map((r, i) => r - half[i]); a.men = a.men.map((m, i) => m - b.men[i])
      indexArmies(g)
      return n ? b : null
    },
  },
  merge: {
    can: (g, c, a) => a.fight ? 'Not now.' : armiesAt(g, a.at).some(b => b !== a && b.civ === a.civ && !b.fight && b.state === 'idle') ? null : 'No other army here.',
    do(g, c, a) {
      for (const b of armiesAt(g, a.at)) if (b !== a && b.civ === a.civ && !b.fight && b.state === 'idle') {
        const m = menOf(a), n = menOf(b)
        a.mor = (a.mor * m + b.mor * n) / Math.max(1, m + n)
        for (let i = 0; i < 3; i++) { a.men[i] += b.men[i]; a.regs[i] += b.regs[i] }
        if (b.gen && (!a.gen || b.gen.atk + b.gen.def > a.gen.atk + a.gen.def)) a.gen = b.gen
        g.armies.delete(b.id)
      }
      indexArmies(g)
    },
  },
  dismiss: {                                                       // send some regiments of one kind home
    can: (g, c, a, i, n = 1) => a.fight ? 'Not now.' : a.regs[i] < n ? 'Not that many.' : regsOf(a) <= n ? 'Disband the whole army instead.' : null,
    do(g, c, a, i, n = 1) { const m = a.men[i] * n / a.regs[i]; a.men[i] -= m; a.regs[i] -= n; c.men = Math.min(c.menMax, c.men + m * .8) },
  },
  disband: { can: (g, c, a) => a.fight ? 'Not now.' : null, do(g, c, a) { c.men = Math.min(c.menMax, c.men + menOf(a) * .8); g.armies.delete(a.id); indexArmies(g) } },
  general: {
    can: (g, c, a) => a.gen ? 'It has a general.' : need(c, R.generalCost * eraCost(c)),
    do(g, c, a) { c.gold -= R.generalCost * eraCost(c); const r = () => clamp(Math.round(g.dice.next() * 3.4 + (c.ruler ? c.ruler.war * .25 : 0) + (c.m.general || 0)), 0, 6); a.gen = { atk: r(), def: r(), sge: Math.round(r() / 2) } },
  },

  // ---------- other governments ----------
  gift: { can: (g, c, b) => talk(c, R.gaugeCost) || need(c, giftSize(c)), do(g, c, b) { const n = giftSize(c); c.dip -= R.gaugeCost; c.gold -= n; g.civs[b].gold += n; bump(g, c.id, b, 14 * (1 + c.m.dip * .5)) } },
  praise: { can: (g, c, b) => talk(c, R.gaugeCost) || (g.rel[b * g.N + c.id] >= 60 ? 'They already think well of you.' : null), do(g, c, b) { c.dip -= R.gaugeCost; g.rel[b * g.N + c.id] += 9 * (1 + c.m.dip * .5); g.rel[c.id * g.N + b] += 3 } },
  insult: { can: (g, c, b) => null, do(g, c, b) { bump(g, c.id, b, -22) } },
  ally: offer('ally', TIE.ally, R.allyCost, (g, c, b) => countAllies(g, c.id) >= 6 ? 'Six allies are plenty.' : null),
  pact: offer('pact', TIE.pact, R.pactCost),
  nap: offer('nap', TIE.nap, R.pactCost),
  access: offer('access', TIE.access, R.gaugeCost, (g, c, b) => has(g, b, c.id, TIE.access) ? 'They already let you through.' : null),
  vassal: offer('vassal', 0, 30),
  leave: { can: (g, c, b, kind) => has(g, c.id, b, TIE[kind]) ? null : 'There is nothing to end.', do: (g, c, b, kind) => breakTie(g, c.id, b, kind) },
  guard: {
    can: (g, c, b) => has(g, c.id, b, TIE.guard) ? 'You already protect them.' : atWar(g, c.id, b) ? 'You are at war.' : g.civs[b].power > c.power ? 'They are stronger than you.' : talk(c, R.pactCost),
    do(g, c, b) { c.dip -= R.pactCost; g.ties[c.id * g.N + b] |= TIE.guard; bump(g, c.id, b, 10); news(g, 'peace', `${c.name} promises to protect ${g.civs[b].name}.`, { p: g.civs[b].cap, who: [c.id, b] }) },
  },
  rival: { can: (g, c, b) => c.rivals.includes(b) ? null : c.rivals.length >= 3 ? 'Three rivals are enough.' : null, do(g, c, b) { if (c.rivals.includes(b)) c.rivals = c.rivals.filter(x => x !== b); else { c.rivals.push(b); g.rel[b * g.N + c.id] -= 15 } } },
  claim: {
    can(g, c, p) {
      const o = g.owner[p]
      if (o <= 0 || o === c.id) return 'Claims are for land that others own.'
      if (g.cores[p].includes(c.id)) return 'It is already yours by right.'
      if (c.claims[p]) return 'You already have a claim.'
      if (busy(g, p, 'claim') && g.jobs.some(j => j.kind === 'claim' && j.p === p && j.civ === c.id)) return 'Your envoys are working on it.'
      if (!g.w.near[p].some(q => g.owner[q] === c.id) && !(g.w.shore[p].length && c.land.some(q => g.w.shore[q].some(s => g.w.shore[p].includes(s))))) return 'It must touch your land or share a sea with you.'
      if (g.jobs.filter(j => j.kind === 'claim' && j.civ === c.id).length >= 3) return 'Three claims at a time.'
      return talk(c, claimPrice(c))
    },
    do(g, c, p) { c.dip -= claimPrice(c); g.jobs.push({ kind: 'claim', civ: c.id, p, left: R.claimMonths * 30, all: R.claimMonths * 30 }) },
  },
  war: {
    can(g, c, b, goal = -1) {
      if (b === c.id) return 'That is you.'
      if (atWar(g, c.id, b)) return 'You are already at war.'
      if (g.civs[b].lord === c.id) return 'They are your vassal.'
      if (c.lord) return c.lord === b ? null : 'A vassal fights its lord’s wars.'
      if (has(g, c.id, b, TIE.ally) || has(g, c.id, b, TIE.pact)) return 'End your alliance first.'
      if (has(g, c.id, b, TIE.nap)) return 'You promised not to fight.'
      if (friends(g, c.id, b)) return 'You are on the same side of a war.'
      const t = truceLeft(g, c.id, b)
      return t && c.id !== g.player ? `Truce for ${t} more months.` : c.stab < 20 ? 'The country is too unstable for a war.' : null
    },
    do(g, c, b, goal = -1) { if (c.lord === b) { const l = g.civs[b]; l.vassals = l.vassals.filter(x => x !== c.id); c.lord = 0 } return declare(g, c.id, b, goal) },
  },
  free: { can: (g, c, b) => g.civs[b].lord === c.id ? null : 'Not your vassal.', do: (g, c, b) => release(g, c, b) },
  absorb: {
    can(g, c, b) {
      const v = g.civs[b]
      if (v.lord !== c.id) return 'Not your vassal.'
      if (isAtWar(g, c.id)) return 'Not during a war.'
      if (v.liberty > 45) return 'They do not trust you enough (liberty above 45).'
      if (opinion(g, b, c.id) < 25) return 'They must like you more (25 or better).'
      return talk(c, 60) || need(c, absorbCost(g, c, b))
    },
    do(g, c, b) { c.dip -= 60; c.gold -= absorbCost(g, c, b); absorb(g, c, b) },
  },
}
export const giftSize = c => Math.max(10, Math.round((c.inc?.in || 5) * 2))
export const claimPrice = c => Math.round(R.claimCost * Math.max(.3, 1 + c.m.claim))
export const absorbCost = (g, c, b) => Math.round(g.civs[b].land.reduce((t, p) => t + coreCost(g, c, p), 0) * 1.4)

function offer(kind, bit, cost, extra) {
  return {
    can(g, c, b) {
      return b === c.id ? 'That is you.' : bit && kind !== 'access' && has(g, c.id, b, bit) ? 'Already signed.' : kind === 'pact' && has(g, c.id, b, TIE.ally) ? 'You are allies already.' : atWar(g, c.id, b) ? 'You are at war.' : extra?.(g, c, b) || talk(c, cost)
    },
    wants: (g, c, b) => wants(g, kind, c.id, b),
    do(g, c, b) { c.dip -= cost; const w = wants(g, kind, c.id, b); if (w.score >= 0) sign(g, kind, c.id, b); else g.rel[b * g.N + c.id] -= 2; return w.score >= 0 },
  }
}

/** Ask first, then act. Returns null when done, or the reason why not. */
export function act(g, c, name, ...args) {
  const no = ACT[name].can(g, c, ...args)
  if (no) return no
  ACT[name].do(g, c, ...args)
  return null
}
export { B, SEATS, INVEST, close, siegeNeed }
