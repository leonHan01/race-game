import { watchRim } from './rim-blur';
import type { RimStyle } from '../content/rims';
import { rimSpokes } from './rim-spokes';
import { BIKE_WHEEL_RADIUS, BIKE_AXLES } from '../content/wheel-layout';
import type { WheelTravel } from './wheel-travel';
export { BIKE_WHEEL_RADIUS, BIKE_AXLES } from '../content/wheel-layout';
import { coatPart, wheelMaterial, wheelSurface } from './wheel-material';
import { contactShadow } from './ground-shadow';
import { bindCalipers, markCaliper } from './caliper-color';
import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { LIVERIES } from '../settings';
import { finishPaintNormals } from './finish-panels';
import { mapLampProfiles } from './lamp-profile';
import { applyDiffuser } from './vehicle-lamps';
import { applyVehiclePaint } from './vehicle-paint';
import { createVehicleMaterials, packNormals, shadePaint, type VehicleMaterials } from './vehicle-model';
import { bikePart, blenderPart } from './blender-parts';
import { addRoadBody, roadBike } from './road-bikes';
import { finalDrive, riderNumber, roadTread } from './motorcycle-details';
import { steeringSleeves } from './motorcycle-steering';
import { ExhaustFlames } from './exhaust-flames';
import { HelmetRibbons, mirrorVisor } from './helmet-ribbons';
import { ribbonPrint } from './ribbon-print';
import { defaultHelmet, helmets, type HelmetChoice } from '../content/helmets';
import { mergeVehicleGeometry, tintGeometry, treadBlock, wheelProfile } from './vehicle-geometry';

type Point = [number, number, number];
type Detail = 'player' | 'rival' | 'ghost';
type ShellSection = readonly [z: number, bottom: number, top: number, width: number];
export function motorcycleExhaustPort(vehicle: VehicleDefinition): Point {
  const fit = roadBike(vehicle.id);
  return fit ? [...fit.exhaust] : [0.35, vehicle.id === 'trail' ? 0.97 : 0.59, 1.04];
}

/** Closed cross-sections taper the tank, fairing and tail in all three axes. */
function smoothShell(sections: readonly ShellSection[], detailed: boolean): readonly ShellSection[] {
  if (!detailed) return sections;
  const curve = new THREE.CatmullRomCurve3(sections.map(([, bottom, top, width]) => new THREE.Vector3(bottom, top, width)), false, 'catmullrom', 0.35);
  return Array.from({ length: sections.length * 2 - 1 }, (_, i): ShellSection => {
    const row = Math.min(sections.length - 2, Math.floor(i / 2)), t = i / 2 - row;
    const point = curve.getPoint(i / (sections.length * 2 - 2));
    return [THREE.MathUtils.lerp(sections[row][0], sections[row + 1][0], t), point.x, point.y, Math.max(0.01, point.z)];
  });
}

