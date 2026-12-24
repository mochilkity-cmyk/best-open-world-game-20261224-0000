# Lantern Terraces — Valley Courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/mochilkity-cmyk/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/mochilkity-cmyk/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Bounty: [best-open-world-game-20261224-0000 on make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000)

A complete, original open-world courier game in plain JavaScript and canvas —
no libraries, no assets, no network. Serve `game/` with any static server and
open `game/index.html` in desktop Chrome.

## The valley

You are the courier of Lantern Terraces, a terraced valley under the sleeping
volcano Gunung Laras. Seven named districts — Pasar Lampion (Lantern Market),
Sawah Bertingkat (Flooded Terraces), Desa Panggung (Stilt Village), Dermaga
Bambu (Bamboo Dock), Kebun Kopi (Coffee Gardens), Bukit Teh (Tea Hill) and
Bukit Menara (Lantern Tower Hill) — are split by a winding river with two
bridges, dirt cart roads, dashed footpaths and flooded terrace bunds.

Deliver **six chained parcels** (seed rice, lantern wicks, river fish, lamp
oil, coffee seedlings, festival lanterns) between named villagers before dusk
ends the 8-minute delivery day. Every leg is a route choice:

- **On foot** — footpaths and terrace shortcuts, but flooded bunds slow you
  and the deep river stops you except at the bridges. Sprinting drains stamina.
- **Perahu Bambu boat** — fast on the river, current-assisted southbound,
  honest rowing northbound, banks block the hull.
- **Gerobak Motor cart** — fastest on roads, thirsty for fuel off them,
  hopeless in flooded terraces. Free refuel drums at the market and the dock.

Off the golden route ribbon: **8 discoverable landmarks** with lore (Lantern
Tower, Three-Step Falls, Giant Banyan, Old Waterwheel…) and **12 golden
fireflies**. Villagers stroll their districts, the sky runs dawn to
lantern-lit dusk, and all music and sound are woven from WebAudio oscillators.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move (weighted acceleration) |
| Shift | Sprint (stamina) |
| Space | Hop |
| Mouse hold | Steer toward pointer |
| E | Talk / collect / deliver |
| F | Board boat · drive cart · step out |
| M | Full valley map with route, ledger and advice |
| P / Esc | Pause |
| R | Restart the delivery day |

Win by delivering all six parcels before dark; lose when dusk falls first.
Score rewards deliveries, fireflies, discoveries and daylight left over.

## Source layout

One clear job per file under `game/src/`:

- `valley-game.js` — game loop, screens, input, camera, particles
- `valley-world-map.js` — the deterministic map: districts, river, roads, buildings, trees
- `terrain-painter.js` — oblique painting of terraces, river, bridges, houses, landmarks
- `character-controller.js` — courier movement weight, stamina, collision, drawing
- `vehicle-crossing.js` — boat current and cart fuel/road physics and drawing
- `courier-tasks.js` — the six-delivery chained ledger
- `route-ribbon.js` — golden ribbon, edge arrow, map roads
- `minimap-hud.js` — task banner, clock, meters, minimap, full map
- `landmark-lore.js` — discovery journal and lore toasts
- `day-cycle.js` — sky, sun arc, volcano horizon, dusk shade
- `sound-weaver.js` — all WebAudio music and effects, generated in code

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` via the kit's
`vendor/makefun-game.ts`. Run locally with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.
