# 苍岩山口 · 山地越野

在主菜单点击「选择玩法 → 山地越野」，打开底部的「选择车辆」。沿碎石山道和成对的橙旗向北行驶，在离营地约 945 米的山口穿过高旗。到达后仪表显示「已登顶」，仍可继续驾驶。按 R 返回营地，保留本次里程与登顶状态。重新出发会清空两项记录。

| 营地与第一处浅滩 | 山口气象塔 |
| --- | --- |
| ![营地木屋、车辙与路旗](previews/granite-camp.png) | ![雪线之上的高旗和风向袋](previews/granite-crest.png) |

![半山溪谷的云杉林、碎岩滩和路肩](previews/granite-gorge.png)

| 营地前的浅泥坑与车辙 | 第一处浅滩上游的绕石水流 |
| --- | --- |
| ![浅坑积水与路面碎石](previews/granite-ruts.png) | ![河床卵石与碎浪](previews/granite-stream.png) |

从营地沿橙旗出发，左侧约 8 米处有第一个积水坑，接下来两处分别靠右、靠左。沿途有 23 处泥坑，其中 4 处地势能留住积水。车轮会沿凹槽下沉，驶过湿泥时会甩起泥点。

以上图片使用地图网格和植被位置在 Blender 中离线渲染。光照、阴影、水面和路面材质与游戏内有差异。营地木屋与气象塔用于辨认方向，靠近镜头时会淡出。

## 低速观察越障

从营地出发，按 **L** 切入低速挡，按一次 **C** 切到右侧观轮。向右稍靠，让右前轮对准约 12 米处的石块，继续直行到约 20 米处的斜倒木。观察前轮爬升、车身侧倾，再看后轮压上倒木时前悬挂如何回弹。按 **R** 回营地会保留挡位和视角，方便换条线再试。

![IBEX 4X4 右前轮压上斜倒木](previews/ibex-log.png)

上图使用 IBEX 4X4 的离线悬挂计算结果和 Blender 静态渲染，光照和地表材质与游戏内有差异。

- **L** 或屏幕上的低速挡按钮可切换挡位。低速挡前进、倒车均约为 9 km/h，氮气暂时停用。
- **按住鼠标中键拖动**，左右拖动可绕车旋转 360°，上下拖动可调整俯仰。松开后保留相对车身的观察角度，行驶中也能使用。滚轮向上拉近、向下拉远。按 **回车（Enter）** 恢复原来的角度和距离。
- 在预设视角下，**C** 在跟随、右侧观轮、左侧观轮和低位视角之间循环。
- 山路两侧交错分布着 24 块可碾过的石头和 10 根倒木，沿中线可绕行。小石阶和倒木可直接攀爬，大岩块会在撞击后碎裂。
- 溪流与山路交汇形成 5 处浅滩。涉水时仪表会显示水深，车辆阻力增大，后轮会扬起水花。

## 撞碎大石头

苍岩山口按 **G** 到巨石阵，或在野外对准大岩石开过去。芦湾泥地从起点向左前方约 18 米就能找到第一块。低速挡也能撞碎岩石，碰撞会让车辆稍微减速。保持油门，前后轮会依次压上高低不一的石块。按 **C** 可以从侧面观察。

| 撞击前 | 碎块飞散 | 断石落地 |
| --- | --- | --- |
| ![芦湾泥地路边的岩石](previews/rock-intact.png) | ![撞击时碎片飞起](previews/rock-chips.png) | ![车轮可以碾过的碎石堆](previews/rock-settled.png) |

撞击后，17 块断石和 10 块小碎石会沿撞击方向不均匀地散开。轮胎压到石块时，较大的岩板会缓慢挪动，小块更容易被推向侧面、翻滚或撞到旁边的碎石。泥地比山路更容易让石块停下。按 **R** 回营地会保留碎石的位置和朝向，重新出发会恢复整块岩石。

| 前轮压上 | 后轮经过 |
| --- | --- |
| ![右前轮抬起，压上岩板](previews/rock-on.png) | ![右后轮碾过，石块向前移动](previews/rock-rear.png) |
| 碾压前 | 车辆驶离后 |
| ![芦湾泥地的碎石原位](previews/rock-before.png) | ![碎石重新停稳的位置](previews/rock-after.png) |

