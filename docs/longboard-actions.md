# 长板动作参考与游戏映射

## 服装与迎风效果

在速降出发区打开「长板与服装」，可以选择山岚、27 号球衫、蓝潮、闪电、野花、方格旗、星环七套短袖短裤，也可以穿竞速皮衣。首次使用默认山岚 T 恤，选择保存在本机。服装不改变板型性能和计时纪录。

每次开赛，五名 AI 滑手从七套短袖短裤中随机抽取不同的套装，并避开玩家正在穿的款式。观战时七套都可抽取。摔倒、暂停或手动复位后，滑手仍穿本场抽到的套装。

玩家和 AI 的头盔、滑板鞋随短袖短裤一起换色。鞋侧拼片呼应盔壳颜色，鞋面和饰条取自套装配色。在「长板与服装」中可以预览整套搭配。更换滑板涂装会保留这套配色，竞速皮衣的头盔和鞋子仍跟随涂装。

每套短袖都配有运动短裤、条纹袜和滑行手套。蓝潮、闪电、野花、方格旗和星环的缩略图与背部印花使用同一图案。裤脚长度与配色随套装变化，护肘、护膝之间露出皮肤。更换涂装不改变肤色。弯道中，画面两侧的风线跟着转向弯曲，车速越高，风线越长、越亮。低画质采用 28 条，标准画质采用 56 条。

![短裤、护具和两种抓板姿势](previews/blender-summer.png)

各款短袖的领口和肩部固定在骨架上。袖口与下摆随速度、转向和横板角度摆动，屈髋时前摆收拢。滑得越快，衣摆飘动越快，风线掠过的速度和风声也会增强。收身会减轻风声，刹滑时轮声更明显。

高速滑行时画面会轻微震动，喷气时震动增强，松开后平缓回落到当前速度对应的强度。仪表和地平线保持稳定。开启系统的「减少动态效果」后，衣料仍跟随姿势，关闭迎风摆动、边缘气流、画面震动和额外的视野变化。

## 来车与护栏碰撞

轻擦护栏时，长板会沿护栏减速滑行，可以转向回到路面。玩家和 AI 滑手只有在行进方向与护栏的夹角达到约 20°，且垂直撞向护栏的速度达到 7.5 米/秒时，才会向路内摔出。

擦栏时，滑手先屈膝，肩膀向路内偏移，随后张开远离护栏的一侧手臂，约 0.68 秒后恢复平衡。连续贴栏只触发一次。压低身体时会稍微抬胸，撑地和抓板时则减小晃动，优先保持手部接触。开启「减少动态效果」会降低晃动幅度。

速降途中偶尔会有车辆沿固定车道迎面驶来。撞上来车或重撞护栏时，滑手和长板会分开飞出，各自翻滚。长板先落地，弹起后侧滑减速。滑手随后伸手撑地，沿另一条路线滑停。撞击前速度越快，人和板飞得越高、越远，空中翻转和落地反弹也越明显。镜头跟随玩家并为长板留出画面空间。开启「减少动态效果」可以减小空中翻转和镜头移动。

长板贴地侧滑时，轮架附近会擦出金色火花，伴随尖锐的刮擦声。滑手触地后能听到较低沉的摩擦声。弹起时声音短暂停下，滑停时逐渐消失。玩家和 AI 滑手共用这些效果，附近 AI 的声音会随距离和左右位置变化。低画质下火花数量减半，开启「减少动态效果」会关闭火花。

碰撞约 2.3 秒后，滑手从碰撞点继续滑行。撞栏后板头会略微朝向路内，避免起步时再次撞栏。摔倒期间比赛照常计时，其他滑手可以超越。

## 动作参考

滑手姿势参考速降教学资料。动作节奏、转向阈值和制动力是游戏参数。

