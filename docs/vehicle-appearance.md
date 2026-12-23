# 车辆外观与离线预览

[按车型查看模型预览、实拍参考与调整说明](vehicle-photo-review.md) · [77 款车的尾部细节与面数](rear-fleet.md)

## 车灯侧视检查

[奔驰 AMG GT3 尾灯调整前后对比](previews/amggt/lights.png)使用相同尺度的模型正交投影。以两轴中点为原点，沿车尾方向从 2.000 米到 2.160 米每毫米截取一次发光面的上沿，最高点和最低点的差从 43.2 毫米降到 1.5 毫米。图中颜色用来区分部件，实际灯光由[车灯材质](../src/render/vehicle-lamps.ts)控制。

外侧灯罩沿翼子板转弯，光带高度以保险杠接缝为基准。[侧视测试](../tests/vehicle-detail.test.ts)从左右两侧检查 AMG 两条光带和中间的透明分隔段，也检查 M4 的红色灯带能否从熏黑灯罩中清楚辨认。

## 基础配色

在车库或「360° 车辆欣赏」中，每辆车都可以选择哑光黑、哑光灰、白色、银色、深绿和深红色。哑光漆反光较弱，银色带金属光泽。深绿使用亮面灰绿色底漆（`#516054`），深红色采用酒红色金属底漆，迎光处呈樱桃红。特别版换用这六种颜色时会隐藏车身贴图，选择原厂涂装或在欣赏界面点回特别版名称即可恢复。

## 喷漆图案

在「车库 → 喷漆图案」中可以切换「新涂装」「经典涂装」和「专属涂装」。切换分组不会改变当前车身。初次打开时显示新涂装，已有选择时自动打开对应分组。

选择新涂装或经典涂装时默认勾选「实拍配色」。取消勾选或直接点选底漆色块，就能把图案叠在自选底漆上。选「无」会移除喷漆图案。车库会保存选择，换车后沿用。在「360° 车辆欣赏 → 涂装」里试搭后，点「选用并返回首页」才会将涂装用于比赛。

新涂装和经典涂装合计 49 款图案，都能用在汽车和越野车上。GT3 车型会在模型预留的计时牌和尾翼端板上显示对应号码和字标。部分经典赛车和攀爬车保留模型自带的立体号码，摩托车和山地车只在可喷漆区域显示图案。本文图片均为离线模型预览，光照与实机有差异。

### 专属涂装

先选想开的车，再打开「喷漆图案 → 专属涂装」。这里可跨车型使用 106 款特别版、3 款方程式和 104 款车队涂装。可以按来源车型、涂装名或车号搜索。例如，在宝马 M4 GT3 上搜索「樱花」，点选保时捷 911 GT3 R 的「22 樱花」，即可保留宝马车身和操控，换上粉绿樱花涂装。

选车时选择「宝马 M4 GT3 EVO · 1 蓝红像素迷彩」可在 LMGT3 Evo 车身上使用像素迷彩。两侧车门有黑底白字的 1 号牌，蓝色像素从白色前翼子板过渡到红色后轮拱。在其他车上搜索「专属涂装 → 像素迷彩」只更换图案。

公路版、Clubsport、GT3 EVO、LMGT3 Evo 和 GAHA 都采用同一套 [LMGT3 Evo 车身、轮组与双层尾翼](../assets/m4-sources/README.md)。12 个选项各自保留原车色或涂装。用 `node scripts/build-m4-lmgt3.mjs` 重建车身资源，单独重建像素版可加 `--only m4pixel`。

[![宝马 M4 GT3 EVO · 1 蓝红像素迷彩](previews/dimensions/m4pixel.png)](../public/editions/m4pixel.png)

[银色车身侧视图](previews/dimensions/m4pixel-silver.png) 用于检查门缝、轮拱和肩线上的反光。运行 `blender -b -t 1 -P scripts/render-festival.py -- --side m4pixel` 可同时导出涂装和银色预览。

「宝马 M4 GT3 GAHA RACING · 6 CHINA GT 灰黑紫灯」保留紫色灯组、灰黑涂装和车队字标，挡风玻璃右侧带有 6 号车号。

[![宝马 M4 GT3 GAHA RACING · 6 号车侧视图](previews/dimensions/m4gaha.png)](../public/editions/m4gaha.png)

完整涂装包含底色。选「无」恢复原来选的底漆或车队配色，直接点底漆色块可退出完整涂装。轮毂、车身结构和独立装饰件沿用当前车型。不同车身的轮拱、进气口和可喷漆区域会影响图案的覆盖范围。

[![六组跨车型专属涂装离线预览](previews/shared-wraps.png)](previews/shared-wraps.png)

### 新涂装

这 21 款按七张参考图的顺序排列，每张图从上到下对应三款图案。下方每一行对应一张参考图。预览使用项目现有车型，名称指涂装来源。参考图未展示的车身部分沿用可见的配色和拉花。

| 参考图 | 上 | 中 | 下 |
| --- | --- | --- | --- |
| 1 | AMG 银翼公牛 03 | DEX 星条 45 | Grello 荧黄绿 |
| 2 | 福特 GT41 蓝迷彩 | 女武神 007 | MCL-HY 木瓜橙 4 |
| 3 | 野马深蓝 64 | M4 白蓝像素 | 道奇杯赛 16 |
| 4 | 日产樱花 23 | 捷豹群青 TCS | Fusion 荧光黄 |
| 5 | 919 黑金 1 | U9 赤影 01 | 福特 GT Mk IV |
| 6 | RS Q8 熔铜网格 | GT2 RS 红黑 | AMG ONE 银星 |
| 7 | 捷豹蓝影 Project 8 | M3 黑白手绘 | AMG GT63 S 曜石黑 |

[![前三张参考图对应的九款喷漆](previews/spray-collection-1.png)](previews/spray-collection-1.png)
[![后四张参考图对应的十二款喷漆](previews/spray-collection-2.png)](previews/spray-collection-2.png)

### 经典涂装

28 款经典图案都能跨车型使用。GT3 车型的风挡横幅、计时牌、尾翼和保险杠各有独立的字标位置。车身自带立体号码时保留原号，例如「赤岩越野 67」套在 COBRA 上仍显示 04 号。下方预览用不同车身展示图案，实拍车型、车号和当前展厅照片可能有差异。

福特 Mustang GT3 默认使用[65 蓝白红奔马](previews/gt3/mustanggt3-side.png)。其他车型在「经典涂装」中选「奔马 65」，也可使用 [Mustang GT3 的实拍配色](../public/showroom/mustanggt3-s.webp)。亮蓝色从前翼子板延伸到红底 65 号牌，白色奔马轮廓横跨车门，后轮上方的斜纹过渡到红色车尾。Mustang GT3 还会显示侧窗号码和红色尾翼端板。

[![奔马 65 侧面预览](previews/spray-65.png)](previews/spray-65.png)

首批图案除奔马 65 外，还有[电装 39](../public/showroom/supragt500-s.webp)、[荧绿 92](../public/showroom/gt3r-s.webp)、[长尾 21](../public/showroom/clipper-s.webp)、[黄黑 13](../public/showroom/z06gt3-s.webp) 和[南十字星 87](../public/showroom/r8lms-s.webp)。

[![六款赛车喷漆图案](previews/spray-patterns.png)](previews/spray-patterns.png)

第二批图案取自以下八张展厅实拍。奔驰和法拉利都用了 8 号，前者有蓝色气泡侧裙，后者用意大利三色带贯穿车身。

| 左列 | 右列 |
| --- | --- |
| [粉蓝浪花 8 · AMG GT3](../public/showroom/amggt3-s.webp) | [蓝焰像素 1 · M4 GT3](../public/showroom/m4gt3-s.webp) |
| [银影猎豹 32 · XKR GT3](../public/showroom/xkrgt3-s.webp) | [意式三色 8 · 488 GT3](../public/showroom/f488gt3-s.webp) |
| [紫罗兰 44 · KZ1R](../public/showroom/kz1r-s.webp) | [香槟金 66 · NSX GT3](../public/showroom/nsxgt3-s.webp) |
| [黑橙闪电 69 · C7 GT3-R](../public/showroom/c7gt3r-s.webp) | [巅峰公牛 208 · 爬山赛](../public/showroom/spire-s.webp) |

