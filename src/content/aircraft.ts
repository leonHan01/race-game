import { VEHICLES, type VehicleDefinition } from './vehicles';

// Keep the saved selection IDs and handling profiles while giving flight its own fleet.
const aircraft = {
  swift: ['SWIFT F2', '轻型战斗机', '轻巧敏捷，转向响应快，适合河谷低空穿行。'],
  falcon: ['FALCON F4', '多用途战斗机', '推力、转向与极速均衡，适合所有低空航线。'],
  comet: ['COMET F6', '高速截击机', '推力强劲，响应灵敏，适合连续转弯后的加速。'],
  nomad: ['NOMAD F9', '重型战斗机', '机体坚固，转向沉稳，入弯前需要提前减速。'],
  thunder: ['THUNDER F8', '双发截击机', '直线推力强劲，高速时需要提前制动和转向。'],
  vortex: ['VORTEX F22', '高机动战斗机', '加速、制动和转向出色，适合快速修正穿门路线。'],
  summit: ['SUMMIT F15', '重型多用途战斗机', '机体耐损、飞行沉稳，适合平顺操纵与长距离巡航。'],
} as const;

export const AIRCRAFT: readonly VehicleDefinition[] = VEHICLES.filter(vehicle => vehicle.mode === 'car').map(vehicle => {
  const [name, type, description] = aircraft[vehicle.id as keyof typeof aircraft];
  return { ...vehicle, name, type, description, scale: [1, 1, 1] };
});
export const getAircraft = (id: unknown) => AIRCRAFT.find(vehicle => vehicle.id === id) ?? AIRCRAFT[1];
