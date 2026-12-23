# GT3 赛车追车与前后视角

[8 款 GT3 的开源车身、35 套原涂装和换装前后对照](sarthe-gt3.md)

以下旧版建模记录和配图保留作参考。上述 8 款车的现有模型以开源车身对照页为准。

[查看 8 张参考图对应的 32 款车型与涂装](gt-grid.md)

[查看全套涂装](editions.md) · [车身截面与参考来源](edition-review.md)

本页记录早期 13 款赛车和 41 套涂装。每款展示一套代表配色，图片由 Blender 单线程离线生成。第一张表可打开正后方追车图，第二张表可打开侧前方涂装及前后斜视图。

每行附赛事摄影或车队展示图的出处。部分赛季、车号与用户给的参考图不同，车身和灯组取两者共同特征，配色以用户选定的版本为主。小字、图案和商标经过简化。外部图片仅供对照，未打包进游戏。

前轮和后轮上方加大曲面平滑范围，靠近玻璃和灯罩处限制位移。胎字沿外侧胎壁展开，车尾组别牌和门牌配色呼应。后轮后方的贴纸按各车轮拱与保险杠转角之间的间距排版。

离线检查覆盖左右灯组对称性、灯组内外端遮挡和轮胎间隙。沿连续灯带每隔 10 毫米检查一次投影边缘，检测断线和局部折点。对延伸到后翼子板的七款灯带，还在左右两侧各取相隔约 45 毫米的两个位置，检查从侧后方能否看见发光面。

## 机盖风道

13 款 GT3 的机盖都沿风口轮廓开孔。内壁从车漆边缘向下收拢，导流片藏在开口下方。奔驰沿用[长风道](previews/gt3/amggt3-hood.png)，其余车型由[机盖脚本](../scripts/blender_bonnet.py)分别设置开口轮廓、深度和叶片数量。

![12 款 GT3 的机盖风道俯视图](previews/gt3-hoods.png)

| 从左往右 | 上图 | [其他车型与 AMG GT3 对照图](previews/sports-hoods.png) |
| --- | --- | --- |
| 第一排 | M4 GT3、R8 LMS、296 GT3、Z06 GT3.R | AMG GT 安全车、M4、GT-R、P1 |
| 第二排 | GT-R NISMO、RC F、Huracán EVO2、720S | M4 Clubsport、GT-R Racing Zero、Senna、McLaren Vision GT |
| 第三排 | Vantage、911 GT3 R、Z4 GT3、Mustang GT3 | Bugatti Vision GT、Chisel、Spire、AMG GT3 |

[离线测试](../tests/vehicle-detail.test.ts)在左右风口各取三个纵向截面，检查导流片或孔底相对两侧车漆的高度。[AMG GT3 测试](../tests/editions.test.ts)另沿长风道采样。

## 近距离追车视角

[新配色的车尾对照](wraps.md)展示六款 GT3 的独立后保险杠图案、尾翼后缘字标和扩散器边线。296 和 720S 的后窗计时牌避开了尾翼。

