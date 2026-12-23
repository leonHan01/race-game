# 驾驶反馈

| 功能 | 驾驶时的表现 |
| --- | --- |
| 前后轮抓地力 | 速度表上方的两条色带显示前、后轴各自的抓地力使用率。接近极限时由绿转黄、再转红。数值越高，留给转向和制动的余量越小。 |
| 雨天 | 在「游戏设置 → 驾驶偏好」开启下雨模式。户外汽车和摩托车需要更长的制动距离，过弯也要更早减速。AI 会相应调整制动和弯速。室内场馆保持干燥，干湿路面共用成绩分组。 |
| 红白路肩 | 在蒙扎等有红白路肩的赛道上，轮胎压上路肩时，同侧悬挂起伏、镜头轻震，并从相应声道传来撞击声。系统开启减少动态效果时会省略镜头震动。 |
| 高速侧翻 | 接近正侧面的猛烈撞击可能触发翻车。车辆边翻滚边向前滑行，逐渐减速。相同撞击角度下，车速越快，滑得越远。碰撞前车速低于 150 km/h 时翻滚 1 圈，之后每增加 50 km/h 多滚 1 圈，最多 6 圈。车辆在滑行结束处回到赛道中线，车头朝前，闪烁三次期间就能驾驶。复位后 2 秒内不会再次翻车。按 `R` 可提前救援，竞速罚时 5 秒，自由探索回到出生点。系统开启减少动态效果时会跳过闪烁。 |
| 燃油汽车声浪 | 倒计时按住油门可以原地拉转。行驶中踩油门时进气声增强，松开后排气声变低沉。带油升挡时声音短暂减弱，挡位越高，升挡后的音高落差越小。 |
| 排气回火 | 燃油汽车和摩托车带油升挡时会喷出短促的橙白色尾焰，伴随一声爆鸣。持续加速后，在 54 km/h 以上、当前挡位转速达到 62% 时收油也会回火。达到 88% 时还会紧跟一声较轻的爆鸣，重新给油会取消第二声。高速降挡回火的条件为车速至少 72 km/h、降挡后转速达到该挡位范围的 60%。电动车、巡航和氮气加速时不触发回火。 |
| 灯光 | 按 `N` 或点击速度表上的近光灯按钮，在自动、开启和关闭间循环。自动模式在夜间或下雨时开启。制动时亮红色刹车灯，进入倒挡时亮白色倒车灯，二者都独立于近光灯。 |
| 城市巡航 | 在光之城或哥谭市按住 `1`、小键盘 `1` 或屏幕巡航按钮，车辆柔和加减速，目标约 38 km/h。方向由玩家控制。按油门可临时接管，刹车、手刹或明显碰撞后需松开再按。 |

## 车型声浪

[车型参数表](../src/content/engine-voices.ts)为燃油车指定怠速、换挡转速、增压方式、排气共鸣和脉冲形状。[合成器](../src/car-engine-audio.ts)以曲轴两圈为一个周期，按点火间隔叠加排气脉冲。涡轮增压车型在持续加速时逐渐建立增压，松油门时短促泄压。机械增压声直接跟随转速。纯电车使用[独立电机参数](../src/content/powertrains.ts)，静止时安静，前进和倒车按相同的车速比例改变音高。

这些声音由游戏实时合成。厂商资料用于校准部分车型的转速和发动机结构。排气共鸣、声部比例、电机音色以及缺少公开数据的怠速和换挡点均为听感设计值，未用实车录音标定。虚构车和改装车按游戏设定调校。同底盘涂装共用参数，声音变化不影响动力、挡位或操控。

| 调校依据 | 对应的声音特征 |
| --- | --- |
| [BMW M4 Competition](https://www.press.bmwgroup.com/united-kingdom/article/attachment/T0327319EN_GB/507390#page=2) 和 [M4 GT3 EVO](https://www.bmw-m.com/en/fastlane/motorsport/race-cars/bmw-m4-gt3-evo.html) | 公路版按 7,200 转调音，P58 直六赛车采用更强的高次谐波。 |
| [奥迪 R8 V10](https://www.audi-mediacenter.com/en/press-releases/homage-to-ten-years-of-the-v10-engine-the-audi-r8-v10-decennium-11338/download#page=3) | 5.2 升 V10 的点火间隔交替为 54° 和 90°。 |
| [保时捷 911 GT3 RS](https://newsroom.porsche.com/dam/jcr%3A46a23375-e7ee-4507-a577-d9761b784d33/992%20911%20GT3%20RS%20Press%20Kit%201.pdf#page=13) 和 [911 GT3 R](https://newsroom.porsche.com/dam/jcr%3A3b5e8287-01fb-481f-9d5c-2add88364f30/250808e_Technical%20Data%20911%20GT3%20R26.pdf#page=1) | 两款水平对置六缸分别采用 9,000 和 9,250 转上限。 |
| [法拉利 458 Italia](https://cdn.ferrari.com/cms/network/media/pdf/12_prospectus_ferrari_n_v_eu_20160103.pdf#page=66) 和 [阿斯顿·马丁 Valkyrie](https://media.astonmartin.com/aston-martin-valkyrie-v12-turns-the-hypercar-engine-up-to-11100/?lang=eng) | V8 和 V12 分别按 9,000 和 11,100 转的高转声线调校。 |
| [Mercedes-AMG GT3](https://www.mercedes-amg.com/en/mercedes-amg-gt3)、[Corvette Z06 GT3.R](https://news.chevrolet.com/newsroom.detail.html/Pages/news/us/en/2023/jan/0127-corvette-racing.html) 和 [Jesko](https://www.koenigsegg.com/technical-specifications-jesko-attack) | 区分自然吸气大排量 V8、平面曲轴赛车 V8 和双涡轮平面曲轴 V8。 |

## 实现和参考

[驾驶反馈计算](../src/simulation/driving-feedback.ts)根据加减速、驱动方式、转向、路面和轮胎负荷估算抓地力使用率。横向冲量、车宽与车高决定是否触发侧翻，碰撞前的车速决定翻滚圈数。车身从撞击开始越滚越慢，每次触地后轻微弹起，弹跳高度逐次降低。回放通过记录的翻滚角度还原弹跳。开启减少动态效果时会省略弹跳。两套悬挂共用[路肩取样](../src/simulation/kerbs.ts)，以车轮在路肩上的位置和速度决定起伏和声音。

实现参考了 Velocity 的[轮胎与湿地物理](https://github.com/HOPE028/driving-game/blob/main/physics.js)、[驾驶控制](https://github.com/HOPE028/driving-game/blob/main/driving.js)、[悬挂](https://github.com/HOPE028/driving-game/blob/main/suspension.js)、[路面声音](https://github.com/HOPE028/driving-game/blob/main/surface-audio.js)、[回火](https://github.com/HOPE028/driving-game/blob/main/afterfire.js)和[灯光](https://github.com/HOPE028/driving-game/blob/main/headlights.js)。湿地系数、碰撞阈值和声效按尘途现有的车辆、道路和自动变速逻辑调校。
