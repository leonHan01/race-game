import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import { markInstances } from './instance-batch';
import { GRASS_FADE_END, growthAt, groundCoverFor } from './ground-cover';
import { rootPatch } from './ecology';
import { mapRandom } from './map-details';
import { terrainSurface, trailDistance, marshSurface } from '../simulation/free-roam';
import { bankDistance, trailOffset } from '../simulation/mountain';
import { marshOffset, marshMud } from '../simulation/mud-flats';
import { inClimbPark } from '../simulation/climb-trails';
import { nearBuilding } from './granite-pass';

// Each blade has a dark sheath, a bowed midrib and a single tapered tip.
// The local footprint is sheared to the ground separately from wind bending.
export function grassBlades(seed: number) {
  const random = mapRandom(seed);
  const xyz: number[] = [], rgb: number[] = [], normals: number[] = [], indices: number[] = [];
  const normal = new THREE.Vector3();
  for (let blade = 0; blade < 52; blade++) {
    const angle = blade * 2.4, r = .54 * Math.sqrt(random());
    const x = r * Math.sin(angle), z = r * Math.cos(angle);
    const lean = angle + 2.5 * (random() - .5), sx = Math.sin(lean), sz = Math.cos(lean);
    const height = (.16 + .33 * random()) * (1.18 - r);
    const width = .005 + random() * .008, curve = height * (.19 + .72 * random());
    const straw = random() ** 4, light = .68 + .56 * random();
    const start = xyz.length / 3;
    for (const t of [0, .42, .76, 1]) {
      const bend = curve * t * t;
      for (const side of t === 1 ? [0] : [-1, 1]) {
        const w = side * width * (1 - .74 * t * t);
        xyz.push(x + bend * sx + sz * w, height * t - .13 * bend - .026, z + bend * sz - sx * w);
        const value = light * (.29 + 1.02 * t);
        rgb.push(value * (.71 + .44 * t + .63 * straw), value * (1 + .13 * straw), value * (.8 + .46 * straw));
        normal.set(sx + side * sz * .31, .65 + 1.5 * t, sz - side * sx * .31).normalize().toArray(normals, normals.length);
      }
    }
    for (let k = start; k < start + 4; k += 2) indices.push(k,k+1,k+2,k+2,k+1,k+3);
    indices.push(start+4,start+5,start+6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(indices);
  return geometry;
}

type Ground = (x: number, z: number, slope: THREE.Vector2) => number;
export function freeGrassGround(stage: StageDefinition): Ground {
  const pass = stage.offroad === 'granite', marsh = stage.offroad === 'mud';
  return (x, z, slope) => {
    if (stage.offroad && inClimbPark(x,z)) return NaN;
    if (marsh) return Math.abs(marshOffset(x,z)) < 7.5 || marshMud(x,z) > .78 ? NaN : marshSurface(x,z,slope);
    if (pass) {
      if (trailOffset(x,z) < 5.9 || bankDistance(x,z) < 1.75 || nearBuilding(x,z,1.3)) return NaN;
      const y = terrainSurface(x,z,false,true,slope);
      return y < 138 ? y : NaN;
    }
    return trailDistance(x,z) < 12.55 ? NaN : terrainSurface(x,z,false,false,slope);
  };
}

// Recycle only the outer rows of a camera-centred grid. The farthest visible
// blades shrink into the existing grass cards before a cell is reassigned.
export function meadow(root: THREE.Object3D, stage: StageDefinition, sample: Ground) {
  const floor = groundCoverFor(stage);
  if (floor === 'snow' || stage.flight || stage.venue) return;
  const arid = floor === 'sand', wet = floor === 'marsh', golden = stage.scenery?.landscape === 'fields';
  const group = new THREE.Group();
  group.name = 'meadow';
  root.add(group);
  const material = new THREE.MeshLambertMaterial({ name: 'foliage', vertexColors: true, side: THREE.DoubleSide });
  material.userData.blades = true;
  const shape = grassBlades(7045);
  // Bound a tuft around its root, including the wind and sinking in foliageWind.
  const positions = shape.getAttribute('position');
  let spread = 0, rise = 0;
  for (let i = 0; i < positions.count; i++) {
    spread = Math.max(spread, Math.hypot(positions.getX(i), positions.getZ(i)));
    rise = Math.max(rise, Math.abs(positions.getY(i)));
  }
  spread += .065;
  rise += .06;
  const span = 12, side = 5, divisions = arid ? 6 : 16;
  const limit = divisions ** 2;
  const cells = Array.from({ length: side * side }, () => {
    const mesh = new THREE.InstancedMesh(shape, material, limit);
    mesh.count = 0;
    mesh.boundingSphere = new THREE.Sphere();
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    // Keep the seeded layout independent of the compact, camera-visible prefix.
    return {
      mesh, i: NaN, j: NaN, low: false, count: 0, drawn: 0,
      matrices: new Float32Array(limit * 16), colors: new Float32Array(limit * 3),
      radii: new Float32Array(limit), selected: new Uint16Array(limit),
    };
  });
  const base = new THREE.Color(arid ? '#976638' : golden ? '#8c7730' : wet ? '#466331' : '#48652c');
  const dry = new THREE.Color(arid || golden ? '#dfb766' : '#adab56');
  const tint = new THREE.Color(), slope = new THREE.Vector2(), m = new THREE.Object3D();
  const slot = (n: number) => (n % side + side) % side;
  type Cell = typeof cells[number];
  function populate(cell: Cell, i: number, j: number, low: boolean) {
    const mesh = cell.mesh;
    cell.i = i; cell.j = j; cell.low = low;
    mesh.position.set(i * span, 0, j * span);
    const random = mapRandom(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 38923);
    let count = 0, bottom = Infinity, top = -Infinity, padding = 0;
    // Visit every sub-plot once before filling the other three quadrants.
    // The sparse setting retains a well distributed subset of the same tufts.
    for (let k = 0; k < (low ? limit / 4 : limit); k++) {
      const plot = k % (limit / 4), quadrant = Math.floor(k / (limit / 4));
      const u = (2 * (plot % (divisions / 2)) + (quadrant & 1) + random()) * span / divisions;
      const v = (2 * Math.floor(plot / (divisions / 2)) + (quadrant >> 1) + random()) * span / divisions;
      const wx = mesh.position.x + u, wz = mesh.position.z + v;
      const growth = growthAt(wx,wz);
      if (random() > .42 + .69 * growth) continue;
      const y = sample(wx, wz, slope);
      if (!Number.isFinite(y) || slope.lengthSq() > .78) continue;
      const size = .63 + .72 * random();
      const height = (arid ? .56 : wet ? 1.35 : .89) * (.49 + .84 * growth) * (.62 + .68 * random());
      m.position.set(u, y, v);
      m.rotation.y = random() * 2 * Math.PI;
      m.scale.set(size, height, size);
      m.updateMatrix();
      rootPatch(m.matrix, slope).toArray(cell.matrices, count * 16);
      tint.copy(base).lerp(dry, .56 * (1 - growth) + .22 * random()).multiplyScalar(.76 + .54 * random())
        .toArray(cell.colors, count * 3);
      const reach = spread * size;
      const radius = Math.hypot(reach, rise * height + reach * slope.length()) + .02;
      cell.radii[count++] = radius;
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
      padding = Math.max(padding, radius);
    }
    cell.count = count;
    cell.drawn = 0;
    // Bounds always cover the full cell, even after turning the camera around.
    const bounds = mesh.boundingSphere!;
    if (!count) {
      bounds.makeEmpty();
      return;
    }
    bounds.center.set(span / 2, (bottom + top) / 2, span / 2);
    bounds.radius = Math.hypot(span / Math.SQRT2, (top - bottom) / 2) + padding;
  }

  const sphere = new THREE.Sphere();
  const fadeSq = (GRASS_FADE_END + .05) ** 2; // allow for float32 shader coordinates
  function select(cell: Cell, x: number, z: number, view?: THREE.Frustum) {
    const { mesh, matrices, colors, radii, selected } = cell;
    mesh.count = 0;
    if (!cell.count) return;
    if (view) {
      sphere.copy(mesh.boundingSphere!);
      sphere.center.add(mesh.position).add(root.position);
      if (!view.intersectsSphere(sphere)) return;
    }
    const output = mesh.instanceMatrix.array, rgb = mesh.instanceColor!.array;
    let count = 0, changed = false;
    for (let i = 0; i < cell.count; i++) {
      const src = i * 16;
      if (view) {
        const wx = mesh.position.x + matrices[src + 12], wz = mesh.position.z + matrices[src + 14];
        const dx = wx - x, dz = wz - z;
        if (dx * dx + dz * dz > fadeSq) continue;
        // Free roam rebases the scene, while terrain samples stay in world coordinates.
        sphere.center.set(wx, matrices[src + 13], wz).add(root.position);
        sphere.radius = radii[i];
        if (!view.intersectsSphere(sphere)) continue;
      }
      if (count >= cell.drawn || selected[count] !== i) {
        selected[count] = i;
        for (let k = 0; k < 16; k++) output[count * 16 + k] = matrices[src + k];
        for (let k = 0; k < 3; k++) rgb[count * 3 + k] = colors[i * 3 + k];
        changed = true;
      }
      count++;
    }
    mesh.count = count;
    cell.drawn = count;
    if (changed) markInstances(mesh);
  }

  const lastView = new THREE.Frustum();
  let lastX = NaN, lastZ = NaN, previousLow = false, hadView = false;
  return (x: number, z: number, low: boolean, view?: THREE.Frustum) => {
    if (x === lastX && z === lastZ && previousLow === low && hadView === !!view &&
      (!view || view.planes.every((plane, i) => plane.equals(lastView.planes[i])))) return;
    lastX = x; lastZ = z; previousLow = low; hadView = !!view;
    if (view) lastView.copy(view);
    const cx = Math.floor(x / span), cz = Math.floor(z / span);
    for (let i = cx-2; i <= cx+2; i++) for (let j = cz-2; j <= cz+2; j++) {
      const cell = cells[slot(i) + side * slot(j)];
      const mesh = cell.mesh;
      // Match the shader's horizontal root distance, even on steep slopes.
      // Keep the previous instances until a new cell actually enters range.
      const dx = Math.max(0, i * span - x, x - (i + 1) * span);
      const dz = Math.max(0, j * span - z, z - (j + 1) * span);
      if (dx * dx + dz * dz >= GRASS_FADE_END ** 2) {
        mesh.visible = false;
        mesh.count = 0;
        continue;
      }
      if (cell.i !== i || cell.j !== j || cell.low !== low) populate(cell, i, j, low);
      select(cell, x, z, view);
      mesh.visible = mesh.count > 0;
    }
  };
}