[车尾建模脚本](../scripts/blender_gt3_rear.py)为 13 款车加入贴合后玻璃的压条、紧固件和独立拖车环。后窗沿用各套涂装的计时号码，无车号时显示车队或品牌。拖车环用独立红漆，刹车时不会跟着尾灯发光。尾标和拖车环位置按追车画面的可读性简化。宝马尾部另参考 [BMW M Motorsport 的 M4 GT3 EVO 展示图](https://www.bmw-m.com/en/fastlane/motorsport/race-cars/bmw-m4-gt3-evo.html)。

[遮挡检查](../tests/editions.test.ts)从近距离跟车相机向每辆车的后窗标识和组别牌各取左、中、右三个点，检查射线是否先碰到尾翼、压条或其他车身部件。主尾灯的内外端也从同一相机取样。另从正后方沿底板下沿对称取样，检查缺口、左右偏差和后缘突变。

下表保留当时的三角形统计和 800 × 500 车尾图。最新模型见[实拍复核](vehicle-hd-review.md)。相机沿用 [近距离跟车参数](../src/render/chase-camera.ts) 的车尾间距（3.15 米）和高度，离线将车尾放大居中，便于检查灯带。三角形数按 GLB 中实际放置的车身、四个车轮和四个卡钳相加，同一车型的涂装共用一套几何。

| 车型 | 本轮车尾细节 | 车尾参考 | 调整前三角形 | 调整后三角形 |
| --- | --- | --- | ---: | ---: |
| [宝马 M4 GT3](previews/gt3/m4gt3-chase.png) | 三条灯带在外肩分别回钩，尾盖至轮眉逐渐收拢，后续复核把排气口移到右前轮后方。 | [BMW UK](https://discover.bmw.co.uk/article/the-bmw-m4-gt3-evo) | 118,727 | 124,303 |
| [奥迪 R8 LMS](previews/gt3/r8lms-chase.png) | 外侧光导沿上边缘贴近翼子板，九枚斜齿加棱面。双排气让出中间的低位风道。 | [8speed](https://8speed.net/audi/17468838) | 110,426 | 113,290 |
| [法拉利 296 GT3](previews/gt3/f296-chase.png) | 窄光带嵌入深红色灯罩，后肩过渡加宽，高位排气下方每侧布置五片导流板。 | [Ferrari](https://www.ferrari.com/en-EN/competizioni-gt/296-gt3-preview-details) | 106,435 | 111,295 |
| [Corvette Z06 GT3.R](previews/gt3/z06gt3-chase.png) | 四枚闭合灯环加深内衬，收圆尖角。扩散器上沿绕过中间两支排气，外侧补黑色包角。 | [Endurance Info](https://www.endurance-info.com/auto/article/109410-imsa-les-z06-gt3r-du-corvette-racing-pratt-miller-motorsports-en-photos) | 112,291 | 116,115 |
| [日产 GT-R NISMO](previews/gt3/nismogt3-chase.png) | 四只圆灯增加内外反射环与细分棱镜，底板和扩散器上沿用红色勾边。 | [UDN](https://autos.udn.com/autos/story/7826/7324102) | 109,266 | 116,878 |
| [雷克萨斯 RC F](previews/gt3/rcfgt3-chase.png) | L 形光导的两段曲线在最低点相切，保险杠侧面内收，两侧出口向外展开。 | [TOYOTA GAZOO Racing](https://toyotagazooracing.com/gt3/lexusrcfgt3/) | 109,288 | 113,648 |
| [Huracán EVO2](previews/gt3/hevo2-chase.png) | 三组 Y 形灯各自加深红色衬底，保留后肩折线，导流板绕开左右排气。 | [Evo](https://www.evo.co.uk/lamborghini/204781/lamborghini-squadra-corse-huracan-gt3-evo2-racer-revealed) | 105,668 | 109,412 |
| [迈凯伦 720S](previews/gt3/m720gt3-chase.png) | 细灯带环抱深色凹槽，弧底逐渐抬升。后肩起伏加大，底板两端向车头回收。 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File%3AMcLaren_720S_GT3%2C_GIMS_2019%2C_Le_Grand-Saconnex_%28GIMS1235%29.jpg) | 106,192 | 110,864 |
| [Vantage GT3](previews/gt3/vantagegt3-chase.png) | 贯穿灯在中央水平相接，外端平滑上扬。翼子板延续到尾灯上方，底板做弧形后缘。 | [Motor1](https://www.motor1.com/news/708008/aston-martin-new-vantage-gt3/) | 108,495 | 111,555 |
| [奔驰 AMG GT3](previews/gt3/amggt3-chase.png) | 灯内的棱镜加厚，外端收窄并绕向侧面。加深翼子板到保险杠的圆弧，底板改用四对导流片。 | [Race Cars Direct](https://racecarsdirect.com/Advert/Details/121683/mercedes-amg-gt3-evo) | 105,915 | 115,619 |
| [保时捷 911 GT3 R](previews/gt3/gt3r-chase.png) | 贯穿光带延伸至后轮拱，[尾翼支架](previews/gt3/gt3r-profile.png)向后倾斜，后窗车号下移。双排气向中央靠拢，两侧各留出四片导流板。 | [Porsche 911 GT3 R 图册](https://autocatalogarchive.com/wp-content/uploads/2023/03/Porsche-911-GT3-R-2022-INT.pdf) | 105,327 | 112,227 |
| [宝马 Z4 GT3](previews/gt3/z4gt3-chase.png) | 两道光带沿灯壳下沿向外上挑。尾翼支架从短尾箱向前倾，避开后窗的 4 号标识。 | [Autocar](https://www.autocar.co.uk/car-news/new-cars/bmw-z4-gt3-race-cars-delivered) | 115,956 | 117,962 |
| [Mustang GT3](previews/gt3/mustanggt3-chase.png) | 三组双竖灯各用两段相切的弧线，光带之间留暗槽。尾部保留宽肩，扩散器后缘较平直。 | [Automobiles Review](https://www.automobilesreview.com/pictures/ford/2024-mustang-gt3-racecar/wallpaper-26.html) | 110,524 | 116,084 |

13 款车的扩散器改用连续底板、带折边的风道顶部和向外倾斜的导流片。底板两端向上翻入保险杠。各车分别设置导流片间距、出口高度和外侧后掠量。保时捷 911 GT3 R 的双排气口移到距中线各 162 毫米处，喷焰沿用同一组坐标。尺寸按模型空间和可见性调整，未做风洞或空气动力学仿真。

[AMG GT3 与 Vantage GT3](previews/sections/gt-exits.webp) 已按[实拍对照表](vehicle-hd-review.md)调整为双侧排气，喷焰从管口朝车外喷出。[M4 GT3](previews/sections/gt-rockers.webp) 的单个管口在右前轮后方。[RC F GT3](https://toyotagazooracing.com/gt3/lexusrcfgt3/)、Mustang 和 GT-R NISMO 的双侧管口位于后轮前方。下方旧版渲染图保留作对照。

## 前后斜视图

| 车型与调整 | 前脸 | 尾部 |
| --- | --- | --- |
| **[宝马 M4 GT3 EVO · 88 黄蓝竞技](../public/editions/m4gt388.png)**<br>机盖在双风道内侧保留中脊，双 U 灯带折角收紧，三层尾灯补深红衬底。88 号门字缩窄，让出后方进气口。<br>[BMW Motorsport · 纽博格林](https://www.press.bmwgroup.com/deutschland/photo/detail/P90605489/nuerburg-ger-19-22-june-2025-24h-nuerburgring-intercontinental-gt-challenge-igtc-rowe-racing-98-bmw-m4-gt3-evo-augusto-farfus-jesse-krohn-raffaele-marciello-kelvin-van-der-linde) | [![宝马 M4 GT3 EVO 前脸](previews/gt3/m4gt3-front.png)](previews/gt3/m4gt3-front.png) | [![宝马 M4 GT3 EVO 尾部](previews/gt3/m4gt3-rear.png)](previews/gt3/m4gt3-rear.png) |
| **[奥迪 R8 LMS GT3 EVO II · 15 红黑 Audi Sport](../public/editions/r8sport15.png)**<br>短侧窗在四环饰板前收口。楔形前灯延伸到翼子板，黑色侧进气口下方保留白色折线。对照 [15 号 Audi Sport](previews/gt3/r8sport15-profile.png) 和 [16 号一汽奥迪](previews/gt3/r8faw-profile.png) 的侧面。<br>[Car Watch · Phoenix](https://car.watch.impress.co.jp/docs/news/1413082.html) | [![奥迪 R8 LMS GT3 EVO II 前脸](previews/gt3/r8lms-front.png)](previews/gt3/r8lms-front.png) | [![奥迪 R8 LMS GT3 EVO II 尾部](previews/gt3/r8lms-rear.png)](previews/gt3/r8lms-rear.png) |
| **[法拉利 296 GT3 · 21 银红 PILOTI](../public/editions/f296piloti.png)**<br>重排三枚透镜和下沿光带，分开两侧刹车风道。尾灯下加反光格并延伸到侧面。21 号门标前补意大利三色，72 号加密金色环纹。<br>[Motorsport · AF Corse](https://it.motorsport.com/gtwc-endurance/news/gtwc-ferrari-caccia-endurance-con-rovera-pier-guidi-rigon/10583702/) | [![法拉利 296 GT3 前脸](previews/gt3/f296-front.png)](previews/gt3/f296-front.png) | [![法拉利 296 GT3 尾部](previews/gt3/f296-rear.png)](previews/gt3/f296-rear.png) |
| **[雪佛兰 Corvette Z06 GT3.R · 74 黄黑耐力](../public/editions/z06gt3.png)**<br>主灯后段增加灯点，每侧九灯旁补四颗辅助灯，尾灯增加暗色内芯和外侧短灯带。74 号侧后字标上移。<br>[Car Racing Reporter · IMSA](https://www.carracingreporter.com/home/imsa-2025-corvette-racing) | [![雪佛兰 Corvette Z06 GT3.R 前脸](previews/gt3/z06gt3-front.png)](previews/gt3/z06gt3-front.png) | [![雪佛兰 Corvette Z06 GT3.R 尾部](previews/gt3/z06gt3-rear.png)](previews/gt3/z06gt3-rear.png) |
| **[日产 GT-R NISMO GT3 · 白红 GT3](../public/editions/nismo23.png)**<br>收拢机盖窄槽，闪电形灯带外端补琥珀色反光片，四圆尾灯外圈加细红环。白红版调整门字和下摆斜纹。<br>[NISMO · 纽博格林](https://www.nismo.co.jp/motorsports/CUSTOMERRACING/2019/nur24.html) | [![日产 GT-R NISMO GT3 前脸](previews/gt3/nismogt3-front.png)](previews/gt3/nismogt3-front.png) | [![日产 GT-R NISMO GT3 尾部](previews/gt3/nismogt3-rear.png)](previews/gt3/nismogt3-rear.png) |
| **[雷克萨斯 RC F GT3 · 54 靛蓝笔触](../public/editions/rcfgt3.png)**<br>机盖双凹面贴合风口，L 形光导下沿收窄，尾灯双弧之间分出七块反光片，外侧延伸到后翼子板。54 号牌前补 H&R 标。<br>[Endurance-Info · Vasser Sullivan](https://www.endurance-info.com/auto/article/114987-vasser-sullivan-separe-le-tandem-hawksworth-barnicoat-pour-2025) | [![雷克萨斯 RC F GT3 前脸](previews/gt3/rcfgt3-front.png)](previews/gt3/rcfgt3-front.png) | [![雷克萨斯 RC F GT3 尾部](previews/gt3/rcfgt3-rear.png)](previews/gt3/rcfgt3-rear.png) |
| **[兰博基尼 Huracán GT3 EVO2 · 63 黑金 GRT](../public/editions/hgold.png)**<br>车鼻两侧加入三角风口，前灯双 Y 形分叉上移，三段尾灯加烟色灯罩。两个 63 号分别细化黑金车队标和手写笔触。<br>[Motorsport-Magazin · GRT](https://www.motorsport-magazin.com/dtm/news-289472-dtm-grt-lamborghini-stammfahrer-christian-engelhart-faellt-fuer-norisring-rennen-aus/) | [![兰博基尼 Huracán GT3 EVO2 前脸](previews/gt3/hevo2-front.png)](previews/gt3/hevo2-front.png) | [![兰博基尼 Huracán GT3 EVO2 尾部](previews/gt3/hevo2-rear.png)](previews/gt3/hevo2-rear.png) |
| **[迈凯伦 720S GT3 EVO · 59 橙黑 Driveway](../public/editions/m720gt3.png)**<br>水滴灯窝上沿补金属折边，下灯带变细。尾灯弧线延伸到翼子板。59 号增大车门主字，机盖号码前移。<br>[Motorsport · Garage 59](https://it.motorsport.com/gtwc-sprint/news/gtwc-misano-trionfo-mclaren-garage-59-rossi-marciello-penalizzati/10743747/) | [![迈凯伦 720S GT3 EVO 前脸](previews/gt3/m720gt3-front.png)](previews/gt3/m720gt3-front.png) | [![迈凯伦 720S GT3 EVO 尾部](previews/gt3/m720gt3-rear.png)](previews/gt3/m720gt3-rear.png) |
| **[阿斯顿·马丁 Vantage GT3 · 007 翡翠黄](../public/editions/vantagegt3.png)**<br>车鼻转角变圆，拉开两枚投射器并补三块反光片，贯穿尾灯两端转向车侧。007 号机盖牌前移，侧标加下划线。<br>[Car Racing Reporter · 斯帕](https://www.carracingreporter.com/home/sro-2024-s24-race-pro) | [![阿斯顿·马丁 Vantage GT3 前脸](previews/gt3/vantagegt3-front.png)](previews/gt3/vantagegt3-front.png) | [![阿斯顿·马丁 Vantage GT3 尾部](previews/gt3/vantagegt3-rear.png)](previews/gt3/vantagegt3-rear.png) |
| **[奔驰 AMG GT3 · 85 迷彩公牛](../public/editions/amgcamo.png)**<br>[机盖双风道](previews/gt3/amggt3-hood.png)向下收口，每侧内置五片导流片，轮拱上方保留同色百叶。前灯光导变细，尾灯改为十四枚斜向棱镜。85 号尾盖补白色划线标。<br>[Endurance-Info · 斯帕](https://www.endurance-info.com/auto/article/116976-24h-de-spa-h6-mercedes-et-getspeed-prennent-lavantage) | [![奔驰 AMG GT3 前脸](previews/gt3/amggt3-front.png)](previews/gt3/amggt3-front.png) | [![奔驰 AMG GT3 尾部](previews/gt3/amggt3-rear.png)](previews/gt3/amggt3-rear.png) |
| **[保时捷 911 GT3 R · 22 樱花](../public/editions/gt3rsakura.png)**<br>下压双风口内面，放大四点灯芯，尾灯桥增加深红下沿及渐变短齿。樱花 22 号补后肩花瓣，粉白 22 号放大门标。<br>[Manthey · 纽博格林](https://www.manthey-racing.com/manthey-ema-finishes-24-hour-race-nurburgring-second-place-after-premature-race-finish) | [![保时捷 911 GT3 R 前脸](previews/gt3/gt3r-front.png)](previews/gt3/gt3r-front.png) | [![保时捷 911 GT3 R 尾部](previews/gt3/gt3r-rear.png)](previews/gt3/gt3r-rear.png) |
| **[宝马 Z4 GT3 · 04 GSR 初音](../public/editions/z4gt3.png)**<br>双肾格栅两侧各有一大一小两枚圆灯，下方是梯形进气口。[侧视图](previews/gt3/z4gt3-profile.png)可见后移的硬顶、上翘的后侧窗和七组 Y 形轮辐。<br>[Motorsports Forum · 铃鹿](https://www.fmotor.jp/photos/20710/) | [![宝马 Z4 GT3 前脸](previews/gt3/z4gt3-front.png)](previews/gt3/z4gt3-front.png) | [![宝马 Z4 GT3 尾部](previews/gt3/z4gt3-rear.png)](previews/gt3/z4gt3-rear.png) |
| **[福特 Mustang GT3 · 65 蓝白红奔马](../public/editions/mustanggt3.png)**<br>[侧视图](previews/gt3/mustanggt3-side.png)按两轮中心对齐，车窗后部带计时牌和加油口，尾翼红色端板印有 FORD。另可选[63 森林迷彩](../public/editions/mustang63.png)和[64 白蓝双条纹](../public/editions/mustang64.png)。<br>[Speedweek · HRT 展示图](https://www.speedweek.com/a/24h-nuerburgring/ford-mustang-gt3-im-tarndesign-bundeswehr-wird-partner-von-hrt) | [![福特 Mustang GT3 前脸](previews/gt3/mustanggt3-front.png)](previews/gt3/mustanggt3-front.png) | [![福特 Mustang GT3 尾部](previews/gt3/mustanggt3-rear.png)](previews/gt3/mustanggt3-rear.png) |

## 赛事照片与对照车号

- [2024 富士六小时赛](https://www.racingsportscars.com/photo/Fuji-2024-09-15.html) · Vantage 27 号、M4 31 号、296 54/55 号、720S 59 号、Huracán 60 号、Mustang 77 号、RC F 78 号、Z06 81/82 号和 911 91/92 号。
- [2022 纽博格林 24 小时赛](https://www.racingsportscars.com/photo/Nurburgring-2022-05-29.html) · R8 5 号、AMG 6 号。
- [2015 斯帕 24 小时赛](https://www.racingsportscars.com/photo/Spa-2015-07-26.html) · GT-R 22/23 号、Z4 45/46 号。

另参考 [2024 勒芒](https://www.racingsportscars.com/photo/Le_Mans-2024-06-16.html)、[富士站 M4 GT3 EVO](https://bimmerlife.com/2025/09/30/two-m4-gt3-evos-in-top-five-in-fia-wec-fuji-race/)、[纽博格林 296 GT3](https://www.carracingreporter.com/home/sro-2024-nurburgring-pre-race-ferrari)、[勒芒排位实拍](https://www.carracingreporter.com/home/wec-2024-lemans-qualifying-lmgt3) 和 [富士站 Z4](https://www.fmotor.jp/photos/19252/)。
