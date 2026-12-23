# 四款跑车的开放授权车身

[查看总览](previews/cc-sports/overview.webp) · [上一批 AE86、Huracán、Senna 和 GT-R](cc-road.md)

表中车型链接打开三角度对比图。左侧为替换前，右侧为替换后，使用同样的离线投影和光照。选车缩略图也由新车身生成。实际游戏中的玻璃、灯效和反射可能不同。

| 车型与三视角对比 | 车库 ID | 保留的原车配色与细节 | 车身三角形数 | 整车 GLB 增量 |
| --- | --- | --- | ---: | ---: |
| [兰博基尼 Aventador](previews/cc-sports/aventador.webp) | aventador | 青柠绿车漆、黑色进气口、绿色卡钳 | 68,784 | 627 KiB |
| [迈凯伦 P1](previews/cc-sports/p1.webp) | p1 | 橙色车漆、黑色侧面、升起的碳纤维尾翼 | 71,035 | 585 KiB |
| [柯尼塞格 Jesko](previews/cc-sports/jesko.webp) | jesko | 白色车身、黑色尾翼、荧光绿侧裙和翼缘饰条 | 61,635 | 343 KiB |
| [布加迪威龙 16.4](previews/cc-sports/veyron.webp) | veyron | 蓝色车身、深灰色车门、银色轮圈 | 65,057 | 186 KiB |

这些版本通过车漆和独立材质分区着色。四个原车漆色值和全部 32 个轮毂、卡钳节点均已核对。原车动力、碰撞尺寸、转向和悬挂配置不变。没有替换 Aventador SVJ 或 Jesko Absolut。

## 来源与署名

四个模型均来自 Sketchfab 在 Objaverse 的存档。原始 GLB 标注 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，署名和改动说明保存在每辆车的 GLB 和[发布署名文件](../public/cc-sports-credits.txt)中。这些是社区模型，未经厂商 CAD 校验。

- David_Holiday 的 [Lamborghini Aventador LP700](https://sketchfab.com/3d-models/lamborghini-aventador-lp700-67796ac0bfa54c5cbe34dffc9847264d)
- hartwelkisaka 的 [McLaren P1](https://sketchfab.com/3d-models/mclaren-p1-e791b5aee5c6497c83994f4e5f1db84b)
- tdh082 的 [Koenigsegg Jesco](https://sketchfab.com/3d-models/koenigsegg-jesco-328d8a2b5db14133a1544fe4a371e8c4)，原作标题使用 Jesco 拼写
- Abdul.Hannan 的 [Bugatti Veyron 16.4](https://sketchfab.com/3d-models/bugatti-veyron-164-f5e9b76a11604276aacd468c8332f4ea)

## 适配与验证

构建时移除原模型的轮组、贴图和动画，按游戏原有轴距、轮距、悬长及车高调整外形。P1 按项目原造型保留升起的尾翼。威龙的高密度格栅按开口轮廓简化为深色嵌件。展厅按新模型的侧窗、后视镜和车门位置切分开合部件。

[来源清单](../scripts/cc-sports-sources.json) 包含原始下载地址和 SHA-256 校验值。将各条目的 `archive` 文件放入同一目录，分别命名为 `aventador.glb`、`p1.glb`、`jesko.glb` 和 `veyron.glb`。原始文件无需发布到游戏目录。

```sh
node --import tsx scripts/build-cc-road.mjs --sports /tmp/sports-sources /tmp/sports-output
node --import tsx --test --test-concurrency=1 tests/cc-road.test.ts
npm run typecheck
```

[构建脚本](../scripts/build-cc-road.mjs) 与[四款车的适配参数](../scripts/cc-sports-fits.mjs) 配合使用。带输出目录时另存 GLB，省略输出目录时更新项目资产。脚本按展厅名称、车型 ID 和 vehicleIds 保护满意车型，写入前再次核对清单和原车文件。单元测试使用项目中的 GLB，不启动游戏。
