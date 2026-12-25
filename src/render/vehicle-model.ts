import type { RimStyle } from '../content/rims';
import { rimSpokes } from './rim-spokes';
import { finishDoors } from './door-finish';
import { shapeSideProfile } from './side-profile';
import { finishPaintNormals } from './finish-panels';
import { repairPanelSeams } from './panel-seams';
import { pressingPatches } from './bumper-patches';
import { blendReturns } from './bumper-surface';
import { AXLES, WHEEL_RADIUS, WHEEL_WIDTH_SCALE, halfTrack, archFlare } from '../content/wheel-layout';
export { WHEEL_RADIUS, halfTrack } from '../content/wheel-layout';
import { bindCalipers, markCaliper } from './caliper-color';
import * as THREE from 'three';
import { addRoadster, addVan, addPrototype, addRetroBody, addWagonBody, addRaidBody, raidTread } from './vehicle-variants';
import { addSportsRear } from './sports-rear';
import { addUtilityLighting } from './utility-lighting';
import { addRoadFascia } from './road-fascia';
import { shadeCarGlass } from './vehicle-glass';
import { pressUndertray } from './undertray';
import { lampSeat } from './lamp-geometry';
import { mapLampProfiles } from './lamp-profile';
import { applyDiffuser } from './vehicle-lamps';
import { coatPart, wheelSurface } from './wheel-material';
import { shadeTread, treadNormalMap } from './tyre-surface';
import { NOSE_JOINT, sportsBody, sportsSection, sportsWidth } from './sports-body';
import { classicBody, classicSection, classicWidth, smoothPanelTangents } from './classic-body';
import classicCabs from '../content/classic-cabs.json';
import cabSpecs from '../content/utility-cabs.json';
import hatches from '../content/hatchbacks.json';
import { blenderPart, classicCab, sportsNose, utilityCab, hatchback } from './blender-parts';
import type { VehicleDefinition } from '../content/vehicles';
import { fitting, tube, mergeVehicleGeometry as merge, tintGeometry, wheelProfile, vehicleSurface as surface } from './vehicle-geometry';

type Point = [number, number, number];
type Detail = 'player' | 'rival';

const FRONT = -2.16;
const REAR = 2.12;
// Both the static backing and the player's numbered face live inside the boot stamping.
export const REAR_PLATE: Point = [0, .77, REAR - .031];
const ARCH = 0.57;

const BODY_COLUMNS = 16;

/** Cancel the body's longitudinal stretch outside both steering and spin pivots. */
export function wheelLayout(vehicle: VehicleDefinition) {
  const scale = new THREE.Vector3(vehicle.scale[1] / vehicle.scale[0], 1, vehicle.scale[1] / vehicle.scale[2]);
  const centers = AXLES.flatMap(z => [-1, 1].map(side =>
    new THREE.Vector3(side * halfTrack(vehicle), WHEEL_RADIUS, z).divide(scale)));
  return { scale, centers };
}

const EXHAUST_Z = 2.238;
const rearBend = (x: number) => .178 * (x / 1.1) ** 4;
// All outlets sit below the belt and inside the flat part of the bumper.
// Share their final positions with the player, rival and ghost jets.
function outlet(x: number, y: number): Point {
  return [x, y, EXHAUST_Z - rearBend(x)];
}
export const CAR_EXHAUST_PORTS = [outlet(-.68,.445), outlet(.68,.445)] as const;
const roadsterPorts = [outlet(.349,.378), outlet(.483,.378)] as const;
export function carExhaustPorts(vehicle: VehicleDefinition) {
  return vehicle.body === 'roadster' ? roadsterPorts : CAR_EXHAUST_PORTS;
}

/** Tapered mirror housing with a recessed, oval rear face and a continuous rim. */
function wingMirror(side: number, low: boolean, detailed: boolean) {
  if (detailed) {
    const part = (name: 'mirror-cup' | 'mirror-edge' | 'mirror-glass' | 'mirror-cup-accent' | 'mirror-indicator') => blenderPart(name, side < 0)
      .scale(1, low ? .82 : 1, 1).translate(side * 1.085, 1.265, -.7);
    return { shell: part('mirror-cup'), rim: merge([part('mirror-edge'), part('mirror-cup-accent')]),
      lens: merge([tintGeometry(part('mirror-glass'), '#9ab5c6'), tintGeometry(part('mirror-indicator'), '#e1ebed')]) };
  }
  const columns = 8, height = low ? 0.061 : 0.076;
  const center: Point = [side * 1.085, 1.265, -0.7];
  const outline = (angle: number, radius: number, depth: number): Point => {
    const x = Math.cos(angle) * 0.149 * radius;
    return [center[0] + side * x, center[1] + Math.sin(angle) * height * radius,
      center[2] + depth - x * 0.16];
  };
  const shell = surface(2, columns, (u, v) => {
    const angle = u * Math.PI * 0.66;
    return outline(v * Math.PI * 2, Math.sin(angle), -0.145 * Math.cos(angle));
  }, side > 0);
  const edgeRadius = Math.sin(Math.PI * 0.66), edgeDepth = -0.145 * Math.cos(Math.PI * 0.66);
  const rim = surface(1, columns, (u, v) => outline(v * Math.PI * 2,
    THREE.MathUtils.lerp(edgeRadius, edgeRadius * 0.8, u), edgeDepth - u * 0.005), side > 0);
  const lens = surface(1, columns, (u, v) => outline(v * Math.PI * 2,
    edgeRadius * 0.8 * u, edgeDepth - 0.005 - (1 - u * u) * 0.006), side < 0);
  for (const geometry of [shell, lens]) {
    // Each patch starts at one pole: retain a fan, removing its zero-area triangles.
    geometry.setIndex(Array.from(geometry.index!.array).filter((_, i) => i >= columns * 6 || i % 6 >= 3));
    const normals = geometry.getAttribute('normal'), normal = new THREE.Vector3(), other = new THREE.Vector3();
    for (let i = 0; i <= columns; i++) normal.add(other.fromBufferAttribute(normals, i));
    normal.normalize();
    for (let i = 0; i <= columns; i++) normals.setXYZ(i, normal.x, normal.y, normal.z);
    // Keep the longitudinal UV seam out of the painted and reflective highlights.
    for (let start = columns + 1; start < normals.count; start += columns + 1) {
      normal.fromBufferAttribute(normals, start).add(other.fromBufferAttribute(normals, start + columns)).normalize();
      normals.setXYZ(start, normal.x, normal.y, normal.z); normals.setXYZ(start + columns, normal.x, normal.y, normal.z);
    }
  }
  return { shell, rim, lens };
}

/** Closed wing with a rounded nose, tapered trailing edge and slightly raised tips. */
function airfoil(width: number, chord: number, thickness: number, position: Point, detailed: boolean) {
  const columns = detailed ? 12 : 8;
  const point = (span: number, turn: number): Point => {
    const angle = turn * Math.PI * 2, depth = (1 - Math.cos(angle)) / 2;
    return [position[0] + span * width / 2,
      position[1] + Math.sin(angle) * thickness * (1 - depth * 0.65) / 2 + chord * depth * 0.1 + 0.018 * span ** 4,
      position[2] + (depth - 0.5) * chord];
  };
  const skin = surface(detailed ? 6 : 1, columns, (u, v) => point(u * 2 - 1, v), true);
  const normals = skin.getAttribute('normal'), normal = new THREE.Vector3(), other = new THREE.Vector3();
  for (let start = 0; start < normals.count; start += columns + 1) {
    normal.fromBufferAttribute(normals, start).add(other.fromBufferAttribute(normals, start + columns)).normalize();
    normals.setXYZ(start, normal.x, normal.y, normal.z); normals.setXYZ(start + columns, normal.x, normal.y, normal.z);
  }
  const patches = [skin];
  for (const side of [-1, 1]) {
    // A single centre vertex avoids collapsed quads and zero normals on the end caps.
    const vertices = [position[0] + side * width / 2, position[1] + chord * 0.05 + 0.018, position[2]];
    const indices: number[] = [];
    for (let i = 0; i < columns; i++) {
      vertices.push(...point(side, i / columns));
      const a = i + 1, b = (i + 1) % columns + 1;
      indices.push(0, side > 0 ? a : b, side > 0 ? b : a);
    }
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    cap.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((columns + 1) * 2), 2));
    cap.setIndex(indices);
    cap.computeVertexNormals();
    patches.push(cap);
  }
  return merge(patches);
}

function hatchModel({ id }: VehicleDefinition) {
  return id === 'swift' || id === 'falcon' || id === 'coast' ? id : null;
}

function profile(z: number, vehicle: VehicleDefinition) {
  const flare = Math.max(...AXLES.map(axle => Math.exp(-(((z - axle) / 0.48) ** 2))));
  const end = THREE.MathUtils.smoothstep(Math.abs(z), 1.63, 2.17);
  const flareWidth = archFlare(vehicle, z > 0);
  const edge = THREE.MathUtils.smoothstep(z < 0 ? FRONT - z : z - REAR, -0.112, 0);
  const hatch = hatchModel(vehicle);
  if (hatch) {
    // A rising beltline flows out of a short, rounded nose on the small
    // hatch. The estate has a longer, lower hood. Square the rally arches.
    const rally = hatch === 'falcon', compact = hatch === 'swift';
    const rise = THREE.MathUtils.smoothstep(z,-2.145,compact ? -1.21 : rally ? -1.04 : -.82);
    const hip = THREE.MathUtils.smoothstep(z,-.66,1.36);
    const tail = THREE.MathUtils.smoothstep(z,1.51,2.1);
    const breadth = rally ? 1-(1-flare)**3 : flare;
    const top = (compact ? 1.021 : rally ? 1.057 : 1.032) + rise*(compact ? .125 : rally ? .077 : .079)
      + hip*(rally ? .097 : compact ? .069 : .061) + flare*(rally ? .047 : .022) - tail*(rally ? .164 : compact ? .153 : .111);
    return { width: 1.005 + flareWidth*breadth - end*.053 - edge*.026, top };
  }
  const truck = vehicle.body === 'truck', suv = vehicle.body === 'suv', van = vehicle.body === 'van';
  if (vehicle.body === 'raid') {
    // Long, nearly horizontal shoulders over the flared desert tyres.
    // Tuck both ends back into the existing lamp and bumper sections.
    const axle = AXLES[z < 0 ? 0 : 1];
    const flare = 1-THREE.MathUtils.smoothstep(Math.abs(z-axle),.092,.802);
    const hood = THREE.MathUtils.smoothstep(-z,1.127,2.16);
    const tail = THREE.MathUtils.smoothstep(z,1.532,2.12);
    return { width: 1.012 + flare*flareWidth - end*.079,
      top: 1.227+.008*z-.148*hood-.166*tail };
  }
  if (truck || suv || van) {
    // The forward-control van has a short sloping cowl. Leave more depth
    // above the tyres of the pickup and SUV, fading out at the tail lamps.
    const rise = THREE.MathUtils.smoothstep(z,-2.15,van ? -1.63 : -1.32);
    const tail = THREE.MathUtils.smoothstep(z,1.63,2.12);
    const lift = truck ? .166 : van ? .129 : .131;
    const width = 1.017 + flare*(van ? .045 : .094) - end*(van && z>0 ? .013 : .041) - edge*.018;
    return { width, top: 1.085 + lift*rise + flare*(van ? .015 : .031) - tail*lift*.91 - edge*.012 };
  }
  return { width: 1.005 + flare * flareWidth - end * .053 - edge * .026,
    top: 1.13 + flare * .055 - end * .055 - edge * .017 };
}

export function sportsNoseJoint(vehicle: VehicleDefinition) {
  return section(NOSE_JOINT, vehicle).slice(BODY_COLUMNS / 2);
}

// Match the lower two rails of the Blender bumper to the start of the
// wheel opening. The generic rocker tuck used to pull both rails inward
// just at the joint, leaving a V in plan view on VORTEX and PULSE.
function blendSportsBumper(nose: THREE.BufferGeometry, shell: THREE.BufferGeometry, mirror: boolean) {
  const {position:p, normal:n} = nose.attributes;
  const skin = shell.attributes.position, shading = shell.attributes.normal;
  // Low-detail stand-ins can have a different wheelbase and no gap here.
  if (skin.getZ(BODY_COLUMNS+1)<=NOSE_JOINT) return;
  const side = mirror ? -1 : 1;
  const normal = new THREE.Vector3();
  for (const rail of [0,1]) {
    const joint = mirror ? rail : BODY_COLUMNS-rail;
    const lip = joint+BODY_COLUMNS+1;
    const points: number[] = [];
    let anchor = -1;
    for (let i=0; i<p.count; i++) {
      const y = p.getY(i), z = p.getZ(i);
      if (side*p.getX(i)<.94 || y>.41 || (y>.30 ? 1 : 0)!==rail || z< -2.04) continue;
      if (z>=-1.97) points.push(i);
      else if (anchor<0 || z>p.getZ(anchor)) anchor = i;
    }
    if (anchor<0) continue;
    const z0 = p.getZ(anchor), run = skin.getZ(lip)-z0;
    const x0 = p.getX(anchor), spread = skin.getX(lip)-x0;
    // A shallow quadratic eases into the arch without overshooting it.
    for (const i of points) {
      const t = (p.getZ(i)-z0)/run;
      const x = x0+spread*t*(1.34-.34*t);
      const slope = spread*(1.34-.68*t)/run;
      normal.set(side, -.055*(1-t), -side*slope).normalize();
      p.setX(i,x);
      n.setXYZ(i,normal.x,normal.y,normal.z);
      if (Math.abs(p.getZ(i)-NOSE_JOINT)<1e-5) {
        skin.setX(joint,x);
        shading.setXYZ(joint,normal.x,normal.y,normal.z);
      }
    }
  }
}

function archStretch(vehicle: VehicleDefinition) {
  return vehicle.scale[1] / vehicle.scale[2];
}

