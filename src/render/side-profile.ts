import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import sections from '../content/side-profiles.json';
import { fitDashboard } from './dashboard';
import { applyPanelPatch, repairPanelSeams } from './panel-seams';

// Dimensions in millimetres, relative to the axle midpoint and the road.
type LampSeat = [distance: number, bottom: number, top: number, lift: number];

interface Profile {
  front: LampSeat;
  rear: LampSeat;
  // Millimetres from the axle midpoint to either end, and height from ground.
  nose: number;
  tail: number;
  height: number;
  // Vertical corrections in mm at equally spaced longitudinal stations.
  crown: number[];
  sill: number[];
  // Extra vertical displacement above a straight shoulder. Height at the
  // axle midpoint and blend depth in mm, slope in mm per metre.
  canopy: { belt: number; slope: number; depth: number; mirrorX: number; offsets: number[] };
}

// A silhouette fit alone also bends the window rails, trim, lamps and bed
// under it. Only apply fits calibrated on the actual shoulder, with the roof
// controlled separately. Other measurements are offline comparisons only.
const profiles: Partial<Record<string, Profile>> = {
  aventador: { ...sections.aventador, front: [1890, 452, 732, 0], rear: [2120, 607, 779, 62] },
  f458: { ...sections.f458, front: [1765, 583, 817, -54], rear: [1980, 663, 893, -2] },
  gtr: { ...sections.gtr, front: [2050, 325, 691, 9], rear: [2240, 700, 950, -26] },
  laferrari: { ...sections.laferrari, front: [1765, 583, 817, -40], rear: [1980, 663, 893, -40] },
  p1: { ...sections.p1, front: [1746, 478, 782, 0], rear: [1940, 296, 731, 0] },
  r35zero: { ...sections.r35zero, front: [2050, 325, 691, 9], rear: [2240, 700, 950, -26] },
  veyron: { ...sections.veyron, front: [1984, 448, 582, -31], rear: [2050, 537, 720, 10] },
};

function mount([edge, bottom, top, lift]: LampSeat, direction: number) {
  const start = edge / 1000, low = bottom / 1000, high = top / 1000;
  const vertical = .22, longitudinal = .24;
  // Fade through adjacent sheets of paint rather than detaching lenses
  // from their recesses. The same map applies to every material and UV seam.
  return (z: number, y: number, result: {delta: number; dy: number; dz: number}) => {
    const a = Math.max(0, low-y, y-high) / vertical;
    const b = Math.max(0, start-direction*z) / longitudinal;
    if (a >= 1 || b >= 1) return;
    const wy = 1-a*a*(3-2*a), wz = 1-b*b*(3-2*b);
    const blend = wy*wz;
    const diff = lift/1000-result.delta;
    result.delta += blend*diff;
    result.dy = (1-blend)*result.dy + blend + diff*wz*6*a*(1-a)*(y<low ? 1 : -1)/vertical;
    result.dz = (1-blend)*result.dz + diff*wy*6*b*(1-b)*direction/longitudinal;
  };
}

// Door cutouts are identified by the original heights of connected sheets.
// Retain only the inverse mapping, never a second set of vertex buffers.
const originalHeight = new WeakMap<THREE.BufferGeometry, (y: number, z: number, x: number) => number>();

export function deckPositions(geometry: THREE.BufferGeometry) {
  const p = geometry.attributes.position;
  const inverse = originalHeight.get(geometry);
  if (!inverse) return p;
  const result = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    result.setXYZ(i, p.getX(i), inverse(p.getY(i), z, p.getX(i)), z);
  }
  return result;
}

// Uniform cubic B-spline. A continuous tangent is essential at the panel
// seams, where the glass, paint, decals and lamps have separate vertices.
function curve(samples: number[], t: number) {
  const last = samples.length - 1;
  const k = Math.floor(t);
  const f = t-k, g = 1-f;
  return (g*g*g*samples[Math.max(0,k-1)] + (4-6*f*f+3*f*f*f)*samples[k]
    + (4-6*g*g+3*g*g*g)*samples[Math.min(last,k+1)] + f*f*f*samples[Math.min(last,k+2)])/6000;
}

/** Fit the private coachwork batch once, after assembly and before it is
 * attached to the car. Never transform a hub, caliper or suspension link. */
export function shapeSideProfile(body: THREE.Object3D, vehicle: VehicleDefinition, procedural = false) {
  fitSideProfile(body,vehicle,procedural);
  // Standalone profile previews skip coachwork and keep the GLB normals.
  if (body.userData.panelSource) return;
  const corners=body.userData.panelCorners?.[vehicle.velocity ? vehicle.id : 'base'];
  if (!corners) return;
  for (const part of body.children) {
    if (!(part instanceof THREE.Mesh)) continue;
    const patch=corners[part.material.name];
    if (!patch || patch.count!==part.geometry.index?.count) continue;
    if (patch.offsets) repairPanelSeams(part.geometry,patch.offsets);
    else applyPanelPatch(part.geometry,patch);
  }
}

