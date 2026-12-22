# 五款跑车的车身细化

[车库缩略图前后对比](previews/sports-refinement.webp) · [918 和 SVJ 车头](previews/exotics-refined.png) · [两车车尾](previews/exotics-refined-rear.png) · [GT-R 和 Veyron 车尾](previews/sports-rear.png)

对比图左侧是原来的车库缩略图，右侧是新图。部分拍摄角度与光照不同，尤其是 SVJ。车身尺寸请对照[三视图与车型资料](vehicle-references.md)。保留原有选车 ID、成绩键、变速箱和操控调校。

| 车型 | 主要改动 | 三角面数（原 → 现） | 新 GLB 大小 |
|---|---|---:|---:|
| [保时捷 918 Spyder](../public/sports/p918.png) | 更换车身，校准轮拱、座舱和顶部排气口位置，保留独立轮组 | 73,616 → 166,378 | 5.46 MiB |
| [兰博基尼 Aventador SVJ](../public/editions/svj.png) | 独立车身、原型尾翼、高位双出排气和剪刀门 | 71,273 → 208,433 | 6.17 MiB |
| [迈凯伦 Senna](../public/editions/senna.png) | 车门下部深色窗、分层侧进气、车顶风道及带紧固件的尾翼端板 | 63,286 → 65,042 | 1.31 MiB |
| [布加迪 Veyron](../public/sports/veyron.png) | 双列 W16 缸盖、椭圆形进气口、弧形侧风道和灯组 | 77,469 → 81,109 | 1.42 MiB |
| [日产 GT-R R35](../public/sports/gtr.png) | 格栅斜网、翼子板百叶、分段行车灯和金属门把手 | 80,660 → 81,974 | 1.48 MiB |

三角面数按 GLB 网格节点统计，四只轮子分别计数。旧 SVJ 一栏统计共用的 Aventador 车身，不计运行时附加的尾翼与侧裙。普通 Aventador 继续使用原有模型。918 与 SVJ 保留外壳和玻璃轮廓，简化密集的灯具、内饰及网孔。两车模型仍比旧版大，上表不代表实测帧率。

## 来源与署名

918 使用 [srush651 的 Porsche 918 Spyder](https://sketchfab.com/3d-models/porsche-918-spyder-a052ffe9832c4197b861c1a947618e46)，SVJ 使用 [SDC PERFORMANCE 的 Lamborghini Aventador SVJ](https://sketchfab.com/3d-models/lamborghini-aventador-svj-sdc-free-784e4656aca649cca55d6b18740a19b2)。两款都按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名，改动包括坐标、轮拱间隙、网格简化、材质、轮组、制动和灯光。发布时保留[作者与修改说明](../public/exotics-imports-credits.txt)。SVJ 和日产 Z Proto 的左右尾灯都从同侧灯罩镜像生成，消除不对称的网格偏差。Mustang GT3 的轮圈红边使用独立的非发光红漆，避免与刹车灯一起发亮。

另外三款沿用项目车身脚本，原型测量资料见[跑车](sports.md)和[赛车](edition-review.md)。

## 离线重建

按[来源清单](../scripts/exotic_sources.json)的 archive 字段获取两个原始 GLB，分别命名为 `p918.glb`、`svj.glb`。导入脚本会核对 SHA-256。源文件目录应与 public/sports 分开。以下命令从项目根目录运行，使用单线程后台 Blender。

```sh
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/blender-offroad.py -- --exotics --refined /path/to/models
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/blender-offroad.py -- --sports --only gtr --only veyron --no-library
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P scripts/blender-offroad.py -- --editions --only senna
```

更新三视图时使用[原有导出步骤](exotics.md#离线重建)，将车型列表设为 `p918 svj`。更新共用 GT-R 的 NISMO 缩略图及系列合图时，按 [Velocity 说明](velocity.md)执行，并给正面命令设置 `ONLY=r35nismo`。SVJ 缩略图由 Blender 单独输出。
