<a href="https://sushir-3d-studio.floot.app">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="assets/hero-phone.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero.jpg">
    <source media="(max-width: 600px)" srcset="assets/hero-phone.avif" type="image/avif">
    <source media="(max-width: 600px)" srcset="assets/hero-phone.webp" type="image/webp">
    <source srcset="assets/hero.avif" type="image/avif">
    <source srcset="assets/hero.webp" type="image/webp">
    <img src="assets/hero.jpg" width="100%" alt="Sushir. I fix APIs. I also put planets where the math says they go. Beside it, my photo in the middle of a path-traced gold zodiac wheel: twelve enamel signs, and all 66 lines between them lighting up one angle at a time.">
  </picture>
</a>

<p align="center">
  <a href="https://sushir-3d-studio.floot.app"><b>Visit the live studio</b></a> &nbsp;·&nbsp;
  <a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html"><b>Launch the Observatory</b></a> &nbsp;·&nbsp;
  <a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/sky-wheel.html"><b>Open the Sky Wheel</b></a> &nbsp;·&nbsp;
  <a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/index.html">Portfolio</a> &nbsp;·&nbsp;
  <a href="https://github.com/windingsky9-droid/Ssushhii/issues/new?template=service-request.yml">Start a project</a>
</p>

<p align="center">
  <a href="https://github.com/windingsky9-droid?tab=followers"><img src="https://img.shields.io/badge/Follow-%40windingsky9--droid-0a2540?logo=github&logoColor=white&style=flat" alt="Follow windingsky9-droid on GitHub"></a>
  <img src="https://komarev.com/ghpvc/?username=windingsky9-droid&label=profile%20views&color=0a2540&style=flat" alt="Profile views">
  <a href="#your-move-one-game-everyone-plays"><img src="https://img.shields.io/badge/%E2%99%9F%20live%20game-your%20move-c9a45c?style=flat" alt="There's a live chess game on this page, and it's your move"></a>
</p>

<picture>
  <source media="(max-width: 600px)" srcset="assets/about-phone.svg">
  <img src="assets/about.svg" width="100%" alt="What I do, in four pictures. I fix APIs: an API is how two programs talk, and when they stop talking I find out why. I place planets: they speed up near the Sun, equal slices in equal time. I draw in 3D: a ball is 320 flat triangles, the rest is light. I play chess: a knight can visit all 64 squares once and get home. Open to junior, contract and project work. Small Flask or API fixes from $40.">
</picture>

<img src="assets/me-polaroids.jpg" width="100%" alt="Three polaroids of me, Sushi, pinned on a night sky: the same selfie, lightly filtered, on a strawberry-milk pink background with hearts, a lavender sky with clouds, and a starry night with a crescent moon" title="Same face, three moods.">

<a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/room.html">
  <img src="assets/sushis-room-loop.gif" width="100%" alt="Sushi's room, an isometric diorama path-traced in Blender, looping from sundown to midnight and back: the sun sets behind hills in the window, then the planet lamp, the desk light, the ceiling light, a pink neon sign that says sushi.exe (with a flicker) and the fairy lights come on one by one while a little clock ticks from 6 pm to 6 am" title="Click to walk around it in 3D.">
</a>

<p align="center"><b><a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/room.html">Walk around my room in 3D</a></b> &nbsp;·&nbsp; drag the slider from sundown to midnight, tap the dots for the facts</p>

<details>
<summary><b>What's in my room</b> (every object is a real fact about me)</summary>
<br>
<img src="assets/sushis-room.jpg" width="100%" alt="Sushi's room at night with hand-written labels: a desk whose monitor shows my real sky code, a laptop showing my chess galaxy, a glowing lab flask labelled Flask, literally, three polaroids of me under a pink neon sign that says sushi.exe, a zodiac wheel, fairy lights, a window with a crescent moon, a bed with a blue Python plush, a planet lamp, and a chess table on a starry rug" title="Every object in here is a real fact about me.">
</details>

<sub>Built entirely in code: <a href="scripts/room/scene.py">scripts/room/scene.py</a> models the room and lights it, Cycles path-traces the still and the 16 frames of the loop, and the same script exports the room for the <a href="play/room.html">three.js page</a>. The photos on the wall come from <a href="scripts/polaroids">scripts/polaroids</a>, which cuts me out with on-device segmentation and matting and only changes the light, never the face.</sub>

