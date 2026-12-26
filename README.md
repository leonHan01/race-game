# DUSTLINE · 尘途拉力

**English** · [简体中文](README.zh-CN.md)

A 3D arcade racing game for the browser. Race cars and motorcycles through gravel trails, snowfields and indoor circuits, descend mountain roads on a longboard, or fly fighter jets through low-altitude gates.

**46 routes · 2 race types · 109 race car models · 28 mountain off-roaders · 5 motorcycles · 22 bicycles · 6 longboards · 16 fighter jets · Skyboard · Flying Carpet · Somersault Cloud · Flying Sword**

Built with **Three.js, TypeScript and Vite**. Menus, HUD and optional co-driver speech are in Chinese. Races run locally against AI; preferences, records and replays are stored in your browser.

## Screenshots

![The Ferrari 296 GT3 chases two rivals down the main straight at 197 km/h](docs/screenshots/fuji-gt3.jpg)

**Fuji Speedway** — The Ferrari 296 GT3 chases two rivals past the grandstands at 197 km/h.

| Bahrain · Night race | Mt. Akina · AE86 | Red Mesa · Motorcycles |
| :---: | :---: | :---: |
| ![A Formula 1 car races between two rivals under the floodlights](docs/screenshots/bahrain-night.jpg) | ![A black-and-white Toyota AE86 runs between two cars on the autumn descent](docs/screenshots/akina-trueno.jpg) | ![Three motorcycles head for a jump on the red dirt track](docs/screenshots/mesa-moto.jpg) |

| Downhill MTB · Frost Pines | Longboard · Amber Switchbacks | Mini · Desktop GP |
| :---: | :---: | :---: |
| ![A rider on the TUNDRA FAT hops off the snow behind two other riders](docs/screenshots/snow-ride.jpg) | ![A longboarder boosts past autumn trees in comic style](docs/screenshots/maple-board.jpg) | ![An angled view of the Kyosho Mazda 787B approaching a ruler ramp between stacks of books](docs/screenshots/mini-mazda.jpg) |

