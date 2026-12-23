# BMW M4 模型来源

## 已接入的 BMW M4 LMGT3 Evo · 双层大尾翼

[带内嵌涂装的完整 GLB](m4-lmgt3-evo.glb) · [侧面](m4-lmgt3-side.webp) · [前侧](m4-lmgt3-front.webp) · [后侧](m4-lmgt3-rear.webp)

车身取自 Oliver Perrin 的 [SartheAtlas 建模脚本](https://github.com/OliverPerrin/SartheAtlas/blob/14da5cafae36341bef795c7c3191b822aca5122a/tools/blender/models/m4.py)。[免登录下载原件](https://raw.githubusercontent.com/OliverPerrin/SartheAtlas/14da5cafae36341bef795c7c3191b822aca5122a/public/models/m4.glb) · [本地原件](sarthe-m4.glb) · [MIT 许可与署名](../../public/m4-credits.txt)。原始 GLB 的 SHA-256 为 `ff542a8bad3bf35af19f9e606773eaebcfb790363ffd1387ba55eb8c7c8dda48`。

所有 12 个 M4 选项都采用这套车身与双层大尾翼，并沿用各自的选车 ID。独立文件展示的是「宝马 → M4 LMGT3 Evo → 双层大尾翼」。车身以轮轴中点为原点等比适配 2.917 米轴距，保留原有翼子板、车窗和门缝。移除原翼，装入下方双层翼，沿尾箱表面加工两个底座。适配满舵间隙、双侧排气、灯组、车号及白底 M 三色涂装。该开源模型为作者制作的近似模型，未按原厂 CAD 校验。

从项目根目录执行以下命令可重建资源。第一条命令需要 Pillow，第二条命令的独立文件导出使用 `dwebp`。游戏版 GLB 与涂装分开加载，独立文件包含 PNG 贴图。两份成品都内嵌了来源和许可。

```sh
node scripts/build-m4-lmgt3.mjs --standalone
blender -b -t 1 -P scripts/render-festival.py -- m4lmgt3
```

### 游戏中的 M4 版本

[查看 12 辆车的选车图](../../docs/m4-gallery.html)

[转换脚本](../../scripts/build-m4-lmgt3.mjs)读取项目原 M4 GT3 的[轮组、卡钳和材质模板](m4-wheel-rig.glb)。运行时保留 `m4`、`m4clubsport`、`m4gt3`、`m4pixel`、`m4gaha`、`m4lmgt3` 六个资源入口。默认生成全部，追加 `--only m4pixel` 等参数可单独更新指定入口。原有 WebP 贴图不参与重写。车窗、翼面、后杠、后视镜和端板的印刷区使用原有涂装图集。

## 之前考察的 G82 GT3 赛车

参考图标注为 2021 年款。下列模型均在 Sketchfab 标注 CC Attribution，尚未下载或接入游戏。面数来自作者页面或平台公开数据。页面授权不代表已独立核实所有零件、标识和贴图的来源。

| 模型 | 作者 | 三角面 | 选择依据 |
| --- | --- | ---: | --- |
| [2021 BMW M4 GT3](https://sketchfab.com/3d-models/2021-bmw-m4-gt3-0bc3c533179f428db2838e573e0d0b92) | MattDoesBlender | 52,970 | 年款与参考图一致，优先检查轮拱、车窗、尾翼和轮组拆分。[平台信息](https://api.sketchfab.com/v3/models/0bc3c533179f428db2838e573e0d0b92) |
| [BMW M4 GT3 EVO](https://sketchfab.com/3d-models/bmw-m4-gt3-evo-0feb1f9793c14b35971518a93a97d688) | MattDoesBlender | 523,877 | [平台信息](https://api.sketchfab.com/v3/models/0feb1f9793c14b35971518a93a97d688)标注为 CC BY 4.0，下载需要登录 |
| [BMW M4 GT3](https://sketchfab.com/3d-models/bmw-m4-gt3-cbf6fd3ea47f41b3aad3f385ee0ee853) | toddeppe | 约 2,600,000 | 作者列出独立车身、玻璃和轮组材质，适合离线细节参考 |

## EVO 双层高位尾翼

[独立 GLB](m4-gt3-evo-wing.glb) · [Blender 生成脚本](../../scripts/blender_m4_evo_wing.py)

项目自制部件，包含主翼、独立襟翼、两侧端板、鹅颈支架、底座与紧固件，共 8,972 个三角面。已安装在上述 LMGT3 Evo 车型上。

以米为单位，Y 轴向上，Z 轴正向朝车尾。原点为两侧底座接触面中心的中点，底座中心距 1.062 米，总宽 2.094 米，最高点距底座 0.565 米。装配时需先按实际轴距对齐车身，再检查原车尾翼和尾箱安装面。

![EVO 独立尾翼静态投影](m4-gt3-evo-wing.webp)

## 已下载的公路车

两份 GLB 按原样保存，仅更改文件名。下方三视图是依据网格制作的静态投影，采用统一的检查用材质，省略原始贴图。模型与对应投影均按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans) 署名。两车都没有 GT3 的完整空气动力套件。此目录不进入游戏运行时加载路径。

### [BMW M4 Competition M Package](m4-competition.glb)

由 [𝙎𝙍𝙏 𝙋𝙚𝙧𝙛𝙤𝙢𝙖𝙣𝙘𝙚™](https://sketchfab.com/TheRealSRT) 制作。[作品页](https://sketchfab.com/3d-models/bmw-m4-competition-m-package-5c0a2dafb1ad408d9fc9eeef9aee531b) · [分发仓库及校验值](https://github.com/lukaizj/car-mod-saas/blob/main/public/models/ATTRIBUTION.md) · [下载原件](https://raw.githubusercontent.com/lukaizj/car-mod-saas/main/public/models/bmw-m4.glb)

本地文件有 206,593 个三角面，30 个网格。车轮在同一组内，接入时需分别设置四个轮心，并按轴距等比换算模型单位。

![Competition 正面、侧面和背面](m4-competition.webp)

### [BMW M4 CSL 2023](m4-csl.glb)

由 [Black Snow](https://sketchfab.com/BlackSnow02) 制作。[作品页](https://sketchfab.com/3d-models/bmw-m4-csl-2023-26d05968e63b4fc28205cbb9abb0ea41) · [分发仓库及修改说明](https://github.com/AshishB2000/bmw-m4-csl-configurator/blob/main/ATTRIBUTION.md) · [下载压缩版](https://raw.githubusercontent.com/AshishB2000/bmw-m4-csl-configurator/main/public/models/car.glb)

分发者已对模型去重、清理、焊接、压缩并调整贴图大小。本地副本有 286,137 个三角面，220 个网格，需要 Meshopt 解码。文件较小，解码后的面数仍高于上面的 Competition。

![CSL 正面、侧面和背面](m4-csl.webp)
