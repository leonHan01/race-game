import type { VehicleDefinition } from './vehicles';

const frontGT = new Set(['z4gt3','c7gt3r','vulcan']);
const rearDriveUnit = new Set(['p911','gt3rs','gt3r','nsx90','r8lms','oryx','r8','cayman','turbo930']);

// Both the hinged engine cover and the collision solver use the same end.
export function rearPowerUnit(v: VehicleDefinition) {
  const id = v.edition ?? v.id;
  return rearDriveUnit.has(id) || (v.body === 'supercar' && !frontGT.has(id)) || v.body === 'prototype';
}
