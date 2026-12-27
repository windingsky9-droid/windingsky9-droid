// Where the planets really were. Orbits: JPL's "Keplerian elements for approximate positions of the major planets"
// (Standish and Williams), the table valid from 3000 BC to 3000 AD. The Moon uses the largest terms of the standard series.
import { RAD, julianDay } from '../core/util.js'

const ORBITS = {
  Mercury: [.38709843, 0, .20563661, .00002123, 7.00559432, -.00590158, 252.25166724, 149472.67486623, 77.45771895, .15940013, 48.33961819, -.12214182],
  Venus: [.72332102, -.00000026, .00676399, -.00005107, 3.39777545, .00043494, 181.9797085, 58517.8156026, 131.76755713, .05679648, 76.67261496, -.27274174],
  Earth: [1.00000018, -.00000003, .01673163, -.00003661, -.00054346, -.01337178, 100.46691572, 35999.37306329, 102.93005885, .3179526, -5.11260389, -.24123856],
  Mars: [1.52371243, .00000097, .09336511, .00009149, 1.85181869, -.00724757, -4.56813164, 19140.29934243, -23.91744784, .45223625, 49.71320984, -.26852431],
  Jupiter: [5.20248019, -.00002864, .0485359, .00018026, 1.29861416, -.00322699, 34.33479152, 3034.90371757, 14.27495244, .18199196, 100.29282654, .13024619, -.00012452, .0606406, -.35635438, 38.35125],
  Saturn: [9.54149883, -.00003065, .05550825, -.00032044, 2.49424102, .00451969, 50.07571329, 1222.11494724, 92.86136063, .54179478, 113.63998702, -.25015002, .00025899, -.13434469, .87320147, 38.35125],
  Uranus: [19.18797948, -.00020455, .0468574, -.0000155, .77298127, -.00180155, 314.20276625, 428.49512595, 172.43404441, .09266985, 73.96250215, .05739699, .00058331, -.97731848, .17689245, 7.67025],
  Neptune: [30.06952752, .00006447, .00895439, .00000818, 1.7700552, .000224, 304.22289287, 218.46515314, 46.68158724, .01009938, 131.78635853, -.00606302, -.00041348, .68346318, -.10162547, 7.67025],
}
export const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']
const mod = (v, n = 360) => (v % n + n) % n

function helio(name, T) {
  const o = ORBITS[name], a = o[0] + o[1] * T, e = o[2] + o[3] * T, I = (o[4] + o[5] * T) * RAD, L = o[6] + o[7] * T, peri = o[8] + o[9] * T, node = o[10] + o[11] * T
  let M = L - peri
  if (o.length > 12) M += o[12] * T * T + o[13] * Math.cos(o[15] * T * RAD) + o[14] * Math.sin(o[15] * T * RAD)
  M = (mod(M + 180) - 180) * RAD
  let E = M + e * Math.sin(M)
  for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), w = (peri - node) * RAD, O = node * RAD
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I)
  return [(cw * cO - sw * sO * cI) * x + (-sw * cO - cw * sO * cI) * y, (cw * sO + sw * cO * cI) * x + (-sw * sO + cw * cO * cI) * y, sw * sI * x + cw * sI * y]
}
const precession = T => 1.396971 * T + .0003086 * T * T          // degrees since 2000, to turn fixed stars into the seasons' zodiac

/** Ecliptic longitude and latitude in degrees, measured from the equinox of the date. */
export function place(body, jd) {
  const T = (jd - 2451545) / 36525
  if (body === 'Moon') return moon(T)
  const e = helio('Earth', T)
  if (body === 'Sun') return { lon: mod(Math.atan2(-e[1], -e[0]) / RAD + precession(T)), lat: 0 }
  let p = helio(body, T), d
  for (let i = 0; i < 2; i++) { d = [p[0] - e[0], p[1] - e[1], p[2] - e[2]]; p = helio(body, T - Math.hypot(...d) * .0057755183 / 36525) }
  d = [p[0] - e[0], p[1] - e[1], p[2] - e[2]]
  return { lon: mod(Math.atan2(d[1], d[0]) / RAD + precession(T)), lat: Math.atan2(d[2], Math.hypot(d[0], d[1])) / RAD }
}
function moon(T) {
  const L = 218.3164477 + 481267.88123421 * T, D = (297.8501921 + 445267.1114034 * T) * RAD, M = (357.5291092 + 35999.0502909 * T) * RAD
  const m = (134.9633964 + 477198.8675055 * T) * RAD, F = (93.272095 + 483202.0175233 * T) * RAD, s = Math.sin
  const lon = L + 6.288774 * s(m) + 1.274027 * s(2 * D - m) + .658314 * s(2 * D) + .213618 * s(2 * m) - .185116 * s(M) - .114332 * s(2 * F)
    + .058793 * s(2 * D - 2 * m) + .057066 * s(2 * D - M - m) + .053322 * s(2 * D + m) + .045758 * s(2 * D - M) - .040923 * s(M - m) - .03472 * s(D) - .030383 * s(M + m)
  const lat = 5.128122 * s(F) + .280602 * s(m + F) + .277693 * s(m - F) + .173237 * s(2 * D - F) + .055413 * s(2 * D - m + F) + .046271 * s(2 * D - m - F)
  return { lon: mod(lon), lat }
}

/** The whole sky for a date: every body with its longitude, sign (0 = Aries) and whether it seems to run backwards. */
export function skyAt({ y, m, d }) {
  const jd = julianDay(y, m, d) - .5
  return BODIES.map(name => {
    const { lon, lat } = place(name, jd)
    const back = name !== 'Sun' && name !== 'Moon' && mod(place(name, jd + 1).lon - lon + 180) - 180 < 0
    return { name, lon, lat, sign: Math.floor(lon / 30), back }
  })
}
export const gap = (a, b) => Math.abs(mod(a - b + 180) - 180)
