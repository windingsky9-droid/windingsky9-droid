// Three small goals at a time, written for the faction you play. They point at the next useful thing to do.
import { B, BRANCHES, BUILDINGS, GOODS, MAXTECH } from './rules.js'
import { TIE, has, news } from './state.js'
import { opinion } from './diplomacy.js'
import { carry, tell } from './events.js'

const NB = BUILDINGS.length, many = (g, c, b) => c.land.filter(p => g.has[p * NB + b]).length
/** make → the details of a new mission or null; now → how far along; goal → when it is done. */
const KINDS = {
  take: {
    make(g, c) {
      const list = []
      for (const p of c.land) for (const q of g.w.near[p]) { const o = g.owner[q]; if (o > 0 && o !== c.id && g.civs[o].lord !== c.id && !has(g, c.id, o, TIE.ally) && g.civs[o].power < c.power * 1.6) list.push(q) }
      return list.length ? { p: g.dice.pick(list), goal: 1, pay: { leg: 14, fame: 6, gold: 3 } } : null
    },
    now: (g, c, m) => g.owner[m.p] === c.id ? 1 : 0, text: (g, m) => `Own ${g.pname[m.p]}`, how: 'Claim it, win a war for it, and ask for it in the treaty.',
  },
  settle: {
    make(g, c) { const l = c.land.flatMap(p => g.w.near[p]).filter(q => g.owner[q] <= 0); return l.length ? { p: g.dice.pick(l), goal: 1, pay: { leg: 8, gold: 2 } } : null },
    now: (g, c, m) => g.owner[m.p] === c.id ? 1 : 0, text: (g, m) => `Settle ${g.pname[m.p]}`, how: 'Choose the empty province on the map and send settlers.',
  },
  build: {
    make(g, c) { const b = g.dice.pick([B.market, B.farm, B.workshop, B.road, B.court].filter(k => c.tech[BUILDINGS[k].branch ?? 1] >= BUILDINGS[k].at)), n = many(g, c, b); return n + 2 > c.land.length ? null : { b, goal: n + Math.min(3, Math.max(1, Math.round(c.land.length / 4))), pay: { leg: 9, dip: 8 } } },
    now: (g, c, m) => many(g, c, m.b), text: (g, m) => `Have ${m.goal} provinces with a ${BUILDINGS[m.b].name.toLowerCase()}`, how: 'Open a province and use the Build tab.',
  },
  friend: {
    make(g, c) { if (c.lord) return null; const l = [...g.next[c.id], ...g.over[c.id]].filter(k => g.civs[k].alive && !g.civs[k].lord && !has(g, c.id, k, TIE.ally) && opinion(g, k, c.id) > -15 && g.civs[k].power > c.power * .5); return l.length ? { who: g.dice.pick(l), goal: 1, pay: { leg: 8, stab: 5 } } : null },
    now: (g, c, m) => has(g, c.id, m.who, TIE.ally) ? 1 : 0, text: (g, m) => `Become allies with ${g.civs[m.who].name}`, how: 'Gifts and kind words raise their opinion of you. Then offer an alliance.',
  },
  army: { make: (g, c) => { const n = Math.round(Math.max(c.regs * 1.3, c.room * .7)); return n > c.regs + 1 && n <= c.room ? { goal: n, pay: { fame: 5, men: .1 } } : null }, now: (g, c) => c.regs, text: (g, m) => `Keep ${m.goal} regiments`, how: 'Recruit in any province. Watch what they cost each month.' },
  calm: { make: (g, c) => c.stab < 72 ? { goal: 80, pay: { leg: 10, calm: 1 } } : null, now: (g, c) => Math.floor(c.stab), text: (g, m) => `Reach ${m.goal} stability`, how: 'Peace, low taxes and a good steward all help. So does spending legacy on it.' },
  gold: { make: (g, c) => { const n = Math.round((c.inc?.in || 5) * 14 / 10) * 10; return c.gold < n * .6 ? { goal: n, pay: { dip: 12, leg: 6 } } : null }, now: (g, c) => Math.floor(c.gold), text: (g, m) => `Save up ${m.goal} gold`, how: 'Spend less than you earn for a while.' },
  learn: { make: (g, c) => { const b = g.dice.int(0, 3), l = c.tech[b] + 1; return l > MAXTECH || BRANCHES[b].steps[l][0] > g.date.y + 12 ? null : { b, goal: l, pay: { leg: 8, fame: 3 } } }, now: (g, c, m) => c.tech[m.b], text: (g, m) => `Learn ${BRANCHES[m.b].steps[m.goal][1].toLowerCase()} (${BRANCHES[m.b].name} ${m.goal})`, how: 'Pick the branch in the Technology panel.' },
  best: {
    make(g, c) {
      const mine = {}
      for (const p of c.land) { const k = g.w.goods[g.w.good[p]]; mine[k] = (mine[k] || 0) + g.eco[p] }
      const l = Object.keys(mine).filter(k => g.leaders[k] !== c.id && g.leaders[k]).filter(k => { let t = 0; for (const p of g.civs[g.leaders[k]].land) if (g.w.goods[g.w.good[p]] === k) t += g.eco[p]; return t < mine[k] * 1.8 })
      return l.length ? { good: g.dice.pick(l), goal: 1, pay: { leg: 16, gold: 3 } } : null
    },
    now: (g, c, m) => g.leaders[m.good] === c.id ? 1 : 0, text: (g, m) => `Become the world’s largest producer of ${m.good}`, how: `Invest in provinces that produce it, or take more of them.`,
  },
  tower: { make: (g, c) => c.tech[3] >= 3 && !many(g, c, B.observatory) ? { goal: 1, pay: { leg: 15, know: 8 } } : null, now: (g, c) => many(g, c, B.observatory), text: () => 'Build an observatory', how: 'Good transits then count one and a half times.' },
  ships: { make: (g, c) => { const n = Math.round(c.shipMax * .9); return c.shipMax > 5 && c.ships < n * .7 ? { goal: n, pay: { gold: 2, fame: 4 } } : null }, now: (g, c) => c.ships, text: (g, m) => `Have ${m.goal} ships`, how: 'Build them in the Army panel. Ports make room for more.' },
  grow: { make: (g, c) => ({ goal: c.land.length + Math.max(2, Math.round(c.land.length * .15)), pay: { leg: 18, fame: 6 } }), now: (g, c) => c.land.length, text: (g, m) => `Rule ${m.goal} provinces`, how: 'By war, by settling, or by bringing a loyal vassal into the realm.' },
}
export const missionText = (g, m) => ({ text: KINDS[m.kind].text(g, m), how: KINDS[m.kind].how, now: Math.min(m.goal, KINDS[m.kind].now(g, g.civs[g.player], m)), goal: m.goal, pay: tell(g, g.civs[g.player], m.pay, {}), p: m.p, who: m.who })

