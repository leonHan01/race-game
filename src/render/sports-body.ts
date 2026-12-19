import { MathUtils } from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { AXLES, archFlare } from '../content/wheel-layout';

type Point = [number, number, number];
const { smoothstep, lerp } = MathUtils;
export const NOSE_JOINT = -1.76;
type SportsCar = VehicleDefinition & { body: 'coupe' | 'supercar' | 'prototype' };
export const sportsBody = (vehicle: VehicleDefinition): vehicle is SportsCar =>
  vehicle.body === 'prototype' || vehicle.body === 'supercar' || vehicle.body === 'coupe';

const hump = (z: number, center: number, span: number) => Math.exp(-(((z-center)/span)**2));

/** Outside the tyre at each axle, with an independent plan view between them. */
export function sportsWidth(z: number, car: VehicleDefinition) {
  const proto = car.body === 'prototype', gt = car.body === 'supercar';
  const axle = AXLES[z < 0 ? 0 : 1];
  const swell = hump(z, axle, proto ? .43 : gt ? .53 : .62);
  const waist = proto ? .127 : gt ? .089 : .035;
  return 1.005 + archFlare(car, z > 0)*swell - waist*(1-swell)*hump(z, .2, .9)
    - .07*smoothstep(z,1.61,2.12);
}

/**
 * Right half from the backbone to the rocker. The outer crest tracks the
 * suspension, the inner contour follows the cowl and the engine cover.
 * The Blender nose starts on this exact ring, ahead of the wheel cut.
 */
export function sportsSection(z: number, car: VehicleDefinition, bottom: number, tuck: number): Point[] {
  const proto = car.body === 'prototype', gt = car.body === 'supercar';
  const w = sportsWidth(z,car);
  const front = hump(z, AXLES[0], proto ? .43 : .5);
  const rear = hump(z, AXLES[1], proto ? .47 : .56);
  const nose = smoothstep(-z, 1.37, 1.94);
  const tail = smoothstep(z, 1.46, 2.12);
  const door = hump(z, .04, .78);
  const duct = hump(z, .62, .29);
  const shoulder = 1.085 + .067*front + (proto ? .099 : gt ? .135 : .103)*rear
    - nose*(proto ? .26 : gt ? .215 : .155) - .052*tail - (proto ? .054 : .035)*door;
  const crest = shoulder + .096 + (proto ? .102 : gt ? .041 : .024)*front + .049*rear;
  const drop = proto ? .32*smoothstep(-z, .83, 1.78)
    : gt ? .24*smoothstep(-z, .87, 1.89) : .126*smoothstep(-z, .68, 1.91);
  const deck = 1.175 - drop + .024*rear - .041*tail;
  const channel = proto ? .203*front + .055*rear : gt ? .064*front : .028*front;
  const recess = proto ? .155 : gt ? .142 : .042;
  // Blend out the wheel shoulders before the horizontal tail-lamp panel.
  const crown = (x: number, height: number): Point =>
    [w*x,lerp(height,deck-.044*x*x-.01*x**6,smoothstep(z,1.51,1.97)),z];
  const rearLip = smoothstep(z,1.69,2.11);
  const floor = bottom + rearLip*(proto ? .154 : gt ? .131 : .081);
  const hip = w - .012 - .018*door;
  return [
    [0,deck,z], crown(proto ? .31 : .48, deck-.025),
    crown(proto ? .55 : .66,lerp(deck,crest,.28)-channel),
    crown(proto ? .79 : .83,crest), [hip,shoulder+.042,z],
    [w,shoulder-.021,z],
    [w-.028*door-recess*duct,lerp(floor,shoulder,.61+.052*door),z],
    [w-(.052+.028*door)*tuck,lerp(floor,shoulder,.18),z],
    [w-(.098+.062*door)*tuck,floor,z],
  ];
}