[![第二批八款喷漆，右下角为巅峰公牛套用到 WRX STI 的效果](previews/spray-patterns-2.png)](previews/spray-patterns-2.png)

第三行有七款新图案。左上和右下展示了同款「暗夜绿爪」在两辆车上的效果。GT-R 的车门、车顶和侧窗都带有 43 号，ANVIL 皮卡则保留立体 88 号，字标移到号码牌上方。

| 左列 | 右列 |
| --- | --- |
| [暗夜绿爪 43 · 特技皮卡](../public/showroom/anvil-s.webp) | [木瓜橙回环 03 · 720S GT3](../public/showroom/m720gt3-s.webp) |
| [阿尔卑斯 41 · B6 GT3](../public/showroom/b6gt3-s.webp) | [深海星环 42 · TLX GT](../public/showroom/tlxgt-s.webp) |
| [白蛇双线 33 · Viper GT3-R](../public/showroom/vipergt3r-s.webp) | [鎏金弧翼 01 · R.S. 01](../public/showroom/rs01-s.webp) |
| [英伦常青 100 · Morgan GT3](../public/showroom/morgangt3-s.webp) | 暗夜绿爪 · ANVIL 88 |

[![第三批七款喷漆和皮卡适配效果](previews/spray-patterns-3.png)](previews/spray-patterns-3.png)

第四行的「黑曜彩格」「银沙电驱」「碧潮荧光」沿用实拍中的无号设计，车门、引擎盖和侧窗都不会加印车号。「钴蓝流线 3」取自方程式赛车，图中分别展示了它在宝马 M4 GT3 和 KITE F9 上的效果。

| 左列 | 右列 |
| --- | --- |
| [黑曜彩格 · ATS-V.R](../public/showroom/atsvr-s.webp) | [跃马赤金 51 · 296 GT3](../public/showroom/f296-s.webp) |
| [六角迷彩 63 · Temerario GT3](../public/showroom/temerario-s.webp) | [银沙电驱 · 达喀尔赛车](../public/showroom/dune-s.webp) |
| [钴蓝流线 3 · 方程式赛车](../public/showroom/kite-s.webp) | [碧潮荧光 · Vantage GT3](../public/showroom/vantagegt3-s.webp) |
| [赤岩越野 67 · 越野攀爬车](../public/showroom/cobra-s.webp) | 钴蓝流线 3 · KITE F9 |

[![第四批七款喷漆和方程式侧箱效果](previews/spray-patterns-4.png)](previews/spray-patterns-4.png)

## 车队涂装

在主菜单打开车库，选择涂装栏最左侧的斜纹色块。换车时会自动使用对应车型的图案，点旁边的原厂或纯色色块可以换回去。车库列表保留原来的静态缩略图，可在「360° 车辆欣赏」中查看当前涂装。

77 款汽车、5 款摩托车和 22 款自行车各有一套[车队配色](../src/content/team-wraps.ts)。汽车沿用已有赛车的车号牌、侧裙色带和车队字标布局，带有立体号码的车保留原号码。摩托车使用油箱和整流罩，自行车仅在可换色的车架区域分色。已有的[特别版涂装](editions.md)继续使用各自的贴图。

下图用车身模型和[车队图案](../src/render/team-wrap.ts)离线生成，光照和玻璃反射与游戏内有差异。

[![八款车队涂装的侧前方对照图](previews/team-wraps.png)](previews/team-wraps.png)

## 360° 车辆欣赏

右侧按正面、侧面、后面、俯视的顺序显示[车型参考图片](showroom-photos.md)。点图片放大，再点一次或按 Esc 关闭大图。切换车型时图片同步更新，切换涂装时保留当前图片。汽车第四格只展示从正上方看的全车图，同系车型和厂商资料另有标注。没有正俯视图时显示「暂缺」，有斜拍或局部照片的车型可在这里单独点开查看。

展厅使用独立的顶灯和侧灯反射。旋转视角时，可以观察高光沿引擎盖和车身腰线移动。切到驾驶员特写时，车窗会提高透光度，方便查看座舱。赛道仍使用各自的环境光。

在主菜单右上角或车库点 **360° 车辆欣赏**。按住鼠标左键或中键拖动可旋转和俯仰，滚动滚轮或双指捏合可缩放，聚焦画面后按回车恢复原来的距离。键盘可用方向键和加减键。双击画面或按 Home 复位，按 Esc 返回。

品牌按车型数量从多到少排列。只有一款车型的品牌默认折叠，点「更多品牌」可以展开或收起，搜索仍覆盖全部品牌。按 **品牌 → 车型 → 涂装** 依次选择，例如「保时捷 → 911 GT3 R → 22 樱花」。品牌旁的数字表示车型数量。点选车型后，展台立即展示该车的第一款涂装，车型列表保持展开并保留滚动位置，方便连续选车。点「涂装」可切换到涂装页，连续试色。点上方标签可以返回任一级。点「收起」可隐藏面板，点车名可重新展开品牌页。

也可以直接输入车名、拼音或首字母搜索，例如 `baoshijie` 或 `bsj 911`。按回车选择第一条匹配结果，也可以用上下键选车。切车顺序与品牌列表一致，「更多品牌」里的车辆排在最后。每款车型只出现一次，换涂装时序号不变。想看其他涂装，可以点「涂装」或直接搜索涂装名称。收起列表后，按 `[` 切到上一辆，按 `]` 切到下一辆，和左右按钮一样可以首尾循环。

选好车辆和涂装后，点 **选用并返回首页**。即使从车库进入，也会直接回到首页。确认赛道后再点开始。按 Esc 或点右上角的关闭按钮退出，则保留原来的比赛用车和涂装。

当前是混合竞速时，选车后会继续混合竞速。其他情况下，汽车和摩托车进入经典竞速，山地自行车进入山地自行车竞速，越野车进入混合竞速。每种比赛沿用上次选择的赛道。

底部的 **车灯** 和 **双闪** 可以独立开关。开灯后，前灯照亮车前的展台，尾灯在车后留下较短的红色反光。双闪优先点亮独立的琥珀色灯室，其他车型使用原灯组的外侧灯段，保留灯罩纹理。关闭车灯后，车头和车尾两侧仍可同步闪烁。

点 **车门** 可同时打开两侧车门，再点一次关闭。没有侧门的单座方程式、摩托车和自行车不显示车门按钮。方程式的前翼灯和自行车的前后灯仅在展厅中安装。

点 **引擎盖** 或 **后备箱** 可开盖并拉近视角，再点一次关闭。两个舱盖和车门可独立开关。拖动或缩放能查看细节，点 **复位** 可保留开盖状态看全车。切换涂装时保留开合状态，换车型时关闭。

中后置车型在车尾展示发动机，行李舱按钮显示为 **前备箱**。纯电车型显示 **电驱舱**，皮卡显示 **货斗尾门**。展厅根据车型的动力类型生成示意部件。方程式、平头卡车和没有封闭行李舱的车型会隐藏不适用的按钮。

选择 **驾驶员特写**，再开启 **动作演示**，可以看到前轮原地左右转向、回正和刹车灯亮起。自动旋转、动作演示和双闪默认关闭，静止时不重复绘制展厅。展厅与比赛共用同一个 WebGL 上下文。

[敞篷车驾驶员](previews/driver-solar.png) · [封闭座舱驾驶员](previews/driver-falcon.png)

以上两张是单独布光的离线近景。59 款汽车的方向盘和驾驶员在运行时一起生成，使用一份骨骼网格。转向跟随两只前轮的平均转角，手掌固定在轮圈两侧，手肘按肩膀到握点的距离求解。驾驶员会随转弯和漂移调整视线，行驶中制动时身体轻微前倾。摩托车沿用原有骑手。下表的车身和车轮预算不包含驾驶员。

## 59 款汽车和 5 款摩托车的细节

[六款代表车型的静态棚拍](previews/vehicle-details.png) · [车轮特写](previews/blender-falcon-wheel.png) · [纯电车](electric.md) · [奥迪](audi.md) · [经典跑车与超跑](sports.md) · [山地越野车](mountain.md) · [摩托车](previews/blender-road-bikes-front.png)

