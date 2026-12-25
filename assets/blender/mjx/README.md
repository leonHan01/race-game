# 美嘉欣 Hyper Go 模型

四款车都在 Blender 里改造，游戏沿用原有轮心和悬挂坐标。下表中的实物图用于核对外观，未打包进游戏。四份三维数据来自独立作者，均未取得美嘉欣原厂 CAD。车型比例、贴花和小字依照游戏中的可见尺度做了简化。

| Blender 源文件 | 美嘉欣实物参考 | 采用的网格与改动 |
| --- | --- | --- |
| [雪铁龙 C3 WRC](../mjx14303.blend) | [14303 实物图](https://hobbiesdirect.com.au/products/mjx-rc-citroen-c3-rc-rally-car-electric-brushless-4wd-114-scale-rtr-14303-60147) | 从 klaxoneer 的早期 C3 提取座舱、前挡风玻璃、雨刷和后视镜。重新制作短车头、宽轮拱、分体灯、红灰车身、白顶、双层尾翼和白色轮圈。 |
| [大众 Polo R WRC](../mjx14304.blend) | [14304 实物图](https://hobbiesdirect.com.au/products/mjx-rc-hyper-go-volkswagen-polo-r-wrc-rc-rally-car-electric-brushless-4wd-114-scale-rtr-14304-60148) | 以 NDesigns 的 WRC Edition 车壳、车窗和灯组为基础，按车轴调整轮拱，增加蓝白拉花、车门圆标、车顶号码、车壳固定柱和尾翼。 |
| [福特野马 Shelby GT500](../mjx10306.blend) | [10306 蓝色版实物图](https://hobbiesdirect.com.au/products/mjx-rc-ford-mustang-shelby-gt500-rc-car-electric-brushless-4wd-110-scale-rtr-blue-10306-dc-61799) | 基于 broawz.n.nove 的 2019 Mustang GT 车身，改做 Shelby 风格的前格栅、侧风道、引擎盖散热口、双白条、五辐轮圈和尾翼。 |
| [H12Y+](../mjxh12y.blend) | [H12Y+ 实物图](https://hobbiesdirect.com.au/products/mjx-rc-hyper-go-foc-plus-rc-rock-crawler-electric-brushless-4wd-112-scale-rtr-h12y-plus-60732) | 从 vijoyanto 的 Modified off-road Jeep 提取备胎、座椅和操控部件。重新制作银色车壳、外露管架、圆灯、保险杠和越野胎，调整车体边界以覆盖新保险杠。 |

[作者署名与 CC BY 4.0 许可](../../../public/mjx-credits.txt)同时写入各 GLB 的车身节点和各 Blender 文件的文本数据块。原始网格的下载地址和 SHA-256 见[数据清单](../../../scripts/mjx-sources.json)。

## 离线重建

本目录的四份 NPZ 保存经 Blender 焊接、减面后的源网格。每个 `vN` 保存原模型世界空间的顶点，`fN` 保存三角形索引，N 沿用原 GLB 场景遍历顺序中的图元序号。[建模脚本](../../../scripts/blender_mjx.py)读取这些数组，转换坐标、对准轮心并制作各车的新增零件。无需再次访问网络。

在项目根目录先核对 `showroom-satisfied.json` 里的车型和所有涂装。只针对本次允许改动的车型运行。以下以 14304 为例，第一条导出游戏模型和静态图片，第二条生成并重新打开可编辑源文件。H12Y+ 用 `--offroad` 和 `--only mjxh12y`。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --electric --mjx --only mjx14304
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --electric --mjx --only mjx14304 --mjx-source
```

源文件按材质拆分车身，各轮毂共享一份网格，卡钳单独保留。直接在 Blender 编辑后如需重新运行生成脚本，请先另存修改，脚本会覆盖相同文件名的输出。
