# 八款跑车与超跑的模型更新

[原版车型对比存档](previews/sports-collection.webp) · [原版导入车身的正面](previews/exotics-collection.png) · [车尾](previews/exotics-collection-rear.png) · [原车身细化后的车尾](previews/sports-rear.png)

在「360° 车辆欣赏」里搜索车型名称。绿色「开源改造」表示使用了原件网格，「开源参考」表示用原件校准了项目车身。手动红灯按车型记录，更新车身不会清除它。对比图中 Countach 和 S13 的旧缩略图与新图采用不同的光照与拍摄角度。

| 车型 | 车库 ID | 本次改动 | 游戏模型三角面数 |
|---|---|---|---:|
| 兰博基尼 Centenario LP 770-4 | centenario | 新增四驱 V12，黄色下沿、剪刀门、中置三出排气 | 53,166 |
| 兰博基尼 Countach LPI 800-4 | countach | HD 外壳配 2021 版座舱与发动机，替换此前共用的 Huracán 车身 | 134,095 |
| 日产 Silvia S13 Drift | s13drift | 独立车身取代 BRZ，重分配色板材质，增加三联投射灯、尾翼和双尾管 | 37,166 |
| 帕加尼 Huayra | huayra | 合并独立内饰与整车，简化后视镜和内饰小件，增加前灯和排气管 | 168,008 |
| 布加迪 Chiron | chiron | 采用 Chiron Sport 原件，保留 Chiron 的动力配置，重做四联灯和双色车身 | 145,024 |
| 梅赛德斯 AMG GT Black Series | amggt | 根据前盖和轮拱位置增加左右两组排气百叶，保留安全车图案 | 81,426 |
| 兰博基尼 Aventador LP 700-4 | aventador | 参考发动机和罩盖范围，在分段罩盖中加入交叉支撑和双排进气管 | 75,789 |
| 迈凯伦 P1 | p1 | 按后部收窄的轮廓制作双列百叶、中央脊线与独立导流片 | 75,580 |

按交付 GLB 的网格节点统计，包含四轮及制动组件。独立文件的压缩率不代表游戏包大小或帧率。车库中的新车参考 [Lamborghini Centenario](https://www.lamborghini.com/es-en/obras-maestras/centenario)，极速、操控及音色为游戏调校值。七款已有车的选车 ID、动力配置和记录键保持不变。

## 模型来源与重建

前五款使用七份 CC BY 4.0 原件。作者、网址和修改记录见[署名文件](../public/exotics-imports-credits.txt)和各车的 GLB 车身节点。两版 Countach 和两份 Huayra 原件分别署名。后三款使用原有项目网格，建模参考为 [GY4N Models 的 AMG GT](https://sketchfab.com/3d-models/mercedes-amg-gt-black-series-2021-20db8f28297044ecb864c2e9e9dc19ad)、[David_Holiday 的 Aventador](https://sketchfab.com/3d-models/lamborghini-aventador-lp700-67796ac0bfa54c5cbe34dffc9847264d) 和 [subholax 的 McLaren P1](https://sketchfab.com/3d-models/mclaren-p1-f3c3e3298033428892ee5c761c7e2ca5)。

将[来源清单](../scripts/exotic_sources.json)中带 file 字段且未标记 touring 的原始 GLB 按指定名称放入同一目录，包括 secondary 中的文件。脚本校验 SHA-256 后按原始网格顺序处理。已压缩的独立文件经过网格去重，不能用作此步骤的输入。下面两条命令仅用于重新导出车身和缩略图。

```sh
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 \
  -P scripts/blender-offroad.py -- --exotics --collection /path/to/models
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 \
  -P scripts/blender-offroad.py -- --sports --only amggt --only aventador --only p1 --no-library --tail-update
```

[三视图导出命令](exotics.md#离线重建)使用车型列表 `countach s13drift huayra chiron centenario`。更新 [Velocity 合图](velocity.md)时，三款独立车身沿用 Blender 导出的车库缩略图。

## 历史合图署名

旧版预览图还包含以下已移出车库的车型。车身和渲染图按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 改编，调整了轴距、轮毂、材质和灯组。

- [Zonda Revolución](https://sketchfab.com/3d-models/pagani-zonda-revolucion-86a9a131abc74ceea43608851c759cc6)，Yuniesque / Ria_Xana (https://sketchfab.com/Ria_Xana)