- 13 款经典赛车采用带透光效果的挡风玻璃，封闭座舱增加前排头枕、方向盘、仪表台和内后视镜。前卡钳随转向节偏转，轮圈单独旋转。后卡钳仍与车身合批。
- 4 款电车和 2 款奥迪增加胎肩细纹、气门嘴、制动盘磨痕和独立卡钳。雨刮和后窗加热线沿玻璃曲面布置。24 款越野车增加制动盘细节和避震器弹簧座，活塞与筒身共用原有悬挂安装点。
- 5 款摩托车的前叉油封和油管随转向组件一起运动。制动盘增加金属摩擦带，前后轮继续共用几何。
- 游戏根据轮距、轴距和胎宽生成接地阴影，室内外使用不同的静态反射环境。棚拍使用 Blender 的独立布光，实际赛道上的反光和颜色会随环境变化。

### 车轮与制动器

[六款攀爬车的六视角图册](previews/crawlers.html) · [六车对比图](previews/crawlers.png)

[45 台车的车轮特写和整车侧面](previews/vehicle-wheels.html) · [车轮总览](previews/vehicle-wheel.png)

上方离线特写以左前轴心为基准，按轮胎半径调整机位。游戏和展厅在装配车轮时还会处理以下细节，静态图册未包含这一步。

- 13 款经典车的轮辐带有抛光边，中心盖外圈和五颗或六颗六角螺母有独立高度。对手和备胎用简化的双面轮圈。
- 81 款导入的汽车模型按各自的胎圈半径调整轮辋高光和内筒明暗。[轮毂处理代码](../src/render/wheel-finish.ts)对共享网格只执行一次。部分特别版的平直轮辐增加弧度，保留背面与卡钳的间隙。原本使用素面制动盘的特别版沿用经典车的钻孔和车削纹贴图。卡钳随转向节运动，轮圈与制动盘绕轴旋转。
- 摩托车的轴端向内收，自行车的轮圈侧面与花鼓分区着色，长板轮的轴承座嵌入轮芯。玩家长板的轮芯两面都有密封圈和六角螺母。

[轮毂材质](../src/render/wheel-material.ts)用每个顶点两个字节分别记录粗糙度和金属度。轮缘和螺母的反光较集中，铸件侧面和制动盘的反光较柔和，橡胶和胎侧字样保持哑光。轮胎积泥、制动灯、可换色防脱圈和带贴图的制动盘仍保留独立材质。

[离线测试](../tests/wheel-finish.test.ts)按车型去重，统计 81 款导入汽车的 326 个行驶轮。合并固定零件后，车轮网格从 2,600 个减至 1,434 个，三角面总数不变。统计不含卡钳、备胎和车身，也不代表单帧的实际绘制次数。

### 轮胎与胎面

经典车按车身类型使用公路、赛道或全地形[胎纹](../src/render/tyre-surface.ts)。导入车型根据前后轮各自的宽度和半径[展开胎面](../src/render/tyre-casing.ts)，在已有纵沟之间补充细纹。KITE 保留光头胎，越野车按胎块高度加深根部阴影。干燥时的沟底阴影和沾泥后的积泥量共用一份沟深数据。

摩托车的公路胎在排水槽两侧形成高光，越野胎块从根部向外收窄。自行车胎保留原色，接地面比胎侧更光滑。长板轮保留聚氨酯原色，接地带有轻微磨砂效果。以上调整不改变滚动半径或抓地力。

### 越野轿跑、溜背 SUV 和双排皮卡的车身比例

[正侧面对比](previews/touring-bodies-side.png) · [斜前方对比](previews/touring-bodies-front.png) · [斜后方对比](previews/touring-bodies-rear.png) · [三车合照](previews/offroad-touring.png)

三张对比图均为左旧右新。每行采用相同机位，正侧面使用正交投影。三辆车保留原有轴距、轮距、轮胎尺寸和悬挂行程。

- [ORYX RS](previews/blender-oryx-front.png) 的前翼子板从圆灯平顺延伸到前轮上方。后侧窗缩短，后柱加宽，[后窗下沿](previews/blender-oryx-rear.png)收进尾盖。
- [AERO X](previews/blender-aero-front.png) 的前风挡前移，车顶最高处至[后窗](previews/blender-aero-rear.png)连成一段长弧。窗台向后缓慢抬升，腰线跨过轮拱时保持连贯。
- [RIDGE D4](previews/blender-ridge-front.png) 抬高车头和驾驶室，立起后壁。后轮拱在肩线下方外扩，[货斗两侧](previews/blender-ridge-rear.png)等高，斜撑向后延长。

[Blender 越野车库](../assets/blender/offroad.blend)由[车身脚本](../scripts/blender-offroad.py)生成。车顶、风挡和侧窗沿接缝共用顶点。下方全车侧面总览仍保留先前造型。

### GT 赛车、长尾耐力车和爬山赛车的车身比例

[正侧面对比](previews/track-bodies-side.png) · [斜前方对比](previews/track-bodies-front.png) · [斜后方对比](previews/track-bodies-rear.png)

三张图均为左旧右新，正侧面使用正交投影。三车保留原有车长、轴距、轮距和轮胎尺寸。

- [CHISEL GT3](previews/blender-chisel-front.png) 缩短座舱后段，拓宽后柱。前轮肩缓缓过渡到车门上缘，后轮肩与[尾盖](previews/blender-chisel-rear.png)之间的落差减小。
- [CLIPPER LM](previews/blender-clipper-front.png) 降低车鼻中央，保留两侧高起的轮拱。座舱两端向内收，后窗沿中线缓缓落向[长尾和双侧尾鳍](previews/blender-clipper-rear.png)。
- [SPIRE HX](previews/blender-spire-front.png) 延长平直车顶，立起后窗，保留短尾的掀背轮廓。[双层尾翼](previews/blender-spire-rear.png)每侧由两根分开的斜撑支承。

[车身生成脚本](../scripts/blender_coachwork.py)分别控制机盖中线和翼子板的高度。CHISEL 收在[赛车模型库](../assets/blender/racers.blend)，CLIPPER 和 SPIRE 收在[传奇车模型库](../assets/blender/legends.blend)。下方全车侧面总览仍保留先前造型。

### 沙漠赛车、漂移皮卡和短轴拉力车的车身比例

[正侧面对比](previews/rally-bodies-side.png) · [斜前方对比](previews/rally-bodies-front.png) · [斜后方对比](previews/rally-bodies-rear.png)

三张图均为左旧右新。正侧面使用正交投影，车轮中心和车身两端可以直接对齐。三车保留原有轴距、轮距和轮胎尺寸。

- [DUNE XR](previews/blender-dune-front.png) 的前风挡向前延伸，短驾驶室后壁立起。两根直斜撑从顶梁延伸到后轮肩，中央的 V 形支撑落在[散热器后方的横梁](previews/blender-dune-rear.png)上。
- [ANVIL 88](previews/blender-anvil-front.png) 抬高车头，延长机盖，拉直驾驶室后柱。[货斗边沿](previews/blender-anvil-rear.png)水平延伸到车尾，后轮拱只向外扩。
- [QUARTZ 4R](previews/blender-quartz-front.png) 的前风挡倾角增大，后侧窗缩短，肩线缓慢上升。车顶经后柱收进[短尾门](previews/blender-quartz-rear.png)，保留四盏辅助灯和高位尾翼。

DUNE 使用[经典车模型库](../assets/blender/dustline-fleet.blend)和[驾驶室生成脚本](../scripts/blender-utility.py)。ANVIL 和 QUARTZ 使用[赛车模型库](../assets/blender/racers.blend)和[车身曲面脚本](../scripts/blender_coachwork.py)。下方全车图册保留了本轮修改前的造型。

### 肌肉车、楔形跑车和敞篷车的车身线条

[侧面对比](previews/gt-lines-side.png) · [斜后方对比](previews/gt-lines-rear.png) · [斜前方对比](previews/gt-lines-front.png) · [Blender 模型库](../assets/blender/dustline-fleet.blend)

