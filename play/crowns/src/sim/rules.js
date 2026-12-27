// Every number and name of the rules, in one place. No state and no logic, so the balance can be read top to bottom.

// ---------- the zodiac ----------
export const ELEMENTS = [
  { name: 'Fire', col: '#e0684a', mods: { attack: .06 }, text: 'attack +6%' },
  { name: 'Earth', col: '#b0a05a', mods: { tax: .06, prod: .06 }, text: 'tax and production +6%' },
  { name: 'Air', col: '#6fb3e6', mods: { research: .08 }, text: 'research +8%' },
  { name: 'Water', col: '#4fb39a', mods: { growth: .12, dip: .1 }, text: 'growth +12%, diplomacy +10%' },
]
export const MODES = [
  { name: 'Cardinal', mods: { speed: .1, claim: -.2 }, text: 'armies 10% faster, claims 20% cheaper' },
  { name: 'Fixed', mods: { defence: .06, fort: .15 }, text: 'defence +6%, forts 15% stronger' },
  { name: 'Mutable', mods: { build: -.1, legacy: .1 }, text: 'building 10% cheaper, legacy +10%' },
]
const S = (id, name, ruler, trait) => ({ id, name, ruler, trait })
export const SIGNS = [S('Ari', 'Aries', 'Mars', 'first through the door'), S('Tau', 'Taurus', 'Venus', 'slow to move, slower to leave'), S('Gem', 'Gemini', 'Mercury', 'two plans at once'),
  S('Can', 'Cancer', 'Moon', 'guards the harbour'), S('Leo', 'Leo', 'Sun', 'plays to the gallery'), S('Vir', 'Virgo', 'Mercury', 'counts everything twice'),
  S('Lib', 'Libra', 'Venus', 'weighs every deal'), S('Sco', 'Scorpio', 'Mars', 'never forgets'), S('Sag', 'Sagittarius', 'Jupiter', 'looks past the map'),
  S('Cap', 'Capricorn', 'Saturn', 'builds in stone'), S('Aqu', 'Aquarius', 'Saturn', 'does it differently'), S('Pis', 'Pisces', 'Jupiter', 'follows the tide')]
  .map((s, i) => ({ ...s, i, el: i % 4, mode: i % 3 }))
export const SIGN_ID = Object.fromEntries(SIGNS.map(s => [s.id, s.i]))
// What the angle between two signs does to the opinion two factions have of each other.
export const ASPECTS = [
  { name: 'Conjunction', deg: 0, op: 12, plain: 'the same sign' }, { name: 'Semisextile', deg: 30, op: 0, plain: 'next-door signs' }, { name: 'Sextile', deg: 60, op: 10, plain: 'two signs apart' },
  { name: 'Square', deg: 90, op: -14, plain: 'three signs apart' }, { name: 'Trine', deg: 120, op: 18, plain: 'the same element' }, { name: 'Quincunx', deg: 150, op: -5, plain: 'five signs apart' },
  { name: 'Opposition', deg: 180, op: -20, plain: 'straight across' }]
export const aspectOf = (a, b) => { const d = Math.abs(a - b) % 12; return ASPECTS[Math.min(d, 12 - d)] }
// A planet standing in your sign this month. Small on purpose: it should tip a close call, not decide a war.
export const TRANSITS = {
  Sun: { mods: { legacy: .1 }, text: 'your season: legacy +10%' }, Moon: null, Mercury: { mods: { research: .05 }, back: { research: -.05 }, text: 'research +5%', backText: 'running backwards: research −5%' },
  Venus: { mods: { dip: .1 }, back: { dip: -.05 }, text: 'diplomacy +10%', backText: 'running backwards: diplomacy −5%' }, Mars: { mods: { attack: .05 }, back: { attack: -.03 }, text: 'attack +5%', backText: 'running backwards: attack −3%' },
  Jupiter: { mods: { tax: .05, growth: .1 }, text: 'tax +5%, growth +10%' }, Saturn: { mods: { fort: .1, prod: -.04 }, text: 'forts +10%, production −4%' },
  Uranus: { mods: { research: .04, unrest: .4 }, text: 'research +4%, a little more unrest' }, Neptune: { mods: { morale: .03 }, text: 'morale +3%' },
}