function section(z: number, vehicle: VehicleDefinition): Point[] {
  const dz = Math.min(...AXLES.map(axle => Math.abs(z - axle))) / archStretch(vehicle);
  const sport = sportsBody(vehicle);
  const clearance = vehicle.body === 'truck' || vehicle.body === 'suv' || vehicle.body === 'raid' ? 0.385 : sport ? 0.258 : 0.304;
  const bottom = dz < ARCH ? 0.4 + Math.sqrt(ARCH ** 2 - dz ** 2) : clearance;
  const tuck = THREE.MathUtils.smoothstep(dz, ARCH, ARCH + 0.16);
  if (classicBody(vehicle)) return classicSection(z,vehicle,bottom,tuck);
  if (sport) {
    const right = sportsSection(z, vehicle, bottom, tuck);
    return [...right.slice(1).reverse().map(([x,y,z]): Point => [-x,y,z]), ...right];
  }
  const { width: w, top } = profile(z, vehicle);
  const tall = vehicle.body === 'raid' || vehicle.body === 'suv' || vehicle.body === 'van' || vehicle.body === 'truck';
  const hatchId = hatchModel(vehicle);
  const shoulder = top - (hatchId ? .051 : .06);
  let waist = (tall ? .018 : .046) * (1 - Math.max(...AXLES.map(axle => Math.exp(-(((z - axle) / .52) ** 2)))));
  // At the forward arch the lower two rails have already opened out to
  // full width. Carry the middle rail out with them up to the lamp brow.
  if (hatchId && z < AXLES[0]) waist *= tuck;
  // Carry the arch highlight into a distinct rear shoulder. On hatches
  // the lamp sits up high against the glass, on the GT the lid stays low.
  const hatch = vehicle.body === 'hatch' || vehicle.body === 'wagon';
  const haunch = THREE.MathUtils.smoothstep(z, 1.42, 2.08) * (hatch ? .09 : .019);
  // Keep the surface used by the flush handles and race numbers in sync
  // with the pressed shoulder and the undercut above the rocker.
  const door = 1 - THREE.MathUtils.smoothstep(Math.abs(z), .52, .97);
  const half: Point[] = [[-w + (0.086 + .034*door) * tuck, bottom, z],
    [-w + (0.048 + .027*door) * tuck, THREE.MathUtils.lerp(bottom, shoulder, 0.19), z],
    [-w + waist + .014*door, THREE.MathUtils.lerp(bottom, shoulder, 0.61 + .056*z*door), z],
    [-w, shoulder - 0.023 + haunch*.67, z], [-w + 0.021, shoulder + 0.023 + haunch, z],
    [-w * 0.84, top + 0.036 + haunch*.8, z], [-w * 0.69, top + 0.018 + haunch*.57, z],
    [-w * 0.56, top + 0.009 + haunch*.54, z], [0, top + 0.04 + haunch*.53, z]];
  // The leading edge is a single crown. Keep the deeper power bulges over
  // the front wheels, blending them out before the lamp brow begins.
  const noseBlend = THREE.MathUtils.smoothstep(-z, 1.39, 2.01);
  const brow = top + .044;
  for (let i = 5; i <= 8; i++) {
    const t = half[i][0] / w;
    half[i][1] = THREE.MathUtils.lerp(half[i][1], brow - .033*t*t - .022*t**8, noseBlend);
  }
  // Carry a single convex transverse section from the rear glass to the
  // boot edge. Keep the wheel arch flare in the side panel below the lid.
  const blend = THREE.MathUtils.smoothstep(z, 1.07, 1.64);
  const lid = top + .053 + haunch * .77;
  for (let i = 5; i <= 8; i++) {
    const t = half[i][0] / w;
    half[i][1] = THREE.MathUtils.lerp(half[i][1], lid - .042 * t ** 2 - .016 * t ** 8, blend);
  }
  if (hatchId) {
    // Bring the wing out to the lip, fading into the door and nose.
    const flare = .011 * THREE.MathUtils.smoothstep(-z, .79, 1.20)
      * (1 - THREE.MathUtils.smoothstep(-z, 1.71, 1.98));
    for (let i = 0; i <= 3; i++) half[i][0] -= flare;
    half[4][0] -= .7 * flare;
    // Pull the hood between the front fenders, leaving a broad top shelf
    // on the rally arches. Roll the door skin back in under the shoulder.
    const rally = hatchId === 'falcon';
    const hood = THREE.MathUtils.smoothstep(-z,.66,1.21) * (1-noseBlend);
    const crease = (1-blend)*(1-noseBlend);
    half[2][0] -= door*(rally ? .017 : .031);
    half[3][0] += .009*door;
    half[4][0] += (.014+.028*door)*crease;
    half[5][0] -= (rally ? .07 : .034)*crease;
    half[5][1] += hood*(rally ? .035 : .007);
    half[6][1] -= hood*(rally ? .042 : .021);
    half[7][1] -= hood*(rally ? .037 : .02);
    half[8][1] -= hood*(rally ? .047 : .03);
  }
  if (vehicle.body === 'raid') {
    // The two rails straddle a low radiator well. Fold them down at the
    // tail so the shoulder and the light panel share the same boundary.
    const well = THREE.MathUtils.smoothstep(z,.554,.697)*(1-THREE.MathUtils.smoothstep(z,1.742,1.99));
    const hood = THREE.MathUtils.smoothstep(-z,.87,1.37)*(1-noseBlend);
    half[5][0] = THREE.MathUtils.lerp(half[5][0],-.811,well);
    half[5][1] = THREE.MathUtils.lerp(half[5][1]+.012*hood,top+.036,well);
    half[6][0] = THREE.MathUtils.lerp(half[6][0],-.684,well);
    half[6][1] = THREE.MathUtils.lerp(half[6][1]-.041*hood,top+.004,well);
    half[7][1] = THREE.MathUtils.lerp(half[7][1]-.036*hood,.947,well);
    half[8][1] = THREE.MathUtils.lerp(half[8][1]-.047*hood,.946,well);
  }
  if (vehicle.body === 'truck' && z >= .522 && z <= 2.034) {
    // Fold the rail and the inside return from the same station as the
    // outer quarter. Keep a raised tub over each tyre, with a low centre.
    const tub = THREE.MathUtils.smoothstep(.536-Math.abs(z-AXLES[1]),0,.245);
    half[4] = [-w+.019,1.329,z];
    half[5] = [-.853,1.356,z];
    half[6] = [-.811,.811+.246*tub,z];
    half[7] = [-.612,.784+.018*tub,z];
    half[8] = [0,.782,z];
  }
  return [...half, ...half.slice(0, -1).reverse().map(([x, y, depth]): Point => [-x, y, depth])];
}

/** Concentrate samples at the arch tangencies, where uniform spacing leaves open wedges. */
function bodyRows(vehicle: VehicleDefinition, detailed: boolean) {
  const sport = sportsBody(vehicle);
  const rows = sport ? [NOSE_JOINT] : detailed ? [FRONT, FRONT + 0.028] : [FRONT];
  const run = (end: number, count: number) => {
    const start = rows[rows.length - 1];
    for (let i = 1; i <= count; i++) rows.push(THREE.MathUtils.lerp(start, end, i / count));
  };
  const radius = ARCH * archStretch(vehicle);
  const steps = detailed ? 20 : 8;
  for (const axle of AXLES) {
    run(axle - radius - 0.006, axle < 0 ? (sport ? 1 : detailed ? 7 : 2) : (detailed ? 20 : 8));
    for (let i = 0; i <= steps; i++) rows.push(axle - Math.cos(i / steps * Math.PI) * (radius - 0.000001));
    rows.push(axle + radius + 0.006);
  }
  run(detailed ? REAR - 0.028 : REAR, detailed ? 11 : 2);
  if (detailed) rows.push(REAR);
  if (vehicle.body === 'truck') {
    // Vertical end walls separate the cargo floor from the cab and tailgate.
    return [...rows.filter(z => Math.abs(z-.522)>.034 && Math.abs(z-2.034)>.032),
      .517,.523,2.031,2.039].sort((a,b) => a-b);
  }
  return rows;
}

/** All decals and panel gaps sample the same cross-section as the sheet metal. */
function bonnetY(x: number, z: number, vehicle: VehicleDefinition) {
  const half = section(z, vehicle).slice(4, BODY_COLUMNS / 2 + 1); const target = -Math.abs(x);
  const index = Math.max(0, half.findIndex((p, i) => i < half.length - 1 && target >= p[0] && target <= half[i + 1][0]));
  const a = half[index], b = half[index + 1];
  return THREE.MathUtils.lerp(a[1], b[1], THREE.MathUtils.clamp((target - a[0]) / (b[0] - a[0]), 0, 1));
}

function sideWidth(edge: Point[], y: number) {
  const index = Math.max(0, edge.slice(0, 4).findIndex((p, i) => y >= p[1] && y <= edge[i + 1][1]));
  const a = edge[index], b = edge[index + 1];
  return -THREE.MathUtils.lerp(a[0], b[0], THREE.MathUtils.clamp((y - a[1]) / (b[1] - a[1]), 0, 1));
}

function sidePoint(y: number, z: number, side: number, vehicle: VehicleDefinition, offset = 0.006): Point {
  const x = sideWidth(section(z, vehicle),y);
  return [side * (x + offset), y, z];
}

export function buildDoorDecalGeometry(vehicle: VehicleDefinition, side: number) {
  // UV X is horizontal from either side; the race number must never be mirrored.
  return surface(4, 8, (u, v) => sidePoint(0.735 + u * 0.27, -0.05 - side * (v - 0.5) * 0.54, side, vehicle), true);
}

function cap(points: Point[], shell: THREE.BufferGeometry, front: boolean, detailed: boolean, returns: BumperReturns | undefined) {
  // Follow the exact perimeter, sharing the final crown instead of collapsing a row to a point.
  const columns = detailed ? 16 : 6;
  const stations = points.slice(0,5);
  const pressed = !front && detailed;
  if (pressed) {
    // Insert rows along existing edges without changing the shared perimeter.
    for (const y of [.661,.688,.852,.887]) {
      const i = stations.findIndex(p => p[1] >= y);
      const [x0,y0] = stations[i-1], [x1,y1] = stations[i];
      if (Math.min(y-y0,y1-y) > .002)
        stations.splice(i,0,[THREE.MathUtils.lerp(x0,x1,(y-y0)/(y1-y0)),y,REAR]);
    }
  }
  const positions: number[] = [], indices: number[] = [];
  const vertex = ([x, y, z]: Point) => { positions.push(x, y, z); return positions.length / 3 - 1; };
  const triangle = (a: number, b: number, c: number) => indices.push(a, front ? b : c, front ? c : b);
  let previous: number[] = [];
  for (const [i,[x,y,z]] of stations.entries()) {
    const row = Array.from({ length: columns + 1 }, (_, j) => {
      const t = Math.abs(j - columns/2);
      if (!pressed) {
        // Redistribute the flat centre's samples towards the lamp returns.
        const u = detailed ? [0,.19,.36,.52,.65,.76,.85,.93,1][t] : t/3;
        return vertex([Math.sign(columns/2-j)*x*u, y, z]);
      }
      const flare = THREE.MathUtils.smoothstep(y, .68, .86);
      const span = [0,.145,.27,.309 + .036*flare,.388 + .069*flare,.55,.692,.798,-x][t];
      const depth = t <= 2 ? .055 : t === 3 ? .043 : 0;
      const pocket = THREE.MathUtils.smoothstep(y,.661,.688) * (1-THREE.MathUtils.smoothstep(y,.852,.887));
      return vertex([Math.sign(j-columns/2)*span, y, z - pocket*depth]);
    });
    if (i) for (let j = 0; j < columns; j++) {
      // Mirror the diagonal too. A single diagonal direction makes the
      // two compound corners reflect light at different heights.
      if (j < columns/2) {
        triangle(previous[j], row[j], previous[j + 1]);
        triangle(row[j], row[j + 1], previous[j + 1]);
      } else {
        triangle(previous[j], row[j], row[j+1]);
        triangle(previous[j], row[j+1], previous[j+1]);
      }
    }
    previous = row;
  }
  const crown = points.slice(5, -5).map(vertex);
  // A zipper triangulation follows the two different horizontal spacings.
  let i = 0, j = 0;
  while (i < columns || j < crown.length - 1) {
    if (j === crown.length - 1 || (i < columns && positions[previous[i + 1] * 3] < positions[crown[j + 1] * 3])) {
      triangle(previous[i], crown[j], previous[i + 1]); i++;
    } else { triangle(previous[i], crown[j], crown[j + 1]); j++; }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  // Wrap paint highlights over the upper and lateral edges of the bumper.
  const normals = geometry.getAttribute('normal');
  for (let k = 0; k < normals.count; k++) {
    const x = positions[k * 3];
    if (pressed && Math.abs(x) < .55 && k < crown[0]) {
      // The concave stamping meets a flat tailgate. Area-weighted triangle
      // normals used to pull an asymmetric reflection across the entire boot.
      const y = positions[k * 3 + 1];
      const bevel = Math.max(0, 1 - Math.abs(Math.abs(x) - .327) / .088);
      const lip = THREE.MathUtils.smoothstep(.48 - Math.abs(x), 0, .21);
      const nx = -Math.sign(x) * .39 * bevel * THREE.MathUtils.smoothstep(y,.65,.707)
        * (1 - THREE.MathUtils.smoothstep(y,.83,.90));
      const ny = .47 * lip * (Math.exp(-(((y - .676) / .022) ** 2)) - Math.exp(-(((y - .87) / .024) ** 2)));
      normals.setXYZ(k, nx, ny, Math.sqrt(1 - nx * nx - ny * ny));
      continue;
    }
    const nx = Math.sign(x) * THREE.MathUtils.smoothstep(Math.abs(x), 0.78, 0.94) * 0.60;
    const ny = k >= crown[0] ? 0.64 : 0;
    normals.setXYZ(k, nx, ny, (front ? -1 : 1) * Math.sqrt(1 - nx * nx - ny * ny));
  }
  roundEnds(geometry, returns);
  // The pressing and the shell share a single rolled perimeter. Project
  // extra plate-pocket rows onto the finished edge, not the flat blank:
  // interpolating before the nonlinear bend opens a slit at each T-joint.
  const skin = shell.attributes.position, shading = shell.attributes.normal;
  const p = geometry.attributes.position;
  const start = front ? 0 : skin.count-points.length;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let j=0; j<points.length; j++) {
    const side = Math.min(j,BODY_COLUMNS-j);
    const slot = side<5 ? stations.indexOf(points[side])*(columns+1)+(j>8 ? columns : 0) : crown[j-5];
    const i = start+j;
    a.fromBufferAttribute(skin,i);
    p.setXYZ(slot,a.x,a.y,a.z);
    a.fromBufferAttribute(shading,i).add(b.fromBufferAttribute(normals,slot)).normalize();
    shading.setXYZ(i,a.x,a.y,a.z);
    normals.setXYZ(slot,a.x,a.y,a.z);
  }
  for (const [row,station] of stations.entries()) {
    if (points.includes(station)) continue;
    const j = points.findIndex(point => point[1]>station[1]);
    const t = (station[1]-points[j-1][1])/(points[j][1]-points[j-1][1]);
    for (const right of [false,true]) {
      const slot = row*(columns+1)+(right ? columns : 0);
      const i = start+(right ? BODY_COLUMNS-j : j);
      const prev = i+(right ? 1 : -1);
      a.fromBufferAttribute(skin,prev).lerp(b.fromBufferAttribute(skin,i),t);
      p.setXYZ(slot,a.x,a.y,a.z);
      a.fromBufferAttribute(shading,prev).lerp(b.fromBufferAttribute(shading,i),t).normalize();
      normals.setXYZ(slot,a.x,a.y,a.z);
    }
  }
  return geometry;
}

function face(points: [number, number][], z: number, front = false) {
  // Vertical strips follow the curved bumper. A single large triangle cuts
  // through the bowed body and makes the grille/lights disappear in patches.
  const clip = (polygon: [number, number][], edge: number, keepRight: boolean, axis = 0) => {
    const result: [number, number][] = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length];
      const insideA = keepRight ? a[axis] >= edge : a[axis] <= edge;
      const insideB = keepRight ? b[axis] >= edge : b[axis] <= edge;
      if (insideA) result.push(a);
      if (insideA !== insideB) {
        const t = (edge - a[axis]) / (b[axis] - a[axis]);
        result.push(axis === 0 ? [edge, THREE.MathUtils.lerp(a[1], b[1], t)]
          : [THREE.MathUtils.lerp(a[0], b[0], t), edge]);
      }
    }
    return result;
  };
  const min = Math.min(...points.map(p => p[0])), max = Math.max(...points.map(p => p[0]));
  const strips = Math.ceil((max - min) / 0.085); const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < strips; i++) {
    const polygon = clip(clip(points, THREE.MathUtils.lerp(min, max, i / strips), true), THREE.MathUtils.lerp(min, max, (i + 1) / strips), false);
    // Tall intakes also need a horizontal break at the foremost point of the nose.
    const rows = front && polygon.some(p => p[1] < .56) && polygon.some(p => p[1] > .81)
      ? [clip(polygon, .69, false, 1), clip(polygon, .69, true, 1)] : [polygon];
    for (const row of rows) {
      if (row.length < 3) continue;
      const shape = new THREE.Shape(row.map(([x, y]) => new THREE.Vector2(front ? -x : x, y)));
      const geometry = new THREE.ShapeGeometry(shape);
      if (front) geometry.rotateY(Math.PI);
      parts.push(geometry.translate(0, 0, z));
    }
  }
  return merge(parts);
}

// Listed shells get the progressive nose roll. The two values add lateral
// allowance on each wing in the unscaled body frame (metres).
type BumperReturns = readonly [front: number, rear: number];
const bumperReturns: Partial<Record<string, BumperReturns>> = {
  swift: [.017, 0], falcon: [.003, 0], thunder: [.017, 0],
  neon: [.011, .008], vortex: [0, .008], pulse: [0, .011],
  nomad: [0, 0], coast: [0, 0],
};

/** Wrap the nose and tail around the corners, including lights and bumper fittings. */
function roundEnds(geometry: THREE.BufferGeometry, returns: BumperReturns | undefined) {
  const positions = geometry.getAttribute('position'); const normals = geometry.getAttribute('normal');
  const normal = new THREE.Vector3();
  const span = 0.34;
  const entry = .5, exit = .06, rate = 1 / (1 - (entry+exit)/2);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i); const z = positions.getZ(i);
    const t = THREE.MathUtils.clamp((Math.abs(z) - (2.16 - span)) / span, 0, 1);
    if (t === 0) continue;
    // Integrate a smooth ramp, a constant turn and a short runout. A
    // symmetric ease compresses the middle rows hardest and then releases
    // them under the lens, putting a reverse curve in the bumper flank.
    let ease = t*t*(3-2*t), derivative = 6*t*(1-t);
    if (z < 0 && returns) {
      const u = Math.min(1, t/entry, (1-t)/exit);
      const ramp = u*u*u*(1-.5*u);
      if (t < entry) ease = rate*entry*ramp;
      else if (t > 1-exit) ease = 1-rate*exit*ramp;
      else ease = rate*(t-entry/2);
      derivative = rate*u*u*(3-2*u);
    }
    const y = positions.getY(i);
    // Use a planar radiator seat and a tangent return beyond the grille.
    // The hood and chin turn independently, leaving the light shelf level.
    const hood = z < 0 ? y - THREE.MathUtils.clamp(y, .43, .86) : Math.max(0, y - .86);
    const rake = z < 0 ? .79 : .57;
    const corner = z > 0 ? Math.max(0, x * x - .55) : Math.max(0, Math.abs(x) - .568);
    const across = z < 0 ? 1.14 * corner ** 2 : rearBend(x) + corner ** 2 * .38;
    const slope = z < 0 ? 2.28 * Math.sign(x) * corner : .712 * x ** 3 / 1.1 ** 4 + 1.52 * x * corner;
    const offset = across + rake * hood ** 2;
    // The bounded offset times the peak rate stays below span, so each
    // row remains ahead of the next one even at the outermost corner.
    const roll = z < 0 ? .106 : .045;
    const falloff = Math.exp(-Math.max(0, offset - 0.11) / roll);
    const bend = Math.min(0.11, offset) + roll * (1 - falloff);
    const rolled = z - Math.sign(z) * ease * bend;
    positions.setZ(i, rolled);
    // Inverse-transpose of the bend preserves the original smooth vertex normals.
    const dx = -Math.sign(z) * ease * falloff * slope;
    const dy = -Math.sign(z) * ease * falloff * 2 * rake * hood;
    const dz = 1 - bend * derivative / span;
    normal.fromBufferAttribute(normals, i);
    normal.set(normal.x - dx / dz * normal.z, normal.y - dy / dz * normal.z, normal.z / dz).normalize();
    // Ease the lower shoulder out into the wing. Work in finished space
    // so the same return is shared by the shell and bumper fittings.
    const height = returns?.[z<0 ? 0 : 1];
    const a = (Math.abs(rolled)-1.952)/.13;
    const b = THREE.MathUtils.clamp((Math.abs(x)-.79)/.12, 0, 1);
    if (height && Math.abs(a)<1 && b>0) {
      const k = 1-a*a, w = b*b*(3-2*b);
      positions.setX(i,x+Math.sign(x)*height*w*k*k*k);
      const sx = 1 + height*6*b*(1-b)*k*k*k/.12;
      const sz = -Math.sign(x*z)*height*w*6*a*k*k/.13;
      normal.set(normal.x/sx, normal.y, normal.z-sz*normal.x/sx).normalize();
    }
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return geometry;
}

