# DUSTLINE · 尘途拉力

**English** · [简体中文](README.zh-CN.md)

A 3D arcade racing game for the browser. Race cars and motorcycles through gravel trails, snowfields and indoor circuits, descend mountain roads on a longboard, or fly fighter jets through low-altitude gates.

**50 routes · 9 event types · 35 race cars · 24 mountain off-roaders · 5 motorcycles · 1 mountain bike · 6 longboards · 16 fighter jets · Skyboard · Flying Carpet · Somersault Cloud · Flying Sword**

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

Start with the current setup or open **选择玩法** to choose a race, free exploration or a challenge. Select the route or vehicle name at the bottom to see map details, switch routes, change vehicles or pick a livery. The **?** button opens the controls for the current event.

| Driving mode | Content | Driving style |
| --- | --- | --- |
| Classic racing / 经典竞速 | 38 routes, 35 cars and 5 motorcycles | Manual steering, drifting, nitro and terrain-driven jumps |
| Mountain biking / 山地自行车 | Fir Ridge, RIDGE DH 29 | Six-rider downhill race with pedalling, tucking, braking and jumps |
| Longboard downhill / 长板速降 | 8 downhill routes and 6 boards | Gravity, nitro, tucking, foot braking and slides |
| Flight races / 低空飞行竞速 | 3 air courses, 16 fighter jets, a skyboard, a flying carpet, a somersault cloud and a flying sword | Manual steering and altitude control; missed gates add 5 seconds automatically |

### Mountain biking

Choose **选择玩法 → 山地自行车 → 开始下山**. Race five AI riders from a two-row grid. Follow the orange tape down Fir Ridge from 405 m to 45 m over 2.40 km. Pass four timing posts and the finish in order. Race your recorded ghosts to beat your best time.

Gravity accelerates the bike downhill. Pedal with `W` up to 54 km/h, hold `Shift` to tuck, and lean with `A` / `D`. Use `S` for both brakes or Space for the rear brake. Line up before the three dirt jumps. Steering and braking resume on landing. Press `R` to recover with a five-second penalty.

The [Blender source](art/mtb.blend) contains the bike and rider. To regenerate the source, GLB and thumbnail, run `blender -b --factory-startup -t 1 -P scripts/blender-mtb.py -- --thumbnail`.

### Mixed racing

Open **选择玩法 → 混合竞速 → 选择参赛载具**. Pick one of two cars, two motorcycles, a longboard and a jet. Five AI racers fill the remaining slots. All six entrants follow the same checkpoints on 24 outdoor roads. Finish order determines position. Recovery penalties count toward personal times.

The shared speed limit before boost is 216 km/h. Hold `W` for continuous power on the assisted board, `Shift` to tuck and boost, or `G` for nitro alone. The jet flies 9–18 m above the road. Steer with `A` / `D`, climb with Space, descend with `Q` and double-tap Space to roll. Fly over each checkpoint to register it.

### Free exploration

- **Electric cars** appear first in the car garage for classic racing and ground exploration. [View all four models](docs/previews/electric.png). They use a single forward ratio and a speed-dependent motor sound.
- [Audi A6L and A7 Sportback](docs/audi.md) follow the four EVs. The A6L has steadier handling and the A7 turns in more quickly.
- [Four sports cars](docs/sports.md) follow the Audis. Choose the BMW M4 for drifting, the Mercedes-AMG GT for fast straights, the Porsche 911 Carrera S for tight turns or the Nissan GT-R R35 for all-wheel-drive launches.
- [Four mid-engine supercars](docs/sports.md) follow the GT-R. The Ferrari 458 Italia suits controlled slides, the Lamborghini Aventador holds the line on corner exits, the McLaren P1 brakes hard and the Bugatti Veyron excels on straights.
- [Four original race cars](docs/racers.md) include a single-seater, a wide-body GT, a short-wheelbase rally hatch and a drift pickup.
- [The second set of race cars](docs/legends.md) adds a vintage roadster, a longtail endurance car, a hillclimb special and a cab-over racing truck.
- **Mountain off-road (山地越野)** offers two maps and [24 off-road vehicles, including the Mercedes-AMG G 63, Land Rover Defender 110, Toyota Land Cruiser 300, Jeep Wrangler, Ford Bronco, Suzuki Jimny and six crawlers](docs/mountain.md). In Granite Pass, follow the orange flags north to the snowy pass or explore off the trail. Each wheel has independent travel and a damped spring.
- **山地越野 → 选择越野地图 → 芦湾泥地** opens Reed Marsh. Follow the cyan flags or use `G` to switch between shallow mud, a deep trench and staggered ridges. Each wheel sinks independently. Deep mud, slow travel and wheelspin increase the risk of getting stuck. The HUD shows the deepest wheel in centimetres. Each tyre leaves a groove in the mud with raised edges that grow as the wheel sinks. Recent tracks survive recovery and lane switches. Restarting clears them. Try low range (`L`), front and rear differential locks (`Z` and `X`) or the winch (`H`) near a flagpole. The game remembers your off-road map and vehicle.
- **Free roam (自由驰骋)** lets cars and motorcycles jump the rolling crests of the Open Range. Hold `W` straight from the start for a first jump at about 145 m. Approach slowly to stay grounded, or line up your landing before takeoff.
- **Free flight (自由飞行)** opens the Sky Islands. Fly and roll in any direction with automatic terrain clearance and a 900 m altitude ceiling.

