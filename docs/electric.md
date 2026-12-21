# 纯电车库

在经典竞速或地面自由探索「风吹旷野」中打开「选择车辆 → 汽车」。前六台是纯电车，分别有独立的车身、轮圈和灯组。前进时显示 D，停车显示 N，倒车显示 R。加速冲刺仍可使用，电车没有排气火焰。历史回放沿用对应车型的透明轮廓。

![四款纯电车的前侧视图](previews/electric.png)

![左侧为第二代小鹏 P7，右侧为阿维塔 12](previews/electric-fastbacks.png)

## 车身与灯组

- Model 3 使用连续拱形车顶、窄前灯和向内回钩的尾灯。
- [SU7 的侧面](previews/su7-profile.png)采用溜背车顶，后门沿轮拱向前收拢。水滴形前灯延伸至翼子板，前轮后方的黑色风口向车门一侧加宽。黑色双辐轮圈内是黄色卡钳。
- G6 采用分段式日行灯、下置灯组和独立黑色尾翼。
- MEGA 的长车顶向后收拢，第三排侧窗延伸到深色尾门上方。
- 第二代小鹏 P7 采用银色车身、四辐轮圈和贯穿式前灯。尾灯两端向下折，后风挡下方有收起的尾翼。
- 阿维塔 12 采用深灰色车身、圆盘轮圈和双层日行灯。全景天幕后方是无后窗的尾门，两侧各有一道细长尾灯。

## 造型与尺寸参考

下表列出建模时参考的公开尺寸，单位为毫米。车身曲面、轮距、轮胎和细节根据游戏镜头近似绘制。车库中的功率、质量、极速和操控参数用于游戏平衡，各款车均为自行建模。

| 车型及参考资料 | 长 × 宽 × 高 | 轴距 | 游戏驾驶特点 |
| --- | --- | --- | --- |
| [特斯拉 Model 3](https://www.tesla.cn/ownersmanual/model3/zh_cn/GUID-56562137-FC31-4110-A13C-9A9FC6657BF0.html) | 4720 × 1848 × 1442 | 2875 | 后驱，适合连续弯 |
| [小米 SU7](https://s1.xiaomiev.com/activity-outer-assets/0328/env/SU7%E5%8F%82%E6%95%B0%E9%85%8D%E7%BD%AE%E8%A1%A8.pdf#page=1) | 4997 × 1963 × 1440 | 3000 | 加速快，适合长直道 |
| [小鹏 G6](https://s-cdn.xpeng.com/commoncms/prod/2026-11-11/a6130a4e376b4711806b741f07b2f4ca.pdf#page=1) | 4758 × 1920 × 1650 | 2890 | 碎石路损速较小 |
| [理想 MEGA](https://ir.lixiang.com/static-files/60c301e7-250e-498d-ab83-75502941f197#page=3) | 5350 × 1965 × 1850 | 3300 | 轴距长，进弯前宜提前刹车 |
| [小鹏 P7（第二代）](https://carnewschina.com/2025/08/27/all-new-xpeng-p7-started-sales-in-china-at-30730-usd-and-got-10k-orders-in-7-mins/) | 5017 × 1970 × 1427 | 3008 | 转向快，适合连续弯 |
| [阿维塔 12](https://avatregypt.com/pdf/AVATR-12-2027.pdf#page=10) | 5020 × 1999 × 1450 | 3020 | 高速弯稳定，重刹需提前 |

![四款纯电车的后侧视图](previews/electric-rear.png)

![小鹏 P7 和阿维塔 12 的尾灯与尾门](previews/electric-fastbacks-rear.png)

## Blender 源文件

[P7 和阿维塔 12 独立工程](../assets/blender/electric-fastbacks.blend) · [电动车工程](../assets/blender/electric.blend) · [尺寸参数](../src/content/electric.json) · [建模脚本](../scripts/blender-offroad.py)

从项目根目录执行以下命令，单独生成 P7 和阿维塔 12 的 Blender 文件、GLB 和车库预览。去掉 `--fastbacks` 可重建全部六款纯电车。

```sh
blender -b --factory-startup -t 1 --python-exit-code 1 -P scripts/blender-offroad.py -- --electric --fastbacks
```
