// Things that happen without anyone ordering them. Each event says when it can come, how often, and what each answer does.
// The effects are data, so the same line that is shown on the button is what the game carries out.
import { clamp } from '../core/util.js'
import { B, BUILDINGS, SIGNS } from './rules.js'
import { TIE, has, isAtWar, news, regsOf } from './state.js'
import { modsOf } from './economy.js'
import { bump, opinion } from './diplomacy.js'
import { gap, place } from './sky.js'
import { julianDay } from '../core/util.js'

const NB = BUILDINGS.length, plus = n => (n > 0 ? '+' : '−') + Math.abs(n)

// ---------- what an answer can do ----------
const DO = {
  gold: { go: (g, c, v) => { c.gold += money(c, v) }, say: (v, c) => `${plus(money(c, v))} gold` },             // in months of income
  stab: { go: (g, c, v) => { c.stab = clamp(c.stab + v, 0, 100) }, say: v => `${plus(v)} stability` },
  leg: { go: (g, c, v) => { c.leg = Math.max(0, c.leg + v) }, say: v => `${plus(v)} legacy` },
  dip: { go: (g, c, v) => { c.dip = clamp(c.dip + v, 0, 100) }, say: v => `${plus(v)} diplomacy` },
  fame: { go: (g, c, v) => { c.prestige += v }, say: v => `${plus(v)} prestige` },
  men: { go: (g, c, v) => { c.men = clamp(c.men + c.menMax * v, 0, c.menMax) }, say: (v, c) => `${plus(Math.round(c.menMax * v / 100) / 10)}k manpower` },
  know: { go: (g, c, v) => { c.res = Math.max(0, c.res + (c.resIn || 1) * v) }, say: (v, c) => `${plus(Math.round((c.resIn || 1) * v))} research` },
  tired: { go: (g, c, v) => { c.tired = clamp(c.tired + v, 0, 100) }, say: v => `${plus(v)} war weariness` },
  worry: { go: (g, c, v) => { c.ae = clamp(c.ae + v, 0, 100) }, say: v => `neighbours worry ${v > 0 ? 'more' : 'less'}` },
  calm: { go: (g, c, v) => { for (const p of c.land) g.unrest[p] = clamp(g.unrest[p] - v, 0, 20) }, say: v => v > 0 ? `${v} less unrest everywhere` : `${-v} more unrest everywhere` },
  here: { go: (g, c, v, x) => { g.unrest[x.p] = clamp(g.unrest[x.p] - v, 0, 20) }, say: (v, c, x, g) => `${v > 0 ? v + ' less' : -v + ' more'} unrest in ${g.pname[x.p]}` },
  souls: { go: (g, c, v, x) => { g.pop[x.p] *= 1 + v }, say: (v, c, x, g) => `${plus(Math.round(v * 100))}% people in ${g.pname[x.p]}` },
  trade: { go: (g, c, v, x) => { g.eco[x.p] *= 1 + v }, say: (v, c, x, g) => `${plus(Math.round(v * 100))}% economy in ${g.pname[x.p]}` },
  all: { go: (g, c, v) => { for (const p of c.land) g.pop[p] *= 1 + v }, say: v => `${plus(Math.round(v * 100))}% people everywhere` },
  good: { go: (g, c, v) => { c.flags.golden = Math.max(c.flags.golden || 0, g.month + v) }, say: v => `good years for ${v} months (production +8%, growth +10%)` },
  like: { go: (g, c, v, x) => bump(g, c.id, x.who, v), say: (v, c, x, g) => `${g.civs[x.who].name} likes you ${v > 0 ? 'more' : 'less'}` },
  gift: { go: (g, c, v, x) => { g.has[x.p * NB + v] = 1 }, say: (v, c, x, g) => `a ${BUILDINGS[v].name.toLowerCase()} in ${g.pname[x.p]}` },
  claim: { go: (g, c, v, x) => { c.claims[x.p] = 1 }, say: (v, c, x, g) => `a claim on ${g.pname[x.p]}` },
}
const money = (c, v) => Math.round(Math.max(4, c.inc?.in || 5) * v)
export const tell = (g, c, does, x) => Object.entries(does).map(([k, v]) => DO[k].say(v, c, x, g)).join(', ') || 'nothing changes'
export const carry = (g, c, does, x) => { for (const k in does) DO[k].go(g, c, does[k], x) }

