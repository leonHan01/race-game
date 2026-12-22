# Velocity 系列

在经典竞速的汽车车库中，前十款是本系列。在 360° 车辆欣赏里搜索 `Velocity` 可以一并查看。每款都有独立的选车 ID、个人纪录和历史轨迹。自由探索和混合竞速也可以选择，混合竞速沿用统一的 216 km/h 限速。

[车头与侧面](previews/velocity.png) · [车尾与侧面](previews/velocity-rear.png) · [车型配置](../src/content/velocity.ts) · [动力与音色](../src/content/powertrains.ts)

表中马力、重量、峰值扭矩、常规极速和前进挡数量取自 [HOPE028/driving-game 的 cars.js](https://github.com/HOPE028/driving-game/blob/main/cars.js)。两辆兰博基尼都使用参考配置的 ISR 公共参数。SVJ、Countach、Silvia S13、GT-R NISMO 和 WRX STI 使用独立模型，其他车以尘途已有的 GLB 为基础，另配[车身套件](../src/render/velocity-body.ts)和车漆。下表最后一列标出基础模型，方便区分不同调校与外观近似之处。点击车型查看缩略图。

| 车型 | HP | kg | N·m | km/h | 挡数 | 驱动 | 基础模型 |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [Formula 1 2022](../public/editions/f12022.png) | 975 | 798 | 659 | 342 | 8 | RWD | KITE F9 |
| [DUSTLINE Jet V8](../public/editions/jetv8.png) | 900 | 2100 | 1250 | 266 | 4 | AWD | Mustang GT3 |
| [日产 GT-R NISMO R35](../public/editions/r35nismo.png) | 600 | 1754 | 652 | 315 | 6 | AWD | [独立 GT-R NISMO](sports-touring.md) |
| [法拉利 LaFerrari](../public/editions/laferrari.png) | 950 | 1585 | 900 | 352 | 7 | RWD | 458 Italia |
| [兰博基尼 Countach LPI 800-4](../public/editions/countach.png) | 803 | 1810 | 720 | 355 | 7 | AWD | [Countach 独立车身](sports-collection.md) |
| [兰博基尼 Aventador SVJ](../public/editions/svj.png) | 759 | 1770 | 720 | 352 | 7 | AWD | [SVJ 独立车身](sports-refinement.md) |
| [保时捷 911 GT3 RS 992](../public/editions/rs992.png) | 518 | 1450 | 465 | 296 | 7 | RWD | 911 GT3 RS |
| [日产 Silvia S13 Drift](../public/editions/s13drift.png) | 400 | 1220 | 470 | 255 | 5 | RWD | [Silvia S13 独立车身](sports-collection.md) |
| [斯巴鲁 Impreza WRX STI](../public/editions/wrxsti.png) | 300 | 1520 | 407 | 250 | 6 | AWD | [独立 Impreza WRX](sports-touring.md) |
| [福特 F-150 Raptor SuperCab](../public/editions/f150raptor.png) | 450 | 2584 | 691 | 172 | 10 | AWD | ANVIL 88 |

挡位显示和合成声浪沿用尘途的分段转速计算。抓地力、漂移、制动、耐久与路肩阻力按街机操控调校。猛禽的 4WD 对应游戏里的 AWD，使用汽车车库和公路悬挂。Jet V8 取自 Batmobile 的动力数据，采用原创喷口造型，冲刺沿用尘途氮气规则。

SVJ、Countach、Silvia S13、GT-R NISMO 和 WRX STI 的缩略图由 Blender 导出，其余缩略图由 [离线脚本](../scripts/velocity-previews.mjs) 从本地模型生成。需要可解析的 `@napi-rs/canvas`，仅在重新出图时使用。运行 `SHEET=docs/previews/velocity.png node --import tsx scripts/velocity-previews.mjs` 更新车库图片与正面合图。运行 `SHEET=docs/previews/velocity-rear.png node --import tsx scripts/velocity-previews.mjs --rear` 更新背面合图。
