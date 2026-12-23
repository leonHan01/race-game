# 四款开放授权车身，五个车库版本

[查看整组对比图](previews/cc-road/overview.webp) · [上一批 8 款 GT3](sarthe-gt3.md)

车型链接可查看前侧、侧面和后侧。左侧为替换前，右侧为替换后。对比图和选车缩略图由 GLB、原车漆和原贴图离线投影生成，游戏里的光照、玻璃和反射可能不同。

| 车型与三视角对照 | 车库 ID | 保留的外观 | 车身三角形数 | 整车 GLB 增量 |
| --- | --- | --- | ---: | ---: |
| [丰田 AE86](previews/cc-road/ae86.webp) | ae86 | 黑白双色、防擦条和藤原豆腐店门字 | 66,724 | 380 KiB |
| [兰博基尼 Huracán](previews/cc-road/huracan.webp) | huracan | JUMBO 30 号与固定高尾翼 | 51,312 | 561 KiB |
| [迈凯伦 Senna](previews/cc-road/senna.webp) | senna | 红白涂装、12 号门牌和巴西国旗 | 72,729 | 583 KiB |
| [日产 GT-R R35](previews/cc-road/gtr.webp) | gtr | 橄榄绿车漆 | 60,501 | 363 KiB |
| [日产 GT-R R35 Racing Zero](previews/cc-road/r35zero.webp) | r35zero | 蓝白金拉花、RACING ZERO 与 GReddy 字样 | 60,501 | 330 KiB |

## 来源和改动

四份原始 GLB 的作者信息和许可均来自文件内的 Sketchfab 元数据，许可为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。模型是社区作者制作的近似造型，未经厂商 CAD 校验。署名、原作链接、许可与改动记录随 [发布文件](../public/cc-road-credits.txt) 和各 GLB 一同保留。

- Martin Trafas 的 [Toyota AE86 Sprinter Trueno Zenki](https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9)
- TorresVisuals 的 [Lamborghini Huracan (Rigged)](https://sketchfab.com/3d-models/lamborghini-huracan-rigged-f3ed79fbfe9b422cb2fbb1d3653d512f)
- LiteBeet 的 [McLaren Senna](https://sketchfab.com/3d-models/mclaren-senna-42a67f79f3d64ba58c7746b6d48d0ab7)
- Tanvir.Ahmed 的 [Nissan GTR 2018](https://sketchfab.com/3d-models/nissan-gtr-2018-e595ef868dd94f77b83c332f9d5c6f5d)

构建时去掉展示底座、原模型轮组、动画和贴图。按游戏原有轴距、车宽、车高和前后悬调整车壳，简化网格，修改轮拱、灯组和排气口。左右侧与顶面重新映射到原图集。Senna 的下门玻璃与原车号重叠，因此在门前端增加随车门移动的号码板。Huracán 保留 JUMBO 版尾翼。两款 R35 共用车身来源，各自沿用原轮组和涂装。未替换 Huracán GT3 EVO2 和 GT-R NISMO GT3。

五个版本的轮毂与卡钳节点、缓冲区和材质已与替换前逐一比对，四张 WebP 文件字节一致。车辆动力、悬挂、转向和碰撞配置未改。展厅根据新车身的铰链和后视镜位置切分车门。仅标有 `ccRoad` 的新车身跳过旧车壳的二次修形。

## 离线重建

[来源清单](../scripts/cc-road-sources.json) 记录 Objaverse 存档地址与 SHA-256。把各条目的 `archive` 下载到同一目录，按条目键名保存为 `ae86.glb`、`huracan.glb`、`senna.glb` 和 `gtr.glb`。原始大文件不随游戏分发。下面的命令从项目根目录执行，第二个目录用于单独写出待检查的 GLB。

```sh
node --import tsx scripts/build-cc-road.mjs /tmp/road-sources /tmp/road-output
node --import tsx --test --test-concurrency=1 tests/cc-road.test.ts
npm run typecheck
```

[构建脚本](../scripts/build-cc-road.mjs) 校验来源、文件哈希、署名和许可，读取项目根目录的满意清单，按展厅车型名、车型 ID 与 vehicleIds 跳过受保护的整组版本。写入前若清单或原车文件发生变化，会停止写入。省略第二个目录时更新项目中的 GLB。单元测试读取项目中的实际车身文件，检查两侧灯光、驾驶视线、排气口、门上图案位置和开门后的玻璃分组，无需启动游戏。
