# 四款原创赛车

在「经典竞速」或「风吹旷野」中打开「选择车辆 → 汽车」，下面四款车排在[布加迪威龙](sports.md)之后。也可以从「车辆欣赏」里转动视角，查看轮圈、座舱和尾翼。

![从左上到右下依次是 KITE F9、CHISEL GT3、QUARTZ 4R 和 ANVIL 88](previews/racers.png)

| 赛车 | 极速 | 驾驶特点 |
| --- | --- | --- |
| KITE F9 · 单座方程式 | 250 km/h | 四款中制动最强，转向很快。尽量留在铺装路面，避免擦碰。 |
| CHISEL GT3 · 后驱 GT | 250 km/h | 高速弯抓地力强，转向比方程式温和。适合长直道接高速弯。 |
| QUARTZ 4R · 四驱拉力车 | 218 km/h | 轴距短，在碎石路肩上损速较少，适合连续发夹弯。 |
| ANVIL 88 · 漂移皮卡 | 238 km/h | 后轮容易滑动，长弯可以反打维持漂移。入弯前留出制动距离。 |

四款车都可以换漆。刹车灯随制动亮起，冲刺尾焰的位置由各车的双排气口决定。四款车共用游戏的六挡燃油车逻辑，操控参数根据游戏平衡设定。

![尾翼、灯组、排气口与后扩散器](previews/racers-rear.png)

## Blender 工程与导出

[可编辑工程](../assets/blender/racers.blend) · [车身和轮圈脚本](../scripts/blender_racers.py) · [尺寸与排气口坐标](../src/content/racers.json) · [游戏模型和缩略图](../public/racers/)

KITE F9 的鼻锥、侧箱与发动机罩采用连续截面造型，四片前翼分别建模。CHISEL、QUARTZ 和 ANVIL 的翼子板、门板及前后围由[车身曲面脚本](../scripts/blender_coachwork.py)生成，灯带和进气口沿曲面排布。轮组包含胎侧字样、胎肩、倒角轮辐和打孔刹车盘。

每款车在 Blender 中有独立集合。车身以车轴中心高度为局部原点，轮圈和轮胎合用一份网格，四轮分别绕自己的轴心旋转。卡钳跟随转向节。导出时烘焙凹处的明暗，将顶点色和法线分别压缩到每通道 8 位和 16 位。

从项目根目录执行以下命令，可以用单线程重新生成工程、GLB、缩略图和两张棚拍图。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --racers
```

只更新工程和模型时，在末尾加 `--skip-gallery` 可跳过渲染。只更新 GLB 时使用 `--models-only`。