三张图均为左旧右新。从上到下依次为 THUNDER、NEON 和 SOLAR。车长、轮距、轴距和轮胎尺寸保持不变。

- [THUNDER V8](previews/blender-thunder-front.png) 将风挡和驾驶位后移，拉长机盖。宽后柱与后轮肩连成一体，行李厢盖向上翻出[一体式鸭尾](previews/blender-thunder-rear.png)。
- [NEON RX](previews/blender-neon-front.png) 采用缓缓上升的直腰线和平直门槛。前风挡向前延伸，后窗上的[百叶](previews/blender-neon-rear.png)沿同一斜面排列。
- [SOLAR S2](previews/blender-solar-front.png) 降低机盖中央，收窄敞篷座舱两侧。[双整流罩](previews/blender-solar-rear.png)从防滚环后方逐渐收低，融入后甲板。

[车身截面](../src/render/classic-body.ts)分别控制轮拱外扩和肩线高度。车身曲面使用沿车长和横截面方向的切线计算法线，让疏密不同的网格保持连续反光。[Blender 脚本](../scripts/blender-classics.py)读取[车舱参数](../src/content/classic-cabs.json)，生成[玩家和对手网格](../src/render/generated/classics.json)。下方全车图册保留了先前的造型。

### 掀背车、拉力车和旅行车的车身比例

[侧面对比](previews/hatchbacks-side.png) · [斜后方对比](previews/hatchbacks-rear.png) · [斜前方对比](previews/hatchbacks-front.png) · [Blender 模型库](../assets/blender/dustline-fleet.blend)

三张图均为左旧右新，自上而下依次为 SWIFT、FALCON、COAST。三车保留原来的轮胎、轴距和轮距。

- [SWIFT F2](previews/blender-swift-front.png) 的风挡前移，车顶延伸到后轮上方，收紧[尾门](previews/blender-swift-rear.png)下沿，形成五门掀背轮廓。
- [FALCON R4](previews/blender-falcon-front.png) 采用三门车身，前门加长，后侧窗向上收窄，宽轮肩托起后柱。[尾翼](previews/blender-falcon-rear.png)通过两块后掠支架连接后柱。
- [COAST W6](previews/blender-coast-front.png) 的机盖加长，车顶平缓延伸到[行李厢](previews/blender-coast-rear.png)上方。后排和行李厢各有独立侧窗，冲浪板横杆跟随新的车顶位置。

[座舱参数](../src/content/hatchbacks.json)控制风挡、车柱、车顶弧度和驾驶位。[Blender 脚本](../scripts/blender-hatchbacks.py)使用[共用窗框生成代码](../scripts/blender_glazing.py)生成[玩家和对手网格](../src/render/generated/hatchbacks.json)。下方全车图册保留了改动前的造型。

### 皮卡、远征 SUV 和厢式车的车身比例

[侧面对比](previews/utility-side.png) · [斜后方对比](previews/utility-rear.png) · [斜前方对比](previews/utility-front.png) · [Blender 模型库](../assets/blender/dustline-fleet.blend)

三张图均为同机位拍摄，左旧右新。自上而下依次为以下三款车，轴距和轮胎尺寸保持不变。

- [NOMAD T4](previews/blender-nomad-front.png) 抬高单排驾驶室，立起后窗。下沉的[货斗](previews/blender-nomad-rear.png)两侧留出轮包，备胎平放在斗沿以下。
- [SUMMIT X4](previews/blender-summit-front.png) 将平直的车顶延伸到[尾门](previews/blender-summit-rear.png)，立起后柱，后排车窗和行李厢侧窗各有独立窗框。
- [RELAY V5](previews/blender-relay-front.png) 将驾驶位前移，缩短车头。驾驶室和货厢共用连续的高顶，侧板一直延伸到[对开尾门](previews/blender-relay-rear.png)。

[座舱参数](../src/content/utility-cabs.json)同时控制驾驶员位置和窗框轮廓。[Blender 脚本](../scripts/blender-utility.py)据此生成玩家和对手的[两套网格](../src/render/generated/utility.json)。全车图册和早期比例对比图保留了改动前的造型。

### 三款跑车的车身比例

[斜前方对比](previews/sports-front.png) · [侧面对比](previews/sports-side.png) · [Blender 模型库](../assets/blender/dustline-fleet.blend)

两张图均为左旧右新，从上到下依次为 PULSE、VORTEX 和 COMET。三车保留各自的轴距、轮距和轮胎尺寸。

- [PULSE P1](previews/blender-pulse-front.png) 的鼻锥向前探出，前轮舱高于中央通道。窄座舱两侧向内收，底板在[后轮前方](previews/blender-pulse-rear.png)向上翻起。
- [VORTEX GT](previews/blender-vortex-front.png) 的风挡下沿前移，车顶两侧沿[后窗](previews/blender-vortex-rear.png)延伸到后轮拱。侧进气口下缘沿车门凹面向外翻出。
- [COMET RS](previews/blender-comet-front.png) 的风挡和车顶后移，留出更长的机盖。车顶弧线经后窗过渡到[短尾厢](previews/blender-comet-rear.png)。

[车身截面](../src/render/sports-body.ts)控制翼子板、车门和后肩。导出脚本把前轮拱之前的接缝传给 [Blender 脚本](../scripts/blender-sports.py)，由它生成车头、内凹风道和灯组。玩家和对手共用[这些网格](../src/render/generated/sports.json)。下方全车图册保留了重塑前的造型。

### 车头和侧面

[45 台车的前脸与车身图册](previews/vehicle-body.html) · [正前方](previews/vehicle-front.png) · [正侧面](previews/vehicle-side.png) · [前方斜视](previews/vehicle-angle.png)

[FALCON 正面近景](previews/falcon-nose.png) · [FALCON 斜前方近景](previews/falcon-quarter.png)

其余十款经典车的中网独立安装在平直的支承面上，外框、倒角和内缘共用左右镜像的轮廓。横条端点等高，竖条保持平行。保险杠在中网外侧转向翼子板，机盖和下唇各自收边。车门拉手、后视镜下盖和转向灯来自 Blender 部件库，侧窗密封条和中柱沿玻璃曲面定位。

按住 **Q** 从汽车左侧看，按住 **E** 从右侧看。两键同时按住时以后按的键为准。松开两键恢复原镜头，保留 C 键选定的视角与山地环视角度。镜头跟随实际车头方向，包括漂移时的偏转。汽车侧视使用 38° 垂直视野，按画面宽高比和车身尺寸计算距离后再拉远 30%。贴近场地边界时镜头抬高，保持车辆在画面中心。

本轮图册提供正面与斜前方两种角度，展示车头的安装位置和侧面反光。[上一轮三视角图册](previews/vehicle-studio.html)保留此前的车身设计。正侧面用长焦镜头展示轴距和腰线。下面两张图则使用游戏的左右侧视参数，车身位于平地，未叠加界面或加速特效。

[Q 左侧](previews/quartz-q.png) · [E 右侧](previews/quartz-e.png)

经典车的引擎盖从前轮拱渐变到车灯上缘。奥迪和纯电车型的中网饰条或贯穿灯带在车头中央保持等高，两端随翼子板向外过渡。公路车的车门下部向内收，门缝和把手按同一曲面定位。封闭轮拱的车型在轮胎内侧增加遮挡，保留转向和悬挂行程。KITE 保留外露悬挂和开放式车轮。

### 车尾近景

[45 台车的追车图册](previews/vehicle-chase.html) · [全部车尾对照图](previews/vehicle-chase-all.png) · [四款纯电车](previews/electric-rear.png) · [奥迪 A6L 和 A7](previews/audi-rear.png) · [FALCON R4](previews/blender-falcon-rear.png) · [VORTEX GT](previews/blender-vortex-rear.png)

图册可以在 16∶9 完整画面和同机位车尾细节之间切换。Blender 与游戏共用[追车相机参数](../src/render/chase-camera.ts)。平地直行时垂直视野为 64°，标准机位在车身中心后方 9.5 米，高 3.9 米，望向前方 20 米。根据每辆车的车高或悬挂升程调整机位和目标点。画面采用默认涂装、平路和静止悬挂，不含加速视野变化、界面和天气特效。