// ---------- government and law ----------
export const GOVS = {
  M: { name: 'Monarchy', mods: { stab: .15, dip: .05, vassal: .1 }, text: 'stability returns faster, vassals pay 10% more' },
  E: { name: 'Empire', mods: { core: -.15, over: .25, vassal: .1 }, text: 'integrates land 15% cheaper, rules 25% more land without strain' },
  R: { name: 'Republic', mods: { prod: .08, research: .06, manpower: -.1 }, text: 'production +8%, research +6%, manpower −10%' },
  T: { name: 'Theocracy', mods: { unrest: -1.2, tax: .05, research: -.05 }, text: 'less unrest, tax +5%, research −5%' },
  S: { name: 'Sultanate', mods: { tax: .07, cav: .1 }, text: 'tax +7%, cavalry +10%' },
  H: { name: 'Horde', mods: { speed: .15, cav: .2, cavCost: -.3, tax: -.15 }, text: 'fast, cheap and strong cavalry, tax −15%' },
  C: { name: 'Confederation', mods: { manpower: .2, upkeep: -.15, research: -.08 }, text: 'manpower +20%, armies 15% cheaper, research −8%' },
}
export const LAWS = [
  { id: 'service', name: 'Military service', opts: [
    { name: 'Volunteers', mods: { manpower: -.3, morale: .05 }, text: 'manpower −30%, morale +5%' }, { name: 'Levy', mods: {}, text: 'no change' },
    { name: 'Conscription', mods: { manpower: .4, prod: -.05, unrest: .5 }, tech: 5, text: 'manpower +40%, production −5%, some unrest' },
    { name: 'Everyone serves', mods: { manpower: 1, prod: -.2, unrest: 2, growth: -.3 }, tech: 8, text: 'manpower +100%, production −20%, high unrest' }] },
  { id: 'trade', name: 'Trade', opts: [
    { name: 'Guilds', mods: {}, text: 'no change' }, { name: 'Tolls', mods: { tax: .06, prod: -.04 }, text: 'tax +6%, production −4%' },
    { name: 'Free trade', mods: { prod: .1, tax: -.03, dip: .05 }, tech: 4, text: 'production +10%, tax −3%, diplomacy +5%' },
    { name: 'State industry', mods: { build: -.15, prod: .04, growth: -.1 }, tech: 9, text: 'building −15%, production +4%, growth −10%' }] },
  { id: 'rule', name: 'Rule of the provinces', opts: [
    { name: 'Local custom', mods: { unrest: -.5, tax: -.04 }, text: 'less unrest, tax −4%' }, { name: 'Royal governors', mods: {}, text: 'no change' },
    { name: 'Central rule', mods: { tax: .08, core: .1, unrest: .5 }, tech: 3, text: 'tax +8%, integration 10% dearer, some unrest' },
    { name: 'Federation', mods: { over: .3, unrest: -.8, tax: -.02 }, tech: 6, text: 'rules 30% more land, less unrest, tax −2%' }] },
  { id: 'learning', name: 'Learning', opts: [
    { name: 'A few scholars', mods: { research: -.05 }, cost: -.02, text: 'research −5%, saves 2% of income' }, { name: 'Court schools', mods: {}, cost: 0, text: 'no change' },
    { name: 'Public schools', mods: { research: .12 }, cost: .05, tech: 5, text: 'research +12%, costs 5% of income' }, { name: 'Free universities', mods: { research: .22, unrest: .3 }, cost: .1, tech: 9, text: 'research +22%, costs 10% of income' }] },
  { id: 'abroad', name: 'Stance abroad', opts: [
    { name: 'Keep to ourselves', mods: { unrest: -.4, dip: -.1 }, text: 'less unrest, diplomacy −10%' }, { name: 'Balanced', mods: {}, text: 'no change' },
    { name: 'Open doors', mods: { dip: .15, prod: .03, spy: -.1 }, text: 'diplomacy +15%, production +3%' }, { name: 'Expansion', mods: { claim: -.25, ae: .1, morale: .03 }, text: 'claims 25% cheaper, morale +3%, neighbours worry 10% more' }] },
]
export const TAX = [
  { name: 'Light', tax: .72, unrest: -1.4, growth: .15 }, { name: 'Fair', tax: 1, unrest: 0, growth: 0 }, { name: 'Heavy', tax: 1.28, unrest: 1.6, growth: -.12 }, { name: 'Crushing', tax: 1.6, unrest: 4.2, growth: -.35 }]
