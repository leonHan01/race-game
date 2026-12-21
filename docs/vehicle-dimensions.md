# 轿跑与赛道跑车的尺寸校准

[选车缩略图](editions.md) · [斜后方对照](wraps.md) · [车身配置](../src/content/editions.json)

以下尺寸单位均为毫米。左右车轮中心间距为轮距，车轴中心到同侧车身端点的纵向距离为前、后悬。车宽不含后视镜。以下正交侧视图使用同一地面、轴距中点和比例，每米 160 像素。

| 涂装 | 原配置长 × 宽 × 高 | 校准目标长 × 宽 × 高 | 轴距 | 前悬 / 后悬 | 前轮距 / 后轮距 |
| --- | --- | --- | ---: | ---: | ---: |
| BRZ 蓝白星簇 | 4357 × 1870 × 1313 | 4265 × 1775 × 1310 | 2575 | 860 / 830 | 1520 / 1550 |
| GR Supra 月白 SANYO | 4439 × 1955 × 1302 | 4379 × 1854 × 1299 | 2470 | 958 / 951 | 1594 / 1589 |
| GR Supra GT500 39 号 DENSO | 4439 × 1955 × 1302 | 4955 × 1950 × 1150 | 2750 | 1050 / 1155（估算） | 1620 / 1590（估算） |
| 日产 GT-R R35 和 Racing Zero | 4710 × 1895 × 1370 | 4710 × 1895 × 1370 | 2780 | 940 / 990 | 1590 / 1600 |
| 保时捷 911 GT3 RS | 新车型 | 4572 × 1900 × 1322 | 2457 | 1021.5 / 1093.5（估算） | 1630 / 1582 |

## 保时捷 911 GT3 RS

