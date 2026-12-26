# 汽车三视图与实车资料

[前后灯、翼子板与保险杠连续曲面对照](vehicle-surface-review.html)覆盖 161 组车身、213 个版本。按车名、涂装或 ID 搜索，可切换左右两侧的近正面、斜侧、斜上方和近侧面。选「查看截面」可定位 82 组车身的 112 个改善实例，金色线段标出同一视角下的测量方向。每组车身另列全部有效截面的统计结果，包含部分设计上的内收造型。

[灯角、翼子板与保险杠重点复测](vehicle-transition-review.html)收录 34 组车身、66 个版本的 39 处前后对照。可按车名、涂装或 ID 搜索。金圈标明测点，低视角和斜上方分别使用约 136 毫米和 150 毫米的截面，数值只描述标记处的弯曲程度。

[车身接缝精修对比](vehicle-seam-polish.html)按剩余内凹量从大到小排列 61 处接缝，可切换左右斜视和侧视。圆形灯座和尾翼附近另列连续车身的读数。

[前后灯与保险杠修正对照](vehicle-bumper-review.html)并排展示 46 组车身、67 个版本的 55 处截面，附对应的照片或参考资料。金圈标记测点，数值来自同一版网格修正前后的静态投影。可按车名、涂装、ID 和前后部位筛选。

[逐车查看灯角与翼子板](vehicle-lamp-audit.html)收录 160 组汽车车身和 5 款摩托车的四角静态投影。按车名、涂装名或 ID 搜索，筛选「定点修正」可切换 32 组车身的修正前后。金圈所示的 34 个测点取自模型截面，单位为毫米。参考资料按车型照片、原型、同类车和概念资料分别标注，两款 Tomahawk 仅作几何复核。

[逐角照片与核对记录](vehicle-hd-review.md) · [第一轮改动前后对比](previews/sections/9.webp) · [早期 Blender 预览](vehicle-photo-review.md) · [轿跑尺寸校准](vehicle-dimensions.md)

[车灯与翼子板复核](vehicle-lamp-review.html) · [车身线条修复前后对照](vehicle-side-review.html) · [Hoonitruck 与威航同尺度对比](previews/side-repair.png) · [四视图重合复核](vehicle-overlays.html)

[九组灯角与翼子板曲面对照](vehicle-panel-finish.html)展示加载时的局部修正。直接查看原始 GLB 时看不到这些变化。漆面在纹理接缝处按位置和朝向统一反光，保留进气口等锐边。左右灯角以车轴中点和地面为基准定位，更换基础车身时需复核 [finish-panels.ts](../src/render/finish-panels.ts) 里的毫米坐标和[双侧截面测试](../tests/lamp-seats.test.ts)。

车灯复核页包含 63 号 Aventador 的三个局部视角和全车队的车头投影。灯座的四个参数依次为距两轴中点的纵向距离、离地高度下限、上限和整体升降量，单位为毫米。同一区域内的灯带、透镜和车漆一起移动，周围钣金渐变过渡。更换模型后可运行 `node --import tsx --test --test-concurrency=1 tests/lamp-seats.test.ts tests/side-profile.test.ts` 检查灯组、翼子板和侧面线条。

复核页单独计算 5 款 Velocity 调校版，共 159 组。152 组有可用侧视资料，另外 7 组的排除原因见侧视页。差异取两个轮廓未重合的面积占并集的比例。照片或同系原型的轮廓受视角和配置影响，尺寸校验仍以车型资料为准。

[side-profiles.json](../src/content/side-profiles.json) 保留各车的测量记录。只有在 [side-profile.ts](../src/render/side-profile.ts) 中登记、独立处理肩线和座舱的车型才会改变网格。其他车型沿用装配后的车身，程序生成模型和远景替身也保持原形。每组按车头到车尾等距采样 37 个控制点，`crown` 与 `sill` 分别表示上部和下部的竖直修正量，单位为毫米，正值向上。替换基础模型后应复核对应曲线。验收时先检查窗沿、轮拱、肩线、侧裙和灯座，避免用外轮廓误差决定整段车身的升降。可用 `node --import tsx scripts/vehicle-elevations.ts /tmp/vehicle-views mustanggt3 raptor` 离线检查装配后的三面投影。

车库和越野车列表共收录 209 个汽车条目，按 150 款基础车身分组。其中 137 款从 GLB 读取，13 款由代码生成。宝马 M4 GT3 EVO 的 [1 号蓝红像素迷彩](previews/dimensions/m4pixel.png) 使用独立调整的车身模型，仍归入原车组。共享基础车身的涂装与 [Velocity 调校版](velocity.md) 只投影一次，表中列出对应的所有车辆 ID。摩托车与自行车不计入本表。

GT-R 与 Racing Zero 的侧面由两条曲线分别控制。先用 `crown` 拉直翼子板到车门的折线，再用 `canopy` 调整肩线以上的风挡、车顶及后窗。验收时还需看 [23 号涂装校正前后对照](previews/gtr-shoulder.png)。外轮廓分数无法反映门板上的折线起伏。

## 怎样对照

- 每节标题下的链接打开本地模型图。每行从左到右依次为正面、侧面、背面，行内使用相同比例。各行按车型单独缩放。外部图片仅链接到出处。
- 数据栏链接至原型资料。长度默认用毫米，其他单位另注。带「参照」的原创车保留自己的设计、轴距与驾驶设定。皮卡、越野管架和改装赛车可以分别借鉴不同实车的部位。三轴车 BEHEMOTH 主要参照 Can-Am 6×6 的开放式驾驶舱和货斗，保留等距车轴。
- 照片按来源页面、图片标题和图注筛选，包含斜前、斜后、局部和不同年份的照片。相同链接表示该页含多个视角。「同类」标出用于对照同类车结构的其他原型。CLIPPER 的尾部参考勒芒博物馆 917-045 号车的正后照，TITAN 的正面参考 Monster Jam 卡车，MAMMOTH 的三面参考 Révész 1 号 MAN 赛车，RAPTOR 的外形参考 Wide Open Design V8 赛车，GECKO 参考 Campbell 的单座赛车。「图纸」和「设计」用于补充轮廓。本表保留早期检索入口，最新逐角图片、尺寸与缺口见[照片复核表](vehicle-hd-review.md)。
- 概念车一栏含展车、全尺寸样车与厂商渲染图。Tomahawk X 和 GTS-R 使用公开的虚拟设计，McLaren VGT 参考 Solus GT。CX 和 CX.R、两种 Ferrari Vision 各共享一组原型资料。请勿将设计图当作实车测量依据。

## 含外后视镜宽度

对照展开状态的两侧镜壳外缘，固定下半车身、轮距与轮胎位置。表中列的是车身网格沿横向的总跨度，单位为毫米，按最近整数取整。与不含镜的车宽分开记录。

