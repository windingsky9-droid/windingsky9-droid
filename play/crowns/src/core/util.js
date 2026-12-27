// Small helpers with no knowledge of the game.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
export const RAD = Math.PI / 180
export const sum = (a, f = x => x) => { let s = 0; for (const x of a) s += f(x); return s }

/** Random numbers that can be saved and replayed: the whole state is one integer. */
export class Dice {
  constructor(seed) { this.s = seed >>> 0 || 1 }
  next() {
    let t = this.s = this.s + 0x6D2B79F5 | 0
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)) }
  chance(p) { return this.next() < p }
  pick(list) { return list[Math.floor(this.next() * list.length)] }
  weigh(list, w) {
    let t = 0
    for (const x of list) t += Math.max(0, w(x))
    let r = this.next() * t
    for (const x of list) { r -= Math.max(0, w(x)); if (r <= 0) return x }
    return list[list.length - 1]
  }
}

export function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Great-circle distance in kilometres. */
export function km(lon1, lat1, lon2, lat2) {
  const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** The map's numbers: zig-zag, seven bits at a time, base64 around it. */
export function unpack(b64) {
  const raw = atob(b64), out = []
  let v = 0, shift = 0
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i)
    v |= (c & 127) << shift
    if (c & 128) shift += 7
    else { out.push(v >>> 1 ^ -(v & 1)); v = 0; shift = 0 }
  }
  return out
}

/** A small binary heap of [cost, item] for route finding. */
export class Heap {
  constructor() { this.a = [] }
  get size() { return this.a.length }
  push(cost, item) {
    const a = this.a
    let i = a.length
    a.push([cost, item])
    while (i) {
      const p = i - 1 >> 1
      if (a[p][0] <= cost) break
      a[i] = a[p]; i = p
    }
    a[i] = [cost, item]
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop()
    if (a.length) {
      let i = 0
      for (;;) {
        let k = 2 * i + 1
        if (k >= a.length) break
        if (k + 1 < a.length && a[k + 1][0] < a[k][0]) k++
        if (a[k][0] >= last[0]) break
        a[i] = a[k]; i = k
      }
      a[i] = last
    }
    return top
  }
}

// ---------- the calendar (Gregorian all the way through) ----------
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const leap = y => y % 4 === 0 && y % 100 !== 0 || y % 400 === 0
export const monthDays = (y, m) => m === 2 && leap(y) ? 29 : DAYS[m - 1]
export function julianDay(y, m, d) {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
}
export const dateText = ({ y, m, d }) => `${d} ${MONTHS[m - 1]} ${y}`

// ---------- numbers for people ----------
export function short(n) {
  const a = Math.abs(n)
  if (a >= 1e9) return (n / 1e9).toFixed(a >= 1e10 ? 0 : 1) + 'bn'
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M'
  if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'k'
  return a >= 100 || Number.isInteger(n) ? Math.round(n).toLocaleString('en-US') : n.toFixed(1)
}
export const signed = (n, digits = 1) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(digits)
export const percent = n => (n >= 0 ? '+' : '−') + Math.round(Math.abs(n) * 100) + '%'
