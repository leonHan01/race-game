/** Static mesh and camera data only. No renderer, canvas, race or simulation. */
import { writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { VEHICLES, OFFROAD_VEHICLES, PROCEDURAL_VEHICLES, ELECTRIC_VEHICLES, AUDI_VEHICLES } from '../src/content/vehicles.ts';
import racers from '../src/content/racers.json';
import { Driver, driverSeat } from '../src/render/driver.ts';
import { REAR_PLATE } from '../src/render/vehicle-model.ts';
import { frameSideCamera, SIDE_FOV } from '../src/render/side-camera.ts';
import { CHASE_FOV, ROAD_SURFACE_OFFSET, LOOK_AHEAD, chaseLift, chaseDistance, chaseHeight, chaseTarget } from '../src/render/chase-camera.ts';

const cars = [...VEHICLES, ...OFFROAD_VEHICLES].filter(v => v.mode === 'car');
const entries = cars.map(v => {
  const lift = chaseLift(v);
  const lib = PROCEDURAL_VEHICLES.includes(v) ? 'dustline-fleet' : v.suspension ? 'offroad'
    : ELECTRIC_VEHICLES.includes(v) ? 'electric' : AUDI_VEHICLES.includes(v) ? 'audi'
    : v.sports ? 'sports' : v.id in racers ? 'racers' : 'legends';
  return {
    id: v.id, name: v.name, lib, seat: driverSeat(v).add(new Vector3(0, v.suspension?.radius ?? 0, 0)).toArray(), scale: v.racer?.driver?.scale ?? 1,
    camera: { offset: v.suspension ? 0 : ROAD_SURFACE_OFFSET, distance: chaseDistance(lift), height: chaseHeight(lift), target: chaseTarget(lift) },
  };
});
// All cars use one driver in the neutral pose. Bake skinning in seat space.
const driver = new Driver(cars[0]).mesh;
driver.position.set(0,0,0);
driver.scale.setScalar(1);
driver.updateMatrixWorld(true);
const geometry = driver.geometry;
const p = [], point = new Vector3();
for (let i = 0; i < geometry.getAttribute('position').count; i++) {
  driver.getVertexPosition(i, point);
  p.push(...point.toArray());
}
const tint = geometry.getAttribute('color');
const colors = [];
for (let i = 0; i < tint.count; i++) colors.push(tint.getX(i), tint.getY(i), tint.getZ(i));
// Store flat-road Q/E frames separately from the normal chase-camera data.
const profiles = Object.fromEntries(cars.map(car => [car.id, ([-1,1] as const).map(side => {
  const eye = new Vector3(), focus = new Vector3();
  frameSideCamera(car, new Vector3(), 0, 16/9, side, eye, focus);
  return { eye: eye.toArray(), focus: focus.toArray() };
})]));
writeFileSync(process.argv[2], JSON.stringify({
  sideFov: SIDE_FOV, profiles,
  fov: CHASE_FOV, look: LOOK_AHEAD, plate: REAR_PLATE,
  driver: { p, colors, i: Array.from(geometry.index!.array) }, cars: entries,
}));
