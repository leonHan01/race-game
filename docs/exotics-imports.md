# 七款原模型跑车

在经典竞速和自由探索的汽车列表里，这组车紧跟马自达 RX-7 FD。展厅搜索 `RX7` 可以比较 FC 和 FD，搜索「鸥翼门」可找到奔驰 300 SL。下图由 Blender 离线渲染，最后一行展示 RX-7 FC 的两个角度。

![七款跑车](previews/exotics-imports.png)

[车尾预览](previews/exotics-imports-rear.png) · [模型三视图](vehicle-hd-review.md#七款原模型跑车)

| 车型与原始页面 | 作者 | 驱动 | 挡位 | 游戏极速（km/h） | 交付三角面数 |
|---|---|---|---:|---:|---:|
| [兰博基尼 Gallardo](https://sketchfab.com/3d-models/free-lamborghini-gallardo-2004-e6a7d7e98f4c46ca841eb930184b0f09) | ALIEEEN | AWD | 6 | 313 | 69,062 |
| [兰博基尼 Sesto Elemento](https://sketchfab.com/3d-models/free-lamborghini-sesto-elemento-d96a03102e744dccae648c381a734d1c) | ALIEEEN | AWD | 6 | 349 | 57,215 |
| [柯尼塞格 Agera RS](https://sketchfab.com/3d-models/koenigsegg-agera-rs-a30e098257254fcfa1323f2841e26d13) | RongstadJ | RWD | 7 | 447 | 52,367 |
| [本田 NSX 1990](https://sketchfab.com/3d-models/honda-nsx-1990-1cc15628a00a4739a6b6c01128927c8d) | Lexyc16 | RWD | 5 | 271 | 66,866 |
| [奔驰 300 SL 鸥翼门](https://sketchfab.com/3d-models/mercedes-benz-300-sl-gullwing-505241c829c540a4921533000736904e) | Lexyc16 | RWD | 4 | 260 | 99,496 |
| [日产 Z Proto](https://sketchfab.com/3d-models/nissan-z-proto-db9a5f7ae9d84a0fb01cac96afe3e69c) | Lexyc16 | RWD | 6 | 254 | 78,560 |
| [马自达 RX-7 FC](https://sketchfab.com/3d-models/mazda-rx-7-fc-8ac0df459f514950ab83ac37109a06ab) | Lexyc16 | RWD | 5 | 239 | 59,850 |

动力与操控为游戏调校值。表中三角面数按交付 GLB 的网格实例统计，包含四个车轮。车身取自 [Objaverse](https://huggingface.co/datasets/allenai/objaverse) 中与原作编号相同的 GLB，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans) 署名。两款兰博基尼的原文件署名为 Desiccated_Lemon，当前页面署名为 ALIEEEN，均保留在[发布署名文件](../public/exotics-imports-credits.txt)和各车的车身节点里。

[转换脚本](../scripts/blender_import_cars.py)统一坐标、轴距和轮拱净空，替换轮组与刹车，适配车漆、玻璃、内饰、车灯及排气。车库缩略图与展厅三视图随游戏发布。原始文件只在重建时使用。

## 离线重建

从[来源清单](../scripts/exotic_sources.json)的 `archive` 字段获取七个文件，按车库 ID 命名为 `gallardo.glb`、`sesto.glb`、`agera.glb`、`nsx90.glb`、`sl300.glb`、`zproto.glb`、`rx7fc.glb` 并放在同一目录。脚本在导入前校验 SHA-256。

```sh
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 \
  -P scripts/blender-offroad.py -- --exotics --imports /path/to/models
```

重建模型三视图时，在 [三视图导出命令](exotics.md#离线重建) 中使用 `ids="gallardo sesto agera nsx90 sl300 zproto rx7fc"`。展厅使用模型的正面和后面，正侧面另用[车辆参考图](showroom-photos.md)。
