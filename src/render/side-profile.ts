import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import sections from '../content/side-profiles.json';

interface Profile {
  // Millimetres from the axle midpoint to either end, and height from ground.
  nose: number;
  tail: number;
  height: number;
  // Vertical corrections in mm at equally spaced longitudinal stations.
  crown: number[];
  sill: number[];
  // Extra vertical displacement above a straight shoulder. Height at the
  // axle midpoint and blend depth in mm, slope in mm per metre.
  canopy?: { belt: number; slope: number; depth: number; mirrorX: number; offsets: number[] };
  // Use the higher beltline above tall fixtures on procedural vehicles.
  roofOnly?: boolean;
}

const profiles: Record<string, Profile> = sections;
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
  // Generic low-detail stand-ins have a different local coordinate system.
  if (procedural && (roadSpec(vehicle) || vehicle.suspension)) return;
  const id = vehicle.velocity ? vehicle.id : vehicle.edition ?? vehicle.id;
  const profile = profiles[id];
  if (!profile) return;
  const {nose,tail,height,crown,sill} = profile;
  const sy = procedural ? vehicle.scale[1] : 1;
  const sz = procedural ? vehicle.scale[2] : 1;
  const origin = procedural ? 0 : body.position.y;
  // Evaluate the curves at 5 mm intervals once for all materials.
  const length = (nose+tail)/1000;
  const steps = Math.ceil(length*200);
  const upper = new Float32Array(steps+1), lower = new Float32Array(steps+1);
  const { canopy } = profile;
  const roof = canopy && new Float32Array(steps+1);
  const belt = (canopy?.belt ?? 0)/1000;
  const slope = (canopy?.slope ?? 0)/1000;
  const rate = canopy ? 1000/canopy.depth : 0;
  for (let i=0; i<=steps; i++) {
    const t = (crown.length-1)*i/steps;
    upper[i] = curve(crown,t);
    lower[i] = curve(sill,t);
    if (roof && canopy) roof[i] = curve(canopy.offsets,t);
  }
  // The procedural shell has separate front and rear clips and a plate
  // outside the paint batch. Keep the lamp and plate mounting belt fixed.
  const crownBase = procedural ? (profile.roofOnly ? 1.405 : .975)*sy : height*.00041;
  const sillTop = procedural ? .6*sy : height*.000405;
  const high = 1/(procedural ? (profile.roofOnly ? .39 : .62)*sy : height*.00034);
  const low = 1/(procedural ? .29*sy : height*.00029);
  const density = steps/length;
  // Ahead of the cabin midpoint the mirrors sit outside the A-pillars.
  // Their housings follow the door, independently of the windscreen rake.
  const mirrorX = (canopy?.mirrorX ?? 0)/1000;
  function inCanopy(z: number, x: number) {
    return z >= 0 || Math.abs(x) < mirrorX;
  }
  function inverse(y: number, z: number, x: number) {
    const t = Math.min(steps, Math.max(0, (z*sz + nose/1000)*density));
    const k = Math.min(steps-1, Math.floor(t));
    let target = y*sy + origin;
    if (roof && inCanopy(z, x)) {
      const rise = roof[k]+(roof[k+1]-roof[k])*(t-k);
      target = undoBlend(target, rise, belt+slope*z*sz, rate);
    }
    const top = target > crownBase;
    const band = top ? upper : lower;
    const offset = band[k]+(band[k+1]-band[k])*(t-k);
    if (!offset || (!top && target >= sillTop)) return (target-origin)/sy;
    // The vertical map is monotone and the two blend regions are disjoint.
    return (undoBlend(target, offset, top ? crownBase : sillTop, top ? high : -low)-origin)/sy;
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
      const y = p.getY(i)*sy + origin;
      const t = Math.min(steps, Math.max(0, (p.getZ(i)*sz + nose/1000)*density));
      const k = Math.min(steps-1,Math.floor(t));
      const du = upper[k+1]-upper[k], dl = lower[k+1]-lower[k];
      const u = upper[k]+du*(t-k), l = lower[k]+dl*(t-k);
      const a = Math.max(0,Math.min(1,(y-crownBase)*high));
      const b = Math.max(0,Math.min(1,(sillTop-y)*low));
      const wa = a*a*(3-2*a), wb = b*b*(3-2*b);
      let delta = u*wa+l*wb;
      // Inverse transpose of (x, y + displacement(y,z), z). This also
      // preserves split normals at sharp creases and the packed GLB format.
      let dy = 1+6*(u*a*(1-a)*high - l*b*(1-b)*low);
      let dz = (du*wa+dl*wb)*density;
      // Fit the roof and screens in a second pass above the finished belt.
      // Apply the chain rule so a reflection crossing the belt stays continuous.
      if (roof && inCanopy(p.getZ(i), p.getX(i))) {
        const dr = roof[k+1]-roof[k];
        const rise = roof[k]+dr*(t-k);
        const q = Math.max(0,Math.min(1,(y+delta-belt-slope*p.getZ(i)*sz)*rate));
        const blend = q*q*(3-2*q);
        const gradient = rise*6*q*(1-q)*rate;
        delta += rise*blend;
        dy *= 1+gradient;
        dz += dr*blend*density + gradient*(dz-slope);
      }
      p.setY(i,p.getY(i)+delta/sy);
      const ny = n.getY(i)/dy;
      normal.set(n.getX(i),ny,n.getZ(i)-ny*dz*sz/sy).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);
    }
    p.needsUpdate = n.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
}
