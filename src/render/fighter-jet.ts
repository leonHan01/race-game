import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { getAircraft } from '../content/aircraft';
import { AIRFRAME_NOZZLE_PROFILE, getAirframe,
  airframeSurfaces, airframeSurfacePoint, canopyBows, canopyRise, airframeFinPoint, airframeExhaustPorts,
  airframeWingSweep, airframeWingTransform, finProfile, finHalfWidth,
  type AirframeDefinition, type AirframePoint, type FlightFrame } from '../content/airframes';
import { LIVERIES } from '../settings';
import { mergeVehicleGeometry as merge, tintGeometry, vehicleSurface } from './vehicle-geometry';
import { blenderPart, flatNozzle, jetPart, wingPart } from './blender-parts';
import { cockpit, finNumber, sculptedBody, wingPanels } from './jet-details';
import type { LongboardPose } from '../simulation/longboard-motion';
import { buildMagicRide } from './magic-rides';
import { buildSkyboard } from './skyboard';
import { MagicWake } from './magic-wake';
import { ExhaustFlames } from './exhaust-flames';

export const fighterExhaustPorts = (id: unknown) => airframeExhaustPorts(getAirframe(id));
export const fighterExhaust = (frame: FlightFrame, color?: THREE.ColorRepresentation) =>
  frame.nozzle === 'none' && frame.id !== 'carpet' ? new MagicWake(frame, color) :
  new ExhaustFlames(airframeExhaustPorts(frame), color, frame.nozzle === 'none' ? 0 : frame.engineScale, frame.nozzle === 'rectangular', 'deck' in frame ? .4 : 1);
const tube = (points: readonly AirframePoint[], radius: number, segments = 12) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))), segments, radius, radius < 0.013 ? 3 : 4, false);
const lerp = THREE.MathUtils.lerp;

/** Thin painted strips follow the bevels instead of extruding additional solids. */
function finBand(frame: AirframeDefinition, x: number, low: number, high: number) {
  const [a, b, c, d] = frame.fin;
  return [-1, 1].map(side => vehicleSurface(1, finProfile.length - 1, (u, v) => {
    const t = lerp(low, high, u);
    const [chord, width] = finProfile[Math.round(v * (finProfile.length - 1))];
    const z = lerp(lerp(a[0], b[0], t), lerp(d[0], c[0], t), chord);
    return [...airframeFinPoint(frame, x, z, t * b[1], side * (width * finHalfWidth(t) + 0.003))];
  }, side < 0));
}

export function airframeLivery(frame: FlightFrame, index: number) {
  return index === 0 || frame.id === 'cloud' ? frame.finish : LIVERIES[index];
}