// ---------- where and with whom ----------
const town = (g, c, ok = () => true) => { const l = c.land.filter(p => g.ctrl[p] === c.id && ok(p)); return l.length ? { p: g.dice.pick(l) } : null }
const nearby = (g, c, ok = () => true) => { const l = [...g.next[c.id]].filter(k => g.civs[k].alive && ok(g.civs[k])); return l.length ? { who: g.dice.pick(l) } : null }
const lacks = (g, p, id) => !g.has[p * NB + B[id]]

/** every: average years between two of these for one faction. at: finds the place or the other party, or null when it cannot happen. */
export const EVENTS = [
  { id: 'harvest', every: 14, at: (g, c) => town(g, c), name: 'A record harvest', text: '{town} has more grain than it has barns.', opts: [
    { text: 'Sell the surplus.', does: { gold: 2.5 } }, { text: 'Fill the public stores.', does: { calm: 1.5, stab: 3 } }, { text: 'Feed a few more regiments.', does: { men: .15 } }] },
  { id: 'dry', every: 18, at: (g, c) => town(g, c), name: 'No rain', text: 'The fields around {town} are dust, and bread costs three times what it did.', opts: [
    { text: 'Buy grain abroad.', does: { gold: -2, here: 1 } }, { text: 'Cut the taxes there.', does: { gold: -.8, here: 2, trade: -.02 } }, { text: 'They will manage.', does: { here: -5, souls: -.04 }, w: .5 }] },
  { id: 'fire', every: 26, at: (g, c) => town(g, c, p => g.pop[p] > 250), when: g => g.date.y < 1900, name: 'Fire', text: 'A kitchen fire in {town} jumped the street and took the whole quarter.', opts: [
    { text: 'Rebuild in stone.', does: { gold: -2.5, trade: .06 } }, { text: 'Let the owners rebuild.', does: { trade: -.05, here: -2 } }] },
  { id: 'flood', every: 30, at: (g, c) => town(g, c, p => g.w.shore[p].length || g.w.terrain[p] === 9), name: 'High water', text: 'The water came over the dykes at {town} during the night.', opts: [
    { text: 'Raise the dykes.', does: { gold: -2, trade: .03 } }, { text: 'Move people uphill.', does: { souls: -.03, here: -1 } }] },
  { id: 'plague', every: 45, at: (g, c) => town(g, c, p => g.pop[p] > 150), when: g => g.date.y < 1880, name: 'Sickness', text: 'Ships and carts are waiting outside {town}. Inside, people are dying.', opts: [
    { text: 'Close the gates.', does: { trade: -.06, souls: -.04, here: -2 } }, { text: 'Send doctors.', does: { gold: -2, souls: -.06 } }, { text: 'Keep trading.', does: { souls: -.12, gold: 1 }, w: .3 }] },
  { id: 'mine', every: 40, at: (g, c) => town(g, c, p => [2, 3].includes(g.w.terrain[p])), name: 'A new seam', text: 'Miners near {town} struck something worth digging for.', opts: [
    { text: 'The crown digs.', does: { gold: 3 } }, { text: 'Sell the rights.', does: { gold: 1.5, trade: .05 } }, { text: 'Whoever finds it keeps it.', does: { trade: .1, here: -1 } }] },
  { id: 'master', every: 30, at: (g, c) => town(g, c, p => lacks(g, p, 'workshop')), name: 'A master settles', text: 'A builder known in three countries wants to open a yard in {town}, if somebody pays for the roof.', opts: [
    { text: 'Pay for the roof.', does: { gold: -1.8, gift: B.workshop } }, { text: 'Wish them well.', does: { fame: 1 } }] },
  { id: 'star', every: 38, when: (g, c) => c.tech[3] >= 4, at: (g, c) => town(g, c), name: 'A quiet person with a telescope', text: 'Somebody in {town} has drawn every moon of Jupiter for nine years and would like to show you.', opts: [
    { text: 'Print the drawings.', does: { gold: -1, know: 10, fame: 2 } }, { text: 'Offer a post at court.', does: { gold: -1.5, leg: 10 } }, { text: 'Not today.', does: {} }] },
  { id: 'books', every: 28, when: (g, c) => c.tech[3] >= 1 && g.date.y < 1950, at: (g, c) => town(g, c), name: 'A book everyone is reading', text: 'It was printed in {town}, it is funny, and it is about the government.', opts: [
    { text: 'Laugh along.', does: { stab: -2, know: 6, leg: 5 } }, { text: 'Ban it.', does: { calm: .5, know: -5, fame: -2 } }, { text: 'Hire the author.', does: { gold: -1, stab: 3 } }] },
  { id: 'guild', every: 24, at: (g, c) => town(g, c, p => g.eco[p] > 12), name: 'The guilds want a word', text: 'The guilds of {town} ask for fewer rules. The apprentices ask for more.', opts: [
    { text: 'Side with the guilds.', does: { gold: 1.6, here: -3 } }, { text: 'Side with the apprentices.', does: { here: 3, trade: -.02 } }, { text: 'Let them settle it.', does: { stab: -2 } }] },
  { id: 'strike', every: 16, when: g => g.date.y >= 1830, at: (g, c) => town(g, c, p => g.eco[p] > 20), name: 'Strike', text: 'Nothing has left {town} for eleven days.', opts: [
    { text: 'Meet their terms.', does: { gold: -1.6, calm: 1 } }, { text: 'Wait them out.', does: { gold: -.8, here: -3 } }, { text: 'Send soldiers.', does: { stab: -6, here: -5, gold: .5 }, w: .3 }] },
  { id: 'bandits', every: 26, when: g => g.date.y < 1850, at: (g, c) => town(g, c, p => g.unrest[p] > 2), name: 'Robbers on the road', text: 'No cart gets to {town} without paying somebody who is not you.', opts: [
    { text: 'Hunt them.', does: { men: -.04, here: 2 } }, { text: 'Pardon and hire them.', does: { men: .08, stab: -2 } }, { text: 'Tell people to travel in groups.', does: { trade: -.03 }, w: .5 }] },
  { id: 'heir', every: 34, when: (g, c) => 'MESH'.includes(c.gov), at: () => ({}), name: 'Two people want the same chair', text: 'Your cousin has a better claim than anyone expected, and a very good lawyer.', opts: [
    { text: 'Buy the cousin out.', does: { gold: -2.5, stab: 2 } }, { text: 'Give the cousin a province to run.', does: { stab: -3, dip: 6 } }, { text: 'Dare the cousin to try.', does: { stab: -8, fame: 5 }, w: .4 }] },
  { id: 'vote', every: 22, when: (g, c) => c.gov === 'R', at: () => ({}), name: 'A close vote', text: 'The council is split down the middle, and both halves are sure.', opts: [
    { text: 'Find a middle way.', does: { leg: -5, stab: 5 } }, { text: 'Push it through.', does: { stab: -5, leg: 9 } }] },
  { id: 'border', every: 15, at: (g, c) => nearby(g, c, o => o.id !== c.lord && c.id !== o.lord && !has(g, c.id, o.id, TIE.ally)), name: 'A fence in the wrong place', text: 'Villagers on both sides of the border with {other} have moved the fence again.', opts: [
    { text: 'Move it back together.', does: { dip: -4, like: 10 } }, { text: 'Leave it where it helps us.', does: { fame: 2, like: -14 } }, { text: 'Pay for the lost sheep.', does: { gold: -.6, like: 6 } }] },
  { id: 'wedding', every: 26, when: (g, c) => 'MESH'.includes(c.gov) && g.date.y < 1920, at: (g, c) => nearby(g, c, o => 'MESH'.includes(o.gov) && !c.rivals.includes(o.id)), name: 'A wedding', text: 'The court of {other} suggests a marriage. The food alone would be remembered.', opts: [
    { text: 'Celebrate for a week.', does: { gold: -1.8, like: 22, fame: 3 } }, { text: 'Politely decline.', does: { like: -4 } }] },
  { id: 'spy', every: 24, at: (g, c) => nearby(g, c, o => opinion(g, c.id, o.id) < 5), name: 'Someone is counting your guns', text: 'A guest from {other} was found sketching the walls of your capital.', opts: [
    { text: 'Send the sketch back, corrected.', does: { fame: 4, like: -6 } }, { text: 'Trade the guest for one of ours.', does: { dip: 6 } }, { text: 'Make it public.', does: { stab: 4, like: -20 } }] },
  { id: 'migrants', every: 22, at: (g, c) => { const n = nearby(g, c, o => isAtWar(g, o.id)); return n && { ...n, ...town(g, c) } }, name: 'People at the gate', text: 'Families from {other} have walked away from the war and reached {town}.', opts: [
    { text: 'Give them land.', does: { gold: -.8, souls: .05 } }, { text: 'Let them pass through.', does: { here: -1 } }, { text: 'Ask the young ones to enlist.', does: { men: .1, fame: -1 } }] },
  { id: 'veterans', every: 20, when: (g, c) => c.tired > 12, at: () => ({}), name: 'Old soldiers', text: 'They are home, they are owed money, and they still know how to march.', opts: [
    { text: 'Pay what is owed.', does: { gold: -2, tired: -8 } }, { text: 'Give them farms.', does: { tired: -5, calm: .5, leg: -4 } }, { text: 'Thank them warmly.', does: { stab: -5, tired: -2 }, w: .5 }] },
  { id: 'volunteers', every: 20, when: (g, c) => isAtWar(g, c.id), at: (g, c) => town(g, c), name: 'Volunteers', text: '{town} has raised a company of its own and wants to know where to go.', opts: [
    { text: 'To the front.', does: { men: .14 } }, { text: 'Home, to the harvest.', does: { calm: 1, fame: 1 } }] },
  { id: 'fair', every: 26, at: (g, c) => town(g, c), name: 'The great fair', text: 'Merchants from everywhere want to meet in {town} this year.', opts: [
    { text: 'Host it properly.', does: { gold: -1.5, trade: .07, dip: 6 } }, { text: 'Tax every stall.', does: { gold: 2, trade: -.01 } }] },
  { id: 'rail', every: 26, when: (g, c) => c.tech[1] >= 8 && g.date.y < 1960, at: (g, c) => town(g, c, p => lacks(g, p, 'railway')), name: 'Engineers with a map', text: 'A company wants to lay track through {town} and needs you to sign first.', opts: [
    { text: 'Sign and share the cost.', does: { gold: -2, gift: B.railway } }, { text: 'Not through my hunting ground.', does: { leg: 4 } }] },
  { id: 'lab', every: 26, when: (g, c) => c.tech[3] >= 10, at: (g, c) => town(g, c), name: 'An unexpected result', text: 'A laboratory in {town} repeated the experiment four times. It still works.', opts: [
    { text: 'Publish it.', does: { fame: 5, know: 8 } }, { text: 'Patent it.', does: { gold: 3 } }, { text: 'Fund ten more of these.', does: { gold: -2.5, know: 18 } }] },
  { id: 'claimant', every: 40, when: (g, c) => !c.lord, at: (g, c) => { for (const p of c.land) for (const q of g.w.near[p]) if (g.owner[q] > 0 && g.owner[q] !== c.id && !c.claims[q] && !g.cores[q].includes(c.id) && g.dice.chance(.2)) return { p: q, who: g.owner[q] }; return null }, name: 'An old map', text: 'The archive has a map on which {town} is yours. The ink looks almost dry.', opts: [
    { text: 'What a find.', does: { claim: 1, like: -8 } }, { text: 'Send it to {other} as a gift.', does: { like: 14, dip: 3 } }] },
  { id: 'tremor', every: 60, at: (g, c) => town(g, c, p => [2, 3].includes(g.w.terrain[p])), name: 'The ground moved', text: 'It lasted less than a minute. Half of {town} is standing.', opts: [
    { text: 'Everything they need.', does: { gold: -3, souls: -.03, here: 2, fame: 2 } }, { text: 'What we can spare.', does: { gold: -1, souls: -.05, here: -2 } }] },
  { id: 'golden', every: 70, when: (g, c) => c.stab > 70 && !c.loans, at: () => ({}), name: 'Good years', text: 'Nobody can say exactly when it started, but things are going well.', opts: [
    { text: 'Long may it last.', does: { good: 60 } }, { text: 'Save for worse ones.', does: { gold: 5, stab: 4 } }] },
]
const BY_ID = Object.fromEntries(EVENTS.map(e => [e.id, e]))