## The sky, right now

<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/sky-wheel.html">
  <img src="assets/sky-today.svg" width="100%" alt="Today's real sky drawn as a zodiac wheel: where the Sun, Moon and every planet stand, with their signs, degrees and the aspects between them" title="Not a horoscope. Just where everything actually is.">
</a>

Redrawn every morning from real planet positions. Click it for the full Sky Wheel, set to this exact minute.

## How to read the wheel

<a href="assets/math/dial-4k.jpg">
  <img src="assets/math/dial.jpg" width="100%" alt="A path-traced gold astrolabe seen from above: a degree ring, the star patterns of the twelve constellations, twelve enamel signs with raised gold glyphs, and 66 glass arches in six colours that together make a dome">
</a>

From the outside in: the ring of 360 degrees, the star patterns, the twelve signs, and then every line you can draw between two signs. Astrologers call those lines aspects. Counting them needs no astrology:

<picture>
  <source media="(max-width: 600px)" srcset="assets/aspects-phone.svg">
  <img src="assets/aspects.svg" width="100%" alt="Six small wheels, one per angle. 30 degrees joins next-door neighbours. 60 degrees makes two hexagons, 90 three squares, 120 four triangles, 150 one twelve-point star, 180 six straight lines. Together 66 lines.">
</picture>

In the render each line is lifted into a half circle. Stand a half circle on any line across a ring and it always lies on the same invisible ball, so 66 separate arches add up to one clean dome. Nothing was nudged into place.

The star patterns sit about one sign away from their names. Earth wobbles like a slow top, once every 26,000 years, and the names were handed out about 2,000 years ago.

<sub>Path-traced in Blender from <a href="scripts/zodiac_dial.py">one Python script</a>. Click the picture for 4K.</sub>

## Sushi & Ismael, with my GitHub in orbit

<a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/github.html">
  <img src="assets/github-orrery-replay.webp" width="100%" alt="A 3D star system replaying my GitHub history: two stars, Sushi in ice-blue and Ismael in gold, at the centre; my repos as planets orbiting both with pull-request moons; and a gold zodiac wheel where commit columns rise day by day as the date runs from August to today" title="Press Replay on the live page to watch it grow.">
</a>

**Two stars, one system.** Sushi (ice-blue and lime) and Ismael (gold and rose) orbit each other like a binary star, joined by a lilac double helix. Every repo is a planet circling them both, striped with its own languages. Pull requests are its moons, gold once merged. Each commit stands on a zodiac year wheel at the degree the Sun held that day.

<table>
  <tr>
    <td width="50%" valign="top"><a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/github.html"><img src="assets/github-orrery.jpg" alt="The whole system: the binary star in its gold armillary, two repo planets with their moons, and the year wheel with commit columns from Leo to Sagittarius and a beam marking today"></a><br><b>The whole system.</b> Every commit on the wheel, every pull request a moon.</td>
    <td width="50%" valign="top"><a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/github.html"><img src="assets/github-orrery-pair.jpg" alt="Close up: Ismael, a gold star with a rose halo, and Sushi, an ice-blue star with a lime halo, joined by a glowing double helix inside gold rings"></a><br><b>Up close.</b> Equal mass and a slightly eccentric orbit: a little closer, a little further, always back.</td>
  </tr>
</table>

**[▶ Fly through it live](https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/github.html)**. On your first visit a guided tour flies you to each part with a one-line caption, then replays everything from the first commit. Press **✦ Tour** (or **T**) any time to see it again, or **[watch the one-minute tour film](https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/assets/github-orrery-tour.mp4)**. It reads fresh data from the GitHub API, and [a script](scripts/github_orrery.py) bakes a snapshot into [the page](play/github.html) every morning so it also works offline.

## What I know

<img src="assets/skills.svg" width="100%" alt="What I know, drawn as four constellations. The Backend: Python, Flask, REST/JSON, pytest, Gunicorn, Docker. The Renderer: three.js, WebGL2, GLSL, JavaScript, HDR bloom, HTML/CSS. The Automaton: GitHub Actions, Playwright, CI checks, AI/MCP APIs, CodeQL. The Astrolabe: zodiac math, ephemerides, Kepler orbits, PyEphem checks, a real star catalogue.">

