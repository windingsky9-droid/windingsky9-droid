/* Where the Sun, Moon and planets really are: right ascension, declination
   (degrees, equator of date) and, for the Moon, how much of it is lit.
   Planets: JPL's approximate elements (Standish, 1800-2050). Moon: the largest
   terms of Meeus chapter 47. */
const D2R = Math.PI / 180;
const EL = {
  Mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus:   [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  Earth:   [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  Mars:    [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn:  [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
};
function helio(name, T) {
  const k = EL[name], a = k[0] + k[6] * T, e = k[1] + k[7] * T, I = (k[2] + k[8] * T) * D2R;
  const L = k[3] + k[9] * T, wb = k[4] + k[10] * T, O = k[5] + k[11] * T;
  const w = (wb - O) * D2R, Om = O * D2R;
  let M = ((L - wb) % 360 + 540) % 360 - 180; M *= D2R;
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 10; i++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-12) break; }
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(I), sI = Math.sin(I);
  return [(cw * cO - sw * sO * cI) * x + (-sw * cO - cw * sO * cI) * y, (cw * sO + sw * cO * cI) * x + (-sw * sO + cw * cO * cI) * y, sw * sI * x + cw * sI * y];
}
/* [D, M, M', F, longitude 1e-6 deg, latitude terms kept apart] */
const MOON_LON = [[0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],[0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],[2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036]];
const MOON_LAT = [[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200]];
function ephemeris(date) {
  const T = (date.getTime() / 86400000 + 2440587.5 + 69 / 86400 - 2451545) / 36525;
  const prec = 1.396971 * T;                                  // J2000 longitudes, moved to the equinox of date
  const eps = (23.439291 - 0.0130042 * T) * D2R, ce = Math.cos(eps), se = Math.sin(eps), out = {};
  const put = (n, lon, lat) => {
    const l = lon * D2R, b = lat * D2R, x = Math.cos(b) * Math.cos(l), y = Math.cos(b) * Math.sin(l), z = Math.sin(b);
    const Y = y * ce - z * se, Z = y * se + z * ce;
    out[n] = { ra: ((Math.atan2(Y, x) / D2R) % 360 + 360) % 360, dec: Math.asin(Z) / D2R, lon: ((lon % 360) + 360) % 360, lat };
  };
  const e = helio('Earth', T);
  put('Sun', Math.atan2(-e[1], -e[0]) / D2R + prec - 0.00569, 0);
  for (const n of ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']) {
    let p = helio(n, T), dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2];
    const lt = Math.hypot(dx, dy, dz) * 0.0057755 / 36525;    // light time
    p = helio(n, T - lt); dx = p[0] - e[0]; dy = p[1] - e[1]; dz = p[2] - e[2];
    put(n, Math.atan2(dy, dx) / D2R + prec, Math.atan2(dz, Math.hypot(dx, dy)) / D2R);
  }
  const Lp = 218.3164477 + 481267.88123421 * T, Dm = (297.8501921 + 445267.1114034 * T) * D2R, M = (357.5291092 + 35999.0502909 * T) * D2R;
  const Mp = (134.9633964 + 477198.8675055 * T) * D2R, F = (93.2720950 + 483202.0175233 * T) * D2R, ec = 1 - 0.002516 * T;
  let sl = 0, sb = 0;
  for (const t of MOON_LON) sl += t[4] * (t[1] ? ec : 1) * Math.sin(t[0] * Dm + t[1] * M + t[2] * Mp + t[3] * F);
  for (const t of MOON_LAT) sb += t[4] * (t[1] ? ec : 1) * Math.sin(t[0] * Dm + t[1] * M + t[2] * Mp + t[3] * F);
  put('Moon', Lp + sl / 1e6, sb / 1e6);
  const c = Math.cos(out.Moon.lat * D2R) * Math.cos((out.Moon.lon - out.Sun.lon) * D2R);
  out.Moon.lit = (1 - c) / 2;
  out.Moon.waxing = ((out.Moon.lon - out.Sun.lon) % 360 + 360) % 360 < 180;
  return out;
}

