# 从双座敞篷车到平头赛道卡车

在「经典竞速」或「风吹旷野」中打开「选择车辆 → 汽车」。这四款原创赛车排在 [ANVIL 88](racers.md) 之后，也可以从「车辆欣赏」里查看座舱和车身细节。

![左上为 LAUREL 62，右上为 CLIPPER LM，左下为 SPIRE HX，右下为 MAMMOTH T16](previews/legends.png)

| 车型 | 极速 | 驾驶特点 |
| --- | --- | --- |
| LAUREL 62 | 222 km/h | 后驱双座敞篷车，车重 914 kg。连续弯中反应快，出弯时要控制油门。 |
| CLIPPER LM | 338 km/h | 后驱长尾耐力车，高速弯抓地稳。车尾比车头多伸出约 31 厘米，贴墙转向要留出余量。 |
| SPIRE HX | 236 km/h | 短轴四驱爬山赛车，适合铺装山路的连续发夹弯。尽量别让车轮压到路肩。 |
| MAMMOTH T16 | 176 km/h | 赛道卡车，车重 5,160 kg。耐撞，转向较慢，入弯前应提早刹车。 |

![双防滚环、长尾导流片、双层尾翼和卡车后车架](previews/legends-rear.png)

四款车的性能均为游戏设定。驾驶员位置跟随各自的座舱，卡车的追车视角更高。四轮共用同一份轮组网格，卡钳随转向节偏转。制动灯和双排气口对应各自的车身造型。

## Blender 工程

[下载工程](../assets/blender/legends.blend) · [车身脚本](../scripts/blender_legends.py) · [共用轮组和排气口](../scripts/blender_racers.py) · [尺寸与座舱参数](../src/content/legends.json)

LAUREL 的灯罩、椭圆格栅、仪表和双座靠背由车身脚本生成。MAMMOTH 的格栅、灯组和挡风玻璃采用同一组驾驶室截面。CLIPPER 和 SPIRE 的车顶轮廓、轮拱和玻璃形状在[车身曲面脚本](../scripts/blender_coachwork.py)中调整。

在项目根目录运行以下命令，单独生成这四款车的工程、GLB、车库缩略图和前后预览图。加上 `--skip-gallery` 可跳过棚拍，只更新工程和模型。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --legends
```