// ---------- the sky: computed, not invented ----------
// Comets that really came, and two stars that really exploded. Halley's returns are the dates of closest approach to the Sun.
const COMETS = [[1456, 6, 'Halley’s Comet'], [1531, 8, 'Halley’s Comet'], [1577, 11, 'The Great Comet'], [1607, 10, 'Halley’s Comet'], [1680, 12, 'The Great Comet'], [1682, 9, 'Halley’s Comet'], [1744, 3, 'A comet with six tails'], [1759, 3, 'Halley’s Comet'],
  [1811, 10, 'The Great Comet'], [1835, 11, 'Halley’s Comet'], [1843, 3, 'The Great March Comet'], [1858, 10, 'Donati’s Comet'], [1882, 9, 'The Great Comet'], [1910, 4, 'Halley’s Comet'], [1986, 2, 'Halley’s Comet'], [1997, 4, 'Comet Hale–Bopp'], [2061, 7, 'Halley’s Comet'], [2134, 3, 'Halley’s Comet']]
const NOVAE = [[1572, 11, 'A new star in Cassiopeia', 'It is bright enough to see at noon.'], [1604, 10, 'A new star in Ophiuchus', 'It outshines every other star in the night.']]

/** Runs on the first of the month: anything worth looking up for? Returns { name, text, kind, sign } or null. */
export function skyNews(g) {
  const { y, m } = g.date
  for (const [a, b, name] of COMETS) if (a === y && b === m) return { kind: 'comet', name, text: `${name} hangs over the whole world for weeks. Everyone has an opinion about it.` }
  for (const [a, b, name, text] of NOVAE) if (a === y && b === m) return { kind: 'nova', name, text: `${text} Nobody has a book that explains it.` }
  // Jupiter passes Saturn about every twenty years
  const jd = julianDay(y, m, 1) - .5, d = k => { const a = place('Jupiter', jd + k).lon - place('Saturn', jd + k).lon; return ((a + 540) % 360) - 180 }
  const now = d(0), then = d(30)
  if (now <= 0 && then > 0 && Math.abs(now) < 20 && (g.lastMeet ?? -99) < g.month - 60) {
    g.lastMeet = g.month
    const lon = place('Jupiter', jd + 30 * Math.abs(now) / (Math.abs(now) + then)).lon, sign = Math.floor(lon / 30)
    return { kind: 'meet', name: 'The great conjunction', sign, text: `Jupiter passes Saturn in ${SIGNS[sign].name}. It happens once in twenty years, and every faction born under ${SIGNS[sign].name} takes it as a compliment.` }
  }
  return null
}
/** Eclipses of the coming month: new or full Moon close enough to the Sun's path. Good to a few hours, which is enough to know that one happens. */
export function eclipse(g) {
  const jd = julianDay(g.date.y, g.date.m, 1) - .5
  let last = null
  for (let h = 0; h <= 31 * 24; h += 3) {
    const t = jd + h / 24, moon = place('Moon', t), sun = place('Sun', t), a = ((moon.lon - sun.lon) % 360 + 540) % 360 - 180
    if (last && last.a < 0 && a >= 0 && a - last.a < 10 && Math.abs(moon.lat) < .95) return { sun: true, day: Math.min(28, 1 + Math.floor(h / 24)), lat: moon.lat }
    last = { a }
  }
  return null
}

