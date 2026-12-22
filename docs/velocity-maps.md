# Velocity 地图指南

在 **经典竞速 → 选择地图 → Velocity** 里选择 01–08 号赛道。进入 **自由探索 → 选择地图** 后搜索 `Velocity`，可找到全部十张地图。也可以在「从城市街区出发」里直接选择街区。

![八条赛道和两座城市的俯视路线图](previews/velocity-maps.svg)

| 编号 | 地图 | 里程或出发点 | 建议玩法 |
| --- | --- | ---: | --- |
| 01 | 筑波赛道 | 2,045 m | 在樱花和看台之间练习发卡弯，末弯保持车速 |
| 02 | 蒙扎赛道 | 5,793 m | 在长直道上测试极速，提前为减速弯刹车 |
| 03 | 巴林赛道 | 5,412 m | 以环形观景塔为参照，练习沙丘间的连续变向 |
| 04 | 艾费尔环道 | 10,275 m | 林间长距离爬坡，过坡顶前收油 |
| 05 | 摩纳哥街道赛道 | 3,337 m | 从游艇港上坡，穿过酒店街区和海滨廊道 |
| 06 | 红色台地 | 3,300 m | 摆正车头，飞跃四座浮土跳坡 |
| 07 | 凯洛森林 | 3,950 m | 在结冰湖畔的压雪路面练习轻刹和缓转 |
| 08 | 雾雨山 | 3,333 m | 沿山道练习漂移，自由探索时从起点左侧进入半径 84 米的圆形练习场 |
| V09 | 光之城 | 11 个街区 | 靠左出发，西侧有盘山路，东岸有港口和观景塔 |
| V10 | 哥谭市 | 25 个街区 | 靠右出发，沿夜间滨水大道探索两岸，跨河走五座桥 |

**地图风景**　全局「赛道背景」不会覆盖这十张地图。竞速与自由探索使用相同的沿途地标和远景。巴林保留黄昏沙丘与环形塔，摩纳哥保留海岸和游艇港，雾雨山保留秋林、山寺与灯笼，凯洛森林保留雪山和冰湖。十张地图均可切换降雨。哥谭市固定为夜景，其他九张地图可以切换昼夜。

城市小地图北向上，金色线段标示盘山路或桥梁。道路有边界，地面载具不能穿过街区或驶入水面。飞行器在城市上方保留至少 120 米净空，换回地面载具时会就近回到道路。街区选择在本次地图内生效，重新载入游戏后使用该城市默认出发点。

## 设计依据

参考 [Velocity 地图目录](https://github.com/HOPE028/driving-game/blob/main/tracks.js) 和各路线参数，包括[筑波](https://github.com/HOPE028/driving-game/blob/main/layout.js)、[蒙扎和巴林](https://github.com/HOPE028/driving-game/blob/main/routes.js)、[艾费尔](https://github.com/HOPE028/driving-game/blob/main/eifel.js)、[摩纳哥](https://github.com/HOPE028/driving-game/blob/main/monaco.js)、[沙地和雪地](https://github.com/HOPE028/driving-game/blob/main/stages.js)、[漂移山道](https://github.com/HOPE028/driving-game/blob/main/drift-layout.js)与[城市出发点](https://github.com/HOPE028/driving-game/blob/main/city-starts.js)。

[赛道配置](../src/content/velocity-circuits.ts)按水平弧长匹配参考里程。弯道、坡度、路宽、抓地力和跳坡位置按本项目车辆与比赛规则重新设计。雾雨山也支持常规竞速。[城市路网](../src/content/city-maps.ts)采用独立设计，保留海港山路和夜间滨水主题。两座城市用于自由探索，未引入参考游戏的交通模拟和任务系统。

运行 `node --import tsx scripts/velocity-maps.mjs` 可从当前地图数据重新生成上方示意图。
