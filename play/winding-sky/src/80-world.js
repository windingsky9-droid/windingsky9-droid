/* =====================================================================
   16. Making a world, start to finish, in slices: each `yield` hands the
   frame back so the page stays alive while the ground is being grown.
   ===================================================================== */
const FACTS = {};
function buildAll() { allocMaps(Q); fixedTargets(); buildGrid(); buildStars(); buildRiver(); buildTrees(); buildGrass(); buildTowns(); buildLife(); buildSigns(); buildPaper(); }
function* growWorld(D) {
  applyDream(D); SKY.spin = 0; placeSky(); F.uSun.set(SKY.sun); F.uSun[3] = D.sun; F.uMoon.set(SKY.moon); FRAME.push(); WORLD.push(); darkenGates(); GATE.fig.fill(0);
  W.uLand[0] = placeSea(D.land); WORLD.push(); yield .02;
  for (const p of bakeWorld(Q)) yield .02 + p * .72;
  bakeWeather(D.stormData); yield .76; readBack(); yield .82; measureNodes(); yield .88;
  const r = rng(D.seed + 1); chooseHour(r); layRiver(r); yield .92; settle(D, r); yield .95; plantTrees(D, r); launchBoats(r); yield .99; survey(); RT.cut = true; yield 1;
}
/* what there is to say about it, all of it measured */
function survey() {
  const d = [0, 0, 0], r = rng(4), n = 60000; let land = 0, snow = 0, high = 0; const c = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) { const z = 1 - 2 * (i + .5) / n, a = i * 2.399963, q = Math.sqrt(1 - z * z); set3(d, Math.cos(a) * q, z, Math.sin(a) * q); const h = heightAt(d); if (h > 0) { land++; climateAt(d, c); if (c[1] < DREAM.cold) snow++; } high = Math.max(high, h); }
  for (let i = 0; i < CPU.h.length; i++) high = Math.max(high, CPU.h[i]);
  Object.assign(FACTS, { land: land / n, snow: snow / Math.max(land, 1), high, trees: TREE.n, houses: TOWN.houses.n, towns: TOWN.list.length, river: RIV.len, whales: DREAM.whales, light: !!TOWN.light });
}
