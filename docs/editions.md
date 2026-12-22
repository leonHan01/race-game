# 新增车型与涂装

[查看 8 张参考图对应的 32 款车型与涂装](gt-grid.md)

在「经典竞速」或「风吹旷野」的汽车列表中按车名和涂装名称选车，也可以在「360° 车辆欣赏」里查看。以下缩略图由 Blender 离线渲染，点击可看原图。选择默认车漆可保留图中配色。

同一车身的不同涂装共享网格和操控数据。两款图片标为法拉利 VGT 的车外形不同，分别保留白银 75 号的双层灯条和银色长翼版的横向灯带。车号、图案和字标按参考图简化绘制，未展示的车尾、座舱、尺寸和驾驶参数按游戏需要估算。

[GT3 车头与车尾对照图](gt3.md) · [逐车校准记录与开放模型来源](edition-review.md)

## GT3 十套新涂装

点击侧视图可查看车库缩略图。每款保留原图车号，左右车门的字标均正向排版。未展示的机盖、车顶和尾部沿用侧面配色，部分小字与赞助标识作了简化。007 号使用现有 Vantage GT3 车身。07 号宾利使用独立车身，外廓和动力数据参考 [Continental GT3 规格表](https://www.ultimatecarpage.com/spec/6963/Bentley-Continental-GT3.html)。

| 参考图上排 | 参考图下排 |
| --- | --- |
| [![保时捷 911 GT3 R · 911 白红黑](previews/dimensions/gt3rworks.png)](../public/editions/gt3rworks.png)<br>保时捷 911 GT3 R · 911 白红黑 | [![奔驰 AMG GT3 · 63 银箭](previews/dimensions/amgpetronas.png)](../public/editions/amgpetronas.png)<br>奔驰 AMG GT3 · 63 银箭 |
| [![奥迪 R8 LMS GT3 · 15 红黑](previews/dimensions/r8sport15.png)](../public/editions/r8sport15.png)<br>奥迪 R8 LMS GT3 · 15 红黑 | [![法拉利 296 GT3 · 21 红黄](previews/dimensions/f296shell.png)](../public/editions/f296shell.png)<br>法拉利 296 GT3 · 21 红黄 |
| [![兰博基尼 Huracán GT3 EVO2 · 63 荧光绿](previews/dimensions/hpertamina.png)](../public/editions/hpertamina.png)<br>兰博基尼 Huracán GT3 EVO2 · 63 荧光绿 | [![宝马 M4 GT3 EVO · 1 白底三色](previews/dimensions/m4works.png)](../public/editions/m4works.png)<br>宝马 M4 GT3 EVO · 1 白底三色 |
| [![迈凯伦 720S GT3 EVO · 03 木瓜橙](previews/dimensions/m720evo03.png)](../public/editions/m720evo03.png)<br>迈凯伦 720S GT3 EVO · 03 木瓜橙 | [![宾利 Continental GT3 · 07 深绿银线](previews/dimensions/bentleygt3.png)](../public/editions/bentleygt3.png)<br>宾利 Continental GT3 · 07 深绿银线 |
| [![阿斯顿·马丁 Vantage GT3 · 007 英伦绿](previews/dimensions/vantageheritage.png)](../public/editions/vantageheritage.png)<br>阿斯顿·马丁 Vantage GT3 · 007 英伦绿 | [![日产 GT-R NISMO GT3 · 23 银黑](previews/dimensions/nismosilver.png)](../public/editions/nismosilver.png)<br>日产 GT-R NISMO GT3 · 23 银黑 |

查看 [911 号保时捷车尾](previews/wraps/gt3rworks.png) 和 [07 号宾利车尾](previews/wraps/bentleygt3.png)。

运行 `python3 scripts/edition-wraps.py --works` 可单独生成这十套贴图。用 `blender -b -t 1 -P scripts/render-festival.py -- --works` 更新车库缩略图，追加 `--side` 可生成侧视图。

## 轿跑与 GT3 新涂装

[查看涂装的车头与车尾对照图](wraps.md)

冰银街道版和蓝白星簇共享 BRZ 车身。BRZ、月白 GR Supra 和 39 号 GR Supra GT500 各自使用独立车身，详见[厂方尺寸与等比例侧视图](vehicle-dimensions.md)。粉豹和银灰荧光使用独立的轮毂与日行灯配色，保留红色刹车灯。

| 车型 | 车型 | 车型 |
| --- | --- | --- |
| [![宝马 M4 GT3 EVO · 粉豹渐变](../public/editions/m4panther.png)](../public/editions/m4panther.png)<br>宝马 M4 GT3 EVO · 粉豹渐变 | [![保时捷 911 GT3 R · 银灰荧光](../public/editions/gt3racid.png)](../public/editions/gt3racid.png)<br>保时捷 911 GT3 R · 银灰荧光 | [![保时捷 911 GT3 R · 911 蓝白蜂巢 ALMOST REAL](../public/editions/gt3rbox.png)](../public/editions/gt3rbox.png)<br>保时捷 911 GT3 R · 911 蓝白蜂巢 ALMOST REAL |
| [![小米 SU7 Ultra · 02 赤焰 EVAR](../public/editions/su7evar.png)](../public/editions/su7evar.png)<br>小米 SU7 Ultra · 02 赤焰 EVAR | [![斯巴鲁 BRZ · 12 蓝白星簇](../public/editions/brzstars.png)](../public/editions/brzstars.png)<br>斯巴鲁 BRZ · 12 蓝白星簇 | [![丰田 GR Supra · 月白 SANYO](../public/editions/suprasanyo.png)](../public/editions/suprasanyo.png)<br>丰田 GR Supra · 月白 SANYO |
| [![丰田 GR Supra GT500 · 39 红白蓝 DENSO](../public/editions/supradenso.png)](../public/editions/supradenso.png)<br>丰田 GR Supra GT500 · 39 红白蓝 DENSO | [![斯巴鲁 BRZ · 冰银街道版](../public/editions/brzsilver.png)](../public/editions/brzsilver.png)<br>斯巴鲁 BRZ · 冰银街道版 | [![保时捷 911 GT3 RS · 白色车身 · 蓝色轮毂](../public/editions/gt3rs.png)](../public/editions/gt3rs.png)<br>[保时捷 911 GT3 RS · 白色车身 · 蓝色轮毂](sports.md#保时捷-911-侧面) |
| [![保时捷 911 GT3 RS · 雾蓝灰 · 香槟金轮毂](../public/editions/gt3rsmist.png)](../public/editions/gt3rsmist.png)<br>[保时捷 911 GT3 RS · 雾蓝灰 · 香槟金轮毂](sports.md#保时捷-911-侧面) | | |

## GT3 与方程式特别涂装

11 套 GT3 涂装沿用各自的车身。3 套方程式涂装借鉴 VCARB 的配色，共用 KITE F9 的单座车身和驾驶参数。

| 车型 | 车型 | 车型 |
| --- | --- | --- |
| [![保时捷 911 GT3 R · 92 银翼 75 周年](../public/editions/gt3r75.png)](../public/editions/gt3r75.png)<br>保时捷 911 GT3 R · 92 银翼 75 周年 | [![保时捷 911 GT3 R · 911 得宝蓝浪](../public/editions/gt3rtempo.png)](../public/editions/gt3rtempo.png)<br>保时捷 911 GT3 R · 911 得宝蓝浪 | [![保时捷 911 GT3 R · 8 赤金恐龙](../public/editions/gt3rrex.png)](../public/editions/gt3rrex.png)<br>保时捷 911 GT3 R · 8 赤金恐龙 |
| [![宝马 M4 GT3 EVO · 33 冰蓝 RoboMarkets](../public/editions/m4robo.png)](../public/editions/m4robo.png)<br>宝马 M4 GT3 EVO · 33 冰蓝 RoboMarkets | [![宝马 M4 GT3 EVO · 31 壳牌喜力](../public/editions/m4helix.png)](../public/editions/m4helix.png)<br>宝马 M4 GT3 EVO · 31 壳牌喜力 | [![奔驰 AMG GT3 · 711 7-Eleven 三色](../public/editions/amg711.png)](../public/editions/amg711.png)<br>奔驰 AMG GT3 · 711 7-Eleven 三色 |
| [![奔驰 AMG GT3 · 76 布丁狗](../public/editions/amgpudding.png)](../public/editions/amgpudding.png)<br>奔驰 AMG GT3 · 76 布丁狗 | [![奔驰 AMG GT3 · 77 头文字 D 赤城黄黑](../public/editions/amgredsuns.png)](../public/editions/amgredsuns.png)<br>奔驰 AMG GT3 · 77 头文字 D 赤城黄黑 | [![迈凯伦 720S GT3 EVO · 5 复古木瓜橙](../public/editions/m720gulf.png)](../public/editions/m720gulf.png)<br>迈凯伦 720S GT3 EVO · 5 复古木瓜橙 |
| [![兰博基尼 Huracán GT3 EVO2 · 63 战斗暴龙兽](../public/editions/hwar.png)](../public/editions/hwar.png)<br>兰博基尼 Huracán GT3 EVO2 · 63 战斗暴龙兽 | [![法拉利 296 GT3 · 96 银红 WINHERE](../public/editions/f296win.png)](../public/editions/f296win.png)<br>法拉利 296 GT3 · 96 银红 WINHERE |  |
| [![KITE F9 · 变色龙](../public/editions/kitemiami.png)](../public/editions/kitemiami.png)<br>KITE F9 · 变色龙 | [![KITE F9 · 闪粉渐变](../public/editions/kitevegas.png)](../public/editions/kitevegas.png)<br>KITE F9 · 闪粉渐变 | [![KITE F9 · 夏日白桃](../public/editions/kitepeach.png)](../public/editions/kitepeach.png)<br>KITE F9 · 夏日白桃 |

## GT3 新车与车队配色

| 车型 | 车型 | 车型 |
| --- | --- | --- |
| [![宝马 M4 GT3 EVO · 88 黄蓝竞技](../public/editions/m4gt388.png)](../public/editions/m4gt388.png)<br>宝马 M4 GT3 EVO · 88 黄蓝竞技 | [![奥迪 R8 LMS GT3 EVO II · 16 蓝白 ROWE](../public/editions/r8rowe.png)](../public/editions/r8rowe.png)<br>奥迪 R8 LMS GT3 EVO II · 16 蓝白 ROWE | [![法拉利 296 GT3 · 21 银红 PILOTI](../public/editions/f296piloti.png)](../public/editions/f296piloti.png)<br>法拉利 296 GT3 · 21 银红 PILOTI |
| [![雪佛兰 Corvette Z06 GT3.R · 74 黄黑耐力](../public/editions/z06gt3.png)](../public/editions/z06gt3.png)<br>雪佛兰 Corvette Z06 GT3.R · 74 黄黑耐力 | [![日产 GT-R NISMO GT3 · 白红 GT3](../public/editions/nismo23.png)](../public/editions/nismo23.png)<br>日产 GT-R NISMO GT3 · 白红 GT3 | [![雷克萨斯 RC F GT3 · 54 靛蓝笔触](../public/editions/rcfgt3.png)](../public/editions/rcfgt3.png)<br>雷克萨斯 RC F GT3 · 54 靛蓝笔触 |
| [![兰博基尼 Huracán GT3 EVO2 · 63 黑金 GRT](../public/editions/hgold.png)](../public/editions/hgold.png)<br>兰博基尼 Huracán GT3 EVO2 · 63 黑金 GRT | [![迈凯伦 720S GT3 EVO · 59 橙黑 Driveway](../public/editions/m720gt3.png)](../public/editions/m720gt3.png)<br>迈凯伦 720S GT3 EVO · 59 橙黑 Driveway | [![阿斯顿·马丁 Vantage GT3 · 007 翡翠黄](../public/editions/vantagegt3.png)](../public/editions/vantagegt3.png)<br>阿斯顿·马丁 Vantage GT3 · 007 翡翠黄 |

## GT3 赛道特别涂装

| 车型 | 车型 |
| --- | --- |
| [![兰博基尼 Huracán GT3 EVO2 · 63 白黄 BASQUIAT](../public/editions/hart.png)](../public/editions/hart.png)<br>兰博基尼 Huracán GT3 EVO2 · 63 白黄 BASQUIAT | [![奥迪 R8 LMS GT3 EVO II · 610 红黑 Snap-on](../public/editions/r8snap.png)](../public/editions/r8snap.png)<br>奥迪 R8 LMS GT3 EVO II · 610 红黑 Snap-on |
| [![奔驰 AMG GT3 · 85 迷彩公牛](../public/editions/amgcamo.png)](../public/editions/amgcamo.png)<br>奔驰 AMG GT3 · 85 迷彩公牛 | [![奥迪 R8 LMS GT3 EVO II · 68 橙色加菲猫](../public/editions/r8cat.png)](../public/editions/r8cat.png)<br>奥迪 R8 LMS GT3 EVO II · 68 橙色加菲猫 |

## GT3 七款车队涂装

| 车型 | 车型 | 车型 |
| --- | --- | --- |
| [![奥迪 R8 LMS GT3 EVO II · 16 一汽奥迪](../public/editions/r8lms.png)](../public/editions/r8lms.png)<br>奥迪 R8 LMS GT3 EVO II · 16 一汽奥迪 | [![宝马 M4 GT3 EVO · 10 蓝黄](../public/editions/m4gt3.png)](../public/editions/m4gt3.png)<br>宝马 M4 GT3 EVO · 10 蓝黄 | [![法拉利 296 GT3 · 72 黑金龙纹](../public/editions/f296oro.png)](../public/editions/f296oro.png)<br>法拉利 296 GT3 · 72 黑金龙纹 |
| [![兰博基尼 Huracán GT3 EVO2 · 29 白蓝金](../public/editions/hevo2.png)](../public/editions/hevo2.png)<br>兰博基尼 Huracán GT3 EVO2 · 29 白蓝金 | [![奔驰 AMG GT3 · 77 ROWE](../public/editions/amgrowe.png)](../public/editions/amgrowe.png)<br>奔驰 AMG GT3 · 77 ROWE | [![日产 GT-R NISMO GT3 · 500 5ZIGEN](../public/editions/nismogt3.png)](../public/editions/nismogt3.png)<br>日产 GT-R NISMO GT3 · 500 5ZIGEN |
| [![保时捷 911 GT3 R · 22 CONSPIT](../public/editions/gt3rconspit.png)](../public/editions/gt3rconspit.png)<br>保时捷 911 GT3 R · 22 CONSPIT |  |  |

## 概念车与超跑

| 车型 | 车型 | 车型 |
| --- | --- | --- |
| [![布加迪 Vision GT · 蓝黑](../public/editions/bugattivgt.png)](../public/editions/bugattivgt.png)<br>布加迪 Vision GT · 蓝黑 | [![道奇 SRT Tomahawk X · VGT 极昼](../public/editions/tomahawkx.png)](../public/editions/tomahawkx.png)<br>道奇 SRT Tomahawk X · VGT 极昼 | [![阿斯顿·马丁 Valkyrie · 英伦绿](../public/editions/valkyrie.png)](../public/editions/valkyrie.png)<br>阿斯顿·马丁 Valkyrie · 英伦绿 |
| [![法拉利 VGT · 75 号白银](../public/editions/fvision75.png)](../public/editions/fvision75.png)<br>法拉利 VGT · 75 号白银 | [![捷豹 Vision GT SV · 白青电路](../public/editions/jaguarsv.png)](../public/editions/jaguarsv.png)<br>捷豹 Vision GT SV · 白青电路 | [![道奇 SRT Tomahawk GTS-R · 93 VGT](../public/editions/tomahawkr.png)](../public/editions/tomahawkr.png)<br>道奇 SRT Tomahawk GTS-R · 93 VGT |
| [![雪佛兰 Corvette CX · 银色概念车](../public/editions/corvettecx.png)](../public/editions/corvettecx.png)<br>雪佛兰 Corvette CX · 银色概念车 | [![保时捷 Mission X · 火箭棕](../public/editions/missionx.png)](../public/editions/missionx.png)<br>保时捷 Mission X · 火箭棕 | [![迈凯伦 Vision GT · 91 银橙](../public/editions/mclarenvgt.png)](../public/editions/mclarenvgt.png)<br>迈凯伦 Vision GT · 91 银橙 |
| [![法拉利 Vision GT · 银色长翼](../public/editions/fvision.png)](../public/editions/fvision.png)<br>法拉利 Vision GT · 银色长翼 | [![雪佛兰 Corvette CX.R · 03 金色 VGT](../public/editions/corvettecxr.png)](../public/editions/corvettecxr.png)<br>雪佛兰 Corvette CX.R · 03 金色 VGT |  |

## 公路车与赛道改装

| 车型 | 车型 | 车型 |
| --- | --- | --- |
| [![小米 SU7 Ultra · 闪电黄](../public/editions/su7ultra.png)](../public/editions/su7ultra.png)<br>小米 SU7 Ultra · 闪电黄 | [![小米 SU7 Ultra · 01 原型闪电](../public/editions/su7prototype.png)](../public/editions/su7prototype.png)<br>小米 SU7 Ultra · 01 原型闪电 | [![奔驰 AMG GT3 · 白红公牛](../public/editions/amgbull.png)](../public/editions/amgbull.png)<br>奔驰 AMG GT3 · 白红公牛 |
| [![奔驰 AMG GT3 · 03 黑青 BLK](../public/editions/amgblk.png)](../public/editions/amgblk.png)<br>奔驰 AMG GT3 · 03 黑青 BLK | [![保时捷 911 GT3 R · 22 樱花](../public/editions/gt3rsakura.png)](../public/editions/gt3rsakura.png)<br>保时捷 911 GT3 R · 22 樱花 | [![保时捷 911 GT3 R · 911 紫绿](../public/editions/gt3reva.png)](../public/editions/gt3reva.png)<br>保时捷 911 GT3 R · 911 紫绿 |
| [![丰田 AE86 · 86 熊猫 TRUENO](../public/editions/ae86.png)](../public/editions/ae86.png)<br>丰田 AE86 · 86 熊猫 TRUENO | [![宝马 G82 M4 · 三色竞速](../public/editions/m4clubsport.png)](../public/editions/m4clubsport.png)<br>宝马 G82 M4 · 三色竞速 | [![兰博基尼 Huracán · 30 JUMBO](../public/editions/huracan.png)](../public/editions/huracan.png)<br>兰博基尼 Huracán · 30 JUMBO |
| [![法拉利 296 GT3 · 25 黑红](../public/editions/f296rosso.png)](../public/editions/f296rosso.png)<br>法拉利 296 GT3 · 25 黑红 | [![日产 GT-R R35 · Racing Zero](../public/editions/r35zero.png)](../public/editions/r35zero.png)<br>日产 GT-R R35 · Racing Zero | [![宝马 Z4 GT3 · 04 GSR 初音](../public/editions/z4gt3.png)](../public/editions/z4gt3.png)<br>宝马 Z4 GT3 · 04 GSR 初音 |
| [![迈凯伦 Senna · 12 红白](../public/editions/senna.png)](../public/editions/senna.png)<br>迈凯伦 Senna · 12 红白 | [![奥迪 A3 Sportback · 20 红黑竞技](../public/editions/a3sport.png)](../public/editions/a3sport.png)<br>奥迪 A3 Sportback · 20 红黑竞技 | [![福特 Mustang GT3 · 65 蓝白红奔马](../public/editions/mustanggt3.png)](../public/editions/mustanggt3.png)<br>福特 Mustang GT3 · 65 蓝白红奔马 |

## 模型与贴图

[车型配置](../src/content/editions.json)中的外层键对应各车型的 GLB 文件，liveries 里的键对应各自的 WebP 贴图、PNG 缩略图和选车记录。[贴图脚本](../scripts/edition-wraps.py)将左右两侧与车顶分区，避免另一侧文字镜像。[车身脚本](../scripts/blender_editions.py)以两轴中点为原点，单独设置座舱轮廓、轮峰、灯组与空力部件。

重新生成时需使用带 WebP 支持的 Pillow 和 Blender。原始字体使用 macOS 的冬青黑体、日文字体 Hiragino Kaku Gothic、Brush Script 和 Arial 系列，缺少时回退到 DejaVu Sans Bold，部分文字可能无法显示。更新 GT3 的车头和车尾对照图时追加 `--gt3-views`，加上 `--gt3-chase` 可同时生成追车图。只改车尾时可改用 `--gt3-rear-only`，生成模型、追车图与斜后方预览，跳过正面和选车缩略图。只生成单款车时可在第二条命令末尾加 `--only gt3r` 等车身键。

```sh
python3 scripts/edition-wraps.py
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --editions
```

只更新上方 21 套特别涂装和预览时，使用以下命令。渲染脚本读取现有 GLB 文件，方程式配色见[涂装清单](../src/content/formula-wraps.json)。

```sh
python3 scripts/edition-wraps.py --festival
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/render-festival.py --
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/render-festival.py -- --rear
```

[既有跑车的截面校准与参考模型](sports.md)