Blender 用同一机位分别渲染包含车辆和阴影的完整赛道画面与车尾特写。特写按 3840 × 2160 的投影裁切，缩小三倍后仅为 1280 × 720 全景的车身中心补充细节。灯光、测试直道和路肩由 Blender 搭建，远山来自游戏的全景贴图。

- 四款纯电车和两款奥迪的后窗两侧向内收拢，后轮上方的肩线延伸至尾灯外缘。保险杠下沿向轮拱抬起，奥迪的双侧排气口嵌入扩散器。牌照嵌入钣金凹槽，SU7 的牌照位于尾门下方。灯罩从车尾延伸到后翼子板，保险杠反光片在刹车时保持原亮度。
- 13 款经典赛车的玩家模型在尾门上压出梯形牌照槽。FALCON 的灯带沿翼子板回折，VORTEX 的斜向灯条延伸到贯穿灯下方，NEON RX 保留四圆灯。高底盘车型的后保险杠下方配有金属护板。经典车的追车预览使用与游戏相同的 DL 007 牌号。

### 曲面、灯具和轮胎

- 经典赛车的车头按横向和纵向曲率贴合格栅，车窗上沿加深。玩家车轮采用 40 段胎体和 48 段轮圈，公路、赛道和全地形胎各有一种 256 × 192 法线贴图。胎面沿周向重复四次，四个车轮共享贴图。对手与幽灵车沿用轻量车轮。Blender 模型库内已打包三种胎纹。
- 奥迪与电车的前翼子板和车鼻共用接缝顶点，车头收窄部分避开前轮转向范围。灯具分层表现反射杯和透镜，轮胎侧壁增加沿圆弧排列的字样。越野轮胎用带倒角的立体胎块表现胎肩和沟槽。
- 摩托车保留前叉、把手和骑手手臂的联动。头盔面罩有分区染色，护胫随小腿倾角收窄。EMBER 和 IRON 的圆灯分成日行灯环、反射腔、金属压圈和凸透镜。

### 离线生成

[烘焙脚本](../scripts/blender_occlusion.py)在 Blender 中对车身和车轮分别做短距离射线采样，把缝隙处的遮蔽写入顶点色。GLB 保留浮点顶点位置，颜色压缩到每通道 8 位，法线使用归一化 16 位整数。Three.js 加载时自动解析 `KHR_mesh_quantization`。23 个 GLB 均按需加载，游戏不执行烘焙。

车库按需加载每款汽车和摩托车的 3D 渲染图，预览使用固定涂装。更新经典赛车和摩托车的 Blender 模型库后，运行以下命令即可重绘 `public/vehicles/` 下的 18 张 WebP 缩略图。脚本读取汽车库的 Road 分组和摩托车库，用集合名的第一个单词匹配车型编号。只更新部分车型时，可在 `--catalog` 后加上编号，例如 `swift falcon`。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-vehicle-gallery.py -- --catalog
```

飞行器和长板使用同一套棚拍灯光。以下命令直接导出游戏模型，并在 `public/aircraft/` 和 `public/boards/` 中生成 WebP。飞行滑板保留滑手，速降长板单独展示板面和轮组。要单独更新 F-14，可在第二条命令末尾追加 `tomcat tomcat-swept`，分别渲染展开和后掠状态。

```sh
node --import tsx scripts/export-fleet.ts equipment /tmp/dustline-equipment.json
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-vehicle-gallery.py -- --equipment /tmp/dustline-equipment.json
```

下面前六条命令更新越野车、电车、奥迪、经典跑车和两组竞赛车及其 PNG 缩略图。只更新 GLB 和 Blender 模型库时可以传入 `--skip-gallery`。最后一条命令重绘棚拍。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --electric
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --audi
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --sports
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --racers
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --legends
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-vehicle-gallery.py
```

七个 Blender 模型库更新后，在项目根目录运行以下命令即可重绘全车追车图册。只检查某几辆车的构图时，可在第一次渲染命令末尾加上 `--draft quartz titan`，并跳过后续合成。

```sh
out=$(mktemp -d)
node --import tsx scripts/export-chase.ts "$out/view.json"
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out"
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --finish
python3 scripts/chase-gallery.py "$out" "$out/view.json"
cp "$out/vehicle-chase.html" "$out/vehicle-chase-all.png" docs/previews/
```

### 重绘车头和侧面

以下命令复用六个模型库和驾驶员数据。第一遍生成每辆汽车的三个角度，第二遍生成总览图、图册图片和游戏车库缩略图。去掉 `--garage` 可以保留已有的车库缩略图。第三遍用游戏的侧视参数渲染 QUARTZ。只检查构图时，可在第一遍的命令末尾添加 `--draft quartz titan`，并跳过后续步骤。

```sh
out=$(mktemp -d)
node --import tsx scripts/export-chase.ts "$out/view.json"
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio --sheets --garage
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio --keys quartz
python3 scripts/chase-gallery.py "$out" "$out/view.json" --studio
cp "$out"/vehicle-*.png "$out"/quartz-q.png "$out"/quartz-e.png "$out/vehicle-studio.html" docs/previews/
```

前脸图册和近景使用相同的导出数据。使用 `--garage` 时会同步替换车库缩略图。

```sh
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio --body
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio --body --sheets --garage
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio --fascia falcon
python3 scripts/chase-gallery.py "$out" "$out/view.json" --body
cp "$out/vehicle-angle.png" "$out/vehicle-front.png" "$out/vehicle-body.html" "$out/falcon-nose.png" "$out/falcon-quarter.png" docs/previews/
```

车轮图册复用以上的机位数据。只需特写时，在第一次渲染末尾加 `--wheel`，跳过拼图和图册步骤。

```sh
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio --wheels
nice -n 15 blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-chase.py -- "$out/view.json" "$out" --studio --wheels --sheets
python3 scripts/chase-gallery.py "$out" "$out/view.json" --wheels
cp "$out/vehicle-wheel.png" "$out/vehicle-side.png" "$out/vehicle-wheels.html" docs/previews/
```

## 车尾横截面

车库中有 59 款汽车。13 款经典车使用 Blender 零件与曲面装配，另外 8 款赛车、14 款公路车和 24 款越野车按车型加载 GLB。车尾设计保留后轮上方的轮眉，在尾门处逐渐收平。QUARTZ 的后窗下方采用中央略高的弧面，灯带、玻璃下沿和后围跟随同一条轮廓。

[赛车后视图](previews/racers-rear.png) · [另四台赛车的后视图](previews/legends-rear.png) · [越野车后视图](previews/vehicle-chase.html)

[车身几何测试](../tests/vehicle-detail.test.ts)沿车尾横截面每隔 10 厘米取样，检查 13 款经典车和 11 款有可见后盖的 Blender 车型。横截面检测只读取车漆网格，避开尾翼、雨刷和灯罩。灯光检查从每辆车的追车机位向尾灯面投射射线，确认双侧尾灯可见，KITE 单独检查中央雨灯。

## Blender 模型库

[打开模型库](../assets/blender/dustline-fleet.blend) · [查看四款模型的离线预览](previews/blender-fleet.png)

[VORTEX GT 前视特写](previews/blender-vortex-front.png) · [THUNDER V8 后视特写](previews/blender-thunder-rear.png)

Blender 5.2.3 文件中，`Air` 包含 16 款飞机，`Road` 包含 13 款汽车。每款模型都标记为单独的集合资产，汽车四轮保留各自的局部原点。文件展示静态网格与近似材质。可变翼以展开姿态保存，比赛中的后掠动画、车门号码、车牌和加速火焰由游戏生成。

- 主翼、平尾、鸭翼和边条由多道截面在 Blender 中放样成型，翼尖逐渐变薄，前后缘收拢。舱盖前部斜升，后方整流罩逐渐融入机背。喷口内壁压暗，机身两端去掉了退化三角形。
- 汽车使用分层轮圈、简化的胎面和后扩散器导流片。运动型车身增加侧裙、撞色嵌条和前分流板。高尾翼车型采用收尖的端板。对手继续使用低面数车身和车轮。
- 机体、轮圈和车身配件沿用原有材质批次。游戏同步读取 [Blender 导出的共享部件](../src/render/generated/parts.json)，不加载完整模型库。导出的坐标为 Y 轴朝上，车头或机头指向 −Z。法线采用三分量有符号整数存储，加载时归一化。