All four maps extend indefinitely in every horizontal direction. Start immediately with no opponents, timer, checkpoints or finish line. The compass and odometer appear at the top left. Press `R` to return to the starting point while keeping your mileage. Press `Esc` or `P` to pause. Pick the corresponding mode under **选择玩法 → 标准竞速** to restore your previous course.

### Events

Changing the event automatically selects compatible content when needed. Standard racing supports historical ghosts. Six-racer events also support spectating. Other events have their own objectives and records.

| Event | Compatible content | Objective |
| --- | --- | --- |
| Standard race / 标准竞速 | All driving modes | Race five AI opponents for finishing position |
| Mixed racing / 混合竞速 | 24 outdoor roads and four vehicle classes | Cross the same checkpoints and finish line as five AI racers |
| Elimination / 末位淘汰赛 | Closed ground or air courses; no longboards | Last place is eliminated every 30 seconds; keep lapping until one racer remains |
| Time survival / 极限续时赛 | All driving modes; solo | Reach checkpoints for progressively smaller time extensions and finish before time expires |
| Drift score / 漂移积分赛 | Cars on ground circuits; solo | Score forward-moving drifts for 90 seconds, build up to ×5 and bank a combo after 1.2 seconds without scoring a drift |
| Stunt challenge / 特技闯关 | Cars on routes with at least 3 jumps; solo | Complete a 35 m jump, 1 second of airtime, then a 25 m jump landing within 4 m of the centreline, using different ramps |
| Air combat / 空战模式 | Any aircraft on Sky Islands | Clear three waves of three drones before the timer or aircraft condition runs out |
| Air obstacles / 空中障碍赛 | Any aircraft, solo | Pass moving gates and avoid red obstacles before time or vehicle condition runs out |
| Pursuit / 追逐逃脱 | Cars on open ground routes | Escape five pursuers or chase one target; choose your role in the event selector |

In drift events, damage or recovery discards the unbanked combo. Stunts require a safe landing and must be completed before the finish or timeout. Air gates award **300 points** within 12 m of the centre and **100 points** elsewhere inside the opening; an obstacle hit costs **200 points, 3 seconds and 20 condition points**. Pursuit locks accumulate within **14 m**: 3 seconds catches the target when chasing, while 4 seconds loses the race when escaping. Moving away gradually reduces the lock; recovery does not clear it.

### Air combat

Select **选择玩法 → 赛事挑战 → 空战模式**. The aircraft enters at cruising speed. Turn with A/D and change altitude with Space/Q on jets or E/Z on the skyboard, carpet, cloud or sword. Hold J to fire when the reticle turns cyan. A gold target frame means a missile is ready to track that drone. Press K to launch when the four-second cooldown is clear. Touch buttons provide both attacks. Turn, change altitude or roll away from incoming red orbs (double-tap Space on jets or press F on the skyboard, carpet, cloud or sword). There are no gates or route recovery in this mode.