这四张图使用芦湾泥地同一机位、同一组碎石和 Scorpion 的悬挂数据，在 Blender 中离线渲染。可对比岩板左侧和后方的小块。上排与下排均按低速挡每秒 2.5 米计算。光照和地表材质与游戏内有差异。

[Blender 工程](../art/rock-fragments.blend)包含楔形石、岩板、厚岩块和薄石片。在项目根目录运行 `nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-rock-fragments.py` 可重新生成工程和[四组网格](../src/render/generated/rock-fragments.json)。轮胎使用随石块姿态更新的近似接触面，空中短暂飞散的石屑仅用于显示。

## 营地东侧的攀爬挑战

[六款攀爬车的 Blender 六视角图册](previews/crawlers.html)

![上排从左至右为 SCORPION、RAPTOR、GECKO，下排为 BEHEMOTH、COBRA、WILDCAT](previews/crawlers.png)

按 **G** 依次前往巨石阵、红泥陡坡、花岗岩壁的起点，自动切入低速挡。也可以从营地往东开约 30、48 或 66 米，再向北进入对应路线。依次穿过六道同色旗门才算完成，首道距起点 6 米，末道距起点 66 米。按 **R** 回营地保留已完成的挑战，重新出发会清空记录。

- **Z / X** 分别切换前、后差速锁。单轮悬空或陷入泥地时，锁止能让同轴另一轮继续驱动，转弯半径会增大。BEHEMOTH 的中轴和后轴由 X 一起控制。
- **T** 让六款攀爬车在四轮反向、蟹行、前轮转向之间切换。反向转向方便掉头，蟹行可以保持车头朝向斜移。车速从 4 m/s 升至 16 m/s 时后轮转角逐渐减小。
- **H** 在车速不超过 10 km/h 时自动选择前方水平距离 26 米内的旗杆或岩石，挂钩后切入低速挡并收绳。再按 H、踩刹车或退出低速挡可松钩，靠近锚点时也会自动释放。绞盘用于自救，不支持手动瞄准或拖曳其他车辆。
- **C** 切到侧面，结合仪表上的毫米读数观察车轮压缩和下垂。六轮车的中轴也会独立采样地面高度。

## 选择车辆

苍岩山口和芦湾泥地共用 28 款越野车。下表列出游戏内的悬挂调校，车库中的行程为压缩与下垂之和。

**福特烈马 R #2069** 位于白顶烈马后面。沿用照片中的配色和 2069 号赛车图案，参考 [MJX H12P 商品图集](https://hobbiesdirect.com.au/products/mjx-rc-hyper-go-ford-bronco-r-baja1000-rc-rock-crawler-electric-brushless-112-scale-rtr-h12p-60751)调整车壳比例。用[正侧面](https://cdn.hobbiesdirect.com.au/fit-in/900x600/products/139966/MJX-H12P.jpg)的轮心距离对齐车顶、轮拱和侧面迷彩，按[正面](https://cdn.hobbiesdirect.com.au/fit-in/900x600/products/139968/MJX-H12P.jpg)制作双排灯组和蓝色拖钩，按[后侧](https://cdn.hobbiesdirect.com.au/fit-in/900x600/products/139965/MJX-H12P.jpg)重建管架。备胎保留照片里的红色防脱圈。在「360° 车辆欣赏」中搜索 `2069` 可查看[车顶正俯视图](../public/showroom/broncor-overhead.webp)，另附[斜俯视图](../public/showroom/broncor-t.webp)。车身尺寸、动力与悬挂采用游戏调校。

**Jeep 牧马人 318** 排在红色四门版后面。这台双门车保留开放式轮拱，[车头](previews/wrangler318-nose.png)采用一体斜眉、内嵌圆灯和短钢杠，前转向灯位于格栅两侧。[后舱](previews/wrangler318-cargo.png)底层是抽屉，上层放装备箱和工具卷，侧梯旁挂有千斤顶和折叠铲。[车顶货网](previews/wrangler318-roof.png)下装着卷垫、帆布包、工具箱和红色急救箱，备胎上方还挂着折叠自行车。在「360° 车辆欣赏」中搜索 `318` 可对照三张改装模型照片。

