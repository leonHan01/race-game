# DUSTLINE · 尘途拉力

**English** · [简体中文](README.zh-CN.md)

A 3D arcade racing game for the browser. Race cars and motorcycles through gravel trails, snowfields and indoor circuits, descend mountain roads on a longboard, or fly a winged car through airborne gates.

**49 routes · 7 event types · 7 cars · 2 motorcycles · 6 longboards**

Built with **Three.js, TypeScript and Vite**. Menus, HUD and optional co-driver speech are in Chinese. Races run locally against AI; preferences, records and replays are stored in your browser.

## Screenshots

Existing repository captures of the classic racing interface. The race image shows the starting grid during the countdown.

![Six-car starting grid with standings, minimap and speedometer](docs/screenshots/race.jpg)

| Main menu | Stage selection | Garage |
| --- | --- | --- |
| ![Pine Ridge and the FALCON R4](docs/screenshots/menu.jpg) | ![Stage catalog](docs/screenshots/stages.jpg) | ![Vehicle catalog](docs/screenshots/garage.jpg) |

See [screenshot notes](docs/screenshots/README.md) for the original capture details.

## Quick start

Requirements: **Node.js 20.19+ on the 20.x line, or 22.12+**, npm, and a browser supporting **WebGL 2** with hardware acceleration.

```bash
npm ci
npm run dev
```