Each drone awards 1,000 points and each dodge awards 100. Hits cost 20% condition. Clearing all nine drones adds 10 points per whole second left and 5 per remaining percentage point of condition. The normal time limit is 90 seconds.

## Controls

**Skyboard, Flying Carpet, Somersault Cloud and Flying Sword** use the longboard controls below except for `G`. Hold `W` to keep accelerating and `Shift` to tuck and boost. Use `E` / `Z` to climb or descend and `F` to roll.

| Input | Cars / motorcycles | Longboard | Fighter jets |
| --- | --- | --- | --- |
| `W` / `↑` | Accelerate | Push at low speed | Accelerate |
| `S` / `↓` | Brake; keep holding after stopping to reverse | Foot brake | Slow to a hover |
| `A` / `D`, `←` / `→` | Steer | Lean and steer | Turn |
| Hold `Space` | Handbrake / rear-wheel slide | Brake with a random hand-down or hands-free slide | Ascend |
| Double-tap `Space` | — | Two brake presses | 360° roll |
| Hold `Shift` | Nitro | Tuck and boost | Boost |
| Hold `G` | — | Unlimited nitro | — |
| `Q` | Hold for left profile (cars) | 180° stance switch | Descend |
| `E` | Hold for right profile (cars) | — | — |
| `J` / `K` | — | — | Air combat only · hold to fire pulses / launch a locked missile |
| Hold `X` | — | Stand-up speed check | — |
| `C` | Switch chase / low camera | Cycle four longboard views | Switch air camera |
| `R` | Recover to the route, with a 5-second penalty | Same | Recover before the next gate |
| `V` | Start recording / stop and download | Same | Same |
| `Esc` / `P` | Pause / resume | Pause / resume | Pause / resume |

In every mode, **scroll up to zoom in or down to zoom out**. Hold the middle mouse button and drag horizontally to orbit 360° or vertically to tilt. Press **`Enter`** to ease back to the original angle and distance while the camera keeps following the racer. This also works in spectator mode.

Touch controls provide the corresponding driving buttons. Automatic throttle or automatic pushing assists acceleration; steering stays manual. Recovery also deducts 5 seconds from timed challenges.

Cars and motorcycles reverse at up to **30 km/h**. Hold forward throttle to stop reversing before moving ahead. On a longboard, each press of `Space` selects one brake style until release. Use `Q` or the 180° button above roughly 11 km/h to change stance. See the [longboard action guide](docs/longboard-actions.md) for the slide and stance system.

### Video recording

Click **录屏** in the top right or press `V` to start. Repeat to stop and download. You can start before launch, during a race, in free roam or while spectating. Pausing the race pauses recording. A clip ends and downloads automatically at results, restart, return to the menu or around 256 MB.

By default, the game captures the 3D scene at up to 30 fps and includes game sound effects when enabled. The microphone and synthesized pace notes are excluded. To include the speedometer, map and other interface elements, enable **Settings → 录制仪表界面** and select the game tab when prompted. This option requires tab sharing support and HTTPS or localhost.

