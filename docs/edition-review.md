# 新增车辆造型校准

[GT3 车头与车尾对照图](gt3.md) · [查看离线预览](editions.md) · [车身尺寸与涂装配置](../src/content/editions.json)

[BRZ、GR Supra 与 GT500 的厂方数据、估算项和等比例侧视图](vehicle-dimensions.md)

## 参考网格与测量

从 [Objaverse](https://huggingface.co/datasets/allenai/objaverse) 取得下列首轮 6 份模型，作者及 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权取自各 GLB 的 asset.extras。以轮心对齐前后轴，按参考车型轴距等比缩放，轮胎最低点落地。以两轴中点为原点，车头朝 −Z，在横向偏离中心 35 mm、前方 1920 mm 处向下取第一个车身交点。下表为该点离地高度，单位为毫米。这个点用于检查车头是否过低，不能代表整车的拟合误差。

| 游戏车身 | 参考模型与作者 | 参考 | 调整前 | 调整后 |
| --- | --- | ---: | ---: | ---: |
| AE86 | [Toyota AE86 Sprinter Trueno Zenki · Martin Trafas](https://sketchfab.com/3d-models/toyota-ae86-sprinter-trueno-zenki-a5737bf3cc9b4179a6e5ebe173ff70d9) | 670 | 631 | 668 |
| Senna | [McLaren Senna · LiteBeet](https://sketchfab.com/3d-models/mclaren-senna-42a67f79f3d64ba58c7746b6d48d0ab7) | 741 | 581 | 684 |
| Mustang GT3 | [Ford Mustang GT 2019 · broawz.n.nove](https://sketchfab.com/3d-models/ford-mustang-gt-2019-5b737fd21a5f432080ee32b12cf26a37) | 930 | 826 | 860 |
| R8 LMS | [2014 Audi R8 · itsvipergfx](https://sketchfab.com/3d-models/2014-audi-r8-free-to-use-e32c7e692d46410eb60c078bb5e272f4) | 752 | 671 | 701 |
| Huracán | [Lamborghini Huracan · brysew](https://sketchfab.com/3d-models/lamborghini-huracan-aa72b5deae894cbeb993b424b87f3e5e) | 691 | 586 | 658 |
| 911 GT3 R | [Porsche 911 GT3 · David_Holiday](https://sketchfab.com/3d-models/porsche-911-gt3-b009b126ce644616b555f8b07e0e4d7d) | 684 | 627 | 638 |

Mustang、R8 和 911 的参考车有年款或街车与赛车的差异，Huracán 参考网格较粗。保留竞赛车的低前唇、宽轮距和前舱散热口。Senna 还调整了后风挡至发动机盖的过渡，同一横向位置、后方 1150 mm 处由 1014 降至 925 mm，参考值 911 mm。第三方模型和贴图均未打包。

## 逐车复核

按图片核对轮轴相对位置、车顶最高点、灯组走向和图案位置。能找到厂商资料的车型在下表给出链接。总高包含尾翼等外部零件，配置里的 roofHeight 单独控制座舱。未公布或缺乏对应版本数据的尺寸、座舱和动力参数为游戏估算。图案、手写字和小型赞助标识为简化绘制。

| GT3 车身 | 重点 |
| --- | --- |
| Corvette Z06 GT3.R | 74 号黄黑、红镜壳。尖角主灯跨过前脸转角，下方左右各有九点阵列和四颗辅助灯。 |
| [Lexus RC F GT3](https://toyotagazooracing.com/gt3/lexusrcfgt3/) | 2770 mm 轴距，纺锤格栅、三枚透镜和折角日行灯。54 号蓝色波纹绕过门牌。 |
| [McLaren 720S GT3 EVO](https://website-images.mclaren.com/716/McLaren-720S-GT3---Product-1.pdf#page=3) | 基础 GT3 轴距 2696 mm，内凹灯腔、弧形尾灯。缩窄上部导流口，给 59 号车门字标留出空间。 |
| Vantage GT3 | 007 号绿黄中线，去掉遮住门牌的侧进气口，主灯沿机盖转角延伸，尾灯向内收拢。 |
| [M4 GT3 EVO](https://www.bmw-m.com/en/fastlane/motorsport/race-cars/bmw-m4-gt3-evo.html) | 调整车顶与尾翼高度，分离街道版装饰，10 号与 88 号分别使用黄、绿镜壳。 |
| [R8 LMS GT3](https://www.audi-mediacenter.com/en/audi-r8-lms-gt3-2020-12821/download#page=8) | 轴距 2700 mm，分段折线灯、进气格栅和侧刃。保留红白 16 号，增加蓝白 16、红黑 610 和橙色 68 号。 |
| 296 GT3 | 短灯眉、三枚光源、双侧散热口。21 号门牌和 72 号龙纹向前避开侧进气口。 |
| Huracán GT3 EVO2 | 独立轮峰与尾翼，保留 Y 形尾灯。两个 63 号分别采用黑金和白黄手写图案。 |
| GT-R NISMO GT3 | 调整尾肩与轮拱外扩，区分 500 号蓝白红和白底红线厂队风格。 |
| [AMG GT3](https://customerracing.mercedes-amg.com/dam/acr/dokumente/2020/2020_GT3-GT4_Brochure.pdf/_jcr_content/renditions/original.1596443534004./2020_GT3-GT4_Brochure.pdf#page=11) | 长机盖、低座舱、独立翼板。85 号迷彩公牛另有车顶纹理。 |
| [911 GT3 R](https://newsroom.porsche.com/dam/jcr%3A3b5e8287-01fb-481f-9d5c-2add88364f30/250808e_Technical%20Data%20911%20GT3%20R26.pdf#page=1) | 采用 2026 版 2507 mm 轴距，整合后轮肩、侧进气口和机盖散热口。 |
| Z4 GT3 | 独立长前舱、短舱顶、小双肾，保留 4 号粉青人物图案。 |
| Mustang GT3 | 抬高机盖，黄色耐力赛灯组、三道尾灯、红色轮辋分段和低多边形迷彩。 |

| 其余车身 | 重点 |
| --- | --- |
| [SU7 Ultra](https://www.mi.com/uk/discover/article?id=4361) | 3000 mm 轴距，调整车顶和固定尾翼，保留闪电黄与 01 号原型车。 |
| AE86 | 平顶、直线斜背、跳灯、六辐轮圈和胎壁字样。 |
| G82 M4 | 保留独立前脸、三色侧纹与短尾扰流板。 |
| Huracán | 修正车头高度，收顺机盖至轮峰的过渡。 |
| GT-R R35 | 保留街车车顶、圆尾灯与蓝金侧面图案。 |
| Senna | 抬高车头、压低后舱，侧进气口沿车门下切面包覆。 |
| A3 Sportback | 长平顶、两排车门、后掀背与 20 号红黑几何色块。 |
| [Bugatti Vision GT](https://newsroom.bugatti.com/press-releases/this-is-for-the-fans-bugatti-vision-gran-turismo) | 蓝黑分区、马蹄形格栅、独立轮峰和横向尾灯。 |
| Tomahawk X | 白色车身、低座舱，前轮峰与驾驶舱分离。 |
| Tomahawk GTS-R | 单独控制舱顶和轮肩，93 号红黑槽面与金色轮圈。 |
| Valkyrie | 水滴座舱、深侧通道和收窄的尾灯。 |
| VGT 白银 75 号 | 按图中银白车保留双层灯条及 75 号，图片标题与车身品牌字样有出入，沿用原选车名称。 |
| [Jaguar Vision GT SV](https://media.jlr.com/archive-jaguar/news/2020/12/introducing-jaguar-vision-gran-turismo-sv-ultimate-all-electric-gaming-endurance-racer) | 轴距从 3010 调为 2721 mm，保留长尾、低翼和青色轮缘。 |
| [Corvette CX](https://www.chevrolet.com/performance/corvette-concepts) | 银色无翼造型，细长灯带、深色下切面。 |
| Corvette CX.R | 03 号金色翼版，单独调整后舱曲线、翼架和轮峰。 |
| [Mission X](https://newsroom.porsche.com/en/2023/products/porsche-mission-x-hypercar-concept-32709.html) | 棕色车身、竖向分段灯和镁色轮圈。 |
| McLaren Vision GT | 深侧通道、橙色轮廓和高翼，收窄仪表台以避让转向中的前轮。 |
| Ferrari Vision GT | 银色长翼、横向灯带、红色轮眉和宽辐轮圈。 |

## 离线检查

[车辆测试](../tests/editions.test.ts)直接读取导出的 GLB，检查车身边界、前轮转角间隙、座舱视线、车漆分区、车头与风挡截面、前后灯组可见性、选车映射和左右排气口的遮挡情况。GT3 在同一张 1536 × 1664 贴图的底部另留车窗号码、风挡横幅、尾部组别与车号、尾翼字标、翼板、保险杠赞助贴和镜壳区域。逐款实拍出处与本轮调整见 [GT3 图册](gt3.md)。缩略图使用 Blender 单线程离线生成。

## GT3 第二轮校准

本轮从同一数据集再取两份 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 参考网格，按 GLB 内的署名列出。沿用上面的坐标系，以毫米记录距中线 35 mm 的截面。街道版用于核对车头和风挡走势，GT3 的轴距、翼面和散热口单独建模。

| 参考模型与作者 | 位置 Z | 参考 | GT3 修改前 | GT3 修改后 |
| --- | ---: | ---: | ---: | ---: |
| [McLaren 720S · wady450](https://sketchfab.com/3d-models/mc-laren-720s-high-poly-2a8fbf29783e4283a6154918d03b7202) | −1920 | 727 | 618 | 696 |
| 720S | −1430 | 817 | 710 | 770 |
| [Corvette C8 Stingray · Hari](https://sketchfab.com/3d-models/2019-chevrolet-corvette-c8-stingray-790c40ccff6843eab0b7b4bd18421ff8) | −700 | 1029 | 1106 | 1050 |
| C8 | +1650 | 935 | 906 | 932 |
| [GT-R · Tanvir.Ahmed](https://sketchfab.com/3d-models/nissan-gtr-2018-e595ef868dd94f77b83c332f9d5c6f5d) | −700 | 1039 | 1095 | 1064 |
| R8（同上） | −1430 | 847 | 791 | 798 |
| Huracán（同上，对应 EVO2） | −1430 | 853 | 779 | 790 |

720S 参考车的前后轮中心在原网格世界 Z 的 1.4192 和 −1.0046，地面 Y 为 −0.0125。绕 Y 旋转 180°，按 2670 mm 参考轴距归一化。C8 轮心为 −1.448 和 1.6327，地面 Y 为 0.0081，采用 2722 mm 轴距。Z06 的风挡下沿后移 165 mm，保留了车头尖端高度。赛车造型也参考了 [McLaren 赛用资料](https://website-images.mclaren.com/716/McLaren-720S-GT3---Product-1.pdf#page=3) 和 [Chevrolet 的 Z06 GT3.R 介绍](https://news.gm.com/home.detail.html/Pages/news/us/en/2023/jan/0127-corvette-racing.html)。GT-R 复用[跑车校准中的网格](sports.md)，轴距依照 [NISMO 技术数据](https://www.nismo.co.jp/en/products/customerracing/pdf/nissan_gtr_nismo_gt3_2018-spec_en.pdf#page=12)调整为 2817 mm。