### 机身与座舱

[查看 16 款机型的等比例三视图](previews/airframe-views.png) · [查看 12 款旧机型的 Blender 预览](previews/blender-airframes.png)

三视图按游戏模型单位统一缩放，左侧为俯视，右上为侧视，右下为正视。LANCER 采用高置平尾，F-14 按展翼姿态展示。SWIFT 使用机腹进气口，F-14 的双发之间留有凹槽，MANTA 的机背向两侧延伸至飞翼。每款机型都有独立的截面、舱盖颜色和基础涂装。机翼面板沿前缘和后缘的折点分段，F-14 收翼时带动接缝、徽记与航行灯。

[机体建模脚本](../scripts/blender-airframes.py)在 Blender 中生成机身、进气口卷边与内壁、垂尾根部、扁喷口和座舱内部。游戏读取[导出的索引网格](../src/render/generated/airframes.json)，座椅、仪表遮光罩和头盔沿用机体材质批次。F-14 是串列双座，其余机型是单座。旧机型每架 2,520 至 4,152 个三角面，均为 6 个材质批次，不含喷焰。预览使用单线程 Cycles 棚拍灯光，游戏内光照随地图变化。

### 阵风与 F-35A

[两款新机的 Blender 前后视角](previews/blender-rafale-f35a.png)。阵风采用银灰蓝尾涂装，双翼各有一枚圆形徽记。F-35A 采用烟金色无框舱盖和石墨灰折线涂装。两款游戏模型分别有 3,884 和 3,160 个三角面，各使用 6 个材质批次，不含喷焰。机库内的速度与操控数值为竞速玩法设定。

所有带垂尾的机型都使用从根部向顶端收薄的截面，色带、编号和接地检查沿用该截面。没有垂尾的 MANTA 保留飞翼轮廓。

### 歼-20 与苏-35

[双机离线预览](previews/blender-jets.png)中，左侧是石墨灰的歼-20，右侧是冰蓝色的苏-35。两款机体以独立截面塑造机鼻、座舱背脊和尾锥，机翼迷彩、垂尾编号和喷口金属片都合入现有材质。歼-20 机体有 3,664 个三角面，苏-35 有 3,932 个，均为 6 个材质批次，不含加力喷焰。喷口亮度随空速变化，复用航行灯的颜色缓冲区。

### 新增车型

- **SOLAR S2** 的[开放式座舱](previews/blender-solar-front.png)保留方向盘、仪表和两张桶椅。[双防滚环](previews/blender-solar-rear.png)立在头枕后方。车手采用固定坐姿，头盔复用摩托车模型的部件。轻量后驱，适合连续变向。
- **RELAY V5** 采用前移驾驶舱和封闭高顶货厢。[车尾特写](previews/blender-relay-rear.png)可见对开门、铰链和竖向尾灯。前驱，车身较重，急弯前需提前制动。
- **PULSE P1** 的[前轮拱散热口](previews/blender-pulse-front.png)沿曲面排列，窄座舱上方的进气口向后延伸至[中央背鳍和宽幅尾翼](previews/blender-pulse-rear.png)。后驱，适合铺装路面的高速弯。
- **NEON RX** 采用固定升起的[翻灯](previews/blender-neon-front.png)、五辐轮圈、七片后窗百叶和[四圆尾灯](previews/blender-neon-rear.png)。后驱，转向快，适合漂移。
- **COAST W6** 采用加长车顶、独立后侧窗和[车顶冲浪板](previews/blender-coast-rear.png)。板身两端上翘，尾鳍朝上，绑带固定在两根横杆上。四驱，高速弯抓地较强。
- **DUNE XR** 采用[四盏车顶辅助灯、护板和块状胎纹](previews/blender-dune-front.png)。短座舱后方的[V 形支撑与外露防滚架](previews/blender-dune-rear.png)围住倾斜的散热器。四驱，驶上路肩时速度损失较小。

六款车共用[车型装配代码](../src/render/vehicle-variants.ts)，支持车库换色。低面数版本保留主要轮廓，回放可以使用。比赛沿用原有对手阵容。

### 十三款汽车的比例与细节

[Blender 同比例对比图](previews/blender-proportions.png)左列是调整前，右列是调整后，从上至下为 SUMMIT X4、FALCON R4、NOMAD T4。下文其他单车特写记录各部件初次制作时的外形。最新模型以模型库的 `Road` 集合为准。

13 款车保留原车长和轴距，按车型调整宽高。SUMMIT 换用低矮的行李架和流线型顶箱，FALCON 的前风挡倾角加大，车顶进气口向后收窄。NOMAD 的货厢侧板顺着后翼子板下降，平放的备胎单独校正长宽比。车轮和车身一起降低，轮距随前轮眉和胎宽调整。碰撞宽度、高度和赛道边界余量使用更新后的车型比例。

车轮通过独立的父节点抵消车身非等比缩放，转向和自转时保持圆形。轮拱按车型的纵高比开口，内侧增加深色衬板，轮距与刹车痕迹使用同一组数据。Blender 保存后重新打开，逐轮检查旋转轴的世界缩放和胎面最低点。

车身重新塑造了前后包角、引擎盖凹面、肩线和车门下沿。进气口、尾灯边框、卡钳和卷边排气管由 Blender 生成。卡钳位于制动盘与轮辐之间，排气口中心仍与喷焰对齐。特写使用 Cycles 单线程棚拍光照，游戏内反射随场景变化。

[FALCON R4 前灯与轮圈](previews/blender-falcon-front.png) · [轮辐与胎侧特写](previews/blender-falcon-wheel.png) · [VORTEX GT 分段尾灯](previews/blender-vortex-rear.png) · [SUMMIT X4 后灯组](previews/blender-summit-rear.png) · [THUNDER V8 三联尾灯](previews/blender-thunder-rear.png)

Blender 生成带内凹镜片和卷边的后视镜、六种轮辐、沿胎侧弯曲的 DUSTLINE 字样、前灯反光杯和尾灯导光条。玩家版的弧形尾灯使用相同的曲线权重生成灯壳和凸面光导，向翼子板转折时保持两侧对称。玩家车轮共用一份朝外的轮圈网格，左轮先绕竖轴旋转半圈再自转，省去车轮内侧重复的轮辐与制动盘。对手和备胎保留双面简化轮圈。尾翼端盖使用三角扇，避免中心顶点出现零法线。

车身合并后和玩家车轮缩放后，将法线存为归一化的 16 位有符号整数。13 款玩家车的独立几何缓冲合计为 6,013,650 字节。单车的四轮共享缓冲只计算一次，不包含纹理、动态特效和引擎开销。

| 车型 | 玩家三角面 | 对手三角面 | 玩家独立几何缓冲（KiB） |
| --- | ---: | ---: | ---: |
| SWIFT F2 | 17,800 | 4,166 | 445.7 |
| FALCON R4 | 17,964 | 4,398 | 457.6 |
| COMET RS | 17,874 | 4,586 | 442.7 |
| NOMAD T4 | 17,408 | 4,334 | 413.3 |
| THUNDER V8 | 17,444 | 4,512 | 429.0 |
| VORTEX GT | 18,546 | 4,658 | 454.1 |
| SUMMIT X4 | 17,356 | 4,566 | 416.2 |
| NEON RX | 18,090 | 4,530 | 487.6 |
| COAST W6 | 18,796 | 4,714 | 487.1 |
| DUNE XR | 18,692 | 4,246 | 448.3 |
| SOLAR S2 | 18,992 | 4,534 | 513.1 |
| RELAY V5 | 17,690 | 4,176 | 441.9 |
| PULSE P1 | 17,722 | 4,788 | 436.2 |

上表三角面按车身与四轮合计，十三款玩家车共 234,374 面。玩家车身保留 7 个材质批次，带备胎的 NOMAD 为 8 个，对手为 5 个。以下是首次接入 Blender 时的历史数据。