function shell(sections: readonly ShellSection[], segments: number) {
  const positions: number[] = [], indices: number[] = [];
  sections.forEach(([z, bottom, top, width], row) => {
    for (let j = 0; j <= segments; j++) {
      const angle = j / segments * Math.PI * 2;
      positions.push(Math.sin(angle) * width, (top + bottom) / 2 + Math.cos(angle) * (top - bottom) / 2, z);
      if (row < sections.length - 1 && j < segments) {
        const a = row * (segments + 1) + j, b = a + segments + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  });
  // End fans close the shell without introducing a different material batch.
  for (const row of [0, sections.length - 1]) {
    const [z, bottom, top] = sections[row]; const center = positions.length / 3;
    positions.push(0, (bottom + top) / 2, z);
    for (let j = 0; j < segments; j++) {
      const a = row * (segments + 1) + j;
      indices.push(...(row === 0 ? [center, a, a + 1] : [center, a + 1, a]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal'); const average = new THREE.Vector3();
  // Both sides of the longitudinal seam have the same smooth normal.
  for (let row = 0; row < sections.length; row++) {
    const a = row * (segments + 1), b = a + segments;
    average.fromBufferAttribute(normals, a).add(new THREE.Vector3().fromBufferAttribute(normals, b)).normalize();
    normals.setXYZ(a, average.x, average.y, average.z); normals.setXYZ(b, average.x, average.y, average.z);
  }
  return geometry;
}

/** Project a fitting onto the actual triangles, including the coarse rival shell. */
function shellPoint(sections: readonly ShellSection[], segments: number, z: number, angle: number, offset = 0.006) {
  const row = Math.max(0, sections.findIndex((section, i) => i < sections.length - 1 && z >= section[0] && z <= sections[i + 1][0]));
  const u = THREE.MathUtils.clamp((z - sections[row][0]) / (sections[row + 1][0] - sections[row][0]), 0, 1);
  const sector = THREE.MathUtils.euclideanModulo(angle, Math.PI * 2) / (Math.PI * 2) * segments;
  const column = Math.floor(sector), v = sector - column;
  const point = (r: number, c: number) => {
    const [depth, bottom, top, width] = sections[r], theta = c / segments * Math.PI * 2;
    return new THREE.Vector3(Math.sin(theta) * width, (top + bottom) / 2 + Math.cos(theta) * (top - bottom) / 2, depth);
  };
  const a = point(row, column), b = point(row + 1, column), c = point(row, column + 1), d = point(row + 1, column + 1);
  const normal = u + v <= 1 ? b.clone().sub(a).cross(c.clone().sub(a)).normalize() : c.clone().sub(d).cross(b.clone().sub(d)).normalize();
  const position = u + v <= 1 ? a.clone().addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v)
    : d.clone().addScaledVector(c.clone().sub(d), 1 - u).addScaledVector(b.clone().sub(d), 1 - v);
  return { position: position.addScaledVector(normal, offset), normal };
}

/** Cut the graphic against each shell triangle so a broad panel cannot cut corners. */
function shellOverlay(sections: readonly ShellSection[], segments: number, outline: [number, number][], side: number) {
  type UV = [number, number];
  const positions: number[] = [];
  const clip = (polygon: UV[], a: UV, b: UV) => {
    const result: UV[] = [];
    const distance = (p: UV) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i], q = polygon[(i + 1) % polygon.length], dp = distance(p), dq = distance(q);
      if (dp >= 0) result.push(p);
      if ((dp >= 0) !== (dq >= 0)) {
        const t = dp / (dp - dq); result.push([THREE.MathUtils.lerp(p[0], q[0], t), THREE.MathUtils.lerp(p[1], q[1], t)]);
      }
    }
    return result;
  };
  for (let row = 0; row < sections.length - 1; row++) for (let column = 0; column < segments / 2; column++) {
    const a: UV = [sections[row][0], column / segments * Math.PI * 2];
    const b: UV = [sections[row + 1][0], a[1]];
    const c: UV = [a[0], (column + 1) / segments * Math.PI * 2];
    const d: UV = [b[0], c[1]];
    for (const triangle of [[a, b, c], [c, b, d]]) {
      let polygon = outline;
      for (let edge = 0; edge < 3; edge++) polygon = clip(polygon, triangle[edge], triangle[(edge + 1) % 3]);
      if (polygon.length < 3) continue;
      const centerZ = triangle.reduce((sum, p) => sum + p[0], 0) / 3;
      const centerAngle = triangle.reduce((sum, p) => sum + p[1], 0) / 3;
      const normal = shellPoint(sections, segments, centerZ, centerAngle).normal;
      // Clip the positive side once; reflection keeps both graphics truly symmetric.
      const vertex = ([z, angle]: UV) => {
        const point = shellPoint(sections, segments, z, angle, 0).position.addScaledVector(normal, 0.006);
        positions.push(point.x * side, point.y, point.z);
      };
      for (let i = 1; i < polygon.length - 1; i++) {
        vertex(polygon[0]); vertex(polygon[side > 0 ? i : i + 1]); vertex(polygon[side > 0 ? i + 1 : i]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Solid finishes need no texture coordinates. Leave the separate animated flame UVs intact.
function merge(parts: THREE.BufferGeometry[]) {
  const geometry = mergeVehicleGeometry(parts, 'solid');
  packNormals(geometry);
  return geometry;
}

function batch(group: THREE.Group, materials: VehicleMaterials) {
  const parts = new Map<keyof VehicleMaterials, THREE.BufferGeometry[]>();
  return {
    add(key: keyof VehicleMaterials, geometry: THREE.BufferGeometry) {
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key)!.push(geometry);
    },
    finish() {
      for (const [key, geometries] of parts) {
        if (key === 'glass') {
          // Preserve the smoked screen while giving the visor its own mirror tint.
          for (const part of geometries) if (!part.hasAttribute('color')) tintGeometry(part, materials.glass.color);
          materials.glass.color.set(0xffffff);
        }
        const geometry = merge(geometries);
        if (key === 'paint') {
          finishPaintNormals(geometry);
          if (materials.paint.vertexColors) shadePaint(geometry, .36, 1.38);
        }
        if (materials[key].vertexColors && !geometry.hasAttribute('color')) tintGeometry(geometry, '#ffffff');
        if (key === 'light' || key === 'brake') {
          mapLampProfiles(geometry);
          applyDiffuser(materials[key], key === 'light' ? 'head' : 'brake');
        }
        const mesh = new THREE.Mesh(geometry, materials[key]);
        if (key === 'alloy') bindCalipers(mesh, geometries);
        mesh.name = `motorcycle-${key}`; group.add(mesh);
      }
    },
  };
}

/** Open tyre beads meet a recessed barrel. All parts use the same X spin axis. */
function motorcycleWheels(id: VehicleDefinition['id'], detailed: boolean) {
  const enduro = id === 'trail';
  const segments = detailed ? 28 : 16;
  const crown = enduro ? 0.398 : BIKE_WHEEL_RADIUS;
  const casing = detailed
    ? [[-0.068, 0.261], [-0.103, 0.296], [-0.109, 0.346], [-0.078, crown - 0.019],
       [0, crown], [0.078, crown - 0.019], [0.109, 0.346], [0.103, 0.296], [0.068, 0.261]]
    : [[-0.066, 0.261], [-0.108, 0.342], [0, crown], [0.108, 0.342], [0.066, 0.261]];
  const tyreParts: THREE.BufferGeometry[] = [detailed && !enduro ? roadTread(casing, id)
    : wheelProfile(casing.map(([x,r]) => [x, r, r < .29 ? '#aaa' : enduro ? '#cfcfcf' : x ? '#e6e6e6' : '#fff']), segments)];
  if (enduro) {
    // Alternating shoulder blocks. The outer corners sit exactly on the rolling radius.
    const count = detailed ? 28 : 16, depth = detailed ? 0.064 : 0.096;
    const height = Math.sqrt(BIKE_WHEEL_RADIUS ** 2 - (depth / 2) ** 2);
    const thickness = detailed ? 0.071 : 0.099;
    const phase = Math.atan2(depth / 2, height);
    for (let i = 0; i < count; i++) {
      const block = treadBlock(0.135, thickness, depth);
      // The inward face is embedded in the casing.
      block.setIndex(Array.from(block.index!.array).filter((_, j) => j < 18 || j >= 24));
      if (detailed) {
        const shoulder = treadBlock(0.051, 0.042, 0.06);
        shoulder.setIndex(Array.from(shoulder.index!.array).filter((_, j) => j < 18 || j >= 24));
        const side = i % 2 ? -1 : 1;
        tyreParts.push(shoulder.rotateZ(-side * 0.42).translate(side * 0.082, 0.371, 0)
          .rotateX((i + 0.35) / count * 2 * Math.PI + phase));
      }
      tyreParts.push(block.translate(i % 2 ? 0.03 : -0.03, height - thickness / 2, 0).rotateX(i / count * 2 * Math.PI + phase));
    }
  }
  return { tyre: merge(tyreParts), rim: motorcycleRim(id, detailed) };
}

export function motorcycleRim(id: VehicleDefinition['id'], detailed: boolean, style?: RimStyle) {
  const enduro = id === 'trail';
  const segments = detailed ? 28 : 16;
  const lip = enduro || id === 'ember' ? '#e7bc71' : id === 'apex' ? '#ec693b' : '#e2e8ed';
  const rimParts: THREE.BufferGeometry[] = [wheelProfile([[.091,.281,lip],[.077,.245,'#354252'],
    [-.077,.245,'#354252'],[-.091,.281,lip]], segments)];
  const barrel = rimParts[0];
  const polish = wheelSurface(barrel);
  for (let i = 0; i < polish.count; i++) {
    polish.setXY(i, Math.abs(barrel.attributes.position.getX(i)) > .08 ? .19 : .43, .68);
  }
  if (detailed) {
    // Return the outer flanges into dark recessed axle ends on both sides.
    rimParts.push(coatPart(wheelProfile([[-.144,.034,'#56616e'],[-.15,.065,'#d6dce1'],
      [.15,.065,'#d6dce1'],[.144,.034,'#56616e']], 12), .28, .78));
    for (const side of [-1, 1]) {
      rimParts.push(coatPart(tintGeometry(new THREE.CircleGeometry(.034,12)
        .rotateY(side * Math.PI / 2).translate(side * .144,0,0), '#252e38'), .5, .19));
    }
  } else {
    rimParts.push(coatPart(new THREE.CylinderGeometry(.065,.065,.3,6).rotateZ(Math.PI / 2), .28, .78));
  }
  if (style) {
    rimParts.push(...rimSpokes(style, .265, .033));
  } else if (id === 'iron') {
    rimParts.push(coatPart(tintGeometry(new THREE.CylinderGeometry(.25,.25,.089,segments).rotateZ(Math.PI / 2), '#49515a'), .35, .61));
    if (detailed) for (const side of [-1, 1]) {
      rimParts.push(coatPart(new THREE.RingGeometry(.213,.227,segments).rotateY(side * Math.PI / 2)
        .translate(side * .047,0,0), .17, .92));
    }
  } else if (enduro || id === 'ember') {
    const count = detailed ? 20 : 12;
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const sign = i % 2 ? 1 : -1;
      const root = new THREE.Vector3(sign * 0.045, 0.06 * Math.cos(angle + sign * 0.64), 0.06 * Math.sin(angle + sign * 0.64));
      const outer = new THREE.Vector3(-sign * 0.035, 0.25 * Math.cos(angle), 0.25 * Math.sin(angle));
      const dir = outer.clone().sub(root);
      const spoke = new THREE.CylinderGeometry(.0045, .006, dir.length(), 4, 1, true)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()))
        .translate(...root.lerp(outer, .5).toArray());
      rimParts.push(coatPart(tintGeometry(spoke, sign > 0 ? '#f1f4f6' : '#9faeb9'), .22, .82));
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const spoke = tintGeometry(bikePart('spoke').rotateX(i * Math.PI / 3), id === 'apex' ? '#919da9' : '#d3dbe0');
      const { normal, color } = spoke.attributes;
      const finish = wheelSurface(spoke);
      for (let j = 0; j < color.count; j++) {
        const flank = Math.abs(normal.getX(j)) < .6;
        if (flank) color.setXYZ(j, .052, .07, .092);
        finish.setXY(j, flank ? .4 : .22, .79);
      }
      rimParts.push(spoke);
    }
  }
  for (const side of [-1, 1]) {
    const disc = new THREE.RingGeometry(detailed ? 0.115 : 0.062, 0.179, detailed ? segments : 12).rotateY(side * Math.PI / 2).translate(side * 0.065, 0, 0);
    rimParts.push(coatPart(tintGeometry(disc, '#889396'), .39, .73));
    if (detailed) {
      const track = new THREE.RingGeometry(.126,.134,segments)
        .rotateY(side * Math.PI / 2).translate(side*.066,0,0);
      rimParts.push(coatPart(tintGeometry(track, '#d2d5d4'), .23, .73));
    }
    if (detailed) for (let i = 0; i < 5; i++) {
      // The spoke ends disappear inside the hub and rotor.
      const web = new THREE.BoxGeometry(.015, .082, .023);
      web.setIndex(Array.from(web.index!.array).filter((_, n) => n < 12 || n >= 24));
      rimParts.push(coatPart(tintGeometry(web.translate(side * .058, .089, 0).rotateX(i * 2 * Math.PI / 5), '#646b71'), .41, .64));
    }
    if (detailed) for (let i = 0; i < 14; i++) {
      const angle = i * Math.PI / 7;
      // Use two triangles for each diamond instead of a four-triangle fan.
      rimParts.push(coatPart(tintGeometry(new THREE.PlaneGeometry(.0127,.0127).rotateZ(Math.PI / 4)
        .rotateY(side * Math.PI / 2).translate(side * .067, Math.cos(angle) * .157, Math.sin(angle) * .157), '#222d34'), .59, .18));
    }
  }
  return merge(rimParts);
}

/** Lean follows the interpolated steering pose, so pause and reset need no extra clock. */
export function motorcycleLean(speed: number, steering: number, driftAngle = 0) {
  speed = Math.abs(speed);
  const turnRate = Math.min(speed / 8, 1) * 1.2 / (1 + speed * 0.026);
  const lean = -steering * Math.min(0.65, Math.atan(speed * turnRate / 9.81));
  return THREE.MathUtils.clamp(lean + driftAngle * 0.18 * Math.min(1, speed / 10), -0.68, 0.68);
}

/** Two wheels, a leaning chassis and a helmeted rider. No textures or GPU work at construction. */
export class Motorcycle {
  readonly group = new THREE.Group();
  readonly suspension = new THREE.Group();
  readonly exhaust?: ExhaustFlames;
  readonly wheels: THREE.Group[] = [];
  private readonly rearBrakeMount?: THREE.Group;
  readonly frontAxle = new THREE.Group();
  private readonly materials: VehicleMaterials;
  private readonly steer: ReturnType<typeof steeringSleeves>;
  private readonly ribbons?: HelmetRibbons;
  private readonly chinVent: THREE.Vector3;

  constructor(readonly vehicle: VehicleDefinition, detail: Detail = 'player', color = LIVERIES[0].color,
    accent = LIVERIES[0].accent, readonly helmet: HelmetChoice = defaultHelmet) {
    this.materials = createVehicleMaterials(color, accent, detail === 'ghost' ? 'rival' : detail);
    this.group.name = `motorcycle-${vehicle.id}`;
    this.group.scale.set(...vehicle.scale);
    // Lean in world proportions. Keep root scale for the track contact and skid offsets.
    const pivot = new THREE.Group();
    pivot.name = 'Lean pivot';
    pivot.scale.setScalar(1).divide(this.group.scale);
    this.group.add(pivot);
    this.suspension.scale.copy(this.group.scale);
    pivot.add(this.suspension);
    const detailed = detail === 'player'; const enduro = vehicle.id === 'trail';
    const road = roadBike(vehicle.id), cruiser = vehicle.id === 'iron';
    const hipY = road?.hipY ?? 1.31, pegZ = road?.pegZ ?? 0.27;
    const gripY = road?.gripY ?? (enduro ? 1.41 : 1.28), gripZ = road?.gripZ ?? -0.66;
    const segments = detailed ? 16 : 8;
    const body = batch(this.suspension, this.materials);
    const box = (size: Point, p: Point) => new THREE.BoxGeometry(...size).translate(...p);
    const oval = (size: Point, p: Point) => {
      const small = Math.max(...size) < 0.2;
      return new THREE.SphereGeometry(1, detailed ? small ? 8 : 12 : 6, detailed ? small ? 5 : 8 : 4).scale(...size).translate(...p);
    };
    const bar = (a: Point, b: Point, radius: number) => {
      const start = new THREE.Vector3(...a); const end = new THREE.Vector3(...b);
      const direction = end.clone().sub(start);
      const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), detailed && radius >= .035 ? 7 : 5);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
      return geometry.translate(...start.add(end).multiplyScalar(0.5).toArray());
    };
    const limb = (a: Point, b: Point, startRadius: number, endRadius: number, depth = 1) => {
      const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
      const direction = end.clone().sub(start); const length = direction.length();
      const profile = [[0, -length / 2 - startRadius * 0.25], [startRadius * 0.8, -length / 2],
        [startRadius, -length * 0.34], [(startRadius + endRadius) / 2, 0], [endRadius, length * 0.36],
        [endRadius * 0.7, length / 2], [0, length / 2 + endRadius * 0.25]];
      const shape = new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), detailed ? 9 : 6);
      // Only one of each pair of triangles at the two poles has area.
      const stride = (profile.length - 1) * 6;
      shape.setIndex(Array.from(shape.index!.array).filter((_, i) => i % stride >= 3 && i % stride < stride - 3));
      return shape
        .scale(1, 1, depth).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()))
        .translate(...start.add(end).multiplyScalar(0.5).toArray());
    };
    const sidePanel = (points: number[][], width: number) => {
      // Profile lives in the Y/Z plane, with a narrow extrusion across the bike.
      const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(-z, y)));
      return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSegments: 1,
        bevelSize: 0.035, bevelThickness: 0.035, steps: 1, curveSegments: 1 }).rotateY(Math.PI / 2).translate(-width / 2, 0, 0);
    };
    const curve = (points: Point[], radius: number, steps = detailed ? 8 : 5) => new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))), steps, radius, detailed && radius > .021 ? 5 : 4, false);

    const exposed = road && road.id !== 'north';
    if (!exposed) {
      body.add('trim', oval([0.26, 0.28, 0.34], [0, 0.63, 0.03]));
      body.add('alloy', tintGeometry(bar([-0.3, 0.67, 0.02], [0.3, 0.67, 0.02], 0.18), '#77818a'));
    }
    for (const side of [-1, 1]) {
      body.add('alloy', bikePart('swingarm', side < 0));
      if (detailed) {
        body.add('trim', bikePart('swingarm-inset', side < 0));
        body.add('alloy', bar([side * 0.12, 0.42, 1.03], [side * 0.22, 0.42, 1.03], 0.04));
      }
      if (!exposed) {
        body.add('accent', bar([side * 0.23, 0.69, 0.22], [side * 0.19, 1.13, -0.57], 0.045));
        body.add('accent', bar([side * 0.19, 1.13, -0.57], [side * 0.15, 1.067, 0.72], 0.04));
      }
      const pegY = detailed ? 0.425 : 0.44;
      body.add('alloy', bar([side * 0.218, pegY, pegZ], [side * 0.432, pegY, pegZ], 0.024));
      body.add('alloy', bar([side * 0.178, cruiser ? 0.4 : 0.587, pegZ],
        [side * 0.231, pegY, pegZ], 0.026));
    }
    if (road) {
      addRoadBody(road.id, detailed, { add: body.add, box, oval, bar, curve });
    } else {
      const tankSections = smoothShell([[-0.66, 1.01, 1.13, 0.1], [-0.49, 0.99, 1.27, enduro ? 0.21 : 0.29],
        [-0.22, 1.01, 1.32, enduro ? 0.24 : 0.32], [0.08, 1.03, 1.24, 0.23], [0.27, 1.06, 1.14, 0.15]], detailed);
      body.add('paint', shell(tankSections, segments));
      body.add('trim', shell([[0.15, 1.08, 1.14, 0.16], [0.34, 1.08, 1.18, 0.21],
        [enduro ? 0.85 : 0.65, 1.13, 1.22, 0.18], [0.97, 1.17, 1.23, 0.12]], segments));
      body.add('paint', bikePart(enduro ? 'trail-tail' : 'apex-tail'));
      body.add('trim', bikePart('undertray'));
      body.add('trim', bikePart('plate-stay'));
      body.add('trim', box([0.229, 0.135, 0.026], [0, 0.97, 1.322]));
      if (detailed) {
        body.add('alloy', tintGeometry(box([0.206, 0.11, 0.009], [0, 0.97, 1.338]), '#f3e3c3'));
        body.add('alloy', riderNumber(vehicle.id, true));
      }
      for (const side of [-1, 1]) {
        body.add(enduro ? 'paint' : 'trim', bikePart('number-board', side < 0));
        body.add('accent', bikePart('side-stripe', side < 0));
        if (!enduro) body.add('brake', bikePart('apex-lens', side < 0));
      }
      if (enduro) {
        body.add('trim', box([0.247, 0.093, 0.102], [0, 1.195, 1.26]));
        body.add('brake', bikePart('trail-lens'));
      } else {
        body.add('trim', box([0.307, 0.079, 0.045], [0, 1.222, 1.26]));
      }
    }
    if (detailed && vehicle.id !== 'north') {
      const [x, y, z] = cruiser ? [0.095, 0.805, 1.34] : road ? [0.096, 1.048, 1.024] : [0.033, 1.073, 1.203];
      for (const side of [-1, 1]) {
        body.add('trim', bikePart('indicator', side < 0).translate(side * x, y, z));
        body.add('alloy', tintGeometry(bikePart('indicator-accent', side < 0)
          .translate(side * x, y, z), '#ff9536'));
      }
    }
    const exhaustPort = motorcycleExhaustPort(vehicle);
    const [ex, ey, ez] = exhaustPort;
    const inlet: Point = [ex, road ? ey - 0.042 : enduro ? 0.791 : 0.518, 0.528];
    const tip: Point = [ex, ey, ez - 0.064];
    body.add('alloy', curve([[0.14, 0.62, -0.25], [0.18, 0.38, -0.24], [0.3, 0.4, 0.36], inlet], 0.034));
    body.add('alloy', tintGeometry(bar(inlet, tip, 0.093), '#848d96'));
    body.add('trim', bar([ex, ey, ez - 0.08], exhaustPort, 0.056));
    if (detailed) {
      body.add('alloy', blenderPart('tailpipe').scale(1.09, 1.09, 0.67).translate(...exhaustPort));
      const axis = new THREE.Vector3(...tip).sub(new THREE.Vector3(...inlet)).normalize();
      for (const t of [0.12, 0.84]) {
        const center = new THREE.Vector3(...inlet).lerp(new THREE.Vector3(...tip), t);
        body.add('alloy', bar(center.toArray(), center.addScaledVector(axis, 0.023).toArray(), 0.097));
      }
    }
    if (detailed) { this.exhaust = new ExhaustFlames([exhaustPort]); this.suspension.add(this.exhaust.group); }

    if (enduro) {
      body.add('paint', shell([[-1.43, 1.03, 1.06, 0.075], [-1.19, 1.035, 1.105, 0.16],
        [-0.89, 1.01, 1.085, 0.19], [-0.66, 1.0, 1.025, 0.09]], segments));
      body.add('paint', shell([[-0.96, 1.12, 1.38, 0.13], [-0.86, 1.1, 1.45, 0.205], [-0.73, 1.16, 1.42, 0.15]], segments));
      body.add('trim', box([0.19, 0.21, 0.023], [0, 1.265, -0.973]));
      for (const y of [1.22, 1.3]) body.add('light', box([0.135, 0.045, 0.012], [0, y, -0.988]));
      if (detailed) {
        // Finned cylinder and the two rails carrying the skid plate.
        body.add('trim', box([0.347, 0.33, 0.238], [0, 0.714, -0.218]));
        for (const y of [0.61, 0.665, 0.72, 0.775, 0.83]) {
          body.add('alloy', tintGeometry(box([0.39, 0.023, 0.27], [0, y, -0.218]), '#78828a'));
        }
        for (const side of [-1, 1]) {
          body.add('alloy', bar([side * 0.14, 0.411, -0.324], [side * 0.14, 1.062, -0.481], 0.029));
        }
      }
      body.add('alloy', sidePanel([[-0.38, 0.48], [-0.28, 0.33], [0.28, 0.34], [0.37, 0.47]], 0.37));
      for (const side of [-1, 1]) {
        body.add('paint', bikePart('shroud', side < 0));
        body.add('accent', bikePart('shroud-stripe', side < 0));
        body.add('trim', bikePart('shroud-vent', side < 0));
      }
    } else if (!road) {
      const fairingSections = smoothShell([[-1.13, 1.08, 1.2, 0.13], [-0.94, 0.96, 1.34, 0.33],
        [-0.66, 0.62, 1.37, 0.37], [-0.41, 0.43, 1.16, 0.34], [-0.05, 0.39, 0.91, 0.29],
        [0.26, 0.47, 0.67, 0.19]], detailed);
      body.add('paint', shell(fairingSections, segments));
      // Open curved screen with a visible rim, instead of a solid oval blister.
      const screen = new THREE.SphereGeometry(1, segments, detailed ? 8 : 4, Math.PI * 1.13, Math.PI * 0.74, 0.28, 1.27);
      screen.scale(0.29, 0.34, 0.37).translate(0, 1.3, -0.47);
      body.add('glass', screen);
      for (const side of [-1, 1]) {
        if (detailed) body.add('trim', bikePart('winglet', side < 0));
        body.add('trim', curve([[side * 0.095, 1.174, -1.118], [side * 0.205, 1.217, -1.049], [side * 0.289, 1.247, -0.971]], 0.059));
        body.add('light', curve([[side * 0.09, 1.19, -1.175], [side * 0.205, 1.233, -1.108], [side * 0.29, 1.263, -1.023]], 0.013));
        body.add('trim', shellOverlay(fairingSections, segments, [[-0.62, Math.PI * 0.38], [0.12, Math.PI * 0.54],
          [0.12, Math.PI * 0.69], [-0.62, Math.PI * 0.6]], side));
        body.add('accent', shellOverlay(fairingSections, segments, [[-0.77, Math.PI * 0.3], [0.05, Math.PI * 0.48],
          [0.05, Math.PI * 0.525], [-0.77, Math.PI * 0.345]], side));
        if (detailed) for (const z of [-0.58, -0.28, 0.035]) {
          const sample = shellPoint(fairingSections, segments, z, side * Math.PI * 0.69, 0.009);
          body.add('alloy', tintGeometry(new THREE.CircleGeometry(0.011, 6)
            .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), sample.normal))
            .translate(...sample.position.toArray()), '#7a8791'));
        }
        body.add('trim', bar([side * 0.218, 1.32, -0.68], [side * 0.46, 1.43, -0.72], 0.017));
        body.add('paint', oval([0.087, 0.047, 0.11], [side * 0.48, 1.43, -0.73]));
        if (detailed) body.add('glass', oval([0.073, 0.035, 0.016], [side * 0.48, 1.433, -0.625]));
      }
      body.add('trim', sidePanel([[-0.39, 0.47], [0.28, 0.53], [0.28, 0.44], [-0.12, 0.36], [-0.36, 0.39]], 0.34));
    }

    // Rider leans with the chassis: boots on pegs, knees at the tank, hands on grips.
    const shoulderY = road?.shoulderY ?? (enduro ? 1.77 : 1.62);
    const shoulderZ = road?.shoulderZ ?? (enduro ? -0.05 : -0.27);
    const elbowZ = cruiser ? -0.092 : -0.3;
    const kneeZ = cruiser ? -0.263 : -0.02, kneeY = cruiser ? 0.858 : 0.89;
    body.add('trim', oval([0.225, 0.13, 0.2], [0, hipY - 0.04, 0.35]));
    const hip = new THREE.Vector3(0, hipY, 0.32);
    const shoulder = new THREE.Vector3(0, shoulderY - 0.055, shoulderZ + 0.09);
    const axis = shoulder.clone().sub(hip);
    const length = axis.length();
    const posture = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
    const suit = (part: 'jacket' | 'jacket-accent') =>
      bikePart(part).scale(1, length, 1).applyQuaternion(posture).translate(...hip.toArray());
    body.add('trim', suit('jacket'));
    body.add('accent', suit('jacket-accent'));
    if (detailed) body.add('accent', riderNumber(vehicle.id).scale(1, length, 1)
      .applyQuaternion(posture).translate(...hip.toArray()));
    body.add('trim', limb([0, shoulderY - 0.01, shoulderZ - 0.025], [0, shoulderY + 0.115, shoulderZ - 0.07], 0.083, 0.072));
    const head: Point = [0, shoulderY + 0.23, shoulderZ - 0.1];
    // The helmet is baked into the leaning chassis batch in suspension space.
    this.chinVent = new THREE.Vector3(...head).add(new THREE.Vector3(.113, -.129, -.194));
    const custom = helmet.style !== 'match' && detail !== 'ghost';
    if (!custom) {
      body.add('paint', bikePart('helmet').translate(...head));
      body.add('accent', bikePart('helmet-accent').translate(...head));
    }
    if (detailed) {
      body.add('trim', bikePart('chin-vent').translate(...head));
      body.add('trim', bikePart('helmet-vent').translate(...head));
    }
    const helmetBand = (start: number, length: number, size: Point) => new THREE.SphereGeometry(1,
      segments, detailed ? 4 : 3, Math.PI * 1.025, Math.PI * 0.95, start, length)
      .scale(...size).translate(...head);
    body.add('trim', helmetBand(1.045, 0.91, [0.201, 0.222, 0.235]));
    const visor = helmetBand(1.103, .745, [.205, .226, .24]);
    mirrorVisor(visor);
    body.add('glass', visor);
    if (enduro) body.add('trim', shell([[shoulderZ - 0.41, shoulderY + 0.36, shoulderY + 0.38, 0.12],
      [shoulderZ - 0.16, shoulderY + 0.38, shoulderY + 0.41, 0.18]], segments));
    for (const side of [-1, 1]) {
      body.add('trim', limb([side * 0.18, hipY - 0.05, 0.37], [side * 0.35, kneeY, kneeZ], 0.123, 0.092, 0.85));
      const knee: Point = [side * .35, kneeY, kneeZ], ankle: Point = [side * .33, .56, pegZ + .04];
      body.add('trim', limb(knee, ankle, .087, .064, detailed ? 1.08 : 1));
      if (detailed) {
        // Tapered shin armour follows the ankle angle on each frame.
        const axis = new THREE.Vector3(...knee).sub(new THREE.Vector3(...ankle));
        const mid = new THREE.Vector3(...ankle).addScaledVector(axis, .36);
        const height = axis.length();
        const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), axis.normalize());
        body.add('trim', new THREE.CylinderGeometry(.088, .065, height * .64, 8, 1, true)
          .scale(1, 1, 1.08).applyQuaternion(rotation).translate(...mid.toArray()));
        const lip = mid.addScaledVector(axis, height * .31);
        body.add('accent', new THREE.CylinderGeometry(.09, .089, .021, 8, 1, true)
          .scale(1, 1, 1.08).applyQuaternion(rotation).translate(...lip.toArray()));
        body.add('alloy', tintGeometry(new THREE.CircleGeometry(.016, 6).rotateY(side * Math.PI / 2)
          .translate(side * .212, head[1], head[2]), '#39414b'));
        const boot: Point = [side * 0.34, 0.5, pegZ];
        body.add('trim', bikePart('boot', side < 0).translate(...boot));
        body.add('accent', bikePart('boot-accent', side < 0).translate(...boot));
        const pad: Point = [side * 0.419, kneeY, kneeZ];
        body.add('trim', bikePart('slider', side < 0).translate(...pad));
        body.add('accent', bikePart('slider-accent', side < 0).translate(...pad));
        body.add('accent', oval([0.094, 0.067, 0.098], [side * 0.207, shoulderY - 0.032, shoulderZ + 0.054]));
        body.add('alloy', bikePart('heel-guard', side < 0).translate(side * 0.277, 0.54, pegZ));
        body.add('alloy', bar([side * 0.184, head[1], head[2]], [side * 0.211, head[1], head[2]], 0.029));
      } else {
        body.add('accent', oval([0.055, 0.09, 0.08], [side * 0.415, kneeY, kneeZ - 0.01]));
        body.add('trim', oval([0.091, 0.08, 0.18], [side * 0.34, 0.54, pegZ - 0.05]));
      }
    }
    if (detailed) {
      if (vehicle.id === 'apex') {
        const hump = hip.clone().lerp(shoulder, 0.67).addScaledVector(new THREE.Vector3(0, -axis.z, axis.y), 0.155);
        body.add('trim', new THREE.SphereGeometry(1, 12, 8).scale(0.094, 0.14, 0.052)
          .applyQuaternion(posture).translate(...hump.toArray()));
      }
      const capY = cruiser ? 1.28 : road ? 1.303 : 1.327;
      const capZ = exposed ? -0.35 : -0.22;
      body.add('alloy', new THREE.CylinderGeometry(0.075, 0.075, 0.012, 16).translate(0, capY, capZ));
      body.add('trim', box([0.08, 0.012, 0.024], [0, capY + 0.008, capZ]));
      body.add('alloy', bar([0, 0.51, 0.48], [0, cruiser ? 0.927 : 1.004, 0.48], 0.038));
      body.add('alloy', bar([-0.178, 0.554, 0.48], [0.178, 0.554, 0.48], 0.04));
      body.add('trim', finalDrive(BIKE_AXLES[1], BIKE_WHEEL_RADIUS));
      body.add('alloy', new THREE.RingGeometry(0.062, 0.14, segments).rotateY(-Math.PI / 2).translate(-0.137, BIKE_WHEEL_RADIUS, BIKE_AXLES[1]));
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        body.add('trim', new THREE.CircleGeometry(0.017, 6).rotateY(-Math.PI / 2)
          .translate(-0.139, BIKE_WHEEL_RADIUS + Math.sin(a) * 0.101, BIKE_AXLES[1] + Math.cos(a) * 0.101));
      }
      if (!cruiser) body.add('accent', curve(Array.from({ length: 37 }, (_, i): Point => [Math.cos(i / 36 * Math.PI * 10) * 0.065,
        0.66 + i / 36 * 0.29, 0.48 + Math.sin(i / 36 * Math.PI * 10) * 0.065]), 0.015, 36));
    }
    // Place the helmet's own paint after all livery-dependent vertices.
    let fixedPaintVertices = 0;
    if (custom) {
      const style = helmets[helmet.style];
      const shell = tintGeometry(bikePart('helmet').translate(...head), style.shell);
      const stripe = tintGeometry(bikePart('helmet-accent').translate(...head), style.trim);
      body.add('accent', shell);
      body.add('accent', stripe);
      fixedPaintVertices = shell.attributes.position.count + stripe.attributes.position.count;
    }
    if (detail !== 'ghost') {
      this.ribbons = new HelmetRibbons(detailed, head, helmet);
      this.materials.accent.color.set(0xffffff);
      this.materials.accent.vertexColors = true;
      this.materials.accent.side = THREE.DoubleSide;
      if (helmet.ribbons) {
        this.materials.accent.map = ribbonPrint();
        body.add('accent', this.ribbons.geometry);
      }
    }
    body.finish();
    if (this.ribbons) {
      const batch = this.suspension.getObjectByName('motorcycle-accent') as THREE.Mesh;
      this.ribbons.bind(batch.geometry, fixedPaintVertices);
      this.ribbons.setColors(color, accent);
    }

    // Compensate before steering and spin so stretched chassis retain circular wheels.
    const axles = new THREE.Group();
    axles.name = 'Axles';
    axles.scale.setScalar(vehicle.scale[1]).divide(this.suspension.scale);
    this.suspension.add(axles);
    this.frontAxle.position.set(0, BIKE_WHEEL_RADIUS, BIKE_AXLES[0]).divide(axles.scale);
    axles.add(this.frontAxle);
    const fork = batch(this.frontAxle, this.materials);
    const handleDepth = (gripZ - BIKE_AXLES[0]) / axles.scale.z;
    const handleY = gripY - BIKE_WHEEL_RADIUS;
    const forkY = cruiser ? 0.761 : handleY;
    const steeringAxis = new THREE.Vector3(0, forkY, 0.36).normalize();
    const weights: number[] = [];
    const sleeve = (a: Point, b: Point, start: number, end: number, from: number, to: number) => {
      const shape = limb(a, b, start, end, detailed && to === 0 ? 1.12 : 1);
      const origin = new THREE.Vector3(...a), span = new THREE.Vector3(...b).sub(origin);
      const position = shape.getAttribute('position'), vertex = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        const t = vertex.fromBufferAttribute(position, i).sub(origin).dot(span) / span.lengthSq();
        weights.push(THREE.MathUtils.lerp(from, to, THREE.MathUtils.smoothstep(t, 0.1, 0.9)));
      }
      fork.add('trim', shape);
    };
    for (const side of [-1, 1]) {
      const elbow: Point = [side * 0.36 / axles.scale.x, handleY + 0.09, (elbowZ - BIKE_AXLES[0]) / axles.scale.z];
      const shoulderJoint: Point = [side * 0.2 / axles.scale.x, shoulderY - 0.055 - BIKE_WHEEL_RADIUS,
        (shoulderZ + 0.055 - BIKE_AXLES[0]) / axles.scale.z];
      sleeve(shoulderJoint, elbow, 0.088, 0.069, 1, 0.5);
      sleeve(elbow, [side * 0.43, handleY, handleDepth], 0.071, 0.048, 0.5, 0);
      if (detailed) {
        const pad = oval([0.074, 0.078, 0.077], elbow);
        fork.add('trim', pad);
        weights.push(...Array(pad.getAttribute('position').count).fill(0.5));
      }
    }
    for (const side of [-1, 1]) {
      fork.add('alloy', bar([side * 0.15, 0, 0], [side * 0.15, forkY, 0.36], 0.032));
      fork.add('alloy', tintGeometry(bar([side * 0.15, 0.29, 0.12], [side * 0.15, forkY - 0.09, 0.32], 0.046), enduro || road ? '#727e86' : '#b68b50'));
      if (cruiser || road?.id === 'north') {
        fork.add('alloy', bar([side * 0.15, forkY, 0.36], [side * 0.214, handleY, handleDepth], 0.026));
      }
      fork.add('trim', oval([.072, .057, .083], [side * .43, handleY, handleDepth]));
      if (detailed) {
        fork.add('alloy', tintGeometry(oval([.053, .023, .044], [side * .43, handleY + .045, handleDepth - .014]), '#536173'));
        if (exposed) {
          fork.add('alloy', bar([side * 0.461, handleY, handleDepth], [side * 0.497, handleY + 0.143, handleDepth - 0.044], 0.012));
          fork.add('alloy', oval([0.066, 0.066, 0.023], [side * 0.497, handleY + 0.149, handleDepth - 0.044]));
        }
      }
      fork.add('trim', bar([side * 0.32, handleY, handleDepth], [side * 0.51, handleY, handleDepth], 0.036));
      if (enduro) fork.add('alloy', curve([[side * 0.3, handleY, 0.23], [side * 0.46, handleY + 0.025, 0.21],
        [side * 0.53, handleY, handleDepth]], 0.025));
      if (detailed) {
        fork.add('alloy', bar([side * 0.35, handleY - 0.035, handleDepth - 0.08], [side * 0.49, handleY - 0.035, handleDepth - 0.1], 0.013));
        fork.add('alloy', bar([side * 0.146, 0.114, 0.041], [side * 0.087, 0.065, 0.157], 0.023));
        // Hose follows the moving fork from handlebar to caliper. The
        // ferrules and fork seals are batched with the machined alloy.
        fork.add('trim', curve([[side*.335,handleY,handleDepth], [side*.246,handleY-.09,.215],
          [side*.195,.46,.178], [side*.192,.28,.16], [side*.115,.115,.156]], .009, 7));
        for (const y of [.29,forkY-.106]) {
          const z = .12 + (y-.29) * .2 / (forkY-.38);
          fork.add('alloy', tintGeometry(bar([side*.15,y,z],[side*.15,y+.022,z+.009],.051),
            y === .29 ? '#30353e' : '#b7c1c7'));
        }
        fork.add('alloy', markCaliper(tintGeometry(bikePart('bike-caliper', side < 0), exposed ? '#6b7680' : '#d6994e')));
      }
    }
    if (!enduro) fork.add('trim', shell([[-0.31, 0.31, 0.34, 0.06], [-0.18, 0.4, 0.46, 0.135],
      [0, 0.435, 0.49, 0.15], [0.23, 0.36, 0.41, 0.12], [0.31, 0.28, 0.31, 0.07]], segments));
    if (detailed) {
      fork.add('trim', box([0.2, 0.09, 0.055], [0, handleY + 0.07, handleDepth - 0.06]));
      fork.add('alloy', box([0.16, 0.055, 0.01], [0, handleY + 0.075, handleDepth - 0.025]));
    }
    fork.add('alloy', bar([-0.4, handleY, handleDepth], [0.4, handleY, handleDepth], 0.025));
    fork.finish();
    this.steer = steeringSleeves(this.frontAxle, steeringAxis, weights);

    const { tyre, rim } = motorcycleWheels(vehicle.id, detailed);
    const rimFinish = wheelMaterial({ color: this.materials.alloy.color, roughness: .3 });
    this.materials.rubber.vertexColors = tyre.hasAttribute('color');
    for (const z of BIKE_AXLES) {
      const wheel = new THREE.Group(); wheel.name = z < 0 ? 'front-wheel' : 'rear-wheel';
      const tyreMesh = new THREE.Mesh(tyre, this.materials.rubber);
      tyreMesh.scale.x = cruiser ? (z < 0 ? 1 : 1.28) : z < 0 ? 0.84 : enduro || vehicle.id === 'ember' ? 1.06 : 1.22;
      const rimMesh = new THREE.Mesh(rim, rimFinish);
      tyreMesh.name = 'Tyre'; rimMesh.name = 'Rim';
      wheel.add(tyreMesh, rimMesh);
      watchRim(wheel, .265, .066, true);
      if (z < 0) this.frontAxle.add(wheel);
      else { wheel.position.set(0, BIKE_WHEEL_RADIUS, z).divide(axles.scale); axles.add(wheel); }
      this.wheels.push(wheel);
    }
    if (detailed) {
      this.rearBrakeMount = new THREE.Group();
      this.rearBrakeMount.name = 'rear-brake-mount';
      this.rearBrakeMount.position.copy(this.wheels[1].position);
      axles.add(this.rearBrakeMount);
    }
    if (detail !== 'ghost') this.group.add(contactShadow(.39, 1.3, 0, (BIKE_AXLES[1] - BIKE_AXLES[0]) / 2, .185));
  }

  helmetSmokePoint(target: THREE.Vector3, outward?: THREE.Vector3, side: -1 | 1 = 1) {
    this.suspension.localToWorld(target.copy(this.chinVent).setX(side * this.chinVent.x));
    outward?.set(side, 0, 0).transformDirection(this.suspension.matrixWorld);
    return target;
  }

  setLivery(index: number) {
    applyVehiclePaint(this.materials.paint, index);
    if (this.ribbons) this.ribbons.setColors(LIVERIES[index].color, LIVERIES[index].accent);
    else this.materials.accent.color.set(LIVERIES[index].accent);
  }

  setTravel(travel: readonly number[]) {
    // Keep bars, gloves and steering pivot fixed while the lower fork travels.
    this.wheels[0].position.y = travel[0] / this.vehicle.scale[1];
    this.wheels[1].position.y = BIKE_WHEEL_RADIUS + travel[1] / this.vehicle.scale[1];
    if (this.rearBrakeMount) this.rearBrakeMount.position.y = this.wheels[1].position.y;
  }

  update(speed: number, steering: number, driftAngle: number, brake: boolean, rearBrake: boolean, dt: number, reduced = false, motion?: WheelTravel) {
    this.ribbons?.update(speed, steering, driftAngle, dt, reduced);
    this.steer(steering, driftAngle, speed);
    const radius = BIKE_WHEEL_RADIUS * this.vehicle.scale[1];
    const zScale = this.vehicle.scale[2];
    const front = motion?.frontWheel(BIKE_AXLES[0] * zScale, this.frontAxle.quaternion) ?? speed * dt;
    const rear = motion?.roll(2, 0, BIKE_AXLES[1] * zScale, 0, rearBrake) ?? (rearBrake ? 0 : speed * dt);
    this.wheels[0].rotation.x -= front / radius;
    this.wheels[1].rotation.x -= rear / radius;
    this.suspension.rotation.z = motorcycleLean(speed, steering, driftAngle);
    this.suspension.position.y = this.vehicle.scale[1] * 0.11 * (1 - Math.cos(this.suspension.rotation.z));
    this.materials.brake.emissiveIntensity = brake || rearBrake ? 2.8 : 0.3;
  }
}