Open [http://localhost:5175/](http://localhost:5175/). The development port is fixed: if `5175` is occupied, Vite stops instead of choosing another port. Opening `index.html` directly does not start the application correctly.

For a production build:

```bash
npm run build
npm run preview
```

The build goes to `dist/`; preview prints its own URL. Deploy the contents of `dist/` to a static host. Fonts are bundled locally, and vehicles and scenery are generated in code.

## Choose a race

Select a driving mode, an event, a compatible route and a vehicle in the main menu. Changing an event automatically selects compatible content when needed. Return to the main menu before changing the active race setup.

| Driving mode | Content | Driving style |
| --- | --- | --- |
| Classic racing / 经典竞速 | 38 routes, 7 cars and 2 motorcycles | Manual steering, drifting, nitro and terrain-driven jumps |
| Longboard downhill / 长板速降 | 8 downhill routes and 6 boards | Gravity, tucking, foot braking and slides |
| Fighter jet races / 战斗机低空竞速 | 3 air courses and 7 fighter profiles | Manual steering and altitude control; missed gates add 5 seconds automatically |

### Events

Open the event selector beside the selected event name. Standard racing supports spectating and historical ghosts; the six other events use their own objectives and records.

| Event | Compatible content | Objective |
| --- | --- | --- |
| Standard race / 标准竞速 | All driving modes | Race five AI opponents through every checkpoint to the finish |
| Elimination / 末位淘汰赛 | Closed ground or air courses; no longboards | Last place is eliminated every 30 seconds; keep lapping until one racer remains |
| Time survival / 极限续时赛 | All driving modes; solo | Reach checkpoints for progressively smaller time extensions and finish before time expires |
| Drift score / 漂移积分赛 | Cars on ground circuits; solo | Score forward-moving drifts for 90 seconds, build up to ×5 and bank a combo after 1.2 seconds without scoring a drift |
| Stunt challenge / 特技闯关 | Cars on routes with at least 3 jumps; solo | Complete a 35 m jump, 1 second of airtime, then a 25 m jump landing within 4 m of the centreline, using different ramps |
| Air obstacles / 空中障碍赛 | Fighter jets; solo | Pass moving gates and avoid red obstacles before time or vehicle condition runs out |
| Pursuit / 追逐逃脱 | Cars on open ground routes | Escape five pursuers or chase one target; choose your role in the event selector |

In drift events, damage or recovery discards the unbanked combo. Stunts require a safe landing and must be completed before the finish or timeout. Air gates award **300 points** within 12 m of the centre and **100 points** elsewhere inside the opening; an obstacle hit costs **200 points, 3 seconds and 20 condition points**. Pursuit locks accumulate within **14 m**: 3 seconds catches the target when chasing, while 4 seconds loses the race when escaping. Moving away gradually reduces the lock; recovery does not clear it.

## Controls

| Input | Cars / motorcycles | Longboard | Fighter jet |
| --- | --- | --- | --- |
| `W` / `↑` | Accelerate | Push at low speed | Accelerate |
| `S` / `↓` | Brake; keep holding after stopping to reverse | Foot brake | Slow to a hover |
| `A` / `D`, `←` / `→` | Steer | Lean and steer | Turn |
| Hold `Space` | Handbrake / rear-wheel slide | Hands-down slide | Ascend |
| Hold `Shift` | Nitro | Tuck to reduce drag | Boost |
| `Q` | — | 180° stance switch | Descend |
| Hold `X` | — | Stand-up speed check | — |
| `C` | Switch chase / low camera | Switch chase / low camera | Switch air camera |
| `R` | Recover to the route, with a 5-second penalty | Same | Recover before the next gate |
| `Esc` / `P` | Pause / resume | Pause / resume | Pause / resume |

Touch controls provide the corresponding driving buttons. Automatic throttle or automatic pushing assists acceleration; steering stays manual. Recovery also deducts 5 seconds from timed challenges.

Cars and motorcycles reverse at up to **30 km/h**. Hold forward throttle to stop reversing before moving ahead. Longboards can also switch stance with a double tap or a 0.6-second hold of `Space` once moving above roughly 11 km/h. See the [longboard action guide](docs/longboard-actions.md) for the slide and stance system.

## Driving and vehicles

### Cars and motorcycles

| Vehicle | Type | Ground top speed |
| --- | --- | --- |
| SWIFT F2 | FWD hatchback | 220 km/h |
| FALCON R4 | AWD rally car | 250 km/h |
| COMET RS | RWD rally coupe | 250 km/h |
| NOMAD T4 | AWD off-road pickup | 210 km/h |
| THUNDER V8 | RWD muscle car | 245 km/h |
| VORTEX GT | RWD mid-engine supercar | 250 km/h |
| SUMMIT X4 | AWD expedition SUV | 200 km/h |
| APEX R600 | Sport motorcycle | 250 km/h |
| TRAIL X450 | Enduro motorcycle | 215 km/h |

These are normal limits for undamaged vehicles. Ground nitro adds **70 km/h**, up to **320 km/h**. Flight speed limits have increased by **300% to 4× their original values**: normal limits are **800–1000 km/h**, and boost adds **280 km/h**, up to **1280 km/h**. Ground speed limits and longboard limits are separate.

On the ground, steer while holding `Space` to drift and build nitro. Longer holds deepen the slide; countersteer to control it, then release to recover grip. The handbrake continues slowing the vehicle even with throttle held. Nitro drains at **25% per second**, so a full tank lasts about 4 seconds. Brake and handbrake inputs take priority over boost.

Jumps come from driving over crests, with no jump button. Airborne ground vehicles keep horizontal momentum and fall under gravity; tyre steering, braking and nitro resume on landing. The HUD reports airtime and height, while the camera avoids added shake.

### Fighter jets

| Aircraft | Type | Normal top speed |
| --- | --- | --- |
| SWIFT F2 | Light fighter | 880 km/h |
| FALCON F4 | Multirole fighter | 1000 km/h |
| COMET F6 | Fast interceptor | 1000 km/h |
| NOMAD F9 | Heavy fighter | 840 km/h |
| THUNDER F8 | Twin-engine interceptor | 980 km/h |
| VORTEX F22 | Agile fighter | 1000 km/h |
| SUMMIT F15 | Heavy multirole fighter | 800 km/h |

Flight uses dedicated fighter jets with swept wings, enclosed canopies, twin tails and rear exhausts for the player, AI, historical ghosts and hangar previews. They start with full boost energy and recharge **12% per second** when boost is released. Altitude is controlled manually; releasing ascent or descent settles the hover. Gate checks include height, direction and the circular opening. Missing a gate automatically adds **5 seconds** and advances the target, including the final gate; no return is required. Each gate is penalized only once. Misses earn no gate points or survival time bonus, and timed challenges also deduct 5 seconds from the remaining time. Jets can pass through each other; low-altitude contact reduces condition.

### Longboards

| Board | Character |
| --- | --- |
| RIDGELINE DH | Balanced drop-through board |
| BREEZE CR42 | Stable pintail cruiser with strong grip |
| NEEDLE DH36 | Short wheelbase and responsive steering |
| SWITCHBLADE FR | Symmetric freeride board with stronger sliding deceleration |
| CARBON AERO | Long-wheelbase racing board with steady high-speed handling |
| ATLAS ENDURANCE | Wide, durable board with strong foot braking |

All six boards have a **270 km/h** speed cap when undamaged. Gravity supplies acceleration, pushing helps below about 32 km/h, and tucking reduces drag without consuming energy. Foot braking and slides take priority over pushing and tucking. This discipline has no nitro. Riders animate leaning, pushing, braking, glove contact and Regular / Switch stance changes.

## Course guide

The **49 routes** comprise 38 car/motorcycle routes, 8 longboard descents and 3 air courses. Route lengths below are approximate, measured along the route.

The 38 ground routes include **35 outdoor routes and 3 indoor venues**. Overlapping catalog tags cover **22 circuits**, **11 jump courses** and **4 coaster-park courses**. The in-game catalog shows route previews, surface, difficulty, length, medal targets and elevation where applicable.

- **Learn the controls:** Green Valley and the enclosed Hangar Run.
- **Mountain and endurance driving:** Pine Ridge, Jade Serpent, Highland Crest and Canyon Staircase.
- **Indoor racing:** Hangar Run, Rally Dome and Depot Sprint, with roofs, walls and a shared start/finish.
- **Coaster parks:** Sky Plunge, Cyclone Helix, Candy Waveway and Comet Hop combine climbs, plunges, spirals or consecutive jumps.
- **Technical challenges:** Pinball Gallery's repeated chicanes, Aurora Keyhole's snowy bends and Cloudfall Run's 412 m descent.

Standard ground races require **5 checkpoints in order** and run one lap on circuits. Elimination and drift events continue into additional laps. Catalog categories overlap and are filters, not extra routes.

### Longboard descents

| Route | Length | Descent |
| --- | --- | --- |
| Ridgeline Descent / 云脊速降 | 5.24 km | 260 m |
| Jade Forest / 青岚林道 | 4.09 km | 150 m |
| Sunset Foothills / 落日山麓 | 5.87 km | 300 m |
| Amber Switchbacks / 枫谷回旋 | 5.74 km | 280 m |
| Red Cliff Drop / 赤壁天路 | 5.96 km | 390 m |
| Mist Ridge Enduro / 雾岭长降 | 8.06 km | 480 m |
| Cedar Descent / 苍杉长降 | 14.55 km | 540 m |
| Terrace Switchbacks / 天梯十八折 | 15.60 km | 640 m |

### Air courses

| Route | Length | Gates | Layout |
| --- | --- | --- | --- |
| Cloud Gates / 云海空门 | 4.13 km | 10 | Low river-valley S-bends, wooded banks and grass slopes |
| Canyon Wings / 峡湾穿梭 | 7.46 km | 14 | Low river turns between layered sandstone cliffs |
| Sunset Skyway / 落日天环 | 6.74 km | 16 | Low wetland circuit, broad waterways and sunset sandbanks |

All three routes run roughly **30–50 m above the surface**, with flight ceilings of **90–96 m**. Smaller gates and their moving variants stay above the minimum flight height. Rivers, shorelines, trees and rocks provide nearby visual references; paired surface lights trace the route. Scenery uses static instances and spatial culling, with fewer trees at low quality and no extra texture downloads or real-time shadow maps.

The gold double ring marks the next target gate. The HUD shows direction, distance and altitude difference. In the obstacle event, gates move and red boxes are solid hazards.

## Opponents, records and spectating

Standard races include **five AI opponents**. Easy, medium and hard settings change grip and opponent pace. Ground AI brakes for corners, follows traffic and overtakes; medium and hard opponents can drift, and hard opponents charge nitro through valid drifts and boost on safe exits. Ground vehicles use collision response and course boundaries, including on jump routes.

Standard-race best times are separated by **driving mode, route, vehicle, difficulty and throttle setting**. Challenge records also distinguish the event and pursuit role; scored events favour points, then lower time. Preferences and result records use local storage. Complete historical trajectories use IndexedDB, with a session fallback when persistent storage is unavailable.

A standard race replays the **five fastest compatible historical runs on the same route**, regardless of vehicle, difficulty or throttle setting. Ghosts are coloured cyan, gold, pink, green and violet and reproduce movement, jumps, stance changes and recorded boosts without collisions or affecting live standings. Only completed runs with saved trajectories can be replayed.

Choose **空中观赛** from a standard-race menu to watch AI and the route's fastest five compatible historical runs across vehicle, difficulty and throttle settings. `C` cycles follow targets; `F` toggles the free camera. In free-camera mode, `WASD` moves, `Q / E` lowers/raises the camera, `Shift` moves faster, dragging or arrow keys changes the view, and the wheel adjusts height. Touch camera controls are also available.

Saves stay in the current browser and site origin. There is no account or cloud sync; clearing site data removes local records and replays.

## Settings and performance

- **Graphics:** standard quality targets 60 fps; lightweight quality reduces pixel density and vegetation and targets 30 fps. These are scheduling targets, not guaranteed frame rates.
- **Driving:** three difficulty levels, optional automatic throttle/pushing, three liveries and two follow-camera views. Driving mode selections are remembered separately.
- **Audio:** synthesised engine and road sounds, plus optional Chinese pace-note speech where the browser supports it.
- **Pause:** losing focus or hiding the tab pauses an active race. Menu and paused scenes render on demand.

Simulation uses a fixed **60 Hz** step with interpolated presentation. Track queries use a spatial index; scenery chunks use frustum and distance culling, shared resources and instancing. Invisible rivals skip appearance updates, and route previews are cached.

## Development

**Project rule: do not launch the game for verification.** Use Node.js tests and production builds. Development and preview servers are for manually playing the game, not automated verification.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server on port 5175 |
| `npm run typecheck` | Check TypeScript without emitting files |
| `npm test` | Run the Node.js test suite without a browser or WebGL context |
| `node --import tsx --test --test-concurrency=1 tests/*.test.ts` | Run test files serially to reduce concurrent CPU and memory use |
| `npm run build` | Type-check and write the production build to `dist/` |
| `npm run preview` | Serve the production build for manual use |
| `npm run benchmark:performance` | Measure CPU work and geometry counts in Node.js; does not measure browser FPS |

```text
src/
├── content/          Routes, vehicles, difficulty and event definitions
├── simulation/       Driving, flight, AI, collisions, challenges and ghosts
├── render/           Three.js scenery, vehicles, cameras and effects
├── ui/               Menus, HUD, catalogs and event results
├── main.ts           Application lifecycle and integration
├── presentation.ts   Fixed-step simulation and interpolated poses
├── input.ts          Keyboard and touch driving controls
├── free-camera-input.ts
├── audio.ts          Engine audio and pace-note speech
├── settings.ts       Preferences and standard-race records
├── event-records.ts   Challenge records
└── ghost-records.ts   Persistent historical trajectories
tests/                Node.js simulation, input and geometry checks
scripts/              Performance benchmark and asset-preview helpers
docs/                 Screenshot notes and vehicle/action references
```

For content changes, start with [route definitions](src/content/stages.ts), [flight courses](src/content/flight-stages.ts), [vehicles](src/content/vehicles.ts) and [event compatibility](src/content/events.ts). Flight speed scaling is defined in [flight.ts](src/simulation/flight.ts).

## Scope and troubleshooting

This is a local arcade game with AI, without online multiplayer or a backend service. It does not simulate a complete tyre or suspension model, rollovers, or collisions with every decorative object. Air obstacles have their own collision rules.

If graphics cannot initialise, check WebGL 2 and hardware acceleration. On a slower device, choose lightweight graphics and keep only one game tab open. Co-driver speech depends on browser and system voices. A port conflict requires freeing port `5175`; the development server does not switch ports automatically.

Further references: [vehicle appearance](docs/vehicle-appearance.md), [longboard actions](docs/longboard-actions.md), [screenshot notes](docs/screenshots/README.md).
