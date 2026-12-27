// The map that never changes: provinces, borders, seas and the routes between them.
import { km, unpack, Heap } from '../core/util.js'

export function loadWorld(raw) {
  const q = raw.q, P = raw.provinces.length, S = raw.seas.length
  const w = {
    P, S, N: P + S, terrains: raw.terrain, goods: raw.goods,
    code: [], country: raw.countries.map(c => ({ code: c[0], name: c[1], region: c[2], gdp: c[3], full: c[4] })),
    name: raw.provinces.map(p => p[0]), land: Uint8Array.from(raw.provinces, p => p[1]),
    lon: new Float32Array(P + S), lat: new Float32Array(P + S), km2: Float32Array.from(raw.provinces, p => p[4]),
    people: Float32Array.from(raw.provinces, p => p[5]), terrain: Uint8Array.from(raw.provinces, p => p[6]), good: Uint8Array.from(raw.provinces, p => p[7]), cap: Uint8Array.from(raw.provinces, p => p[8]),
    seaName: raw.seas.map(s => s[0]), shore: raw.shore, deep: new Uint8Array(S).fill(1), arcs: [], rings: raw.provinces.map(() => []), near: [], way: [],
  }
  raw.provinces.forEach((p, i) => { w.lon[i] = p[2] / q; w.lat[i] = p[3] / q; w.code.push(raw.countries[p[1]][0]) })
  raw.seas.forEach((s, i) => { w.lon[P + i] = s[1] / q; w.lat[P + i] = s[2] / q })

  // border lines, each stored once and shared by the land on both sides
  let f = unpack(raw.arcs[1]), i = 0
  const border = raw.provinces.map(() => new Map())
  for (let n = raw.arcs[0]; n--;) {
    const len = f[i], a = f[i + 1], b = f[i + 2], pts = new Float32Array(len * 2)
    i += 3
    let x = 0, y = 0, long = 0
    for (let k = 0; k < len; k++) {
      x += f[i++]; y += f[i++]
      pts[k * 2] = x / q; pts[k * 2 + 1] = y / q
      if (k) long += km(pts[k * 2 - 2], pts[k * 2 - 1], pts[k * 2], pts[k * 2 + 1])
    }
    w.arcs.push({ a, b, pts })
    if (b >= 0) { border[a].set(b, (border[a].get(b) || 0) + long); border[b].set(a, (border[b].get(a) || 0) + long) }
  }
  f = unpack(raw.rings[1]); i = 0
  for (let n = raw.rings[0]; n--;) { const p = f[i], len = f[i + 1]; w.rings[p].push(f.slice(i + 2, i + 2 + len)); i += 2 + len }

  // land neighbours first (near), then every way an army can go (way): land, narrow water, open sea
  const link = (a, b, kind) => {
    const d = Math.max(60, km(w.lon[a], w.lat[a], w.lon[b], w.lat[b]))
    w.way[a].push({ to: b, km: d, kind }); w.way[b].push({ to: a, km: d, kind })
  }
  for (let k = 0; k < P + S; k++) w.way.push([])
  border.forEach((m, a) => { w.near.push([...m.keys()]); for (const b of m.keys()) if (b > a) link(a, b, 0) })
  for (const [a, b] of raw.hops) { w.near[a].push(b); w.near[b].push(a); link(a, b, 1) }
  raw.shore.forEach((list, a) => { for (const s of list) { link(a, P + s, 2); w.deep[s] = 0 } })
  for (const [a, b] of raw.sealinks) link(P + a, P + b, 3)
  w.byName = new Map()
  w.name.forEach((n, k) => { w.byName.set(w.code[k] + ':' + n, k); if (!w.byName.has(n)) w.byName.set(n, k) })
  return w
}

export const isSea = (w, node) => node >= w.P
export const nodeName = (g, node) => node >= g.w.P ? g.w.seaName[node - g.w.P] : g.pname[node]

/** Shortest route from a to b over nodes that may be entered. Returns the nodes after a, or null. */
export function route(w, a, b, enter, limit = Infinity) {
  if (a === b) return []
  const cost = new Map([[a, 0]]), from = new Map(), heap = new Heap()
  heap.push(0, a)
  while (heap.size) {
    const [c, n] = heap.pop()
    if (n === b) { const out = []; for (let k = b; k !== a; k = from.get(k)) out.push(k); return out.reverse() }
    if (c > cost.get(n) || c > limit) continue
    for (const e of w.way[n]) {
      if (e.to !== b && !enter(e.to) || e.to === b && !enter(e.to, true)) continue
      const t = c + e.km * (e.kind === 2 ? 1.6 : e.kind === 3 ? .45 : 1 + (e.to < w.P ? SLOW[w.terrain[e.to]] : 0))
      if (t < (cost.get(e.to) ?? Infinity)) { cost.set(e.to, t); from.set(e.to, n); heap.push(t, e.to) }
    }
  }
  return null
}
//            plains farm hills mount. forest jungle steppe desert tundra marsh
export const SLOW = [0, 0, .25, .7, .25, .55, 0, .3, .4, .5]