Videos stay on your device. Recordings use **MP4** when supported and fall back to WebM. If the download is blocked, use **Settings → 下载最近录屏** to retry. Only the latest clip is available until you reload or close the page.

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
| NEON RX | RWD retro coupe with pop-up lights | 235 km/h |
| COAST W6 | AWD performance wagon | 240 km/h |
| DUNE XR | AWD desert racer | 215 km/h |
| SOLAR S2 | RWD two-seat roadster | 225 km/h |
| RELAY V5 | FWD high-roof racing van | 195 km/h |
| PULSE P1 | RWD endurance prototype | 250 km/h |
| Tesla Model 3 | RWD electric sedan | 200 km/h |
| Xiaomi SU7 | AWD electric sports sedan | 250 km/h |
| XPENG G6 | AWD electric SUV | 202 km/h |
| Li MEGA | AWD electric MPV | 180 km/h |
| Audi A6L | AWD long-wheelbase sedan | 250 km/h |
| Audi A7 Sportback | AWD fastback | 250 km/h |
| BMW M4 | RWD inline-six coupe | 250 km/h |
| Mercedes-AMG GT | RWD front-mid-engine V8 coupe | 250 km/h |
| Porsche 911 Carrera S | RWD rear-engine coupe | 250 km/h |
| Nissan GT-R R35 | AWD twin-turbo coupe | 250 km/h |
| Ferrari 458 Italia | RWD mid-engine V8 supercar | 250 km/h |
| Lamborghini Aventador | AWD mid-engine V12 supercar | 250 km/h |
| McLaren P1 | RWD hybrid supercar | 250 km/h |
| Bugatti Veyron | AWD W16 supercar | 250 km/h |
| KITE F9 | RWD single-seater | 250 km/h |
| CHISEL GT3 | RWD mid-engine GT | 250 km/h |
| QUARTZ 4R | AWD short-wheelbase rally hatch | 218 km/h |
| ANVIL 88 | RWD drift pickup | 238 km/h |
| LAUREL 62 | RWD vintage roadster | 222 km/h |
| CLIPPER LM | RWD longtail endurance racer | 250 km/h |
| SPIRE HX | AWD hillclimb special | 232 km/h |
| MAMMOTH T16 | RWD cab-over racing truck | 176 km/h |
| APEX R600 | Sport motorcycle | 250 km/h |
| TRAIL X450 | Enduro motorcycle | 215 km/h |
| EMBER 750 | Café racer | 232 km/h |
| IRON V1200 | Cruiser | 220 km/h |
| NORTH GT | Touring motorcycle | 242 km/h |

These are normal limits for undamaged vehicles. Nitro on cars and motorcycles adds **70 km/h**, up to **320 km/h**. Flight uses a **4× speed multiplier (+300%)**. With the expanded fleet, normal limits range from **800–1100 km/h**; boost adds **280 km/h**, reaching **1380 km/h** in the LANCER F104. Longboards have their own speed limits.

In a car or on a motorcycle, steer while holding `Space` to drift and build nitro. Longer holds deepen the slide; countersteer to control it, then release to recover grip. The handbrake continues slowing the vehicle even with throttle held. Nitro drains at **25% per second**, so a full tank lasts about 4 seconds. Brake and handbrake inputs take priority over boost.

Jumps come from driving over crests, with no jump button. Airborne ground vehicles keep horizontal momentum and fall under gravity; tyre steering, braking and nitro resume on landing. The HUD reports airtime and height, while the camera avoids added shake.

### Aircraft

| Aircraft | Distinct airframe | Engines | Normal top speed |
| --- | --- | --- | --- |
| SWIFT F2 | Compact light fighter with one vertical tail | Single | 880 km/h |
| FALCON F4 | Swept wings and canted twin tails | Twin | 1000 km/h |
| COMET F6 | Delta wing and forward canards | Single | 1000 km/h |
| NOMAD F9 | Forward-swept experimental fighter with canards | Twin | 840 km/h |
| THUNDER F8 | Long nose, extended canopy and sharply swept wings | Twin | 980 km/h |
| VORTEX F22 | Faceted stealth body, diamond wings and rectangular nozzles | Twin | 1000 km/h |
| SUMMIT F15 | Broad straight wings and widely spaced twin tails | Twin | 800 km/h |
| MANTA X48 | Tailless flying wing with a notched trailing edge | Twin | 920 km/h |
| KESTREL F7 | Double-delta wing and a single vertical tail | Single | 900 km/h |
| SPECTER F23 | Strongly canted V-tail and diamond wings | Twin | 1000 km/h |
| LANCER F104 | Slender fuselage, short blade wings and a tall vertical tail | Single | 1100 km/h |
| F-14 TOMCAT · 雄猫 | Variable-sweep wings, tandem cockpit, twin nacelles and vertical tails | Twin | 1060 km/h |
| J-20 · 歼-20 威龙 | Canard delta, canted twin fins and graphite camouflage | Twin | 1080 km/h |
| SU-35 · 苏-35 侧卫 | Broad wing roots, extended tail cone and ice-blue camouflage | Twin | 1020 km/h |
| RAFALE · 阵风 | Silver delta wing, close-coupled canards and a single fin | Twin | 980 km/h |
| F-35A · 闪电 II | Broad fuselage, gold-tinted frameless canopy and twin canted fins | Single | 1040 km/h |
| SKYBOARD · 飞行滑板 | Stand-up flight deck with short swept wings and side-mounted jets | Twin | 880 km/h |
| ZEPHYR · 飞毯 | Crimson flying carpet with gold stars and fluttering fringe | None | 860 km/h |
| AUREUS · 筋斗云 | White billows with pale blue shading and a curling tail that stretches at speed | None | 960 km/h |
| 青霄 · 御剑飞行 | Silver blade with a gilded guard, a red tassel and twin turquoise trails | None | 1040 km/h |