const SKY_CHOICES = [
  { text: 'It is a warning. Light the candles.', does: { calm: 1, know: -4 } }, { text: 'Measure it.', does: { know: 12, fame: 2 } }, { text: 'It is obviously about us.', does: { leg: 12, stab: -2 } }]
const MEET_CHOICES = [{ text: 'Announce a new age.', does: { leg: 15, fame: 4 } }, { text: 'Use the good mood.', does: { stab: 8, calm: 1 } }, { text: 'Plan for the next twenty years.', does: { know: 14 } }]

// ---------- running them ----------
const fill = (g, x, s) => s.replace('{town}', x.p >= 0 ? g.pname[x.p] : 'the capital').replaceAll('{other}', x.who ? g.civs[x.who].name : 'the neighbours')
/** What the player sees: title, text and answers with their results spelled out. */
export function eventCard(g, e) {
  const c = g.civs[g.player], x = e.x
  if (e.sky) return { name: e.sky.name, text: e.sky.text, sky: e.sky, opts: (e.sky.kind === 'meet' ? MEET_CHOICES : SKY_CHOICES).map(o => ({ text: o.text, effect: tell(g, c, o.does, x) })) }
  const k = BY_ID[e.id]
  return { name: k.name, text: fill(g, x, k.text), p: x.p, who: x.who, opts: k.opts.map(o => ({ text: fill(g, x, o.text), effect: tell(g, c, o.does, x) })) }
}
export function chooseEvent(g, e, i) {
  const c = g.civs[g.player], o = e.sky ? (e.sky.kind === 'meet' ? MEET_CHOICES : SKY_CHOICES)[i] : BY_ID[e.id].opts[i]
  g.events.splice(g.events.indexOf(e), 1)
  if (stillFits(g, c, e)) carry(g, c, o.does, e.x)
}
const stillFits = (g, c, e) => !e.x || (e.x.p === undefined || e.id === 'claimant' ? true : g.owner[e.x.p] === c.id) && (!e.x.who || g.civs[e.x.who].alive)

