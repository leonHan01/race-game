# 地图近景与 Blender 工程

这批细节覆盖 35 条室外竞速路线、8 条长板速降路线、3 座室内场馆、3 条低空赛道和 4 张自由探索地图。下图使用地图网格和实例位置在 Blender 中离线渲染。光照、阴影、雾、路面材质和动态水纹与游戏画面有差异。

| 丘陵牧场 · 麦穗与成捆干草 | 沙海连环 · 柱形仙人掌与龙舌兰 |
| --- | --- |
| ![牧场路肩](previews/map-meadow.png) | ![沙丘路肩](previews/map-dune-ring.png) |
| 雪岭关隘 · 碎冰与积雪 | 雨林蛇行 · 竹丛与蕨类 |
| ![冰岩](previews/map-alpine.png) | ![林地](previews/map-jade-serpent.png) |
| 峡湾穿梭 · 河床和岩滩 | 货运仓储馆 · 绑带与货签 |
| ![飞行河道](previews/map-canyon-wings.png) | ![仓储货架](previews/map-depot.png) |
| 绿谷短途 · 野花与牧栏 | 芦湾泥地 · 蒲草与湿地 |
| ![草原](previews/map-valley.png) | ![湿地](previews/map-mud-flats.png) |

| 苍岩山口 · 溪谷与林下草丛 | 秋岭百弯 · 林缘和落叶 |
| --- | --- |
| ![苍岩山口近景](previews/map-granite-pass.png) | ![秋日林地](previews/map-amber-ridge.png) |

## 山体和路肩

- [岩石和植被](../src/render/ecology.ts)使用 Blender 重新处理的 18 组网格。烘焙时先合并岩石的颜色接缝，按独立石块细分、减面，再加入局部侵蚀。苍岩山口的碎石扇保留原来的排列顺序，轻量模式只显示前三块。
- [山坡](../src/render/landforms.ts)先处理落差突出的山脊，再平滑相邻采样点，路面和路肩的锚点保持原位。远景山脊首尾相接。
- [路肩](../src/render/mountain-foot.ts)按坡度和地貌布置草丛，并在较平的位置向外延伸。细草、带穗野草、莎草和灌木各有两种轮廓，共用一张 1536 × 768 透明贴图。林带和草丛随画质分级，室内只在卷帘门旁设置壁挂花槽。
- [林带](../src/render/vegetation.ts)的阔叶树和云杉使用弯曲的树干、根部和分叉枝。近处可看见叶簇和针叶枝，远处用两张不同角度的树冠剪影。
- [地表](../src/render/ground-cover.ts)使用一张由 Blender 俯视烘焙的地表贴图，按林地、秋林、草场、沙地、雪地和湿地为落叶、细枝、砂砾与裸土调色。远处逐渐淡出，低画质跳过这层采样。室内地面使用磨损和修补纹理。

## 布置规则

- [户外路线](../src/render/map-details.ts)按地貌选择近景植物和中景物件。种子来自地图编号。先检查最近路段的净空，再采样地形，避开隧道、桥面和陡坡。轻量模式交错保留约一半实例。
- [自由探索](../src/render/free-details.ts)在周围九个小区块内复用两批地物。地面地图另用一批草丛，按固定种子沿路分布。芦湾按泥地湿度区分蒲草和蕨类，苍岩山口在高处换成覆雪岩块，云岭群岛的浅滩落在近岸水域。
- [场馆](../src/render/venue.ts)沿用原有设施的位置，分别使用检修机组、折弯座椅和带木框、绑带与标签的货箱。[低空赛道](../src/render/flight-landscape.ts)根据河宽分布沙洲、岩滩和湿地浅滩。水面和苍岩山口共用一张波纹贴图。
- 路面共用的碎石纹理增加了受光切面和接地暗边。植被和地表纹理只参与显示。越野模式的[可撞碎岩石](mountain.md#撞碎大石头)另有轮胎接触计算。

## 室内场馆

下图是三组内场模型的 Blender 离线预览。比赛中，模型沿环道内侧摆放，避开相邻弯道。轻量画质交错保留约一半内场设施、接地阴影和看台观众。自由驰骋时保留屋架和吊灯，内场留空。

| 机库练习场 | 穹顶拉力馆 | 货运仓储馆 |
| --- | --- | --- |
| ![螺旋桨教练机和安全锥](previews/venue-trainer.png) | ![赛事控制台、灯阵和方格旗](previews/venue-race-control.png) | ![门式起重机和集装箱](previews/venue-gantry-crane.png) |
| 暖色反光，蓝黄护栏 | 冷蓝顶棚，红白护栏和观众看台 | 青绿反光，黄黑护栏 |

[场馆布置](../src/render/venue-details.ts)复用同一组网格和顶点色。吊灯沿钢桁架布置，屋顶反光、地板和路面的光斑共用一套坐标。每座场馆的[网格预算](../tests/venues.test.ts)为 20 万个三角面、25 个绘制批次，按全部实例计数，不含车辆和赛道计时标志。

## 源文件

| Blender 工程 | 生成脚本 | 游戏资源 |
| --- | --- | --- |
| [25 组地物和设施](../art/map-details.blend) | [模型库](../scripts/blender-map-details.py) | [网格与调色板](../src/render/generated/map-details.json) |
| [室内场馆](../art/venues.blend) | [屋架、吊灯、护栏、观众和内场模型](../scripts/blender-venues.py) | [场馆网格与调色板](../src/render/generated/venues.json) |
| [风化岩石与林下植被](../art/ecology.blend) | [岩石细分和枝叶烘焙](../scripts/blender-ecology.py) | [岩石网格](../src/render/generated/ecology.json) · [林下植被](../public/scenery/understory.png) |
| [阔叶枝片与树冠](../art/broadleaf.blend) | [树冠烘焙](../scripts/blender-broadleaf.py) | [树冠网格](../src/render/generated/broadleaf.json) · [透明枝叶贴图](../public/scenery/broadleaf.png) |
| [针叶树](../art/conifers.blend) | [针叶枝和树冠](../scripts/blender-conifers.py) | [云杉网格](../src/render/generated/spruce.json) · [针叶贴图](../public/scenery/conifers.png) |
| [树干和分叉](../art/broadleaf.blend) | [树干生成](../scripts/blender-broadleaf.py) | [两类树干](../src/render/generated/tree-bark.json) |
| [林下地面](../art/forest-floor.blend) | [地表烘焙](../scripts/blender-forest-floor.py) | [地表贴图](../public/scenery/forest-floor.png) |
| [路面与排水件](../art/pavement.blend) | [路面烘焙](../scripts/blender-pavement.py) | [路面贴图](../public/scenery/pavement.png) · [路面构件](../src/render/generated/pavement.json) |

在项目根目录按需执行对应的命令。每条命令会重新生成相应的工程和资源。手工修改过的工程请先另存。岩石脚本读取已有的 map-details、hillside、roadside 和 granite 网格。更新这些源网格后，请最后运行 blender-ecology.py。打开 ecology.blend 后，顶视图中可以看到枝叶烘焙区和旁边独立排列的岩石。

```sh
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-map-details.py
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-venues.py
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-broadleaf.py
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-conifers.py
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-forest-floor.py
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-pavement.py
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-ecology.py
```