[Preview the 12 remodeled jets](docs/previews/blender-airframes.png) · [View the J-20 and Su-35](docs/previews/blender-jets.png) · [Rafale and F-35A front and rear views](docs/previews/blender-rafale-f35a.png)

The J-20 favors acceleration on straights and the Su-35 favors tight turns. Speeds are tuned for the game.

Choose **选择玩法 → 飞行模式 → 选择飞行器 → SKYBOARD · 飞行滑板**. Press `W` to push off at low speed and hold it to accelerate. Use `S` to foot brake, `A` / `D` to carve and grab the rail, and `Shift` to tuck and boost. Press `Space` for a random hand-down or hands-free slide, or `X` for a stand-up speed check. Above about 11 km/h, press `Q` or tap Switch to rotate the deck and change your leading foot while the jets stay on course. Use `E` to climb, `Z` to descend and `F` to roll.

Choose **ZEPHYR · 飞毯**, **AUREUS · 筋斗云** or **青霄 · 御剑飞行** in the same hangar for the same rider moves and controls. The carpet brakes harder and rotates with the rider during a switch. The cloud accelerates faster and turns more sharply. It stays white when you change the rider’s colors. The sword is faster on straights and keeps pointing forward as you switch feet. Its tassel swings as you turn.

Small white puffs drift down from the cloud throughout flight. Hold `Shift` to boost and see blue-white streams curl behind the cloud or twin turquoise trails flare from the sword guard.

The hangar also offers 16 fighter jets. MANTA favors steady turns and strong braking, KESTREL is the most agile, SPECTER balances speed and agility, and LANCER has the fastest acceleration and top speed. Cards compare steering and thrust against FALCON = 100. Aircraft selection survives reloads and switches to other modes; flight-only IDs appear only in the hangar.