export function createVehicleMaterials(color: THREE.ColorRepresentation, accent: THREE.ColorRepresentation, detail: Detail = 'player') {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.46, roughness: 0.235, vertexColors: detail === 'player',
      clearcoat: detail === 'player' ? 1 : 0.55, clearcoatRoughness: 0.118, envMapIntensity: 1.04 }),
    accent: new THREE.MeshStandardMaterial({ color: accent, roughness: 0.37, metalness: 0.22 }),
    trim: new THREE.MeshStandardMaterial({ color: '#101418', roughness: 0.48, metalness: 0.21 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#192d38', roughness: 0.115, metalness: 0.36,
      clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3, vertexColors: true }),
    alloy: new THREE.MeshStandardMaterial({ color: '#bec5cb', roughness: 0.255, metalness: 0.86, vertexColors: true }),
    rubber: new THREE.MeshStandardMaterial({ color: '#1d2022', roughness: 0.67, metalness: 0 }),
    light: new THREE.MeshStandardMaterial({ color: '#d9efff', roughness: 0.18, metalness: 0.35, emissive: '#b5d9ff', emissiveIntensity: 0.65 }),
    brake: new THREE.MeshStandardMaterial({ color: '#a60b10', roughness: 0.16, metalness: 0.2, emissive: '#ff2436', emissiveIntensity: 0.3 }),
  };
}
export type VehicleMaterials = ReturnType<typeof createVehicleMaterials>;

// Reduction in upper cabin width and fore/aft rake at the header (local m).
// Apply the same mapping to every batch, including seals and roof accessories.
const upperCab: Partial<Record<VehicleDefinition['id'], [number, number]>> = {
  swift: [.065, .055], falcon: [.085, .062], comet: [.062, .037],
  nomad: [.043, .035], thunder: [.064, .042], vortex: [.088, -.046],
  summit: [.052, .042], neon: [.058, .051], coast: [.072, .062],
  relay: [.034, .052], pulse: [.054, -.062],
};

function shapeCabin(geometry: THREE.BufferGeometry, id: VehicleDefinition['id'], belt: number, top: number) {
  const profile = upperCab[id];
  if (!profile) return;
  const [taper, rake] = profile;
  const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal');
  const normal = new THREE.Vector3();
  const low = belt + .067;
  const end = ['neon', 'coast', 'nomad'].includes(id) ? .61 : 1.84;
  // Keep the hatch wing, the long cargo roof and the tailgate square.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y <= low || z >= end) continue;
    const u = Math.min(1, (y-low)/(top-low));
    const v = THREE.MathUtils.clamp((end-z)/.86, 0, 1);
    const rise = u*u*(3-2*u), fade = v*v*(3-2*v);
    const scale = 1 - taper*rise*fade;
    const dy = 6*u*(1-u)*fade/(top-low), dz = -6*v*(1-v)*rise/.86;
    p.setXYZ(i, x*scale, y, z+rake*rise*fade);
    // Inverse transpose preserves the normals along the roof rail.
    const nx = n.getX(i)/scale;
    const nz = (n.getZ(i)+nx*x*taper*dz)/(1+rake*dz);
    normal.set(nx, n.getY(i)+(nx*x*taper-nz*rake)*dy, nz).normalize();
    n.setXYZ(i, normal.x, normal.y, normal.z);
  }
}

/** Baked gradient for the rocker panels, undercuts and recessed paint.
 * Keep the livery colour independent so garage repaints preserve the shading. */
