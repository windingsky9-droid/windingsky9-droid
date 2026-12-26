# How the Chess Arena pieces, boards and arena are made

Every piece starts as a height map, is lit in Blender's Cycles renderer, and ends as a small transparent picture the page can place on any square.

```bash
cd scripts/chess
python carve.py legion,hoplite,zodiac,classic     # height maps:  h-<set>-<piece>.npz
python render3d.py legion all 384 20              # one set in all 15 materials, 384 px
python boards.py colosseum,night 24               # boards, lit the same way
python arena.py wide 36 1 && python arena.py tall 30 1
python pack.py                                    # shrinks everything into play/chess/
```

Needs `bpy` 5.3, `numpy`, `scipy`, `pillow` and `svgelements`. Nothing here needs a graphics card.

| File | What it does |
| :-- | :-- |
| `carve.py` | builds each piece from turned shapes, carved figures and engraved lines |
| `render3d.py` | turns a height map into marble, gold, bronze with patina, lapis, jade, neon and nine more, with its own shadow |
| `boards.py` | twelve boards with real frames: Greek key, mosaic, red-figure vase, night sky, walnut |
| `arena.py` | the Colosseum at night behind the board, with a crowd in the arches; wide for screens, tall for phones |
| `firesky.py` | paints the flames, the sparks, the moon and the stars over it: Orion and the Big Dipper sit where they belong |
| `pack.py` | strips of six pieces, the armoury sheet, boards and arena as WebP |

**Credit:** the figures of Caesar, the helmets, the owl, Pegasus, the horses, the shield and the wings start from icons by Lorc, Delapouite, Skoll and others at [game-icons.net](https://game-icons.net), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). They were turned into reliefs, given depth and combined with my own shapes. Zeus, the pedestals, the boards and the arena are my own.