The selectable **F-14 Tomcat** takes its twin-engine, two-seat variable-wing layout from the [U.S. Navy fighter](https://www.history.navy.mil/content/history/museums/nnam/explore/collections/aircraft/f/f-14a-tomcat.html). Its game wing schedule keeps the wings at **20° below 400 km/h**, progressively sweeps them to **68° by 950 km/h**, and reopens them as speed drops. The HUD shows the current angle. Seams, markings and navigation lights move with the wings; water contact during banks and rolls follows the current wing position. Historical replays reconstruct the same pose from their recorded speed. Both poses keep six material batches without loading textures or rebuilding geometry every frame.

Hangar previews, player models and historical ghosts use the matching design; AI rivals retain their existing fleet. Details include wing leading edges, control-surface seams, canopy frames, intake ducts, underbody service panels and nozzle internals. Exhaust positions and ground contact during a roll follow the selected airframe. Existing saved selections, handling profiles and independent records are retained.

Steering responds quickly, reverses promptly and retains more authority at high speed. Full input banks the aircraft about **40°**; releasing it levels the wings quickly while keeping the new heading. The camera banks gently into turns and stays upright during rolls. A low wingtip can still cause a crash. Double-tap `Space` on a jet or press `F` on the skyboard, carpet, cloud or sword for a **360° roll lasting about 0.9 seconds**: right by default, or left while holding `A` / `←`. Another roll can start after it finishes. Ground or water contact during a roll still crashes the aircraft.

They start with full boost energy and recharge **12% per second** when boost is released. Altitude is controlled manually; releasing ascent or descent settles the hover. Gate checks include height, direction and the circular opening. Missing a gate automatically adds **5 seconds** and advances the target, including the final gate; no return is required. Each gate is penalized only once. Misses earn no gate points or survival time bonus, and timed challenges also deduct 5 seconds from the remaining time. Jets can pass through each other; touching the ground or water immediately crashes the aircraft and ends the run. Crashes do not save a best time or replay; restart to fly again.

### Longboards

Press `C` or tap the camera button to cycle through follow, near follow, close follow and low view. In landscape, the three follow distances are about 4.15 m, 3.1 m and 2.35 m. Scroll up to move closer and press `Enter` to reset the selected view. **驾驶偏好 → 长板视角** saves this choice separately from other vehicles.

On the **长板速降** start screen, use **画面风格** to preview **原版** (original, the default), **热血漫画** (color comic), or **黑白日漫** (black-and-white manga). You can also switch in **游戏设置** during a descent. The game remembers your choice. All three styles share the same handling and records.

The comic style gives riders bold ink outlines and cel shading, with halftones and hatching across the mountain road. Speed lines bend into turns and stretch into cyan streaks under nitro. Brief sound effects in comic lettering accompany boosts, slides and stance switches. The system's reduced motion setting hides the speed lines and lettering.

The manga style outlines riders and boards in ink. A thin white line brightens around dark clothing against shaded scenery. Nearby trees and rock faces retain bold hatching, while the ink and screentones fade across successive tree lines and ridges. Subtle asphalt grain and faint screentones keep lane markings, approach bars and slide tracks visible through bends. Tight turn cues switch to black lettering on white.

Tucking and boosting stretch bundles of speed lines inward from the edges of the frame. The lines thicken on the outside of a turn, and ink sprays from the wheels during a slide. Hand-drawn katakana mark boosts, slides and stance switches. Both illustrated styles support night, rain and the system's reduced motion setting.

| Board | Character |
| --- | --- |
| RIDGELINE DH | Balanced drop-through board |
| BREEZE CR42 | Stable pintail cruiser with strong grip |
| NEEDLE DH36 | Short wheelbase and responsive steering |
| SWITCHBLADE FR | Symmetric freeride board with stronger sliding deceleration |
| CARBON AERO | Long-wheelbase racing board with steady high-speed handling |
| ATLAS ENDURANCE | Wide, durable board with strong foot braking |

All six undamaged boards top out at **297 km/h** normally and **367 km/h** with nitro. Gravity supplies acceleration, pushing helps below about 36 km/h, and tucking reduces drag without consuming energy. Longboards have unlimited nitro. Hold `Shift` to tuck and boost, or `G` to boost without tucking. Boost stops when both keys are up. Braking, sliding and switching stance interrupt the boost. Riders animate leaning, pushing, braking, glove contact and Regular / Switch stance changes.

## Course guide

The **50 routes** comprise 38 car/motorcycle routes, 1 mountain bike trail, 8 longboard descents and 3 air courses. Route lengths below are approximate, measured along the route.

The 38 ground routes include **35 outdoor routes and 3 indoor venues**. Overlapping catalog tags cover **22 circuits**, **11 jump courses** and **4 coaster-park courses**. The in-game catalog shows route previews, surface, difficulty, length, medal targets and elevation where applicable.

- **Learn the controls:** Green Valley and the enclosed Hangar Run.
- **Mountain and endurance driving:** Pine Ridge, Jade Serpent, Highland Crest and Canyon Staircase.
- **Indoor racing:** Hangar Run, Rally Dome and Depot Sprint, with roofs, walls and a shared start/finish.
- **Coaster parks:** Sky Plunge, Cyclone Helix, Candy Waveway and Comet Hop combine climbs, plunges, spirals or consecutive jumps.
- **Technical challenges:** Pinball Gallery's repeated chicanes, Aurora Keyhole's snowy bends and Cloudfall Run's 412 m descent.

Standard ground races require **5 checkpoints in order** and run one lap on circuits. Elimination and drift events continue into additional laps. Catalog categories overlap and are filters, not extra routes.

### Longboard descents

All eight paved mountain roads descend from the summit to the valley, with steeper upper slopes and gentler runouts. Yellow chevrons mark the outside of tight bends. Start with the broad turns of Jade Forest before taking on the switchbacks of Red Cliff Drop.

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

The gold double ring marks the next gate. The winged circle projects your current velocity onto the gate plane. Within four seconds of arrival it turns mint when aligned and orange when a correction is needed. It accounts for gate motion, but you still need to avoid red obstacles. A rapid descent triggers an earlier pull-up warning.

The field of view and wind noise increase with airspeed. High quality adds wingtip vapor to the chase camera during turns and boosts. Low quality disables the trails. The system’s reduced-motion preference disables trails, camera banking and dynamic field of view.

## Opponents, records and spectating

Six-racer standard events include **five AI opponents**. Easy, medium and hard settings change grip and opponent pace. Ground AI brakes for corners, follows traffic and overtakes; medium and hard opponents can drift, and hard opponents charge nitro through valid drifts and boost on safe exits. Ground vehicles use collision response and course boundaries, including on jump routes.

Standard-race best times are separated by **driving mode, route, vehicle, difficulty and throttle setting**. Challenge records also distinguish the event and pursuit role; scored events favour points, then lower time. Preferences and result records use local storage. Complete historical trajectories use IndexedDB, with a session fallback when persistent storage is unavailable.

By default, a standard race replays the **five fastest compatible historical runs on the same route**, regardless of vehicle, difficulty or throttle setting. Ghosts are coloured cyan, gold, pink, green and violet and reproduce movement, jumps, stance changes and recorded boosts without collisions or affecting live standings. Only completed runs with saved trajectories can be replayed.

Longboard replays use the full player model. A coloured diamond above the helmet marks each historical rank. Riders fade out near the player. New runs preserve the outfit worn at the finish. Older runs get a random shirt, trousers or shorts, and helmet for each race, with the same outfit throughout that race.

Toggle **驾驶偏好 → 显示历史最佳影子** before or during a race. Your choice is saved automatically. Hiding ghosts keeps recording your times and trajectories and leaves spectator replays available.

Select classic racing, downhill or flight, then choose **观看 AI 比赛** on the main menu to watch five AI racers compete on the selected route at the current difficulty. The camera follows the leading unfinished racer and returns to the winner once everyone finishes. This mode skips replays and leaves personal records untouched.

Choose **选择玩法 → 空中观赛 · 含回放** to include historical runs alongside the AI racers. In both spectator modes, click the panel heading to hide or show standings, press `C` to cycle follow targets and press `F` to toggle the free camera. In free-camera mode, `WASD` moves, `Q / E` lowers/raises the camera, `Shift` moves faster, dragging or arrow keys changes the view, and the wheel moves along the viewing direction. Press `Enter` to undo mouse look and zoom while keeping keyboard movement. Touch camera controls are also available.

Saves stay in the current browser and site origin. There is no account or cloud sync; clearing site data removes local records and replays.

## Settings and performance

- **选择地图 → 赛道背景** defaults to following the route. Try Quarry Run for rusting oil derricks, Green Valley for prairie wind turbines, Pine Ridge for snowy peaks, Meadow Hills for farms, and Crescent Dunes for sandstone pillars. Choose any of the five landscapes or the original scenery for outdoor racing, longboarding and free driving. In free driving, open **地图与背景**. The preference is saved. Indoor venues, flight and both off-road maps keep their own scenery.
- Under **游戏设置 → 驾驶偏好**, toggle **夜晚模式** (night) and **下雨模式** (rain) independently or together. Both preferences are saved. Indoor venues stay dry with their original lighting. Weather changes visuals only and leaves grip and record categories unchanged. Lightweight quality draws fewer raindrops.
- **Graphics** default to high quality at a target of 60 fps. Ground courses feature real-time soft shadows near the camera. Paint and glass reflect the current lighting, and raindrops ripple across puddles on outdoor roads without snow. Lightweight mode disables real-time shadows, reduces pixel density and vegetation, and targets 30 fps. Actual frame rates depend on the device.
- **Driving:** three difficulty levels, optional automatic throttle/pushing, three liveries and four longboard camera views. Driving mode selections are remembered separately.
- **Audio** includes engine and road sounds, plus stereo wind that builds with speed and recedes as you slow down in every driving and flight mode. Chinese pace-note speech is optional on supported browsers.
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

Aircraft geometry is defined in [airframes.ts](src/content/airframes.ts), shared by the models, hangar previews, exhaust positions and ground contacts. Run `node --import tsx scripts/preview-aircraft.ts /tmp/aircraft-preview.json` to export the actual model geometry for offline inspection without starting the game or WebGL.