| 首次接入时的三角面合计 | 改动前 | 改动后 | 减少 |
| --- | ---: | ---: | ---: |
| 12 架飞机的机体，不含喷焰 | 37,598 | 32,242 | 14.2% |
| 7 辆玩家汽车的车身和四轮 | 118,612 | 111,286 | 6.2% |

### 离线重建

几何源包括 [Blender 建模脚本](../scripts/blender-parts.py)、[汽车曲面与装配](../src/render/vehicle-model.ts) 和 [机体轮廓](../src/content/airframes.ts)。直接编辑模型库不会自动回写游戏。以下命令在项目根目录运行，生成的模型库与预览保存在临时目录中。只重建模型时可以省略两个 PNG 参数并跳过后续预览命令。特写支持车型代号与 `front`、`rear`、`side`、`wheel` 的组合。

```sh
work=$(mktemp -d)
node --import tsx scripts/export-fleet.ts wings "$work/wings.json"
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-parts.py -- "$work/wings.json" src/render/generated/parts.json
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-bike-parts.py -- src/render/generated/bikes.json
node --import tsx scripts/export-fleet.ts shells "$work/shells.json"
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-airframes.py -- "$work/shells.json" src/render/generated/airframes.json
blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-utility.py
blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-hatchbacks.py
blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-classics.py
node --import tsx scripts/export-fleet.ts sports "$work/joints.json"
blender -b -t 1 --factory-startup --python-exit-code 1 -P scripts/blender-sports.py -- "$work/joints.json" src/render/generated/sports.json
node --import tsx scripts/export-fleet.ts fleet "$work/fleet.json"
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-fleet.py -- "$work/fleet.json" "$work/dustline-fleet.blend" "$work/preview.png" "$work/jets.png"
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-air-studio.py -- "$work/fleet.json" "$work/airframes.png"
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-air-studio.py -- "$work/fleet.json" "$work/rafale-f35a.png" rafale f35a f35a rafale
blender -b "$work/dustline-fleet.blend" -t 1 --python-exit-code 1 --python scripts/blender-car-studio.py -- "$work" swift-front swift-rear falcon-front falcon-rear falcon-wheel comet-front comet-rear vortex-front vortex-rear nomad-front nomad-rear summit-front summit-rear thunder-front thunder-rear neon-front neon-rear coast-front coast-rear dune-front dune-rear solar-front solar-rear relay-front relay-rear pulse-front pulse-rear
```

## 摩托车与骑手

[五款摩托车的 Blender 模型](../assets/blender/motorcycles.blend) · [运动与越野款前侧](previews/blender-bikes-front.png) · [后侧](previews/blender-bikes-rear.png)

[新增三款前侧预览](previews/blender-road-bikes-front.png) · [后侧预览](previews/blender-road-bikes-rear.png)

- **EMBER 750** 采用单圆灯、低车把、钢丝辐条和驼峰短尾，骑手前倾。换向灵敏，适合连续弯道。
- **IRON V1200** 使用低座、前置脚踏、高车把、实心轮圈和包覆式后挡泥板。起步快，转向较缓。
- **NORTH GT** 使用高风挡、双头灯、双边箱与直立骑姿。高速抓地较强，适合长距离路线。

三款车的[车身与骑姿参数](../src/render/road-bikes.ts)共用手把和脚踏安装点。选车、自由驰骋与回放按车型编号加载，摩托车比赛的五名对手各使用一款。

APEX R600 使用抬高的尾壳、双段尾灯、侧翼与六辐轮圈。TRAIL X450 使用长尾板、油箱护罩、交叉辐条和错列胎块。五款车的头盔与骑行夹克按网格分区换色，后摇臂、车牌支架和消声器沿用车身材质批次。前后轮共享几何，在转向与自转前抵消车身缩放，保持圆形。

玩家车型增加了分色骑行靴、护膝滑块、头盔后排气口和前刹车卡钳。公路胎带有浅 V 形沟槽，越野胎在两侧增加倾斜胎块。骑手背号跟随涂装配色，APEX 和 TRAIL 的短尾牌也印有相同号码。

游戏中，手套、握把和前轮绕前叉轴线一起转动。[手臂变形](../src/render/motorcycle-steering.ts)用两个权重抵消肩部转动，手肘随之弯曲。Blender 模型保存直行静态姿势。转向变化只影响外观，车辆操控参数保持原值。

| 车型 | 背号 | 玩家三角面 | 对手三角面 | 玩家几何缓冲区 |
| --- | ---: | ---: | ---: | ---: |
| APEX R600 | 06 | 11,412 | 4,102 | 337 KiB |
| TRAIL X450 | 45 | 10,844 | 4,166 | 327 KiB |
| EMBER 750 | 75 | 10,682 | 3,536 | 311 KiB |
| IRON V1200 | 12 | 10,620 | 3,596 | 319 KiB |
| NORTH GT | 09 | 11,474 | 4,140 | 346 KiB |

按完整模型统计，包含接地阴影和玩家喷焰。几何缓冲区按独立几何的索引、顶点属性与变形目标字节数计算，共享的前后轮只算一次。玩家仍为 15 个网格，对手为 14 个。

游戏读取 [Blender 烘焙的摩托车部件](../src/render/generated/bikes.json)，再由 [摩托车装配代码](../src/render/motorcycle.ts) 合并材质、安装前叉与车轮。模型库保留各车的独立资产集合、转向轴和车轮轴心，省略动态喷焰与地面阴影。要同步修改游戏，请编辑部件脚本或装配代码，直接编辑模型库不会回写。以下命令在项目根目录执行。前两个 PNG 对应新增三款，后两个对应运动与越野款。只生成模型时可以省略全部 PNG 参数。

```sh
work=$(mktemp -d)
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-bike-parts.py -- src/render/generated/bikes.json
node --import tsx scripts/export-fleet.ts bikes "$work/bikes.json"
blender -b -t 1 --factory-startup --python-exit-code 1 --python scripts/blender-motorcycles.py -- "$work/bikes.json" "$work/motorcycles.blend" "$work/road-front.png" "$work/road-rear.png" "$work/front.png" "$work/rear.png"
```

## 早期车型建模记录

汽车与摩托车使用 Three.js 程序化几何，细节按现有材质合并。更新保留车型尺寸、轮胎接地点、换色、转向和排气火焰接口。

- 汽车：区分小钢炮短尾翼、拉力车车顶进气、跑车低位格栅与贯穿尾灯、皮卡护板与竖向尾灯；补充机盖散热口、双辐轮毂和卡钳。
- 前后保险杠上的格栅、灯组和下包围按横向细分后弯曲，避免大三角面穿入车壳。细分面没有增加材质批次。
- 摩托车：渐变截面构建油箱、整流罩和尾壳；赛道车使用弧形风挡、双灯、后视镜和随前叉转动的挡泥板；越野车使用高挡泥板、双层灯组、护手、护底与交叉辐条。
- 两台摩托车补充排气弯管、链条、后减震弹簧、制动盘、仪表、头盔面罩和骑行服细节。小部件降低细分，玩家模型仍在原有 15 个网格、12,000 三角面预算以内。
- 选车页 SVG 同步细化轮毂、制动盘、车灯、风挡和护具。

第二轮细化：

- 车窗增加上下密封条与渐宽的后侧车柱；SWIFT 的车顶后缘延长，形成更明确的掀背轮廓。皮卡增加尾门把手。
- 汽车轮圈按车型区分：跑车采用更大轮圈与双辐条，掀背车采用八辐条，皮卡采用小轮圈与六根宽辐条。轮胎外径保持不变，玩家胎面增加环形沟槽。
- 辐条由平面改为内凹曲面，轮桶、刹车盘和孔位用顶点颜色区分深浅，继续共用金属材质；玩家、对手和离线导出均传入实际车型。
- 摩托车前胎收窄、后胎加宽，仍共享轮胎几何；运动版前叉增加暖金色金属效果。
- 骑手改用渐变半径、圆滑端部的四肢与收腰躯干，补齐肩颈衔接，调整头盔比例、贴合肩部的护具和黑色手套。运动版补充背部隆起，头盔加入随涂装换色的细条纹。
- CPU 预览同步读取顶点颜色；几何检查确认使用顶点颜色的材质拥有完整且有效的颜色属性，避免实际渲染时出现黑色部件。