| 车头和绞盘 | 长轴车身和升高悬挂 | 备胎和随车装备 |
| --- | --- | --- |
| ![前侧](previews/wrangler318-front.png) | ![侧面](previews/wrangler318-side.png) | ![后侧](previews/wrangler318-rear.png) |


| 奔驰大 G · AMG G 63 | 路虎卫士 110 | 丰田兰德酷路泽 LC 300 |
| --- | --- | --- |
| ![深灰色大 G、圆形日行灯与直瀑格栅](../public/offroad/g63.png) | ![带涉水喉和装备箱的卫士](../public/offroad/defender.png) | ![珠白色兰德酷路泽与横条格栅](../public/offroad/landcruiser.png) |

| Jeep 牧马人 Rubicon | 福特烈马 Heritage | 铃木吉姆尼 |
| --- | --- | --- |
| ![红色四门牧马人](../public/offroad/wrangler.png) | ![蓝白双色双门烈马](../public/offroad/bronco.png) | ![带车顶行李架的吉姆尼](../public/offroad/jimny.png) |

![六款越野车的前脸，按上表顺序排列](previews/offroad-six-front.png)

外观参考了厂商资料，轮胎尺寸和轮拱间隙按游戏内的悬挂行程调整。上排可对比[大 G 的直瀑式中网](https://media.mercedes-benz.com/en/article/774b6e06-c667-48b3-b04b-050bdd11cdae)、[卫士的悬浮式车顶和高位侧窗](https://croatia.landrover.com/uploads/Land-Rover-Defender-Brochure.pdf#page=10)、[兰德酷路泽的高位格栅和内凹机盖](https://global.toyota/en/mobility/toyota-brand/toyota-design/landcruiser/)。下排可对比[牧马人的独立前翼子板](https://www.jeep.com/content/dam/cross-regional/asean/jeep/common/brochure/E-Brochure-Jeep-Wrangler.pdf#page=1)、[烈马 Heritage 的白色中网和红色字标](https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2024/order-guides/2024_Ford_Bronco_Order_Guide.pdf#page=36)、[吉姆尼的五孔格栅和圆灯](https://www.globalsuzuki.com/automobile/lineup/jimny/)。

![正面和尾部逐车对照，从左到右为大 G、卫士、兰德酷路泽、牧马人、烈马和吉姆尼](previews/offroad-six-faces.png)

从正面看，大 G 的机盖中央隆起，卫士的深色灯框向翼子板收拢，兰德酷路泽的机盖中段下凹。牧马人和吉姆尼的格栅各有七个和五个竖向凹槽，烈马的双排通风孔沿白色格栅横向排列。

从后面看，兰德酷路泽的牌照嵌在尾门内，牧马人和烈马的牌照移到后杠左侧。吉姆尼保留后杠内的低位灯组，卫士的方形尾灯嵌在黑色饰板内，大 G 的备胎罩下方有独立锁扣。

![六款车的同尺度侧视图](previews/offroad-six-profile.png)

下表为游戏内静止模型的外廓尺寸，含备胎、行李架等附件。轮圈直径按胎圈座计算，外缘略大。轮圈链接指向相应的厂商资料。

| 车型 | 模型全长 × 全高 | 轮圈 | 灯组细节 |
| --- | --- | --- | --- |
| 大 G | 4.91 × 1.97 m | [22 英寸交叉辐条](https://www.mbusa.com/en/inventory/mercedes-benz-of-tysons-corner/80215/G/suv/G63W4/W1NWH5AB4TX066880) | 环形日行灯、横向灯眉、低位双层尾灯 |
| 卫士 110 | 5.05 × 2.08 m | [20 英寸深灰五辐](https://croatia.landrover.com/uploads/Land-Rover-Defender-Brochure.pdf#page=92) | 半圆光带、独立角灯、圆角方形尾灯 |
| 兰德酷路泽 | 5.02 × 1.96 m | [20 英寸双色双辐](https://www.toyota.com.au/-/media/toyota/main-site/vehicle-hubs/lc300/files/20260924-lc300_spec_table_gto010157.pdf#page=2) | 三透镜前灯、折线日行灯、环绕式尾灯 |
| 牧马人 | 4.91 × 1.93 m | [17 英寸防脱圈造型](https://www.jeep.com/wrangler/specs.rubicon.html) | 分层圆灯、翼子板灯、X 形尾灯 |
| 烈马 | 4.50 × 1.94 m | [17 英寸白色轮盘](https://www.fromtheroad.ford.com/content/dam/fordmediasite/us/en/library/2024/order-guides/2024_Ford_Bronco_Order_Guide.pdf#page=44) | 横向光带、上下双透镜、竖置尾灯 |
| 吉姆尼 | 3.81 × 1.90 m | [15 英寸五辐](https://www.suzuki.com.au/vehicles/4x4/jimny/specifications/) | 圆形反光碗、琥珀色转向灯、分格尾灯 |

![轮圈及前灯特写](previews/offroad-six-details.png)

![六款越野车的车尾，上排为大 G、卫士、兰德酷路泽，下排为牧马人、烈马、吉姆尼](previews/offroad-six-rear.png)

在「360° 车辆欣赏」中转到车尾，可以对比大 G 的金属包边备胎罩、卫士右侧的车顶梯、兰德酷路泽延伸至后翼子板的尾灯。按住鼠标中键转到侧面，可查看牧马人的防脱圈、烈马的白色轮盘和吉姆尼的五辐轮圈。大 G 的四个排气口位于后轮前方，加速火焰从两侧排出。

![从左至右为 ORYX RS、AERO X 和 RIDGE D4](previews/offroad-touring.png)

| 车型 | 轴距 | 压缩 / 下垂 | 适用路况 |
| --- | ---: | ---: | --- |
| 奔驰大 G | 2.89 m | 156 / 202 mm | 加速快、悬挂偏硬，适合碎石直道冲坡 |
| 路虎卫士 110 | 3.022 m | 214 / 267 mm | 长行程悬挂，适合跨沟和翻越倒木 |
| 丰田兰德酷路泽 | 2.85 m | 178 / 226 mm | 回弹沉稳，适合长坡和起伏路面 |
| Jeep 牧马人 | 3.01 m | 205 / 278 mm | 四门长轴，适合低速攀岩和跨越深沟 |
| Jeep 牧马人 318 | 2.95 m | 248 / 328 mm | 双门长轴，前后整体桥，适合低速跨沟 |
| 福特烈马 | 2.55 m | 191 / 238 mm | 宽轮距，加速快，适合起伏的碎石路 |
| 福特烈马 R #2069 | 3.00 m | 215 / 295 mm | 宽轮距和长行程悬挂，适合连续起伏的沙地 |
| 铃木吉姆尼 | 2.25 m | 148 / 209 mm | 车身窄、转向快，适合绕石和急弯 |
| ORYX RS | 2.534 m | 142 / 183 mm | 轻量越野轿跑，适合碎石发夹弯 |
| AERO X | 2.928 m | 146 / 190 mm | 溜背 SUV，适合高速穿越缓坡 |
| RIDGE D4 | 3.25 m | 187 / 249 mm | 双排皮卡，适合低速通过沟坎 |
| IBEX 4X4 | 2.54 m | 170 / 225 mm | 短轴距，适合低速攀爬和急弯 |
| BISON TT | 3.22 m | 240 / 300 mm | 长轴距与柔软弹簧，适合连续起伏 |
| LYNX XR | 2.58 m | 230 / 270 mm | 低重心与宽轮距，适合斜坡横切 |
| FENNEC RX | 2.93 m | 266 / 316 mm | 长轴沙漠 UTV，适合连续起伏和高速碎石路 |
| MANTIS RC | 2.43 m | 240 / 325 mm | 短轴攀爬 UTV，适合低速岩坡和狭窄回头弯 |
| VIPER SX | 2.61 m | 190 / 235 mm | 低顶竞速 UTV，适合急加速和连续变线 |
| SCORPION X | 2.91 m | 330 / 390 mm | 宽轮距岩石攀爬，适合交叉轴障碍 |
| RAPTOR V8 | 3.10 m | 296 / 361 mm | 外露 V8，适合冲上陡坡 |
| GECKO 4X4 | 2.172 m | 213 / 293 mm | 单座短轴，适合狭窄石缝 |
| BEHEMOTH 6X6 | 3.828 m | 237 / 309 mm | 三轴六驱，轴距按最前至最后一轴计算 |
| COBRA RC | 2.784 m | 365 / 417 mm | 长行程竞技攀爬，适合高低错落的岩石 |
| WPL D14 铃木 Carry | 1.900 m | 118 / 135 mm | 四驱平头轻卡，后整体桥，适合狭窄小路 |
| Traxxas UDR Unlimited Desert Racer | 3.150 m | 196 / 299 mm | 橙黑 FOX 沙漠赛车，前独立悬挂、后整体桥，适合高速通过起伏路面 |
| FMS 丰田 FJ45 | 3.024 m | 118 / 164 mm | 绿白长货斗皮卡，前后整体桥，适合低速穿越 |
| 美嘉欣 MJX H12Y+ | 2.784 m | 246 / 327 mm | 四驱电动攀爬车，低速扭矩大，适合岩石路面 |
| WILDCAT XT | 2.878 m | 259 / 329 mm | 双座探险 UTV，适合长途穿越 |
| TITAN MT | 3.56 m | 385 / 450 mm | 大脚车，适合跨越乱石与沟坎 |
| ATLAS 110 | 2.95 m | 155 / 205 mm | 长轴远征车，回弹沉稳，适合慢速长坡 |
| STRATA S | 2.92 m | 135 / 195 mm | 低顶运动 SUV，适合较平整的快速山路 |

### 双座管架越野车（UTV）

LYNX XR 和下面三款车都采用并排双座、开放式防滚架和独立悬挂。在「山地越野 → 选择车辆」里，三款车紧跟 LYNX XR。

| [FENNEC RX](../public/offroad/fennec.png) | [MANTIS RC](previews/mantis-angle.png) | [VIPER SX](../public/offroad/viper.png) |
| --- | --- | --- |
| ![27 号沙漠车](../public/offroad/fennec.png) | ![青绿色攀爬车](../public/offroad/mantis.png) | ![93 号竞速车](../public/offroad/viper.png) |
| 弧形顶架、黄色摆臂、低置货台 | 琥珀色顶灯、绞盘、管架半门 | 下探式尖鼻、上扬后翼子板 |

[同尺度侧视图](previews/trail-profiles.png)上排为 GECKO 4X4 和 FENNEC RX，下排为 VIPER SX 和 WILDCAT XT。图中使用原厂配色。

[前脸和斜前方](previews/vehicle-body.html) · [车轮和侧面](previews/vehicle-wheels.html) · [追车视角](previews/vehicle-chase.html)

离线图册收录了其中 18 款车型。在「360° 车辆欣赏」中可以按品牌查找或直接搜索全部 28 款越野车。

## 姿态与接地

TITAN 的轮胎直径 1.68 米，宽 1.06 米。接地计算会检查两侧胎肩。低速转弯时后轮反向转动，车速从 4 m/s 升至 16 m/s 时逐渐回正。桥壳沿左右轮毂连线倾斜，差速器、传动轴和四连杆随之移动。

[悬挂计算](../src/simulation/suspension.ts)在每个物理步长内采样四个或六个轮位，使用地形网格对应的三角形高度。轮胎可沿竖直方向压缩和下垂。各轮的弹簧和阻尼力共同影响车身升降、俯仰和侧倾。伸张阻尼大于压缩阻尼，接近压缩极限时缓冲块逐渐介入。全轮离地后停止驱动和转向，直到车轮重新着地。

这是简化的车辆模型。轮胎沿竖向取样，摆臂和避震器按连接点运动，未模拟多连杆几何约束、轮胎形变或翻车。山路两侧的松树和橙旗只作视觉引导。

## Blender 资产

[苍岩山口场景组件](../art/granite-pass.blend) · [地图建模脚本](../scripts/blender-granite-pass.py)

在项目根目录执行以下命令可重新生成木屋、气象塔、旗帜、崖壁、碎岩和草丛。脚本会覆盖场景组件工程与 `src/render/generated/granite.json`。

```sh
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-granite-pass.py
```

[山体工程](../art/granite-relief.blend) · [山脊和沟谷生成脚本](../scripts/blender-granite-relief.py)

路外山坡使用宽 384 米、采样间距 3 米的循环高度图。地表网格与车轮接地共用这份数据。山体高度图在主路、浅滩和攀爬区淡出，主路另有局部起伏。叠加在坡面上的岩片和碎石堆仅用于表现岩层，可撞碎的大岩石和撞击产生的石块另有碰撞与支撑计算。

如需手工调整山形，在 Blender 中沿 Z 轴雕刻，保留顶点顺序和网格尺寸。最末一行和一列重复显示起始边界，导出时会忽略。保存后运行以下命令更新 `src/simulation/granite-relief.json`。

```sh
nice -n 15 blender -b art/granite-relief.blend -t 1 --python-exit-code 1 -P scripts/blender-granite-relief.py -- --export
```

### 车辙、泥坑与溪水

[Blender 路面和水纹工程](../art/granite-water.blend) · [生成脚本](../scripts/blender-granite-water.py)

主路附近的地形以 0.5 米为间距细分，车轮与可见地面按同一条对角线插值。泥坑位置和尺寸见 [trail-wear.ts](../src/simulation/trail-wear.ts)。积水高度低于坑边最低点，碎石与河床卵石共用一个模型，低画质下数量减半。溪面按河床深度调整透明度，碎浪沿岩石下游延伸。

在项目根目录运行以下命令会重新生成工程、`src/simulation/granite-wear.json` 和 `public/scenery/granite-current.png`。如需保留手工修改，请先另存工程。

```sh
nice -n 15 blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-granite-water.py
```

### 越野车

[可编辑模型](../assets/blender/offroad.blend) · [建模脚本](../scripts/blender-offroad.py)

用 Blender 5.2.3 在项目根目录执行以下命令，会覆盖 24 款模型、静态预览和车库缩略图。

```sh
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py
```

只更新部分车型时，在命令末尾添加以下参数之一。脚本只生成对应的 GLB 和车库缩略图，保留其他车型和现有 Blender 模型库。

- `-- --wagons` 更新[奔驰大 G、路虎卫士 110 和丰田兰德酷路泽](../scripts/blender_wagons.py)。
- `-- --hardtops` 更新[牧马人、烈马和吉姆尼](../scripts/blender_hardtops.py)。
- `-- --broncor` 只更新[福特烈马 R #2069](../scripts/blender_broncor.py)和车库缩略图，追加 `--views` 生成展厅中的四张模型图和一张斜俯视图。
- `-- --wrangler318` 只更新[牧马人 318](../scripts/blender_wrangler318.py)，追加 `--views` 可同时更新前侧、正面、侧面、后侧、后舱和车顶特写六张预览图。
- `-- --six-suvs` 更新这六款车的模型、车库缩略图、正面与尾部对照图、斜视图、侧视图和局部特写。[车身曲面](../scripts/blender_4x4_panels.py)、[轮圈样式](../scripts/blender_4x4_wheels.py)和[灯组光学件](../scripts/blender_4x4_lights.py)按车型生成。

如只修改一辆车，可在 `--wagons` 或 `--hardtops` 后追加 `--only` 和车型编号。例如 `-- --hardtops --only jimny` 仅更新吉姆尼的 GLB 和缩略图。

六款攀爬车使用[独立建模脚本](../scripts/blender_crawlers.py)。在命令末尾加 `-- --crawlers --skip-gallery` 可只更新六款车的 GLB 和完整模型库。

三款运动 UTV 共用[管架与车身建模脚本](../scripts/blender_utv.py)。在命令末尾加 `-- --utvs --skip-gallery` 可更新这三款车的 GLB 和完整模型库，跳过渲染并保留其他车的 GLB。单独更新缩略图和多视角图册可参照[离线预览说明](vehicle-appearance.md)。

[尺寸和悬挂参数](../src/content/offroad.json)以米为单位。GLB 车头朝 −Z，Y 轴向上。每款车共用一份轮胎网格，轮毂按左前、右前、左后、右后排列，六轮车最后追加左中、右中。Blender 中的静态悬挂用于预览，[游戏渲染器](../src/render/offroader.ts)按轮毂的位置绘制动态避震器、弹簧和摆臂。运行时仅加载所选车型的 GLB。
