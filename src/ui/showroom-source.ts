import type { VehicleDefinition } from '../content/vehicles';

// Imported geometry is credited in public/*-credits.txt.
const adapted = new Set([
  'f458', 'a3sport', 'slsgt3', 'missionx', 'grgt3', 'fvision', 'fvision75',
  'f488gt3', 'kz1r', 'bentleygt3', 'rs01',
  'amggtcc', 'model3', 'a7',
  'aventador', 'p1', 'jesko', 'veyron',
  'rx7fd', 'gallardo', 'sesto', 'agera', 'nsx90', 'sl300', 'zproto', 'rx7fc', 'p918', 'svj',
  'countach', 's13drift', 'huayra', 'chiron', 'centenario',
  'p911', 'gt3rs', 'grsupra',
  'amgone', 'one1', 'cayman', 'turbo930', 'vulcan',
  'veneno', 'r8', 'm570s', 'dbs', 'r35nismo',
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
  const description = label === '开源改造' ? '已用开源模型改造车身' : '已参考开源模型校准车身';
  return `<em class="showroom-source" role="img" aria-label="${description}" title="${description}"><span>${label}</span></em>`;
}
