import type { VehicleDefinition } from '../content/vehicles';

// Imported geometry is credited in public/*-credits.txt.
const adapted = new Set([
  'rxvision', 'supraa90', 'f12berlinetta', 'sagaris', 'ferrariroma', 'db7zagato',
  'one77', 'z4e86', 'alfa8c', 'slrmclaren', 'corvettec7',
  'miniz787', 'tt02delta', 'wpld14', 'mf01bug',
  'kyoshowrc', 'infraction', 'traxxasudr', 'fmsfj45',
  'mjx14303', 'mjx14304', 'mjx10306', 'mjxh12y',
  'f458', 'a3sport', 'slsgt3', 'missionx', 'grgt3', 'fvision', 'fvision75',
  'f488gt3', 'kz1r', 'bentleygt3', 'rs01',
  'amggtcc', 'model3', 'a7',
  'aventador', 'p1', 'jesko', 'veyron',
  'rx7fd', 'gallardo', 'sesto', 'agera', 'nsx90', 'sl300', 'zproto', 'rx7fc', 'p918', 'svj',
  'countach', 'huayra', 'chiron', 'centenario',
  'p911', 'gt3rs',
  'amgone', 'one1', 'cayman', 'turbo930', 'vulcan',
  'veneno', 'r8', 'm570s', 'r35nismo',
]);

// Original bodies calibrated from open 3D references. See docs/sports.md
// and docs/edition-review.md. A photo or a downloaded candidate alone doesn't qualify.
const referenced = new Set([
  'amggt', 'gtr', 'r35zero',
  'ae86', 'senna', 'mustanggt3', 'r8lms', 'huracan', 'gt3r', 'm720gt3', 'z06gt3', 'nismogt3', 'hevo2',
]);

export function showroomSource(vehicle: VehicleDefinition) {
  // Paint editions share the same model. A Velocity conversion can represent
  // a different car entirely, so never inherit the donor's reference credit.
  if (vehicle.racer && !vehicle.velocity) return '原创赛车';
  const id = vehicle.velocity ? vehicle.id : vehicle.edition ?? vehicle.id;
  if (adapted.has(id)) return '开源改造';
  if (referenced.has(id)) return '开源参考';
  return '';
}

export function showroomSourceLight(vehicle: VehicleDefinition) {
  const label = showroomSource(vehicle);
  if (!label) return '';
  if (label === '原创赛车') {
    return `<em class="showroom-source" data-original title="项目原创赛车，实车照片仅供参考">${label}</em>`;
  }
  const description = vehicle.id === 'mjx14303' ? '改用了开源雪铁龙 C3 的座舱、车窗和后视镜'
    : vehicle.id === 'mjxh12y' ? '改用了开源越野车的座椅、方向盘和备胎'
    : vehicle.id === 'miniz787' ? '大灯内件采用开源勒芒原型车网格，车身按京商实物图制作'
    : vehicle.id === 'tt02delta' ? '基于开源蓝旗亚 Delta Evo 2 网格改造'
    : vehicle.id === 'mf01bug' ? '基于开源大众甲壳虫车壳改造'
    : vehicle.id === 'wpld14' ? '基于开源轻型货车的驾驶室、座椅和货斗改造'
    : vehicle.id === 'kyoshowrc' ? '基于 2001 年 Impreza WRC 网格改造'
    : vehicle.id === 'infraction' ? '改用了开源 F100 的驾驶室和玻璃'
    : vehicle.id === 'traxxasudr' ? '改用了开源沙漠赛车的座椅和备胎轮毂'
    : vehicle.id === 'fmsfj45' ? '基于 FJ45 皮卡的开源车壳分件改造'
    : label === '开源改造' ? '已用开源模型改造车身' : '已参考开源模型校准车身';
  return `<em class="showroom-source" role="img" aria-label="${description}" title="${description}"><span>${label}</span></em>`;
}
