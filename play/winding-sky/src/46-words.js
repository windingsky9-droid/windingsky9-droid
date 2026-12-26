/* ---- the words it knows ---- */
const deeper = (D, k) => { D.leaves = D.leaves.map(c => shade(c, k)); };
const shade = (c, k) => '#' + [1, 3, 5].map(i => clamp(Math.round(parseInt(c.slice(i, i + 2), 16) * k), 0, 255).toString(16).padStart(2, '0')).join('');
const blend = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
const only = (D, t) => { for (const k in D.trees) D.trees[k] = t[k] || 0; };
/* each idea: the words for it, what it does to the recipe, and whether it settles what kind of land this is */
const IDEAS = [
  ['snow snowy winter frost frosty ice icy frozen glacier arctic polar cold', D => { D.warm -= .52; D.fall = 'snow'; D.fallAmount = 1; D.lush = '#7f9a6a'; D.dryGrass = '#a9ab88'; D.water = [.13, .045, .024]; D.waterGlow = '#3f93b8'; D.riverGlow = '#7fd8ff'; D.sand = '#d9d4c8'; only(D, { pine: 1.5, dead: .25, broad: .05 }); D.roofs = ['#7d4a45', '#5e6f80', '#8a6a55', '#4e5b68']; }, 1],
  ['desert dune dunes sahara sand sandy arid dry', D => { D.wet -= .62; D.warm += .3; D.land = .62; D.dune = 9; D.karst = 0; D.mount *= .7; D.sand = '#e8b777'; D.dryGrass = '#c9a35c'; D.rockA = '#c98d5f'; D.rockB = '#96583c'; D.cloud = -.1; D.haze *= 1.7; D.fallAmount = 0; D.waterGlow = '#1d9c90'; only(D, { palm: 1.5, dead: .6, broad: .08 }); D.canopy = 1; D.roofs = ['#d8b48c', '#c9956b', '#e2c9a4', '#b5744f']; }, 1],
  ['jungle rainforest tropical tropic amazon', D => { D.wet += .3; D.warm += .3; D.forest += .35; D.canopy = 1; D.tall = 1.3; D.lush = '#4f8f2e'; D.floor = '#2f5a28'; D.karst = .8; D.cloud += .08; D.waterGlow = '#1f9f86'; D.leaves[0] = '#4f9a30'; D.leaves[6] = '#6fae3a'; only(D, { broad: 1.2, palm: 1.4, blossom: .1 }); D.fall = 'leaves'; D.fallAmount = .3; }, 1],
  ['blossom blossoms cherry sakura spring petal petals flower flowers garden pink', D => { D.trees.blossom = 2.4; D.trees.broad = .7; D.trees.palm = .1; D.leaves[1] = '#f7b3c6'; D.fall = 'petals'; D.fallAmount = 1; D.lush = '#86ab52'; D.canopy = .95; D.forest += .12; D.warm -= .04; }],
  ['autumn fall october maple harvest amber', D => { D.leaves = ['#d9822b', '#c8372d', '#4d6b45', '#b98a3a', '#e0a52f', '#f0b43c', '#c9562a', '#e6c14a']; D.lush = '#a3994a'; D.dryGrass = '#c9a24f'; D.floor = '#8a6636'; D.trees.blossom = 1.2; D.trees.palm = 0; D.trees.poplar = .8; D.fall = 'leaves'; D.fallAmount = .9; D.canopy = .95; D.forest += .2; D.warm -= .1; D.hour = 16.4; }],
  ['forest forests wood woods woodland tree trees green', D => { D.forest += .5; D.wet += .14; D.canopy = 1; D.tall *= 1.12; }],
  ['pine pines taiga boreal fir cedar', D => { D.forest += .35; D.warm -= .2; D.canopy = 1; only(D, { pine: 2, broad: .15 }); }],
  ['island islands archipelago atoll isle isles tropic lagoon reef coral', D => { D.land = .2; D.freq = 2.5; D.warp = .5; D.shelf = 3.2; D.warm += .14; D.waterGlow = '#22b3a8'; D.mount *= .75; D.trees.palm = 1.3; }, 1],
  ['ocean sea water waves deep blue', D => { D.land = Math.min(D.land, .16); D.shelf = 7; D.waterGlow = '#1c78a6'; D.towns = 6; }, 1],
  ['continent continents vast wide', D => { D.land = .6; D.freq = 1.05; }],
  ['mountain mountains peak peaks alps alpine summit himalaya highland highlands high', D => { D.mount = 98; D.mountAt = 0; D.hills = 14; D.karst = .3; D.land = Math.max(D.land, .46); D.erode = 1.25; }, 1],
  ['canyon canyons mesa mesas plateau badlands terrace terraces', D => { D.terrace = .85; D.mount = 62; D.wet -= .3; D.erode = 1.3; D.karst = .2; D.rockA = '#c77a50'; D.rockB = '#8f4632'; D.strata = 1.25; D.sand = '#e0a673'; D.land = .56; }, 1],
  ['meadow meadows prairie hill hills rolling field fields plain plains pasture', D => { D.mount = 18; D.hills = 17; D.karst = .1; D.forest -= .18; D.lush = '#86b24a'; D.canopy = .55; D.erode = .6; }, 1],
  ['spire spires tower towers karst pillar pillars halong', D => { D.karst = 1.05; D.mount *= .5; }],
  ['volcano volcanoes volcanic lava fire ember embers magma', D => { D.volcano = 118; D.rockA = '#4a4446'; D.rockB = '#2b272a'; D.sand = '#57504e'; D.fall = 'ash'; D.fallAmount = .5; D.riverGlow = '#ff7a2e'; D.haze *= 1.5; D.roofs = ['#6d3a30', '#4a4a52', '#8a5038']; }, 1],
  ['crystal crystals glass mirror quartz diamond', D => { D.waterGlow = '#5fd0d8'; D.water = [.06, .02, .014]; D.riverGlow = '#a8f6ff'; D.rockA = '#a9b8cf'; D.rockB = '#7d86ab'; D.erode = .7; D.riverLight = .9; }],
  ['marsh swamp bog wetland delta moss mossy', D => { D.wet += .45; D.mount = 14; D.hills = 4; D.freq = 2.3; D.land = .42; D.lush = '#6f8a3c'; D.haze *= 2.2; D.waterGlow = '#4f7a4a'; }, 1],
  ['storm storms stormy thunder tempest wild', D => { D.cloud = .42; D.cloudThick = .17; D.fall = 'rain'; D.fallAmount = 1; D.wind = 2.4; D.storms = 5; D.haze *= 1.8; D.sun = 15; }],
  ['rain rainy drizzle monsoon wet', D => { D.cloud = Math.max(D.cloud, .32); D.fall = 'rain'; D.fallAmount = .8; D.wet += .15; D.haze *= 1.6; }],
  ['fog foggy mist misty haze hazy smoke', D => { D.haze *= 4.2; D.hazeH = 9; }],
  ['clear cloudless bright sunny crisp', D => { D.cloud = -.25; D.haze *= .5; }],
  ['cloud clouds cloudy', D => { D.cloud = .3; }],
  ['wind windy breeze winding', D => { D.wind = 1.8; }],
  ['quiet calm still silent gentle peaceful soft slow', D => { D.wind = .4; D.storms = 0; D.fallAmount *= .6; D.mount *= .8; }],
  ['dawn sunrise morning', D => { D.hour = 6.7; }], ['noon midday day', D => { D.hour = 11.5; }], ['dusk sunset evening twilight golden', D => { D.hour = 17.4; }],
  ['night midnight dark moonlit starry stars star', D => { D.hour = 21.5; D.riverLight *= 1.5; D.whales += 1; }],
  ['whale whales', D => { D.whales = 10; }], ['village villages town towns home people harbour harbor', D => { D.towns = 8; }], ['empty alone lonely lost nobody', D => { D.towns = 0; D.whales = 2; }],
  ['red crimson scarlet ruby mars', D => { D.rockA = '#b5553f'; D.rockB = '#7c3228'; D.sand = '#d28f6a'; D.leaves[0] = '#b8452f'; D.leaves[6] = '#cf6a35'; D.lush = blend(D.lush, '#b0604a', .55); D.dryGrass = '#c07a52'; }],
  ['gold gilded honey yellow', D => { D.lush = blend(D.lush, '#d1b340', .6); D.dryGrass = '#dcbc55'; D.leaves[0] = '#d8b03a'; D.leaves[6] = '#e6c65a'; D.riverGlow = '#ffd469'; }],
  ['violet purple lavender lilac', D => { D.lush = blend(D.lush, '#8d78c0', .55); D.leaves[0] = '#9a7fd0'; D.leaves[1] = '#c7a4ec'; D.leaves[6] = '#7b6bb8'; D.riverGlow = '#b49bff'; D.waterGlow = '#4b62b0'; }],
  ['white pale pearl', D => { D.sand = '#f2ede2'; D.rockA = '#d9d6cf'; D.rockB = '#a8a59f'; }], ['black obsidian raven ink', D => { D.rockA = '#4b4a50'; D.rockB = '#26262b'; D.sand = '#5b585a'; }],
  ['emerald jade teal turquoise', D => { D.waterGlow = '#1fae8c'; D.riverGlow = '#3df0b0'; D.lush = '#5fa05a'; }],
  ['giant big huge tall ancient old', D => { D.tall *= 1.55; }], ['tiny small little young', D => { D.tall *= .7; D.freq *= 1.2; }],
];
const KNOWN = new Map(); IDEAS.forEach((q, i) => q[0].split(' ').forEach(w => KNOWN.has(w) || KNOWN.set(w, i)));
/* kinds of land that an unknown name can turn out to be */
const LANDS = ['', '', 'island', 'mountain', 'meadow', 'spire', 'jungle', 'desert', 'canyon', 'forest', 'autumn', 'blossom', 'snow'];
function dream(text) {
  const clean = text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim() || 'winding sky', D = structuredClone(BASE), seed = hashText(clean), r = rng(seed ^ 0x51ed), heard = [], done = new Set();
  const use = w => { const i = KNOWN.get(w); if (i == null || done.has(i)) return false; done.add(i); IDEAS[i][1](D); return IDEAS[i][2]; };
  let land = clean === 'winding sky'; if (!land) for (const w of clean.split(' ')) { const k = KNOWN.has(w) ? w : KNOWN.has(w.replace(/s$/, '')) ? w.replace(/s$/, '') : KNOWN.has(w.replace(/y$/, '')) ? w.replace(/y$/, '') : null; if (k) { heard.push(w); if (use(k)) land = true; } }
  if (!land) { const pick = r.pick(LANDS); if (pick) use(pick); D.freq *= r.range(.8, 1.35); D.land = clamp(D.land + r.range(-.1, .12), .12, .7); D.mount *= r.range(.75, 1.3); D.karst = clamp(D.karst + r.range(-.3, .3), 0, 1.1); D.warm += r.range(-.08, .08); D.waterGlow = blend(D.waterGlow, r.pick(['#1f8f96', '#2a7fb0', '#23a58c', '#3a78c0']), .5); if (!heard.length) D.hour = r.pick([7.2, 8.2, 9.4, 15.8, 17.2]); }
  D.seed = seed; D.name = clean; D.heard = heard; return D;
}
const titleOf = s => s.replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