/** Monthly, for the player only: collect what is done, drop what cannot be done any more, and fill up to three. */
export function missions(g) {
  const c = g.civs[g.player]
  if (!c?.alive) return
  for (const m of [...c.missions]) {
    const k = KINDS[m.kind], done = k.now(g, c, m) >= m.goal
    if (done) { news(g, 'event', `Goal reached: ${k.text(g, m)}. You receive ${tell(g, c, m.pay, {})}.`, { p: m.p ?? c.cap, who: [c.id] }); carry(g, c, m.pay, {}); c.done++ }
    if (done || m.who && !g.civs[m.who].alive || g.month - m.from > 360) c.missions.splice(c.missions.indexOf(m), 1)
  }
  for (let n = 0; n < 12 && c.missions.length < 3; n++) {
    const kind = g.dice.pick(Object.keys(KINDS).filter(k => !c.missions.some(m => m.kind === k) && k !== c.flags.lastGoal)), made = KINDS[kind].make(g, c)
    if (made && KINDS[kind].now(g, c, made) < made.goal) { c.missions.push({ kind, from: g.month, ...made }); c.flags.lastGoal = kind }
  }
}
export function dropMission(g, i) { const c = g.civs[g.player]; if (c.leg >= 5) { c.leg -= 5; c.flags.lastGoal = c.missions[i].kind; c.missions.splice(i, 1); missions(g); return true } return false }
export { GOODS }