[保时捷技术数据表第 3 页](https://download.newsroom.porsche.com/dam/jcr%3A1d390f77-93c3-49c0-89c7-634f5f02b26a/S22_3515_en.pdf#page=3)给出车身尺寸、含后视镜宽度 2027、前后轮距与轮胎规格。前轮 275/35 ZR 20、后轮 335/30 ZR 21 的名义外径分别为 700.5 和 734.4。前后悬按侧视参考图分配。[侧面预览](previews/gt3/gt3rs-profile.png)使用跑车图库的比例，每米约 158 像素。

## 斯巴鲁 BRZ S

![BRZ 冰银街道版侧视图](previews/dimensions/brzsilver.png)

冰银街道版和蓝白星簇共用双门车身。参考侧面照片缩短后侧窗，前翼子板风口向下收进侧裙，尾灯绕到车身侧面。原高位尾翼改为贴合尾厢的短鸭尾。

![BRZ 蓝白星簇侧视图](previews/dimensions/brzstars.png)

[斯巴鲁日本 BRZ S 规格](https://ucar.subaru.jp/php/catalog/grade.php?cat_id=10158294)给出外形、轴距、轮距和四轮 215/40 R18。按 [Motor-Fan 对第二代 BRZ 的技术报道](https://motor-fan.jp/article/6950/)采用 860 的前悬，后悬由 4265 − 2575 − 860 得出。轮胎名义外径 629.2，后轮中心较前轮每侧外移 15。车顶保留 1310 的最高点，在轴距中点到其后 600 的区间内，中心线附近的高度变化约为 17。蓝白星簇与冰银共用车身，灯带沿前后翼子板转折，门板下方的折面向后轮拱上扬。

## 丰田 GR Supra 3.0

![GR Supra 月白 SANYO 侧视图](previews/dimensions/suprasanyo.png)

[丰田英国车型手册第 21 页](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-downloads/gr-supra-march.pdf#page=21)给出外形与前后悬。[技术资料第 17–18 页](https://media.toyota.co.uk/wp-content/uploads/sites/5/pdf/220605M-GR-Supra-Press-Pack.pdf#page=17)给出轴距、轮距及轮胎组合。选用前 255/35 ZR19、后 275/35 ZR19，名义外径分别为 661.1 和 675.1。白色轮盖保留通风槽。

参考[丰田的外形设计说明](https://media.toyota.co.uk/the-legend-returns-world-premiere-of-the-new-toyota-gr-supra-at-the-2019-north-american-international-auto-show/)，降低机盖，拉长前风挡过渡，保留座椅上方的双拱和上翘的短尾。双拱与中央凹槽的高差约 14，属于造型拟合值。月白版的车门后缘沿侧进气口向下收拢，字标留在门缝以内。

## 丰田 GR Supra GT500

![GR Supra GT500 39 号侧视图](previews/dimensions/supradenso.png)

[丰田 GAZOO Racing 2024 年赛车技术表](https://toyotagazooracing.com/jp/supergt/cars/2024/)给出外形和轴距。保留涂装 ID `supradenso`，单独加载 `supragt500.glb`。低顶座舱、加长前铲、侧裙导流片、上置翼架、中央雨灯和扩散器按这套尺寸布置。39 号车单独拟合前后玻璃的纵向曲线。机盖开有两组三片式导风口，前轮前方加双层导流翼，后轮前方保留三道上扬的导流片。

- 前后悬合计 2205，按参考侧视图估分。前后轮距按车宽减去对应胎宽和两侧各 15 的余量计算。
- 借用 [autosport web 列出的 2023 年 GT500 轮胎](https://www.as-web.jp/supergt/1064749?all=)，前轮宽 300、外径 680，后轮宽 330、外径 710，均为 18 英寸轮圈。未获得 39 号车具体分站的设置。
- 厂方给出的功率和最低车重为下限。游戏使用 550 PS 和 1020 kg 作为参数，实际比赛数值可能更高。加速与转向仍由游戏公式计算。两台公路版保留原改装动力，三台车的涂装、翼型与排气布局均有艺术化处理。

## 日产 GT-R R35

![GT-R R35 侧视图](previews/dimensions/gtr.png)

[日产 2018 GT-R 用户手册第 363–364 页](https://www.nissan-cdn.net/content/dam/Nissan/pr/Owners-manuals/gt-r/2018-GTR-owner-manual.pdf#page=363)给出普通版外形、轴距、前后轮距与轮胎规格。前 255/40 ZRF20、后 285/35 ZRF20，名义外径为 712 和 707.5。为复用公路版轮组网格，后轮按胎宽和外径缩放，轮圈外径随之缩小约 0.6%。Racing Zero 单独生成前后轮组。

[日产日本公布的实测前后悬和含镜宽度](https://faq2.nissan.co.jp/faq/show/6298?category_id=63&site_domain=default)适用于 2016 年 7 月改款后的非 NISMO 车型。原配置前后悬为 994 和 936，校正为 940 和 990，展开后视镜宽 2020。车窗、侧裙和后肩参考[日产改款设计资料](https://usa.nissannews.com/en-US/releases/us-2017-nissan-gt-r-press-kit)拟合。两版共用车身曲线，参考用户提供的改装车照片收短后侧窗并加深侧面风口。橄榄绿版使用黑轮圈、橙色侧裙细线和高位碳纤维尾翼，Racing Zero 保留比赛涂装。改装件尺寸按图拟合，轮眉仍限定在原车宽度内。

![Racing Zero 侧视图](previews/dimensions/r35zero.png)

## 离线复核

模型使用米，原点在两轴中间的地面，车头朝 −Z。公路胎名义半径为轮圈英寸数 × 12.7 加上胎宽乘扁平比，未模拟胎压与负载压缩。前后轴分别定位轮胎、轮拱与卡钳，同时用于滚动、路面取样及接地阴影。

[几何测试](../tests/editions.test.ts)读取导出的 GLB，量取整车长度、高度、车轴位置及轮胎接地位置，在离地 720 以下检查包含轮眉和侧裙的车宽。长度与高度容差 1，车宽容差 2。这些容差只说明网格和目标尺寸的吻合程度，车身曲面精度未经过实车扫描验证。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --editions --models-only --only brz --only grsupra --only supragt500 --only r35zero
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --sports --models-only --only gtr
for id in brzsilver brzstars suprasanyo supradenso; do python3 scripts/edition-wraps.py --only "$id"; done
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/render-festival.py -- --side brzsilver brzstars suprasanyo supradenso gtr r35zero
node --import tsx --test --test-concurrency=1 tests/editions.test.ts
```