<img src="assets/character-sheet.svg" width="100%" alt="My character sheet, every number real. Level 1,014: one level per chess win. Class Backend Mage, subclass Sky Painter. Stats: 2,122 chess games, 76% accuracy, 27% of lost positions saved, Moon position error 0.028 degrees. Special moves, inventory, equipped skills, a weakness (I hang the knight), and a code panel that types out the spiral behind my chess galaxy" title="Silly, but every number on it is true.">

## Math, path-traced

<p align="center">
  <img src="assets/math/hopf.jpg" width="100%" alt="The Hopf fibration, path-traced in Blender: 40 pastel rings on three nested tori, every ring linked with every other ring exactly once" title="Four dimensions, flattened to three, flattened again to your screen.">
</p>

**The Hopf fibration.** Every ring here started as one dot on an ordinary ball. Send the dots through four dimensions and back, and each one comes home as a ring. No two rings touch, and every pair is linked like a chain, exactly once.

<table>
  <tr>
    <td width="50%" valign="top"><img src="assets/math/lorenz.jpg" alt="Two runs of the Lorenz system that start one billionth apart: one pastel tube, then a pearl-white tube peeling away from it after the gold bead where they split" title="The butterfly is literal."><br><b>The butterfly effect.</b> Two weather models with the same rules, started a billionth apart. They fly as one until the glowing bead (t ≈ 32.1), then never agree again.</td>
    <td width="50%" valign="top"><img src="assets/math/knot.jpg" alt="The T(3,7) torus knot seen from above: a candy-coloured tube forming a seven-petal rosette" title="Can't untie it. That's proven."><br><b>A knot nobody can untie.</b> Three laps round the middle, seven through the hole. It crosses itself 14 times, and there is a proof that you cannot draw it with fewer.</td>
  </tr>
</table>

<p align="center">
  <img src="assets/math/complex.jpg" width="100%" alt="A rainbow-coloured slab whose top surface is the graph of a complex function: two sharp spikes, three ringed wells, and colours that cycle around each of them" title="Two spikes, three holes, one theorem.">
</p>

**One formula as a landscape.** The formula is f(z) = (z² − 1)(z − 2 − i)² / (z² + 2 + 2i). Height is how big the answer is, colour is which way it points. Spikes are where it blows up, wells are where it hits zero. Walk once round the edge and the colours repeat exactly twice, because 4 zeros minus 2 spikes is 2.

<table>
  <tr>
    <td width="50%" valign="top"><img src="assets/math/klein.jpg" alt="A Klein bottle made of iridescent soap film floating in a starry sky, its neck curving back down through its own wall" title="Holds nothing. Perfectly."><br><b>A bottle with no inside.</b> Pour water into a Klein bottle and it runs out over the outside, because they are the same side. The neck only cuts through the wall because it needs a fourth dimension to go round.</td>
    <td width="50%" valign="top"><img src="assets/math/menger.jpg" alt="A level-3 Menger sponge balanced on one corner, shaded from mint at the bottom to gold at the top, riddled with square holes at three sizes" title="Mostly holes, all of them on purpose."><br><b>All surface, no sponge.</b> Cut the middle out of a cube, then out of every smaller cube. After three rounds 40.6% is left. Keep going forever and there is nothing left to weigh and endless wall to paint.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="assets/math/zodiac.jpg" alt="A gold armillary sphere around a glowing sun, with a blue zodiac band carrying the twelve sign glyphs" title="Astronomy and astrology, same ring."><br><b>Why there are seasons.</b> Gold is Earth's equator, blue is the path of the Sun through the twelve signs. The gap between them is 23.44°, and that gap is summer and winter.</td>
    <td width="50%" valign="top"><img src="assets/math/mobius.jpg" alt="A checkerboard twisted into a Möbius strip, with a file of pearl and gold pawns that stand upright at the front and hang upside down at the far side" title="Good luck castling."><br><b>Chess on a Möbius strip.</b> Eleven pawns walk straight ahead on a 132-square board and never cross an edge, yet the far ones hang upside down. The board has one side.</td>
  </tr>
</table>

<sub>Rendered in Blender's Cycles from <a href="scripts/math_renders.py">scripts/math_renders.py</a>. The numbers in these captions come out of the same script.</sub>

## Things I've built

Every picture below is a screenshot of code that runs in your browser right now. Click one to open it live.