export const UPKEEP = [{ name: 'Half pay', pay: .5, morale: .72 }, { name: 'Reduced', pay: .75, morale: .88 }, { name: 'Full pay', pay: 1, morale: 1 }, { name: 'War chest', pay: 1.35, morale: 1.08 }]

// ---------- technology: four branches, each level with the year it really appeared ----------
export const BRANCHES = [
  { id: 'admin', name: 'Administration', does: 'tax +2.5%, integration −2%, more land without strain', mods: { tax: .025, core: -.02, over: .06 }, steps: [
    [1400, 'Royal courts'], [1460, 'Standing councils'], [1500, 'Printed decrees'], [1550, 'Land registers'], [1620, 'Ministries'], [1690, 'Professional clerks'], [1787, 'Written constitutions'], [1815, 'National surveys'], [1845, 'Telegraph'],
    [1880, 'Trained civil service'], [1913, 'Income tax'], [1930, 'Radio'], [1950, 'Social insurance'], [1975, 'Databases'], [2000, 'Services online'], [2020, 'Open data'], [2045, 'Automated paperwork']] },
  { id: 'economy', name: 'Economy', does: 'production +4%, new buildings', mods: { prod: .04 }, steps: [
    [1400, 'Crop rotation'], [1470, 'Double-entry accounts'], [1510, 'Ocean trade'], [1602, 'Joint-stock companies'], [1694, 'Banks of issue'], [1760, 'Canals'], [1776, 'Steam engines'], [1800, 'Factories'], [1835, 'Railways'],
    [1865, 'Cheap steel'], [1890, 'Electricity'], [1913, 'Assembly lines'], [1956, 'Container shipping'], [1971, 'Microchips'], [1995, 'The web'], [2015, 'Cheap solar'], [2050, 'Fusion power']] },
  { id: 'military', name: 'Military', does: 'attack and defence +6%, wider battle lines', mods: { attack: .06, defence: .06 }, steps: [
    [1400, 'Plate and longbows'], [1450, 'Field cannon'], [1500, 'Pike squares'], [1530, 'Star forts'], [1595, 'Volley fire'], [1650, 'Flintlocks'], [1700, 'Bayonets'], [1760, 'Horse artillery'], [1794, 'Citizen armies'],
    [1850, 'Rifled guns'], [1885, 'Machine guns'], [1916, 'Tanks and aircraft'], [1939, 'Motorised war'], [1950, 'Jets and radar'], [1975, 'Guided missiles'], [2005, 'Networks and drones'], [2040, 'Autonomous machines']] },
  { id: 'society', name: 'Society', does: 'growth +5%, manpower +3%, research +3%', mods: { growth: .05, manpower: .03, research: .03 }, steps: [
    [1400, 'Almanacs'], [1470, 'Printed books'], [1530, 'New crops'], [1570, 'Anatomy'], [1610, 'Telescopes'], [1662, 'Scientific societies'], [1751, 'Encyclopedias'], [1798, 'Vaccination'], [1840, 'Public health'],
    [1870, 'Germ theory'], [1910, 'Fertiliser'], [1943, 'Antibiotics'], [1961, 'Space flight'], [1968, 'High-yield crops'], [2003, 'Genome maps'], [2020, 'mRNA vaccines'], [2050, 'Ageing slowed']] },
]
export const MAXTECH = 16

// ---------- armies ----------
export const ARMS = {
  inf: { name: 'Infantry', cost: 9, pay: .3, atk: 1, def: 1, tiers: [[0, 'Spears and bows'], [2, 'Pikemen'], [4, 'Musketeers'], [6, 'Line infantry'], [9, 'Riflemen'], [12, 'Motor infantry'], [15, 'Networked infantry']] },
  cav: { name: 'Cavalry', cost: 20, pay: .62, atk: 1.75, def: .85, tiers: [[0, 'Knights'], [2, 'Lancers'], [5, 'Dragoons'], [7, 'Hussars'], [11, 'Tanks'], [15, 'Drone armour']] },
  art: { name: 'Artillery', cost: 28, pay: .85, atk: 1.5, def: .35, tiers: [[0, 'Catapults'], [1, 'Bombards'], [3, 'Field guns'], [7, 'Horse guns'], [9, 'Rifled guns'], [11, 'Howitzers'], [14, 'Missiles']] },
}
export const unitName = (arm, lvl) => { let n = ''; for (const [at, name] of ARMS[arm].tiers) if (lvl >= at) n = name; return n }
export const TERRAIN = [
  { name: 'Plains', def: 0, width: 1, grow: 1 }, { name: 'Farmland', def: 0, width: 1, grow: 1.25 }, { name: 'Hills', def: .12, width: .85, grow: .9 }, { name: 'Mountains', def: .28, width: .6, grow: .7 }, { name: 'Forest', def: .15, width: .8, grow: .85 },
  { name: 'Jungle', def: .2, width: .7, grow: .8 }, { name: 'Steppe', def: 0, width: 1.1, grow: .8 }, { name: 'Desert', def: .05, width: 1, grow: .5 }, { name: 'Tundra', def: .08, width: .9, grow: .45 }, { name: 'Marsh', def: .2, width: .65, grow: .8 }]

