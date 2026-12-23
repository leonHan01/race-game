# 车展「不够逼真」标记复核

> [第三轮处理结果和前后对比](cc-showroom-race.md)已更新。需确认版本、年款和赛车套件的 7 款车已换装，精度不足的凯迪拉克 ATS-V.R 已移除。

> [第二轮处理结果和前后对比](cc-showroom.md)已更新。下文保留首轮记录，原表中标为「待核验」的 14 款车已有 13 款换装新车身，阿维塔 12 已移除。

首轮按车型统计 55 款。保留 27 款，其中 2 款换装了新车身，25 款沿用现有车身。其余 28 款从车库移除。福特烈马 R #2069 和 Jeep 牧马人 318 的满意标记及对应版本均保留。

## 奔驰 AMG GT 安全车

原版沿用 `amggt`，新版使用 `amggtcc`。车展搜索「安全车」即可同时找到。两版共用车辆参数和涂装。[左右对比](previews/cc-touring/amggt.webp) · [新版来源与适配说明](cc-touring.md)

## 已换装的车身

对比图左侧为更换前，右侧为更换后。保留原车涂装、车轮和卡钳。近看部分曲面的折线和贴图拉伸仍可见。

- 布加迪 Vision GT · [weeadamp](https://sketchfab.com/3d-models/bugatti-vision-gt-caafea640b7d4b4fb26a16a2ce072181) · [前后对比](previews/cc-concept/bugattivgt.webp)
- 阿斯顿·马丁 Valkyrie · [Jojoking0611](https://sketchfab.com/3d-models/aston-martin-valkyrie-62925942d1b94097bd778c320cb0439a) · [前后对比](previews/cc-concept/valkyrie.webp)

两份源模型均按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。[改动和署名](../public/cc-concept-credits.txt) · [归档地址与 SHA-256](../scripts/cc-concept-sources.json)

重建时按清单核对输入文件，将源模型分别命名为 `bugattivgt.glb`、`valkyrie.glb`，放入输入目录。在项目根目录运行以下命令生成车身文件。

```sh
node --import tsx scripts/build-cc-road.mjs --concept /tmp/concept-input /tmp/concept-output
```

## 首轮沿用原车身的 25 款

下表链接指向 Sketchfab 上标为 CC Attribution 的候选作品。候选可能存在年款、套件、精度或原始素材权属差异，仍需逐一确认能否取得源文件并用于游戏。两款法拉利 Vision GT 共用一条候选。

| 车展车型 | 车型 ID | 候选作品与上传者 | 核对要点 |
| --- | --- | --- | --- |
| 兰博基尼 Temerario GT3 | `temerario` | [Lamborghini Temerario GT3 · BMW'S Lost Proxy](https://sketchfab.com/3d-models/none-f2ef014ab11f4f33b27042a2abcde5f8) | 待核验 |
| 保时捷 Mission X | `missionx` | [Porsche Mission X · MattDoesBlender](https://sketchfab.com/3d-models/none-7acd13a01d0e45178a983bc7cc0697ad) | 待核验 |
| 梅赛德斯-AMG SLS AMG GT3 | `slsgt3` | [Mercedes SLS GT3 · Dave Love SketchFab](https://sketchfab.com/3d-models/none-5ec93bea4816494cbe3e7333bbfca5f6) | 待核验 |
| 法拉利 458 Italia | `f458` | [Ferrari 458 Italia ／ Detailed PBR Car Model · uliana](https://sketchfab.com/3d-models/none-635c66af95794db0bf956e15f2eba29e) | 待核验 |
| 法拉利 VGT | `fvision75` | [Ferrari Vision GT ［ Thanks For 100 Followers ］ · kevin (ケビン)](https://sketchfab.com/3d-models/none-e3afa0620b054b8ba7da6cfe1523d24a) | 待核验 |
| 法拉利 Vision GT | `fvision` | [Ferrari Vision GT ［ Thanks For 100 Followers ］ · kevin (ケビン)](https://sketchfab.com/3d-models/none-e3afa0620b054b8ba7da6cfe1523d24a) | 待核验 |
| 法拉利 488 GT3 Evo | `f488gt3` | [Ferrari 488 GT3 · MattDoesBlender](https://sketchfab.com/3d-models/none-c584909663464851b99bd9ae64506c38) | 确认 Evo 套件 |
| 奥迪 A3 Sportback | `a3sport` | [Audi A3 Sportback · Nieve5677](https://sketchfab.com/3d-models/none-3b897714838b45fb9e8d6d67c4d4b2db) | 待核验 |
| 丰田 GR Supra GT500 | `supradenso` | [Toyota-gr-supra-super-gt · Superfamicom](https://sketchfab.com/3d-models/none-a4c8879f36fb45d69d05ad0bb746ddd7) | 确认 GT500 年款 |
| 丰田 GR GT3 | `grgt3` | [Toyota GR GT3 · toddeppe](https://sketchfab.com/3d-models/none-e0dd16fe1f524bab82e237b645c53faa) | 待核验 |
| 福特 GT | `fordgt` | [Ford GT 2017 · Sxi.Sai](https://sketchfab.com/3d-models/none-d253507933ed4e24b859069f6af1b3a6) | 已有适配车身 |
| 迈凯伦 Vision GT | `mclarenvgt` | [Mclaren Ultimate Vision GT ／ updated + texture · kevin (ケビン)](https://sketchfab.com/3d-models/none-9356ec0503bd45debd2b4cec317ad4c6) | 待核验 |
| 道奇 SRT Tomahawk X | `tomahawkx` | [Dodge SRT Tomahawk X Vision Gran Turismo · kevin (ケビン)](https://sketchfab.com/3d-models/none-26a422f2525a4eb1994e1075631c94bd) | 待核验 |
| 道奇 SRT Tomahawk GTS-R | `tomahawkr` | [SRT Tomahawk GTS-R vision gt · ADR_640](https://sketchfab.com/3d-models/none-0b637d6289594b5f90d2618f5f1fcaac) | 待核验 |
| 雪佛兰 Corvette CX | `corvettecx` | [Corvette cx · Honz Design](https://sketchfab.com/3d-models/none-11dd0a2641a84c369bdb32b7845b2100) | 待核验 |
| 雪佛兰 Corvette CX.R | `corvettecxr` | [Corvette CX.R · Taif](https://sketchfab.com/3d-models/none-3f2e2e4493764def8e0394aea1f42475) | 待核验 |
| 本田 NSX GT3 Evo22 | `nsxgt3` | [acura nsx gt3 evo · amogusstrikesback2](https://sketchfab.com/3d-models/none-93a1dcff8da24d2ea6d5f912fbccc7e6) | 核对 Acura Evo 与 Honda Evo22 的差异 |
| 斯巴鲁 BRZ | `brzstars` | [Subaru brz · Ashkan.Khelghati](https://sketchfab.com/3d-models/none-d63ec738b71d4435898dcdef55a2f483) | 已有适配车身 |
| 阿斯卡里 KZ1R GT3 | `kz1r` | [2009 Ascari KZ1R Full Carbon Wrap · DisneyCars](https://sketchfab.com/3d-models/none-217f23f7c0dd42db98430e8d39eb76af) | 核对 GT3 套件 |
| 阿维塔 12 | `avatr12` | [AVATR 12 · GARAGISTA](https://sketchfab.com/3d-models/none-bac4b419f8ce433b90eb47a4b847fe85) | 待核验 |
| 宾利 Continental GT3 | `bentleygt3` | [Bentley Continental GT3 2020 ／ VückyZ ／ vecarz · vecarz](https://sketchfab.com/3d-models/none-307f699c20344fa594a758527bb7979c) | 核对 2020 年款 |
| 凯迪拉克 ATS-V.R GT3 | `atsvr` | [Cadillac ATS-V-R scale1-40 lowpoly for 3D-print · fishermans garage](https://sketchfab.com/3d-models/none-b99227addac443449e6e6726d57bf061) | 低面数打印模型，需检查可用精度 |
| 雷诺 R.S. 01 GT3 | `rs01` | [Renault R.S. 01 · JUSTGAME](https://sketchfab.com/3d-models/none-e81bf5321c734158a2e2913435064ef1) | 核对 GT3 版本 |
| 帕加尼 Huayra | `huayra` | [Pagani Huayra · MrTjk](https://sketchfab.com/3d-models/none-5795e080cee04c5f9c6a4d54a80f6387) | 已有适配车身 |
| Ginetta G55 GT3 | `g55gt3` | [Ginetta G55 · JUSTGAME](https://sketchfab.com/3d-models/none-8d5fe726174344db9ec5894e8e54589f) | 核对 GT3 套件 |

## 已从车库移除的 28 款

本轮未找到可核实且车身版本匹配的可用开放授权模型。这里记录检索范围内的结果。旧存档选中已移除的公路车时，默认改选宝马 M4。同名飞行器仍可使用。

| 车型 | 车型 ID | 未采用的原因 |
| --- | --- | --- |
| 奥迪 A6L | `a6l` | 仅核对到标准轴距 C8 |
| 理想 MEGA | `mega` | 检索到付费模型 |
| 道奇 SRT Viper GT3-R | `vipergt3r` | GTS-R 代际或套件不同 |
| 捷豹 Vision GT SV | `jaguarsv` | 找到的是 Coupé 版本 |
| 阿尔宾娜 B6 GT3 | `b6gt3` | E30 车身不匹配 |
| 路特斯 Exige GT3 | `exigegt3` | 未核实授权或仅有打印件 |
| 玛莎拉蒂 GranTurismo MC GT3 | `mcgt3` | MC Stradale 与 GT3 车身不同 |
| 摩根 Aero Super Sport GT3 | `morgangt3` | 仅核对到公路版 Aero GT |
| 讴歌 TLX GT | `tlxgt` | 检索到商业模型 |
| 文图里 GT3 Heritage | `venturigt3` | 未找到匹配的 GT3 版本 |
| Callaway Corvette C7 GT3-R | `c7gt3r` | C7 Gr.3 与 Callaway 套件不同 |
| SCG 003C | `scg003c` | 003S 为公路版 |

以下 16 款为项目原创车型，未找到对应的开放授权车身。

- SWIFT F2（`swift`）
- FALCON R4（`falcon`）
- COMET RS（`comet`）
- NOMAD T4（`nomad`）
- THUNDER V8（`thunder`）
- VORTEX GT（`vortex`）
- SUMMIT X4（`summit`）
- NEON RX（`neon`）
- COAST W6（`coast`）
- PULSE P1（`pulse`）
- CHISEL GT3（`chisel`）
- QUARTZ 4R（`quartz`）
- LAUREL 62（`laurel`）
- SPIRE HX（`spire`）
- ORYX RS（`oryx`）
- AERO X（`aero`）