### Celestial Observatory

<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html">
  <img src="assets/gallery/observatory-solar-system.jpg" width="100%" alt="Celestial Observatory: a real-time solar system with a glowing sun, ringed and rocky worlds, and a comet tail across real stars">
</a>

A real-time WebGL2 scene built on three.js. Six procedural worlds are lit by one 5772&nbsp;K sun, with HDR bloom, filmic tone mapping and 3,232 real stars behind them. Each world wears its zodiac sign and degree, live.

<table>
  <tr>
    <td width="50%"><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=erebus"><img src="assets/gallery/observatory-erebus.jpg" alt="EREBUS, a black hole whose accretion disk bends over the shadow into an Einstein ring" title="It bends light. It does not bend deadlines."></a><br><b>EREBUS.</b> A black hole whose lens bends light into a true Einstein ring.</td>
    <td width="50%"><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=pulsar"><img src="assets/gallery/observatory-pulsar.jpg" alt="A pulsar sweeping its beams through a glowing nebula"></a><br><b>The pulsar.</b> It sweeps its beams past the camera inside its own nebula.</td>
  </tr>
  <tr>
    <td><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=ringed"><img src="assets/gallery/observatory-ringed-world.jpg" alt="A ringed gas giant lit from one side, rings casting light across the dark half"></a><br><b>The ringed world.</b> One sun, real terminator, rings that catch the light.</td>
    <td><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=comet"><img src="assets/gallery/observatory-comet.jpg" alt="The system from the comet's path, with the sun flaring and planets in a line"></a><br><b>The comet.</b> A Keplerian comet on a real elliptical orbit.</td>
  </tr>
  <tr>
    <td><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=top"><img src="assets/gallery/observatory-orrery-hud.jpg" alt="The observatory from above with its orrery, render stack panel and mission log"></a><br><b>Top-down, with the HUD.</b> Turn each render technique off to see what it adds.</td>
    <td><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?wheel&shot=ringed"><img src="assets/gallery/observatory-chart-wheel.jpg" alt="The chart wheel HUD showing each body's sign and degree with an aspect web"></a><br><b>The chart wheel.</b> Every body shows its sign and degree, with aspect chords.</td>
  </tr>
</table>

<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?compare">
  <img src="assets/gallery/observatory-flat-vs-full.jpg" width="100%" alt="Compare mode: the left half is a flat render, the right half is the full render with light, bloom and atmosphere">
</a>

<p align="center"><sub><b>Compare mode.</b> Left: a flat render. Right: the full stack. Same scene, same frame.</sub></p>

<p align="center">
  <img src="assets/erebus-loop.gif" width="49%" alt="The EREBUS black hole: the accretion disk bends over the shadow into an Einstein ring">
  <img src="assets/celestial-observatory-v15-sky.jpg" width="49%" alt="The real sky behind the observatory: Leo behind its sign tile">
</p>

<b><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html">▶ Launch it live</a></b> in your browser. Or jump straight to
<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=erebus">the black hole</a>,
<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=pulsar">the pulsar</a>,
<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?shot=sky">the real sky</a> or
<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/celestial-observatory-cinematic.html?tour">the narrated tour</a>.

### Sky Wheel

<table>
  <tr>
    <td width="50%"><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/sky-wheel.html"><img src="assets/gallery/sky-wheel-today.jpg" alt="Sky Wheel showing today's chart: Sun in Sagittarius, Moon in Taurus, with the ephemeris and aspects"></a><br><b>Today.</b> Sun, Moon and planets with signs, retrogrades and aspects.</td>
    <td width="50%"><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/sky-wheel.html?cmp=1&d=1969-07-20T15:17&tz=America/Chicago&place=Houston&n1=Moon%20landing&n2=Today"><img src="assets/gallery/sky-wheel-moon-landing.jpg" alt="Sky Wheel in Compare mode: the Moon landing chart with today's sky as an outer ring"></a><br><b>Compare.</b> The Moon landing, with today's sky as an outer ring.</td>
  </tr>
</table>

A chart of the real sky for any moment from 1800 to 2050, running entirely in the browser. It shows the Sun, Moon and planets through Pluto with signs, retrogrades and aspects, set against 3,232 real stars and the constellation figures. It also has a Compare mode for two moments and a 2400×3200 print poster.