// ---------- buildings ----------
export const BUILDINGS = [
  { id: 'market', name: 'Market', cost: 60, months: 8, at: 0, does: 'tax +15%' },
  { id: 'farm', name: 'Farm estate', cost: 50, months: 8, at: 0, does: 'growth +25%' },
  { id: 'workshop', name: 'Workshop', cost: 75, months: 10, at: 0, does: 'production +20%' },
  { id: 'barracks', name: 'Barracks', cost: 70, months: 9, at: 0, does: 'manpower +30%, room for 1 more regiment' },
  { id: 'road', name: 'Roads', cost: 55, months: 10, at: 0, does: 'armies 25% faster here, production +8%' },
  { id: 'port', name: 'Port', cost: 90, months: 12, at: 0, coast: 1, does: 'production +15%, room for 3 more ships' },
  { id: 'court', name: 'Courthouse', cost: 80, months: 12, at: 1, does: 'unrest −1.5, integration 20% faster' },
  { id: 'school', name: 'University', cost: 160, months: 18, at: 2, branch: 3, does: 'research +1' },
  { id: 'observatory', name: 'Observatory', cost: 140, months: 16, at: 3, branch: 3, one: 1, does: 'legacy +10%, good transits count one and a half times' },
  { id: 'factory', name: 'Factory', cost: 320, months: 20, at: 7, does: 'production +40%' },
  { id: 'railway', name: 'Railway', cost: 260, months: 18, at: 8, does: 'armies 60% faster here, production +15%' },
  { id: 'power', name: 'Power plant', cost: 480, months: 24, at: 10, does: 'production +30%, research +0.5' },
]
export const B = Object.fromEntries(BUILDINGS.map((b, i) => [b.id, i]))
export const FORTS = ['No fort', 'Palisade', 'Castle', 'Star fort', 'Fortress ring', 'Bunker line', 'Air defence zone']
export const INVEST = [
  { id: 'tax', name: 'Tax offices', does: 'tax efficiency +4%' }, { id: 'eco', name: 'Trades', does: 'economy +8%' }, { id: 'pop', name: 'Homesteads', does: 'population +2%' }]

// ---------- goods: price per unit, and what being the world's largest producer gives ----------
export const GOODS = {
  grain: [1, { growth: .08 }, 'growth +8%'], rice: [1.1, { growth: .08 }, 'growth +8%'], livestock: [1, { manpower: .05 }, 'manpower +5%'], fish: [1, { growth: .05 }, 'growth +5%'], wine: [1.6, { stab: .1 }, 'stability +10%'],
  timber: [1.1, { build: -.05 }, 'building −5%'], fur: [1.5, { dip: .05 }, 'diplomacy +5%'], wool: [1.2, { tax: .03 }, 'tax +3%'], cotton: [1.6, { prod: .04 }, 'production +4%'], silk: [2.6, { dip: .08 }, 'diplomacy +8%'],
  spices: [2.8, { tax: .05 }, 'tax +5%'], sugar: [2.2, { tax: .04 }, 'tax +4%'], coffee: [2, { research: .05 }, 'research +5%'], tea: [2, { morale: .03 }, 'morale +3%'], tobacco: [2, { tax: .03 }, 'tax +3%'], ivory: [2.4, { dip: .05 }, 'diplomacy +5%'],
  salt: [1.3, { upkeep: -.04 }, 'armies 4% cheaper'], iron: [1.7, { attack: .04 }, 'attack +4%'], copper: [1.5, { defence: .04 }, 'defence +4%'], gold: [4, { tax: .05 }, 'tax +5%'], silver: [3, { tax: .04 }, 'tax +4%'], gems: [2.8, { dip: .06 }, 'diplomacy +6%'],
  coal: [1.4, { prod: .05 }, 'production +5%'], oil: [1.2, { speed: .06 }, 'armies 6% faster'], horses: [1.5, { cav: .08 }, 'cavalry +8%'], marble: [1.4, { build: -.06 }, 'building −6%'], incense: [2, { unrest: -.4 }, 'less unrest'], dyes: [1.9, { prod: .03 }, 'production +3%'],
}
/** Prices move with the centuries: nobody pays for oil in 1450, and spices stop being rare. */
export function price(good, year) {
  const base = GOODS[good][0]
  if (good === 'oil') return year < 1859 ? .6 : base * (1 + Math.min(2.6, (year - 1859) / 40))
  if (good === 'coal') return year < 1700 ? .8 : year < 1950 ? base * (1 + Math.min(1.2, (year - 1700) / 120)) : base * 1.6
  if (['spices', 'ivory', 'fur', 'dyes', 'incense', 'silk'].includes(good)) return year < 1700 ? base : Math.max(1, base * (1 - (year - 1700) / 420))
  return base
}

