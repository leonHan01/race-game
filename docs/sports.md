# 经典跑车与中置超跑

在「经典竞速」或「风吹旷野」打开「选择车辆 → 汽车」，八款跑车排在奥迪 A7 Sportback 之后。也可以在「360° 车辆欣赏」里查看车身和座舱。

![按车库顺序排列的八款车，前两排是经典跑车，后两排是中置超跑](previews/sports.png)

## 保时捷 911 侧面

**911 GT3 RS · 雾蓝灰 · 香槟金轮毂** 按侧面照片调整了前铲、翼子板风口、侧裙、后侧窗、后肩和尾灯。车顶两侧的导流片延伸到后风挡，双层尾翼由弯曲的支架和后撑固定。

![雾蓝灰 911 GT3 RS 侧视图](previews/gt3/gt3rs-side.png)

[正交侧视图](previews/gt3/gt3rs-profile.png) · [前脸](previews/gt3/gt3rs-front.png) · [侧后方](previews/gt3/gt3rs-rear.png) · [追车视角](previews/gt3/gt3rs-chase.png) · [尺寸与轮胎](vehicle-dimensions.md#保时捷-911-gt3-rs)

原有的[白色车身、蓝色轮毂和黄色卡钳](previews/gt3/gt3rs-white.png)仍可选择。两种配色共用前 20 英寸、后 21 英寸的中央锁止轮毂，选择默认车漆可保留各自的车身颜色。

**911 GT3 R · 22 CONSPIT** 保留比赛号码和独立的赛车尾翼。八套 GT3 R 涂装共用调整后的车身。

![22 号 CONSPIT 侧视图](previews/gt3/gt3rconspit-profile.png)

[Carrera S 侧视图](previews/p911/profile.png) · [911 GT3 R · 22 樱花侧视图](previews/gt3/gt3r-profile.png)

## 奔驰 AMG GT 安全车

按七张用户参考图制作 Black Series 风格红黑涂装。白色字标、后翼子板猎鹰图案和黑色车顶使用独立材质，换漆时只替换车身底色。车牌使用 AMG GT，保留原车的驾驶参数。

[前侧](previews/amggt/front.png) · [灯组](previews/amggt/nose.png) · [溜背侧面](previews/amggt/profile.png) · [尾翼与排气](previews/amggt/rear.png)

## 两款跑车的截面校准

以两轴中点为原点，车头朝负 Z，Y 为离地高度。下表给出模型基准尺寸，单位为毫米。前悬包含前铲，外后视镜不计入车身宽度。

| 车辆 | 总长 | 车身宽 | 车高 | 轴距 | 前悬 | 后悬 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| AMG GT 安全车 | 4,604 | 2,023 | 1,280 | 2,634 | 971 | 999 |
| 458 Italia | 4,527 | 1,937 | 1,213 | 2,650 | 1,107 | 770 |

### AMG GT

[奔驰公布的 Black Series 尺寸](https://media.mbusa.com/news/2021-mercedes-amg-gt-black-series-specifications)按每英寸 25.4 毫米换算，轴距和轮距按半轴尺寸取整。前后悬单独分配时保留了原有尾部和排气位置，把增加的长度留给前铲。用户提供的安全车照片决定灯组、翼子板和尾翼的形状。

车门下部的凹面参考 [Spectral GT RS](https://github.com/JaronKBragg7337/spectral-gt-rs) 的 [CC0 建模源文件](https://github.com/JaronKBragg7337/spectral-gt-rs/blob/main/spectral_gt_car.py)。将 Lower_Sculpt_Line 从车头向车尾的四个控制点映射到两轮拱之间，保留两端高、中间低的走势。这是通用造型参考，车顶与轮胎采用本车尺寸。

### 458 Italia

[前侧](previews/f458/front.png) · [灯组](previews/f458/nose.png) · [正侧面](previews/f458/profile.png) · [后侧](previews/f458/rear.png)

[458 Italia 手册第 26 页](https://di-uploads-development.s3.us-east-1.amazonaws.com/ferrarioffortlauderdale/uploads/2020/05/458italia.pdf#page=26)给出前后悬和轴距。对照 [three.js 展示的 vicent091036 车型](https://threejs.org/examples/webgl_materials_car.html)，先用四个轮心的位置求出两轴中点，再沿纵轴取车身和玻璃截面。仅取有外壳覆盖的位置，避开轮洞和车顶开口。保留项目的硬顶和独立灯组。以下为测量值，单位为毫米。

| 测量位置 | 参考网格 | 调整前 | 调整后 |
| --- | ---: | ---: | ---: |
| Z = 0，离地 580 的车门半宽 | 949 | 848 | 949 |
| Z = −1,920，距中线 30 的机盖高度 | 718 | 611 | 708 |
| Z = +1,325，距中线 740 的后肩高度 | 951 | 911 | 953 |

两车保留四轮共享网格、统一滚动半径的简化。车身和车轮位置同步到碰撞、相机与接地阴影，动力和操控参数保持原值。第三方网格没有随游戏分发，生成脚本也无需联网。

## 另外五款跑车的曲面校准

从 [Objaverse](https://huggingface.co/datasets/allenai/objaverse) 取得下表列出的公开模型，以轮心为基准校正朝向和比例，取外壳截面作为建模参考。车灯、面板和轮拱由项目脚本生成。第三方模型与贴图均未打包进游戏。Carrera 4S 与游戏里的 911 年款有差异，只参考局部曲面。

每列依次为机盖高度和车门半宽，单位为毫米。机盖测点为 Z = −1,920、距中线 30，车门测点为 Z = 0、离地 580。[几何测试](../tests/vehicle-detail.test.ts) 从两侧分别检查导出文件。下列数值只表示测点的贴合程度。

| 参考模型与作者 | 许可 | 参考截面 | 调整前 | 调整后 |
| --- | --- | ---: | ---: | ---: |
| [Porsche 911 Carrera 4S · Karol Miklas](https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 629 / 859 | 569 / 814 | 627 / 864 |
| [Nissan GT-R 2018 · Tanvir.Ahmed](https://sketchfab.com/3d-models/nissan-gtr-2018-e595ef868dd94f77b83c332f9d5c6f5d) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 792 / 904 | 821 / 863 | 790 / 895 |
| [Aventador LP700 · David_Holiday](https://sketchfab.com/3d-models/lamborghini-aventador-lp700-67796ac0bfa54c5cbe34dffc9847264d) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 728 / 916 | 553 / 871 | 725 / 909 |
| [Veyron 16.4 · Abdul.Hannan](https://sketchfab.com/3d-models/bugatti-veyron-164-f5e9b76a11604276aacd468c8332f4ea) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 710 / 838 | 742 / 901 | 712 / 823 |
| [McLaren P1 · hartwelkisaka](https://sketchfab.com/3d-models/mclaren-p1-e791b5aee5c6497c83994f4e5f1db84b) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 640 / 919 | 473 / 796 | 639 / 909 |

[查看新增赛车与概念车的涂装图册](editions.md)

## 车头与大灯

![八款车的正面灯组、进气口和机盖轮廓](previews/sports-nose.png)

正面图从左到右、从上到下排列。灯罩和日行灯沿车身曲面延伸，圆形灯杯单独设置倾角，带有金属反光圈和凸面透镜。车头几何来自 [Blender 建模脚本](../scripts/blender_sports_front.py)，车标和灯内结构做了简化。

| 车型与参考资料 | 车头造型 |
| --- | --- |
| [宝马 M4](https://www.press.bmwgroup.com/united-kingdom/article/attachment/T0327319EN_GB/507390#page=9) | 机盖有两条纵向凹槽，直立双肾格栅内嵌黑色横梁。每侧双透镜下方有两道黄色 U 形日行灯，黑色前唇上方保留单侧拖车带。 |
| [奔驰 AMG GT](https://di-enrollment-api.s3.amazonaws.com/mbusa/model-brochure/pdf/2020-AMG-GT.pdf#page=15) | 宽幅黑色竖条格栅，双撑杆前铲，每侧三枚灯芯外沿配回折灯带。红色机盖中央有窄进气口，两侧是黑色风道。 |
| [保时捷 911 Carrera S](https://porsche.fi/wp-content/uploads/2019/12/911-Carrera-Brochure.pdf#page=18) | 圆灯沿两侧翼子板抬起，四点日行灯围绕主透镜，中央[机盖带有内凹折线](https://newsroom.porsche.com/en/products/porsche-911-new-eigth-generation-992-timeless-machine-design-icon-world-premiere-los-angeles-2018-16522.html)。 |
| [日产 GT-R R35](https://www.nissanraceshop.com/product/2017-r35-gt-r-headlights-pair/) | 闪电形灯带沿双透镜外侧折返。机盖上的两条风道向前收窄，前杠横向灯条分列在 V 形中网两侧。 |
| [法拉利 458 Italia](https://xr793.com/wp-content/uploads/2021/01/2014-Ferrari-458-Italia.pdf#page=34) | 纵向灯腔沿前轮拱逐渐收窄，十颗 LED 沿透镜后方排开，灯组内侧设有短导流槽。两片弧形翼片伸入下进气口。 |
| [兰博基尼 Aventador](https://www.netcarshow.com/lamborghini/2012-aventador_lp700-4/) | Y 形导光条绕过主透镜，下方的多边形进气口带有纵向导流片。 |
| [迈凯伦 P1](https://www.pistonheads.com/news/general-pistonheads/mclaren-p1-press-pack/29409) | 弧形日行灯沿灯腔外缘回勾，下方留有月牙形风道。机盖中央下凹，两侧进气口向外展开。 |
| [布加迪威龙](https://www.volkswagen-group.com/en/publications/corporate/annual-report-2005-2323/download?disposition=attachment#page=65) | 马蹄形中网配金属包边，每侧三枚独立透镜，下方进气口内设横向饰条。 |

## 轮毂与制动

![八款车的前轮特写，可比较轮辐截面、轮心和卡钳](previews/sports-wheels.png)

下表按特写从左到右、从上到下排列。轮辐的分叉位置、宽度和弧度随车型变化。轮胎、轮圈和打孔盘一起滚动，卡钳固定在转向节上，随前轮转向。

| 车型与造型参考 | 轮圈与轮辐 | 卡钳配色 |
| --- | --- | --- |
| [宝马 M4](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-rims-wheels.html) | 亮黑双辐在外圈再次分叉，配蓝白轮心 | 红色，带三色斜纹 |
| [奔驰 AMG GT](https://xr793.org/wp-content/uploads/2023/10/2017-Mercedes-Benz-AMG-GT-R-Specs-AUS.pdf#page=5) | 五对向外张开的黑色轮辐，外缘抛光 | 石墨灰，白色 AMG 字样 |
| [保时捷 911 Carrera S](https://download.newsroom.porsche.com/dam/jcr%3A1bb7bc77-6925-4e3c-ab03-0fc6065260fb/PCNA19_0038_us.pdf.PDF#page=1) | 五对向外张开的银色轮辐，侧壁深灰 | 红底白字 |
| [日产 GT-R R35](https://usa.nissannews.com/en-US/releases/us-2017-nissan-gt-r-press-kit) | 十五辐，每组三根，中间直辐两侧各有一条斜辐 | 铜橙色 |
| [法拉利 458 Italia](https://bringatrailer.com/listing/2012-ferrari-458-italia-17/) | 五根宽银辐中段收窄，轮心为黄色 | 黄色，带金属饰线 |
| [兰博基尼 Aventador](https://bringatrailer.com/listing/lamborghini-dione-style-forged-wheels/) | Dione 风格，折角分叉围出多边形开口 | 亮绿色 |
| [迈凯伦 P1](https://bringatrailer.com/listing/wheels-156/) | 十根细辐，弧面从凹陷的轮心向外抬起 | 橙色 |
| [布加迪威龙](https://www.pistonheads.com/news/ph-buying-guides/bugatti-veyron-16-4--ph-used-buying-guide/43973) | 十二根抛光银辐，配封闭式中心盖 | 蓝色加长卡钳 |

[轮组脚本](../scripts/blender_sports_wheels.py)按实车前轮比例建模，配色包含选装风格。每车四轮共用同一套轮组和卡钳网格，按车型配置轮距和轮胎外径。实车前后轮的尺寸差异、轮心徽章和卡钳字样做了简化。

## 车尾与尾灯

![八款跑车的正后方视图，按车库顺序排列](previews/sports-tail.png)

尾灯的发光部分沿用游戏的 `Brake` 材质，踩刹车或拉手刹时会一起变亮。[车尾脚本](../scripts/blender_sports_rear.py)将灯罩、发光带和反光件分开建模。车标、格栅和灯内元件按游戏模型的显示尺寸简化。

| 车型与造型参考 | 灯组与车尾细节 |
| --- | --- |
| [宝马 M4](https://www.press.bmwgroup.com/united-kingdom/article/attachment/T0327319EN_GB/507390#page=9) | 后备厢边缘微微上翘，熏黑灯罩沿后翼子板转折，三条红色灯带在外侧回钩。后杠两侧保留斜纹和竖向反光条，扩散器的梯形开口各包住一对深色尾管。 |
| [奔驰 AMG GT](https://media.mbusa.com/news/2020-mercedes-amg-gt-coupe) | 双红色导光带之间排列棱镜，黑色尾门下方有横向风口和白色车贴。两侧各有两个圆形排气口。 |
| [保时捷 911 Carrera S](https://newsroom.porsche.com/en/products/porsche-911-new-eigth-generation-992-timeless-machine-design-icon-world-premiere-los-angeles-2018-16522.html) | 细灯带横跨车尾，两端各加一层短灯带。后盖格栅中央保留竖向高位刹车灯。 |
| [日产 GT-R R35](https://usa.nissannews.com/en-US/releases/us-2017-nissan-gt-r-press-kit) | 四个独立圆灯座采用内小外大的灯环，内侧有分段反光面，下方是双侧风口和银色扩散器边缘。 |
| [法拉利 458 Italia](https://iacpfa.org/wp-content/uploads/2020/12/458-Italia-Carrozzeria-Sacglietti-Jan-2011.pdf#page=8) | 圆灯嵌在两侧后肩，中央有细刹车灯。分开的网格风口下方保留中置三出排气。 |
| [兰博基尼 Aventador](https://www.allcarcentral.com/Lamborghini_pdf/lamborghini_aventador_lp_700-4_2012.pdf#page=9) | 每侧三组 Y 形灯沿斜面排列，六边形排气框内有四个管口。 |
| [迈凯伦 P1](https://www.topgear.com/car-news/how-design-a-mclaren-p1) | 细灯带绕过两侧网格，向下收进扩散器上沿。中央高位排气口带圆角和金属翻边。 |
| [布加迪威龙](https://rmsothebys.com/auctions/ny23/lots/r0012-2006-bugatti-veyron-164/) | 两对带金属边框的圆灯分列横向格栅两侧，中央保留 EB 徽标和低位梯形排气口。 |

![八款车的斜后方视图](previews/sports-rear.png)

## 侧面和尾翼

前两排展示四款经典跑车，后两排展示四款中置超跑。正侧面使用同一比例，方便比较车顶弧线、车窗和尾翼高度。

![八款车的同尺度正侧面](previews/sports-profile.png)

| 车型与造型参考 | 模型细节 | 驾驶建议 |
| --- | --- | --- |
| [宝马 M4](https://www.netcarshow.com/bmw/2021-m4_coupe_competition/) | 素灰车身、黑顶和深色玻璃。前轮后方有三片斜向风口，黑色侧裙沿长车门向后轮上扬 | 后驱，轻点手刹带出车尾，反打控制漂移角度。 |
| [奔驰 AMG GT](https://www.netcarshow.com/mercedes-benz/2021-amg_gt_black_series/) | 长车头、后移座舱、双层尾翼和四出圆形排气 | 后驱，直道提速快。过弯后逐渐加大油门。 |
| 保时捷 911 Carrera S | 弧形溜背、后轮拱隆起、天鹅颈尾翼和贯穿式尾灯 | 后驱，轴距短、制动强，连续弯道小幅转向即可。 |
| [日产 GT-R R35](https://www.netcarshow.com/nissan/2017-gt-r/) | [橄榄绿改装版](vehicle-dimensions.md)采用短后侧窗、高位尾翼和四圆尾灯 | 四驱，出弯抓地力强，进急弯前要提早制动。 |
| [法拉利 458 Italia](https://www.netcarshow.com/ferrari/2011-458_italia/) | 上扬的门板曲面、玻璃引擎盖、圆形尾灯和中置三出排气 | 后驱，转向轻快。入弯收油，轻点油门让车尾滑出。 |
| [兰博基尼 Aventador](https://www.netcarshow.com/lamborghini/2012-aventador_lp700-4/) | 楔形侧影、三角进气道、后盖百叶和 Y 形尾灯 | 四驱，出弯抓地稳定。车身较宽，过窄弯时与护栏保持距离。 |
| [迈凯伦 P1](https://www.netcarshow.com/mclaren/2014-p1/) | 弧形侧风道、高位尾翼和环绕式尾灯 | 后驱，制动强、变向快。驶出铺装路面时减速明显。 |
| [布加迪威龙](https://www.planetcarsz.com/carros/2004-bugatti-veyron-eb-164) | 弧形双色分界、双进气顶罩和低位扰流板 | 四驱，直道加速强。提前刹车，避免急弯推头。 |

M4、AMG GT 和 911 Carrera S 的固定大尾翼是游戏里的外观改装，分别参考 [M4 GT4](https://de.motorsport.com/gt/news/bmw-m4-gt4-g82-2023-technische-daten-und-highlights-22061803/10324210/)、[AMG GT Black Series](https://www.netcarshow.com/mercedes-benz/2021-amg_gt_black_series/) 和 [911 GT3](https://newsroom.porsche.com/en_US/2021/products/porsche-911-gt3-technical-fine-tuning-performance-enhancement-24117.html)。这些改装保留原有车型名称和操控参数。

普通版 M4 的[车身和前脸](../scripts/blender_m4.py)按灰色改装车的参考图制作，可查看[正面预览](previews/m4/nose.png)和[侧面预览](previews/m4/profile.png)。尾标使用 M4 CS 字样，游戏内仍按宝马 M4 的数据驾驶。

八款车使用简化的三维车身，动力和操控按游戏平衡设定。常规极速从宝马 M4 的 290 km/h 到布加迪威龙的 407 km/h，支持六挡变速、涂装、刹车灯、氮气尾焰和历史回放。

## 离线生成

[跑车脚本](../scripts/blender_sports_cars.py)和[超跑脚本](../scripts/blender_supercars.py)与游戏共用[尺寸、车漆和排气位置](../src/content/sports.json)。[车头脚本](../scripts/blender_sports_front.py)生成前灯和保险杠进气口。[机盖脚本](../scripts/blender_bonnet.py)为 M4、AMG GT、GT-R 和 P1 切出[下凹风道](previews/sports-hoods.png)。前四款车的翼面、支架和端板由[尾翼脚本](../scripts/blender_sports_aero.py)生成。在项目根目录运行以下命令，可重新生成 [Blender 工程](../assets/blender/sports.blend)、[模型和车库缩略图](../public/sports/)以及本页的六张预览图。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --sports
```

只检查轮毂和卡钳时，在命令末尾加上 `--draft --wheels-only`。检查车头时使用 `--draft --nose-only`，检查车尾时使用 `--draft --tail-only`。预览图和临时模型会输出到 `/tmp/sports-draft/`，保留正式资源。

已有全套预览图时，可在正式导出命令末尾加上 `--only veyron`，只更新威龙的模型、缩略图和预览图中的对应位置。Blender 工程仍包含八款车。