/** Six material batches; movable wings reuse their existing position/normal buffers. */
export function buildFighterJet(frame: FlightFrame, color: THREE.ColorRepresentation, accent: THREE.ColorRepresentation, ghostMaterial?: THREE.Material) {
  if (frame.nozzle === 'none') return buildMagicRide(frame, color, accent, ghostMaterial);
  if ('deck' in frame) return buildSkyboard(color, accent, ghostMaterial);
  const group = new THREE.Group(); group.name = 'fighter-airframe'; group.userData.airframeId = frame.id;
  const paint = ghostMaterial ?? new THREE.MeshStandardMaterial({ color, vertexColors: true, metalness: frame.id === 'lancer' ? 0.55 : 0.25, roughness: 0.51 });
  const trim = ghostMaterial ?? new THREE.MeshStandardMaterial({ color: '#182733', metalness: 0.25, roughness: 0.68 });
  const metal = ghostMaterial ?? new THREE.MeshStandardMaterial({ color: '#9baab4', metalness: 0.78, roughness: 0.38, vertexColors: true });
  const canopy = ghostMaterial ?? new THREE.MeshPhysicalMaterial({ color: frame.finish.glass, metalness: 0.32,
    roughness: 0.14, clearcoat: 1, vertexColors: true, transparent: true, opacity: 0.47, depthWrite: false });
  const marking = ghostMaterial ?? new THREE.MeshStandardMaterial({ color: accent, metalness: 0.3, roughness: 0.4 });
  const parts: THREE.BufferGeometry[] = [], fittings: THREE.BufferGeometry[] = [], metals: THREE.BufferGeometry[] = [];
  const stripes: THREE.BufferGeometry[] = [], navigation: THREE.BufferGeometry[] = [];
  sculptedBody(frame, parts, fittings, metals);

  for (const surface of airframeSurfaces(frame)) for (const side of [-1, 1]) {
    const moving = (geometry: THREE.BufferGeometry) => {
      if (surface.kind === 'wing' && frame.sweep) geometry.userData.wingSide = side;
      return geometry;
    };
    parts.push(moving(wingPart(frame.id, surface.kind, side)));
    if (surface.kind === 'strake') continue;
    wingPanels(frame, surface, side, parts, fittings, stripes);
    if (surface.kind === 'wing') {
      const [x, y, z] = airframeSurfacePoint(surface, 0.975, 0.6);
      navigation.push(moving(tintGeometry(new THREE.IcosahedronGeometry(0.048, 0)
        .translate(side * x, y, z), side < 0 ? '#ff594a' : '#80efb5')));
    }
  }
  if (frame.sweep) for (const side of [-1, 1]) metals.push(new THREE.CircleGeometry(0.16, 12).rotateX(-Math.PI / 2)
    .translate(side * frame.sweep.pivotX, 0.505, frame.sweep.pivotZ));
  for (const x of frame.finX) {
    finNumber(frame, x, frame.finish.number, stripes);
    parts.push(jetPart(frame.id, 'root').rotateZ(-Math.sign(x) * frame.cant).translate(x, 0.6, 0));
    const darkTail = frame.sweep || frame.id === 'nomad' || frame.id === 'thunder';
    (darkTail ? fittings : parts).push(jetPart(frame.id, 'fin').rotateZ(-Math.sign(x) * frame.cant).translate(x, 0.6, 0));
    fittings.push(...finBand(frame, x, 0.92, 1));
    stripes.push(...finBand(frame, x, frame.sweep ? 0.76 : 0.81, 0.87));
    if (frame.sweep) stripes.push(...finBand(frame, x, 0.17, 0.21));
    const [a, b, c, d] = frame.fin;
    for (const side of [-1, 1]) {
      const hinge = [0.12, 0.86].map(t => airframeFinPoint(frame, x, lerp(lerp(a[0], b[0], t), lerp(d[0], c[0], t), 0.772), b[1] * t, side * finHalfWidth(t)));
      fittings.push(tube(hinge, 0.01, 1));
    }
  }
  const coldCore = new THREE.Color('#402021');
  const lightCount = navigation.reduce((count, part) => count + part.getAttribute('position').count, 0);
  for (const x of frame.engineX) {
    const k = frame.engineScale, l = frame.length;
    if (frame.nozzle === 'rectangular') {
      const w = 0.36 * k, h = 0.22 * k;
      navigation.push(tintGeometry(new THREE.PlaneGeometry(w * 1.3, h * 0.38).translate(x, 0.36, 3.03 * l), coldCore));
      const collar = (inside: boolean) => flatNozzle(inside).scale(k, k, l).translate(x, 0.36, 0);
      metals.push(tintGeometry(collar(false), '#817e79'));
      fittings.push(collar(true));
      for (let i = -2; i <= 2; i++) {
        const plate = vehicleSurface(1, 1, (u, v) => [
          x + (i + (v - 0.5) * 0.89) * lerp(0.115, 0.11, u) * k,
          0.36 + lerp(0.219, 0.186, u) * k, lerp(2.91, 3.39, u) * l,
        ]);
        metals.push(tintGeometry(plate, i % 2 ? '#a79483' : '#aaa79f'));
      }
      continue;
    }
    navigation.push(tintGeometry(new THREE.RingGeometry(0.095 * k, 0.188 * k, 20).translate(x, 0.36, 3.15 * l), coldCore));
    const sleeve = new THREE.LatheGeometry(AIRFRAME_NOZZLE_PROFILE.map(([r, z]) => new THREE.Vector2(r * k, z * l)), 20)
      .rotateX(Math.PI / 2).translate(x, 0.36, 0);
    const finish = tintGeometry(sleeve, '#ffffff').getAttribute('color');
    for (let i = 0; i < finish.count; i++) {
      const row = i % AIRFRAME_NOZZLE_PROFILE.length;
      if (row === 5) finish.setXYZ(i, 0.065, 0.083, 0.11);
      else if (row < 3) finish.setXYZ(i, 0.32, 0.38, 0.46);
    }
    metals.push(sleeve);
    fittings.push(new THREE.CircleGeometry(0.235 * k, 20).translate(x, 0.36, 3.13 * l));
    metals.push(tintGeometry(new THREE.ConeGeometry(0.075 * k, 0.15 * l, 12).rotateX(Math.PI / 2).translate(x, 0.36, 3.225 * l), '#b69b7c'));
    metals.push(tintGeometry(new THREE.TorusGeometry(0.205 * k, 0.012 * k, 3, 14).translate(x, 0.36, 3.17 * l), '#776e64'));
    for (let vane = 0; vane < 8; vane++) metals.push(tintGeometry(new THREE.BoxGeometry(0.025 * k, 0.12 * k, 0.018 * l).rotateY(0.35)
      .translate(0, 0.135 * k, 3.18 * l).rotateZ(vane / 8 * Math.PI * 2).translate(x, 0.36, 0), '#8d8273'));
    for (let panel = 0; panel < 20; panel++) metals.push(tintGeometry(vehicleSurface(1, 1, (u, v) => {
      const radius = lerp(0.365, 0.304, u) * k; const angle = (panel + 0.04 + v * 0.92) / 20 * Math.PI * 2;
      return [x + Math.cos(angle) * radius, 0.36 + Math.sin(angle) * radius, (2.9 + u * 0.55) * l];
    }, true), panel % 2 ? '#85817e' : '#afa8a1'));
  }
  const c = frame.canopy;
  cockpit(frame, fittings, metals);
  fittings.push(tube(Array.from({ length: 25 }, (_, i): AirframePoint => {
    const a = i / 24 * Math.PI * 2; return [Math.cos(a) * (c.width + 0.006), 0.94, c.z + Math.sin(a) * (c.length + 0.005)];
  }), 0.018, 24));
  const bows = canopyBows(frame);
  for (const t of bows) fittings.push(tube(Array.from({ length: 13 }, (_, i): AirframePoint => {
    const a = i / 12 * Math.PI; const r = Math.sqrt(1 - t * t);
    return [Math.cos(a) * (c.width + 0.006) * r, 0.94 + Math.sin(a) * (c.height + 0.007) * canopyRise(t), c.z + t * c.length];
  }), 0.019, 12));
  if (!c.frameless) metals.push(tube(Array.from({ length: 13 }, (_, i): AirframePoint => {
    const t = bows[0] + i / 12 * (bows.at(-1)! - bows[0]); return [0, 0.94 + (c.height + 0.007) * canopyRise(t), c.z + t * c.length];
  }), 0.009, 12));
  // The lower fairing closes the gap under the cockpit, with no buried glass hemisphere.
  parts.push(blenderPart('saddle').scale(c.width, 0.42, c.length).translate(0, 0.94, c.z));
  const glass = blenderPart(frame.faceted && !c.frameless ? 'stealth' : 'glass').scale(c.width, c.height, c.length).translate(0, 0.94, c.z);
  glass.deleteAttribute('uv');
  if (ghostMaterial) glass.deleteAttribute('normal');
  else {
    const glaze = glass.getAttribute('position');
    const tones = new THREE.BufferAttribute(new Float32Array(glaze.count * 3), 3);
    for (let i = 0; i < glaze.count; i++) {
      const t = (glaze.getY(i) - 0.94) / c.height;
      const reflection = Math.max(0, 1 - Math.abs(t - 0.72) * 3.5);
      tones.setXYZ(i, 0.06 + t * 0.34 + reflection * 0.51, 0.09 + t * 0.42 + reflection * 0.46, 0.14 + t * 0.58 + reflection * 0.43);
    }
    glass.setAttribute('color', tones);
  }
  const add = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; group.add(mesh);
  };
  type WingRange = { start: number; count: number; side: number };
  const movingBatches: { geometry: THREE.BufferGeometry; position: THREE.BufferAttribute; normal?: THREE.BufferAttribute;
    rest: Float32Array; ranges: WingRange[]; uploads: { start: number; count: number }[] }[] = [];
  const batch = (name: string, geometries: THREE.BufferGeometry[], material: THREE.Material) => {
    const ranges: WingRange[] = [];
    let start = 0, moving = 0;
    for (const geometry of geometries) {
      const count = geometry.getAttribute('position').count;
      const side = geometry.userData.wingSide;
      if (side) {
        const last = ranges.at(-1);
        if (last && last.side === side && last.start + last.count === start) last.count += count;
        else ranges.push({ start, count, side });
        moving += count;
      }
      start += count;
    }
    const geometry = merge(geometries, ghostMaterial ? 'silhouette' : 'solid'); add(name, geometry, material);
    if (!ranges.length) return geometry;
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const normal = geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;
    position.setUsage(THREE.DynamicDrawUsage); normal?.setUsage(THREE.DynamicDrawUsage);
    // The hinge rotates about Y. Store only original X/Z for moving vertices.
    const rest = new Float32Array(moving * (normal ? 4 : 2));
    const uploads: { start: number; count: number }[] = [];
    let cursor = 0;
    // Conservative bounds cover the complete hinge arc; camera culling stays valid during a sweep.
    let radius = 0;
    for (let i = 0; i < position.count; i++) radius = Math.max(radius, Math.hypot(position.getX(i), position.getY(i), position.getZ(i)));
    for (const range of ranges) {
      const last = uploads.at(-1);
      if (last && last.start + last.count === range.start * 3) last.count += range.count * 3;
      else uploads.push({ start: range.start * 3, count: range.count * 3 });
      const x = range.side * frame.sweep!.pivotX, z = frame.sweep!.pivotZ;
      const offset = Math.hypot(x, z);
      for (let i = range.start; i < range.start + range.count; i++) {
        rest[cursor++] = position.getX(i); rest[cursor++] = position.getZ(i);
        if (normal) { rest[cursor++] = normal.getX(i); rest[cursor++] = normal.getZ(i); }
        radius = Math.max(radius, Math.hypot(position.getX(i) - x, position.getY(i), position.getZ(i) - z) + offset);
      }
    }
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
    movingBatches.push({ geometry, position, normal, rest, ranges, uploads });
    return geometry;
  };
  batch('fighter-fuselage-wings-tail', parts, paint);
  batch('fighter-panel-lines-intakes', fittings, trim);
  batch('fighter-canopy-frame-nozzles', metals, metal);
  add('fighter-canopy', glass, canopy);
  batch('fighter-markings', stripes, marking);
  const lights = batch('fighter-navigation-lights', navigation, ghostMaterial ?? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  // Wing lights and recessed hot cores share one small colour buffer. Leave the tips untouched.
  const colors = lights.getAttribute('color') as THREE.BufferAttribute | undefined;
  colors?.setUsage(THREE.DynamicDrawUsage);
  const cores = { start: lightCount * 3, count: ((colors?.count ?? lightCount) - lightCount) * 3 };
  let lastHeat = 0;
  const setHeat = (speed: number) => {
    if (!colors) return;
    const heat = Math.round(THREE.MathUtils.smoothstep(speed, 0, 290) * 32) / 32;
    if (heat === lastHeat) return;
    lastHeat = heat;
    for (let i = lightCount; i < colors.count; i++) {
      colors.setXYZ(i, coldCore.r + 0.94 * heat, coldCore.g + 0.31 * heat * heat, coldCore.b + 0.045 * heat);
    }
    colors.updateRanges[0] = cores;
    colors.needsUpdate = true;
  };
  let lastSweep = airframeWingSweep(frame, 0); group.userData.wingSweep = lastSweep;
  const setSpeed = (speed: number) => {
    setHeat(speed);
    const sweep = airframeWingSweep(frame, speed);
    if (!frame.sweep || sweep === lastSweep) return;
    const left = airframeWingTransform(frame, speed, -1), right = airframeWingTransform(frame, speed, 1);
    for (const { geometry, position, normal, rest, ranges, uploads } of movingBatches) {
      let cursor = 0;
      for (const range of ranges) {
        const t = range.side < 0 ? left : right;
        for (let i = range.start; i < range.start + range.count; i++) {
          const x = rest[cursor++] - t.x, z = rest[cursor++] - t.z;
          position.setX(i, t.x + t.cos * x + t.sin * z);
          position.setZ(i, t.z - t.sin * x + t.cos * z);
          if (normal) {
            const nx = rest[cursor++], nz = rest[cursor++];
            normal.setX(i, t.cos * nx + t.sin * nz);
            normal.setZ(i, -t.sin * nx + t.cos * nz);
          }
        }
      }
      for (let i = 0; i < uploads.length; i++) {
        position.updateRanges[i] = uploads[i];
        if (normal) normal.updateRanges[i] = uploads[i];
      }
      position.needsUpdate = true;
      if (normal) normal.needsUpdate = true;
      geometry.boundingBox = null;
    }
    lastSweep = sweep; group.userData.wingSweep = sweep;
  };
  return { group, paint, marking, setSpeed };
}