第三轮细化：

- 汽车增加机盖肩线与内收腰线，跑车前后轮拱更饱满；门缝、渐宽侧饰条、机盖分缝与散热口随车身曲面贴合，后扩散器增加向上收起的底面和纵向导流片。
- 车门号码由平面贴片改为曲面网格；离线射线检查覆盖四台汽车两侧，确认贴花位于车壳外侧，左右文字方向一致。
- 摩托车油箱、整流罩和尾壳插入平滑过渡截面，修正纵向接缝法线；运动版深色通风区、斜向饰条和两台车的尾壳饰条按底层三角面裁切，避免饰面穿壳，补充整流罩紧固件。
- 选车页同步渐宽车门饰条、摩托车斜向侧饰面与尾壳细条纹。保持已有材质合批和几何预算。

新增车型（汽车目录扩展为 7 款，摩托保留 2 款）：

- **THUNDER V8**：长机盖、隆起进气口、四圆灯、五辐轮毂、双赛车条纹与鸭尾；后驱、245 km/h，漂移幅度更大，需提前制动。
- **VORTEX GT**：低矮短座舱、后部发动机散热栅、侧进气、前分流板、高尾翼与大轮圈；后驱、307 km/h，加速与制动更强，路肩损耗更高。
- **SUMMIT X4**：高顶完整后舱、独立后侧窗、行李架、低矮行李箱、涉水喉和护板；四驱、200 km/h，耐损、路肩减速少，转向较慢。
- 车库 SVG、动态车型数量、存档选择和独立成绩同步接入。五位汽车 AI 中加入这三款车型，保留六车同场；肌肉车车手配速设为 1.02。
- 新车型玩家模型为 16,234 / 16,584 / 16,058 三角面；对手版本为 4,696 / 4,752 / 4,712 三角面。对手车身纵向采样采用 32 段，保持原有 4,800 面与 5 个车身材质批次预算。五辆汽车对手共 23,552 面、35 个网格。
- 预览画布按实际车型数扩展行数，九款车均可完整展示。

上一轮模型优化（曲面与索引合批）：

- 掀背车、跑车与肌肉车的尾翼改为封闭弧面翼型，具备圆润前缘、渐薄尾缘和完整的上下表面；前缘接缝法线连续，避免高光出现硬折线。
- THUNDER 的机盖进气改为前高后低的收窄曲面，增加凹入式进气口和微凸圆灯透镜。VORTEX 的侧进气扩大到车门后方，车身腰线同步内收，饰面贴合凹面。
- 车顶增加弧度，侧窗与车柱随车顶边缘抬升；修正 VORTEX 车柱位置。车窗使用同一材质内的渐变顶点色。
- NOMAD 与 SUMMIT 增加黑色轮眉及固定螺钉；玩家轮毂补齐辐条侧面，轮胎侧壁细环改为低面数环带。车库 SVG 同步曲面尾翼、进气口和轮眉。
- 合并几何时保留原有索引、UV 接缝、法线与顶点色，不再把所有三角面展开成独立顶点。汽车玩家模型的独立几何缓冲数据降低约 **59%–62%**，对手降低约 **55%–60%**；共享此合并函数的摩托车也同步受益。没有增加材质批次、改变车轮接地点或排气口。

以下为索引合批完成时的历史统计：

| 玩家车型 | 三角面 | 独立几何缓冲（KiB） | 较索引合批前降低 |
| --- | ---: | ---: | ---: |
| SWIFT F2 | 15,942 | 397.6 | 61.9% |
| FALCON R4 | 16,254 | 423.1 | 60.7% |
| COMET RS | 16,282 | 409.0 | 61.5% |
| NOMAD T4 | 16,628 | 466.8 | 58.8% |
| THUNDER V8 | 16,234 | 404.3 | 61.9% |
| VORTEX GT | 16,584 | 419.6 | 60.9% |
| SUMMIT X4 | 16,058 | 434.3 | 59.5% |

缓冲数据按每个独立 BufferGeometry 的属性和索引字节数统计，四只车轮共享的几何只计一次；数值不包含贴图、阴影、火焰或引擎开销，不等于总显存占用或帧率变化。导出脚本会打印当前几何缓冲大小。

本轮细化（后视镜、雨刷与胎纹）：

- 七款汽车的后视镜采用前窄后宽的流线外壳、连续黑色包边和内嵌椭圆镜面，跑车镜壳更扁。端点使用三角扇，移除零面积三角面，并平滑端点和纵向接缝处的法线；对手版本保留镜面轮廓。
- 前雨刷和下沿饰板改为采样各车型实际挡风玻璃曲面，适配肌肉车、低矮超跑和高顶 SUV。掀背车与 SUV 增加后雨刷和随原刹车灯一同变亮的高位刹车灯。
- 非肌肉车的投射灯增加锥形反光杯和微凸透镜，同时减少原灯圈的细分。下进气口补齐横向叶片；SWIFT 使用 C 形尾灯，车尾补充不发光的倒车灯灯片、红色反光片与面板分缝。
- 玩家轮胎增加沿多边形胎肩贴合的斜向胎纹，皮卡与 SUV 的纹路更宽、更密。胎纹使用原橡胶材质的顶点颜色，四只车轮仍共享几何，轮胎接地半径保持 0.46。顶点着色只在汽车装配时启用，摩托车继续使用原橡胶材质设置。
- 选车页 SVG 同步流线后视镜、分段尾灯、下进气口和越野胎纹。前后离线预览及三款新增车辆的展示图均已更新。

下表为七款车型完成雨刷与胎纹细化时的历史数据。汽车车身保持玩家 7 个材质批次（带备胎的 NOMAD 为 8 个）、对手 5 个，四轮和排气接口保持原样；玩家仍低于 18,000 面、对手低于 4,800 面的原预算。

| 车型 | 玩家三角面 | 玩家独立几何缓冲（KiB） | 对手三角面 |
| --- | ---: | ---: | ---: |
| SWIFT F2 | 16,608 | 415.6 | 4,612 |
| FALCON R4 | 16,916 | 440.8 | 4,784 |
| COMET RS | 16,862 | 424.1 | 4,772 |
| NOMAD T4 | 17,272 | 484.5 | 4,688 |
| THUNDER V8 | 17,006 | 424.7 | 4,696 |
| VORTEX GT | 17,164 | 434.7 | 4,752 |
| SUMMIT X4 | 16,784 | 452.5 | 4,712 |

预览：

- [三款新增车辆](previews/new-vehicles.png)
- [前视角](previews/vehicles-front.png)
- [后视角](previews/vehicles-rear.png)

预览导出直接读取模型顶点，不启动游戏、浏览器、Canvas 或 WebGL。Python 渲染器需要 NumPy、Pillow；当前字体路径使用 macOS 系统字体。

```sh
node --import tsx scripts/preview-vehicles.ts /tmp/vehicle-preview.json
python3 scripts/render-vehicle-preview.py /tmp/vehicle-preview.json docs/previews/vehicles-front.png
python3 scripts/render-vehicle-preview.py /tmp/vehicle-preview.json docs/previews/vehicles-rear.png --rear
```

静态图使用简化光照，汽车只导出车身与车轮，不包含 Canvas 号码贴花和牌照。图中的网格和面数也不包含阴影、火焰；不能用静态图判断运行帧率或最终环境反射。

本轮验证：

```sh
node --import tsx --test tests/vehicle-model.test.ts tests/motorcycle.test.ts tests/sprint-effects.test.ts tests/opponents.test.ts tests/selection.test.ts
npm run build
```

35 项相关检查全部通过，覆盖车轮接地、车灯可见性、车门贴花贴合、翼型上下表面、进气口遮挡、辐条侧面朝向、UV/法线/顶点色保真、几何缓冲与三角面预算、资源释放、选车、对手和火焰接口。生产构建通过；Vite 仍提示 Three.js 分包超过 500 kB。

验证使用 Node 测试、生产构建和 CPU 静态预览，不启动游戏；静态预览不能验证实际驾驶观感或运行帧率。
