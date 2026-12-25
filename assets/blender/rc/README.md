# 八款遥控车的 Blender 资产

点击车名可打开可编辑场景。游戏内车身尺寸和动力按赛道调校，车身和贴花按商品图近似还原。八辆都可在 Mini 模式选择。

| 场景 | 车库预览 | 使用的原始几何和改动 |
| --- | --- | --- |
| [京商马自达 787B #55](../miniz787.blend) | ![京商马自达 787B #55](../../../public/electric/miniz787.png) | mudkipz321 的 [Le Mans Prototype](https://sketchfab.com/3d-models/le-mans-prototype-8f711f4dc62648fb8b9d5b3c6c1ec931)。只借用原型车灯组内件。车壳、座舱、尾翼和橙绿涂装按 MINI-Z 32347RE 的尺寸与商品图制作。[查看遥控车](https://rc.kyosho.com/en/32347re.html) |
| [田宫蓝旗亚 Delta Integrale](../tt02delta.blend) | ![田宫蓝旗亚 Delta Integrale](../../../public/electric/tt02delta.png) | TARANTULA 的 [FREE Lancia Delta HF Integrale evo 2](https://sketchfab.com/3d-models/free-lancia-delta-hf-integrale-evo-2-85614131e0dc4613a948472aaa935fc7)。精简 Delta Evo 2 车身，按 TT-02 轴距重做轮拱、车轮、灯组和红蓝拉花。[查看遥控车](https://www.tamiya.com/english/products/58570/index.html) |
| [田宫大众甲壳虫 Rally](../mf01bug.blend) | ![田宫大众甲壳虫 Rally](../../../public/electric/mf01bug.png) | Angelos Gkanias 的 [Volkswagen beetle](https://sketchfab.com/3d-models/volkswagen-beetle-83276f21bd9c41e196c474350b43efb0)。精简甲壳虫车身，按 MF-01X 加装网罩射灯并制作 217 号红黑涂装。[查看遥控车](https://www.tamiya.com/english/products/58650/index.html) |
| [WPL D14 铃木 Carry](../wpld14.blend) | ![WPL D14 铃木 Carry](../../../public/offroad/wpld14.png) | grs 的 [Kei Truck](https://sketchfab.com/3d-models/kei-truck-13dc5e2aad2e4d00af57e8d99d7095e9)。用相近轻卡的驾驶室、座椅和货斗配合 D14 的轴距与轮距，重做上部驾驶室、玻璃、灯组和尾门。[查看遥控车](https://www.wpl-rc.com/products/d14-rtr) |
| [京商 Impreza WRC 2002](../kyoshowrc.blend) | ![京商](../../../public/electric/kyoshowrc.png) | bastien 的 [2001 GD WRC](https://sketchfab.com/3d-models/subaru-impreza-gd-wrc-2001-obj-aaa746305b8c415ea1a336d63c143f5f) 车身和内饰，重新匹配轴距、灯具、金色轮圈和 10 号涂装。 |
| [ARRMA INFRACTION 6S](../infraction.blend) | ![ARRMA](../../../public/electric/infraction.png) | Barbo 的 [Ford F100](https://sketchfab.com/3d-models/lowpoly-ford-f100-no-textures-8168ee85cf044d7ab0f7b5164da98460) 驾驶室和车窗，按蓝色星纹版重做宽体车壳、前铲、货斗盖和尾翼。 |
| [Traxxas UDR](../traxxasudr.blend) | ![UDR](../../../public/offroad/traxxasudr.png) | moto man 135 的 [F-150 Prerunner](https://sketchfab.com/3d-models/95-ford-f-150-prerunner-baja-truck-973a0057707345d78a818f4c8fde82d4) 座椅和备胎轮毂，按 FOX 橙黑版重做车壳、管架和双备胎。 |
| [FMS 丰田 FJ45](../fmsfj45.blend) | ![FJ45](../../../public/offroad/fmsfj45.png) | Lucifer scale RC 的 [FJ45 皮卡](https://pinshape.com/items/106616/) 车壳分件。调整后悬长度，补制车门、玻璃、灯组、踏板和轮胎。 |

原始网格均按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。各车的实物链接、参考图集、原始文件哈希见[来源清单](../../../scripts/rc-sources.json)。图集只用于比对外观。游戏内四视图由 Blender 渲染。每个场景的文本编辑器中都有 [RC credits](../../../public/rc-credits.txt)。

## 离线重建

同目录的 NPZ 保存了精简后的网格，每个分件有一组顶点和三角形索引。FJ45 按 STL 文件名索引，其余按部件编号索引。轮胎和共用部件见[基础脚本](../../../scripts/blender_rc.py)，787B、Delta、甲壳虫和 D14 的车身见[建模脚本](../../../scripts/blender_rc_classics.py)。

在项目根目录先核对 `showroom-satisfied.json`，跳过已经满意的车型。以下示例只重建京商斯巴鲁。第一条命令生成游戏模型、车库缩略图和四视图，第二条会重新生成并覆盖该车的 Blender 源文件，手动编辑的版本应另存。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --electric --rc --only kyoshowrc
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --electric --rc --only kyoshowrc --rc-source
```

ARRMA 使用 `--electric --rc --only infraction`。两辆越野车分别使用 `--offroad --rc --only traxxasudr` 和 `--offroad --rc --only fmsfj45`。

787B、Delta 和甲壳虫使用 `--electric`，分别传入 `--only miniz787`、`--only tt02delta` 或 `--only mf01bug`。D14 使用 `--offroad --rc --only wpld14`。
