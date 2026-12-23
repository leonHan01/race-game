# 8 款 GT3 的开源车身与原车涂装

8 款 GT3 沿用宝马 M4 LMGT3 的接入方式，将 SartheAtlas 的车身、玻璃、灯组、前铲、扩散器和尾翼装到游戏原有的轮组上。35 套涂装仍读取原来的 WebP 文件。车门号码、车顶图案、后窗号码、风挡横幅、后视镜、前保险杠和尾翼使用原图集中的对应区域。

[查看全部 35 套涂装](previews/sarthe-gt3/liveries.webp) · [查看 8 款车的前后与侧面](previews/sarthe-gt3/overview.webp)

![8 款开源车身及各自一套原版涂装](previews/sarthe-gt3/overview.webp)

## 逐车查看

表中车型链接打开三角度静态对照图。左侧为换车身前，右侧为换车身后。两列使用相同的投影、光照和原涂装。预览和选车缩略图由离线网格投影生成，游戏里的反射、光照与透明材质可能不同。

原始模型来自 Oliver Perrin 的 [SartheAtlas](https://github.com/OliverPerrin/SartheAtlas/tree/14da5cafae36341bef795c7c3191b822aca5122a/tools/blender/models)。每款均保留了原始车身和座舱两个文件，放在构建目录外。模型为作者依据照片和参考视图制作的近似造型，未经厂商 CAD 校验。

| 车型与对照图 | 车身 ID | GT3 涂装数 | 原始网格 | 车身文件大小变化 |
| --- | --- | ---: | --- | ---: |
| [保时捷 911 GT3 R](previews/sarthe-gt3/gt3r.webp) | gt3r | 10 | [车身](../assets/sarthe-gt3/porsche.glb) · [座舱](../assets/sarthe-gt3/porsche.cabin.glb) | -236 KiB |
| [奔驰 AMG GT3 / EVO](previews/sarthe-gt3/amggt3.webp) | amggt3 | 9 | [车身](../assets/sarthe-gt3/mercedes.glb) · [座舱](../assets/sarthe-gt3/mercedes.cabin.glb) | +30 KiB |
| [法拉利 296 GT3](previews/sarthe-gt3/f296.webp) | f296 | 5 | [车身](../assets/sarthe-gt3/296.glb) · [座舱](../assets/sarthe-gt3/296.cabin.glb) | -266 KiB |
| [福特 Mustang GT3](previews/sarthe-gt3/mustanggt3.webp) | mustanggt3 | 3 | [车身](../assets/sarthe-gt3/ford.glb) · [座舱](../assets/sarthe-gt3/ford.cabin.glb) | -253 KiB |
| [迈凯伦 720S GT3 EVO](previews/sarthe-gt3/m720gt3.webp) | m720gt3 | 3 | [车身](../assets/sarthe-gt3/mclaren.glb) · [座舱](../assets/sarthe-gt3/mclaren.cabin.glb) | -104 KiB |
| [阿斯顿·马丁 Vantage GT3 / AMR GT3 EVO](previews/sarthe-gt3/vantagegt3.webp) | vantagegt3 | 3 | [车身](../assets/sarthe-gt3/vantage.glb) · [座舱](../assets/sarthe-gt3/vantage.cabin.glb) | -236 KiB |
| [雪佛兰 Corvette Z06 GT3.R](previews/sarthe-gt3/z06gt3.webp) | z06gt3 | 1 | [车身](../assets/sarthe-gt3/corvette.glb) · [座舱](../assets/sarthe-gt3/corvette.cabin.glb) | -431 KiB |
| [雷克萨斯 RC F GT3](previews/sarthe-gt3/rcfgt3.webp) | rcfgt3 | 1 | [车身](../assets/sarthe-gt3/lexus.glb) · [座舱](../assets/sarthe-gt3/lexus.cabin.glb) | -331 KiB |

[上游许可说明](https://github.com/OliverPerrin/SartheAtlas/blob/14da5cafae36341bef795c7c3191b822aca5122a/THIRD_PARTY_NOTICES.md#car-models)明确将作者生成的网格列在 MIT 许可下。[署名和许可全文](../public/gt3-credits.txt)随游戏发布，并嵌入各个改装文件。只使用仓库中作者生成的网格。上游嵌入的第三方展示模型、商标和照片各有独立权利归属。

## 适配细节

- 按原前后轴位置和车身尺寸对齐轮拱、前后悬、车顶和尾翼。轮毂、卡钳、悬挂转轴及操控参数保持原样。排气管位置沿用喷焰锚点。
- 按玻璃、车漆和尾翼各自的表面投射贴花。720S 前翼子板导流片容易切断 03 和 59 号，额外使用贴合车身的号码板。911 的粉色 77 号保留独有的齿形装饰。RC F 在原有高位灯下方补上雨灯。
- 保留独立车门和固定防滚架。后视镜随车门转动，防滚架按驾驶员位置和车顶弧线调整，每车 3,000 个三角面。
- 表内 8 个 GLB 合计缩小约 1.78 MiB。Jet V8 以前借用 Mustang 的车身，为保持它的原貌，另存了 2.61 MiB 的旧模型到 `public/editions/jetv8.glb`。两项合计使车身资源增加约 0.82 MiB，单车加载时仅使用对应文件。

## 还有哪些车有公开来源

- [宝马 M4 LMGT3 Evo](../assets/m4-sources/README.md) 已使用同一项目的开源车身。此次保持原样。
- 既有的 [CC BY 4.0 资源清单](../public/exotics-imports-credits.txt) 涉及 32 个车身文件，包括 Gallardo、Agera RS、918 Spyder、Chiron、Huayra、R8 和 Ford GT。个别车只采用了局部零件，例如 911 的后机盖百叶。另有 [RX-7 FD](../public/exotics-credits.txt)。这些是项目已有的署名记录，本次没有重新导入。
- [Valkyrie AMR-LMH](https://github.com/OliverPerrin/SartheAtlas/blob/14da5cafae36341bef795c7c3191b822aca5122a/tools/blender/models/aston.py) 是勒芒赛车，车库里的 Valkyrie 是公路版。[丰田 TR010](https://github.com/OliverPerrin/SartheAtlas/blob/14da5cafae36341bef795c7c3191b822aca5122a/tools/blender/models/toyota.py) 也与 PULSE P1 参照的 GR010 不同。两者均未套用。

## 离线重建

[转换脚本](../scripts/build-sarthe-gt3.mjs)根据[文件校验值](../scripts/sarthe-gt3-sha256.json)读取 16 个源文件。默认从现有游戏 GLB 保留轮组和材质，重建车身及座舱，可以重复执行。也可在命令末尾依次提供输入目录和输出目录。Blender 批量导出沿用这些 GLB，避免用旧车身覆盖它们。

脚本读取项目根目录的 `showroom-satisfied.json`，按展厅车型名称、车型 ID 及关联车辆 ID 排除已满意车型。共用一个 GLB 的版本中任意一个标为满意，整份文件都会跳过。清单缺失、损坏或在转换中变动时中止。

```sh
node --import tsx scripts/build-sarthe-gt3.mjs
node --import tsx --test --test-concurrency=1 tests/sarthe-gt3.test.ts tests/velocity.test.ts
node --import tsx --test --test-concurrency=1 --test-name-pattern='GT3 light guides.*on (amggt3|f296|gt3r|m720gt3|mustanggt3|rcfgt3|vantagegt3|z06gt3)$|GT3 door numbers|edition geometry fits|rear graphics stay' tests/editions.test.ts
```

[车型测试](../tests/sarthe-gt3.test.ts)核对车身、涂装、开门、后视镜和头盔间隙。[几何测试](../tests/editions.test.ts)覆盖车身尺寸、轮胎转向、驾驶视野、门号、追车视角下的号码和雨灯、排气口及扩散器。均可离线执行。