export function monthlyEvents(g) {
  const { dice } = g
  g.events ||= []
  for (const c of g.civs) {
    if (!c?.id || !c.alive || !c.land.length) continue
    // about one event a year for the player, one in two years for everyone else
    if (!dice.chance(c.id === g.player ? .11 : .045)) continue
    const list = EVENTS.filter(e => (c.flags['e' + e.id] ?? -999) < g.month - e.every * 5 && (!e.when || e.when(g, c)))
    if (!list.length) continue
    const e = dice.weigh(list, k => 1 / k.every), x = e.at(g, c)
    if (!x) continue
    c.flags['e' + e.id] = g.month
    if (c.id === g.player) { if (g.events.length < 3) g.events.push({ n: g.eventSeq = (g.eventSeq || 0) + 1, id: e.id, x, day: g.day }) } else carry(g, c, dice.weigh(e.opts, o => (o.w ?? 1) * (o.does.gold < 0 && c.gold < -o.does.gold * (c.inc?.in || 5) * 1.5 ? .05 : 1)).does, x)
  }
  const s = skyNews(g)
  if (s) {
    news(g, 'sky', `${s.name}${s.kind === 'meet' ? ` in ${SIGNS[s.sign].name}` : ''}. ${s.text}`, { weight: 2 })
    for (const c of g.civs) if (c?.id && c.alive && c.id !== g.player) carry(g, c, dice.pick(s.kind === 'meet' ? MEET_CHOICES : SKY_CHOICES).does, {})
    if (s.kind === 'meet') for (const c of g.civs) if (c?.id && c.alive && c.sign === s.sign) c.flags.golden = Math.max(c.flags.golden || 0, g.month + 48)
    if (g.player && g.civs[g.player].alive) g.events.push({ n: g.eventSeq = (g.eventSeq || 0) + 1, id: 'sky', sky: s, x: {}, day: g.day })
  }
  const e = eclipse(g)
  if (e) news(g, 'sky', `An eclipse of the Sun on the ${e.day}${['th', 'st', 'nd', 'rd'][e.day % 10 > 3 || Math.floor(e.day / 10) === 1 ? 0 : e.day % 10]} of this month. Its shadow crosses ${e.lat > .45 ? 'the far north' : e.lat < -.45 ? 'the far south' : 'the middle of the globe'}.`, { weight: 0 })
}
export { gap, modsOf, regsOf }