export function shadePaint(geometry: THREE.BufferGeometry, low: number, high: number) {
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const tint = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const lift = THREE.MathUtils.smoothstep(position.getY(i), low, high);
    const surface = .67 + .33 * THREE.MathUtils.smoothstep(normal.getY(i), -.95, .05);
    const value = (.57 + .43 * lift) * surface;
    tint.set([value, value, value], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
}

/** Longitudinal glass and roof stations, in the same coordinates as the body shell. */
export function cabin(vehicle: VehicleDefinition) {
  const hatch = hatchModel(vehicle);
  if (hatch) return hatches[hatch];
  switch (vehicle.body) {
    case 'roadster': return classicCabs.roadster;
    case 'van': return cabSpecs.van;
    case 'prototype': return { frontBase: -1.19, roofFront: -.473, roofRear: .187, rearBase: .96, roofHeight: 1.626, roofWidth: .438 };
    case 'retro': return classicCabs.retro;
    case 'wagon': return { frontBase: -0.96, roofFront: -0.42, roofRear: 1.56, rearBase: 1.925, roofHeight: 1.71, roofWidth: 0.768 };
    case 'raid': return cabSpecs.raid;
    case 'muscle': return classicCabs.muscle;
    case 'supercar': return { frontBase: -1.254, roofFront: -.462, roofRear: .256, rearBase: 1.105, roofHeight: 1.581, roofWidth: .637 };
    case 'suv': return cabSpecs.suv;
    case 'coupe': return { frontBase: -.785, roofFront: -.102, roofRear: .663, rearBase: 1.593, roofHeight: 1.666, roofWidth: .694 };
    case 'truck': return cabSpecs.truck;
    default: return { frontBase: -1.065, roofFront: -0.352, roofRear: 0.867, rearBase: 1.765, roofHeight: 1.657, roofWidth: 0.718 };
  }
}

// The delivery van seat is forward of the axle midpoint. Keep the driver
// and seat together even when the roof extends over the cargo area.
export function seatBackZ(vehicle: VehicleDefinition, frame = cabin(vehicle)) {
  if ('seatZ' in frame) return frame.seatZ;
  return vehicle.body === 'prototype' ? .02 : Math.min(.18, frame.roofRear - .16);
}

/** Quantise only the final batch, after all bends and non-uniform scales. */
export function packNormals(geometry: THREE.BufferGeometry) {
  const normal = geometry.getAttribute('normal');
  const packed = new Int16Array(normal.count * 3);
  for (let i = 0; i < packed.length; i++) {
    packed[i] = Math.round(THREE.MathUtils.clamp(normal.array[i], -1, 1) * 32767);
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(packed, 3, true));
}

// Each section is a vertical slice through the lamp. Continue the outer tip
// around the corner on the quarter panel instead of ending on a flat cap.
function sweptTailLamp(vehicle: VehicleDefinition, side: number, detailed: boolean,
  add: (key: keyof VehicleMaterials, geometry: THREE.BufferGeometry) => void) {
  const compact = vehicle.id === 'swift', rally = vehicle.id === 'falcon';
  const wagon = vehicle.body === 'wagon', open = vehicle.body === 'roadster';
  const gt = vehicle.body === 'supercar';
  const sections: Point[] = rally
    ? [[.343,.924,.952],[.467,.875,1.037],[.612,.841,1.06],[.754,.835,1.07],
      [.861,.839,1.061],[.918,.878,1.053],[.94,.945,1.042]]
    : compact
    ? [[.568,.921,.959],[.588,.842,1.052],[.644,.835,1.112],[.721,.837,1.132],
      [.836,.839,1.116],[.903,.841,1.073],[.941,.862,1.034]]
    : wagon
    ? [[.341,.986,1.003],[.456,.898,1.032],[.61,.876,1.059],[.73,.887,1.067],
      [.852,.89,1.076],[.914,.87,1.054],[.94,.845,1.038]]
    : open
    ? [[.491,.931,.963],[.531,.884,1.003],[.605,.859,1.036],[.679,.905,1.002],
      [.817,.937,.989],[.924,.979,.995]]
    : gt
    ? [[.364,.905,.923],[.42,.901,1.012],[.501,.9,1.035],[.762,.901,1.041],
      [.854,.896,1.032],[.937,.888,.999]]
    : [[.337,.953,.977],[.429,.921,1.01],[.659,.919,1.056],[.793,.926,1.071],
      [.873,.923,1.056],[.938,.891,1.011]];
  const tips = detailed ? 4 : 1;
  const last = sections.length - 1;
  const count = last + tips;
  const wings = Array.from({length:tips+1},(_,i) =>
    section(REAR - (i/tips) * (rally || wagon ? .235 : .18),vehicle));
  const point = (i: number, t: number, depth: number): Point => {
    const [x,lo,hi] = sections[Math.min(i,last)];
    const run = Math.max(0, i-last) / tips;
    // Keep the guide level through the corner and round off the housing
    // only near its end. The supercar carries its guide below the centre.
    const centre = gt ? .26 : open || wagon ? .63 : rally ? .83 : .71;
    const tip = THREE.MathUtils.lerp(lo,hi,centre);
    const y = THREE.MathUtils.lerp(THREE.MathUtils.lerp(lo,hi,t),tip,.87*run**3);
    const turn = THREE.MathUtils.smoothstep(x, .82, .94);
    const wing = wings[Math.max(0,i-last)];
    const outerX = sideWidth(wing,Math.min(y,wing[4][1])) + .003 + depth;
    return [side*THREE.MathUtils.lerp(x,outerX,turn), y, wing[0][2] + depth*(1-turn)];
  };
  // Quadratic B-spline in body space. Use the same weights for the gasket,
  // lens and both guides, retaining the original tips and the wing return.
  const sample = (i: number, at: (index: number) => Point): Point => {
    if (!detailed || i === 0 || i === count) return at(i);
    const k = Math.round(i), t = i - k + .5;
    const a = at(Math.max(0,k-1)), b = at(k), c = at(Math.min(count,k+1));
    const coord = (j: number) => b[j] + .5*((a[j]-b[j])*(1-t)**2 + (c[j]-b[j])*t*t);
    return [coord(0),coord(1),coord(2)];
  };
  const cuts = detailed ? 4 : 1;
  const band = (key: keyof VehicleMaterials, start: number, end: number,
    limits: (i: number) => [number,number], depth: number, tint?: string) => {
    const across = detailed && key === 'brake' ? 3 : 1;
    const layer = surface((end-start)*cuts,across,(u,v) => {
      // Sink both lips into the ruby backing. Keep the two high rails
      // apart so a highlight can travel around the shoulder of the wing.
      const shoulder = v > 0 && v < 1;
      const d = across === 1 ? depth : shoulder ? depth+.0032 : .0205;
      const t = shoulder ? (v < .5 ? .185 : .815) : v;
      return sample(start+u*(end-start), i => {
        const [a,b] = limits(i);
        return point(i,THREE.MathUtils.lerp(a,b,t),d);
      });
    }, side < 0);
    if (key==='trim' && !open) lampSeat(layer);
    add(key, tint ? tintGeometry(layer,tint) : layer);
  };
  band('trim',0,count,() => [0,1],.017);
  if (detailed) {
    band('alloy',0,count,() => [.072,.928],.021,rally ? '#2e1821' : wagon ? '#501620' : '#661221');
    // Bevel the upper and lower edges back into the sheet metal.
    for (const edge of [0,1]) add('trim',surface(count*cuts,1,(u,v) =>
      sample(u*count,i => point(i,edge,.017-v*.025)), (side < 0) !== (edge === 0)));
  }
  if (open) {
    // Circular inboard optic and a thin blade sweeping to the rear arch.
    // Follow the rear cap curvature and keep the lens clear of the trim.
    const segments = detailed ? 24 : 10;
    const ring = (r0: number, r1: number, z: number) => surface(segments, 1, (u,v) => {
      const a = 2*Math.PI*u;
      const r = THREE.MathUtils.lerp(r0,r1,v);
      return [side*(.605 + r*Math.cos(a)), .946 + r*Math.sin(a), REAR+z-.004*v];
    }, side > 0);
    add('trim', ring(.001,.097,.032));
    add('brake', ring(.051,.082,.04));
    if (detailed) add('alloy',tintGeometry(ring(.001,.04,.041),'#a22528'));
    band('brake',3,count,() => [.46,.8],.03);
    return;
  }
  if (compact) {
    // The clear reversing strip divides two broad red chambers.
    if (detailed) {
      band('alloy',1,5,() => [.395,.58],.027,'#e2eef2');
      for (const at of [1.72,2.46,3.29,4.11]) add('trim',surface(1,1,(u,v) =>
        sample(at+.076*u,i => point(i,.405+.166*v,.032)),side<0));
    }
    band('brake',0,count,() => [.65,.891],.029);
    band('brake',0,last,i => i===last ? [.18,.716] : [.125,.332],.028);
    return;
  }
  if (rally) {
    add('trim',face([[0,.929],[side*.603,.891],[side*.603,1.057],[0,1.067]],REAR+.014));
    add('brake',face([[0,.921],[side*.37,.912],[side*.37,.937],[0,.946]],REAR+.026));
    band('brake',1,count,() => [.789,.92],.029);
    band('brake',0,last,i => i>=last-1 ? [.16,.874] : [.123,.329],.03);
    if (detailed) band('alloy',2,4,() => [.469,.596],.028,'#74818b');
    return;
  }
  if (wagon) {
    add('trim',face([[0,.961],[side*.471,.961],[side*.471,1.012],[0,1.013]],REAR+.016));
    band('brake',0,count,i => i<2 ? [.37,.68] : [.54,.748],.029);
    if (detailed) for (let j=0; j<7; j++) {
      const at = 1.67 + .48*j;
      add('brake',surface(3,2,(u,v) =>
        sample(at+.295*u+.211*v,i => point(i,.21+.293*v,.029)),side<0));
    }
    return;
  }
  if (gt) {
    band('brake',0,count,() => [.169,.34],.029);
    if (detailed) for (let j=0; j<5; j++) {
      const at = 1.19 + .586*j;
      add('brake',surface(3,3,(u,v) =>
        sample(at+.122*u+.163*v,i => point(i,.395+.416*v,.029+.003*Math.sin(Math.PI*u))),
        side<0));
    }
  } else {
    // Narrow inboard tips open into a loop above the bumper air curtains.
    band('brake',0,count,() => [.631,.808],.029);
    band('brake',2,last,i => i===last ? [.29,.71] : [.186,.364],.028);
  }
}

/** Batched by material so the fittings do not need individual draw calls. */
export function buildVehicleBody(vehicle: VehicleDefinition, materials: VehicleMaterials, detail: Detail = 'player', hubs?: THREE.Group[], animatedDriver = false) {
  const group = new THREE.Group(); const detailed = detail === 'player';
  // Car wheels provide shoulder-tread tints; motorcycle tyres share the factory only.
  materials.rubber.vertexColors = true;
  applyDiffuser(materials.light, 'head');
  applyDiffuser(materials.brake, 'brake');
  if (detailed) {
    materials.rubber.normalMap ??= treadNormalMap(vehicle.body);
    materials.rubber.onBeforeCompile = shadeTread;
  }
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const returns = bumperReturns[vehicle.id];
  const patches = pressingPatches[vehicle.id];
  const add = (key: keyof VehicleMaterials, geometry: THREE.BufferGeometry, rigid = false) => {
    const material = materials[!detailed && key === 'accent' ? 'paint' : !detailed && key === 'alloy' ? 'trim' : key];
    const batch = parts.get(material) ?? [];
    batch.push(rigid ? geometry : roundEnds(geometry, returns));
    parts.set(material, batch);
  };
  const truck = vehicle.body === 'truck', suv = vehicle.body === 'suv', muscle = vehicle.body === 'muscle';
  const roadster = vehicle.body === 'roadster', van = vehicle.body === 'van', prototype = vehicle.body === 'prototype';
  const supercar = vehicle.body === 'supercar', coupe = vehicle.body === 'coupe' || supercar || prototype;
  const retro = vehicle.body === 'retro', wagon = vehicle.body === 'wagon', raid = vehicle.body === 'raid';
  const utility = truck || suv || raid;
  const cabBody = vehicle.body === 'truck' || vehicle.body === 'suv' || vehicle.body === 'van' || vehicle.body === 'raid' ? vehicle.body : null;
  const hatch = hatchModel(vehicle);
  const fascia = roadster ? 'roadster' : hatch;
  const classic = classicBody(vehicle) ? vehicle.body : null;
  const frameSpec = cabin(vehicle);
  const cab = 'seatZ' in frameSpec ? frameSpec : null;
  // A continuous shoulder/bonnet/quarter-panel shell with genuine open wheel wells.
  const rows = bodyRows(vehicle, detailed).map(z => section(z, vehicle));
  if (animatedDriver && !roadster) {
    // Leave space below the window sill for the driver's elbows and wheel.
    const { frontBase, rearBase } = frameSpec;
    for (const row of rows) {
      const z = row[8][2];
      const depth = .43 * THREE.MathUtils.smoothstep(Math.min(z - frontBase, rearBase - z), .015, .27);
      for (let i = 6; i <= 10; i++) row[i][1] -= depth;
    }
  }
  const shell = surface(rows.length - 1, BODY_COLUMNS, (u, v) =>
    rows[Math.round(u * (rows.length - 1))][Math.round(v * BODY_COLUMNS)]);
  smoothPanelTangents(shell,rows);
  add('paint',shell);
  if (sportsBody(vehicle)) {
    for (const mirror of [false,true]) {
      const nose = sportsNose(vehicle.body,mirror);
      blendSportsBumper(nose.paint,shell,mirror);
      if (nose.band) add('accent',nose.band,true);
      add('paint',nose.paint,true);
      add('trim',nose.trim,true);
      add('light',nose.light,true);
    }
  } else add('paint', cap(rows[0], shell, true, detailed, returns), true);
  add('paint', cap(rows[rows.length-1], shell, false, detailed, returns), true);
  add('trim', coupe || (cab && !detailed) ? new THREE.BoxGeometry(1.46,.08,3.56).translate(0,.313,0)
    : fitting([1.5, 0.1, 3.65], [0, 0.43, 0], 0.035));
  const flareWidth = (z: number) => classicBody(vehicle) ? classicWidth(z,vehicle)
    : coupe ? sportsWidth(z,vehicle) : profile(z,vehicle).width;
  for (const side of [-1, 1]) for (const axle of AXLES) {
    // The folded edge runs continuously into the black wheel-house liner.
    const stretch = archStretch(vehicle);
    const lip = (u: number, dr: number, dx: number): Point => {
      const theta = u * Math.PI, radius = ARCH + dr;
      const z = axle - Math.cos(theta) * radius * stretch;
      return [side * (flareWidth(z) + dx), 0.4 + Math.sin(theta) * radius, z];
    };
    const steps = detailed ? 20 : 8;
    const roll = truck && detailed ? [[-.014,.012],[.002,.049],[.076,.057],[.111,-.006]]
      : truck ? [[-.014,.012],[.055,.057],[.111,-.006]]
      : [[-.014,.012],[.005,hatch && axle < 0 ? .015 : .026],[suv ? .092 : raid ? .077 : .056,-.003]];
    add(utility && !suv ? 'trim' : 'paint', surface(steps, roll.length-1, (u, v) => {
      const [dr, dx] = roll[Math.round(v * (roll.length-1))];
      return lip(u, dr, dx);
    }, side > 0));
    add('trim', surface(steps, 1, (u, v) => lip(u, -0.014 + v * 0.028, 0.012 - v * 0.39), side < 0));
    if (detailed) {
      // Close the inner splash shield behind the steered tyre. This is a
      // shallow half-drum, not a second layer across the wheel opening.
      add('trim', surface(10, 1, (u, v) => {
        const a = u * Math.PI, radius = ARCH + .024;
        return [side * (.45 + .018 * Math.sin(a)), .365 + (.031 + radius * Math.sin(a)) * v,
          axle - Math.cos(a) * radius * stretch];
      }, side > 0));
    }
    if (detailed && !utility) for (const end of [0, 1]) {
      const depth = coupe ? 0.14 : 0.096;
      add('paint', surface(1, 2, (u, v) => {
        const [dr, dx] = roll[Math.round(v * 2)];
        const [x, y, z] = lip(end, dr, dx);
        return [x - side * 0.018 * u, y - u * depth, z];
      }, (side > 0) === (end === 1)));
      add('trim', surface(1, 1, (u, v) => {
        const [x, y, z] = lip(end, -0.014 + v * 0.028, 0.012 - v * 0.39);
        return [x - side * 0.018 * u, y - u * depth, z];
      }, (side < 0) === (end === 1)));
    }
    if ((truck || raid) && detailed) for (const angle of [0.55, Math.PI / 2, Math.PI - 0.55]) {
      const z = axle - Math.cos(angle) * (ARCH + 0.033) * stretch;
      add('alloy', tintGeometry(new THREE.CircleGeometry(0.012, 6).rotateY(side * Math.PI / 2)
        .translate(side * (profile(z, vehicle).width + 0.018), 0.4 + Math.sin(angle) * (ARCH + 0.033), z), '#68757b'));
    }
  }

  const { frontBase, roofFront, roofRear, rearBase, roofHeight, roofWidth } = frameSpec;
  const belt = cab ? cab.belt : prototype ? 1.047 : supercar ? 1.095 : 1.145;
  const bottomWidth = cab ? cab.baseWidth : prototype ? .595 : supercar ? .823 : .89;
  const screenRise = prototype ? .118 : supercar ? .066 : coupe ? .053 : 0;
  const roofY = (z: number) => roofHeight + (coupe ? .062 : .05) * Math.sin((z - roofFront) / (roofRear - roofFront) * Math.PI);
  const roofEdgeAt = (z: number) => roofY(z) - 0.055;
  const roofEdge = roofHeight - 0.055;
  const frontGlass = (u: number, v: number): Point => {
    const x = v * 2 - 1;
    return [x * THREE.MathUtils.lerp(bottomWidth, roofWidth, u),
      THREE.MathUtils.lerp(belt + (1 - x * x) * 0.035, roofHeight - 0.055 * (.53 * x ** 2 + .47 * x ** 6), u)
        + screenRise*Math.sin(Math.PI*u),
      THREE.MathUtils.lerp(frontBase, roofFront, u) - (1 - x*x) * ((1-u)*(prototype ? .209 : .105) + .041*Math.sin(Math.PI*u))];
  };
  const shapedWindow = !cab && !prototype;
  const rearGlass = (u: number, v: number): Point => {
    const x = v * 2 - 1;
    const inset = shapedWindow ? (coupe ? .205 : .141)*u*u + .036*Math.sin(Math.PI*u) : 0;
    return [x * (THREE.MathUtils.lerp(roofWidth, bottomWidth, u) - inset),
      THREE.MathUtils.lerp(roofHeight - 0.055 * (.53 * x ** 2 + .47 * x ** 6), belt + (1 - x * x) * 0.035, u)
        + (shapedWindow ? .038*Math.sin(Math.PI*u)*(1-x*x) : 0),
      THREE.MathUtils.lerp(roofRear, rearBase, u) + (1 - x*x) * (u*.07 + .032*Math.sin(Math.PI*u))];
  };
  if (detailed) {
    // Keep the windscreen reflections sharp over the articulated cockpit.
    materials.glass.metalness = .18;
    materials.glass.roughness = .084;
    materials.paint.metalness = muscle || retro ? .21 : .34;
    materials.paint.roughness = utility ? .32 : .27;
    materials.paint.clearcoatRoughness = utility ? .175 : .13;
    if (!roadster) {
      const span = rearBase - frontBase;
      const seatZ = seatBackZ(vehicle, frameSpec);
      const seatH = (roofHeight - belt) * (van ? .57 : .82);
      const dashZ = muscle ? frontBase+.441 : cab ? seatZ-.721 : frontBase + (animatedDriver ? .103 : span * .18);
      add('trim', new THREE.BoxGeometry(bottomWidth*1.87,.078,span*(cab ? .86 : .95))
        .translate(0,animatedDriver || cab ? belt-.366 : belt+.012,(frontBase+rearBase)/2));
      add('trim', new THREE.BoxGeometry(bottomWidth*1.61,.091,cab ? .313 : animatedDriver ? .192 : span*.18).translate(0,belt+(muscle ? -.035 : .068),dashZ));
      for (const x of prototype ? [0] : [-.379,.379]) {
        const seat = new THREE.SphereGeometry(1,8,4).scale(.242,seatH*.57,.1)
          .rotateX(.18).translate(x,belt+seatH*.22,seatZ);
        add('trim', seat);
        add('trim', new THREE.SphereGeometry(1,8,4).scale(.138,seatH*.244,.082)
          .rotateX(.18).translate(x,belt+seatH*.736,seatZ+.043));
      }
      const driver = prototype ? 0 : -.379;
      if (!animatedDriver) add('trim', new THREE.TorusGeometry(.148,.016,4,12).rotateX(-.37)
        .translate(driver,belt+.094,dashZ+.175));
      add('trim', new THREE.BoxGeometry(.224,.065,.057).translate(0,roofHeight-.072,roofFront+.05));
      if (!cab && !prototype) for (let wire = 0; wire < 6; wire++) {
        add('trim', surface(1,8,(u,v) => {
          const [x,y,z] = rearGlass(.28+wire*.098+u*.004,.08+v*.84);
          return [x,y+.004,z+.005];
        }));
      }
    }
  }
  const classicFrame = classic ? classicCab(classic,detailed) : null;
  if (classicFrame?.stripe) add('accent',classicFrame.stripe,true);
  const frame = classicFrame ?? (cabBody ? utilityCab(cabBody,detailed) : hatch ? hatchback(hatch,detailed) : null);
  if (frame) {
    add('paint',frame.paint,true);
    add('glass',frame.glass,true);
    add('trim',frame.trim,true);
    if (hatch) {
      const top = roofHeight - hatches[hatch].drop;
      add('brake',new THREE.BoxGeometry(.43,.022,.026).translate(0,top-.034,roofRear+.059),true);
    }
    if (suv) add('brake', new THREE.BoxGeometry(.447,.029,.018).translate(0,1.874,1.839),true);
  } else {
    add('glass', surface(detailed ? 8 : 3, detailed ? 12 : 6, frontGlass));
    if (coupe) {
      // The lower screen wraps into the scuttle, even where the hood drops
      // between the front wheel pods and the central driver cell.
      add('paint',surface(2,detailed ? 12 : 6,(u,v) => {
        const [x,y,z] = frontGlass(0,v);
        return [x,THREE.MathUtils.lerp(bonnetY(x,z-.065,vehicle)-.014,y,u),z-.065*(1-u)];
      }));
    }
    add('glass', surface(detailed ? 8 : 3, detailed ? 12 : 6, rearGlass));
    if (shapedWindow) {
      // A solid sill connects the bowed backlight to the deck, including
      // the two outer corners where the screen used to end in mid-air.
      add('paint', surface(2, detailed ? 12 : 6, (u,v) => {
        const [x,y,z] = rearGlass(1,v);
        const end = z+.047;
        return [x, THREE.MathUtils.lerp(y,bonnetY(x,end,vehicle)-.018,u), z+.047*u];
      }));
      for (const side of [-1,1]) {
        add('paint', surface(detailed ? 8 : 3, detailed ? 3 : 1, (u,v) => {
          const [x,y,z] = rearGlass(u,side < 0 ? 0 : 1);
          const width = THREE.MathUtils.lerp(roofWidth,bottomWidth,u);
          return [THREE.MathUtils.lerp(x,side*(width+.006),v),
            y+.017*Math.sin(Math.PI*v)*u,z-.02*v*u];
        }, side < 0));
        if (detailed) add('trim', tube(Array.from({length:9},(_,i): Point => {
          const [x,y,z] = rearGlass(i/8,side < 0 ? 0 : 1);
          return [x,y+.003,z+.004];
        }), .014,8));
      }
    }
    if (detailed) {
      for (const edge of [0, 1]) {
        add('trim', tube(Array.from({ length: 9 }, (_, i): Point => {
          const [x, y, z] = frontGlass(edge, i / 8); return [x, y + 0.003, z - 0.006];
        }), 0.013, 8));
        add('trim', tube(Array.from({ length: 9 }, (_, i): Point => {
          const [x, y, z] = rearGlass(edge, i / 8); return [x, y + 0.003, z + 0.006];
        }), 0.011, 8));
      }
      // Parked blades and their arms use each vehicle's actual windscreen rake.
      const glazingPoint = (sample: (u: number, v: number) => Point, u: number, v: number, rear = false): Point => {
        const [x, y, z] = sample(u, v); return [x, y + 0.009, z + (rear ? 0.009 : -0.009)];
      };
      add('trim', surface(1, 12, (u, v) => glazingPoint(frontGlass, u * 0.035, v)));
      for (const offset of [0.09, 0.55]) {
        add('trim', tube(Array.from({ length: 7 }, (_, i) => glazingPoint(frontGlass,
          0.19 - i / 6 * 0.09, offset + i / 6 * 0.34)), 0.008, 6));
        add('trim', tube([glazingPoint(frontGlass, 0.035, offset + 0.08),
          glazingPoint(frontGlass, 0.15, offset + 0.17)], 0.006, 1));
      }
    }
    add('paint', surface(detailed ? 12 : 4, detailed ? 12 : coupe ? 4 : 6, (u, v) => {
      const x = v * 2 - 1; const z = THREE.MathUtils.lerp(roofFront, roofRear, u);
      return [x * roofWidth, roofY(z) - 0.055 * (.53 * x ** 2 + .47 * x ** 6), z];
    }));
  }
  for (const side of [-1, 1]) {
    if (!cab) {
      const frontBottom: Point = [side * bottomWidth, belt, frontBase];
      const frontTop: Point = [side * roofWidth, roofEdge, roofFront];
      if (coupe) {
        add('paint',tube(Array.from({length:9},(_,i) => frontGlass(i/8, side < 0 ? 0 : 1)),
          prototype ? .026 : .035,detailed ? 8 : 3));
      } else add('paint', tube([frontBottom, frontTop], 0.042, 1));
      if (!roadster) {
        const backTop: Point = [side * roofWidth, roofEdge, roofRear];
        const backBottom: Point = [side * bottomWidth, belt, rearBase];
        // Rear edge in local metres at each height. Keep the roof and the
        // hatch fixed while the paint fills the sail behind the opening.
        const returnZ = vehicle.id === 'comet'
          ? (v: number) => .609 + .94*(1-v) - .883*(1-v)**4 - .041*v**8
          : vehicle.id === 'vortex'
          ? (v: number) => .229 + .624*(1-v) - .373*(1-v)**5 - .038*v**8
          : vehicle.id === 'pulse'
          ? (v: number) => .305 - .095*v - .081*v**7 - .061*(1-v)**8
          : undefined;
        const fraction = (v: number) => {
          if (!returnZ) return 1;
          const from = THREE.MathUtils.lerp(frontBase,roofFront,v);
          return (returnZ(v)-from)/(THREE.MathUtils.lerp(rearBase,roofRear,v)-from);
        };
        const flank = (u: number, v: number, offset = 0): Point => {
          const lowerZ = THREE.MathUtils.lerp(frontBase, rearBase, u);
          const upperZ = THREE.MathUtils.lerp(roofFront, roofRear, u);
          return [side * (THREE.MathUtils.lerp(bottomWidth, roofWidth, v) + offset + Math.sin(v * Math.PI) * (.012 + .022 * Math.sin(u*Math.PI))),
            THREE.MathUtils.lerp(belt, roofEdgeAt(upperZ), v) + screenRise*(1-u)*Math.sin(Math.PI*v), THREE.MathUtils.lerp(lowerZ, upperZ, v)];
        };
        const sideGlass = (u: number,v: number,offset = 0) => flank(u*fraction(v),v,offset);
        // Spend more of the existing mesh budget on the curved return.
        const paneRows = returnZ ? (detailed ? 7 : 5) : 4;
        const paneCols = detailed ? (returnZ ? 8 : 12) : 4;
        add('glass', surface(paneCols, paneRows, sideGlass, side > 0));
        if (detailed) {
          // Ceramic frit along both rails and a taper into the mirror sail.
          for (const top of [false, true]) add('trim', surface(12, 1, (u,v) => {
            const width = .055 + .103 * Math.pow(Math.abs(2*u-1), 8);
            return sideGlass(u, (top ? 1-width : 0) + v*width, .005);
          }, side > 0));
          add('trim', surface(1, 4, (u,v) => sideGlass(u*(.024 + .12*(1-v)**4), v, .008), side > 0));
          add('alloy', tintGeometry(surface(12, 1, (u,v) => sideGlass(u,.014*v,.011), side > 0),
            coupe || utility ? '#454d53' : '#a0afb7'));
        }
        add('paint', tube([backTop, backBottom], prototype ? .033 : coupe ? .049 : .065, 1));
        if (returnZ) {
          add('paint',surface(2,paneRows,(u,v) => flank(THREE.MathUtils.lerp(fraction(v),1,u),v),side > 0));
          add('trim',surface(1,paneRows,(u,v) => flank(fraction(v)-.012*(1-u),v,.004),side > 0));
        } else {
          // A tapered rear pillar joins the roof to the quarter panel, framing the glass.
          add('paint', surface(detailed ? 8 : 3, 1, (u, v) => [
            side * (THREE.MathUtils.lerp(roofWidth, bottomWidth, u) + Math.sin(u * Math.PI) * 0.012 + 0.008),
            THREE.MathUtils.lerp(roofEdge, belt, u),
            THREE.MathUtils.lerp(roofRear, rearBase, u) - v * (coupe ? 0.11 + u * 0.17 : 0.09 + u * 0.14),
          ], side < 0));
        }
        add('paint', tube(Array.from({ length: 5 }, (_, i): Point => {
          const z = THREE.MathUtils.lerp(roofFront, roofRear, i / 4);
          return [side * roofWidth, roofEdgeAt(z), z];
        }), 0.028, detailed ? 10 : 4));
        add('trim', tube([frontBottom, backBottom], 0.021, 1));
        const pillarZ = vehicle.id==='comet' ? .68 : vehicle.id==='vortex' ? .291
          : prototype ? .206 : supercar ? .215 : coupe || retro ? 0.48 : 0.3;
        if (vehicle.id==='pulse') {
          // A single small endurance side pane with a sliding hatch.
          if (detailed) {
            for (const u of [.455,.778]) add('trim',surface(1,6,(i,v) =>
              sideGlass(u+.01*i,.235+.446*v,.007),side>0));
            for (const v of [.235,.671]) add('trim',surface(6,1,(u,i) =>
              sideGlass(.455+.333*u,v+.012*i,.007),side>0));
          }
        } else if (detailed) {
          // Locate a wide, flush B pillar on the bowed side glass at every height.
          add('trim', surface(2, 4, (u,v) => {
            const from = THREE.MathUtils.lerp(frontBase, roofFront, v);
            const to = THREE.MathUtils.lerp(rearBase, roofRear, v);
            const centre = THREE.MathUtils.clamp(pillarZ - v*.062, from+.089, to-.089);
            const z = centre + (u-.5)*(coupe ? .065 : .112);
            return flank((z-from)/(to-from), v, .009);
          }, side > 0));
        } else add('trim', tube([[side * (bottomWidth + 0.007), belt, pillarZ], [side * (roofWidth + 0.008), roofEdgeAt(pillarZ), pillarZ]], 0.035, 1));
      }
    }
    // Slim rocker, aerodynamic mirror, flush handle and restrained team stripe.
    if (supercar || prototype) {
      // The floor bridges the pinched door and the wide rear wheel housing.
      // Keep the inner edge buried in the sill, even at the narrowest section.
      const span = 1.28 - ARCH*archStretch(vehicle);
      const rocker = (u: number, v: number): Point => {
        const z = (2*u-1)*span, kick = u**5;
        const width = (prototype ? 1.095 : 1.024) + .073*kick - .048*Math.sin(u*Math.PI);
        const [x,y] = [[.672,.34],[width-.036,.342+.21*kick],[width,.305+.196*kick],
          [width,.222],[.663,.235]][Math.round(v*4)];
        return [side*x,y,z];
      };
      if (detailed) {
        add('trim',surface(12,4,rocker,side<0));
        for (const end of [0,1]) {
          add('trim',surface(1,2,(u,v) => {
            const [x,y,z] = rocker(end,.25+.5*v);
            return [THREE.MathUtils.lerp(side*.66,x,u),y,z];
          },(side<0) !== (end===1)));
        }
        add('accent',surface(12,1,(u,v) => {
          const [x,y,z] = rocker(u,.5);
          return [x+side*.003,y-.016-.028*v,z];
        },side<0));
      } else add('trim',new THREE.BoxGeometry(.394,.092,span*2).translate(side*.84,.278,0));
    } else if (classic) {
      // Level sills with a single folded return, ending inside each arch.
      const half = 1.29 - ARCH*archStretch(vehicle);
      const sill = (u: number,v: number): Point => {
        const z = (2*u-1)*half;
        const w = flareWidth(z);
        const [x,y] = [[.8,.307],[w-.052,.282],[w-.009,.307],[w-.012,.379],[w-.103,.455]][Math.round(v*4)];
        return [side*x,y,z];
      };
      add(retro ? 'trim' : 'paint',surface(detailed ? 12 : 4,4,sill,side>0));
      if (retro) add('accent',surface(detailed ? 12 : 4,1,(u,v) => {
        const [x,,z] = sill(u,.5);
        return [x+side*.002,.328+.015*v,z];
      },side>0));
    } else if (hatch) {
      // Fold the rocker back behind the wheel openings. A lateral shelf
      // meets the wide rally arches at either end of the door.
      const rally = hatch === 'falcon';
      const span = 1.295 - ARCH*archStretch(vehicle);
      add(rally ? 'trim' : 'paint',surface(detailed ? 10 : 4,4,(u,v) => {
        const z = (2*u-1)*span;
        const width = flareWidth(z) + (rally ? .037 : -.004);
        const [x,y] = [[.818,.317],[width-.033,.278],[width,.311],
          [width-.019,.369+.034*u],[.895,.461+.05*u]][Math.round(v*4)];
        return [side*x,y,z];
      },side>0));
    } else if (cab) {
      // One recessed step between the two wheel openings, in place of
      // stacked racing skirts. The van has a shallower flush rocker.
      const span = 2*(1.284-ARCH*archStretch(vehicle));
      add('trim', new THREE.BoxGeometry(van ? .142 : .25,van ? .103 : .074,span)
        .translate(side*(van ? .94 : 1.01),van ? .342 : .367,0));
      if (suv || truck) {
        // The pickup's vent stops above the arch. The SUV carries one
        // continuous metallic tread along the two doors.
        if (truck) {
          add('trim',surface(5,3,(u,v) => {
            const z = -1.157+.252*u+.086*v;
            return sidePoint(1.069+.113*v-.049*u**3,z,side,vehicle,.01);
          },side>0));
          if (detailed) for (let j=0; j<3; j++) add('alloy',tintGeometry(surface(3,1,(u,v) =>
            sidePoint(1.086+.074*u,-1.1+.055*j+.057*u+.012*v,side,vehicle,.019),side<0),'#667581'));
        }
        if (detailed) {
          add('alloy',tintGeometry(surface(8,2,(u,v) => {
            const end = (2*u-1)**6;
            const [x,y] = [[1.091,.406],[1.136,.405],[1.138,.374]][Math.round(v*2)];
            return [side*(x-.023*end),y,span*(u-.5)*.963];
          },side<0),truck ? '#4c535a' : '#b5c1c7'));
          for (let i=-5; i<=5; i++) add('trim',surface(2,1,(u,v) =>
            [side*(1.009+.105*u),.407+.005*Math.sin(Math.PI*u),i*span/13+.016*v],side>0));
        }
      }
    } else if (detailed && !utility) {
      const length = (1.30 - ARCH * archStretch(vehicle)) / 0.71;
      const drop = coupe ? -0.105 : -0.06;
      add('trim', blenderPart('sill', side < 0).scale(1, 1, length).translate(0, drop, 0));
      add('accent', blenderPart('sill-inlay', side < 0).scale(1, 1, length).translate(0, drop, 0));
    } else if (coupe) {
      add('trim',new THREE.BoxGeometry(.28,.088,1.78).translate(side*.867,.296,0));
    } else add('trim', fitting([0.12, 0.115, 1.4], [side * 1.015, 0.435, 0], 0.025));
    if (!coupe && !cab) add('accent', surface(detailed ? 20 : 8, 1, (u, v) => {
      const z = THREE.MathUtils.lerp(-0.64, 0.63, u);
      const y = .495 + .042*u + .098*u*u + v*(.005 + Math.sin(u*Math.PI)*.028);
      return sidePoint(y, z, side, vehicle);
    }, side > 0));
    const mirrorZ = raid ? -.766 : classic ? frontBase+.216 : hatch ? frontBase+.295 : van ? -.947 : -.7;
    const mirrorY = cab ? cab.belt+.093 : 1.265;
    add('trim', tube([[side * (classic ? bottomWidth-.037 : cab ? .94 : prototype ? .77 : .855), cab ? cab.belt-.017 : prototype ? 1.08 : 1.156, mirrorZ+.04],
      [side * 1.04, mirrorY-.026, mirrorZ]], 0.031, 1));
    const mirror = wingMirror(side, coupe, detailed);
    if (cab) for (const part of Object.values(mirror)) {
      part.translate(-side*1.085,-1.265,.7).scale(.95,classic ? 1 : hatch ? 1.06 : van ? 1.87 : 1.37,.99).translate(side*1.085,mirrorY,mirrorZ);
    }
    add(hatch === 'swift' ? 'accent' : 'paint', mirror.shell); add('trim', mirror.rim);
    add(detailed ? 'alloy' : 'trim', mirror.lens);
    if (detailed && !prototype) {
      const handle = (z: number, length: number) => {
        for (const name of ['door-pull','door-pull-accent'] as const) {
          const part = blenderPart(name, side < 0);
          const pos = part.getAttribute('position');
          for (let i = 0; i < pos.count; i++) {
            const station = z + length * pos.getZ(i);
            const [x,y] = sidePoint((cab ? belt-.146 : 1.016) + pos.getY(i), station, side, vehicle, .004);
            pos.setXYZ(i, x + pos.getX(i), y, station);
          }
          part.computeVertexNormals();
          if (name === 'door-pull') add('trim', part);
          else add('alloy', tintGeometry(part, utility ? '#69757e' : '#c5ccd3'));
        }
      };
      handle(hatch ? hatches[hatch].post[0]-.128 : raid ? .337 : supercar ? 0.19 : coupe || muscle || retro || roadster ? 0.43 : van ? 0.047 : 0.16, 0.165);
      if (vehicle.body === 'coupe') {
        // The pressed scallop runs up towards the handle.
        add('paint',surface(12,3,(u,v) => {
          const y = .552+.427*u**2.24+.061*v;
          return sidePoint(y,-.224+.884*u-.028*v,side,vehicle,
            .002+.016*Math.sin(Math.PI*u)*Math.sin(Math.PI*v));
        },side>0));
        add('trim',surface(8,1,(u,v) => {
          const t = .612+.388*u;
          return sidePoint(.552+.427*t**2.24+.014*v,-.224+.884*t,side,vehicle,.005);
        },side>0));
      }
      add('trim', tube(Array.from({ length: 17 }, (_, i): Point => {
        const z = THREE.MathUtils.lerp(coupe ? NOSE_JOINT : -1.91, hatch || classic || raid ? frontBase-.125 : van ? -1.694 : supercar ? -1.32 : -1.02, i / 16), x = side * THREE.MathUtils.lerp(0.74, 0.69, i / 16);
        return [x, bonnetY(x, z, vehicle) + 0.009, z];
      }), 0.004, 16));
      // Swift's rear grip is integrated into the baked C-pillar.
      if (suv || wagon) handle(wagon ? .887 : .748, .138);
      if (van) handle(.314,.148);
    }
  }
  // Body-specific lights, grilles and aero share the same material batches.
  if (!coupe) {
    if (fascia) {
      addRoadFascia(fascia, FRONT, detailed, add, face);
    } else {
      const [grilleWidth, base, grilleTop] = muscle ? [.689, .433, .681]
        : truck ? [.641, .601, 1.026] : suv ? [.6, .551, 1.04] : raid ? [.488, .574, .895]
        : retro ? [.523, .536, .671]
        : [.6, .587, .921];
      if (!detailed) {
        const grille: [number, number][] = [[-grilleWidth * .82, base], [-grilleWidth, grilleTop - .083],
          [-grilleWidth * .78, grilleTop], [grilleWidth * .78, grilleTop], [grilleWidth, grilleTop - .083],
          [grilleWidth * .82, base]];
        add('trim', face(grille, FRONT - .014, true));
      } else {
        const style = muscle ? 'wide' : utility ? 'work' : 'street';
        const height = grilleTop - base;
        // The casing and its edge come from one Blender mesh. Keep the slats
        // straight on a shared datum, even on the wider cars.
        const install = (part: THREE.BufferGeometry) => {
          const pos = part.getAttribute('position');
          // Sink just the mounting flange into the swept bumper corners.
          // The visible rim, slats and core stay on their shared plane.
          if (muscle) for (let i=0; i<pos.count; i++) {
            if (pos.getZ(i)>0) pos.setZ(i, .005 + .046*Math.abs(pos.getX(i))**6);
          }
          return part.scale(grilleWidth, height, 1).translate(0, base, FRONT);
        };
        add('trim', install(blenderPart(`radiator-${style}`)), true);
        add('alloy', tintGeometry(install(blenderPart(`radiator-${style}-accent`)),
          utility || muscle ? '#b8c1c7' : '#626e78'), true);
        const span = (t: number) => grilleWidth * (utility || muscle ? .939 : .827 + .133*t);
        const bars = suv || truck ? 0 : raid ? 8 : retro ? 5 : 8;
        // Keep a uniform dark core behind the slats without interpolating
        // the bevel normals over the full width of the grille.
        add('trim', surface(1,1,(u,v) => [
          (2*u-1)*span(v),base + height*(.042 + v*.916),FRONT-.014,
        ],true),true);
        for (let bar = -bars; bars && bar <= bars; bar++) {
          add('alloy', tintGeometry(surface(1, 1, (u, v) => [
            bar * span(.06) / (bars+.32) + (v-.5) * (utility ? .019 : .009),
            base + (.039 + .922*u)*height, FRONT - .018 - .004*v,
          ]), utility ? '#657079' : '#343e47'), true);
        }
        if (truck) {
          for (let row=0; row<7; row++) add('alloy',tintGeometry(surface(36,1,(u,v) => {
            const sign = (row+Math.round(36*u))%2;
            return [(2*u-1)*.575,.638+.057*row+.045*(sign-.5)+.009*v,FRONT-.017-.004*v];
          },true),'#535f68'));
        }
        const vanes = utility || muscle ? 3 : 4;
        for (let i=1; i<=vanes; i++) {
          const t = i / (vanes+1) * (suv ? 1.056 : 1);
          const blade = surface(suv ? 6 : 1, 3, (u,v) => {
            const [rise,depth] = [[0,.021],[.14,.028],[.75,.029],[1,.024]][Math.round(v*3)];
            const width = span(t)*(suv ? .864+.114*t : 1);
            const lift = suv ? .022*(2*u-1)**6 : 0;
            return [(2*u-1)*width, base + t*height + lift + (rise-.5)*(suv ? .054 : utility ? .026 : .014), FRONT-depth];
          }, true);
          add('alloy', tintGeometry(blade, truck ? '#47525c' : suv ? '#bdc4ca' : raid ? '#424b56' : '#849099'), true);
        }
      }
    }
    if (cabBody && !raid) {
      // Wrap a deep bumper around the front quarters. The middle of the
      // guard projects ahead of the grille, with shorter swept ends.
      const beam = (u: number, v: number): Point => {
        const t = 2*u-1, wing = THREE.MathUtils.smoothstep(Math.abs(t),.59,1);
        const [h,reach] = [[.016,-.08],[0,.036],[.031,.094],[.142,.105],
          [.168,.073],[.172,-.082]][Math.round(v*5)];
        const rise = van ? .278 : truck ? .353 : .374;
        const corner = THREE.MathUtils.smoothstep(Math.abs(t),.93,1);
        return [t*(van ? .964 : 1.002)-Math.sign(t)*corner*.042,
          rise+h*(van ? .84 : 1)+wing*.032,FRONT-reach+.106*wing+.114*corner];
      };
      add(suv ? 'paint' : 'trim',surface(detailed ? 20 : 10,5,beam,true));
      if (detailed && !van) {
        add('alloy',tintGeometry(surface(12,3,(u,v) => {
          const t = .5+(u-.5)*(truck ? .744 : .53);
          const [x,y,z] = beam(t,.4);
          const [rise,depth] = [[-.011,.022],[.007,-.011],[.099,-.023],[.127,.017]][Math.round(v*3)];
          return [x,y+rise,z+depth];
        },true),truck ? '#a9b2b8' : '#737f88'));
      }
    } else if (detailed && !utility) {
      add('trim', blenderPart('splitter').translate(0, fascia === 'falcon' ? -.119 : -.09, 0));
    } else add('trim', fitting([1.91, 0.065, 0.19], [0, fascia ? .328 : .435, FRONT + 0.02], 0.02));
    if (detailed && !utility && !van) {
      // Roll the chin under the radiator and tie both ducts into one
      // uninterrupted lower intake, with a thin painted lip above the splitter.
      const rally = fascia === 'falcon';
      const floor = rally ? .308 : wagon ? .331 : .358;
      const lip = (u: number, v: number): Point => {
        const x = 2*u - 1;
        const rise = (rally ? .017 : wagon ? .032 : .062) * THREE.MathUtils.smoothstep(Math.abs(x),.55,.975);
        const wrap = THREE.MathUtils.smoothstep(Math.abs(x), .81, 1);
        const [dy,depth] = [[0,.059],[.027,.054],[.043,.037],[.051,-.009]][Math.round(v*3)];
        // The sill narrows below the intakes. End inside that section
        // before the corner turns, or a detached tip appears on each side.
        return [x*(rally || wagon ? .89 : .816), floor + dy + rise, FRONT-depth + wrap*.079];
      };
      add(rally ? 'trim' : 'paint', surface(20,3,lip,true));
      add('trim', surface(20,1,(u,v) => {
        const [x,y,z] = lip(u,0);
        return [x,y-.061*(1-v),z+.006*(1-v)];
      },true));
    }
  }
  if (retro) {
    add('trim',face([[-.323,.88],[-.323,1.035],[.323,1.035],[.323,.88]],REAR+.026));
    // Break the FC rub strip at the arch returns and keep it below the door number.
    const clearance = ARCH * archStretch(vehicle) + .012;
    for (const side of [-1,1]) for (const [start,end] of [
      [FRONT+.081,AXLES[0]-clearance], [AXLES[0]+clearance,AXLES[1]-clearance],
      [AXLES[1]+clearance,REAR-.079],
    ]) {
      add('trim',surface(detailed ? 16 : 6,3,(u,v) =>
        sidePoint(.682+v*.043,THREE.MathUtils.lerp(start,end,u),side,vehicle,.006+.008*Math.sin(v*Math.PI)),
      side>0));
    }
    for (const side of [-1,1]) {
      add('trim',face([[0,.683],[side*.89,.683],[side*.89,.724],[0,.724]],FRONT-.016,true));
      add('trim',face([[side*.282,.685],[side*.888,.685],[side*.888,.724],[side*.282,.724]],REAR+.018));
    }
  }
  if (muscle) {
    // Recess the four halo lamps into one continuous upper grille.
    add('trim', face([[-.378,.825],[-.378,1.035],[.378,1.035],[.378,.825]], FRONT-.018, true));
    add('trim', face([[-.33,.88],[-.33,1.035],[.33,1.035],[.33,.88]], REAR+.026));
    if (detailed) {
      for (const side of [-1,1]) {
        // Two shallow rounded slots between the inboard lamp rings.
        add('alloy',tintGeometry(surface(28,1,(u,v) => {
          const a = u*Math.PI*2;
          const curve = (x: number) => Math.sign(x)*Math.abs(x)**.38;
          return [side*(.211+(.183+.008*v)*curve(Math.cos(a))),
            .926+(.033+.008*v)*curve(Math.sin(a)),FRONT-.027];
        },side<0),'#768491'));
        add('alloy',tintGeometry(surface(6,1,(u,v) =>
          sidePoint(.682+.019*v,1.758+.194*u,side,vehicle,.009),side>0),'#7e1d1a'));
      }
      // The flush metal filler is on the driver's rear quarter only.
      const filler = (inner: number, outer: number, offset: number) => surface(20,2,(u,v) => {
        const a=2*Math.PI*u, r=THREE.MathUtils.lerp(inner,outer,v);
        return sidePoint(1.1+r*Math.cos(a),1.394+r*archStretch(vehicle)*Math.sin(a),-1,vehicle,
          offset+.008*Math.sin(Math.PI*v));
      });
      add('trim',filler(.001,.085,.005));
      add('alloy',tintGeometry(filler(.054,.081,.012),'#c8ced2'));
      add('alloy',tintGeometry(filler(.001,.046,.012),'#6a7780'));
    }
  }
  const valance = utility ? 0.398 : coupe ? 0.26 : 0.312;
  // Roll the painted bumper out from the boot sill, then back under the
  // reflector. Leave the diffuser and the pipe mouths in shadow below it.
  const bumperDepth = utility || van ? .109 : coupe ? .068 : .086;
  const bumperLip = coupe ? .555 : utility || van ? .562 : muscle ? .508
    : retro ? .438 : hatch === 'swift' ? .587 : hatch === 'falcon' ? .579 : roadster ? .424 : .534;
  const bumperSections = [
    [valance, -.012], [valance + .037, .044],
    [bumperLip - .026, .048], [bumperLip, bumperDepth],
    [.642, bumperDepth], [.669, bumperDepth - .012], [.697, -.005],
  ];
  // Sink both ends inside the actual quarter panels. Their width changes
  // with sill height, wheel clearance and the flare of each body.
  const bumperWidths = bumperSections.map(([y]) => sidePoint(y, REAR, 1, vehicle, -.026)[0]);
  function bumperPoint(row: number, u: number): Point {
    const [y, depth] = bumperSections[row];
    const t = u * 2 - 1, end = Math.abs(t);
    const tuck = THREE.MathUtils.smoothstep(end, .76, 1);
    const rise = (hatch === 'falcon' ? .014 : utility ? .012 : .036) * (1 - THREE.MathUtils.smoothstep(end, .44, .78));
    const sillDrop = row >= 4 ? .037*(1-THREE.MathUtils.smoothstep(end,.32,.66)) : 0;
    return [bumperWidths[row] * t, y + (row === 2 || row === 3 ? rise : 0) - sillDrop,
      REAR + depth * (1 - tuck) - .023 * tuck];
  }
  const bumperSteps = detailed ? (coupe ? 24 : 30) : (coupe || cabBody ? 6 : 8);
  const bumperBand = (first: number, last: number) => surface(bumperSteps,
    (last-first)*(detailed ? 2 : 1), (u,v) => {
      const row = first + v*(last-first), i = Math.round(row);
      if (!detailed || row===0 || row===6) return bumperPoint(i,u);
      // Blend through the paint/trim break using the same neighbouring
      // stations on both sides. Preserve the two mounting edges.
      const a = bumperPoint(Math.max(0,i-1),u), b = bumperPoint(i,u), c = bumperPoint(Math.min(i+1,6),u);
      const t = row-i+.5;
      const axis = (j:number) => b[j]+.5*((a[j]-b[j])*(1-t)**2+(c[j]-b[j])*t*t);
      return [axis(0),axis(1),axis(2)];
    });
  add('trim', bumperBand(0, 3));
  add(truck || raid || van || prototype ? 'trim' : 'paint', bumperBand(3, 6));
  for (const side of [-1, 1]) {
    if (cabBody) addUtilityLighting(cabBody,side,FRONT,REAR,detailed,add,face);
    if (retro || muscle) {
      const lamp = retro ? [[0.436, 1.009], [0.86, 1.009], [0.86, 0.922], [0.436, 0.922]]
        : [[0.36, 1.035], [0.875, 1.025], [0.885, 0.825], [0.36, 0.825]];
      if (detailed) {
        // The headlamp backing returns into the paint instead of hovering above it.
        for (let i = 0; i < lamp.length; i++) {
          const [x, y] = lamp[i], [xx, yy] = lamp[(i + 1) % lamp.length];
          add('trim', surface(Math.ceil(Math.hypot(xx - x, yy - y) / 0.072), 1, (u, v) =>
            [side * THREE.MathUtils.lerp(x, xx, u), THREE.MathUtils.lerp(y, yy, u), FRONT - 0.018 + v * 0.032], side > 0));
        }
      }
      add('trim', lampSeat(face(lamp.map(([x, y]) => [x * side, y]), FRONT - 0.018, true)));
      if (muscle) {
        for (const x of [0.532, 0.75]) {
          add('light', new THREE.TorusGeometry(.078,.009,4,detailed ? 20 : 10).translate(side*x,.93,FRONT-.03));
          add('alloy', tintGeometry(new THREE.CircleGeometry(.071, detailed ? 20 : 10)
            .rotateY(Math.PI).translate(side*x,.93,FRONT-.024), '#29343e'));
          add('light', detailed
            ? new THREE.SphereGeometry(0.031, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.2, 1).rotateX(-Math.PI / 2).translate(side * x, 0.93, FRONT - 0.037)
            : new THREE.CircleGeometry(0.031, 10).rotateY(Math.PI).translate(side * x, 0.93, FRONT - 0.037));
        }
      } else {
        add('light',face([[side*.48,.982],[side*.798,.982],[side*.798,.949],[side*.48,.949]],FRONT-.027,true));
        add('trim',face([[side*.641,.518],[side*.828,.52],[side*.857,.612],[side*.636,.612]],FRONT-.02,true));
        add('alloy',tintGeometry(face([[side*.706,.556],[side*.785,.555],
          [side*.785,.583],[side*.706,.584]],FRONT-.024,true),'#9aa4a8'));
      }
      if (muscle) {
        const x = side*.788;
        add('trim',new THREE.CircleGeometry(.079,detailed ? 20 : 10).rotateY(Math.PI).translate(x,.567,FRONT-.021));
        add('alloy',tintGeometry(new THREE.RingGeometry(.041,.052,detailed ? 20 : 10)
          .rotateY(Math.PI).translate(x,.567,FRONT-.024),'#84909a'));
      }
      if (detailed) add('alloy', tintGeometry(blenderPart('lamp-reveal', side < 0).translate(0, 0, REAR), '#57616b'));
      add('trim', lampSeat(face([[side * 0.32, 1.035], [side * 0.885, 1.025], [side * 0.885, 0.87], [side * 0.32, 0.88]], REAR + 0.026)));
      if (retro) {
        // Recess the round elements in a rectangular smoked panel and
        // reserve a separate amber chamber at each outer end.
        add('alloy',tintGeometry(face([[side*.784,.884],[side*.877,.881],
          [side*.877,1.016],[side*.784,1.022]],REAR+.037),'#ca5722'));
        for (const x of [.491,.681]) {
          // Fit each ribbed lens to the curved tail cap. Its centre and
          // annular reflector have separate crowns.
          const lens = (r0: number,r1: number,depth: number) =>
            surface(detailed ? 24 : 10,detailed ? 3 : 1,(u,v) => {
              const a = Math.PI*2*u, r = THREE.MathUtils.lerp(r0,r1,v);
              return [side*(x+Math.cos(a)*r),.948+Math.sin(a)*r,REAR+depth+.007*(1-v*v)];
            },side>0);
          add('brake',lens(.001,.069,.043));
          if (detailed) {
            add('alloy',tintGeometry(lens(.069,.078,.042),'#6f3034'));
            for (let j=-3; j<=3; j++) add('alloy',tintGeometry(surface(1,4,(u,v) => {
              const dx = .016*j+.0025*(u-.5), dy = (2*v-1)*Math.sqrt(.064**2-dx**2);
              return [side*(x+dx),.948+dy,REAR+.054-.007*(dx*dx+dy*dy)/.069**2];
            },side<0),'#c34d45'));
          }
        }
        if (detailed) {
          add('alloy',tintGeometry(face([[side*.424,.876],[side*.732,.876],
            [side*.732,.898],[side*.424,.898]],REAR+.046),'#bd2432'));
          add('alloy',tintGeometry(face([[side*.349,.911],[side*.394,.911],
            [side*.394,.994],[side*.349,.994]],REAR+.042),'#b8c7ce'));
        }
      } else {
        // Two closed, rounded light guides separated by the dark centre panel.
        if (detailed) {
          add('alloy',tintGeometry(face([[side*.221,.934],[side*.809,.934],
            [side*.809,.967],[side*.221,.967]],REAR+.036),'#7a8490'));
          add('trim',face([[side*.487,.881],[side*.504,.881],[side*.504,1.034],[side*.487,1.034]],REAR+.053));
        }
        add('brake', surface(detailed ? 40 : 20, detailed ? 4 : 1, (u,v) => {
          const phase = Math.PI*2*u;
          const rounded = (x:number) => Math.sign(x)*Math.abs(x)**.39;
          const rim = (v-.5)*.024;
          return [side*(.519+(.328+rim)*rounded(Math.cos(phase))),
            .953+(.055+rim)*rounded(Math.sin(phase)), REAR+.038+.006*Math.sin(Math.PI*v)];
        },side>0));
      }
    } else if (!prototype && !cabBody) {
      sweptTailLamp(vehicle, side, detailed, add);
    }
    if (detailed) {
      // Small amber corner marker under the headlamp and a return along the fender.
      const markerZ = coupe ? -1.733 : -1.99;
      add('alloy', tintGeometry(surface(1, 5, (u, v) =>
        sidePoint(0.812 + u * 0.023 + v * 0.012, markerZ + v * 0.102, side, vehicle, 0.009), side < 0), '#fb8831'));
      // Reflectors are passive, including during braking.
      if (!prototype && !supercar && !van) add('alloy', tintGeometry(surface(8, 2, (u, v) => {
        const t = (4 + u) / 6;
        const tuck = THREE.MathUtils.smoothstep(t, .76, 1);
        if (vehicle.body === 'coupe') {
          return [side*(.489+.292*u),.502+.031*u+.014*v,REAR+.062-.013*u+.003*Math.sin(Math.PI*v)];
        }
        return [side * bumperWidths[4] * t, .611 + .007*u + .021*v,
          REAR + bumperDepth * (1-tuck) - .023*tuck + .007 + .003*Math.sin(Math.PI*v)];
      }, side < 0), '#bc1c29'));
      const [portX,portY] = carExhaustPorts(vehicle)[side < 0 ? 0 : 1];
      const sizeY = roadster ? .701 : supercar ? 1.215 : 1;
      const sizeX = sizeY * vehicle.scale[1] / vehicle.scale[0] * (wagon ? 1.409 : 1);
      if (muscle) {
        // A rounded rectangle with a rolled stainless rim and a recessed
        // dark throat, centred on the existing exhaust hard point.
        const rounded = (a: number) => Math.sign(a)*Math.abs(a)**.43;
        add('alloy',surface(24,5,(u,v) => {
          const [radius,z] = [[1,-.133],[1,.009],[.966,.022],[.877,.022],[.822,.014],[.822,-.014]][Math.round(5*v)];
          const a = Math.PI*2*u;
          return [portX+.142*radius*rounded(Math.cos(a)),portY+.061*radius*rounded(Math.sin(a)),EXHAUST_Z+z];
        }));
        // The fan keeps a single vertex at each end of the opening.
        const throat = new THREE.CircleGeometry(1,24);
        const p = throat.getAttribute('position');
        for (let i=0; i<p.count; i++) {
          p.setXYZ(i,portX+.119*rounded(p.getX(i)),portY+.051*rounded(p.getY(i)),EXHAUST_Z);
        }
        add('trim',throat);
      } else {
        if (!utility && !van) {
          // The estate has oval outlets. Keep both rings concentric with
          // each tip, including the roadster's smaller right-hand pair.
          add('alloy', tintGeometry(surface(26, 2, (u,v) => {
            const radius = .075 + v*.033, a = 2*Math.PI*u;
            return [portX + Math.cos(a)*radius*sizeX, portY + Math.sin(a)*radius*sizeY,
              REAR + (prototype ? .037 : 0) + (v === .5 ? .076 : v === 0 ? .052 : .043)];
          }, true), '#4b535a'));
        }
        add('alloy', blenderPart('tailpipe').scale(sizeX,sizeY,1).translate(portX,portY,EXHAUST_Z));
        add('trim', new THREE.CircleGeometry(.057,28).scale(sizeX,sizeY,1).translate(portX,portY,EXHAUST_Z));
      }
    }
  }
  if (sportsBody(vehicle)) addSportsRear(vehicle.body,REAR,detailed,add);
  if (detailed) {
    if (!prototype && !van && !raid) add('alloy', face([[-0.067, 0.952], [0, 0.926], [0.067, 0.952], [0, 0.976]], REAR + 0.034)
      .translate(0,hatch === 'falcon' ? .053 : wagon ? .104 : 0,0));
    if (!coupe) {
      const badgeLift = truck ? .122 : utility ? .056 : 0;
      add('trim', face([[-.061,.932],[0,.9],[.061,.932],[0,.966]], FRONT-.011,true).translate(0,badgeLift,0));
      add('alloy', face([[-.049,.932],[0,.909],[.049,.932],[0,.954]], FRONT-.015,true).translate(0,badgeLift,0));
    }
    for (const side of [-1, 1]) {
      // Only steering calipers need independent transforms. Keep the rear
      // pair and static studio models batched with the metal fittings.
      for (const axle of AXLES) {
        const radius = rimRadius(vehicle.body);
        const casting = blenderPart('caliper', side < 0).scale(1, radius, radius);
        const part = merge([
          tintGeometry(casting, utility ? '#ffae29' : vehicle.body === 'supercar' ? '#ffce22' : '#ff3520'),
          ...[-1,1].map(sign => tintGeometry(new THREE.CircleGeometry(.006, 6)
            .rotateY(side * Math.PI / 2).translate(side * .119, sign * radius * .18, radius * .718), '#ced4da')),
          tintGeometry(surface(1, 1, (u,v) => [side * .114, (u-.5)*radius*.165,
            radius*(.66+v*.172)], side < 0), '#242932'),
        ]);
        markCaliper(part, casting.attributes.position.count);
        if (hubs && axle < 0) {
          const caliper = new THREE.Mesh(part.scale(WHEEL_WIDTH_SCALE, 1, 1), materials.alloy);
          bindCalipers(caliper, [part]);
          caliper.name = 'front-caliper';
          hubs[side < 0 ? 0 : 1].add(caliper);
        } else {
          add('alloy', part.scale(WHEEL_WIDTH_SCALE * vehicle.scale[1] / vehicle.scale[0], 1, archStretch(vehicle))
            .translate(side * halfTrack(vehicle), WHEEL_RADIUS, axle));
        }
      }
      if (vehicle.id === 'falcon' || raid || vehicle.body === 'coupe') {
        add('trim', surface(8, 1, (u, v) => {
          const z = THREE.MathUtils.lerp(-1.72, -1.2, u); const x = side * (0.43 + v * 0.19);
          return [x, bonnetY(x, z, vehicle) + 0.005, z];
        }, side < 0));
        for (const z of [-1.59, -1.45, -1.31]) add('paint', tube([[side * 0.43, bonnetY(0.43, z, vehicle) + 0.01, z],
          [side * 0.62, bonnetY(0.62, z, vehicle) + 0.01, z]], 0.009, 1));
      }
    }
    const kick = supercar ? .125 : roadster ? .084 : muscle ? .104 : .095;
    // Seat the blades and the ramp together behind the painted bumper.
    const rampEnd = Math.min(2.21, REAR + bumperDepth - .016);
    add('trim', surface(coupe ? 8 : 14, 16, (u,v) => {
      const t = 2*v-1;
      const crown = .022*t**4 + (utility || van ? 0 : .024*Math.sin(2*Math.PI*t)**2);
      return [.62*t, valance+u*u*(kick+crown), THREE.MathUtils.lerp(1.82,rampEnd,u)-.045*u*t**4];
    }));
    // A central metal skid plate instead of track diffuser strakes on
    // high-clearance trucks. Keep the exhaust outlets outside its edges.
    if (utility || van) add('alloy', tintGeometry(surface(42,5,(u,v) => {
      const t = 2*u - 1;
      const [y,z] = [[-.012,-.14],[.002,.061],[.016,.069],[.061,.073],[.075,.069],[.089,.035]][Math.round(v*5)];
      const ribs = Math.cos(Math.PI*t*(raid ? 4 : 3))**6;
      return [t*(.407+.063*v),valance + y + .029*t*t,REAR+z+.012*ribs*Math.sin(Math.PI*v)];
    }), van ? '#252d31' : suv ? '#46505c' : '#88959c'));
    else if (hatch === 'swift') {
      add('alloy',tintGeometry(face([[-.114,.471],[.114,.471],[.086,.419],[-.086,.419]],REAR+.067),'#cd1a29'));
    } else if (hatch === 'falcon') {
      for (const height of [.418,.475,.532]) add('alloy',tintGeometry(surface(12,1,(u,v) => {
        const t = u*2-1;
        return [.496*t,height+.014*v+.014*t*t,REAR+.061+.011*v];
      }),'#47535e'));
    } else if (!roadster && !prototype && !muscle && !retro) for (const x of wagon ? [-.29,0,.29]
      : vehicle.body === 'coupe' ? [-.434,.434] : supercar ? [-.41,-.171,.171,.41] : [-.55,-.27,0,.27,.55]) {
      // The source vane spans z=1.80..2.255. Keep its forward mounting point.
      const tip = rampEnd-.045*(x/.62)**4;
      const vane = blenderPart('vane').translate(0,-.405,-1.80)
        .scale(1,.82,(tip-1.80)/.455).translate(x,valance,1.80);
      add(coupe && Math.abs(x) > 0.5 ? 'accent' : 'trim', vane);
    }
    add('trim', fitting([.517, .153, .018], [0, REAR_PLATE[1], REAR_PLATE[2] - .012], .006));
    const jamb = hatch === 'falcon' ? .501 : wagon ? .615 : coupe ? .484 : .562;
    if (suv || truck) for (const side of [-1,1]) {
      const outer = suv ? .645 : .678;
      add('trim',surface(12,1,(u,v) => [side*u*outer,.67+.011*u**10+.007*v,REAR+.013],side<0));
      add('trim',surface(1,8,(u,v) =>
        [side*(outer+.007*u+.009*v),.68+v*(suv ? .209 : .442),REAR+.014],side<0));
    }
    if (!prototype && !supercar && !cabBody) for (const side of [-1,1]) add('trim', tube([[0,.658,REAR+.006],
      [side*(jamb-.074),.688,REAR+.006],[side*jamb,.727,REAR+.006],
      [side*(jamb+.025),.873,REAR+.006]], .0035, 7));
    if (!utility && !van && !roadster && !muscle && !retro) for (const side of [-1, 1]) add('trim', tube(Array.from({ length: 9 }, (_, i): Point => {
      const z = THREE.MathUtils.lerp(rearBase + 0.035, 2.035, i / 8), x = side * THREE.MathUtils.lerp(0.82, 0.78, i / 8);
      return [x, bonnetY(x, z, vehicle) + 0.008, z];
    }), 0.0035, 8));
  }

  if (roadster) {
    addRoadster(add, detailed, animatedDriver);
  } else if (van) {
    addVan(add, detailed);
  } else if (prototype) {
    addPrototype(add, detailed);
    add('trim', airfoil(2.13, 0.395, 0.087, [0, 1.713, 1.89], detailed), true);
    // Painted nose band and extraction slots follow the raised front wheel pods.
    for (const side of [-1, 1]) {
      add('accent', surface(detailed ? 16 : 6, 1, (u, v) => {
        const z = NOSE_JOINT + .634 * u, x = side * (0.021 + v * (0.081 + 0.123 * u));
        return [x, bonnetY(x, z, vehicle) + 0.008, z];
      }, side < 0));
      if (!detailed) continue;
      for (let j = 0; j < 5; j++) add('trim', surface(5, 1, (u, v) => {
        const x = side * (0.754 + u * 0.263), z = -1.459 + j * 0.084 + u * 0.092 + v * 0.049;
        return [x, bonnetY(x, z, vehicle) + 0.012 + v * 0.009, z];
      }, side > 0));
    }
  } else if (retro) {
    addRetroBody(add, detailed);
  } else if (wagon) {
    addWagonBody(add, detailed);
  } else if (raid) {
    addRaidBody(add, detailed);
  } else if (truck) {
    // Tie the headboard to the bed rails. The outer skin already folds
    // down into the wheel tubs and the load floor.
    add('trim',new THREE.BoxGeometry(1.296,.034,1.446).translate(0,.81,1.276));
    // The upper gate uses the same corner roll as the lower rear panel.
    // Return its lip to the inside face of the load box.
    const gate = [[.939,1.072,2.087],[.949,1.129,2.136],[.958,1.317,2.153],
      [.942,1.35,2.14],[.911,1.356,2.116],[.893,1.351,2.002],[.884,.805,1.998]];
    add('paint',surface(detailed ? 20 : 8,6,(u,v) => {
      const [width,y,z] = gate[Math.round(v*6)];
      return [width*(2*u-1),y,z];
    }));
    for (const side of [-1,1]) {
      add('paint',surface(4,1,(u,v) => {
        const i = Math.round(u*4);
        const [width,y,z] = gate[i];
        const [w1,y1,z1] = gate[6];
        const [w2,y2,z2] = gate[5];
        const t = [0,.448,.849,.961,1][i];
        return v ? [side*THREE.MathUtils.lerp(w1,w2,t),THREE.MathUtils.lerp(y1,y2,t),
          THREE.MathUtils.lerp(z1,z2,t)] : [side*width,y,z];
      },side>0));
    }
    add('paint',new THREE.BoxGeometry(1.953,.204,.057).translate(0,1.231,.536),true);
    add('trim',tube([[-.734,.893,.677],[-.729,1.529,.68],[-.71,1.731,.68],[-.621,1.809,.68],
      [.621,1.809,.68],[.71,1.731,.68],[.729,1.529,.68],[.734,.893,.677]],.041,detailed ? 24 : 10));
    if (detailed) {
      for (const side of [-1,1]) {
        add('trim',tube([[side*.69,1.697,.68],[side*.877,1.346,1.088]],.031,1));
        add('trim',surface(14,3,(u,v) => {
          const [x,y] = [[.837,1.319],[.843,1.368],[.945,1.354],[.95,1.323]][Math.round(v*3)];
          return [side*x,y,.541+1.519*u];
        },side<0));
        add('trim',surface(12,1,(u,v) => sidePoint(.397+u*.848,.507+v*.011,side,vehicle),side<0));
      }
      for (let rib=-5;rib<=5;rib++)
        add('trim',new THREE.BoxGeometry(.036,.018,1.406).translate(rib*.108,.835,1.275));
      const spare = buildWheelGeometry('rival', 'truck');
      const correction = wheelLayout(vehicle).scale;
      for (const part of [spare.tyre, spare.rim]) {
        part.rotateZ(Math.PI / 2).scale(correction.x, 1, correction.z).translate(0, 1.024, 1.34);
      }
      spare.tyre.getAttribute('uv').array.fill(0);
      add('rubber', spare.tyre);
      add('alloy', spare.rim);
      add('trim', fitting([0.27, 0.06, 0.032], [0, 1.256, 2.154], 0.008));
    }
  } else if (suv) {
    // A full-height rear cabin, framed quarter windows and a shallow expedition rack.
    for (const side of [-1, 1]) {
      const x = side * 0.637;
      add('trim', tube([[x, roofHeight - 0.016, -0.446], [x, roofHeight + 0.078, -0.294],
        [x, roofHeight + 0.078, 1.036], [x, roofHeight - 0.016, 1.211]], 0.025, 8));
      for (const z of [-0.26, 1.02]) add('trim', fitting([0.061, 0.084, 0.122], [x, roofHeight + 0.027, z], 0.008));
    }
    for (const z of [-0.245, 0.173, 0.803, 1.024]) add('trim', tube([[-0.637, roofHeight + 0.076, z], [0.637, roofHeight + 0.076, z]], 0.022, 1));
    add('trim', fitting([0.29, 0.055, 0.025], [0, 1.08, REAR + 0.025], 0.008));
    if (detailed) {
      // Low roof cargo and a single snorkel stay within the shared collision footprint.
      add('trim', blenderPart('summit-pod').translate(0, roofHeight, 0.489));
      add('accent', blenderPart('summit-pod-accent').translate(0, roofHeight, 0.489));
      add('trim', tube([[1.035, 1.11, -1.01], [0.927, 1.3, -0.955],
        [roofWidth + 0.068, roofHeight - 0.085, roofFront - 0.048],
        [roofWidth + 0.064, roofHeight + 0.035, roofFront - 0.079]], 0.043, 8));
    }
  } else if (muscle) {
    // Fold the deck up into a full-width ducktail. Both lower edges
    // penetrate the lid, including where the outer quarters turn down.
    const tail = (u: number, v: number): Point => {
      const t = 2*u-1, x = t*.887;
      const [z,dy] = [[1.794,-.012],[1.871,.027],[1.968,.084],[2.017,.093],
        [2.031,.065],[2.012,-.024]][Math.round(5*v)];
      return [x,bonnetY(x,z,vehicle)+dy*(1-.22*t*t),z];
    };
    add('paint',surface(detailed ? 18 : 8,5,tail,true));
    for (const end of [0,1]) add('paint',surface(1,2,(u,v) =>
      tail(end,u ? 1-v*.4 : v*.4),end===1));
    // A tapered scoop grows out of the hood, with an open-looking recessed mouth.
    add('trim', surface(detailed ? 8 : 3, detailed ? 8 : 4, (u, v) => {
      const z = THREE.MathUtils.lerp(-1.54, -1.04, u), across = v * 2 - 1, x = across * (0.25 - u * 0.045);
      return [x, bonnetY(x, z, vehicle) - .009 + .235*(1-u*u)*(1-across**6), z];
    }));
    add('alloy', tintGeometry(surface(1, detailed ? 8 : 4, (u, v) => {
      const across = (v * 2 - 1) * 0.88, x = across * 0.25, z = -1.545;
      return [x, bonnetY(x,z,vehicle) - .005 + u*(.207*(1-across**6)), z];
    }), '#44525c'));
    // The matching roof bands are baked on the Blender crown.
    for (const side of [-1, 1]) {
      add('accent',surface(detailed ? 16 : 6,1,(u,v) => {
        const z = THREE.MathUtils.lerp(-2.01,frontBase-.132,u), x = side*(.13+v*.18);
        return [x,bonnetY(x,z,vehicle)+.006,z];
      },side<0));
    }
  } else if (hatch !== 'swift') {
    // Carry the rally wing behind the roof on a pair of quarter mounts.
    const wingY = supercar ? 1.76 : coupe ? 1.52 : roofHeight+.025;
    const wingZ = coupe ? 1.85 : roofRear+.337;
    const mountBottom = coupe ? bonnetY(0.7, wingZ, vehicle) - 0.014 : roofHeight-.345;
    const mountHeight = wingY - mountBottom;
    for (const side of [-1, 1]) {
      if (hatch === 'falcon') {
        // A swept triangular web seats against the painted C-pillar,
        // following the backlight down to the top of the quarter.
        const outline = [[1.282,1.395],[1.529,mountBottom],[1.606,wingY-.009],
          [1.466,wingY],[1.367,1.554],[1.249,1.482]];
        const shape = new THREE.Shape(outline.map(([z,y]) => new THREE.Vector2(-z,y)));
        const web = new THREE.ExtrudeGeometry(shape,{depth:.058,bevelEnabled:false});
        add('trim',web.rotateY(Math.PI/2).translate(side*.687-.029,0,0),true);
      } else {
        const support = !detailed
          ? new THREE.BoxGeometry(.055,mountHeight,.17).translate(side*.7,wingY-mountHeight/2,wingZ)
          : fitting([.055,mountHeight,.17],[side*.7,wingY-mountHeight/2,wingZ],.015);
        add('trim',support,true);
      }
      if (detailed) add('accent', blenderPart('fence').translate(side * 0.98, wingY, wingZ), true);
      else add('trim',new THREE.BoxGeometry(.045,.13,.34).translate(side*.98,wingY+.025,wingZ),true);
    }
    add('trim',airfoil(2,.33,.07,[0,wingY,wingZ],detailed),true);
    if (vehicle.id === 'falcon') {
      add('paint', blenderPart('falcon-scoop').translate(0, roofHeight, 0.03));
      add('trim', blenderPart('scoop-inlet').translate(0, roofHeight, 0.03));
    }
  }
  if (supercar || prototype) {
    for (const side of [-1,1]) {
      // Form the intake under the rear haunch. The return moves outward
      // from the recessed door skin, then rolls back into the wheel arch.
      const mouth = (u: number,v: number,offset: number): Point => {
        const z = prototype ? .29 + .573*u : .319 + .534*u;
        const lower = prototype ? .423 + .177*u**3 : .432 + .447*u**2.78;
        const upper = prototype ? .814+.195*u : section(z,vehicle)[3][1]-.002;
        return sidePoint(THREE.MathUtils.lerp(lower,upper,v),z,side,vehicle,offset);
      };
      add('trim',surface(detailed ? 11 : 4,detailed ? 4 : 3,(u,v) => mouth(u,v,detailed ? .015 : .021),side>0));
      if (detailed) {
        // Lower blade joins the floor to the duct, thickening at the throat.
        add('paint',surface(10,4,(u,v) => {
          const swell = Math.sin(Math.PI*u);
          const [x,y,z] = mouth(u,0,.011);
          const [dx,dy] = [[-.032,-.112],[.074,-.044],[.089,-.012],[.076,.012],[-.037,.021]][Math.round(4*v)];
          return [x+side*(dx*swell-.039*(1-swell)),y+dy,z];
        },side>0));
        if (supercar) {
          // Continue the rear cooling outlet onto the side of the quarter.
          add('trim',surface(5,4,(u,v) =>
            sidePoint(.665+.214*v,1.984+.136*u+.037*(1-v)*(1-u),side,vehicle,.012),side>0));
          for (let j=0; j<4; j++) add('alloy',tintGeometry(surface(4,1,(u,v) =>
            sidePoint(.689+.047*j+.009*v,2.016+.104*u,side,vehicle,.019),side>0),'#4b5157'));
          // A sloping buttress carries the roof into each rear wheel arch.
          const buttress = (u: number,v: number): Point => {
            const z = roofRear + u*1.177;
            const x = roofWidth + u*.201 + (v-.5)*(.065+.23*u);
            const base = bonnetY(x,z,vehicle);
            const ramp = THREE.MathUtils.lerp(roofEdge-.019,base,u) + .078*Math.sin(Math.PI*u);
            return [side*x,THREE.MathUtils.lerp(base-.022,ramp,1-(2*v-1)**4),z];
          };
          add('paint',surface(12,5,buttress,side<0));
          // The carbon upper blade stops at the painted shoulder.
          add('trim',surface(7,3,(u,v) => {
            const [x,y,z] = buttress(.091+.408*u+.068*v,.571+.384*v);
            return [x+side*.009,y+.005,z];
          },side<0));
        } else {
          for (let i=0; i<3; i++) add('alloy',tintGeometry(surface(4,1,(u,v) =>
            mouth(.137+.144*i+.155*u+.039*v,.102+.786*u,.035),side<0),'#5d6265'));
        }
      }
    }
  }
  if (supercar) {
    for (const z of [1.3, 1.44, 1.58, 1.72]) {
      add('trim', surface(detailed ? 6 : 3, 1, (u, v) => {
        const x = THREE.MathUtils.lerp(-0.65, 0.65, u), depth = z + v * 0.06;
        return [x, bonnetY(x, depth, vehicle) + 0.009, depth];
      }, true));
    }
  }
  if (detailed) {
    if (hatch && !wagon) {
      const foot = roofY(roofRear-.17)-hatches[hatch].drop;
      add('trim',tube([[0,foot-.011,roofRear-.17],[0,foot+.12,roofRear+.022]],.008,1));
    } else if (vehicle.body === 'coupe') add('trim', tube([
      [0, roofY(roofRear - 0.17) - 0.007, roofRear - 0.17], [0, roofHeight + 0.156, roofRear + 0.042]], 0.008, 1));
    // Two narrow bonnet stripes sit on the curved bonnet rather than floating above it.
    for (const offset of muscle || wagon || retro || roadster || cab || coupe ? [] : [-0.37, -0.24]) add('accent', surface(16, 1, (u, v) => {
      const z = THREE.MathUtils.lerp(-1.99, -1.07, u); const x = offset + v * 0.055;
      return [x, bonnetY(x, z, vehicle) + 0.005, z];
    }));
  }
  for (const [material, geometries] of parts) {
    const geometry = merge(geometries);
    if (detailed && material === materials.trim) {
      // Keep the seat indices before the undertray replaces part of the
      // index buffer. The backing vertices follow all later panel fits.
      const seats: number[][] = [];
      let start = 0;
      for (const g of geometries) {
        const end = start + (g.index?.count ?? g.attributes.position.count);
        if (g.userData.lampSeat) seats.push(Array.from(geometry.index!.array.subarray(start,end)));
        start = end;
      }
      if (seats.length) geometry.userData.lampSeats = seats;
      material.vertexColors = true;
      geometry.setAttribute('color',new THREE.Uint8BufferAttribute(new Uint8Array(geometry.attributes.position.count*3).fill(255),3,true));
      pressUndertray(geometry,vehicle);
    }
    shapeCabin(geometry, vehicle.id, belt, roofHeight);
    if (material === materials.paint) {
      // Blend across the cap seam and into the wheel arch, leaving the
      // shared perimeter and all mounting points exactly on the shell.
      const p = geometry.attributes.position;
      const blend = detailed ? new Float32Array(p.count) : undefined;
      if (blend) for (let i=0; i<p.count; i++) {
        const x = THREE.MathUtils.smoothstep(Math.abs(p.getX(i)),.42,.9);
        const z = THREE.MathUtils.smoothstep(Math.abs(p.getZ(i)),1.48,1.95);
        blend[i] = .5*x*z;
      }
      if (patches) blendReturns(geometry,group.position.y,patches,blend,vehicle.scale);
      finishPaintNormals(geometry,blend);
      if (vehicle.id==='relay') repairPanelSeams(geometry);
    } else if (patches && (material === materials.trim || material === materials.accent)) {
      blendReturns(geometry,group.position.y,patches,undefined,vehicle.scale);
    }
    if (detailed && material === materials.paint) shadePaint(geometry, .32, 1.14);
    if (detailed && material === materials.glass) shadeCarGlass(geometry, materials.glass, vehicle);
    else if (material instanceof THREE.MeshStandardMaterial && material.vertexColors && !geometry.hasAttribute('color')) tintGeometry(geometry, '#ffffff');
    if (!detailed && material === materials.glass) {
      const positions = geometry.getAttribute('position'), colors = geometry.getAttribute('color');
      for (let i = 0; i < positions.count; i++) {
        const t = THREE.MathUtils.clamp((positions.getY(i) - belt) / (roofHeight - belt), 0, 1);
        const shade = (.98 - .32*t) * (1 - .58*THREE.MathUtils.smoothstep(t,.74,1));
        colors.setXYZ(i, shade * .88, shade, Math.min(1,shade*1.08));
      }
    }
    if (material === materials.light || material === materials.brake) mapLampProfiles(geometry);
    packNormals(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    if (material === materials.alloy) bindCalipers(mesh, geometries);
    mesh.name = `vehicle-${Object.entries(materials).find(([, value]) => value === material)![0]}`; group.add(mesh);
  }
  shapeSideProfile(group, vehicle, true);
  finishDoors(group,vehicle,belt);
  return group;
}

/** Only the outer face needs a brake disc, hub and spokes. Apply before spin. */
export const playerWheelYaw = (center: THREE.Vector3) => center.x < 0 ? Math.PI : 0;

function tyreLettering(radius: number, segments: number) {
  const lettering = blenderPart('tyre-script');
  const points = lettering.getAttribute('position');
  const step = Math.PI * 2 / segments;
  // Follow the polygonal sidewall between the bead and the widest shoulder.
  for (let i = 0; i < points.count; i++) {
    const a = points.getZ(i) * 0.034 / (radius + 0.036);
    const r = radius + 0.023 + points.getY(i) * 0.024;
    const chord = Math.cos(step / 2) / Math.cos(a - (Math.floor(a / step) + 0.5) * step);
    const x = 0.17 + 0.01 * (r - radius - 0.01) / 0.047 + 0.0015;
    points.setXYZ(i, x, r * chord * Math.cos(a), r * chord * Math.sin(a));
  }
  lettering.computeVertexNormals();
  return lettering;
}

function spokeFinish(body: VehicleDefinition['body']) {
  switch (body) {
    case 'hatch': case 'raid': return new THREE.Color('#f2ce99');
    case 'retro': return new THREE.Color('#ffe8b7');
    case 'truck': case 'suv': case 'van': return new THREE.Color('#98a4af');
    case 'supercar': case 'prototype': return new THREE.Color('#8996a4');
    default: return new THREE.Color('#e2e8ed');
  }
}

function forgedRim(body: VehicleDefinition['body'], radius: number, spokes: number | RimStyle, lettering = true) {
  const count = typeof spokes === 'number' ? spokes : 0;
  const truck = ['truck', 'suv', 'raid', 'van'].includes(body);
  const fork = body === 'supercar' || body === 'coupe';
  const style = fork ? 'spoke-fork' : truck ? 'spoke-trail'
    : body === 'muscle' || body === 'retro' ? 'spoke-classic'
    : body === 'wagon' || body === 'roadster' ? 'spoke-blade'
    : body === 'prototype' ? 'spoke-sport' : 'spoke-rally';
  const rim: THREE.BufferGeometry[] = [];
  const add = (part: THREE.BufferGeometry, roughness: number, metalness: number, color?: string) => {
    coatPart(part, roughness, metalness);
    rim.push(color ? tintGeometry(part, color) : part);
  };
  if (lettering) add(tyreLettering(radius, TYRE_SEGMENTS), .62, 0, body === 'raid' || body === 'prototype' ? '#dcca9a'
    : body === 'van' || body === 'wagon' || body === 'roadster' ? '#666b71' : '#a8aaab');
  // Dark barrel and turned lip. The rolled edge catches a continuous bright highlight.
  const lip = blenderPart('rim').scale(1, radius, radius);
  const edge = tintGeometry(lip, '#ffffff').getAttribute('color');
  const positions = lip.getAttribute('position'), polish = wheelSurface(lip);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    polish.setXY(i, x < .17 ? .44 : x < .18 ? .26 : .16, x < .17 ? .56 : .89);
    if (x < .17) edge.setXYZ(i, .055, .075, .098);
    else if (x < .18) edge.setXYZ(i, .46, .52, .59);
  }
  rim.push(lip);
  add(surface(1, 24, (u, v) => [0.25 * u - 0.125, radius * 0.935 * Math.cos(2 * Math.PI * v),
    radius * 0.935 * Math.sin(2 * Math.PI * v)]), .46, .51, '#47535d');
  // The friction band and countersunk vent marks rotate behind the chassis-mounted caliper.
  const rotor = new THREE.RingGeometry(.059, radius * .826, 40).rotateY(Math.PI / 2).translate(.077, 0, 0);
  add(rotor, .37, .72, '#ffffff');
  if (typeof spokes !== 'number') rim.push(...rimSpokes(spokes, radius, .016, .154));
  const face = spokeFinish(body);
  const flank = new THREE.Color(truck ? '#303841' : '#454e59');
  const bevel = face.clone().lerp(new THREE.Color('#ffffff'), .6);
  for (let i = 0; i < count; i++) {
    const spoke = blenderPart(style, fork && i % 2 === 1);
    if (fork && i % 2 === 1) spoke.rotateY(Math.PI);
    const { normal, position } = spoke.attributes;
    const tint = tintGeometry(spoke, face).getAttribute('color'), finish = wheelSurface(spoke);
    // Blender exports the two bevel vertices between each web and crown.
    // Leave a polished arris along both edges and shade the cast root.
    for (let k = 0; k < normal.count; k++) {
      const nx = normal.getX(k), r = position.getY(k);
      const tone = nx < .55 ? flank : nx < .955 ? bevel : face;
      if (tone === flank) finish.setXY(k, .45, .56);
      else if (tone === bevel) finish.setXY(k, .17, .91);
      else finish.setXY(k, truck ? .35 : .25, .78);
      const light = r < .3 ? .54 : r > .9 ? .79 : 1;
      tint.setXYZ(k, light * tone.r, light * tone.g, light * tone.b);
    }
    const angle = (fork ? i - i % 2 : i) / count * Math.PI * 2;
    rim.push(spoke.scale(1, radius, radius).rotateX(angle));
  }
  // Open the hidden rear of the bell to pay for raised hexagonal fasteners.
  add(wheelProfile([[.063,.076,'#333d48'],[.153,.07,'#667380']], 16), .4, .58);
  add(new THREE.CircleGeometry(.07,16).rotateY(Math.PI / 2).translate(.153,0,0), .32, .74, '#808b95');
  add(wheelProfile([[.153,.036,'#67737e'],[.16,.029,'#ffffff']], 16), .17, .89);
  add(new THREE.CircleGeometry(.029,16).rotateY(Math.PI / 2).translate(.16,0,0), .21, .17, '#202932');
  const bolts = truck ? 6 : 5;
  for (let bolt = 0; bolt < bolts; bolt++) {
    const angle = (bolt + .5) / bolts * Math.PI * 2;
    const y = .052 * Math.cos(angle), z = .052 * Math.sin(angle);
    add(wheelProfile([[.1525,.015,'#151b21'],[.163,.009,'#65717d']], 6).translate(0,y,z), .35, .63);
    add(new THREE.CircleGeometry(.009,6).rotateY(Math.PI / 2).translate(.163,y,z), .19, .87, '#f3f5f7');
  }
  for (const part of rim) if (part !== rotor) part.getAttribute('uv').array.fill(0);
  return rim;
}

// Imported hubs have their own sidewall printing. Fit their actual bead and
// half-width in hub space so staggered axles and scaled models stay aligned.
export function customCarRim(body: VehicleDefinition['body'], style: RimStyle, bead?: number, halfWidth?: number) {
  const radius = bead ? .295 : rimRadius(body);
  const geometry = merge(forgedRim(body, radius, style, !bead));
  const scale = bead ? (bead + .004) / radius : 1;
  geometry.scale(halfWidth ? halfWidth / .18 : WHEEL_WIDTH_SCALE, scale, scale);
  packNormals(geometry);
  return geometry;
}

const TYRE_SEGMENTS = 40;

export function rimRadius(body: VehicleDefinition['body']) {
  switch (body) {
    case 'prototype': return .337;
    case 'roadster': return .307;
    case 'raid': return .251;
    case 'wagon': return .312;
    case 'supercar': return .345;
    case 'coupe': return .325;
    case 'truck': case 'suv': case 'van': return .267;
    case 'muscle': case 'retro': return .28;
    default: return .295;
  }
}

/** Rounded tyre shoulders, recessed barrels, open spokes and concentric rim lips. */
export function buildWheelGeometry(detail: Detail = 'player', body: VehicleDefinition['body'] = 'hatch') {
  const detailed = detail === 'player'; const segments = detailed ? TYRE_SEGMENTS : 16;
  const truck = body === 'truck' || body === 'suv' || body === 'raid' || body === 'van', coupe = body === 'coupe' || body === 'supercar' || body === 'prototype', muscle = body === 'muscle' || body === 'retro';
  const radius = rimRadius(body);
  const halfProfile = [[radius + 0.01, -0.17], [radius + 0.057, -0.18], [0.43, -0.157], [0.46, -0.105]];
  const tyreProfile = detailed
    ? [halfProfile[0], halfProfile[1], [.429,-.163], [.454,-.134], [.46,-.08], [.46,.106], [.428,.158], [radius+.01,.17]]
    : [...halfProfile, ...halfProfile.slice().reverse().map(([r,width]) => [r,-width])];
  const casing = new THREE.LatheGeometry(tyreProfile.map(([r,width]) => new THREE.Vector2(r,width)),segments)
    .rotateZ(Math.PI / 2);
  // The sidewalls fall into shadow towards the bead. Keep this gradient
  // on distant tyres even when their tread maps are omitted.
  const profileUV = [0,.125,.24,.31,.41,.62,.755,1];
  const shade = detailed ? [.41,.78,.91,.98,1,1,.91,.41] : [.41,.76,.91,1,1,.91,.76,.41];
  const uv = casing.getAttribute('uv');
  const color = tintGeometry(casing, '#ffffff').getAttribute('color');
  for (let i = 0; i < uv.count; i++) {
    const station = i % tyreProfile.length, grey = shade[station];
    if (detailed) uv.setXY(i, uv.getX(i)*4, profileUV[station]);
    color.setXYZ(i,grey,grey,grey);
  }
  const rubber: THREE.BufferGeometry[] = [casing];
  const spokeCount = body === 'roadster' ? 7 : body === 'prototype' ? 8 : coupe ? 10 : muscle ? 5 : truck ? 6 : 8;
  const rim = detailed ? forgedRim(body, radius, spokeCount) : [];
  for (const side of [-1, 1]) {
    if (!detailed || side > 0) rubber.push(new THREE.CircleGeometry(radius - .02, detailed ? 20 : segments)
      .rotateY(side * Math.PI / 2).translate(side * (detailed ? -.09 : .075), 0, 0));
    if (detailed) {
      if (body === 'raid') rubber.push(...raidTread(side));
      continue;
    }
    // Low-detail wheels remain double-faced for instanced opponents and the pickup spare.
    const lip = wheelProfile([[.168,radius+.016,'#a0abb4'],[.18,radius,'#ffffff'],
      [.14,radius-.019,'#343e47']], segments);
    rim.push(side < 0 ? lip.rotateY(Math.PI) : lip);
    const face = spokeFinish(body);
    for (let spoke = 0; spoke < spokeCount; spoke++) {
      const split = coupe && body !== 'prototype';
      const angle = (split ? spoke - spoke % 2 : spoke) / spokeCount * Math.PI * 2;
      const blade = surface(2, 1, (u, v) => {
        const r = THREE.MathUtils.lerp(.059, radius - .008, u);
        const sweep = split ? (spoke % 2 ? 1 : -1) * (.072 + u * .12) : truck || muscle ? 0 : u*u * .14;
        const theta = angle + sweep + (v - .5) * (muscle ? .32 : truck ? .27 : split ? .095 : .15);
        return [side * (.124 + u * (.102 - u * .06)), Math.cos(theta) * r, Math.sin(theta) * r];
      }, side < 0);
      const tint = tintGeometry(blade, face).getAttribute('color');
      for (let i = 0; i < tint.count; i++) {
        const light = i < 2 ? .37 : i < 4 ? 1 : .72;
        tint.setXYZ(i, light * face.r, light * face.g, light * face.b);
      }
      rim.push(blade);
    }
  }
  if (!detailed) rim.push(tintGeometry(new THREE.CylinderGeometry(0.068, 0.068, 0.313, 8).rotateZ(Math.PI / 2), '#78858f'));
  // Reserve the map's neutral row for hubs and separately moulded lugs.
  if (detailed) for (const part of rubber.slice(1)) part.getAttribute('uv').array.fill(0);
  const tyre = merge(rubber).scale(WHEEL_WIDTH_SCALE, 1, 1);
  const wheel = merge(rim).scale(WHEEL_WIDTH_SCALE, 1, 1);
  // A low-detail spare can still be transformed and merged into the pickup body.
  if (detailed) { packNormals(tyre); packNormals(wheel); }
  return { tyre, rim: wheel };
}
