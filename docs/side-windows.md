# 跑车侧窗对照

两组图均由静态 GLB 在相同正交机位下生成。窗高取前后轴中点，从车外水平看去，沿竖直方向量取上下密封条之间可见的玻璃，按 1 毫米间隔采样。下表是模型测量值，实拍仅用于比对轮廓和比例。

| 车身 | 调整前 | 调整后 |
| --- | --- | --- |
| [Huracán GT3 EVO2 实拍](https://www.automobilesreview.com/pictures/lamborghini/2023-huracan-gt3-evo2/wallpaper-12.html) | 177 mm | 250 mm |
| [Aventador LP 700-4 实拍](https://www.westcoastexoticcars.com/imagetag/1982/2/l/Used-2014-Lamborghini-Aventador-LP-700-4-1708048469.jpg) | 121 mm | 248 mm |

## Huracán GT3 EVO2

上图为原车身，下图为调整后的车身。前窗角在后视镜前方收尖，窗台向车尾上扬，斜立柱分出后侧小窗。63 号移到小窗，主窗留给驾驶员。

![黑金 63 号调整前](previews/side-windows/hgold-before.png)
![黑金 63 号调整后](previews/side-windows/hgold.png)

## Aventador

原车门上沿过高。下图降低了前后轮拱之间的车肩，窗台和外后视镜随之下移，后侧小窗在进气口上方收尾。

![Aventador 调整前](previews/side-windows/aventador-before.png)
![Aventador 调整后](previews/side-windows/aventador.png)

## 共用参数

[车身生成脚本](../scripts/blender_sports_cars.py)按车身型号分组设置车顶两侧的抬升量、窗台与腰线的间距、上窗框厚度。[车顶曲面](../scripts/blender_coachwork.py)保持中线高度，抬升量在前后风挡根部逐渐减为零。GT 赛车参考了 [Lexus RC F GT3](https://s1.cdn.autoevolution.com/images/news/gallery/2017-lexus-rc-f-gt3-revealed-by-gazoo-at-tokyo-auto-salon_7.jpg)、[Corvette Z06 GT3.R](https://news.gm.com/content/media.suffiximg.w_2200.maxw_2200.maxh_1466.jpg/content/dam/Media/images/US/Racing/Chevrolet/2024/corvette-z06-gt3r/1012/13CorvetteZ06GT3.RHalfwayAtlanta01.jpg/1728850115829.jpg)等车型的侧视照片。同组车型共用基础参数，未经逐车实测。

[几何测试](../tests/vehicle-sections.test.ts)从左右两侧检查射线最先碰到的材质，覆盖主窗、立柱、后侧窗和后窗之后的车身。可单独运行以下检查，无需启动游戏。

```sh
node --import tsx --test --test-name-pattern='low coupes' tests/vehicle-sections.test.ts
```