| Off-road · Reed Marsh | Flight · Canyon Wings | Free flight · Sky Islands |
| :---: | :---: | :---: |
| ![The Ford Bronco R #2069 leaves deep tracks in the wet mud](docs/screenshots/mud-bronco.jpg) | ![The F-14 Tomcat boosts toward a gold ring between sandstone towers](docs/screenshots/canyon-flight.jpg) | ![A rider on the flying sword soars over the coastline of the Sky Islands](docs/screenshots/island-sword.jpg) |

| 300 SL · Gullwing doors | 911 GT3 R · Sakura | 720S GT3 EVO · Engine bay |
| :---: | :---: | :---: |
| ![The Mercedes-Benz 300 SL on the showroom turntable with both gullwing doors raised](docs/screenshots/showroom-gullwing-doors.jpg) | ![The No. 22 Porsche 911 GT3 R in its pink and turquoise cherry blossom livery](docs/screenshots/showroom-porsche.jpg) | ![Overhead view of the open engine bay on the orange McLaren 720S GT3 EVO](docs/screenshots/showroom-mclaren-hood.jpg) |

[View all 13 screenshots at 1600 × 900](docs/screenshots/README.md)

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

Start with the current setup or open **选择玩法** to choose a race or free exploration. Select the route or vehicle name at the bottom to see map details, switch routes, change vehicles or pick a livery. The **?** button opens the controls for the current event.

| Driving mode | Content | Driving style |
| --- | --- | --- |
| Classic racing / 经典竞速 | 27 routes, 109 car models (160 garage entries including variants) and 5 motorcycles | Manual steering, drifting, nitro and terrain-driven jumps |
| Mini / Mini 模式 | Desktop GP (2.23 km) and Home GP (6.37 km) · cars, motorcycles and off-roaders | Choose a map under **选择 Mini 地图**. Jump over rulers and race through book tunnels on the desk, or start in the study, drive under both beds, loop through the balcony, dining area and kitchen, then return beneath the desk. Press C once from chase view for overhead and twice for the angled view. Mini remembers your map, vehicle and camera, with separate course records. |
| Mountain biking / 山地自行车 | 6 trails, 22 bicycles | Six-rider downhill race with pedalling, tucking, braking and jumps |
| Longboard downhill / 长板速降 | 8 downhill routes and 6 boards | Gravity, nitro, tucking, foot braking and slides |
| Flight races / 低空飞行竞速 | 3 air courses, 16 fighter jets, a skyboard, a flying carpet, a somersault cloud and a flying sword | Manual steering and altitude control; missed gates add 5 seconds automatically |

The [eight RC models](assets/blender/rc/README.md) are available in Mini. Both Kyosho cars, both Tamiya cars and the ARRMA INFRACTION also run in Classic. The WPL D14, Traxxas UDR and FMS FJ45 run in Mountain.

### Mountain biking

Choose **选择玩法 → 山地自行车 → 选择山地赛道**, pick a trail and press **开始下山**. Race five AI riders from a two-row grid. They stand on the pedals at the start and use nitro on clear straights, cutting boost for tight bends, slower traffic and jumps. They use speed and slope to time hops over rocks, roots and potholes in their path. Braking for other riders takes priority. Follow the orange tape to the valley. Pass four timing posts and the finish in order. Race your recorded ghosts to beat your best time.

Rolling ground changes speed and takeoff timing. Look for rock clusters, branching roots and dark hollows with raised rims. Each wheel responds separately, and the obstacles stay in place between runs. The game remembers your last trail.

| Trail | Distance | Drop | Terrain |
| --- | --- | --- | --- |
| Fir Ridge | 2.40 km | 360 m | Forest bends, ruts and three jumps |
| Windmill Run | 1.65 km | 165 m | Wide, gentle curves for beginners |
| Red Bluff | 2.15 km | 335 m | Rough gravel and tight switchbacks |
| Dune Air | 2.30 km | 310 m | Seven jumps including a final pair |
| Harvest XC | 2.19 km | 168 m | Three short climbs for standing efforts |
| Frost Pines | 3.80 km | 525 m | Long, low-grip snow descent |

Gravity accelerates the bike downhill. Hold `W` to pedal seated or `F` to stand and pedal harder. Release `F` to sit down. Pedal power cuts out at 54 km/h. Hold `Shift` to tuck and boost with unlimited nitro. Boost pauses while braking or airborne. Lean with `A` / `D`. Use `S` for both brakes or Space for the rear brake. Line up and press `J` or tap 跳跃 to hop over rocks, roots and potholes. Jump earlier at higher speeds. Land before jumping again. Tap `K` for a front flip or `L` for a backflip. Tap `G` to spin 360° left or `H` to spin 360° right. Each of these four keys launches a jump from the ground or starts the trick in midair if there is enough time to land. In the air, press `U` for a whip, `I` for a tabletop or `O` for a no-footer, or tap the corresponding button below the speedometer. Pick one trick per jump. The rider returns to a landing stance automatically. Steering and braking resume on landing. Press `R` to recover with a five-second penalty.

Choose a bike in **山地车与装备**. All bikes are capped at 200 km/h, including during nitro boosts. SWIFT XC 29 accelerates and steers quickly, BLAZE EN 29 has the strongest brakes, and TUNDRA FAT keeps more speed on the shoulder. The game remembers your bike separately from other modes. Your choice also changes the five AI bikes. All six riders use different models.

| Bike and Blender source | Distinctive features | Handling |
| --- | --- | --- |
| [FORGE TRUSS](art/mtb-truss.blend) | Orange open truss, inverted dual-crown fork and horizontal coil | Durable and steady at speed |
| [MANTA Y](art/mtb-beam.blend) | Cantilevered Y frame, single-sided fork and three-blade wheels | Low rolling resistance and quick steering |
| [CEDAR ARC](art/mtb-arc.blend) | Lime arch from hub to headset, black rims and gold fork stanchions | Responsive hardtail with a quick start |
| [GIANT REIGN ADVANCED](art/mtb-reign.blend) | Turquoise frame, twin links and upright air shock | Stable in rough, fast turns |
| [MERIDA BIG.NINE 10K](art/mtb-big-nine.blend) | Sloping top tube, slim seat stays and an open front triangle | Lightweight XC hardtail with quick acceleration |
| [DAHON SPEED P8](art/mtb-p8.blend) | 20-inch wheels, low folding beam and tall handlepost | Quick steering, rigid fork and rear triangle |
| [DAHON K3](art/mtb-k3.blend) | 14-inch wheels, compact straight beam and three sprockets | Fast steering on tight turns |
| [DAHON MU P9](art/mtb-mu-p9.blend) | Low dolphin frame and deep-section 349 rims | Quick changes of direction |
| [DAHON MU P10](art/mtb-mu-p10.blend) | Sweeping cantilevered stays, tension cable and 20-inch wheels | Longest wheelbase of the four folders |
| [Specialized Stumpjumper](art/mtb-stumpjumper.blend) | 1982-style steel frame, level top tube and biplane fork | Rigid front and rear |
| [GT Zaskar](art/mtb-zaskar.blend) | 1995-style triple triangle and silver tubing | Quick hardtail with front suspension |
| [Cannondale Super V 1000](art/mtb-super-v.blend) | Deep V frame, black swingarm and HeadShok-style fork | Full suspension for rough descents |
| [Klein Attitude](art/mtb-attitude.blend) | Oversized tubes, three-colour fade and box crown | Rigid fork and quick acceleration |
| [Trek Y33](art/mtb-y33.blend) | Blue Y frame and unified rear triangle carrying the cranks | Quick direction changes over rollers |
| [ProFlex 857](art/mtb-857.blend) | Girvin linkage fork and exposed front and rear springs | Stable over successive bumps |
| [Mountain Cycle San Andreas](art/mtb-san-andreas.blend) | Silver monocoque, red coil and dual-crown fork | Steady landings and slower turn-in |
| [Giant ATX 770](art/mtb-atx770.blend) | Low black and red hardtail with a reinforced head tube | Agile in linked turns |
| [Merida Duke 600](art/mtb-duke600.blend) | White and green hardtail, straight top tube and bar ends | Strong braking into hairpins |

Use the same menu to choose a shirt, pants, helmet, tattoos and ribbons. Your choices carry over to longboard downhill. Both modes use the same wind animation for hems, sleeves, pant legs and helmet ribbons.

Press `C` or tap the camera button to cycle through follow, near follow, close follow and low view. You can also choose a view in **驾驶偏好 → 山地车视角**. The three follow distances in landscape are about 4.6 m, 3.1 m and 2.35 m. Scroll to zoom and press `Enter` to restore the selected view. Mountain biking and longboard downhill share this preference.

Choose **原版** (original), **热血漫画** (color comic) or **黑白日漫** (black-and-white manga) under **画面风格** before the start or in **游戏设置** during a race. Mountain biking and longboard downhill share this preference. Both comic styles outline bikes and riders and show sound effects for boosts, rear-brake skids and jumps. Manga adds ink strokes at the tire contact points during skids. They disappear on takeoff.

Mountain biking and longboarding share the same speed effects. As you accelerate, the field of view widens and wind trails grow longer and brighter at the edges of the screen. The trails bend as you turn and continue through jumps while ground vibration stops. The system's reduced motion setting disables these effects.

After the finish, the camera tracks the rider from the front for 2.5 seconds. The game picks one of four longboard celebrations at random and avoids repeating it on a retry. Riders raise both arms and pump a fist, carve and spread their arms, swap the leading pedal with a half turn and raise one hand, or skid and flex both arms. Time and rank are fixed at the line.

The [original Blender file](art/mtb.blend) retains the posed rider. Garage thumbnails show each bike on its own. Run `blender -b --factory-startup -t 1 -P scripts/blender-mtb.py -- --model mtb-beam --thumbnail` for MANTA Y. For the other models above, use the Blender filename without the `.blend` extension as the model ID. The four other IDs are `mtb`, `mtb-xc`, `mtb-enduro` and `mtb-fat`. Replace `--thumbnail` with `--thumbnail-only` to refresh the image alone.

### Mixed racing

Open **选择玩法 → 混合竞速 → 选择参赛载具**. Pick any car, motorcycle, mountain bike, longboard, off-roader or aircraft to race against five AI drivers. Each start or restart draws five distinct vehicles from the full catalog, excluding your selection. All six entrants follow the same checkpoints on 34 outdoor roads. Finish order determines position. Recovery penalties count toward personal times.

The shared speed limit before boost is 216 km/h. Hold `W` for continuous power on the assisted board or bike and `Shift` to tuck and boost. On a longboard, `G` activates nitro alone. The jet flies 9–18 m above the road. Steer with `A` / `D`, climb with Space, descend with `Q` and double-tap Space to roll. On the skyboard, carpet, cloud or sword, use `E` / `Z` for altitude and `F` to roll. Fly over each checkpoint to register it.

### Free exploration

Press `M`, tap **换图** in the top right, or choose **切换地图** in the pause menu. You keep your vehicle and trip mileage and start at rest at the new map’s starting point. Selecting the current map or cancelling keeps your position and speed.

While exploring, press `B`, tap **换车** in the top right, or choose **切换载具** in the pause menu. The world pauses while you browse. Selecting a vehicle resumes the trip at the same location and heading, with your mileage intact. Switching to an aircraft gives you at least 18 m of ground clearance. Switching back places you on the ground directly below.

Choose any preset under **选择玩法 → 自由探索**, then open **选择载具**. The shared garage lets you switch between cars, motorcycles, mountain bikes, longboards, off-road vehicles and aircraft. Open **选择地图** to explore any race course or any of the six open worlds with your selected vehicle. Filter by category or search by map name or number. Switching vehicles keeps your map and switching maps keeps your vehicle. Your free exploration map is saved separately from race routes. In cities, follow the road network and use the district picker to change your starting point.

- **Free cycling (自由骑行) and free skating (自由滑行)** work on every map. Press `W` to pedal or push off, steer with `A` / `D` and hold `Shift` to tuck and use unlimited nitro. Hold `F` to pedal standing up on a mountain bike or press `Q` to switch stance on a longboard.
- **Electric cars** appear first in the car garage for classic racing and ground exploration. [View all six models](docs/electric.md). They use a single forward ratio and a speed-dependent motor sound.
- [Audi A6L and A7 Sportback](docs/audi.md) follow the six EVs. The A6L has steadier handling and the A7 turns in more quickly.
- [Four sports cars](docs/sports.md) follow the Audis. Choose the BMW M4 for drifting, the Mercedes-AMG GT for fast straights, the Porsche 911 Carrera S for tight turns or the Nissan GT-R R35 for all-wheel-drive launches.
- [Four mid-engine supercars](docs/sports.md) follow the GT-R. The Ferrari 458 Italia suits controlled slides, the Lamborghini Aventador holds the line on corner exits, the McLaren P1 brakes hard and the Bugatti Veyron excels on straights.
- [Seven more sports cars and supercars](docs/exotics.md) follow the Veyron. Try the Jesko Absolut on long straights, the Jesko or 918 Spyder on winding roads, and the RX-7 FD for drifting.
- [Seven imported sports cars](docs/exotics-imports.md) include the Gallardo, Sesto Elemento, Agera RS, original NSX, 300 SL, Z Proto and RX-7 FC.
- The [sports car collection](docs/sports-touring.md) includes a dedicated GT-R NISMO body.
- [The Centenario](docs/sports-collection.md) joins the garage alongside seven updated cars.
- [Four original race cars](docs/racers.md) include a single-seater, a wide-body GT, a short-wheelbase rally hatch and a drift pickup.
- [The second set of race cars](docs/legends.md) adds a vintage roadster, a longtail endurance car, a hillclimb special and a cab-over racing truck.
- **Mountain off-road (山地越野)** offers [28 off-road vehicles, including the Mercedes-AMG G 63, Land Rover Defender 110, Toyota Land Cruiser 300, Jeep Wrangler and Wrangler 318, Ford Bronco and Bronco R #2069, Suzuki Jimny and six crawlers](docs/mountain.md). In Granite Pass, follow the orange flags north to the snowy pass or explore off the trail. Each wheel has independent travel and a damped spring.
- **山地越野 → 选择地图 → 芦湾泥地** opens Reed Marsh. Follow the cyan flags or use `G` to switch between shallow mud, a deep trench and staggered ridges. Each wheel sinks independently. Deep mud, slow travel and wheelspin increase the risk of getting stuck. The HUD shows the deepest wheel in centimetres. Each tyre leaves a groove in the mud with raised edges that grow as the wheel sinks. Recent tracks survive recovery and lane switches. Restarting clears them. Try low range (`L`), front and rear differential locks (`Z` and `X`) or the winch (`H`) near a flagpole. The game remembers your off-road map and vehicle.
- **Free roam (自由驰骋)** lets cars and motorcycles jump the rolling crests of the Open Range. Hold `W` straight from the start for a first jump at about 145 m. Approach slowly to stay grounded, or line up your landing before takeoff.
- **Free flight (自由飞行)** works over every map. Fly and roll in any direction with automatic terrain clearance and a 900 m altitude ceiling.

On the Sky Islands, ground vehicles start on land and can cross the water at sea level. Race maps retain the route and scenery. Ground vehicles that leave the track roll over and automatically return to the centre of the road near the exit point. You keep your mileage. This rule excludes open worlds, flight routes and aircraft. Start immediately with no opponents, timer, checkpoints or finish line. The compass and odometer appear at the top left. Press `R` to return to the starting point while keeping your mileage. Press `Esc` or `P` to pause. Pick the corresponding mode under **选择玩法 → 标准竞速** to restore your previous course.

### Events

Changing the event automatically selects compatible content when needed. Standard racing supports historical ghosts and spectating. Mixed racing keeps separate best times.

| Event | Compatible content | Objective |
| --- | --- | --- |
| Standard race / 标准竞速 | All driving modes | Race five AI opponents for finishing position |
| Mixed racing / 混合竞速 | Outdoor roads without jumps and six vehicle classes | Cross the same checkpoints and finish line as five AI racers |

## Controls

**Skyboard, Flying Carpet, Somersault Cloud and Flying Sword** use the longboard controls below except for `G`. Hold `W` to keep accelerating and `Shift` to tuck and boost. Use `E` / `Z` to climb or descend and `F` to roll.

| Input | Cars / motorcycles | Longboard | Fighter jets |
| --- | --- | --- | --- |
| `W` / `↑` | Accelerate | Push at low speed | Accelerate |
| `S` / `↓` | Brake; keep holding after stopping to reverse | Foot brake | Slow to a hover |
| `A` / `D`, `←` / `→` | Steer | Lean and steer | Turn |
| Hold `Space` | Handbrake / rear-wheel slide | Stand-up slide at low speed, hand-down slide at high speed | Ascend |
| Double-tap `Space` | — | Two brake presses | 360° roll |
| Hold `Shift` | Nitro | Tuck and boost | Boost |
| Hold `G` | — | Unlimited nitro | — |
| `Q` | Hold for left profile (cars) | 180° stance switch | Descend |
| `E` | Hold for right profile (cars) | — | — |
| Hold `X` | — | Stand-up speed check | — |
| `C` | Cycle four vehicle views | Cycle four longboard views | Switch air camera |
| `R` | Recover to the route, with a 5-second penalty | Same | Recover before the next gate |
| `V` | Start recording / stop and download | Same | Same |
| `Esc` / `P` | Pause / resume | Pause / resume | Pause / resume |

For cars and motorcycles, press `C` or tap the camera button to cycle through **follow, near follow, close follow and low view**. Choose a preset directly in **驾驶偏好 → 车辆视角**. Cars and motorcycles share this preference independently of downhill and flight cameras. Off-road vehicles retain their follow, right wheel, left wheel and low views.

In standard and mixed races, cars and motorcycles slow down and straighten out after the finish. The camera tracks from a front three-quarter view for 2.5 seconds, moving lower and closer. Reduced motion keeps the tracking angle and distance steady. Night races at circuits with grandstands show a wide shot of the fireworks. Time and rank lock at the line, and results appear three seconds later.

In every mode, **scroll up to zoom in or down to zoom out**. Hold the middle mouse button and drag horizontally to orbit 360° or vertically to tilt. Press **`Enter`** to ease back to the original angle and distance while the camera keeps following the racer. This also works in spectator mode.

Touch controls provide the corresponding driving buttons. Automatic throttle or automatic pushing assists acceleration; steering stays manual.

Cars and motorcycles reverse at up to **30 km/h**. Hold forward throttle to stop reversing before moving ahead. On a longboard, hold `Space` to brake. The rider uses a hand-down slide at 100 km/h or above and automatically switches to a stand-up slide below 100 km/h. Use `Q` or the 180° button above roughly 11 km/h to change stance. See the [longboard action guide](docs/longboard-actions.md) for the slide and stance system.

### Video recording

Click **录屏** in the top right or press `V` to start. Repeat to stop and download. You can start before launch, during a race, in free roam or while spectating. Pausing the race pauses recording. A clip ends and downloads automatically at results, restart, return to the menu or around 256 MB.

By default, the game captures the 3D scene at up to 30 fps and includes game sound effects when enabled. The microphone and synthesized pace notes are excluded. To include the speedometer, map and other interface elements, enable **Settings → 录制仪表界面** and select the game tab when prompted. This option requires tab sharing support and HTTPS or localhost.

Videos stay on your device. Recordings use **MP4** when supported and fall back to WebM. If the download is blocked, use **Settings → 下载最近录屏** to retry. Only the latest clip is available until you reload or close the page.

## Driving and vehicles

### Cars and motorcycles

Search for `Velocity` in the 360° showroom to see all seven cars in the [Velocity series](docs/velocity.md). Each has its own tune, records and ghosts.

| Vehicle | Type | Ground top speed | Power (HP) | Torque (N·m) |
| --- | --- | --- | --- | --- |
| SWIFT F2 | FWD hatchback | 220 km/h | 210 | 290 |
| FALCON R4 | AWD rally car | 250 km/h | 300 | 410 |
| COMET RS | RWD rally coupe | 264 km/h | 380 | 455 |
| NOMAD T4 | AWD off-road pickup | 210 km/h | 340 | 560 |
| THUNDER V8 | RWD muscle car | 245 km/h | 460 | 650 |
| VORTEX GT | RWD mid-engine supercar | 307 km/h | 540 | 585 |
| SUMMIT X4 | AWD expedition SUV | 200 km/h | 320 | 610 |
| NEON RX | RWD retro coupe with pop-up lights | 235 km/h | 275 | 350 |
| COAST W6 | AWD performance wagon | 240 km/h | 395 | 520 |
| RELAY V5 | FWD high-roof racing van | 195 km/h | 310 | 490 |
| PULSE P1 | RWD endurance prototype | 333 km/h | 620 | 690 |
| Kyosho Mazda 787B #55 | RWD electric prototype | 326 km/h | 703 | 651 |
| Tamiya Lancia Delta Integrale | AWD electric rally | 224 km/h | 342 | 428 |
| Tamiya Volkswagen Beetle Rally | AWD electric rally | 188 km/h | 195 | 305 |
| Kyosho Subaru Impreza WRC 2002 | AWD electric rally | 228 km/h | 371 | 451 |
| ARRMA INFRACTION 6S BLX V2 | AWD electric drift truck | 305 km/h | 796 | 843 |
| MJX Citroën C3 WRC | AWD electric rally | 234 km/h | 389 | 465 |
| MJX Volkswagen Polo R WRC | AWD electric rally | 229 km/h | 358 | 424 |
| MJX Ford Mustang Shelby GT500 | AWD electric drift | 287 km/h | 735 | 772 |
| Tesla Model 3 | RWD electric sedan | 201 km/h | 283 | 420 |
| Xiaomi SU7 | AWD electric sports sedan | 265 km/h | 673 | 838 |
| XPENG G6 | AWD electric SUV | 202 km/h | 487 | 660 |
| Li MEGA | AWD electric MPV | 180 km/h | 544 | 542 |
| XPENG P7 (second generation) | AWD electric fastback | 230 km/h | 594 | 695 |
| AVATR 12 | AWD electric grand tourer | 228 km/h | 578 | 650 |
| Audi A6L | AWD long-wheelbase sedan | 249 km/h | 340 | 500 |
| Audi A7 Sportback | AWD fastback | 257 km/h | 340 | 510 |
| BMW M4 | RWD inline-six coupe | 290 km/h | 510 | 650 |
| Mercedes-AMG GT | RWD front-mid-engine V8 coupe | 318 km/h | 557 | 680 |
| Porsche 911 Carrera S | RWD rear-engine coupe | 308 km/h | 450 | 530 |
| Nissan GT-R R35 | AWD twin-turbo coupe | 315 km/h | 570 | 637 |
| Ferrari 458 Italia | RWD mid-engine V8 supercar | 325 km/h | 570 | 540 |
| Lamborghini Aventador | AWD mid-engine V12 supercar | 350 km/h | 700 | 690 |
| McLaren P1 | RWD hybrid supercar | 355 km/h | 916 | 900 |
| Bugatti Veyron | AWD W16 supercar | 407 km/h | 1001 | 1250 |
| Koenigsegg Jesko Absolut | Long-tail RWD supercar | 482 km/h | 1600 | 1500 |
| Koenigsegg Jesko | High-downforce RWD supercar | 438 km/h | 1600 | 1500 |
| Bugatti Chiron | AWD W16 supercar | 419 km/h | 1500 | 1600 |
| Pagani Huayra | Twin-turbo RWD V12 | 370 km/h | 730 | 1000 |
| Porsche 918 Spyder | AWD hybrid supercar | 345 km/h | 887 | 1280 |
| Ferrari F40 | Classic RWD supercar | 324 km/h | 478 | 577 |
| Mazda RX-7 FD | Twin-rotor RWD coupe | 252 km/h | 280 | 314 |
| Lamborghini Gallardo | AWD V10 supercar | 313 km/h | 500 | 510 |
| Lamborghini Sesto Elemento | Lightweight AWD V10 | 349 km/h | 570 | 540 |
| Koenigsegg Agera RS | Twin-turbo RWD V8 | 447 km/h | 1160 | 1280 |
| Honda NSX 1990 | Mid-engine RWD V6 | 271 km/h | 280 | 294 |
| Mercedes-Benz 300 SL Gullwing | Classic RWD straight-six | 260 km/h | 215 | 275 |
| Nissan Z Proto | Twin-turbo RWD coupe | 254 km/h | 405 | 475 |
| Mazda RX-7 FC | Classic twin-rotor coupe | 239 km/h | 205 | 265 |
| Lamborghini Centenario LP 770-4 | AWD V12 supercar | 351 km/h | 770 | 690 |
| Mercedes-AMG Project ONE | AWD supercar | 353 km/h | 1063 | 900 |
| Koenigsegg One:1 | RWD supercar | 422 km/h | 1360 | 1371 |
| Porsche 718 Cayman GT4 | RWD sports car | 314 km/h | 420 | 420 |
| Porsche 911 Turbo (930) | RWD sports car | 248 km/h | 260 | 343 |
| Aston Martin Vulcan | RWD supercar | 330 km/h | 820 | 800 |
| Lamborghini Veneno | AWD supercar | 354 km/h | 750 | 690 |
| Audi R8 V10 | AWD sports car | 329 km/h | 610 | 560 |
| Ford GT | RWD supercar | 347 km/h | 656 | 746 |
| McLaren 570S | RWD supercar | 328 km/h | 570 | 600 |
| KITE F9 | RWD single-seater | 342 km/h | 718 | 515 |
| CHISEL GT3 | RWD mid-engine GT | 288 km/h | 585 | 635 |
| QUARTZ 4R | AWD short-wheelbase rally hatch | 218 km/h | 325 | 465 |
| ANVIL 88 | RWD drift pickup | 238 km/h | 528 | 725 |
| LAUREL 62 | RWD vintage roadster | 222 km/h | 254 | 302 |
| CLIPPER LM | RWD longtail endurance racer | 338 km/h | 598 | 660 |
| SPIRE HX | AWD hillclimb special | 236 km/h | 661 | 815 |
| MAMMOTH T16 | RWD cab-over racing truck | 176 km/h | 1120 | 4750 |
| APEX R600 | Sport motorcycle | 255 km/h | 128 | 68 |
| TRAIL X450 | Enduro motorcycle | 214 km/h | 62 | 51 |
| EMBER 750 | Café racer | 232 km/h | 94 | 78 |
| IRON V1200 | Cruiser | 221 km/h | 108 | 142 |
| NORTH GT | Touring motorcycle | 242 km/h | 141 | 128 |

The garage shows in-game ratings. Torque relative to weight affects launch, while power relative to weight matters more at speed. Each chassis has its own [speed limit and synthesised engine sound](src/content/powertrains.ts), shared across paint schemes. Nitro raises the limit by **70 km/h** on an undamaged car or motorcycle. Flight uses a **4× speed multiplier (+300%)**. With the expanded fleet, normal limits range from **800–1100 km/h**; boost adds **280 km/h**, reaching **1380 km/h** in the LANCER F104. Longboards have their own speed limits.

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

They start with full boost energy and recharge **12% per second** when boost is released. Altitude is controlled manually; releasing ascent or descent settles the hover. Gate checks include height, direction and the circular opening. Missing a gate automatically adds **5 seconds** and advances the target, including the final gate; no return is required. Each gate is penalized only once. Jets can pass through each other; touching the ground or water immediately crashes the aircraft and ends the run. Crashes do not save a best time or replay; restart to fly again.

### Longboards

Press `C` or tap the camera button to cycle through follow, near follow, close follow and low view. In landscape, the three follow distances are about 4.15 m, 3.1 m and 2.35 m. Scroll up to move closer and press `Enter` to reset the selected view. Your choice in **驾驶偏好 → 长板视角** also applies to mountain biking.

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

Select **Velocity** in Classic Racing to see eight circuits. Search for `Velocity` in Free Roam to find those courses plus Hikari City and Gotham City. See the [map guide and route diagrams](docs/velocity-maps.md).

The **44 routes** comprise 27 car/motorcycle routes, 6 mountain bike trails, 8 longboard descents and 3 air courses. Route lengths below are approximate, measured along the route.

The 27 ground routes include **25 outdoor routes and 2 indoor venues**. Overlapping catalog tags cover **16 circuits** and **3 jump courses**. The in-game catalog shows route previews, surface, difficulty, length, medal targets and elevation where applicable.

- **SS 27 Fuji Lakeside (富士山湖畔环线)** — Select 闭环赛道 in Classic Racing or 公路 in Free Roam. This original 5.65 km circuit faces Mount Fuji on the lakeside straight and again out of the final bend. Choose 跟随赛道 or 原版风景 for the snowcap and five-story pagoda.
- **SS 26 Usui Pass (碓冰峠下坡)** — Select 技术挑战 in Classic Racing or 公路 in Free Roam. Follow the descending curve numbers on this 6.60 km interpretation of old Route 18. The 370 m descent passes the four brick arches of Megane Bridge and finishes beside Lake Usui. [See the photo references for all four Gunma passes](docs/gunma-passes.md).
- **SS 25 Mt. Myogi (妙义山下坡)** — Select 技术挑战 in Classic Racing or 公路 in Free Roam. This original 5.20 km descent drops 280 m through the forest below the cliffs of Route 196. Brake for a right hairpin halfway down and a left just past the tunnel.
- **SS 24 Mt. Akagi (赤城山下坡)** — Select 技术挑战 in Classic Racing or 公路 in Free Roam. This original early summer descent takes inspiration from [Route 4 and the birch pastures of Mount Akagi](https://www.maebashi-cvb.com/feature/akagi). The course drops 420 m over 6.20 km. Take a right hairpin and then a left before the bridge. Fast S bends lead to the tunnel, with a tight left beyond the exit.
- **SS 23 Mt. Akina (秋名山下坡)** — Select 技术挑战 in Classic Racing or 公路 in Free Roam. This original 5.60 km descent takes inspiration from [Gunma Route 33 between Mount Haruna and Ikaho](https://jafmate.jp/drive/driveroute_20231120.html). The road drops 360 m. At 2.3 km, follow the blue numbered boards through five hairpins, starting with a left and alternating all the way to the tunnel.
- **Grandstand circuits** — In Classic Racing, select **超跑看台** for arcade adaptations of Silverstone, Spa, Fuji, Monza, Tsukuba and Bahrain. Try Fuji for top speed, Silverstone for fast direction changes and Spa for braking on hills.
- **Learn the controls:** Green Valley and the enclosed Hangar Run.
- **Mountain and endurance driving:** Pine Ridge, Jade Serpent and Frost Pass.
- **Indoor racing:** Hangar Run and Rally Dome, with roofs, walls and a shared start/finish.
- **Technical challenges:** Crescent Dunes' tight infield, Quarry Run's jumps and Aurora Keyhole's snowy bends.

Standard ground races require **5 checkpoints in order** and run one lap on circuits. Catalog categories overlap and are filters, not extra routes.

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

All three routes run roughly **30–50 m above the surface**, with flight ceilings of **90–96 m**. Gate openings stay above the minimum flight height. Rivers, shorelines, trees and rocks provide nearby visual references; paired surface lights trace the route. Scenery uses static instances and spatial culling, with fewer trees at low quality and no extra texture downloads or real-time shadow maps.

The gold double ring marks the next gate. The winged circle projects your current velocity onto the gate plane. Within four seconds of arrival it turns mint when aligned and orange when a correction is needed. A rapid descent triggers an earlier pull-up warning.

The field of view and wind noise increase with airspeed. High quality adds wingtip vapor to the chase camera during turns and boosts. Low quality disables the trails. The system’s reduced-motion preference disables trails, camera banking and dynamic field of view.

## Opponents, records and spectating

Six-racer standard events include **five AI opponents**. In **游戏设置 → 驾驶偏好 → AI 难度**, car and motorcycle rivals can follow the game difficulty (default) or use Easy, Medium, Hard or Master. The choice takes effect at the next start, leaves player grip unchanged and keeps separate records for each difficulty combination.

All four levels build nitro by drifting and boost on clear straights and corner exits. Easy leaves more space, Medium looks for overtakes, Hard clips apexes and uses shorter straights, and Master starts with a full tank and brakes later. Traffic, braking, jumps and impacts interrupt boosts.

Standard-race best times are separated by **driving mode, route, vehicle, difficulty and throttle setting**. Mixed races use a separate best time for each combination. Preferences and result records use local storage. Complete historical trajectories use IndexedDB, with a session fallback when persistent storage is unavailable.

By default, a standard race replays the **five fastest compatible historical runs on the same route**, regardless of vehicle, difficulty or throttle setting. Ghosts are coloured cyan, gold, pink, green and violet and reproduce movement, jumps, stance changes and recorded boosts without collisions or affecting live standings. Only completed runs with saved trajectories can be replayed.

Longboard replays use the full player model. A coloured diamond above the helmet marks each historical rank. Riders fade out near the player. New runs preserve the outfit worn at the finish. Older runs get a random shirt, trousers or shorts, and helmet for each race, with the same outfit throughout that race.

Toggle **驾驶偏好 → 显示历史最佳影子** before or during a race. Your choice is saved automatically. Hiding ghosts keeps recording your times and trajectories and leaves spectator replays available.

Select classic racing, downhill or flight, then choose **观看 AI 比赛** on the main menu to watch five AI racers compete on the selected route at the current difficulty. The camera follows the leading unfinished racer and returns to the winner once everyone finishes. This mode skips replays and leaves personal records untouched.

Choose **选择玩法 → 空中观赛 · 含回放** to include historical runs alongside the AI racers. In both spectator modes, click the panel heading to hide or show standings, press `C` to cycle follow targets and press `F` to toggle the free camera. In free-camera mode, `WASD` moves, `Q / E` lowers/raises the camera, `Shift` moves faster, dragging or arrow keys changes the view, and the wheel moves along the viewing direction. Press `Enter` to undo mouse look and zoom while keeping keyboard movement. Touch camera controls are also available.

Saves stay in the current browser and site origin. There is no account or cloud sync; clearing site data removes local records and replays.

## Settings and performance

- **Scenery** follows the selected landscape. In dry daylight, try Akina for amber skies and falling leaves, Tsukuba for cherry petals, and Kelo Forest for drifting snow. Look for lit cabin windows along Pine Ridge at night. Lightweight quality skips seasonal particles, cloud shadows, dappled light and the extra valley mist layer. Reduced motion hides seasonal particles, freezes cloud shadows and keeps exposure steady in tunnels.
- **Ambient sound** includes occasional birdsong at low speeds on wooded routes in dry daylight. Waterfall sound follows the camera near mountain bridges. In mountain tunnels, rain recedes and engine and tyre sounds echo. The game sound switch controls these effects.
- **选择地图 → 赛道背景** defaults to following the route. Try Quarry Run for rusting oil derricks, Green Valley for prairie wind turbines, Pine Ridge for snowy peaks, Meadow Hills for farms, and Crescent Dunes for sandstone pillars. Choose any of the five landscapes or the original scenery for outdoor racing, longboarding and free driving. In free exploration, select the Open Range and reopen **选择地图** to change its scenery. The preference is saved. Velocity maps, indoor venues, flight courses, the Sky Islands and both off-road maps keep their own scenery. Velocity maps retain their landmarks, vegetation, terrain and horizons in both racing and free exploration.
- Under **游戏设置 → 驾驶偏好**, toggle **夜晚模式** (night) and **下雨模式** (rain) independently or together. Both preferences are saved. Indoor venues stay dry with their original lighting. On outdoor roads, rain reduces grip for cars and motorcycles. Allow more room to brake and slow down earlier for corners. Wet and dry runs share record categories. Lightweight quality draws fewer raindrops.
- [Driving feedback](docs/driving-feedback.md) includes front and rear grip estimates, directional kerb bumps and audio, side-impact rollovers and exhaust afterfire on gear changes and high-rev throttle lifts. Press `N` to cycle low beams. Brake and reverse lights operate independently. In Hikari City and Gotham City, hold `1` for gentle cruising and steer manually.
- **Graphics** default to high quality at a target of 60 fps. Ground courses feature real-time soft shadows near the camera. Paint and glass reflect the current lighting, and raindrops ripple across puddles on outdoor roads without snow. Lightweight mode disables real-time shadows, reduces pixel density and vegetation, and targets 30 fps. Actual frame rates depend on the device.
- **Driving:** three difficulty levels, optional automatic throttle/pushing, six new finishes for every vehicle (matte black, matte gray, white, silver, dark green and dark red), [model-specific team liveries](docs/previews/team-wraps.png) and four camera views each for road vehicles and longboards. Driving mode selections are remembered separately.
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
├── simulation/       Driving, flight, AI, collisions and ghosts
├── render/           Three.js scenery, vehicles, cameras and effects
├── ui/               Menus, HUD, catalogs and event results
├── main.ts           Application lifecycle and integration
├── presentation.ts   Fixed-step simulation and interpolated poses
├── input.ts          Keyboard and touch driving controls
├── free-camera-input.ts
├── audio.ts          Engine audio and pace-note speech
├── settings.ts       Preferences and standard-race records
├── event-records.ts   Mixed race times
└── ghost-records.ts   Persistent historical trajectories
tests/                Node.js simulation, input and geometry checks
scripts/              Performance benchmark and asset-preview helpers
docs/                 Screenshot notes and vehicle/action references
```

For content changes, start with [route definitions](src/content/stages.ts), [flight courses](src/content/flight-stages.ts), [vehicles](src/content/vehicles.ts) and [event compatibility](src/content/events.ts). Flight speed scaling is defined in [flight.ts](src/simulation/flight.ts).

## Scope and troubleshooting

This is a local arcade game with AI, without online multiplayer or a backend service. It does not simulate a complete tyre or suspension model, rollovers, or collisions with every decorative object.

If graphics cannot initialise, check WebGL 2 and hardware acceleration. On a slower device, choose lightweight graphics and keep only one game tab open. Co-driver speech depends on browser and system voices. A port conflict requires freeing port `5175`; the development server does not switch ports automatically.

Further references: [vehicle appearance](docs/vehicle-appearance.md), [longboard actions](docs/longboard-actions.md), [screenshot notes](docs/screenshots/README.md).

Aircraft geometry is defined in [airframes.ts](src/content/airframes.ts), shared by the models, hangar previews, exhaust positions and ground contacts. Run `node --import tsx scripts/preview-aircraft.ts /tmp/aircraft-preview.json` to export the actual model geometry for offline inspection without starting the game or WebGL.
