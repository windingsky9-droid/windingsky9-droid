/* =====================================================================
   6. Words into worlds. Every word it knows pushes the recipe somewhere;
   everything else, and the exact spelling, becomes the seed.
   ===================================================================== */
const BASE = {
  land: .40, freq: 1.45, warp: .34, shelf: 5.5,                 // share of land, size of continents, ragged coasts, how fast the sea deepens
  mount: 62, karst: .62, terrace: 0, dune: 0, erode: 1, hills: 8, mountAt: .2, volcano: 0,
  warm: 0, wet: .02, dry: .26, cold: .16, forest: .02,          // climate offsets, where grass gives up, where snow lies, how wooded
  sand: '#ecd8ae', bed: '#1c5a63', dryGrass: '#b3a558', lush: '#74963f', floor: '#4a6b36', rockA: '#9a948a', rockB: '#6d6a68', snow: '#f3f7fc', strata: 1.1,
  water: [.17, .052, .034], waterGlow: '#1f8f96', foam: 1,      // absorption per metre, the colour it scatters back
  leaves: ['#6f9f38', '#f3b3c4', '#2f6147', '#8fae4a', '#4f7f3c', '#e39a4a', '#7aa04c', '#b9c46a'],
  air: [.0014, .0033, .0074], airH: 32, haze: .0026, hazeH: 11, ozone: [.00022, .0006, .00003], night: .00016, sun: 20,
  cloud: .12, cloudBase: 88, cloudDeep: 40, cloudThick: .11, storms: 3, wind: 1,
  river: [.055, .017, .012], riverGlow: '#35e0d0', riverLight: .5,
  canopy: .8, tall: 1, towns: 7, roofs: ['#b9674a', '#c98a62', '#9c5a48', '#6f8ea0'],
  trees: { broad: 1, blossom: .75, pine: .8, palm: .5, poplar: .35, dead: 0 },
  hour: 8.2, fall: 'petals', fallAmount: .5, whales: 5, birds: 1, fireflies: 1, aurora: 0, moons: 0,
};
let DREAM = null;
function applyDream(D) {
  const r = rng(D.seed), put = (v, a, w = 0) => { v[0] = a[0]; v[1] = a[1]; v[2] = a[2]; v[3] = w; };
  W.uSeed.set([r.range(-40, 40), r.range(-40, 40), r.range(-40, 40), D.forest]);
  W.uLand.set([0, D.freq, D.warp, D.shelf]); W.uRel.set([D.mount, D.karst, D.terrace, D.dune]); W.uRel2.set([D.erode, D.hills, D.mountAt, D.dune]);
  W.uClim.set([D.warm, D.wet, D.dry, D.cold]);
  const v = r.dir(); put(W.uVolc, v, D.volcano);
  [D.sand, D.bed, D.dryGrass, D.lush, D.floor, D.rockA, D.rockB, D.snow, D.riverGlow, '#ffffff'].forEach((c, i) => put(W.uPal.subarray(i * 4, i * 4 + 4), hex(c), i === 5 ? D.strata : 0));
  D.leaves.forEach((c, i) => put(W.uLeaf.subarray(i * 4, i * 4 + 4), hex(c)));
  put(W.uWatA, D.water); put(W.uWatS, hex(D.waterGlow), D.foam);
  put(W.uBR, D.air, D.airH); put(W.uBM, [D.haze, D.haze, D.haze], D.hazeH); put(W.uBO, D.ozone, D.night * D.sun);
  W.uCl.set([D.cloudBase, D.cloudDeep, D.cloudThick, D.cloud]); W.uCl2.set([D.storms, 0, 0, 0]);
  put(W.uRivA, D.river, D.riverLight); put(W.uRivG, hex(D.riverGlow));
  const st = new Float32Array(20); for (let i = 0; i < 5; i++) { const d = r.dir(); d[1] *= .55; norm(d, d); st.set(d, i * 4); st[i * 4 + 3] = i < D.storms ? r.range(4, 9) * (d[1] > 0 ? 1 : -1) : 0; }
  D.stormData = st; DREAM = D;
}