function fitSideProfile(body: THREE.Object3D, vehicle: VehicleDefinition, procedural: boolean) {
  // Procedural shells and low-detail stand-ins have their own fixed trim.
  if (procedural || body.userData.ccRoad || body.userData.source === 'SartheAtlas M4 LMGT3 Evo') return;
  fitDashboard(body,vehicle);
  const id = vehicle.velocity ? vehicle.id : vehicle.edition ?? vehicle.id;
  const profile = profiles[id];
  if (!profile) return;
  const {nose,tail,height,crown,sill} = profile;
  const origin = body.position.y;
  // Evaluate the curves at 5 mm intervals once for all materials.
  const length = (nose+tail)/1000;
  const steps = Math.ceil(length*200);
  const upper = new Float32Array(steps+1), lower = new Float32Array(steps+1);
  const { canopy } = profile;
  const roof = new Float32Array(steps+1);
  const belt = canopy.belt/1000;
  const slope = canopy.slope/1000;
  const rate = 1000/canopy.depth;
  for (let i=0; i<=steps; i++) {
    const t = (crown.length-1)*i/steps;
    upper[i] = curve(crown,t);
    lower[i] = curve(sill,t);
    roof[i] = curve(canopy.offsets,t);
  }
  const crownBase = height*.00041, sillTop = height*.000405;
  const high = 1/(height*.00034), low = 1/(height*.00029);
  const density = steps/length;
  const front = mount(profile.front, -1), rear = mount(profile.rear, 1);
  const sample = {delta: 0, dy: 1, dz: 0};
  function section(t: number, k: number, y: number, z: number) {
    const du = upper[k+1]-upper[k], dl = lower[k+1]-lower[k];
    const u = upper[k]+du*(t-k), l = lower[k]+dl*(t-k);
    const a = Math.max(0,Math.min(1,(y-crownBase)*high));
    const b = Math.max(0,Math.min(1,(sillTop-y)*low));
    const wa = a*a*(3-2*a), wb = b*b*(3-2*b);
    sample.delta = u*wa+l*wb;
    sample.dy = 1+6*(u*a*(1-a)*high - l*b*(1-b)*low);
    sample.dz = (du*wa+dl*wb)*density;
    (z < 0 ? front : rear)(z, y, sample);
    return sample;
  }
  // Ahead of the cabin midpoint the mirrors sit outside the A-pillars.
  // Their housings follow the door, independently of the windscreen rake.
  const mirrorX = canopy.mirrorX/1000;
  function inCanopy(z: number, x: number) {
    return z >= 0 || Math.abs(x) < mirrorX;
  }
  function inverse(y: number, z: number, x: number) {
    const t = Math.min(steps, Math.max(0, (z + nose/1000)*density));
    const k = Math.min(steps-1, Math.floor(t));
    let target = y + origin;
    if (inCanopy(z, x)) {
      const rise = roof[k]+(roof[k+1]-roof[k])*(t-k);
      target = undoBlend(target, rise, belt+slope*z, rate);
    }
    // Invert the same smooth section used to position the surrounding
    // panels. Near a lamp both the sill and the seat may contribute.
    let h = target;
    for (let j=0; j<8; j++) {
      const {delta, dy} = section(t,k,h,z);
      const error = h+delta-target;
      if (Math.abs(error)<1e-10) break;
      h -= error/dy;
    }
    return h-origin;
  }
  function undoBlend(target: number, offset: number, start: number, rate: number) {
    if (!offset || (target-start)*rate <= 0) return target;
    let h = target;
    for (let j=0; j<7; j++) {
      const a = Math.max(0,Math.min(1,(h-start)*rate));
      const error = h + offset*a*a*(3-2*a) - target;
      if (Math.abs(error) < 1e-10) break;
      h -= error/(1 + offset*6*a*(1-a)*rate);
    }
    return h;
  }
  const normal = new THREE.Vector3();
  for (const part of body.children) {
    if (!(part instanceof THREE.Mesh) || originalHeight.has(part.geometry)) continue;
    const geometry: THREE.BufferGeometry = part.geometry;
    originalHeight.set(geometry, inverse);
    const { position: p, normal: n } = geometry.attributes;
    for (let i=0; i<p.count; i++) {
      const y = p.getY(i) + origin;
      const t = Math.min(steps, Math.max(0, (p.getZ(i) + nose/1000)*density));
      const k = Math.min(steps-1,Math.floor(t));
      let {delta, dy, dz} = section(t,k,y,p.getZ(i));
      // Inverse transpose of (x, y + displacement(y,z), z). This also
      // preserves split normals at sharp creases and the packed GLB format.
      // Fit the roof and screens in a second pass above the finished belt.
      // Apply the chain rule so a reflection crossing the belt stays continuous.
      if (inCanopy(p.getZ(i), p.getX(i))) {
        const dr = roof[k+1]-roof[k];
        const rise = roof[k]+dr*(t-k);
        const q = Math.max(0,Math.min(1,(y+delta-belt-slope*p.getZ(i))*rate));
        const blend = q*q*(3-2*q);
        const gradient = rise*6*q*(1-q)*rate;
        delta += rise*blend;
        dy *= 1+gradient;
        dz += dr*blend*density + gradient*(dz-slope);
      }
      p.setY(i,p.getY(i)+delta);
      const ny = n.getY(i)/dy;
      normal.set(n.getX(i),ny,n.getZ(i)-ny*dz).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
    p.needsUpdate = n.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
}
