# 车展赛车版本与精度复核

8 款中有 7 款换装了开放模型，保留 8 套涂装。凯迪拉克 ATS-V.R 已移除。此次按车身和赛车套件适配，未逐一验证原厂年款或赛事认证。

[前后对比总览](previews/cc-showroom-race/overview.webp) · [作者和出处](../public/cc-showroom-credits.txt) · [归档链接和 SHA-256](../scripts/cc-showroom-sources.json)

点击车型查看正前侧、侧面和后侧的离线投影，左侧为原车身，右侧为新车身。预览未模拟游戏内实时灯光和反射。

| 车型及对比图 | 来源作者 | 车身三角面 | 整车 GLB | 版本和适配范围 |
| --- | --- | ---: | ---: | --- |
| [法拉利 488 GT3 Evo · 9 冰蓝星光](previews/cc-showroom-race/f488gt3.webp) | [MattDoesBlender](https://sketchfab.com/3d-models/ferrari-488-gt3-c584909663464851b99bd9ae64506c38) | 53,060 | 1.63 MB | 基于 488 GT3，按 [Evo 2020 的改动](https://www.adac-motorsport.de/en/adac-gt-masters/news/2019/ferrari-launch-488-gt3-evo-2020-second-generation-ferrari-gt3/)补前翼片和轮拱通风片。 |
| [丰田 GR Supra GT500 · 39 红白蓝 DENSO](previews/cc-showroom-race/supradenso.webp) | [Spongefamicom](https://sketchfab.com/3d-models/toyota-gr-supra-super-gt-a4c8879f36fb45d69d05ad0bb746ddd7) | 39,942 | 1.42 MB | 采用 Super GT 车身。按[丰田 GT500 规格](https://toyotagazooracing.com/jp/supergt/cars/2020/)对齐 2750 mm 轴距，保留右侧排气和 39 号。源文件未标赛季。 |
| [本田 NSX GT3 Evo22 · 92 玫红闪电](previews/cc-showroom-race/nsxgt3.webp) | [MattDoesBlender](https://sketchfab.com/3d-models/acura-nsx-gt3-evo-acura-13eec81c758249bbba5760688cc9f020) | 27,446 | 0.85 MB | 用 Acura NSX GT3 Evo 适配本田 92 号涂装。源文件没有注明 [Evo22 升级](https://hondaracing-us.honda.com/Articles/IMSA/2021-Acura-NSX-Gt3-Evo22-Introduced)，未重做内部冷却和悬挂。 |
| [阿斯卡里 KZ1R GT3 · 22 银蓝箭矢](previews/cc-showroom-race/kz1r.webp) | [supercarmodels](https://sketchfab.com/3d-models/2009-ascari-kz1r-full-carbon-wrap-217f23f7c0dd42db98430e8d39eb76af) | 40,060 | 1.31 MB | 使用 2009 KZ1R，保留源尾翼，增加前翼片、侧裙、通风片，重做双圆尾灯。 |
| [宾利 Continental GT3 · 07 深绿银线 MULLINER](previews/cc-showroom-race/bentleygt3.webp) | [Es-star kings](https://sketchfab.com/3d-models/2022-bentley-continental-gt-2d396559836c443d98c716bac62188de) | 41,381 | 1.29 MB | 用 2022 Continental GT 车身改装，参考[同代 GT3](https://www.adac-motorsport.de/en/adac-gt-masters/news/2017/bentley-launch-new-continental-gt3-second-generation-of-the-british-sportscar/)加宽轮拱并增加前铲、尾翼和双侧排气。未采用注明来自《真实赛车 3》的原候选。 |
| [雷诺 R.S. 01 GT3 · 01 黄黑菱格](previews/cc-showroom-race/rs01.webp) | [JUSTGAME](https://sketchfab.com/3d-models/renault-rs-01-e81bf5321c734158a2e2913435064ef1) | 26,718 | 1.88 MB | 使用 R.S. 01 赛车网格，按项目的 GT3 轴距、轮距、排气和灯组适配。源文件未注明 GT3 认证版本。 |
| [Ginetta G55 GT3 · 烈橙碳黑](previews/cc-showroom-race/g55gt3.webp) | [JUST GAME](https://sketchfab.com/3d-models/ginetta-g55-8d5fe726174344db9ec5894e8e54589f) | 51,719 | 1.41 MB | 采用作者描述为按 FIA GT3 规则打造的 G55，保留前轮后导风板、尾翼和橙黑涂装。 |
| [宾利 Continental GT3 · 银绿双线](previews/cc-showroom-race/bentleysilver.webp) | [Es-star kings](https://sketchfab.com/3d-models/2022-bentley-continental-gt-2d396559836c443d98c716bac62188de) | 41,381 | 1.29 MB | 与 07 号共用新车身，保留独立银绿双线涂装。 |

## 移除的车型

凯迪拉克 ATS-V.R GT3（`atsvr`）取得了 [fishermans garage 的 1:40 打印模型](https://sketchfab.com/3d-models/cadillac-ats-v-r-scale1-40-lowpoly-for-3d-print-b99227addac443449e6e6726d57bf061)。原作基于 SSYRAKUZA 的 SketchUp 模型。试装的单材质网格只有 13,354 个三角面，切分后仍存在轮胎穿模，车窗和灯组细节也不足。另两份 ATS-V Coupe 候选归档均返回 404。车库已移除该车和专属资源，旧选车记录回退到默认车辆。共享喷漆「黑曜彩格」保留独立参考图。

## 重建和检查

使用 [Sketchfab 公开归档](https://github.com/traines-source/sketchfab-backup) 内标为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 的文件。署名和许可基于归档 glTF 元数据，未独立核实全部上游素材的权属。按清单键名保存为 ZIP，使用系统的 `unzip` 读取几何。

```sh
node --import tsx scripts/build-cc-road.mjs --showroom /tmp/showroom-input /tmp/showroom-output f488gt3,supragt500,nsxgt3,g55gt3,rs01,kz1r,bentleygt3
```

车身和涂装分别按 `edition` 和车辆 ID 匹配。丰田 39 号的车身文件名为 `supragt500.glb`，涂装文件名为 `supradenso.webp`。宾利两套涂装只需重建一次车身。已核对全部 8 个 WebP 文件、原车漆参数、轮组和卡钳，并用静态射线检查驾驶视线、车灯和车身图案。
