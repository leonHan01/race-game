# 77 款汽车的车尾细节

[全部车型的尾灯检查图](previews/rear-fleet.png) · [八款跑车正后方渲染](previews/sports-tail.png) · [车辆模型与离线预览](vehicle-appearance.md) · [另列的 13 款 GT3](gt3.md)

检查图由模型三角面离线投影生成，每行五辆。图位按行、列从 1 开始计数，譬如 4-5 对应第四行第五辆 M4。红色标出刹车材质，灰度用于辨认表面和遮挡。各车独立取景，不比较车身绝对尺寸。检查图省略涂装、动态悬架和特效，程序生成车仅显示车身。

参考列链接到本轮检索的车辆照片、车型图库、车展报道或设计资料。网上检索主要依据图片说明、拍摄角度和网页内容，未逐张核验高清原片。标为类比的车型只参考对应部件，部分资料含改装件。概念图、展车和相关车型不能证明量产规格。没有将外部图像导入游戏。

同一车身的多套涂装计一次。64 个 GLB 按节点统计网格实例，13 款经典车按玩家版车身和四轮合计。均不含驾驶员和动态特效。

| 分组 | 款数 | 原三角面 | 现三角面 | 增加 |
| --- | ---: | ---: | ---: | ---: |
| 跑车 | 8 | 591,605 | 614,181 | +22,576 |
| 特别版与概念车 | 18 | 1,060,170 | 1,176,316 | +116,146 |
| 奥迪 | 2 | 330,575 | 333,011 | +2,436 |
| 电车 | 4 | 577,711 | 584,761 | +7,050 |
| 原创赛车 | 8 | 564,682 | 578,862 | +14,180 |
| 越野车 | 24 | 2,407,322 | 2,496,074 | +88,752 |
| 经典车 | 13 | 218,218 | 234,374 | +16,156 |
| 合计 | 77 | 5,750,283 | 6,017,579 | +267,296 |

64 个 GLB 合计增加 5.52 MiB。跑车单文件仍限 1,536 KiB，原创赛车从 1,280 调至 1,344 KiB，KITE 仍限 1,024 KiB。经典车玩家版三角面上限从 18,000 调至 19,000，对手仍限 4,800。

[灯组检测](../tests/vehicle-detail.test.ts)按毫米比对左右外侧刹车灯顶点，检查追车视角的遮挡。八款跑车另测正后方与左右斜后方。[扩散器检测](../tests/editions.test.ts)从正后方向 11 款车的双通道各投射 24 条射线，检查车漆穿透。

## 跑车

沿用用户提供的 M4 宽体和 AMG 安全车外观。尾灯截面按实际宽度放样，圆灯在刚性灯座上成形。底板凹槽和回折边随排气口位置变化。