Positions were checked against PyEphem at 240 dates:

| Body | RMS error |
|---|---|
| Sun | 0.006° |
| Moon | 0.028° |
| Every planet | under 0.1° |

**[▶ Open it live](https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/sky-wheel.html)** · [Moon landing vs. today](https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/demos/sky-wheel.html?cmp=1&d=1969-07-20T15:17&tz=America/Chicago&place=Houston&n1=Moon%20landing&n2=Today) · [Source](https://github.com/windingsky9-droid/Ssushhii/blob/main/portfolio/demos/sky-wheel.html)

### Sushir Halo Tactical Command Center

<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/showcase/SUSHIR_HALO_TACTICAL_COMMAND_CENTER_V12_CINEMATIC_OPERATIONS.html">
  <img src="assets/gallery/halo-v12-director.jpg" width="100%" alt="Halo Tactical Command Center V12 in Director Mode: a close 3D camera on the arena with route and trade callouts">
</a>

<table>
  <tr>
    <td width="33%"><img src="assets/gallery/halo-v12-overview.jpg" alt="V12 overview: player roles, the 3D tactical arena, a live mini-map and the decision flow"><br><b>V12 overview.</b> Roles, arena, mini-map, decision flow.</td>
    <td width="33%"><img src="assets/gallery/halo-v12-heat-zones.jpg" alt="V12 with heat zones turned on over the arena"><br><b>Heat zones.</b> Where the pressure actually is.</td>
    <td width="33%"><img src="assets/gallery/halo-v9-showpiece.jpg" alt="The V9 showpiece build of the command center"><br><b>V9 showpiece.</b> Where it started looking good.</td>
  </tr>
</table>

An interactive three.js tactical visualization with camera controls, replay analysis, route overlays and a cinematic Director Mode. Tactical values are modeled demo values, not official Halo telemetry. [Open V12 live](https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/showcase/SUSHIR_HALO_TACTICAL_COMMAND_CENTER_V12_CINEMATIC_OPERATIONS.html) · [Source](https://github.com/windingsky9-droid/Ssushhii/tree/main/showcase)

### Duo Display, path-traced in Blender

<a href="https://github.com/windingsky9-droid/Ssushhii/pull/21">
  <img src="assets/gallery/duo-display-hero.jpg" width="100%" alt="Duo Display: two hex-pedestal displays reading SUSHIR and STUDIO, joined by a glowing arc, over a reflective grid floor with god rays">
</a>

<table>
  <tr>
    <td width="62%"><img src="assets/gallery/duo-display-build-sheet.jpg" alt="Six build stages of the Duo Display, from clay blockout to the graded final"><br><b>Built in six passes.</b> Clay, materials, light, set dressing, haze, lens.</td>
    <td width="38%"><img src="assets/gallery/duo-display-before-after.jpg" alt="Split view: clay blockout on the left, final render on the right"><br><b>Before / after.</b> Same camera, eight minutes apart.</td>
  </tr>
</table>

My first path-traced piece. One Python script builds the whole scene in Blender 4.2 and renders it with Cycles. No hand modelling, and the two names are command-line arguments.

### Market Observatory

<a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/public-demo/index.html">
  <img src="assets/gallery/market-observatory.jpg" width="100%" alt="Market Observatory: Research the setup, not the hype. A ticker search and an orbital factor map for SPY">
</a>

A Flask research dashboard with a provider boundary, deterministic demo data, JSON endpoints and automated tests. Demo mode runs without paid API credentials.

- 15 existing tests passed during cloud setup.
- Live health, ticker research, invalid-input and pricing checks passed.
- Desktop and mobile browser flows were verified.
- Live data providers and payment integrations are optional; the verified demo uses synthetic data.

### The studio site, and the shop

<table>
  <tr>
    <td width="34%"><a href="https://rawcdn.githack.com/windingsky9-droid/Ssushhii/577dedc7c30d6bafe16ef8f09178a832e075afe0/portfolio/index.html"><img src="assets/gallery/studio-portfolio.jpg" alt="Sushir 3D Studio landing page: Make the work impossible to ignore"></a><br><b>Sushir 3D Studio.</b> One page, two live WebGL demos.</td>
    <td width="33%"><img src="assets/gallery/shop-zodiac-prints.jpg" alt="Zodiac Constellations: 12 star map prints in Midnight and Ivory"><br><b>12 zodiac star-map prints.</b> Real star positions, 3600×4800.</td>
    <td width="33%"><img src="assets/gallery/shop-wallpapers.jpg" alt="Celestial Observatory wallpaper pack for desktop and phone"><br><b>Observatory wallpaper pack.</b> Eight scenes, desktop and phone.</td>
  </tr>
</table>

The prints and wallpapers are finished. The checkout isn't set up yet, which is very on brand for a developer.

## Still cooking

<a href="https://github.com/windingsky9-droid/Ssushhii/pull/20">
  <img src="assets/gallery/cooking-winding-sky-3d.jpg" width="100%" alt="Winding Sky real-time 3D render: a holographic core inside rings, surrounded by floating dashboard panels">
</a>

<table>
  <tr>
    <td width="33%"><a href="https://github.com/windingsky9-droid/Ssushhii/pull/5"><img src="assets/gallery/cooking-3d-configurator.jpg" alt="A live 3D product configurator showing headphones with colour and material options"></a><br><b>3D product configurator.</b> Pick colours, see it live.</td>
    <td width="33%"><a href="https://github.com/windingsky9-droid/Ssushhii/pull/5"><img src="assets/gallery/cooking-store-demo.jpg" alt="The configurator embedded in a demo store page with price and add to cart"></a><br><b>Store demo.</b> The same configurator inside a shop page.</td>
    <td width="33%"><a href="https://github.com/windingsky9-droid/Ssushhii/pull/6"><img src="assets/gallery/cooking-product-renders.jpg" alt="Studio Product Renders Volume One: headphone renders in four colourways"></a><br><b>Product renders, vol. 1.</b> 600 renders from one WebGL rig.</td>
  </tr>
  <tr>
    <td><a href="https://github.com/windingsky9-droid/Ssushhii/pull/8"><img src="assets/gallery/cooking-factor-terrain.jpg" alt="Factor Terrain: market factors drawn as a 3D landscape of glass columns"></a><br><b>Factor Terrain.</b> Market factors as a 3D landscape.</td>
    <td><a href="https://github.com/windingsky9-droid/Ssushhii/pull/6"><img src="assets/gallery/cooking-astral-vault.jpg" alt="Astral Vault: a birth chart wheel with planets and an aspect web"></a><br><b>Astral Vault.</b> A birth-chart wheel you can explore.</td>
    <td><a href="https://github.com/windingsky9-droid/Ssushhii/pull/10"><img src="assets/gallery/cooking-publisher-site.jpg" alt="A technical publisher site: Build things that survive contact with reality"></a><br><b>Publisher site.</b> Guides on APIs, demo mode and WebGL.</td>
  </tr>
</table>

<img src="assets/board.svg" width="100%" alt="Work board. Shipped: Celestial Observatory V15, Sky Wheel, Halo Tactical Command Center V12, Market Observatory, Cargo Profit Engine, Sushir 3D Studio. Cooking: my open pull requests, updated every morning.">

## Code I'm proud of

Short excerpts from the projects above. The real files are linked under each one.

**Bending light around a black hole.** A point lens maps every pixel at angle θ to the source at θ − θE²/θ. That one line is the Einstein ring.

```glsl
// gravitational lens: a point lens maps each pixel at angle θ to the source at θ − θE²/θ
vec2 uv = vUv; float hole = 1.0, ring = 0.0;
if (uBH.z > 0.5) {
  vec2  d   = (vUv - uBH.xy) * vec2(uAspect, 1.0);
  float r   = max(length(d), 1e-5), rE = uBHr;
  float win = smoothstep(rE * 16.0, rE * 4.0, r);              // fade the lens in near the hole
  uv   = uBH.xy + d / r * mix(r, r - rE * rE / r, win) / vec2(uAspect, 1.0);
  float rs = rE * 0.74;                                        // the shadow
  hole = smoothstep(rs * 0.965, rs * 1.035, r);
  ring = exp(-pow((r - rs * 1.08) / (rE * 0.045), 2.0));       // the Einstein ring
}
```
<sub>From <a href="https://github.com/windingsky9-droid/Ssushhii/blob/main/portfolio/demos/celestial-observatory-cinematic.html">celestial-observatory-cinematic.html</a></sub>

**Where is Saturn, really?** The Sky Wheel solves Kepler's equation with Newton's method, then turns JPL's orbital elements into a position.

```js
// Newton's method on Kepler's equation: E − e·sin(E) = M
const kepler = (M, e) => {
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 12; i++) {
    const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
};

function helio(name, T) {                 // T = Julian centuries since J2000
  const [b, r] = EL[name];                // JPL elements and their rates per century
  const a = b[0] + r[0] * T, e = b[1] + r[1] * T, I = (b[2] + r[2] * T) * D2R;
  const L = b[3] + r[3] * T, wb = b[4] + r[4] * T, O = b[5] + r[5] * T;
  const w = (wb - O) * D2R, Om = O * D2R, M = norm(L - wb) * D2R;
  const E = kepler(M > Math.PI ? M - 2 * Math.PI : M, e);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  // ...then rotate from the orbit's own plane into the ecliptic
}
```
<sub>From <a href="https://github.com/windingsky9-droid/Ssushhii/blob/main/portfolio/demos/sky-wheel.html">sky-wheel.html</a></sub>

**A demo mode that never pretends.** Same ticker, same numbers, every time: a hash, not a random number. The page labels it as demo data, so nobody mistakes it for a live quote.

```python
class ResearchProvider(Protocol):
    def research(self, ticker: str) -> dict[str, Any]: ...


class DemoResearchProvider:
    def _score(self, ticker: str, salt: str, low: int, high: int) -> int:
        digest = hashlib.sha256(f"{ticker}:{salt}".encode()).digest()
        return low + int.from_bytes(digest[:2], "big") % (high - low + 1)

    def research(self, ticker: str) -> dict[str, Any]:
        ticker = normalize_ticker(ticker)
        composite = self._score(ticker, "composite", 38, 92)
        posture = "Constructive" if composite >= 70 else "Mixed" if composite >= 50 else "Defensive"
        return {"ticker": ticker, "source": "demo", "source_label": "Deterministic demo data", ...}
```
<sub>From <a href="https://github.com/windingsky9-droid/Ssushhii/blob/main/src/research.py">src/research.py</a></sub>

**This page's own sky.** Every morning a GitHub Action asks where everything is, then draws the wheel at the top of this page.

```python
def lon(body, t):
    if body == ae.Body.Sun:
        return ae.SunPosition(t).elon % 360
    if body == ae.Body.Moon:
        return ae.EclipticGeoMoon(t).lon % 360
    return ae.Ecliptic(ae.GeoVector(body, t, True)).elon % 360

speed = signed(lon(body, t.AddDays(0.5)) - lon(body, t.AddDays(-0.5)))
retrograde = speed < 0   # the planet looks like it's moving backwards
```
<sub>From <a href="scripts/sky_today.py">scripts/sky_today.py</a></sub>

## What I play

### Chess

<img src="assets/chess-galaxy.jpg" width="100%" alt="All 2,122 of my chess games as stars in a spiral galaxy: the first game from 2021 at the core and the newest at the rim. Gold stars are wins, blue stars are losses, white stars are draws." title="Every game I've played. Yes, all of them.">

<sub>Every game I've played on chess.com, one star each: <b>2,122 games</b> since September 2021, spiralling out from the core to today at the rim. Gold = 1,014 wins, blue = 1,041 losses, white = 67 draws. The bigger gold stars are wins over higher-rated players. Path-traced in Blender by <a href="scripts/chess_galaxy.py">scripts/chess_galaxy.py</a>.</sub>

<a href="https://www.chess.com/member/WindingSkyy">
  <img src="assets/chess.svg" width="100%" alt="Chess card for WindingSkyy on chess.com: rapid rating with a sparkline, win record, win rates as white and as black, the last ten results and go-to openings with win rates" title="The rating goes up. Slowly. Like a planet.">
</a>

**[Play the WindingSkyy Arena](https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/chess.html)**: Rome against Greece in the browser, with a built-in engine, war horns and a herald that calls every move, zodiac piece skins, and puzzles cut from positions where I missed the winning move. It is [one HTML file](play/chess.html), so you can save it and play offline.

What Stockfish 16 found when it graded 1,987 of my games:

| Measure | Result |
|---|---|
| Average accuracy | 76% (80.5% in wins, 71.5% in losses) |
| Where I blunder | the middlegame: 11.2 per 100 moves, against 4.7 in endgames |
| Winning positions converted | 64% (797 of 1,243) |
| Lost positions saved | 27% (279 of 1,026) |
| Piece I hang most | the knight, 515 times |

### Today's puzzle

<a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/chess.html">
  <img src="assets/puzzle-today.svg" width="100%" alt="Today's chess puzzle: a real position from one of my own games where I had a winning move and missed it, with the move I played instead and the answer printed upside down" title="The answer is upside down. No peeking.">
</a>

<sub>A new one every morning, from the 30 positions where Stockfish caught me holding a win and letting it go. Turn your screen around for the answer, or play them all in the <a href="https://raw.githack.com/windingsky9-droid/windingsky9-droid/main/play/chess.html">Arena</a>. Drawn by <a href="scripts/puzzle_today.py">scripts/puzzle_today.py</a>.</sub>

<!-- COMMUNITY-CHESS:START -->

### Your move: one game, everyone plays

<p align="center"><img src="assets/live-board.svg" width="440" alt="Community chess, game 1: the current board with White to move"></p>

**Game 1 · move 1 · White to play.** Nobody has moved yet: the first move is yours.

Click a move, then press **Submit new issue** on the page that opens. No typing needed. The board updates in about a minute.

| Piece | Moves |
| :-- | :-- |
| ♙ Pawn | [a3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Ca2a3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [a4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Ca2a4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [b3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cb2b3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [b4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cb2b4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [c3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cc2c3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [c4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cc2c4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [d3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cd2d3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [d4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cd2d4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [e3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Ce2e3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [e4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Ce2e4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [f3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cf2f3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [f4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cf2f4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [g3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cg2g3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [g4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cg2g4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [h3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Ch2h3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [h4](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Ch2h4%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) |
| ♘ Knight | [Na3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cb1a3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [Nc3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cb1c3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [Nf3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cg1f3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) · [Nh3](https://github.com/windingsky9-droid/windingsky9-droid/issues/new?title=chess%7Cmove%7Cg1h3%7C1&body=Just+press+%2A%2ASubmit+new+issue%2A%2A.+You+don%27t+need+to+write+anything.%0A%0AThe+board+on+the+profile+updates+in+about+a+minute%2C+and+your+move+and+avatar+show+up+next+to+it.) |

<sub>Be the first name on the board. Moves are checked by <a href="scripts/community_chess.py">scripts/community_chess.py</a> in a GitHub Action.</sub>

<!-- COMMUNITY-CHESS:END -->

### Arma Reforger

<picture>
  <source media="(max-width: 600px)" srcset="assets/mortar-phone.svg">
  <img src="assets/mortar.svg" width="100%" alt="Four shells leave a mortar at the same speed. At 45 degrees the shell goes farthest. At 60 degrees it covers 87 percent of that, at 75 degrees half, at 85 degrees 17 percent. The closest one lands last.">
</picture>

Its island, Everon, is 51 km² with nowhere good to stand. The maths behind the mortars is simple and backwards: the tube only points between 45° and 85°, so to hit something **closer** you aim **higher**.

Army sights count in mils, 6,400 to a circle, because one mil is about one metre wide at one kilometre. A truck two metres wide that covers one mil is two kilometres away.

<sub>The curves leave out air drag, so read them as the idea and not as a range table. The 45° to 85° is the real M252 (800 to 1,515 mils in the US Army manual), island size from the <a href="https://store.steampowered.com/app/1874880/Arma_Reforger/">Steam page</a>.</sub>

## What I can help with

- Diagnose small Flask and REST endpoint issues.
- Connect documented APIs and handle errors clearly.
- Build focused dashboards and internal tools.
- Explore bounded AI/MCP integrations.
- Create browser-based visualization prototypes, from a chart to a full 3D scene.

## Start a conversation

[Open a service brief](https://github.com/windingsky9-droid/Ssushhii/issues/new?template=service-request.yml) with your goal, expected behavior and relevant constraints. Please leave passwords and API keys out of public issues.

Small Flask/API fixes can start at **$40 USD**, subject to confirming the exact issue and scope first.

<sub>This profile redraws its sky, today's puzzle, its chess card and its work board every morning, and the community game moves whenever someone plays. The scripts live in <a href="scripts">scripts/</a>, and the header is a Blender scene, path-traced frame by frame.</sub>
