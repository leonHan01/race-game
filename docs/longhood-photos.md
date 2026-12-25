# 九款双门跑车的外形参考

[斜前与斜后视图](previews/longhood-quarters.jpg) · [本轮曲面修改对比](previews/longhood-surface-comparison.jpg) · [模型三视图](previews/longhood-nine.jpg) · [前后造型改动对比](previews/longhood-fascia-comparison.jpg) · [Blender 源文件](../art/longhood/)

照片链接指向发布页面，部分角度来自斜前或斜后视图。同一图集可能包含多个角度。外部照片仅用于比对，未作为游戏贴图。侧面主体以用户提供的照片为准，轮位和整车边界沿用游戏参数。透视、镜头和版本差异会影响比例，未用照片推定实车精确尺寸。

| 车型 | 前方参考 | 后方参考 | 侧面参考 | 主要核对部位 |
| --- | --- | --- | --- | --- |
| [TZ3 Stradale](../art/longhood/tz3.blend) | [caranddriver.gr](https://www.caranddriver.gr/eidiseis/arthro/alfa_romeo_tz3_stradale_zagato_mia_agnosti_italida_thea-7737510/) | [luxatic.com](https://luxatic.com/alfa-romeo-tz3-stradale-by-zagato/) | [classicdriver.com](https://www.classicdriver.com/en/article/cars/alfa-romeo-tz3-stradale-zagato-a-snake-disguise) | 盾形格栅、两侧进气口、截尾黑色面板及圆灯 |
| [Z8 Coupé 假想版](../art/longhood/z8coupe.blend) | [autoevolution.com](https://www.autoevolution.com/news/open-top-icon-remembering-the-bmw-z8-roadster-2000-2003-179564.html) | [carola-daimler.de](https://www.carola-daimler.de/fahrzeuge/kaufen/bmw-z8-roadster-e52) | [autoevolution.com](https://www.autoevolution.com/cars/bmw-z8-roadster-e52-2000.html) | 横置双肾格栅、外置圆灯、细长尾灯和两侧排气 |
| [12Cilindri](../art/longhood/f12cilindri.blend) | [hypebeast.com](https://hypebeast.com/2024/5/ferrari-12cilindri-v12-sports-coupe-release-info) | [caranddriver.com](https://www.caranddriver.com/photos/g60650448/2025-ferrari-12cilindri-gallery/) | [autonotizen.de](https://autonotizen.de/neuigkeiten/ferrari-12cilindri-sportwagen-v12-coupe-spider-2024) | 黑色前饰板、分区下格栅、细长尾灯及四出排气 |
| [Bristol Fighter](../art/longhood/bristolfighter.blend) | [sljhackett.co.uk](https://www.sljhackett.co.uk/cars/397.htm) | [commons.wikimedia.org](https://commons.wikimedia.org/wiki/File%3ABristol_Fighter.jpg) | [planetcarsz.com](https://www.planetcarsz.com/carros/2003-bristol-fighter) | 四圆灯、矮格栅、后窗下沿、外红内白的独立尾灯 |
| [Viper GTS](../art/longhood/vipergts.blend) | [motortrend.com](https://www.motortrend.com/reviews/2013-srt-viper-first-test) | [westcoastexoticcars.com](https://www.westcoastexoticcars.com/used-vehicle-2013-dodge-srt-viper-gts-c-1188/) | [jldauto.net](https://www.jldauto.net/inventory/2013-dodge-srt-viper-gts/621011) | 中央进气口、横向双层进气格栅、尾灯与深色牌照区 |
| [Peugeot 907](../art/longhood/peugeot907.blend) | [planetcarsz.com](https://www.planetcarsz.com/carros/peugeot-907-concept-2004) | [mad4wheels.com](https://www.mad4wheels.com/peugeot/907-concept-2004/car-wallpaper-359825) | [gerane.com](https://www.gerane.com/peugeot/peugeot-907-concept-v12-tribute-performance-and-design) | 弧形进气口、斜向长灯、灯罩内的圆形尾灯和侧排气 |
| [Devon GTX](../art/longhood/devongtx.blend) | [mad4wheels.com](https://www.mad4wheels.com/devon/gtx-2009/car-wallpaper-265024) | [planetcarsz.com](https://www.planetcarsz.com/carros/2009-devon-gtx) | [planetcarsz.com](https://www.planetcarsz.com/carros/2009-devon-gtx) | 低位双风道、罩内投射灯和两侧矩形尾灯 |
| [TVR Sagaris](../art/longhood/sagaris.blend) | [evo.co.uk](https://www.evo.co.uk/tvr/sagaris/6237/tvr-sagaris-buying-guide) | [collectingcars.com](https://collectingcars.com/for-sale/2005-tvr-sagaris-1) | [collectingcars.com](https://collectingcars.com/for-sale/2005-tvr-sagaris-1) | 两侧进气口、每侧三枚投射灯、竖排尾灯和横向排气 |
| [F12berlinetta](../art/longhood/f12berlinetta.blend) | [autoweek.com](https://www.autoweek.com/drives/g1749866/2013-ferrari-f12-berlinetta--1749866/) | [motortrend.com](https://www.motortrend.com/news/video-find-2013-ferrari-f12-berlinetta-unveiled-driven-by-f1-stars-174409) | [motortrend.com](https://www.motortrend.com/news/styling-showdown-ferrari-f12-berlinetta-vs-ferrari-599-vs-ferrari-550-maranello-174539) | 弧形日行灯、圆形投射灯、后翼子板和两侧双出排气 |

Z8 Coupé 的侧面来自用户提供的假想图，前后细节参考 E52。Devon GTX 的公开图集中也有设计效果图，采用黑白分色，保留参考图的收起式尾翼外形。F12berlinetta 和 Sagaris 的基础模型分别带有 tdf 和 SE 的特征，局部接缝和保险杠曲率仍有差异。

## 曲面与接缝

[Blender 曲面脚本](../scripts/blender_longhood_surfaces.py)在投射灯组之前焊接七款自建车的重合顶点，沿法线平顺翼子板和包围，并按各车轮廓将门缝投射到车漆表面。轮拱内衬固定在车身上，轮组保留独立的转轴。Sagaris 的后包围和 F12 的后翼子板由[专用脚本](../scripts/blender_longhood_panels.py)处理。

| 车型 | 斜角重点检查 |
| --- | --- |
| TZ3 | 前翼子板的隆起过渡到低引擎盖，截尾处保留折线 |
| Z8 Coupé | 后窗边角沿车顶收窄，侧腰线在后轮前方转入翼子板 |
| 12Cilindri | 车门下缘向后上扬，前翼子板导风口收在门缝前 |
| Fighter | 后窗下沿贴入尾部，前侧进气口避开门缝 |
| Viper | 引擎盖双脊止于前挡下方，侧进气口随门板曲面转折 |
| 907 | 引擎盖隆起在前挡之前收平，检查玻璃车顶和后窗交界 |
| Devon GTX | 双拼色轮拱沿翼子板曲率展开，短门缝衔接前后色块 |
| Sagaris | 后轮后的上下包围共用轮廓，尾灯随新曲面定位 |
| F12berlinetta | 后翼子板补面考虑邻近曲率，前唇与侧裙向内收 |

车身端面由 [Blender 面板脚本](../scripts/blender_longhood_fascias.py)沿车身网格投射，光学元件及装饰保存在各车源文件的 `Coachwork details` 集合中。重新导出步骤见[车辆参考文档](vehicle-references.md#长车头双门跑车)。