| 图位 | 车型 | 本轮调整 | 参考 | 原三角面 | 现三角面 | 增加 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 4-5 | 宝马 M4 | 加密三道回钩过弯处，平滑熏黑灯罩，补倒车灯和下沿反光面 | 图库 [BMW M4 CS G82](https://www.roadandtrack.com/photos/g60722665/2025-bmw-m4-cs-image-gallery/) | 76,909 | 80,885 | +3,976 |
| 5-1 | 奔驰 AMG GT | 下光导延伸至后翼子板接口，灯腔下方增加弧形亮边 | 图库 [Mercedes AMG GT Black Series](https://www.alfaromeoofgreenwich.com/used-vehicle-2021-mercedes-benz-amg-gt-black-series-c-5638/) | 76,528 | 78,976 | +2,448 |
| 5-2 | 保时捷 911 Carrera S | 贯穿灯下增加成排暗红切面，浅扩散器折边沿外角上收 | 图库 [Porsche 911 Carrera S 992](https://www.autoevolution.com/cars/porsche-911-carrera-s-2019.html) | 72,345 | 74,585 | +2,240 |
| 5-3 | 日产 GT-R R35 | 双圆灯增加内环和反光碗，保留四出排气之间的窄亮边 | 图库 [Nissan GT-R R35](https://www.maperformance.com/products/verus-engineering-rear-diffuser-strakes-2007-nissan-gt-r-ver-a0090a) | 79,404 | 82,340 | +2,936 |
| 5-4 | 法拉利 458 Italia | 红色外环下增加金属内圈，底部三出排气两侧分流 | 图库 [Ferrari 458 Italia](https://www.carswp.com/images-ferrari-458-italia-2009-89275) | 72,365 | 74,981 | +2,616 |
| 5-5 | 兰博基尼 Aventador | 三组 Y 形分叉间加入遮光片，扩散器中部为六边形排气留空 | 图库 [Lamborghini Aventador LP700](https://www.autoscout24.ch/de/d/lamborghini-aventador-lp700-4-coupe-e-gear-20142366) | 69,465 | 71,401 | +1,936 |
| 6-1 | 迈凯伦 P1 | 细化弧形灯带上沿护框，保留灯座安装面和高位排气 | 图库 [McLaren P1](https://www.motor1.com/news/436104/mclaren-p1-owner-reveals-charger-cost/) | 71,080 | 73,544 | +2,464 |
| 6-2 | 布加迪 威龙 | 双圆灯亮圈增加多阶卷边与凸面光环，校准反光面深度 | 图库 [Bugatti Veyron 16.4](https://luxurypulse.com/sales/show/3950-bugatti-veyron-16-4) | 73,509 | 77,469 | +3,960 |

## 特别版与概念车

按车尾宽度和离地高度分别设置扩散器开口、拱高和横向位置。概念车分开设计灯罩，保留每套涂装和原有车型名。

| 图位 | 车型 | 本轮调整 | 参考 | 原三角面 | 现三角面 | 增加 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 8-1 | 小米 SU7 Ultra | 加深底板通道，五对导流筋避开尾部尺寸边界 | 图库 [Xiaomi SU7 Ultra](https://www.autocarindia.com/car-news/xiaomi-su7-ultra-revealed-with-over-1500hp-432307) | 123,362 | 124,770 | +1,408 |
| 8-2 | 丰田 AE86 | 分隔红白与琥珀色灯室，增加内嵌牌框和浅后裙 | 图库 [Toyota Trueno AE86](https://www.speedhunters.com/2009/08/guest_blog_terry_chui_gt_gt/) | 53,432 | 60,501 | +7,069 |
| 8-3 | 宝马 G82 M4 | 延用 G82 三道回钩，细化宽体后杠折面与中部导流槽 | 图库 [BMW M4 G82](https://www.3ddesign.jp/product_aero_G82M4.htm) | 62,696 | 66,672 | +3,976 |
| 8-4 | 兰博基尼 Huracán | 三组 Y 形灯加独立熏黑灯罩及下层菱形散热网 | 图库 [Lamborghini Huracan](https://slovakiaring.sk/sk/lamborghini-huracan) | 55,346 | 62,510 | +7,164 |
| 8-5 | 日产 GT-R R35 | 保留外大内小的四圆灯，增加分层反光圈和扩散器卷边 | 图库 [Nissan GTR R35 Nismo](https://www.icartea.com/wiki/nissan-gt-r-r35-why-it-still-rules-the-roads) | 66,900 | 69,836 | +2,936 |
| 9-1 | 迈凯伦 Senna | 细灯条沿散热网外缘上挑，高位排气下方加入双通道 | 图库 [McLaren Senna](https://www.broadarrowauctions.com/vehicles/am24_r141/2019-mclaren-senna) | 56,034 | 63,426 | +7,392 |
| 9-2 | 奥迪 A3 Sportback | 两侧增加内折灯腔棱镜和倒车段，尾门下方嵌牌照 | 图库 [Audi A3 Sportback 8Y](https://autoelegance.shop/en/products/paraurti-posteriore-adatto-per-a3-sline-8y-sportback-diffusore-nero-lucido) | 57,570 | 64,750 | +7,180 |
| 9-3 | 布加迪 Vision GT | 横向光带外端微收，双网格与中央 EB 标分开 | 展车 [Bugatti Vision Gran Turismo Frankfurt](https://www.topgear.com/car-news/frankfurt-motor-show/bugatti-vision-gran-turismo-and-itll-do-250mph) | 53,984 | 61,830 | +7,846 |
| 9-4 | 道奇 SRT Tomahawk X | 三条斜光带依次错位，保留较浅的双通道 | 概念图 [Tomahawk 系列](https://www.motortrend.com/news/1506-srt-tomahawk-vision-gran-turismo-revealed) | 53,462 | 60,110 | +6,648 |
| 9-5 | 阿斯顿·马丁 Valkyrie | 外角细灯沿轮拱上沿折返，双通道采用最高拱形出口 | 图库 [Aston Martin Valkyrie](https://rmsothebys.com/all-stories-videos/three-of-the-greatest-hybrid-hypercars-to-descend-on-dubai-but-which-is-king/) | 53,726 | 60,806 | +7,080 |
| 10-1 | 法拉利 VGT | 沿用项目命名，按参考图的 75 号保时捷图案采用单道水平光带 | 类比 [Porsche Vision GT](https://www.autoblog.com/features/porsche-vision-gran-turismo-vgt-video-game-1000-horsepower-electric) | 52,486 | 59,452 | +6,966 |
| 10-2 | 捷豹 Vision GT SV | 贯穿光带外端回卷，内侧深红衬底与外扩通道分层 | 设计资料 [Jaguar Vision GT SV design studio](https://hypebeast.com/2020/12/jaguar-vision-gran-turismo-sv-video-game-electric-hyper-car-design-interview-first-look) | 50,830 | 58,221 | +7,391 |
| 10-3 | 道奇 SRT Tomahawk GTS-R | 加长斜光带下缘，扩大扩散器开口并抬高拱顶 | 概念图 [Tomahawk 系列](https://newatlas.com/srt-tomahawk-vision-gt/37862/) | 52,818 | 59,542 | +6,724 |
| 10-4 | 雪佛兰 Corvette CX | 双层灯带在中部留窄缝，银色车身下方采用较浅导流槽 | 展车 [Corvette CX concept Monterey](https://www.autoweek.com/news/g65797134/concept-reveals-at-monterey-car-week/) | 52,710 | 59,988 | +7,278 |
| 10-5 | 保时捷 Mission X | 灯桥下增加深红底层和中央字标，出口贴合隆起的后翼子板 | 展车 [Porsche Mission X Munich](https://www.porsche-altoetting.de/de/events_2023_iaa_muenchen_de_alt.html) | 51,442 | 58,951 | +7,509 |
| 11-1 | 迈凯伦 Vision GT | 将外角短光带折向下方，双通道外移并抬高出口 | 类比 [McLaren Solus GT](https://www.core77.com/posts/125029/McLaren-Car-Designed-for-PlayStation-Game-Makes-Real-World-Debut) | 55,098 | 62,094 | +6,996 |
| 11-2 | 法拉利 Vision GT | 极薄灯条向下回折，分体灯罩沿肩部收口 | 展车 [Ferrari Vision GT](https://www.motoridilusso.com/ferrari-vision-gran-turismo-a-tu-per-tu-dal-vivo-con-la-show-car-per-gli-e-sports-del-cavallino/) | 52,632 | 59,732 | +7,100 |
| 11-3 | 雪佛兰 Corvette CX.R | 两道灯条上下间距增大，下方采用更高的双拱出口 | 原厂图 [Corvette CX.R concept Monterey](https://www.chevrolet.com/performance/corvette-concepts) | 55,642 | 63,125 | +7,483 |

## 奥迪

参考 C8 同代轿车和 Sportback 的灯条分段。灯片直接沿后围曲面放样，尾门折线和排气饰框保持分离。

| 图位 | 车型 | 本轮调整 | 参考 | 原三角面 | 现三角面 | 增加 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 4-3 | 奥迪 A6L | 六枚倾斜棱镜改用凸面截面，灯下冲压凹面避开镀铬饰条 | 类比 [Audi A6 C8](https://www.vehiclesizes.com/cars/audi/a6/a6-sedan-c8-2019/images/78100-rear-led-tail-lights-bumper-exhaust-outlets) | 161,474 | 162,828 | +1,354 |
| 4-4 | 奥迪 A7 Sportback | 十二枚扇形灯片逐渐改变长度，尾门折线过渡到下部饰条 | 图库 [Audi A7 C8](https://aerocarbonuk.com/products/bctxe-audi-a7-c8-dry-carbon-rear-diffuser) | 169,101 | 170,183 | +1,082 |

## 电车

中段灯条保持水平，靠近后翼子板时沿车身弯曲。底部采用封闭式后裙和内折边。

| 图位 | 车型 | 本轮调整 | 参考 | 原三角面 | 现三角面 | 增加 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 3-4 | 特斯拉 Model 3 | 调顺 C 形灯内缘的回转，后裙下缘向内卷 | 图库 [Tesla Model 3 Highland](https://www.greendrive-accessories.com/de/products/1511/-carbon-diffusor-dynotec-elementxR-fur-tesla-model-3-highland-2024.html) | 138,527 | 140,505 | +1,978 |
| 3-5 | 小米 SU7 | 加厚光环内侧十六枚斜棱镜，底部保留四对导流筋 | 图库 [Xiaomi SU7](https://www.headlightmag.com/2023-11-16-xiaomi-su7/) | 151,008 | 152,032 | +1,024 |
| 4-1 | 小鹏 G6 | 保持贯穿上沿水平，短下光带分段抬升到外侧端点 | 图库 [Xpeng G6](https://heycar.com/uk/reviews/xpeng/g6) | 138,427 | 140,341 | +1,914 |
| 4-2 | 理想 MEGA | 玻璃下方增加深红灯罩底层，宽后杠底部采用浅折边 | 图库 [Li Auto Mega](https://www.beniao-carsale.com/li-auto-mega-for-sale.html) | 149,749 | 151,883 | +2,134 |

## 原创赛车

以同类赛车的雨灯、散热叶片、灯座和护杠为局部参考，保留原创车型的外形。

| 图位 | 车型 | 本轮调整 | 参考 | 原三角面 | 现三角面 | 增加 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 6-3 | KITE F9 | 雨灯改成四排凸面透镜，七片底部导流板随尾底板抬升 | 类比 [Alfa Romeo C43](https://fr.motorsport.com/f1/news/visibilite-pluie-chantier-prioritaire-f1/10514190/) | 44,977 | 46,269 | +1,292 |
| 6-4 | CHISEL GT3 | 尾灯由双平行线改为折返轮廓，开口下方增加三层弧面百叶 | 类比 [BMW M6 GT3](https://www.whichcar.com.au/news/frankfurt-motor-show-bmw-m6-gt3-officially-revealed) | 79,344 | 80,576 | +1,232 |
| 6-5 | QUARTZ 4R | 上光导外端折回，三根短斜灯落在同一灯腔内 | 类比 [Toyota GR Yaris Rally1](https://toyotagazooracing.com/jp/eventexhibition/tokyoautosalon/lineup/) | 77,068 | 77,764 | +696 |
| 7-1 | ANVIL 88 | 三柱式尾灯之间分隔明暗灯珠，扩散器开口补弧形叶片 | 类比 [Ford Mustang 1969](https://c2aero.com/1969-mustang-rear-diffuser/) | 77,474 | 78,970 | +1,496 |
| 7-2 | LAUREL 62 | 独立圆灯增加细棱反光面，镀铬后杠按样条绕回翼子板 | 类比 [Jaguar E type 1962](https://www.carandclassic.com/car/C1782657) | 69,065 | 72,313 | +3,248 |
| 7-3 | CLIPPER LM | 双圆灯内加金属细边，导流板间距随宽车尾放大 | 类比 [Ford GT40 Le Mans](https://wallpapercrafter.com/1261924-1968-classic-ford-gt40-gulf-oil-le-mans-race-racing.html) | 75,557 | 76,885 | +1,328 |
| 7-4 | SPIRE HX | 四根灯条改为向外的折角，细化下沿上翻折边 | 类比 [Lamborghini Sian](https://www.carsales.com.au/editorial/details/lamborghini-backs-next-gen-v12-120957/) | 77,167 | 78,007 | +840 |
| 7-5 | MAMMOTH T16 | 加密双圆灯反光碗和货车后轮挡泥板曲面 | 类比 [Tatra Puma 复刻车](https://cz.racemarket.net/rally-raid/rally-raid-vozidla-na-prodej/truck-t5/tatra-puma-4x4-replica-i6752) | 64,030 | 68,078 | +4,048 |

## 越野车

高离地车保留后桥空间，主要调整防撞梁、护板和导风叶片。带备胎的车型将灯具留在尾门两侧。

| 图位 | 车型 | 本轮调整 | 参考 | 原三角面 | 现三角面 | 增加 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 11-4 | 奔驰大 G | 横向闭合灯框四角用精确圆弧法线，增加琥珀色端片 | 图库 [G63 W463](https://collectingcars.com/for-sale/2017-mercedes-benz-w463-g63-amg-3) | 121,312 | 127,704 | +6,392 |
| 11-5 | 路虎卫士 110 | 大小双列圆角灯框内加反光片，后杠向金属护板内折 | 图库 [Land Rover Defender L663](https://streetelement.com.au/products/gloss-black-urban-style-rear-roof-spoiler-wing-bodykit-land-rover-defender-l663-90-110-130) | 132,754 | 140,562 | +7,808 |
| 12-1 | 丰田兰德酷路泽 | 用半椭圆连接水平灯条内侧，后杠反光条采用凸面截面 | 图库 [Toyota Land Cruiser 300](https://instagrammernews.com/detail/3126195887241144110) | 119,129 | 124,897 | +5,768 |
| 12-2 | Jeep 牧马人 | 方框和交叉光条加密圆角，细化后杠下沿护边 | 图库 [Jeep Wrangler JL](https://www.jlwranglerforums.com/forum/threads/black-wrangler-jl-club.1754/page-4) | 122,659 | 126,559 | +3,900 |
| 12-3 | 福特烈马 | 四段相切圆弧连接竖向开口灯框，横排灯片加厚 | 图库 [Ford Bronco 2022](https://www.chicagomotorcars.com/2022-ford-bronco-badlands-advanced-sasquatch-package-2.7l-hard-top-loaded-c-10507/) | 120,606 | 126,938 | +6,332 |
| 12-4 | 铃木吉姆尼 | 保险杠内三色分格灯片加密，细化短后杠两侧折角 | 图库 [Suzuki Jimny JB74](https://compassauto.jp/products/mbro-sequential-led-taillights-jimny-jb74) | 112,538 | 117,870 | +5,332 |
| 12-5 | ORYX RS | 横向上光带趋平，下沿每侧五个独立灯段 | 类比 [Porsche 911 Dakar](https://commons.wikimedia.org/wiki/File%3A2023_Porsche_911_992_Dakar%2C_rear_left%2C_06-30-2024.jpg) | 129,313 | 133,465 | +4,152 |
| 13-1 | AERO X | 平滑贯穿灯与下层上挑灯条，细化下裙金属卷边 | 类比 [Audi RS6 Avant](https://www.vehiclesizes.com/cars/audi/rs6/rs6-avant-c8-wagon-2020/images/12576-rear-led-taillights-dual-exhaust-tinted-window) | 133,454 | 135,654 | +2,200 |
| 13-2 | RIDGE D4 | 竖灯分成上下两段，中间避开白色倒车灯 | 类比 [Chevrolet El Camino SS](https://commons.wikimedia.org/wiki/File%3A1969_Chevrolet_El_Camino_SS%2C_rear_5.19.19.jpg) | 126,941 | 129,653 | +2,712 |
| 13-3 | TITAN MT | 垂直排列的分色灯提高外端倾角，底护板横向滚压成形 | 类比 [Monster Jam 大脚车](https://www.wkyc.com/article/sports/motor/brandon-vinson-proud-to-carry-on-legacy-of-grave-digger/95-520002079) | 110,260 | 113,216 | +2,956 |
| 13-4 | IBEX 4X4 | 窄直立灯座内加一对圆形刹车灯，保留中间分色段 | 类比 [Suzuki Samurai](https://zuk-n-ovations.com/pages/racks_and_bumpers/racks_%20safari_bumper_system.html) | 100,225 | 105,597 | +5,372 |
| 13-5 | BISON TT | 四层分色灯组沿后斗弧面排列，下方增加带纵筋的护板 | 类比 [Baja trophy truck](https://www.jimcoracing.com/pages/spec-trophy-truck-class-6100) | 116,128 | 119,084 | +2,956 |
| 14-1 | LYNX XR | 沿倾斜灯条补上下保护边，细化五枚独立透镜 | 类比 [Baja dune buggy](https://manxchassis.com/our_services.html) | 69,800 | 72,520 | +2,720 |
| 14-2 | FENNEC RX | 两条倾斜横灯配深红底层，散热叶片两端上扬 | 类比 [Polaris RZR Pro R](https://www.jonesoffroad.com/Utility-Vehicles-Polaris-RZR-PRO-R-4-Ultra-Edition-2026-Jones-OK-0a4b74dc-adb9-4f84-9330-b45f0112720a) | 79,612 | 80,964 | +1,352 |
| 14-3 | MANTIS RC | 上下双圆灯加密反光碗，散热百叶向笼架回折 | 类比 [Can-Am Maverick X3](https://www.roughcountry.com/product/can-am-maverick-x3-6in-rear-facing-kit-97026) | 72,258 | 74,010 | +1,752 |
| 14-4 | VIPER SX | 三根倾斜光条采用圆角端面，背部百叶增加折边 | 类比 [Yamaha YXZ1000R](https://paultan.org/2016/06/10/2017-yamaha-yxz1000r-ss-now-with-paddle-shifters/2017-yamaha-yxz1000r-ss-25/) | 82,366 | 84,742 | +2,376 |
| 14-5 | SCORPION X | 外大内小两枚独立圆灯，散热口下沿卷向护架 | 类比 [Ultra4 king hammers rock crawler](https://www.drivingline.com/articles/from-red-dragons-to-wild-horses-loren-healy-s-ultra4-ford-bronco/) | 70,859 | 73,623 | +2,764 |
| 15-1 | RAPTOR V8 | 三道陡斜光条配外护圈，整流片贴合管架 | 类比 [F-150 Raptor](https://www.chicagomotorcars.com/2018-ford-f-150-raptor-4x4-supercrew-pick-up-sca-performance-pkg-802a-equipment-group-c-8449/) | 74,473 | 77,877 | +3,404 |
| 15-2 | GECKO 4X4 | 缩小两枚圆灯，调整弧形后护板与通风口 | 类比 [Jeep rock buggy](https://www.hardlinecrawlers.com/threads/tube-frame-buggy-street-legal.105350/) | 67,591 | 70,355 | +2,764 |
| 15-3 | BEHEMOTH 6X6 | 保留大直径双圆灯和独立高位灯，增加底部护板折面 | 类比 [Mercedes G63 6x6](https://commons.wikimedia.org/wiki/File%3AMercedes-Benz_G_63_AMG_6%C3%976_%28W463%29_rear.JPG) | 98,307 | 101,071 | +2,764 |
| 15-4 | COBRA RC | 单一闭环灯内置一根水平光导，细化护板下缘 | 类比 [rock bouncer buggy](https://www.hardlinecrawlers.com/threads/tube-frame-buggy-street-legal.105350/) | 71,090 | 72,398 | +1,308 |
| 15-5 | WILDCAT XT | 两道水平灯分设凸面透镜和护框，横向叶片向内收拢 | 类比 [Arctic Cat Wildcat XX](https://www.montysmotorsports.com/Utility-Vehicles-Arctic-Cat-Wildcat-XX-Limited-2026-Westfield-MA-a2246aa5-3df5-407f-b40c-b346003260f0) | 78,516 | 82,432 | +3,916 |
| 16-1 | ATLAS 110 | 加大尾门两侧的上下圆灯，分离灯碗和侧面灯座 | 类比 [Land Rover Defender classic 110](https://www.cwclassics.com/inventory/1991-land-rover-defender-110) | 102,781 | 108,153 | +5,372 |
| 16-2 | STRATA S | 横向贯穿带和短下光导加密，护板两端向内折回 | 类比 [Range Rover Evoque](https://www.autocarindia.com/cars/land-rover/range-rover-evoque/images/tail-light-tail-lamp) | 94,350 | 96,730 | +2,380 |

## 经典车

玩家模型在灯罩、光导和后杠上增加曲面采样。共用同一条后杠接缝，两侧使用相同的局部坐标。保留对手简化模型。

| 图位 | 车型 | 本轮调整 | 参考 | 原三角面 | 现三角面 | 增加 |
| --- | --- | --- | --- | ---: | ---: | ---: |
| 1-1 | SWIFT F2 | 短折角下光导与上沿共用弧面，后裙收窄到排气口内侧 | 类比 [VW Golf GTI Mk7](https://www.sportmaxdesignsa.co.za/collections/rear-diffusers) | 16,708 | 17,800 | +1,092 |
| 1-2 | FALCON R4 | 外端较低的双层灯弧，细分翼角折返和后杠上唇 | 类比 [Subaru WRX STI](https://commons.wikimedia.org/wiki/File%3A2018_Subaru_WRX_STI_Type-RA_in_World_Rally_Blue_Pearl%2C_Rear_Left%2C_07-13-2022.jpg) | 16,872 | 17,964 | +1,092 |
| 1-3 | COMET RS | 将左右导光条顺着尾翼下的灯腔收尖，细化底板起翘 | 类比 [Toyota GR Supra A90](https://cencalmotorsport.com/products/a90-toyota-supra-v1-diffuser) | 16,830 | 17,874 | +1,044 |
| 1-4 | NOMAD T4 | 内侧竖灯和横向回折，护板中央增加压筋 | 类比 [Toyota Hilux pickup](https://www.carmagazine.co.uk/car-reviews/toyota/hilux-pickup/) | 16,132 | 17,408 | +1,276 |
| 1-5 | THUNDER V8 | 三根倾斜光柱两侧嵌入深红反光面，增加底板起翘 | 类比 [Ford Mustang GT S550](https://www.steeda.co.uk/products/mp-concepts-s550-mustang-gt500-style-rear-diffuser) | 16,156 | 17,444 | +1,288 |
| 2-1 | VORTEX GT | 四枚斜棱镜贴合上光带的弧度，扩散器底面起伏加深 | 类比 [Aston Martin DB11](https://www.luxurywatcher.com/zh-Hans/article/25441) | 17,394 | 18,546 | +1,152 |
| 2-2 | SUMMIT X4 | 竖向主灯移到外侧，灯带向尾门回折 | 类比 [Range Rover Sport](https://www.autocarindia.com/cars/land-rover/range-rover-sport/images/tail-light-tail-lamp) | 16,080 | 17,356 | +1,276 |
| 2-3 | NEON RX | 加密四个圆形镜片和金属压圈，后杠向牌照平顺下沉 | 类比 [Mazda RX7 FD](https://collectingcars.com/for-sale/1992-mazda-rx-7-series-6-fd-1) | 16,858 | 18,090 | +1,232 |
| 2-4 | COAST W6 | 加高外肩灯尖，灯壳向侧窗下方延伸 | 类比 [Volvo V60](https://www.vehiclesizes.com/cars/volvo/v60/v60-ii-wagon-2019/images/26801-rear-l-shaped-taillights-dual-integrated-exhausts) | 17,704 | 18,796 | +1,092 |
| 2-5 | DUNE XR | 两道竖光导闭合成框，下护板加密纵筋 | 类比 [Ford Ranger Raptor](https://www.carsales.com.au/editorial/details/herrod-ford-ranger-raptor-2023-review-142635/) | 17,024 | 18,692 | +1,668 |
| 3-1 | SOLAR S2 | 外缘薄灯带增加截面，减小底板上扬量 | 类比 [Mazda MX5 ND](https://minkara.carview.co.jp/userid/3315439/car/3034527/12833550/parts.aspx) | 17,964 | 18,992 | +1,028 |
| 3-2 | RELAY V5 | 竖灯内侧增加一层水平光条，尾门下沿用宽护板收口 | 类比 [Volkswagen Transporter T6](https://auto.ru/cars/used/sale/volkswagen/transporter/1128559603-43840b2c/) | 16,022 | 17,690 | +1,668 |
| 3-3 | PULSE P1 | 六枚棱镜随原型车低平的灯带延伸，后杠转角圆滑 | 类比 [McLaren 570S](https://collectingcars.com/for-sale/2017-mclaren-570s-5) | 16,474 | 17,722 | +1,248 |
