# Model 3、A7 和 AMG GT 安全车的开放车身

[三车对比](previews/cc-touring/overview.webp)使用相同视角离线投影。每组左边为原车身，右边为新车身。投影方便比较轮廓、车漆和拉花，游戏中的反光和灯效会有所不同。

| 车型与多角度对比 | 开放模型与作者 | 车身三角面 | 整车 GLB 大小 |
| --- | --- | ---: | ---: |
| [Model 3](previews/cc-touring/model3.webp) | [Tesla M3 model · wintrez](https://sketchfab.com/3d-models/tesla-m3-model-3a602469d7874d1397efa67182198705) | 64,743 | 1,779,956 字节 |
| [A7 Sportback](previews/cc-touring/a7.webp) | [Audi A7 Sportback 2018 55 TFSI · daelus](https://sketchfab.com/3d-models/audi-a7-sportback-2018-55-tfsi-8a045bc6d5744992828026d7ff78c735) | 78,647 | 2,077,132 字节 |
| [AMG GT 安全车](previews/cc-touring/amggt.webp) | [Mercedes Benz AMG GT · Yan Carvalho](https://sketchfab.com/3d-models/mercedes-benz-amg-gt-661dcab94455463784651a3ebc63cfb9) | 57,825 | 2,161,136 字节 |

原始网格按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名使用。[分发署名](../public/cc-touring-credits.txt)和各 GLB 的版权字段包含来源和改动信息。

- Model 3 采用较早年款的外形，按 Highland 的轴距和外廓适配。前灯和保险杠仍有年款差异。保留深红色车漆、黑色玻璃顶和原轮组。
- A7 保留灰蓝色车漆、黑色多辐轮毂和深色天窗，按新侧窗轮廓补上后侧窗隔条。车门把手附近仍有局部折面。
- 原版安全车保留在 `amggt`。新版 `amggtcc` 基于公路版改装，保留红黑配色、原来的双层尾翼和安全车图案。原车文字和图案的 2,008 个三角面随车门、前后风挡和发动机盖重新定位。散热口、直瀑式格栅、后扩散器和四出排气为适配件。与 Black Series 的车头及侧围细节存在差异。

## 离线重建

[来源清单](../scripts/cc-touring-sources.json)记录了每份归档文件的下载地址和 SHA-256。将各条目的 archive 文件按键名保存为 model3.glb、a7.glb、amggtcc.glb。保留项目中已有的整车 GLB 作为轮组和材质来源。安全车原始拉花及尾翼数据保存在 [amggt-safety-trim.json](../assets/amggt-safety-trim.json)，局部坐标单位为 0.1 毫米。

在项目根目录执行以下命令将结果写入独立目录。转换程序会校验源文件、核对满意车型和共享车身、检查尺寸和材质，并在写入前复查清单。省略末尾的输出目录会更新项目中的整车 GLB。

```sh
node --import tsx scripts/build-cc-road.mjs --touring /tmp/touring-sources /tmp/touring-output
```
