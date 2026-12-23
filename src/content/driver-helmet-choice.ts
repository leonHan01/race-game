import driverHelmets from './driver-helmets.json';

export { driverHelmets };
export type DriverHelmetId = keyof typeof driverHelmets;
export type DriverHelmetChoice = 'auto' | DriverHelmetId;
export const driverHelmetIds = Object.keys(driverHelmets) as DriverHelmetId[];

export function readDriverHelmet(value: unknown): DriverHelmetChoice {
  return driverHelmetIds.find(id => id === value) ?? 'auto';
}

export function resolveDriverHelmet(choice: DriverHelmetChoice, vehicleId: string, paint: number | 'team') {
  if (choice !== 'auto') return choice;
  let seed = 0;
  for (const ch of vehicleId) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return driverHelmetIds[(seed + (paint === 'team' ? 0 : paint + 1)) % driverHelmetIds.length];
}