- [Landyachtz — Slides & Tricks on Dinghies](https://landyachtz.com/tricks-on-dinghies-cruiser-board/)：参考预转弯、屈膝卸重、肩臂反向配合、后脚推出与收板；180° 后保持 switch 站姿。
- [Lush Longboards — Coleman / Pendulum Slide](https://lushlongboards.com/how-to/coleman-pendulum-slide/) 用于普通深压弯的单手支撑姿态。

- [Motion Boardshop — Downhill Longboarding: How to Tuck](https://motionboardshop.wordpress.com/2010/07/02/downhill-longboarding-the-basics-of-how-to-tuck/)：参考前脚小角度朝前、髋部折叠、后膝靠近前腿小腿的收身姿态。

- [Downhill254 — How to tuck](https://downhill254.com/skating-beginners-tuck-longboard/) 和 [Motion Boardshop — How to tuck](https://www.motionboardshop.com/pages/how-to-tucking-on-a-longboard) 用于调整胸口与前腿的距离、后膝折叠和前脚承重。
- [Downhill254 — Heelside predrift](https://downhill254.com/how-to-heelside-predrift-on-longboard/) 用于调整前膝上方的重心以及板尾推出时胸肩与视线的方向。
- [Lush Longboards — Toeside slide](https://lushlongboards.com/how-to/how-to-toeside-slide-longboard/) 用于调整后脚提跟和重心转移。

## 操作与表现

| 输入 | 游戏动作 | 动画和操控 |
| --- | --- | --- |
| A / D / 方向键 | 压弯 | 随速度和转向幅度逐渐降低重心；大幅压弯时弯内侧手套轻触路面，外手抓住板沿，视线朝向出弯方向 |
| 空格，随机选中手刹 | 撑地刹滑 | 屈膝后内手触地，外手抓住板边中段或前段。松手后收板起身 |
| 空格，随机选中横刹 | 低位横刹 | 屈膝甩尾，重心保持在板心，后膝前收，双臂一高一低向两侧展开 |
| X + A / D | 站立式 speed check | 膝盖微屈、肩臂反向平衡、双手离地；板角与减速力度较轻 |
| Q / 180° 按钮 | 180° 滑转 | 约 11 km/h 以上可触发，约 0.9 秒完成卸重与旋转，Regular 左脚在前与 Switch 右脚在前互换 |
| S / ↓ | 脚刹 | 支撑脚先转向前进方向，髋部和胸口配合转正，再放下后脚；收脚回板后才恢复滑行脚位，Switch 时交换支撑脚 |
| W / ↑ | 蹬地 | 支撑脚转正并留在板上，后脚完成接地蹬程后抬起收回；支撑膝随蹬程压低，双臂反向摆动，肩髋轻微配合转动 |
| Shift | 收身 | 从髋部前折，后脚小幅收近并提跟，后膝靠近前腿小腿；肘部收拢，双手并放在腰背后，视线朝前 |
| G | 氮气加速 | 按住加速，松开停止消耗。可同时收身，刹滑补充氮气 |

每次按下空格，手刹和横刹各有一半概率。持续按住、反打方向或临时踩脚刹都保留本次选择。松开后再次按下才重新抽取。双击和长按空格均保持原站姿。

松开刹滑后平滑收板；反打方向可减小滑板角度。脚刹优先于刹滑，空格刹滑优先于 X 站滑。滑转期间限制转向力度并减速，不产生额外推进。Switch 改变站姿与板朝向，A / D 操控方向保持一致。

状态在固定步长模拟中推进，滑转角、手部支撑、蹬地与收身权重随位姿插值。暂停冻结动作，救援保留已完成的站姿并取消未完成动作，重开恢复 Regular。汽车与摩托车忽略 X / Q 技巧输入。

六款长板和 AI 共用速降加速公式。在速度曲线整体提高 10% 的基础上，蹬地、下坡滑行和收身时的正向加速度再提高 10%。蹬地有效速度上限约为 36 km/h，板况完好时最高可达 297 km/h。自然减速、脚刹和刹滑力度保持不变，陡坡中制动时最低减速度为 0.8 m/s²。

## 速降姿态

### 跟拍视频里的连续弯

按参考视频中的动作先后调整姿态，时间压缩到玩家按键的响应范围。原视频不随项目发布。

| 视频时间 | 画面里的动作 | 游戏里的对应变化 |
| --- | --- | --- |
| 04:34–04:36、05:29–05:31 | 板尾横移，后膝往前收，靠板头的一只手放低，另一臂向后展开 | 空格横刹先屈膝，再随板尾摆角逐渐拉开双臂。头盔朝向下坡方向，收板时手套从膝外侧绕回 |
| 06:52–06:55 | 滑手从左刃换到右刃，双手低垂，膝盖保持弯曲 | 板面先换向，髋部跟进。过中线时后膝向前收，两手分开，持续转向后才下探触地 |
| 10:24–10:28 | 松开背后的手，坐低，双手随弯道一前一后摆动，出弯后起身 | 低位刹滑先降低髋部，板尾转出时手臂维持平衡，双手离地 |
| 11:35–11:38 | 屈膝滑过左弯，换向时双臂靠近膝盖，随后向右倾斜 | 肩线跟随重心，收板时逐渐回正，反向刹滑先卸掉原侧压力 |

以上左右方向对应 Regular。换成 Switch 后，脚跟侧和脚尖侧随前脚调换。按键方向保持不变。

### 直线与弯道

- 低速时手臂从肩部自然垂下，前后手略微错开。速度升高后，滑手屈膝、折髋，前手向前探，后手留在身侧。按住 Shift 后再把双手收至腰背。
- 左右压弯都保持胸口向板头前压，内肩下沉，外手抓板。前膝沿鞋尖方向弯曲，后膝高于脚踝，避免小腿贴着板面。常规站距约 63 厘米，收身时后脚向前收约 15 厘米。
- 脚跟侧刹滑时，头盔随弯道转向，视线仍留在前方。接 180° 滑转时先抬髋卸重，双臂收近身体，肩部引导换向。站滑结束时双臂逐渐落回身侧。

### 深压弯抓板

| 站姿 | 左弯 | 右弯 |
| --- | --- | --- |
| Regular 左脚在前 | 左手撑地，右手抓板边中段 | 右手撑地，左手抓板头外沿 |
| Switch 右脚在前 | 左手撑地，右手抓板头外沿 | 右手撑地，左手抓板边中段 |

脚跟侧压弯时，髋部跟着双脚转动，前膝顺着鞋尖弯曲，后膝保持在脚踝上方。外手从两腿之间抓住板边中点。脚尖侧压弯时，外手绕过前膝，抓住板心前方约 50 厘米处的板沿。横向位置按每款板的轮廓计算。换刃时先松手，重心回正后再换手。普通深压弯和弯中手刹沿用相同的手部落点，身体承重随动作变化。

下图依次是第 745 帧的左弯入弯、第 762 帧的背面和侧面，以及第 838 帧的右弯。侧面可以看到手套与板边中段的接触位置。

![深压弯时内手贴地、外手抓住板边中段或前段](previews/blender-front-grip.png)

### 弯中手刹

脚尖侧手刹参考第二个视频 01:40.43。Regular 右弯和 Switch 左弯时，后脚向板心收约 15 厘米，后膝跟着鞋尖转动。前膝先朝板头收，内手绕过膝盖，向弯内斜前方撑地。外手抓住前段板沿，两肘保留弯曲。撑稳后，髋部位于板心后方约 9.5 厘米，后腿屈膝承重，后跟贴板。松开刹滑时，掌垫先离地，前膝再逐渐展开，重心移回前脚。

![第 835 帧后脚承重对比，左为原姿势，右为调整后的姿势](previews/blender-rear-load.png)

上图记录了早期 Blender 第 835 帧的承重调整。当前游戏姿势在右图基础上进一步收回髋部。后膝沿鞋尖方向弯曲，给脚踝上方留出空间。肩膀跟着髋部转动，撑地时保持肘部微屈。

在第 835 帧，肩线与髋线在水平面上的夹角由约 23° 减至 7°，后侧小腿与鞋底纵向的夹角由约 25° 增至 45°。这些数值来自 Blender 骨架。真人视频用于对照动作顺序和轮廓，单机位画面无法确定实际关节角度或足底压力。

- `862229557-1-208 (1).mp4` 的 01:39–01:44 和 05:46–05:52 展示了入弯和出弯的顺序。入弯时先屈膝，内侧肩膀跟着髋部下沉。出弯时先卸掉手上的压力，再抬起髋部。
- `862500328-1-208.mp4` 的 07:28–07:35 展示了持续右弯。掌垫落在弯内侧、肩膀稍后方。视频中外臂伸向侧方。游戏保留内手落点和头盔朝向，外手改为抓板。

先压弯再按空格，或同时按下方向和空格。空格先按时，最初 0.12 秒也能选定方向。方向确定后反打会卸力。若只松开空格、继续深压弯，恢复普通压弯，内手可以继续贴地。Regular 和 Switch 都按行进方向选择内手。

手刹的撑地幅度随速度在 8 至 14 m/s（约 29 至 50 km/h）之间逐渐增加。速度足够时，直线也能撑地。高速手刹的板尾目标摆角约 23°，横刹约 68°。两者使用相同的空格制动力。

### 缓弯与刹滑

按住 Shift 时，压弯权重在 0.30 以内仍保持收身，肩线随弯道倾斜。继续加深转向时，内手先落下，外手从腰后移向板沿。压弯权重达到 0.92 时完全解除收身。这些阈值作用于经过速度和转向平滑处理的姿态。

空格横刹参考 `95865208-1-208.mp4` 的两段跟拍画面，逐帧观察后用关节逆向运动学（IK）调整。板尾目标摆角的加载时间从 0.30 秒延长到 0.46 秒。松开时，板身先缓慢回转，接近顺行时再加快回正。随机概率、最大摆角和制动力保持不变。

横刹时，滑手先收窄双脚间距，让髋部回到双脚之间。甩尾时，后脚以前脚掌为支点，鞋尖朝板头转，后膝顺势向前腿靠拢。躯干保持在板心上方，后脚跟比前脚掌高约 5–7 厘米。

参考视频 04:35 和 05:30 附近的动作，高侧手在板尾甩出前先向外展开，靠板头的手下探至髋部附近。收板时，高侧手继续保持平衡，低侧手向前送，等板身接近回正后双臂再放松。左右横刹时，两手的高低随方向互换。

松开空格后，滑手先保持重心居中，双膝略微下沉。髋部、后膝和后脚掌一起跟随板尾回正，随后再把重心移向前脚。持续横刹时，髋部上下移动约 2.6 厘米，肩臂稍后跟随。系统开启减少动态效果后会关闭这段额外起伏。

下图对比了第 516 帧的脚尖侧横刹。左侧是上一版，右侧是收窄站距、后膝前收、双手高低错开的新版。

![同机位横刹对比](previews/blender-cross-brake.png)

从收身、脚刹或蹬地转入低位刹滑时，双手先从背后松开，工作脚回到板面。接 180° 滑转时，后脚跟落回板面，髋部逐渐抬起。单独用方向键深压弯仍有内手触地动作。旧录像沿用原姿态字段，回放时也使用新的低位刹滑。

弯中手刹会同时改变滑手姿势和板尾摆角。Blender 动画和[离线预览](#离线动作预览)均使用当前关节解算。

## Blender 装备模型

![短尾全盔、蓝色面罩、分色皮衣与 27 号护背](previews/blender-longboard-kit.png)

[玩家装备](../assets/blender/longboard-player.blend)包含头盔、面罩、皮衣、髋部、四肢、护具、手套和鞋。部件使用关节局部坐标，右手套和右大腿由左侧镜像生成。盔壳、面罩、鞋和皮衣保留一级细分曲面修改器，导出时读取计算后的网格。各款短袖由游戏按关节位置生成，衣摆与袖口使用额外的环线表现褶皱和翻边。

[同场滑手与回放装备](../assets/blender/longboard-kit.blend)只包含头盔、面罩、皮衣和鞋，四肢使用轻量网格。两种精度共用动作与涂装。材质槽 `paint` 和 `accent` 随涂装变化，面罩的蓝色渐变由游戏生成。

![玩家滑手全身与蹬地姿势](previews/blender-rider-detail.png)

![高精度模型的左右弯接触检查](previews/blender-rider-contact.png)

在编辑模式下调整网格，保留物体原点、`joint` 属性和材质槽名称。部件在场景中的摆放仅供查看。保存后可从项目根目录导出。游戏读取带索引的部件数据，不加载 Blender 文件。

```sh
blender -b -t 1 --factory-startup --disable-autoexec assets/blender/longboard-player.blend --python-exit-code 1 --python scripts/blender-rider-kit.py -- --player src/render/generated/rider-player.json
blender -b -t 1 --factory-startup --disable-autoexec assets/blender/longboard-kit.blend --python-exit-code 1 --python scripts/blender-rider-kit.py -- src/render/generated/rider.json
```

如需从脚本重建初始版装备，可在空白场景中生成到临时目录，避免覆盖已编辑的模型。

```sh
work=$(mktemp -d)
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender-rider-kit.py -- "$work/rider.json" "$work/longboard-kit.blend"
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender-rider-kit.py -- --player "$work/rider-player.json" "$work/longboard-player.blend"
```

## Blender 滑手动画

[打开可编辑的 Blender 文件](../assets/blender/longboard-motion.blend) 后，可按时间轴标记查看蹬地、收身、压弯、低位刹滑、换向、脚刹和站滑。动画以 30 fps 原地展示 39 秒（1170 帧），使用游戏的关节解算结果。

第 871 帧起展示直线滑行。参考首段视频 11:32–11:37 的动作，屈膝和移髋带动肩线，手臂稍后跟随，两脚保持贴板。压弯和刹车时逐渐收起这些小动作。第 1021 帧和第 1096 帧起分别示范直线手刹和横刹。

第 556 帧的 `Linked bends` 标记开始连续弯示范。下图按时间顺序展示左倾、换刃、右倾、右手支撑和反向坐低，分别取自第 581、595、614、645 和 694 帧。

![后方跟拍视角的连续压弯与换刃](previews/blender-linked-turns.png)

第 745、762、825、838、843 帧依次展示左弯下探、左手刹滑、右弯下探、右手刹滑和右手离地。可从时间轴的 `Left entry` 和 `Right entry` 开始查看。

![左右弯入弯、掌垫贴地和出弯抬手](previews/blender-corner-brake.png)

下图从左至右是直线收身、收身过缓弯、脚跟侧刹滑和脚尖侧刹滑，分别取自第 128、470、229 和 516 帧。

![收身与两种刹滑的 Blender 对照](previews/blender-longboard-technique.png)

第 478、489、516、531 帧从后方展示收身、入弯、低位刹滑和出弯。横刹时双臂分开，髋部和上身保持在板心附近。

![收身转入低位刹滑，再收板起身](previews/blender-low-slide.png)

下图是第 229 和 516 帧的正面放大图。左侧为脚跟侧刹滑，右侧为脚尖侧刹滑。

![脚跟侧与脚尖侧低位刹滑](previews/blender-longboard-slides.png)

![蹬地回收、收身和低位刹滑的 Blender 预览](previews/blender-longboard.png)

第 148、154、160、176 帧展示持续按住 Shift 进入右弯。滑手保持前倾，双手从腰背绕至身侧，内侧手逐渐靠近路面。连续反向压弯时，滑手等转向输入和身体倾斜都缓和后再收身。快速松开刹滑又反向按下时，髋部先回正，再向新的一侧压低。

![从收身过渡到右侧压弯的四个时刻](previews/blender-carve.png)

在 `Motion curves` 集合中选择 `Curve.Push`、`Curve.Step`、`Curve.Switch`、`Curve.Balance` 或 `Curve.Corner`，可在曲线编辑器调整第 1 至 61 帧的 22 条贝塞尔曲线。蹬地用一整圈相位采样，步频随速度变化。抬脚、外移、落地和收臂则随动作权重采样。后脚按实际板宽外移，低位刹滑后先抬髋再换脚。

Curve.Balance 的 `sink` 只控制低位刹滑入弯时的下沉进度。对参考片段 `95865208-1-208.mp4` 的 10:23–10:28 以 10 Hz 离线提取二维人体关键点，取 10:24.15–10:24.85 的 8 个样本。以右踝到骨盆的画面高度差除以右踝到颈部的高度差，做 1∶2∶1 平滑后归一化，得到从直立到屈膝的相对节奏。游戏把这段节奏压缩到 0.27 秒再平滑加载。单视角遮挡会误判四肢，因此未直接复制手脚坐标，出弯单独卸力。该曲线属于视频姿态估计辅助的动画，未使用完整三维动捕。

### 三段实拍的骨骼重定向

在本机用 Apple Vision 以 15 Hz 分析了四段跟拍镜头，保留每个所需关节置信度均达到 50% 的 53 个样本。记录见 [关节点数据](../scripts/longboard-capture.json)。每个点依次是 960 × 540 画面中的横坐标、向下的纵坐标和置信度百分比。采样编号从零开始，时间约为 `start + (first + i + 0.5) / fps` 秒。

| 视频 | 取样时间 | 归一化轨道 |
| --- | --- | --- |
| 95865208 | 06:53.97–06:55.03 | 躯干倾斜 incline、肩线倾斜 shoulderDip |
| 862229557 | 01:39.63–01:40.17 | 屈髋 edgeLoad、外手下探 railReach |
| 862229557 | 05:48.03–05:49.03 | 左臂伸展和掌垫下探 puckReach |
| 862500328 | 07:34.10–07:34.77 | 出弯髋部抬升 rise |

[重定向脚本](../scripts/blender_mocap.py)把投影方向映射到固定长度的脊柱、肩线和两段手臂，按踝颈间距消除镜头远近对高度的影响。各动作分别按阶段对齐，用五点加权平均滤除抖动，再约束单次下沉或抬升的进度。Blender 里的 `Retarget / corner` 默认隐藏，显示后可检查这几组独立的投影骨骼。它们没有记录被挡住的手指或真实纵深。游戏结合 `Curve.Corner`、左右站姿和板宽，用双段 IK 求膝肘位置，外手按脚跟侧抓中段、脚尖侧抓前段的规则落位。

`Rider / solved IK` 是 21 根骨骼的三维结果，已绑定服装和装备。第 745、762 帧可检查左手撑地和右手抓中段，第 825、838、843 帧可检查另一方向和出弯。修改骨架只影响 Blender 预览，修改控制曲线并导出才会更新游戏。游戏仅需约 11 KB 的曲线数据。

要从采样记录重建控制曲线，在项目根目录运行以下命令。由此得到的 `controls.blend` 可作为下方重建人物时的 `--controls` 输入。

```sh
work=$(mktemp -d)
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender-motion.py -- "$work/curves.json" "$work/controls.blend"
```

编辑控制曲线并保存后，可在项目根目录用 Blender 5.2 重新采样。

```sh
blender -b assets/blender/longboard-motion.blend -t 1 --python-exit-code 1 --python scripts/blender-motion.py -- src/content/longboard-curves.json
```

要更新完整人物和十一张 Blender 预览，先导出装备和动作曲线，再执行以下命令。`--controls` 会从现有文件复制动作曲线，重建人物、摄影棚与关键帧。先将改过的场景另存一份，以保留手工修改。

```sh
work=$(mktemp -d)
node --import tsx scripts/export-rider-motion.ts "$work/rider.json"
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender-rider.py -- "$work/rider.json" assets/blender/longboard-motion.blend docs/previews/blender-longboard.png docs/previews/blender-carve.png docs/previews/blender-longboard-kit.png docs/previews/blender-longboard-technique.png docs/previews/blender-linked-turns.png docs/previews/blender-longboard-slides.png docs/previews/blender-low-slide.png docs/previews/blender-corner-brake.png docs/previews/blender-front-grip.png docs/previews/blender-rider-detail.png docs/previews/blender-rider-contact.png --controls assets/blender/longboard-motion.blend
```

## 滑手模型与动作重绘

人物使用独立的皮衣躯干、髋部、全盔、包覆式风镜、滑板鞋与掌部刹车垫。服装拼色和细节按关节合并为顶点颜色网格，重复选择同一涂装不会逐帧上传颜色。

四肢按固定长度求解两段关节。收身时后膝前收，双手放在背后。横刹时后膝跟随后脚转向，肩膀朝向出弯方向，两臂一高一低伸展。站滑时髋部更高，手臂展开。Switch 依次经过预压、肩部引导、卸重旋转和屈膝落稳，头部跟随胸肩转动，双脚保持板面接触。

普通滑行、收身和常规压弯主要由前脚承重。空格横刹时，双腿共同支撑身体。脚尖侧弯中手刹则将髋部移至后脚附近。Switch 旋转经过中立姿态后，将承重平滑交给新的前脚。脚刹与完整蹬地周期内，髋部保持在支撑脚附近，并随蹬地轻微屈伸。膝关节接近板面时沿关节旋转面抬起，不拉长腿骨或抬离支撑脚。上述调整仅改变视觉动作，不改变加速、转向、制动和碰撞规则。

动作协调优化：收身时先求解承重腿，再以实际前腿小腿位置引导后膝折叠，减少前膝过度前伸。后脚用短促抬脚动作收近约 15 cm，落稳后以脚趾为支点提跟，前脚保持踩板。脚刹和蹬地时，脚尖、髋部、胸口一起朝前，身体适度抬高；先完成支撑脚转向再让后脚离板，回板顺序相反。收身双手按躯干坐标放在腰背处，避免肘部过度外张和手套相互重叠。持续按住 Shift 时，脚刹、蹬地和 Switch 会展开上身，结束后再恢复收身；动作权重只做一次过渡，避免起身突跳。

离线回归检查覆盖两种站姿的前膝前伸范围、后膝与前腿距离、后脚趾接触及提跟、脚刹脚位顺序、腰背收手、支撑脚稳定、骨段长度与连接，以及收身进入和退出脚刹／蹬地／Switch 时的连续性与鞋底道路穿透。几何中的髋部和上半身位置用于检查视觉平衡，不等同于物理质量中心或人体生物力学仿真。

压弯与蹬地协调：深压弯和低位刹滑中，脚位随屈膝逐渐打开，前膝横向随脚尖弯曲，后膝向前腿小腿收拢；髋部侧移略微收小，使双膝保持紧凑。护膝与腿部衣料的朝向采用求解后的关节弯曲平面，避免换向时翻转。蹬地采用接地、驱动、完成、回收四段表现：地面蹬程从 66 cm 收至 56 cm，髋部压低保持到蹬程末端，防止后脚因超出腿长提前悬空；回收抬脚在起落处平滑过渡。双臂与工作腿反向摆动，胸肩和髋部做小幅错转，支撑脚始终保持踩板。蹬地动作的进入和退出稍微放缓，让摆臂顺畅衔接收身；推进、转向和制动数值不变。

新增回归覆盖完整接地蹬程、左右臂反向摆动、回收脚离地、两种站姿下的压弯膝距和脚尖朝向，以及从右深压弯连续转入左深压弯时的关节位置与护膝旋转。动画仍只由固定步长状态和蹬地相位驱动，渲染不会额外推进动作时间。

手臂与手腕优化：以肩部为基准连续引导肘部弯曲，避免手掌经过原肘部目标时发生反向折叠。收身时双肘沿身侧绕到腰背，普通收身节奏稍微放缓；脚刹进入和退出时仍保持身体与脚位同步。袖子和护肘跟随实际关节弯曲平面转动，消除接近 180° 的突然翻转。普通滑行、蹬地和脚刹中的放松手掌朝向身体，平衡手抬起后逐渐转向路面；普通深压弯触地时掌垫保持原有接触方向。手腕与袖口保持连接，双手收在腰背时仍避免重叠。

新增检查逐帧覆盖 Regular／Switch 下的换向、蹬地、收身和 180° 滑转，同时检查肘部位置、袖子旋转及手腕旋转；放松手掌朝内、低位刹滑手膝间距、深压弯触地、固定骨长、前脚承重和脚刹回脚顺序均保留回归检查。未增加模型网格、贴图或渲染层。

滑手躯干纵向加长 12%，肩线收窄 9%。肩胛随手臂前伸或回收，蹬地时肩胯反向摆动。肘膝护具跟随相邻两段骨骼的夹角平分线，随弯曲压缩。腰部服装跟随前屈，腿根仍由骨盆控制。细节仍合并进关节网格。仅统计人物，玩家皮衣版为 21 个网格、38,256 个三角面，各款短袖均为 23 个网格、35,720 个三角面。AI 滑手使用 23 个网格、12,306 个三角面，短袖随关节运动，省去逐顶点的风力计算。回放保留皮衣版的 21 个网格、12,524 个三角面。板型和接触阴影另计。

转弯姿态按用户提供的两张速降截图调整：胸口前压、髋部向前脚靠拢、双膝屈曲收拢，内侧手低位支撑，外手抓住板沿。普通转弯从低速的小幅重心变化逐渐进入高速深压弯，左右换向先抬起支撑手、经过中立姿势，再压向另一侧；转向姿态本身不触发制动或 Switch。Regular 与 Switch 分别映射内侧支撑手及板面倾斜，手套接触高度会补偿板面的侧倾。

## 离线动作预览

独立模型预览只导出 Three.js 网格，再由 CPU 绘制，不加载游戏、浏览器或 WebGL：

```sh
node --import tsx scripts/preview-longboard.ts /tmp/longboard-preview.json
# Python 环境需已提供 numpy 和 Pillow；加 --rear 可检查背面。
python3 scripts/render-longboard-preview.py /tmp/longboard-preview.json docs/previews/longboard-rider.png
# 正反两侧低位刹滑转入 Switch 的连续关键帧。
node --import tsx scripts/preview-longboard.ts /tmp/longboard-switch-preview.json --switch
python3 scripts/render-longboard-preview.py /tmp/longboard-switch-preview.json docs/previews/longboard-switch.png
# 两种站姿的左右压弯，使用接近参考截图的后方视角。
node --import tsx scripts/preview-longboard.ts /tmp/longboard-turns.json --turns
python3 scripts/render-longboard-preview.py /tmp/longboard-turns.json docs/previews/longboard-turns.png --turns
# 前脚支撑侧视图：圆圈标记支撑脚，虚线为髋部垂直投影。
node --import tsx scripts/preview-longboard.ts /tmp/longboard-balance.json --balance
python3 scripts/render-longboard-preview.py /tmp/longboard-balance.json docs/previews/longboard-front-foot.png --balance
# 两种站姿的完整蹬地周期：接地、驱动、完成和回收。
node --import tsx scripts/preview-longboard.ts /tmp/longboard-push.json --push
python3 scripts/render-longboard-preview.py /tmp/longboard-push.json docs/previews/longboard-push.png --push
# 连续换向的手臂与手腕关键帧，两种站姿各四帧。
node --import tsx scripts/preview-longboard.ts /tmp/longboard-turn-transition.json --turn-transition
python3 scripts/render-longboard-preview.py /tmp/longboard-turn-transition.json docs/previews/longboard-turn-transition.png --turn-transition
```

![人物与动作预览](previews/longboard-rider.png)

![低位刹滑转入 Switch](previews/longboard-switch.png)

![参考图对应的左右压弯](previews/longboard-turns.png)

![前脚承重姿态](previews/longboard-front-foot.png)

![完整蹬地周期](previews/longboard-push.png)

![连续换向手臂关键帧](previews/longboard-turn-transition.png)