| 车身 | 调整前 | 调整后 | 含镜宽度出处 |
| --- | ---: | ---: | --- |
| model3 | 2224 | 2089 | [tesla.com](https://www.tesla.com/ownersmanual/model3/en_eu/Owners_Manual.pdf#page=213) |
| a6l | 2262 | 2110 | [auto-data.net](https://www.auto-data.net/en/audi-a6l-limousine-c8-55-tfsi-340hp-quattro-s-tronic-37202) |
| a7 | 2284 | 2118 | [uploads.audi-mediacenter.com](https://uploads.audi-mediacenter.com/system/production/car_motorizations/1198/file_en/180c57c92fcb9805a4951e8a12c4b777de55c0db/eTD-Audi-A7-Sportback-45-TDI-quattro-S_tronic-180kW-MHEV_240906.pdf?1725886548=&disposition=attachment#page=2) |
| su7 | 2339 | 2110 | [evkx.net](https://evkx.net/models/xiaomi/su7/su7/specifications/) |
| g63 | 2353 | 2187 | [static.oneweb.mercedes-benz.com](https://static.oneweb.mercedes-benz.com/css-oom-assets/en-bd/pdf/mercedes-g-class-suv-2023-june-463-comand-owners-manual-1.pdf#page=623) |
| a3sport | 2124 | 1984 | [media.audi.com](https://media.audi.com/is/content/audi/country/uk/en/models/asset/dimensions/A3%20Sportback.pdf#page=1) |
| brz | 2037 | 2017 | [subaru.com](https://www.subaru.com/content/dam/subaru/downloads/pdf/brochures/2023/brz/MY23_BRZ_Brochure.pdf#page=10) |
| p911 | 2136 | 2024 | [files.porsche.com](https://files.porsche.com/filestore/download/international/en/modelseries-911carrera992-downloads-catalogue/default/64090fb6-12a5-11ea-80c6-005056bbdc38/911-Carrera-Brochure.pdf#page=55) |
| aventador | 2314 | 2265 | [auto-brochures.com](https://www.auto-brochures.com/makes/Lamborghini/aventador/Lamborghini_int%20Aventador_2014-lp700.pdf#page=26) |
| p1 | 2230 | 2144 | [cache3.arabwheels.sa](https://cache3.arabwheels.sa/system/brochures/872/original/P1_spec_201209_%281%29.pdf#page=33) |
| senna | 2242 | 2153 | [notice-facile.com](https://www.notice-facile.com/en/manual/986383/mclaren%2Bsenna-2018) |

## 原创公路车与拉力车

[查看本组 13 款车身三视图](previews/sections/1.webp)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **swift** | 参照 Suzuki Swift Sport | [轴距 2450](https://www.netcarshow.com/suzuki/2020-swift_sport/) | [前](https://www.thecarexpert.co.uk/suzuki-swift-sport-review/) | [侧](https://www.suzuki.co.jp/accessory_car/catalog-library/swift202309.pdf#page=2) | [后](https://www.seecarsderby.co.uk/used-suzuki-swift-little-eaton-derbyshire-7493530) | 格栅、短舱、掀背 |
| **falcon** | 参照 Toyota GR Yaris | [轴距 2560](https://www.toyota.com.au/-/media/toyota/main-site/vehicle-hubs/gr-yaris/files/20260610_toyota-gr-yaris_spec_table_gtp009886.pdf?rev=c748bf33c5b741a6a8d8890f0742c6ee#page=1) | [前](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-downloads/gr-yaris.pdf#page=33) | [侧](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-downloads/gr-yaris.pdf#page=33) | [后](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-downloads/gr-yaris.pdf#page=33) | 宽前杠、收窄侧窗、后肩 |
| **comet** | 参照 Toyota GR Supra A90 | [车宽 1854](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure/gr-supra.pdf#page=21) | [前](https://www.frimannbiler.dk/media/am2fqmb1/supra.pdf#page=5) | [侧](https://www.frimannbiler.dk/media/am2fqmb1/supra.pdf#page=5) | [后](https://www.frimannbiler.dk/media/am2fqmb1/supra.pdf#page=5) | 前轮峰、双拱顶、短尾 |
| **nomad** | 参照 Ford Ranger Raptor | [轴距 3270](https://www.carz.com.my/cars/ford/ford-ranger-raptor) | [前](https://car.ms/en/photos/ford/ranger/) | [侧](https://car.ms/en/photos/ford/ranger/) | [后](https://car.ms/en/photos/ford/ranger/) | 方鼻、驾驶室、货斗衔接 |
| **thunder** | 参照 Dodge Challenger | [轴距 116.2 英寸](https://www.caranddriver.com/dodge/challenger) | [前](https://car.ms/en/photos/dodge/challenger/) | [侧](https://car.ms/en/photos/dodge/challenger/) | [后](https://car.ms/en/photos/dodge/challenger/) | 双圆灯、车顶、宽尾 |
| **vortex** | 参照 Audi R8 V10 | [轴距 2650](https://www.audi.com/en/the-audi-r8-until-2024-updated-dynamics-for-the-high-performance-sports-car-11734/exterior-design-11737) | [前](https://car.ms/en/photos/audi/r8/) | [侧](https://car.ms/en/photos/audi/r8/) | [后](https://car.ms/en/photos/audi/r8/) | 低格栅、侧刃、尾部散热口 |
| **summit** | 参照 Toyota Land Cruiser 300 | [轴距 2850](https://www.toyota.com.au/-/media/toyota/main-site/vehicle-hubs/lc300/files/20251212_lc300_spec-sheet_gto009437.pdf?rev=ee9c777e27bf406886af41badf5140c7#page=1) | [前](https://www.saharamotorsuae.com/uploads/pdf/211225154082022%20LC300%20VX%20%20VX-R%203.3L%20TT%20AT.pdf#page=3) | [侧](https://www.saharamotorsuae.com/uploads/pdf/211225154082022%20LC300%20VX%20%20VX-R%203.3L%20TT%20AT.pdf#page=3) | [后](https://www.saharamotorsuae.com/uploads/pdf/211225154082022%20LC300%20VX%20%20VX-R%203.3L%20TT%20AT.pdf#page=3) | 宽格栅、长车顶、D 柱 |
| **neon** | 参照 Mazda RX7 FC | [轴距 95.7 英寸](https://www.rx7club.com/new-member-rx-7-technical-256/measurments-rx7-fc-1168630/) | [前](https://www.banzai-racing.com/2010_customers/khrisy_paint.htm) | [侧](https://www.banzai-racing.com/2010_customers/khrisy_paint.htm) | [后](https://www.banzai-racing.com/2010_customers/khrisy_paint.htm) | 翻灯、斜风挡、后窗百叶 |
| **coast** | 参照 Audi RS6 Avant C8 | [轴距 2929](https://emea-dam.audi.com/adobe/assets/urn%3Aaaid%3Aaem%3Aa1c8599b-b5aa-4336-abe0-b86ac85c5a09/original/as/Audi%20RS_6_Avant_mudelid%2C%20standard-%20ja%20lisavarustus_20231020_MY24_ENC.pdf#page=10) | [前](https://car.ms/en/photos/audi/rs6/) | [侧](https://car.ms/en/photos/audi/rs6/) | [后](https://car.ms/en/photos/audi/rs6/) | 前柱、旅行车顶、宽轮肩 |
| **relay** | 参照 Ford Transit Custom | [轴距 3100](https://www.suttonsford.com.au/vehicles/all-new-transit-custom) | [前](https://www.brandricktrucks.co.uk/vehicles/datasheet/2024-24-ford-transit-custom-2-0-280-ecoblue-limited-l1-h1#page=2) | [侧](https://www.brandricktrucks.co.uk/vehicles/datasheet/2024-24-ford-transit-custom-2-0-280-ecoblue-limited-l1-h1#page=2) | [后](https://www.brandricktrucks.co.uk/vehicles/datasheet/2024-24-ford-transit-custom-2-0-280-ecoblue-limited-l1-h1#page=2) | 短鼻、高车顶、双开后门 |
| **pulse** | 参照 Toyota GR010 Hybrid | [车长 4900](https://www.ultimatecarpage.com/spec/7661/Toyota-GR010-Hybrid.html) | [前](https://www.toyota.nl/ontdek-toyota/nieuws/toyota-onthult-nieuwe-le-mans-hypercar) | [侧](https://porschecarshistory.com/wp-content/old/lib/magazines/RE/2021/RE2021-03.pdf#page=12) | [后](https://www.autocar.co.uk/car-news/motorsport/toyotas-new-le-mans-challenger-previews-forthcoming-hypercar) | 独立前轮峰、窄舱、背鳍 |

## 量产车与改装跑车

[原有 14 款车身三视图](previews/sections/2.webp) · [P7 和阿维塔 12 前侧](previews/electric-fastbacks.png) · [后侧](previews/electric-fastbacks-rear.png)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **mjx14303** | [MJX 14303 雪铁龙 C3 WRC](https://www.rcteam.com/products/mjx-hyper-go-citroen-c3-wrc-4wd-rtr-14303) | [2540](../src/content/electric.json) | [模型前 512×432](../public/showroom/mjx14303-f.webp) | [模型侧 768×464](../public/showroom/mjx14303-s.webp) | [模型后 512×432](../public/showroom/mjx14303-r.webp) | 游戏轴距与模型渲染，另见[俯视图](../public/showroom/mjx14303-t.webp)。 |
| **mjx14304** | [MJX 14304 大众 Polo R WRC](https://hobbiesdirect.com.au/products/mjx-rc-hyper-go-volkswagen-polo-r-wrc-rc-rally-car-electric-brushless-4wd-114-scale-rtr-14304-60148) | [2490](../src/content/electric.json) | [模型前 512×432](../public/showroom/mjx14304-f.webp) | [模型侧 768×464](../public/showroom/mjx14304-s.webp) | [模型后 512×432](../public/showroom/mjx14304-r.webp) | 游戏轴距与模型渲染，另见[俯视图](../public/showroom/mjx14304-t.webp)。 |
| **mjx10306** | [MJX 10306 福特野马 Shelby GT500](https://www.imexrc.com/collections/1-10th-scale-bashers/products/mjx-hyper-go-10306-1-10-ford-mustang-shelby-gt500-brushless-rc-drift-car) | [2720](../src/content/electric.json) | [模型前 512×432](../public/showroom/mjx10306-f.webp) | [模型侧 768×464](../public/showroom/mjx10306-s.webp) | [模型后 512×432](../public/showroom/mjx10306-r.webp) | 游戏轴距与模型渲染，另见[俯视图](../public/showroom/mjx10306-t.webp)。 |
| **model3** | Tesla Model 3 Highland | [轴距 2875](https://www.tesla.com/ownersmanual/model3/en_eu/Owners_Manual.pdf#page=213) | [前](https://otomotif.kompas.com/read/2024/05/06/192017015/new-tesla-model-3-highland-hadir-di-indonesia) | [侧](https://www.autocarindia.com/cars/tesla/model-3/images/right-side-view) | [后](https://carfe.tistory.com/entry/%ED%85%8C%EC%8A%AC%EB%9D%BC-%EB%AA%A8%EB%8D%B83-%ED%95%98%EC%9D%B4%EB%9E%9C%EB%93%9C-%EC%8B%A0%ED%98%95-%EC%B6%9C%EC%8B%9C-%EA%B0%80%EA%B2%A9%EC%9D%80-5199%EB%A7%8C%EC%9B%90-%EB%B3%B4%EC%A1%B0%EA%B8%88-%EC%A0%81%EC%9A%A9-%EA%B0%80%EA%B2%A9-4000%EB%A7%8C%EC%9B%90%EB%8C%80) | 无格栅车鼻、弧顶、C 形灯 |
| **su7** | Xiaomi SU7 | [轴距 3000](https://new-ams.c.mi.com/global/post/881132) | [前](https://www.sayarabay.com/new-cars/xiaomi/su7/images) | [侧](https://www.sayarabay.com/new-cars/xiaomi/su7/images) | [后](https://www.sayarabay.com/new-cars/xiaomi/su7/images) | 翼子板、窗肩、尾灯带 |
| **mega** | Li Auto Mega | [车长 5350](https://ir.lixiang.com/static-files/2fb3ce2e-c59b-42d6-9762-60495b5a4f6d#page=8) | [前](https://www.sohu.com/a/729655844_114596) | [侧](https://www.zigwheels.ph/new-cars/li-auto/mega/images) | [后](https://www.zigwheels.ph/new-cars/li-auto/mega/images) | 前风挡下缘、滑门、后窗宽 |
| **avatr12** | 阿维塔 12 | [轴距 3020](https://avatregypt.com/pdf/AVATR-12-2027.pdf#page=10) | [前](https://img3.autoimg.cn/chejiahaodfs/g34/M04/56/E4/autohomecar__ChtpWGnaL6mAMGWNAA7G1uMz6lk667.jpg) | [侧](https://image.made-in-china.com/2f0j00lnhoUeSYlckN/Intelligent-Three-Lidar-Rwd-Avatr-12-Electric-Auto-Car.jpg) | [后](https://image.made-in-china.com/2f0j00mMSVeApJyqGa/2024-Electric-Car-Secondhand-Car-Electric-Vehicle-Secondhand-Car-2024-Avatr-12-700km-Used-Vehicles-Electric-Cars.jpg) | 双层日行灯、前翼子板饰条、封闭尾门和分离式尾灯。 |
| **a6l** | Audi A6L C8 | [轴距 3024](https://www.audichina.cn/content/dam/OneWeb/faw_vw/pdf/2025/a6l_new/A6L_%E8%BD%A6%E5%9E%8B%E6%8A%98%E9%A1%B5.pdf#page=14) | [前](https://www.drom.ru/catalog/audi/a6/g_2019_21204/) | [侧](https://car.ms/en/photos/audi/a6/) | [后](https://www.sohu.com/a/765438133_121444) | 格栅上沿、长后门、尾厢转角 |
| **a7** | Audi A7 Sportback C8 | [轴距 2926](https://emea-dam.audi.com/adobe/assets/urn%3Aaaid%3Aaem%3Ab9fb8bac-6b3c-4d4c-9daa-16196206a464/original/as/New_A7_Sportback_brochure_2018.pdf#page=77) | [前](https://car.ms/en/photos/audi/a7/) | [侧](https://car.ms/en/photos/audi/a7/) | [后](https://car.ms/en/photos/audi/a7/) | 灯眉、溜背收束、贯穿灯 |
| **m4** | BMW M4 G82 | [轴距 2857](https://www.bmw.ch/content/dam/bmw/marketCH/bmw_ch/brochure/fr_CH/newvehicles/2024/G82_G83_M4_Juli_2024_F_V5.pdf.asset.1721991383565.pdf#page=21) | [前](https://car.ms/en/photos/bmw/m4/) | [侧](https://car.ms/en/photos/bmw/m4/) | [后](https://car.ms/en/photos/bmw/m4/) | 双肾外缘、顶弧、后肩 |
| **amggt** | Mercedes AMG GT Black Series | [轴距 103.7 英寸](https://www.caranddriver.com/reviews/a34262735/2021-mercedes-amg-gt-black-series-drive/) | [前](https://www.netcarshow.com/Mercedes-Benz-AMG_GT_Black_Series-2021-Front.395da237.jpg) | [侧](https://www.netcarshow.com/Mercedes-Benz-AMG_GT_Black_Series-2021-Side_Profile.395da237.jpg) | [后](https://www.netcarshow.com/Mercedes-Benz-AMG_GT_Black_Series-2021-Rear.395da237.jpg) | 直瀑格栅、长机盖、宽后轮拱 |
| **p911** | Porsche 911 992 | [轴距 2450](https://www.stuttcars.com/porsche-911-992-the-story/) | [前](https://www.carsales.com.au/cars/porsche/911/992-series/white-colour/) | [侧](https://www.bavariamotors.be/nl/wagen/852-porsche-992-dakar-burmester-bucket-seats-sport-package/download#page=6) | [后](https://www.bavariamotors.be/nl/wagen/852-porsche-992-dakar-burmester-bucket-seats-sport-package/download#page=6) | 圆灯峰、后窗弧度、尾灯下方 |
| **gtr** | Nissan GT-R R35 | [车长 4710](https://www.nissan-cdn.net/content/dam/Nissan/pr/Owners-manuals/gt-r/2018-GTR-owner-manual.pdf#page=364) | [前](https://collectingcars.com/for-sale/2017-nissan-r35-gt-r-1) | [侧](https://hm-r.co.jp/shop/used/nissan/gt-r/r35/) | [后](https://www.pistonheads.com/buy/auction/18163173) | 机盖脊线、折角后窗、四圆灯 |
| **f458** <br>laferrari | Ferrari 458 Italia | [轴距 2650](https://www.rossocorsa.com/wp-content/uploads/2023/03/458italia.pdf#page=26) | [前](https://preowned.ferrari.com/es-ES/a/europa/ferrari-segunda-mano/gran-breta-a/graypaul-nottingham/458-italia/ZFF67NHC000184804-1758193618386) | [侧](https://www.automobilesreview.com/auto-news/ferrari-458-italia/16642/) | [后](https://driveflux.com/cars/malaysia/ferrari--458-italia--V3XKSHJSD) | 头灯沟槽、车门凹面、后轮峰 |
| **aventador** | Lamborghini Aventador LP700 | [车长 4780](https://www.ultimatecarpage.com/spec/4644/Lamborghini-Aventador-LP700-4.html) | [前](https://www.drivingemotions.com/2012-lamborghini-aventador-lp700-4-lp-700-4-c-431.htm) | [侧](https://pmgmoto.pl/cars/lamborghini-aventador-lp-700-4?pdf=#page=3) | [后](https://www.theluxurycollectionwc.com/used-vehicle-2014-lamborghini-aventador-lp700-4-c-61/?srsltid=AfmBOoqNEp_UtLvZYkRzQso9OLo-qxRexuqpDfroNNV4b1puCiN_Lyla) | 楔形前盖、侧进气、后肩 |
| **p1** | McLaren P1 | [轴距 2670](https://www.ultimatecarpage.com/spec/5457/McLaren-P1.html) | [前](https://www.autotrader.co.uk/dealers/kent/orpington/european-prestige-uk-10030983) | [侧](https://carplusautoblog.com/mclaren-p1-here-are-the-first-official-pictures/) | [后](https://carplusautoblog.com/mclaren-p1-here-are-the-first-official-pictures/) | 弯月灯、气泡舱、尾翼下沿 |
| **veyron** | Bugatti Veyron | [轴距 106.7 英寸](https://www.caranddriver.com/reviews/a15152105/bugatti-veyron-164-road-test/) | [前](https://commons.wikimedia.org/wiki/File%3ABugatti_Veyron_16.4_%E2%80%93_Frontansicht%2C_5._April_2012%2C_D%C3%BCsseldorf.jpg) | [侧](https://www.bavariamotors.be/index.php/fr/voiture/790-bugatti-veyron-164-first-owner-german/telecharger#page=8) | [后](https://www.bavariamotors.be/index.php/fr/voiture/790-bugatti-veyron-164-first-owner-german/telecharger#page=8) | 马蹄格栅、双色弧面、尾部进气 |

## 原创赛车

[查看本组 8 款车身三视图](previews/sections/3.webp)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **kite** <br>kitemiami · kitevegas · kitepeach · f12022 | 参照 VCARB 01 | [2024 轴距上限 3600](https://api.fia.com/sites/default/files/fia_2024_formula_1_technical_regulations_-_issue_7_-_2024-07-31.pdf#page=15) | [前](https://kabaroto.com/post/read/rb-team-ganti-nama-dan-luncurkan-mobil-baru-vcarb-01-untukf-ormula-1-2024) | [侧](https://www.gpblog.com/en/news/visa-cash-app-rb-presents-livery-f1-season-2024-vcarb-01.html) | [后](https://motorsport.uol.com.br/f1/news/por-que-o-vcarb-01-da-rb-nao-e-uma-copia-direta-da-red-bull/10574311/) | 鼻锥、侧箱、尾翼 |
| **chisel** | 参照 Audi R8 V10 | [轴距 2650](https://www.audi.com/en/the-audi-r8-until-2024-updated-dynamics-for-the-high-performance-sports-car-11734/exterior-design-11737) | [前](https://car.ms/en/photos/audi/r8/) | [侧](https://car.ms/en/photos/audi/r8/) | [后](https://car.ms/en/photos/audi/r8/) | 低格栅、侧刃、尾部散热口 |
| **quartz** | 参照 Toyota GR Yaris | [轴距 2560](https://www.toyota.com.au/-/media/toyota/main-site/vehicle-hubs/gr-yaris/files/20260610_toyota-gr-yaris_spec_table_gtp009886.pdf?rev=c748bf33c5b741a6a8d8890f0742c6ee#page=1) | [前](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-downloads/gr-yaris.pdf#page=33) | [侧](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-downloads/gr-yaris.pdf#page=33) | [后](https://www.toyota.co.uk/content/dam/toyota/nmsc/united-kingdom/brochure-downloads/gr-yaris.pdf#page=33) | 宽前杠、收窄侧窗、后肩 |
| **anvil** | 参照 Hoonitruck Ford F150 Ken Block | [20 英寸轮圈](https://www.caranddriver.com/news/a24181587/ken-block-hoonitruck-ford-f-150/) | [前](https://www.roadandtrack.com/car-culture/g36730362/ken-block-hoonitruck-image-gallery/) | [侧](https://fr.motor1.com/news/514606/ford-f150-hoonitruck-ken-block/) | [后](https://www.roadandtrack.com/car-culture/g36730362/ken-block-hoonitruck-image-gallery/) | 低前杠、单排座、斜撑 |
| **laurel** | 参照 AC Cobra | [轴距 2286](https://auta5p.eu/lang/en/katalog/auto.php?idf=AC-Cobra-260-28597) | [前](https://www.carswp.com/wallpapers-ac-cobra-289-roadster-mkiii-1966-150046) | [侧](https://www.accobracr3519.com/2019/) | [后](https://www.accobracr3519.com/2019/) | 椭圆口、低风挡、圆后翼 |
| **clipper** | 参照 [Porsche 917 LH long tail](https://commons.wikimedia.org/wiki/Category%3APorsche_917LH_in_the_Porsche-Museum_%282009%29) | [车长 4780](https://www.ixocollections.com/en/magazine/porsche-917-l-1971) | [前](https://commons.wikimedia.org/wiki/File%3APorsche_917LH_front_Porsche_Museum.jpg) | [侧](https://cdn.shopify.com/s/files/1/0905/5702/2506/files/Crubile_CC_81-Sport-Porsche-917s-and-911s-17.jpg?v=1739214141) | [后](https://cdn.shopify.com/s/files/1/0905/5702/2506/files/Crubile_CC_81-Sport-Porsche-917s-and-911s-18.jpg?v=1739214149) | 低车头、中央座舱、长尾 |
| **spire** | 参照 Peugeot 208 T16 Pikes Peak | [轴距 2695](https://www.pistonheads.com/news/general-pistonheads/peugeot-208-t16-tech-spec/27596) | [前](https://www.evo.co.uk/peugeot/208/5268/peugeot-208-t16-pikes-peak-specs-pictures) | [侧](https://porschecarshistory.com/wp-content/old/lib/magazines/RE/2013/RE2013-06.pdf#page=10) | [后](https://www.feline208.net/photos/sport/peugeot-208-t16-pikes-peak/peugeot-208-t16-pikes-peak-2-012.jpg.html) | 前铲、短舱、宽翼 |
| **mammoth** | 参照 MAN TGS / FIA 卡车赛车 | [最低质量 5300 kg](https://www.gtcupseries.com/wp-content/uploads/2026/06/ETRC-Event-presentation.pdf#page=5) | [前](https://cdn.prod.website-files.com/635797458d5d83a4242f16f2/66939f04a553213805f73c70_RK1X6174.jpg) | [侧](https://cdn.prod.website-files.com/635797458d5d83a4242f16f2/6450e49886b47e3e5a1c4c9d_RK3X0976.jpg) | [后](https://cdn.prod.website-files.com/635797458d5d83a4242f16f2/68c53e04c05f816a75972891_RK3X7565.jpg) | 平头、驾驶室、裸车架 |

## 运动版与俱乐部赛车

[查看本组 11 款车身三视图](previews/sections/4.webp)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **su7ultra** <br>su7prototype · su7evar | Xiaomi SU7 Ultra | [车长 5115](https://www.autobay.com.cn/products/xiaomi-su7-ultra.html) | [前](https://commons.wikimedia.org/wiki/Category%3AXiaomi_SU7_Ultra) | [侧](https://commons.wikimedia.org/wiki/Category%3AXiaomi_SU7_Ultra) | [后](https://commons.wikimedia.org/wiki/Category%3AXiaomi_SU7_Ultra) | 双层前铲、宽肩、固定翼 |
| **gt3rs** <br>gt3rsmist · rs992 | Porsche 911 GT3 RS 992 | [轴距 2457](https://download.newsroom.porsche.com/dam/jcr%3A1d390f77-93c3-49c0-89c7-634f5f02b26a/S22_3515_en.pdf#page=3) | [前](https://www.bavariamotors.be/fr/voiture/1010-porsche-992-gt3-rs/telecharger#page=6) | [侧](https://www.bavariamotors.be/fr/voiture/1010-porsche-992-gt3-rs/telecharger#page=6) | [后](https://www.bavariamotors.be/fr/voiture/1010-porsche-992-gt3-rs/telecharger#page=6) | 前盖风道、后肩、宽翼 |
| **ae86** | Toyota Sprinter Trueno AE86 | [轴距 2400](https://go2id.net/PG/AE86.php) | [前](https://collectingcars.com/for-sale/1985-toyota-ae86-sprinter-trueno) | [侧](https://ucar.carview.yahoo.co.jp/model/toyota/sprinter-trueno/9214066276UA/) | [后](https://collectingcars.com/for-sale/1985-toyota-ae86-sprinter-trueno) | 翻灯、直腰线、斜背 |
| **m4clubsport** | BMW M4 G82 | [轴距 2857](https://www.bmw.ch/content/dam/bmw/marketCH/bmw_ch/brochure/fr_CH/newvehicles/2024/G82_G83_M4_Juli_2024_F_V5.pdf.asset.1721991383565.pdf#page=21) | [前](https://car.ms/en/photos/bmw/m4/) | [侧](https://car.ms/en/photos/bmw/m4/) | [后](https://car.ms/en/photos/bmw/m4/) | 双肾外缘、顶弧、后肩 |
| **huracan** | Lamborghini Huracan | [轴距 2620](https://www.lamborghini.com/original/DAM/lamborghini/facelift_2019/model_detail/huracan/tecnica/2024/03_27_brochure/HURACAN%20TECNICA_DIGITAL_BROCHURE_DE_2024.pdf#page=31) | [前](https://www.carwale.com/lamborghini-cars/huracan-evo/images/outerview/) | [侧](https://www.carwale.com/lamborghini-cars/huracan-evo/images/outerview/) | [后](https://www.carwale.com/lamborghini-cars/huracan-evo/images/outerview/) | 低鼻、斜柱、后轮进气 |
| **r35zero** | Nissan GT-R R35 | [车长 4710](https://www.nissan-cdn.net/content/dam/Nissan/pr/Owners-manuals/gt-r/2018-GTR-owner-manual.pdf#page=364) | [前](https://collectingcars.com/for-sale/2017-nissan-r35-gt-r-1) | [侧](https://hm-r.co.jp/shop/used/nissan/gt-r/r35/) | [后](https://www.pistonheads.com/buy/auction/18163173) | 机盖脊线、折角后窗、四圆灯 |
| **senna** | McLaren Senna | [车长 4744](https://asset.moto.it/pricelist/auto/0b9a80156b709210e015540cd351bf71/scheda-tecnica-2019.pdf#page=1) | [前](https://www.rmd.be/getcarpdf.php?c=242#page=2) | [侧](https://www.rmd.be/getcarpdf.php?c=242#page=2) | [后](https://www.rmd.be/getcarpdf.php?c=242#page=2) | 前导流口、透明舱、尾翼 |
| **a3sport** | Audi A3 Sportback 8Y | [轴距 2635](https://media.audi.com/is/content/audi/nemo/nz/specifications/2024-October/A3%20Sportback%20MY25%20Specifications%200.1.pdf#page=1) | [前](https://car.ms/en/photos/audi/a3/) | [侧](https://car.ms/en/photos/audi/a3/) | [后](https://car.ms/en/photos/audi/a3/) | 窄灯、后排车窗、短尾 |
| **brz** <br>brzstars · brzsilver | Subaru BRZ ZD8 | [轴距 2575](https://scdam.subaru.jp/20241226/20241226161759brz_specifications.pdf#page=2) | [前](https://www.carsales.com.au/cars/subaru/brz/zd8-series/silver-colour/) | [侧](https://www.dailyrevs.com/cars/2022-subaru-brz-japanese-version) | [后](https://www.stewarttoyota.com.au/cars/used-blue-2022-subaru-brz-u004036) | 低机盖、短三角窗、尾翼根部 |
| **supragt500** <br>supradenso | Toyota GR Supra GT500 Denso | [轴距 2750](https://www.medialook.co.kr/en-us/articles/42255) | [前](https://commons.wikimedia.org/wiki/File%3AThe_frontview_of_Toyota_GR_Supra_GT500.jpg) | [图纸](https://www.sard.co.jp/pdf/SARD_News_20250309.pdf#page=2) | [后](https://commons.wikimedia.org/wiki/File%3AThe_rearview_of_Toyota_GR_Supra_GT500.jpg) | 长前铲、低座舱、翼架 |

## GT 赛事

[查看本组 13 款车身三视图](previews/sections/5.webp)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **amggt3** <br>amgbull · amgblk · amgrowe · amgcamo · amg711 · amgpudding · amgredsuns · amgpetronas · amgbull3 | Mercedes AMG GT3 2020 | [最大车长 4746](https://customerracing.mercedes-amg.com/dam/acr/dokumente/2022/2022_GT3-GT4_Brochure.pdf/_jcr_content/renditions/original.1649340239132./2022_GT3-GT4_Brochure.pdf#page=11) | [前](https://www.motorauthority.com/news/1123722_mercedes-amg-rolls-out-a-sharper-gt3-race-car-for-2020-motorsport-season) | [侧](https://www.mercedes-amg.com/en/mercedes-amg-gt3) | [后](https://www.mercedes-amg.com/en/mercedes-amg-gt3) | 宽前口、后移座舱、尾翼支架 |
| **gt3r** <br>gt3rsakura · gt3reva · gt3rconspit · gt3r75 · gt3rtempo · gt3rrex · gt3racid · gt3rbox · gt3rworks · gt3rpinky | Porsche 911 GT3 R 992 | [轴距 2507](https://newsroom.porsche.com/en/2022/motorsports/porsche-911-gt3-r-generation-992-customer-racing-car-premiere-29201.html) | [前](https://response.jp/article/2022/08/07/360523.html) | [侧](https://autotrader.co.nz/news/next-gen-porsche-911-gt3-r-unveiled) | [后](https://www.automobilesreview.com/pictures/porsche/2023-911-gt3-r/) | 圆灯、赛车窗、后轮峰 |
| **f296** <br>f296rosso · f296oro · f296piloti · f296win · f296shell | Ferrari 296 GT3 | [轴距 2660](https://www.gt-world-challenge-europe.com/news/2378/ferrari-296-gt3-a-v6-for-a-new-sporting-history?filter_meeting_id=94&filter_team_news=0) | [前](https://www.gt-world-challenge-europe.com/news/2378/ferrari-296-gt3-a-v6-for-a-new-sporting-history) | [侧](https://www.pistonheads.com/news/motorsport/ferrari-296-gt3-replaces-488-racer/46016) | [后](https://www.carexpert.com.au/car-comparisons/1200hp-ram-trx-vs-ferrari-296-gt3-race-car-drag-race) | 短灯眉、座舱宽、散热口 |
| **z4gt3** | BMW Z4 GT3 | [车长 4387](https://www.press.bmwgroup.com/global/article/attachment/T0218003EN/310495#page=15) | [前](https://en.vmax.si/2023/12/25/This-crazy-BMW-Z4-GT3-is-equipped-with-a-potent-Mercedes-V12-engine/) | [侧](https://alphacoders.com/bmw-z4-gt3) | [后](https://www.autocar.co.uk/car-news/new-cars/bmw-z4-gt3-race-cars-delivered) | 长车头、短顶、后轮拱 |
| **mustanggt3** <br>mustang63 · mustang64 · jetv8 | Ford Mustang GT3 | [5.4 L V8](https://www.ford.com/performance/mustang-gt3/) | [前](https://www.mustang7g.com/mustang-gt3-formally-unveiled-at-le-mans-%F0%9F%8F%81/) | [侧](https://porschecarshistory.com/wp-content/old/lib/magazines/autosport/2023/06/AS2023.06.15.pdf#page=7) | [后](https://www.automobilesreview.com/pictures/ford/2024-mustang-gt3-racecar/wallpaper-26.html) | 机盖凸脊、斜背、三道尾灯 |
| **r8lms** <br>r8rowe · r8snap · r8cat · r8sport15 · r8azure | Audi R8 LMS GT3 Evo II | [轴距 2700](https://www.audi.com/system/production/uploaded_files/19524/file/67ea5c3c3f39843fe4e3bff0fafc4061e850759f/210714_Basisinfo_Audi_R8_LMS_GT3_2021_GB.pdf?1626851412=&disposition=attachment#page=8) | [前](https://ccdiscussion.com/t/2021-2022-audi-r8-lms-gt3-evo-ii/58436) | [侧](https://intpik.ru/audi/r8/lms/evo/) | [后](https://8speed.net/audi/17468838) | 前角、侧刃、尾部格栅 |
| **m4gt3** <br>m4gt388 · m4robo · m4helix · m4panther · m4works · m4blue33 · m4pixel · m4lmgt3 | BMW M4 GT3 EVO | [轴距 2917](https://www.bmw-m.com/en/fastlane/motorsport/race-cars/bmw-m4-gt3-evo.html) | [前](https://www.automarket.ro/stiri/noul-bmw-m4-gt3-evo-noua-versiune-destinata-competitiei-va-debuta-in-2025-118269.html) | [侧](https://commons.wikimedia.org/wiki/File%3AM4GT3_Side_and_Rear.jpg) | [后](https://www.autoevolution.com/news/new-bmw-m4-gt3-evo-is-longer-than-the-old-m5-wider-than-a-ferrari-enzo-and-pure-madness-234658.html) | 宽翼子板、车顶宽、尾灯高度 |
| **m4gaha** | BMW M4 GT3 GAHA RACING #6 | [2917](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/m4gaha-front.webp) | [模型侧 980×440](previews/gt-grid/m4gaha-side.webp) | [模型后 510×440](previews/gt-grid/m4gaha-rear.webp) |
| **hevo2** <br>hgold · hart · hwar · hpertamina | Lamborghini Huracan GT3 EVO2 | [自然吸气 V10](https://www.lamborghini.com/en-en/motorsport/motorsport-models/huracan-gt3-evo2) | [前](https://www.carandbike.com/news/lamborghini-reveals-new-huracan-gt3-evo2-race-car-2945043) | [侧](https://carcard.cz/en/lamborghini/2022-huracan_gt3_evo2) | [后](https://www.evo.co.uk/lamborghini/huracan/204780/lamborghini-squadra-corse-huracan-gt3-evo2-racer-revealed-pictures) | 低车头、顶置进气、尾部导流 |
| **nismogt3** <br>nismo23 · nismosilver | Nissan GT-R Nismo GT3 | [轴距 2817](https://www.nismo.co.jp/en/products/customerracing/pdf/nissan_gtr_nismo_gt3_2018-spec_en.pdf#page=12) | [前](https://www.nismo.co.jp/en/products/customerracing/pdf/nissan_gtr_nismo_gt3_2018-spec_en.pdf#page=12) | [侧](https://www.nismo.co.jp/products/customerracing/pdf/nissan_gtr_nismo_gt3_2018-spec_jp.pdf#page=20) | [后](https://www.nismo.co.jp/en/products/customerracing/pdf/nissan_gtr_nismo_gt3_2018-spec_en.pdf#page=12) | 前翼曲面、宽侧裙、尾灯位置 |
| **z06gt3** | Corvette Z06 GT3.R | [轴距 2722](https://www.tfsport.co.uk/cars-details-corvette-gt3.php) | [前](https://www.24h-lemans.com/en/news/eye-catching-chevrolet-corvettes-appearing-at-the-24-hours-of-le-mans-since-2000-59308) | [图纸](https://storage.googleapis.com/ecm-prod/assets/1/course/4930/2025-fia-wec-6-hours-of-imola-spotter-guide-v2_3857e5.pdf#page=2) | [后](https://news.gm.com/home.detail.html/Pages/news/us/en/2023/jun/0626-corvette-racing1.html) | 尖灯、进气切面、后轮拱 |
| **rcfgt3** | Lexus RC F GT3 | [轴距 2770](https://toyotagazooracing.com/gt3/lexusrcfgt3/) | [前](https://toyotagazooracing.com/jp/gt3/lexusrcfgt3/) | [侧](https://www.autoevolution.com/news/2017-lexus-rc-f-gt3-revealed-by-gazoo-at-tokyo-auto-salon-114797.html) | [后](https://wallpapercrafter.com/1382191-4k-race-track-lexus-rc-f-gt3-race-car-4k.html) | 纺锤格栅、前柱、后肩 |
| **m720gt3** <br>m720gulf · m720evo03 | McLaren 720S GT3 Evo | [轴距 2696](https://mclaren.pagetiger.com/coeljug/1/page3.htm) | [前](https://www.pfaffmotorsports.com/2024-car/project-one-f5w4d-8yswt) | [侧](https://www.zastavki.com/eng/Auto/McLaren/wallpaper-170812-2.htm) | [后](https://felixdicit.com/west-mclaren-evo-acc-custom-livery/) | 灯腔、侧进气、细尾灯 |
| **bentleygt3** <br>bentleysilver | Bentley Continental GT3 2018 | [车长 4860，车宽 2045，车高 1355](https://www.ultimatecarpage.com/spec/6963/Bentley-Continental-GT3.html) | [前](https://cimg1.ibsrv.net/ibimg/hgm/1920x1080-1/100/632/bentley-continental-gt_100632053.jpg) | [侧](https://images7.alphacoders.com/913/913633.jpg) | [后](https://www.hdcarwallpapers.com/download/2018_bentley_continental_gt3_4k_8-3840x2160.jpg) | 双圆灯、菱形网格与后轮前方的侧排气。 |
| **vantagegt3** <br>vantageheritage · vantageamr | Aston Martin Vantage GT3 2024 | [4.0 L V8](https://www.astonmartin.com/en-us/our-world/news/2024/2/12/state-of-the-art-aston-martin-vantage-gt3-spearheads-new-era-in-top-flight-gt-racing) | [前](https://hdqwalls.com/wallpaper/1920x1080/aston-martin-vantage-gt3-2024) | [侧](https://hdqwalls.com/wallpaper/3840x2400/aston-martin-vantage-gt3-2024-8k) | [后](https://www.carsales.com.au/editorial/details/rapid-new-2024-aston-martin-vantage-revealed-144520/) | 宽格栅、短顶、尾灯折角 |

## 概念车与超级跑车

[查看本组 11 款车身三视图](previews/sections/6.webp)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **bugattivgt** | Bugatti Vision Gran Turismo show car | [W16 四驱](https://newsroom.bugatti.com/api/en/press-releases/pdf/world-premiere-at-frankfurt-motor-show-2015#page=4) | [前](https://www.topgear.com/car-news/frankfurt-motor-show/bugatti-vision-gran-turismo-and-itll-do-250mph) | [侧](https://www.automobilesreview.com/auto-news/bugatti-vision-gran-turismo-frankfurt-video/108243/) | [后](https://commons.wikimedia.org/wiki/File%3AFestival_automobile_international_2016_-_Bugatti_Vision_Gran_Turismo_-_029.jpg) | 马蹄格栅、侧面弧线、横灯 |
| **tomahawkx** | SRT Tomahawk X | [设计车长 5040、轴距 2988](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/attachments/SRTTomahawk_specsgs2fravp517hdd3gpocokdd5kq.pdf#page=1) | [设计](https://www.evo.co.uk/news/16079/srt-tomahawk-vision-gran-turismo-hits-the-virtual-track) | [设计](https://www.evo.co.uk/news/16079/srt-tomahawk-vision-gran-turismo-hits-the-virtual-track) | [设计](https://www.evo.co.uk/news/16079/srt-tomahawk-vision-gran-turismo-hits-the-virtual-track) | 独立前轮峰、窄舱、主动翼 |
| **valkyrie** | Aston Martin Valkyrie | [轴距 109 英寸](https://www.caranddriver.com/reviews/a43138679/2022-aston-martin-valkyrie-drive/) | [前](https://www.sayarabay.com/new-cars/aston-martin/valkyrie/images) | [侧](https://www.sayarabay.com/new-cars/aston-martin/valkyrie/images) | [后](https://www.sayarabay.com/new-cars/aston-martin/valkyrie/images) | 独立轮峰、水滴座舱、尾部通道 |
| **fvision75** | Ferrari Vision Gran Turismo | [V6 混动概念](https://www.ferrari.com/content/dam/ferrari-fcom/old/pdf/CS_Ferrari_Vision_Gran_Turismo_gbr.pdf#page=1) | [展车前](https://asset.watch.impress.co.jp/img/car/docs/1459/031/03_o.jpg) | [展车侧](https://asset.watch.impress.co.jp/img/car/docs/1459/031/06_o.jpg) | [展车后](https://asset.watch.impress.co.jp/img/car/docs/1459/031/07_o.jpg) | 锐角车鼻、单座舱、后导流面 |
| **jaguarsv** | Jaguar Vision GT SV | [轴距 2721](https://www.topgear.com/car-news/concept/jaguar-vision-gt-sv-ultimate-virtual-racer) | [前](https://www.jaguar.dk/om-jaguar/nyheder/vision-gran-turismo) | [侧](https://jagclub.co.za/wp-content/uploads/2021/02/Jaguar-Magazine_01_2021.pdf#page=29) | [后](https://jagclub.co.za/wp-content/uploads/2021/02/Jaguar-Magazine_01_2021.pdf#page=29) | 低前翼、长车侧、水平长尾 |
| **tomahawkr** | SRT Tomahawk GTS-R | [设计车长 5040、轴距 2988](https://s3.amazonaws.com/chryslermedia.iconicweb.com/mediasite/attachments/SRTTomahawk_specsgs2fravp517hdd3gpocokdd5kq.pdf#page=1) | [设计](https://www.evo.co.uk/news/16079/srt-tomahawk-vision-gran-turismo-hits-the-virtual-track) | [设计](https://www.evo.co.uk/news/16079/srt-tomahawk-vision-gran-turismo-hits-the-virtual-track) | [设计](https://www.evo.co.uk/news/16079/srt-tomahawk-vision-gran-turismo-hits-the-virtual-track) | 独立前轮峰、窄舱、主动翼 |
| **corvettecx** | Corvette CX / CX.R | [概念车顶低于 41 英寸](https://news.gm.com/home.detail.html/Pages/news/us/en/2025/aug/0815-Corvette-CX-CX-R-Vision-Gran-Turismo-concepts-future-Corvette-design.html) | [前](https://www.carmagazine.co.uk/car-news/first-official-pictures/chevrolet/cx-concept/) | [侧](https://www.carmagazine.co.uk/car-news/first-official-pictures/chevrolet/cx-concept/) | [后](https://www.autoweek.com/news/g65797134/concept-reveals-at-monterey-car-week/) | 分离轮峰、气泡舱、宽尾翼 |
| **missionx** | Porsche Mission X concept | [轴距 2730](https://pnr-prd2-pub1.newsroom.porsche.com/dam/jcr%3Ada16c0b9-15c7-452b-bf3e-5643a71182a7/Pressemappe_Mission_X_EN.pdf.PDF#page=6) | [前](https://www.auto-medienportal.net/artikel/load/pdf/62425#page=3) | [侧](https://www.auto-medienportal.net/artikel/load/pdf/62425#page=3) | [后](https://www.auto-medienportal.net/artikel/load/pdf/62425#page=3) | 竖置灯、透明舱罩、横尾灯 |
| **mclarenvgt** | McLaren Solus GT | [Solus GT 5.2 L V10](https://cars.mclaren.com/us-en/mclaren-solus-gt) | [前](https://evomagazine.pl/galeria-mclaren-solus-gt%2Cgid%2C671/680) | [侧](https://www.motorsportmagazine.com/articles/sports-cars/mclaren-solus-gt-turns-virtual-into-200mph-rule-breaking-reality/) | [后](https://autoc-one.jp/news/5014233/) | 座舱、轮罩及底部通道 |
| **fvision** | Ferrari Vision Gran Turismo | [V6 混动概念](https://www.ferrari.com/content/dam/ferrari-fcom/old/pdf/CS_Ferrari_Vision_Gran_Turismo_gbr.pdf#page=1) | [展车前](https://asset.watch.impress.co.jp/img/car/docs/1459/031/03_o.jpg) | [展车侧](https://asset.watch.impress.co.jp/img/car/docs/1459/031/06_o.jpg) | [展车后](https://asset.watch.impress.co.jp/img/car/docs/1459/031/07_o.jpg) | 锐角车鼻、单座舱、后导流面 |
| **corvettecxr** | Corvette CX / CX.R | [概念车顶低于 41 英寸](https://news.gm.com/home.detail.html/Pages/news/us/en/2025/aug/0815-Corvette-CX-CX-R-Vision-Gran-Turismo-concepts-future-Corvette-design.html) | [前](https://www.carmagazine.co.uk/car-news/first-official-pictures/chevrolet/cx-concept/) | [侧](https://www.carmagazine.co.uk/car-news/first-official-pictures/chevrolet/cx-concept/) | [后](https://www.autoweek.com/news/g65797134/concept-reveals-at-monterey-car-week/) | 分离轮峰、气泡舱、宽尾翼 |

## 越野车与皮卡

[查看本组 11 款车身三视图](previews/sections/7.webp)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **g63** | Mercedes G63 W463 | [轴距 2890](https://www.kunzmann.de/tiny/Marken/Mercedes_Benz/G_Klasse/Mercedes-Benz-Preisliste-G-Klasse-W463.pdf#page=59) | [前](https://www.bavariamotors.be/en/car/1307-mercedes-benz-g63-amg-citrine-brown-magno-burmester-night-package/download#page=6) | [侧](https://www.bavariamotors.be/en/car/1307-mercedes-benz-g63-amg-citrine-brown-magno-burmester-night-package/download#page=6) | [后](https://www.bavariamotors.be/en/car/1307-mercedes-benz-g63-amg-citrine-brown-magno-burmester-night-package/download#page=6) | 圆灯和方翼、平直门板、备胎 |
| **defender** | Land Rover Defender 110 L663 | [展开镜宽 2105](https://www.landrover.com/content/dam/lrdx/pdfs/xi/Land-Rover-Defender-WLTP-Insert-1L6632350000WXXEN01P.pdf#page=37) | [前](https://www.carwale.com/land-rover-cars/defender/images/outerview/) | [侧](https://www.carwale.com/land-rover-cars/defender/images/outerview/) | [后](https://www.carwale.com/land-rover-cars/defender/images/outerview/) | 宽肩、直立窗框、侧开尾门 |
| **landcruiser** | Toyota Land Cruiser 300 | [轴距 2850](https://www.toyota.com.au/-/media/toyota/main-site/vehicle-hubs/lc300/files/20251212_lc300_spec-sheet_gto009437.pdf?rev=ee9c777e27bf406886af41badf5140c7#page=1) | [前](https://www.saharamotorsuae.com/uploads/pdf/211225154082022%20LC300%20VX%20%20VX-R%203.3L%20TT%20AT.pdf#page=3) | [侧](https://www.saharamotorsuae.com/uploads/pdf/211225154082022%20LC300%20VX%20%20VX-R%203.3L%20TT%20AT.pdf#page=3) | [后](https://www.saharamotorsuae.com/uploads/pdf/211225154082022%20LC300%20VX%20%20VX-R%203.3L%20TT%20AT.pdf#page=3) | 宽格栅、长车顶、D 柱 |
| **wrangler** | Jeep Wrangler JL | [轴距 3008 或 2460](https://stellantis-wn2025-assetlib.s3.amazonaws.com/resources/2025_JP_Wrangler_SP.pdf#page=7) | [前](https://car.ms/en/photos/jeep/wrangler/) | [侧](https://car.ms/en/photos/jeep/wrangler/) | [后](https://car.ms/en/photos/jeep/wrangler/) | 七孔前脸、外露轮眉、尾门 |
| **wrangler318** | Jeep 牧马人 318 改装模型 | [2950](../src/content/offroad.json) | [模型前 857×1002](../public/showroom/wrangler318-f.webp) | [模型侧 894×761](../public/showroom/wrangler318-s.webp) | [模型后 830×968](../public/showroom/wrangler318-r.webp) | 游戏轴距，双门长轴、斜眉格栅、车顶货网和背负式备胎 |
| **bronco** | Ford Bronco 2 door | [双门轴距 100.4 英寸](https://www.ford.com/suvs/bronco/cmp-compare-1/cmp-compare-1/) | [前](https://www.sohu.com/a/586843280_151980) | [侧](https://teamiu.com/products/dv8-offroad-21-23-ford-bronco-2-door-pinch-weld-covers) | [后](https://www.bronco6g.com/forum/threads/2023-badlands-2-door-7mt-lux-hardtop-31k-miles-44-500.130681/) | 圆灯、短轴箱体、备胎 |
| **mjxh12y** | [MJX H12Y+](https://www.imexrc.com/collections/1-12-trail-vehicles/products/mjx-hyper-go-h12y-plus-1-12-sensored-brushless-4wd-rc-rock-crawler) | [2784](../src/content/offroad.json) | [模型前 512×432](../public/showroom/mjxh12y-f.webp) | [模型侧 768×464](../public/showroom/mjxh12y-s.webp) | [模型后 512×432](../public/showroom/mjxh12y-r.webp) | 游戏轴距与模型渲染，另见[俯视图](../public/showroom/mjxh12y-t.webp)。 |
| **broncor** | Ford Bronco R #2069 | [3000](../src/content/offroad.json) | [模型前 650×530](../public/showroom/broncor-f.webp) | [模型侧 960×476](../public/showroom/broncor-s.webp) | [模型后 650×530](../public/showroom/broncor-r.webp) | 游戏轴距。三视图为游戏模型渲染，另见[车顶和备胎架](../public/showroom/broncor-t.webp)。 |
| **jimny** | Suzuki Jimny JB74 | [轴距 2250](https://www.automobile-catalog.com/car/2020/3417515/suzuki_jimny_sierra_jl_automatic.html) | [前](https://mobilmo.com/pasar-mobil/inden-suzuki-jimny-20-tahun-kok-mau-aid4862) | [侧](https://content.suzukiauto.co.za/hubfs/Suzuki%20Brochures%20-%20Latest%20January%202021/Suzuki_Jimny_Brochure.pdf?hsLang=en-za#page=18) | [后](https://www.mobile01.com/topicdetail.php?f=277&t=6304718) | 竖槽、短车顶、方正尾门 |
| **oryx** | 参照 Porsche 911 Dakar | [前胎 245/45 R19](https://newsroom.porsche.com/dam/jcr%3A5cac90b3-71ec-4021-b0fd-ec1e4bbfc087/pag-911-dakar-td-en.pdf#page=3) | [前](https://www.bavariamotors.be/fr/voiture/1173-porsche-992-dakar-shade-green-carbon-burmester/telecharger#page=6) | [侧](https://www.bavariamotors.be/fr/voiture/1173-porsche-992-dakar-shade-green-carbon-burmester/telecharger#page=6) | [后](https://www.bavariamotors.be/fr/voiture/1173-porsche-992-dakar-shade-green-carbon-burmester/telecharger#page=6) | 圆灯、高轮拱、宽后肩 |
| **aero** | 参照 BMW X6 | [轴距 2975](https://www.press.bmwgroup.com/global/article/attachment/T0408159EN/574419#page=7) | [前](https://car.ms/en/photos/bmw/x6/) | [侧](https://car.ms/en/photos/bmw/x6/) | [后](https://car.ms/en/photos/bmw/x6/) | 前肩、后窗内收、尾厢高度 |
| **ridge** | 参照 Ford Ranger Raptor | [轴距 3270](https://www.carz.com.my/cars/ford/ford-ranger-raptor) | [前](https://car.ms/en/photos/ford/ranger/) | [侧](https://car.ms/en/photos/ford/ranger/) | [后](https://car.ms/en/photos/ford/ranger/) | 方鼻、驾驶室、货斗衔接 |
| **atlas** | 参照 Land Rover Defender 110 L663 | [展开镜宽 2105](https://www.landrover.com/content/dam/lrdx/pdfs/xi/Land-Rover-Defender-WLTP-Insert-1L6632350000WXXEN01P.pdf#page=37) | [前](https://www.carwale.com/land-rover-cars/defender/images/outerview/) | [侧](https://www.carwale.com/land-rover-cars/defender/images/outerview/) | [后](https://www.carwale.com/land-rover-cars/defender/images/outerview/) | 宽肩、直立窗框、侧开尾门 |
| **strata** | 参照 Range Rover Sport | [轴距 2997](https://jlrnewsroom.media/wp-content/uploads/2022/05/RRS_23MY_TECH_DATA_100522.pdf#page=13) | [前](https://www.carwale.com/land-rover-cars/range-rover-sport/images/outerview/) | [侧](https://www.carwale.com/land-rover-cars/range-rover-sport/images/outerview/) | [后](https://www.carwale.com/land-rover-cars/range-rover-sport/images/outerview/) | 格栅、平顶、低窗带 |

## 越野竞赛车与管架车

[查看本组 13 款车身三视图](previews/sections/8.webp)

| 车身与车辆 ID | 原型或设计参照 | 数据 | 正面 | 侧面 | 背面 | 对照部位 |
| --- | --- | --- | --- | --- | --- | --- |
| **titan** | 参照 [Grave Digger](https://www.monsterjam.com/en-us/news/grave-digger-at-sema/) | [66 英寸轮胎与四连杆悬挂](https://www.monsterjam.com/en-us/monster-jam-101/) | [前](https://www.wkyc.com/article/sports/motor/brandon-vinson-proud-to-carry-on-legacy-of-grave-digger/95-520002079) | [侧](https://nj1015.com/worlds-most-popular-monster-jam-coming-to-new-jersey/) | [早期车斜后](https://commons.wikimedia.org/wiki/File:Grave_Digger_%2823796981604%29.jpg) | 深凹轮毂、减震器、轮胎和车架 |
| **ibex** | 参照 Jeep Wrangler JL | [轴距 3008 或 2460](https://stellantis-wn2025-assetlib.s3.amazonaws.com/resources/2025_JP_Wrangler_SP.pdf#page=7) | [前](https://car.ms/en/photos/jeep/wrangler/) | [侧](https://car.ms/en/photos/jeep/wrangler/) | [后](https://car.ms/en/photos/jeep/wrangler/) | 七孔前脸、外露轮眉、尾门 |
| **bison** | 参照 Jimco Trophy Truck | [轴距 125 英寸](https://www.dirtco.com/blogs/news/jimco-maximus-unlimited-trophy-truck) | [前](https://www.jimcoracing.com/pages/spec-trophy-truck-class-6100) | [侧](https://bringatrailer.com/listing/2010-jimco-trophy-truck/?switch_language=1) | [后](https://www.jimcoracing.com/pages/spec-trophy-truck-class-6100) | 前罩灯排、驾驶室、平放备胎与双圆口箱体 |
| **lynx** | 参照 Polaris RZR Pro R | [车宽 74 英寸](https://cdn1.polaris.com/globalassets/orv/2026/pga/catalog-homepage/02-catalog-pdf/update/my26-rzr-catalog-web.pdf#page=5) | [前](https://www.polaris.com/en-ca/off-road/rzr/models/rzr-pro-r-factory/) | [侧](https://www.polaris.com/en-ca/off-road/rzr/models/rzr-pro-r-factory/) | [后](https://www.polaris.com/en-ca/off-road/rzr/models/rzr-pro-r-factory/) | 车鼻、双座、防滚架 |
| **fennec** | 参照 Can Am Maverick R | [轴距 108 英寸](https://www.caranddriver.com/reviews/a61484439/2024-can-am-maverick-r-test/) | [前](https://gearjunkie.com/motors/2024-can-am-maverick-r-reveal) | [侧](https://newatlas.com/automotive/can-am-maverick-r-unveil/) | [后](https://www.functionpowersports.com/blogs/1522/new-features-of-the-upcoming-2024-can-am-maverick-r) | 车头、长侧管架、后轮间距 |
| **mantis** | 参照 Polaris RZR XP rock crawler | [轴距 90 英寸](https://www.polaris.com/en-us/off-road/rzr/models/rzr-xp/?model=2026-rzr-xp-4-1000-ultimate) | [前](https://ridemotorcompany.ca/inventory/2020-polaris-rzr-xp-1000-20ms3266) | [侧](https://www.cyclesprings.com/fckimages/pdf/brochures-pdf/polaris-brochures/2024-ORV-RZR-PG-A-Catalog-English.pdf#page=28) | [后](https://www.polarisfrance.com/rzr/rzr-xp.html) | 外伸前轮、短舱、短尾 |
| **viper** | 参照 Yamaha YXZ1000R | [轴距 2300](https://www.yamaha-motor.com.au/products/motorcycle/atvrov/sport-rov/yxz1000r-ss-xt-r) | [前](https://www.engelhart.com/Utility-Vehicles-Yamaha-YXZ1000R-SS-2017-Madison-WI-d956d7eb-758b-4b51-9f8e-b3c20158586d) | [侧](https://www.ebay.com/itm/156659864926) | [后](https://www.motosthibault.com/fr/cote-a-cote/yamaha-yxz1000r-ss-eps-bleu-team-yamaha-2024/) | 灯组、低车顶、后轮外露 |
| **scorpion** | 参照 Wayland Campbell 4400 | [原型轴距 118 英寸](https://www.drivingline.com/articles/making-a-monster-inside-wayland-campbell-s-all-new-4400-ultra4-car/) | [前](https://www.drivingline.com/articles/making-a-monster-inside-wayland-campbell-s-all-new-4400-ultra4-car/) | [侧](https://www.drivingline.com/articles/making-a-monster-inside-wayland-campbell-s-all-new-4400-ultra4-car/) | [斜后](https://www.drivingline.com/articles/making-a-monster-inside-wayland-campbell-s-all-new-4400-ultra4-car/) | 辅助灯、上收侧板、倾斜备胎架 |
| **raptor** | 参照 [V8 Rock Bouncer](https://www.autoevolution.com/news/the-venom-rock-bouncer-is-a-v8-monster-buggy-that-makes-off-roading-a-piece-of-cake-198923.html) | [16 英寸空气减振器](https://www.hardlinecrawlers.com/threads/v8-buggy-on-crawlers.61536/) | [前](https://www.pcarmarket.com/auction/marketplace-2015-custom-offroad-racing-buggy/) | [侧](https://www.pcarmarket.com/auction/marketplace-2015-custom-offroad-racing-buggy/) | [后](https://www.pcarmarket.com/auction/marketplace-2015-custom-offroad-racing-buggy/) | 车顶灯架、机盖护管、后备胎位置 |
| **gecko** | 参照 [2011 Campbell 5AZ](https://www.offroadlifestyle.com/2020/04/17/2011-campbell-5az-the-first-ifs-to-win-the-king-of-the-hammers/) | [前独立悬挂与三连杆后桥](https://www.offroadlifestyle.com/2020/04/17/2011-campbell-5az-the-first-ifs-to-win-the-king-of-the-hammers/) | [前](https://image.jimcdn.com/app/cms/image/transf/dimension=1880x10000:format=jpg/path/s372f6865210690ba/image/ie24ca4701b4690f6/version/1587107048/shannon-campbell-king-of-the-hammers-2011.jpg) | [侧](https://image.jimcdn.com/app/cms/image/transf/dimension=1880x10000:format=jpg/path/s372f6865210690ba/image/iba04097449edad06/version/1587107051/shannon-campbell-king-of-the-hammers-2011.jpg) | [后部局部](https://image.jimcdn.com/app/cms/image/transf/dimension=1880x10000:format=jpg/path/s372f6865210690ba/image/i452b7e27ae9d1b23/version/1587107049/shannon-campbell-king-of-the-hammers-2011.jpg) | 车顶三灯、单座架、风扇、管架和偏置差速器 |
| **behemoth** | 结构参照 [Can-Am Defender 6×6 XT HD10](https://bid.ascentauction.com/auctions/24756/lot/20018-2023-can-am-defender-6x6-xt-hd10-side-by-side) | [2023 年实车规格](https://bid.ascentauction.com/auctions/24756/lot/20018-2023-can-am-defender-6x6-xt-hd10-side-by-side) | [同类前](https://auctioneersoftware.s3.us-east-1.amazonaws.com/aas/2026/9/large/vnWVbKwEEqG1XznwgrV8OXyV.jpeg) | [同类侧](https://auctioneersoftware.s3.us-east-1.amazonaws.com/aas/2026/9/large/Zwy1MTFlAlsyOE689uSLgpAH.jpeg) | [同类后](https://auctioneersoftware.s3.us-east-1.amazonaws.com/aas/2026/9/large/56cX9tINPlcU-q6h9qqx6aTZ.jpeg) | 开放驾驶舱、绞盘护杠、货斗和灯架 |
| **cobra** | 参照 Red Dragon 2.0 | [原型轴距 122 英寸](https://www.drivingline.com/articles/red-dragon-20-loren-healy-s-latest-4400-masterpiece/) | [前](https://www.drivingline.com/articles/red-dragon-20-loren-healy-s-latest-4400-masterpiece/) | [侧](https://www.drivingline.com/articles/red-dragon-20-loren-healy-s-latest-4400-masterpiece/) | [同类斜后](https://www.drivingline.com/articles/from-red-dragons-to-wild-horses-loren-healy-s-ultra4-ford-bronco/) | 独立前悬、圆灯、后斜撑 |
| **wildcat** | 参照 Arctic Cat Wildcat XX | [轴距 95 英寸](https://arcticcat.txtsv.com/sites/default/files/_attachments/resource/tor_wildcatxx_brochure_2018.pdf#page=12) | [前](https://boatzon.com/powersport-detail/new-arctic-cat-r-wildcat-xx-2025-2531-n-montana-ave-helena-59601-mt-helena-mt-us-1762829913525) | [侧](https://factoryutv.net/collections/arctic-cat-wildcat-xx) | [后](https://www.nawarhorse.com/New-Inventory-2025-Arctic-Cat-Utility-Vehicle-Wildcat-XX-LTD-North-American-Warhorse-18500054) | 车头、双座防滚架、后轮 |

## 复核记录

1. 首轮在相同方向投影原车身。以玻璃上缘和轴心定位，调整前盖两侧凹面、门板收腰、后轮眉和车顶内收。车漆、灯罩、石墨饰件及轮胎分别处理反射或明暗。GLB 在导出时更新顶点与法线，保留原有轮毂、材质分组和涂装坐标。
2. 复核机盖中脊、镜壳、尾翼、货斗与百叶窗。缩小形变范围，保留车头中线与车尾附件，取消 RIDGE 货斗附近的后肩抬升。13 款程序车按车身分别调整风挡和车顶，并区分前格栅和灯组。
3. 对照含镜宽度，校准 13 款车的镜座与镜壳。重新投影车身，复测轮胎间隙、灯组、车顶连续性和货斗水平度。G63 的前后两次投影都采用零行程悬架。

使用 `node --import tsx scripts/vehicle-elevations.ts /tmp/vehicle-views su7 g63` 可输出指定车身的 PPM 文件。省略车身 ID 可导出全部。可用 `VEHICLE_SNAPSHOT` 环境变量指定存放旧版 GLB 的单层目录。工具使用 CPU 正交投影和简化光照，越野车按静止姿态装配悬架。部分玻璃、贴花和动态反射会与实机显示不同。该命令不启动游戏。

`node --import tsx tests/vehicle-sections.test.ts` 从发布的 GLB 读取车身网格，检查边界、法线与上表宽度。每次对原始导出物只应用一次车身调整。


## GT 追加车型

[32 款涂装对照](gt-grid.md)按八张参考图的顺序排列。下表的尺寸取自游戏配置，三视图由交付模型正交投影生成。原图只展示斜前方，补充的[车尾参考与模型细节](gt-grid-review.md)按车型列出。

| 车身 | 车型 | 游戏轴距（毫米） | 正面 | 侧面 | 背面 |
| --- | --- | --- | --- | --- | --- |
| **temerario** | 兰博基尼 Temerario GT3 | [2658](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/temerario-front.webp) | [模型侧 980×440](previews/gt-grid/temerario-side.webp) | [模型后 510×440](previews/gt-grid/temerario-rear.webp) |
| **grgt3** | 丰田 GR GT3 | [2728](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/grgt3-front.webp) | [模型侧 980×440](previews/gt-grid/grgt3-side.webp) | [模型后 510×440](previews/gt-grid/grgt3-rear.webp) |
| **nsxgt3** | 本田 NSX GT3 Evo22 | [2630](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/nsxgt3-front.webp) | [模型侧 980×440](previews/gt-grid/nsxgt3-side.webp) | [模型后 510×440](previews/gt-grid/nsxgt3-rear.webp) |
| **kz1r** | 阿斯卡里 KZ1R GT3 | [2650](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/kz1r-front.webp) | [模型侧 980×440](previews/gt-grid/kz1r-side.webp) | [模型后 510×440](previews/gt-grid/kz1r-rear.webp) |
| **exigegt3** | 路特斯 Exige GT3 | [2300](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/exigegt3-front.webp) | [模型侧 980×440](previews/gt-grid/exigegt3-side.webp) | [模型后 510×440](previews/gt-grid/exigegt3-rear.webp) |
| **xkrgt3** | 捷豹 XKR GT3 | [2752](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/xkrgt3-front.webp) | [模型侧 980×440](previews/gt-grid/xkrgt3-side.webp) | [模型后 510×440](previews/gt-grid/xkrgt3-rear.webp) |
| **c7gt3r** | Callaway Corvette C7 GT3-R | [2710](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/c7gt3r-front.webp) | [模型侧 980×440](previews/gt-grid/c7gt3r-side.webp) | [模型后 510×440](previews/gt-grid/c7gt3r-rear.webp) |
| **scg003c** | SCG 003C | [2700](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/scg003c-front.webp) | [模型侧 980×440](previews/gt-grid/scg003c-side.webp) | [模型后 510×440](previews/gt-grid/scg003c-rear.webp) |
| **venturigt3** | 文图里 GT3 Heritage | [2500](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/venturigt3-front.webp) | [模型侧 980×440](previews/gt-grid/venturigt3-side.webp) | [模型后 510×440](previews/gt-grid/venturigt3-rear.webp) |
| **g55gt3** | Ginetta G55 GT3 | [2580](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/g55gt3-front.webp) | [模型侧 980×440](previews/gt-grid/g55gt3-side.webp) | [模型后 510×440](previews/gt-grid/g55gt3-rear.webp) |
| **tlxgt** | 讴歌 TLX GT | [2776](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/tlxgt-front.webp) | [模型侧 980×440](previews/gt-grid/tlxgt-side.webp) | [模型后 510×440](previews/gt-grid/tlxgt-rear.webp) |
| **b6gt3** | 阿尔宾娜 B6 GT3 | [2780](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/b6gt3-front.webp) | [模型侧 980×440](previews/gt-grid/b6gt3-side.webp) | [模型后 510×440](previews/gt-grid/b6gt3-rear.webp) |
| **mcgt3** | 玛莎拉蒂 GranTurismo MC GT3 | [2942](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/mcgt3-front.webp) | [模型侧 980×440](previews/gt-grid/mcgt3-side.webp) | [模型后 510×440](previews/gt-grid/mcgt3-rear.webp) |
| **slsgt3** | 梅赛德斯-AMG SLS AMG GT3 | [2680](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/slsgt3-front.webp) | [模型侧 980×440](previews/gt-grid/slsgt3-side.webp) | [模型后 510×440](previews/gt-grid/slsgt3-rear.webp) |
| **vipergt3r** | 道奇 SRT Viper GT3-R | [2510](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/vipergt3r-front.webp) | [模型侧 980×440](previews/gt-grid/vipergt3r-side.webp) | [模型后 510×440](previews/gt-grid/vipergt3r-rear.webp) |
| **rs01** | 雷诺 R.S. 01 GT3 | [2744](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/rs01-front.webp) | [模型侧 980×440](previews/gt-grid/rs01-side.webp) | [模型后 510×440](previews/gt-grid/rs01-rear.webp) |
| **f488gt3** | 法拉利 488 GT3 Evo | [2650](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/f488gt3-front.webp) | [模型侧 980×440](previews/gt-grid/f488gt3-side.webp) | [模型后 510×440](previews/gt-grid/f488gt3-rear.webp) |
| **morgangt3** | 摩根 Aero Super Sport GT3 | [2530](../src/content/editions.json) | [模型前 510×440](previews/gt-grid/morgangt3-front.webp) | [模型侧 980×440](previews/gt-grid/morgangt3-side.webp) | [模型后 510×440](previews/gt-grid/morgangt3-rear.webp) |

## 七款公路跑车与超跑

[模型来源与参数](exotics.md) · 三视图取自游戏 GLB，采用统一的中性车漆。

| 车身 | 车型 | 游戏轴距（毫米） | 正面 | 侧面 | 后面 |
|---|---|---|---|---|---|
| **jeskoabsolut** | 柯尼塞格 Jesko Absolut | [2700](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/jeskoabsolut-front.webp) | [模型侧 980×440](../public/showroom/exotics/jeskoabsolut-side.webp) | [模型后 510×440](../public/showroom/exotics/jeskoabsolut-rear.webp) |
| **jesko** | 柯尼塞格 Jesko | [2700](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/jesko-front.webp) | [模型侧 980×440](../public/showroom/exotics/jesko-side.webp) | [模型后 510×440](../public/showroom/exotics/jesko-rear.webp) |
| **chiron** | 布加迪 Chiron | [2710](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/chiron-front.webp) | [模型侧 980×440](../public/showroom/exotics/chiron-side.webp) | [模型后 510×440](../public/showroom/exotics/chiron-rear.webp) |
| **huayra** | 帕加尼 Huayra | [2796](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/huayra-front.webp) | [模型侧 980×440](../public/showroom/exotics/huayra-side.webp) | [模型后 510×440](../public/showroom/exotics/huayra-rear.webp) |
| **p918** | 保时捷 918 Spyder | [2730](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/p918-front.webp) | [模型侧 980×440](../public/showroom/exotics/p918-side.webp) | [模型后 510×440](../public/showroom/exotics/p918-rear.webp) |
| **f40** | 法拉利 F40 | [2450](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/f40-front.webp) | [模型侧 980×440](../public/showroom/exotics/f40-side.webp) | [模型后 510×440](../public/showroom/exotics/f40-rear.webp) |
| **rx7fd** | 马自达 RX-7 FD | [2426](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/rx7fd-front.webp) | [模型侧 980×440](../public/showroom/exotics/rx7fd-side.webp) | [模型后 510×440](../public/showroom/exotics/rx7fd-rear.webp) |

## 七款原模型跑车

[原始模型与署名](exotics-imports.md) · 采用交付模型和中性车漆。

| 车身 | 车型 | 游戏轴距（毫米） | 正面 | 侧面 | 后面 |
|---|---|---|---|---|---|
| **gallardo** | 兰博基尼 Gallardo | [2560](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/gallardo-front.webp) | [模型侧 980×440](../public/showroom/exotics/gallardo-side.webp) | [模型后 510×440](../public/showroom/exotics/gallardo-rear.webp) |
| **sesto** | 兰博基尼 Sesto Elemento | [2560](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/sesto-front.webp) | [模型侧 980×440](../public/showroom/exotics/sesto-side.webp) | [模型后 510×440](../public/showroom/exotics/sesto-rear.webp) |
| **agera** | 柯尼塞格 Agera RS | [2662](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/agera-front.webp) | [模型侧 980×440](../public/showroom/exotics/agera-side.webp) | [模型后 510×440](../public/showroom/exotics/agera-rear.webp) |
| **nsx90** | 本田 NSX 1990 | [2530](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/nsx90-front.webp) | [模型侧 980×440](../public/showroom/exotics/nsx90-side.webp) | [模型后 510×440](../public/showroom/exotics/nsx90-rear.webp) |
| **sl300** | 奔驰 300 SL 鸥翼门 | [2400](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/sl300-front.webp) | [模型侧 980×440](../public/showroom/exotics/sl300-side.webp) | [模型后 510×440](../public/showroom/exotics/sl300-rear.webp) |
| **zproto** | 日产 Z Proto | [2550](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/zproto-front.webp) | [模型侧 980×440](../public/showroom/exotics/zproto-side.webp) | [模型后 510×440](../public/showroom/exotics/zproto-rear.webp) |
| **rx7fc** | 马自达 RX-7 FC | [2430](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/rx7fc-front.webp) | [模型侧 980×440](../public/showroom/exotics/rx7fc-side.webp) | [模型后 510×440](../public/showroom/exotics/rx7fc-rear.webp) |

## 独立超跑与漂移车身

[SVJ 来源与改动](sports-refinement.md) · [Countach 与 Centenario](sports-collection.md)

| 车身 | 车型 | 游戏轴距（毫米） | 正面 | 侧面 | 后面 |
|---|---|---|---|---|---|
| **svj** | 兰博基尼 Aventador SVJ | [2700](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/svj-front.webp) | [模型侧 980×440](../public/showroom/exotics/svj-side.webp) | [模型后 510×440](../public/showroom/exotics/svj-rear.webp) |
| **amgone** | 奔驰 AMG Project ONE | [2720](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/amgone-front.webp) | [模型侧 980×440](../public/showroom/exotics/amgone-side.webp) | [模型后 510×440](../public/showroom/exotics/amgone-rear.webp) |
| **one1** | 柯尼塞格 One:1 | [2662](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/one1-front.webp) | [模型侧 980×440](../public/showroom/exotics/one1-side.webp) | [模型后 510×440](../public/showroom/exotics/one1-rear.webp) |
| **cayman** | 保时捷 718 Cayman GT4 | [2484](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/cayman-front.webp) | [模型侧 980×440](../public/showroom/exotics/cayman-side.webp) | [模型后 510×440](../public/showroom/exotics/cayman-rear.webp) |
| **turbo930** | 保时捷 911 Turbo (930) | [2271](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/turbo930-front.webp) | [模型侧 980×440](../public/showroom/exotics/turbo930-side.webp) | [模型后 510×440](../public/showroom/exotics/turbo930-rear.webp) |
| **vulcan** | 阿斯顿·马丁 Vulcan 2016 | [2791](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/vulcan-front.webp) | [模型侧 980×440](../public/showroom/exotics/vulcan-side.webp) | [模型后 510×440](../public/showroom/exotics/vulcan-rear.webp) |
| **veneno** | 兰博基尼 Veneno 2013 | [2700](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/veneno-front.webp) | [模型侧 980×440](../public/showroom/exotics/veneno-side.webp) | [模型后 510×440](../public/showroom/exotics/veneno-rear.webp) |
| **r8** | 奥迪 R8 V10 | [2650](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/r8-front.webp) | [模型侧 980×440](../public/showroom/exotics/r8-side.webp) | [模型后 510×440](../public/showroom/exotics/r8-rear.webp) |
| **fordgt** | 福特 GT | [2710](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/fordgt-front.webp) | [模型侧 980×440](../public/showroom/exotics/fordgt-side.webp) | [模型后 510×440](../public/showroom/exotics/fordgt-rear.webp) |
| **m570s** | 迈凯伦 570S | [2670](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/m570s-front.webp) | [模型侧 980×440](../public/showroom/exotics/m570s-side.webp) | [模型后 510×440](../public/showroom/exotics/m570s-rear.webp) |
| **r35nismo** | 日产 GT-R NISMO | [2780](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/r35nismo-front.webp) | [模型侧 980×440](../public/showroom/exotics/r35nismo-side.webp) | [模型后 510×440](../public/showroom/exotics/r35nismo-rear.webp) |
| **countach** | 兰博基尼 Countach LPI 800-4 | [2700](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/countach-front.webp) | [模型侧 980×440](../public/showroom/exotics/countach-side.webp) | [模型后 510×440](../public/showroom/exotics/countach-rear.webp) |
| **centenario** | 兰博基尼 Centenario LP 770-4 | [2700](../src/content/exotics.json) | [模型前 510×440](../public/showroom/exotics/centenario-front.webp) | [模型侧 980×440](../public/showroom/exotics/centenario-side.webp) | [模型后 510×440](../public/showroom/exotics/centenario-rear.webp) |

## 长车头双门跑车

[侧视图](previews/longhood.jpg)沿用原图编号。下表列出车库现有的九款长车头双门跑车。

其中七款使用 [CC BY 模型](../public/longhood-credits.txt)，[来源清单](../scripts/longhood-sources.json)记录下载地址和校验值。Sagaris 换用低尾翼和弧面后窗，并重做门板、前后包围和横向排气。TZ3 和 Z8 Coupé 假想版按侧视图[构建车身](../scripts/longhood-coachwork.mjs)，再在 Blender 中[调整轮廓和灯组](../scripts/blender_longhood_trim.py)。[多角度照片](longhood-photos.md)保留了建模时的参考资料。

每款车的 [Blender 源文件](../art/longhood/)包含车身、轮组和可单独编辑的 `Coachwork details` 集合。[建模脚本](../scripts/blender_longhood.py)使用米制坐标，车头朝 +Y。编辑后可用以下命令重新导出车身。下面以 Sagaris 为例，使用 Blender 5.2，预览脚本需能加载 `@napi-rs/canvas`。

```sh
work=$(mktemp -d)
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender_longhood.py -- . "$work" --edit sagaris
node --import tsx scripts/build-longhood.mjs --pack "$work" sagaris
node --import tsx scripts/longhood-previews.mjs sagaris
```

导出时保留车身和细节集合，运行时轮组由[轮毂脚本](../scripts/longhood-wheels.mjs)生成。重新生成全部预览时省略车型 ID，会同时刷新侧视图总览。重建基础网格需要按[适配表](../scripts/longhood-fits.mjs)准备源文件，先运行 `node --import tsx scripts/build-longhood.mjs <源文件目录> <暂存目录> [车型ID ...]`。Blender 命令用暂存目录替换 `.` 且去掉 `--edit` 时会从基础网格重建并覆盖对应的 .blend 文件，手工修改前请保留副本。各步骤跳过满意清单中的车型。

| 车身 | 车型 | 轴距（毫米） | 正面 | 侧面 | 后面 |
| --- | --- | --- | --- | --- | --- |
| **rxvision** | 马自达 RX-VISION | [2700](../src/content/exotics.json) | [模型前 640×440](../public/showroom/rxvision-f.webp) | [模型侧 980×440](../public/showroom/rxvision-s.webp) | [模型后 640×440](../public/showroom/rxvision-r.webp) |
| **tz3** | 阿尔法·罗密欧 TZ3 Stradale | [2510](../src/content/exotics.json) | [模型前 640×440](../public/showroom/tz3-f.webp) | [模型侧 980×440](../public/showroom/tz3-s.webp) | [模型后 640×440](../public/showroom/tz3-r.webp) |
| **z8coupe** | 宝马 Z8 Coupé 假想版 | [2505](../src/content/exotics.json) | [模型前 640×440](../public/showroom/z8coupe-f.webp) | [模型侧 980×440](../public/showroom/z8coupe-s.webp) | [模型后 640×440](../public/showroom/z8coupe-r.webp) |
| **supraa90** | 丰田 GR Supra A90 | [2470](../src/content/exotics.json) | [模型前 640×440](../public/showroom/supraa90-f.webp) | [模型侧 980×440](../public/showroom/supraa90-s.webp) | [模型后 640×440](../public/showroom/supraa90-r.webp) |
| **sagaris** | TVR Sagaris | [2361](../src/content/exotics.json) | [模型前 640×440](../public/showroom/sagaris-f.webp) | [模型侧 980×440](../public/showroom/sagaris-s.webp) | [模型后 640×440](../public/showroom/sagaris-r.webp) |
| **db7zagato** | 阿斯顿·马丁 DB7 Zagato | [2531](../src/content/exotics.json) | [模型前 640×440](../public/showroom/db7zagato-f.webp) | [模型侧 980×440](../public/showroom/db7zagato-s.webp) | [模型后 640×440](../public/showroom/db7zagato-r.webp) |
| **one77** | 阿斯顿·马丁 One-77 | [2791](../src/content/exotics.json) | [模型前 640×440](../public/showroom/one77-f.webp) | [模型侧 980×440](../public/showroom/one77-s.webp) | [模型后 640×440](../public/showroom/one77-r.webp) |
| **alfa8c** | 阿尔法·罗密欧 8C Competizione | [2646](../src/content/exotics.json) | [模型前 640×440](../public/showroom/alfa8c-f.webp) | [模型侧 980×440](../public/showroom/alfa8c-s.webp) | [模型后 640×440](../public/showroom/alfa8c-r.webp) |
| **corvettec7** | 雪佛兰 Corvette C7 Stingray | [2710](../src/content/exotics.json) | [模型前 640×440](../public/showroom/corvettec7-f.webp) | [模型侧 980×440](../public/showroom/corvettec7-s.webp) | [模型后 640×440](../public/showroom/corvettec7-r.webp) |