export class FighterJet {
  readonly group = new THREE.Group();
  readonly vehicle: VehicleDefinition;
  readonly exhaust: ReturnType<typeof fighterExhaust>;
  private readonly airframe;
  private readonly frame: FlightFrame;
  private crashed = false;
  constructor(vehicle: VehicleDefinition, color?: THREE.ColorRepresentation, accent?: THREE.ColorRepresentation) {
    this.vehicle = getAircraft(vehicle.id); this.group.name = 'fighter-jet';
    const frame = this.frame = getAirframe(this.vehicle.id);
    const livery = airframeLivery(frame, 0);
    this.airframe = buildFighterJet(frame, color ?? livery.color, accent ?? livery.accent);
    this.exhaust = fighterExhaust(frame);
    this.group.add(this.airframe.group, this.exhaust.group);
  }
  setLivery(index: number) {
    const livery = airframeLivery(this.frame, index);
    if ('rider' in this.airframe) this.airframe.rider.setLivery(index);
    (this.airframe.paint as THREE.MeshStandardMaterial).color.set(this.crashed ? '#30312e' : livery.color);
    (this.airframe.marking as THREE.MeshStandardMaterial).color.set(this.crashed ? '#4c4439' : livery.accent);
  }
  setCrashed(crashed: boolean) {
    this.crashed = crashed;
    const lights = this.airframe.group.getObjectByName('fighter-navigation-lights');
    if (lights) lights.visible = !crashed;
    if (crashed) this.exhaust.reset();
  }
  update(speed: number, steering: number, driftAngle: number, brake: boolean, sliding: boolean, dt: number,
    tucking = false, pushing = false, pose?: LongboardPose, reduced = false) {
    if (!this.crashed) this.airframe.setSpeed(speed, steering, driftAngle, brake, sliding, dt, tucking, pushing, pose, reduced);
  }
}
