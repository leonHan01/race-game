# 奥迪 A6L 和 A7 Sportback

在「经典竞速」或「风吹旷野」打开「选择车辆 → 汽车」，纯电车之后是两款奥迪。两车均采用游戏的燃油车声效、六挡变速和双侧氮气尾焰。车漆、制动灯和回放沿用各自的模型。

![左为奥迪 A6L，右为奥迪 A7 Sportback](previews/audi.png)

| 车型 | 外形与驾驶特点 | 建模长 × 宽 × 高 | 轴距 |
| --- | --- | --- | --- |
| [A6L 55 TFSI quattro](https://www.audi.cn/content/dam/OneWeb/faw_vw/pdf/2024%E6%9B%B4%E6%96%B0%E8%BD%A6%E5%9E%8B%E9%A1%B5/a6l/Audi_A6L_2023_Q4.pdf#page=10) | 亮黑色长轴三厢、镀铬窗框、十组双辐轮毂和分体尾灯。高速弯更稳，适合提前制动。 | 5050 × 1886 × 1475 mm | 3024 mm |
| [A7 Sportback 55 TFSI quattro](https://uploads.audi-mediacenter.com/system/production/car_motorizations/363/file_en/2d9ee07814bc8d0d429027ef04726da1bd796eef/eTD-Audi-A7-Sportback-55-TFSI-quattro-S_tronic-250kW-MHEV_240318.pdf?1711123970=&disposition=attachment#page=2) | 金属灰溜背、黑色多辐轮圈、蜂窝格栅和贯穿尾灯。转向反应更快，适合连续弯。 | 4969 × 1908 × 1422 mm | 2926 mm |

车型链接指向奥迪的尺寸资料。两台车按 C8 一代的比例在 Blender 中建模，外观细节作了简化。操控、车重、挡位和冲刺效果按游戏平衡设定。

A6L 的原厂漆为亮黑色，A7 为金属灰。两款车都可以在车库和「360° 车辆欣赏」中切换基础颜色，选「原厂涂装」即可恢复。

![奥迪 A6L 侧面，长后门和三角窗延伸到后轮上方](previews/a6l-profile.png)

![奥迪 A7 侧面，车顶弧线延伸到尾门，后侧窗在后轮上方收尖](previews/a7-profile.png)

![两车的尾灯、后窗和尾厢轮廓](previews/audi-rear.png)

## 重新导出

[尺寸与排气位置](../src/content/audi.json)由 Blender 脚本和游戏共用。从项目根目录执行以下命令，可单独生成[两台车的 Blender 工程](../assets/blender/audi.blend)、[GLB 与缩略图](../public/audi/)和两车的前后对照图。

```sh
blender -b --factory-startup -t 2 --python-exit-code 1 -P scripts/blender-offroad.py -- --audi
```