// ---------- legacies: five groups of four steps, paid for with legacy points ----------
export const LEGACIES = [
  { name: 'Crown', steps: [['Royal mint', { tax: .05 }, 'tax +5%'], ['Fair courts', { unrest: -.8 }, 'less unrest'], ['Great survey', { core: -.2 }, 'integration −20%'], ['Eternal capital', { over: .35, stab: .3 }, 'rules 35% more land, stability returns faster']] },
  { name: 'Coin', steps: [['Trade fairs', { prod: .06 }, 'production +6%'], ['Master builders', { build: -.15 }, 'building −15%'], ['Merchant fleet', { prod: .08, ships: 6 }, 'production +8%, 6 more ships'], ['World market', { prod: .1, tax: .06 }, 'production +10%, tax +6%']] },
  { name: 'Sword', steps: [['Drill yards', { morale: .06 }, 'morale +6%'], ['War college', { attack: .06, general: 1 }, 'attack +6%, better generals'], ['Supply trains', { upkeep: -.12, speed: .1 }, 'armies 12% cheaper and 10% faster'], ['Old guard', { attack: .06, defence: .06, morale: .05 }, 'attack, defence +6%, morale +5%']] },
  { name: 'Word', steps: [['Embassies', { dip: .15 }, 'diplomacy +15%'], ['Good name', { ae: -.15 }, 'neighbours worry 15% less'], ['Loyal vassals', { vassal: .25, liberty: -15 }, 'vassals pay 25% more and grumble less'], ['Concert of nations', { dip: .2, ae: -.15 }, 'diplomacy +20%, neighbours worry 15% less']] },
  { name: 'Lamp', steps: [['Village schools', { research: .06 }, 'research +6%'], ['Physicians', { growth: .15 }, 'growth +15%'], ['Star charts', { transit: .5, research: .05 }, 'transits count half as much again, research +5%'], ['Golden age', { research: .12, growth: .1, prod: .05 }, 'research +12%, growth +10%, production +5%']] },
]
export const legacyCost = owned => 40 + owned * 22

export const SEATS = [
  { id: 'steward', name: 'Steward', mods: k => ({ tax: .02 * k, unrest: -.15 * k }), text: k => `tax +${2 * k}%, a little less unrest` },
  { id: 'banker', name: 'Banker', mods: k => ({ prod: .025 * k, build: -.02 * k }), text: k => `production +${2.5 * k}%, building −${2 * k}%` },
  { id: 'marshal', name: 'Marshal', mods: k => ({ morale: .015 * k, manpower: .04 * k }), text: k => `morale +${1.5 * k}%, manpower +${4 * k}%` },
  { id: 'envoy', name: 'Envoy', mods: k => ({ dip: .06 * k, ae: -.02 * k }), text: k => `diplomacy +${6 * k}%, neighbours worry ${2 * k}% less` },
]

// ---------- all the plain constants ----------
export const R = {
  crownIncome: 1.1, warScoreWhite: 0, claimCost: 22, allyCost: 15, pactCost: 8, gaugeCost: 5, truce: 60 /* months */, claimMonths: 6, recruitDays: 45,
  coreMonths: 30, coreGold: 9, settleGold: 55, settleMonths: 20, shipCost: 14, shipPay: .06, fortCost: 65, fortPay: .22, generalCost: 25, loanRate: .005,
  menPerRegiment: 1000, retreatMorale: .12, aeLimit: 45,
}
