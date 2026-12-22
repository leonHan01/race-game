# 七款跑车与超跑

经典竞速与自由探索的汽车列表里，七款车排在布加迪威龙之后。进入「360° 车辆欣赏」，搜索 `Jesko` 可直接对比两种车尾。右侧展示模型的正面和后面，以及[车辆正侧面参考图](showroom-photos.md)。下方的模型三视图使用统一的灰蓝色车漆，便于比较轮廓。

![七款车的初版离线预览，最后一行是 RX-7 FD 的两个角度](previews/exotics.png)

[查看车尾](previews/exotics-rear.png) · [逐车三视图](vehicle-hd-review.md#七款公路跑车与超跑)

| 车型 | 车库 ID | 三角面数 | 挡位 | 游戏极速（km/h） | 驾驶特点 |
|---|---|---:|---:|---:|---|
| 柯尼塞格 Jesko Absolut | jeskoabsolut | 75,961 | 9 | 482 | 长尾双鳍，适合长直道 |
| 柯尼塞格 Jesko | jesko | 74,353 | 9 | 438 | 固定大尾翼，弯道抓地和制动强于长尾版 |
| 布加迪 Chiron | chiron | 145,024 | 7 | 419 | 四驱起步快，重车进弯需要早刹车 |
| 帕加尼 Huayra | huayra | 168,008 | 7 | 370 | 后轮扭矩大，出弯要留意车尾 |
| 保时捷 918 Spyder | p918 | 166,378 | 7 | 345 | 四驱转向灵敏，适合连续弯 |
| 法拉利 F40 | f40 | 73,969 | 5 | 324 | 车轻，收油后容易甩尾 |
| 马自达 RX-7 FD | rx7fd | 53,092 | 5 | 252 | 短轴距，双转子音色，适合漂移 |

三角面数统计交付的 GLB 中每个网格节点，四只车轮分别计数。各车有独立成绩、回放和车队涂装。极速、扭矩、质量与操控采用游戏调校值。设计参考包括 [Jesko Absolut](https://www.koenigsegg.com/technical-specifications-jesko-absolut)、[Chiron](https://newsroom.bugatti.com/press-releases/geneva-international-motor-show-2016)、[Huayra](https://www.pagani.com/huayra/)、[918 Spyder](https://newsroom.porsche.com/en/press-kits/Porsche-Museum/Porsche-918-Spyder.html) 和 [RX-7](https://www.mazda.com/en/about/history/1990-1999/) 的厂商资料。

## 模型来源

两款 Jesko 和 F40 使用项目自己的 [Blender 车身脚本](../scripts/blender_exotics.py)，按[轴距、轮距和轮胎尺寸](../src/content/exotics.json)建立曲面，另做灯组、进气口和尾翼。Chiron 和 Huayra 后续已用 CC BY 4.0 原件更新，最新外观和制作步骤见[独立车身与新增超跑](sports-collection.md)。

918 Spyder 的车身来自 [srush651 的模型](https://sketchfab.com/3d-models/porsche-918-spyder-a052ffe9832c4197b861c1a947618e46)，按 CC BY 4.0 署名。详见[车身改动与重建说明](sports-refinement.md)。

RX-7 FD 的原始车身采用 [Lexyc16 的 Mazda RX-7 FD](https://sketchfab.com/3d-models/mazda-rx-7-fd-d35ff630df614771b82e7b2f59035b1e)，来自 [Objaverse 的同编号 GLB](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-000/d35ff630df614771b82e7b2f59035b1e.glb)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans) 署名。已调整车身坐标和比例，重新配置玻璃、车漆、轮组、座舱与灯光。发布时保留[作者、来源及修改说明](../public/exotics-credits.txt)，模型车身节点中也包含这份说明。

## 离线重建

已有的 GLB 和缩略图可直接使用。重新制作时，把 RX-7 原始文件和 [918 原始文件](https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-086/a052ffe9832c4197b861c1a947618e46.glb)（命名为 `p918.glb`）以及 [Chiron 和 Huayra 的三个原文件](sports-collection.md)放到同一目录，然后在项目根目录执行以下命令。渲染使用一个 CPU 线程。

```sh
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 \
  -P scripts/blender-offroad.py -- --exotics --rx7-source /path/to/d35ff630df614771b82e7b2f59035b1e.glb
```

如需更新模型三视图，在已安装 cwebp 的环境下用 Bash 运行以下命令。展厅另行读取正侧面参考图，重新导出模型不会覆盖这些图片。

```sh
out=$(mktemp -d)
ids="jeskoabsolut jesko chiron huayra p918 f40 rx7fd"
node --import tsx scripts/vehicle-elevations.ts "$out" $ids
for id in $ids; do
  for args in "front 0 510" "side 510 980" "rear 1490 510"; do
    set -- $args
    cwebp -quiet -q 92 -crop "$2" 0 "$3" 440 "$out/$id.ppm" -o "public/showroom/exotics/$id-$1.webp"
  done
done
```
