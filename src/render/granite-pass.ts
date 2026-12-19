import { rockGeometry } from './ecology';
import * as THREE from 'three';
import { terrainSurface } from '../simulation/free-roam';
import { climbTrails, inClimbPark } from '../simulation/climb-trails';
import { bankDistance, SUMMIT_Z, trailOffset, trailX } from '../simulation/mountain';
import models from './generated/granite.json';

export function graniteMesh(name: keyof typeof models) {
  if (name === 'scarp' || name === 'tor' || name === 'talus') return rockGeometry(`pass_${name}`);
  const { p, c, i } = models[name];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p.map(v => v * .001), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c.map(v => v * .001), 3));
  geometry.setIndex(i);
  geometry.computeVertexNormals();
  return geometry;
}

export const graniteSites = [
  { name: 'refuge', x: 11, z: -19, yaw: -.71, radius: 6 },
  { name: 'station', x: trailX(SUMMIT_Z) + 12, z: SUMMIT_Z - 8, yaw: -.32, radius: 4 },
] as const;

export function nearBuilding(x: number, z: number, margin: number) {
  return graniteSites.some(site => (x - site.x) ** 2 + (z - site.z) ** 2 < (site.radius + margin) ** 2);
}

export function graniteLandmarks(root: THREE.Object3D) {
  const matrix = new THREE.Matrix4();
  for (const { name, x, z, yaw } of graniteSites) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    // Use the existing approach fade for non-solid scenery in free exploration.
    material.userData.freeLandmark = name === 'refuge' ? 6 : 4;
    const building = new THREE.InstancedMesh(graniteMesh(name), material, 1);
    building.name = 'granite-' + name;
    building.setMatrixAt(0, matrix.makeRotationY(yaw).setPosition(x, terrainSurface(x, z, false, true), z));
    root.add(building);
  }

  const flags = new THREE.InstancedMesh(graniteMesh('pennant'),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
    2 * (1 - SUMMIT_Z / 27));
  flags.name = 'granite-pennants';
  let index = 0;
  for (let z = 0; z >= SUMMIT_Z; z -= 27) for (const sign of [-1, 1]) {
    const x = trailX(z) + sign * 5.8;
    const scale = z === SUMMIT_Z ? 2.17 : z === 0 ? 1.35 : 1;
    const yaw = (sign < 0 ? Math.PI : 0) + .17 * Math.sin(.13 * z);
    matrix.makeRotationY(yaw).scale(new THREE.Vector3(scale, scale, scale));
    flags.setMatrixAt(index++, matrix.setPosition(x, terrainSurface(x, z, false, true), z));
  }
  root.add(flags);
}

// Store signed distances and mud/rock masks on the terrain grid, independent of the
// floating origin. The fragment shader can resolve details finer than 3 m.
export function trailCoordinates(geometry: THREE.BufferGeometry, components: 2 | 4) {
  const trail = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * components), components);
  geometry.setAttribute('trail', trail);
  return trail;
}

// Plant trees in scattered stands, with smaller growth at their outer
// edges. Use the resident triangle elevations to reject steep rock faces.
export function fillForest(plants: THREE.InstancedMesh, geometry: THREE.PlaneGeometry, random: () => number) {
  const { width: size, widthSegments: cells } = geometry.parameters;
  const { position } = geometry.attributes;
  const stride = cells + 1, step = size / cells;
  const pose = new THREE.Object3D(), tint = new THREE.Color();
  let count = 0;
  for (let group = 0; group < 126; group++) {
    const cx = random() * size, cz = random() * size;
    const span = 6 + random() * 18, mature = .72 + random() * .69;
    for (let k = 0; k < 12; k++) {
      const angle = k * 2.4 + group, r = Math.sqrt((k + random()) / 12);
      const x = cx + Math.cos(angle) * r * span, z = cz + Math.sin(angle) * r * span * .78;
      if (x < 0 || z < 0 || x >= size || z >= size) continue;
      const wx = plants.position.x + x, wz = plants.position.z + z;
      if (inClimbPark(wx, wz) || bankDistance(wx, wz) < 2.3 || nearBuilding(wx, wz, 3)) continue;
      const distance = trailOffset(wx, wz);
      if (distance < 10 || (distance < 20 && k % 2)) continue;
      const i = Math.floor(x / step), j = Math.floor(z / step);
      const u = x / step - i, v = z / step - j, n = j * stride + i;
      const b = position.getY(n + 1), c = position.getY(n + stride);
      const a = position.getY(u + v <= 1 ? n : n + stride + 1);
      const rise = ((a - b) ** 2 + (a - c) ** 2) / (step * step);
      if (rise > 1.08) continue;
      const y = u + v <= 1 ? a + (b - a) * u + (c - a) * v : a + (b - a) * (1 - v) + (c - a) * (1 - u);
      if (y > 144 + random() * 13) continue;
      const age = mature * (1.35 - .58 * r) * (.64 + random() * .57)
        * (distance < 20 ? .58 : 1) * (1 - .42 * THREE.MathUtils.smoothstep(y, 119, 155));
      pose.position.set(x, y - (.25 + .36 * rise) * age, z);
      pose.rotation.y = random() * Math.PI;
      pose.scale.set(age, age * (.88 + random() * .28), age);
      pose.updateMatrix();
      plants.setMatrixAt(count, pose.matrix);
      tint.setRGB(.72 + .52 * r, .98 + .26 * random(), 1.19 - .31 * r);
      plants.setColorAt(count++, tint);
      if (count === plants.instanceMatrix.count) return count;
    }
  }
  return count;
}

// Interlock fractured slabs with steep banks. The long local axis lies
// along the contour. Keep the ledges outside all vehicle corridors.
export function fillScarps(mesh: THREE.InstancedMesh, ground: THREE.PlaneGeometry, random: () => number) {
  const { width: size, widthSegments: cells } = ground.parameters;
  const { position } = ground.attributes;
  const stride = cells + 1, step = size / cells;
  const pose = new THREE.Object3D(), tint = new THREE.Color();
  const divider = (climbTrails[0].x + climbTrails[1].x) / 2;
  let count = 0;
  function ledge(i: number, j: number, trial: boolean) {
    const n = i + stride * j, y = position.getY(n);
    const x = mesh.position.x + i * step, z = mesh.position.z + j * step;
    const dx = (position.getY(n + 1) - position.getY(n - 1)) / (2 * step);
    const dz = (position.getY(n + stride) - position.getY(n - stride)) / (2 * step);
    const grade = Math.hypot(dx, dz);
    if (grade < .86 || count >= mesh.instanceMatrix.count) return;
    if (!trial && (inClimbPark(x, z) || trailOffset(x, z) < 23 || bankDistance(x, z) < 12)) return;
    const w = 1.08 + random() * .84, h = Math.min(1.38, grade * .87) * (.63 + random() * .61);
    const yaw = trial ? -Math.PI / 2 : Math.atan2(-dx, -dz) + random() * .43 - .215;
    const dip = Math.atan(.45 / grade);
    pose.position.set(i * step, y - 1.56 * h, j * step);
    pose.rotation.set(-dip, yaw, trial ? 0 : (random() - .5) * .33, 'YXZ');
    pose.scale.set(w, h, trial ? .68 : .8 + random() * .59);
    pose.updateMatrix();
    mesh.setMatrixAt(count, pose.matrix);
    const k = .153 + random() * .138 + .088 * THREE.MathUtils.smoothstep(y, 126, 185);
    mesh.setColorAt(count++, tint.setRGB(k * 1.04, k, k * .96));
  }
  // This strip separates the boulder run from the mud chute. Neither the
  // tyres nor the recovery hooks use the narrow face between the gates.
  if (mesh.position.x === 0 && mesh.position.z === -size) {
    for (let z = -33; z >= -72; z -= 9) ledge(divider / step, (size + z) / step, true);
  }
  // Stagger across the slope so the lower detail prefix covers the tile.
  const limit = mesh.position.x === 0 || mesh.position.x === -size ? mesh.instanceMatrix.count : 28;
  for (let a = 0; a < 256 && count < limit; a++) {
    const slot = (a * 149) % 256;
    const i = 1 + 4 * (slot % 16) + Math.floor(random() * 3);
    const j = 1 + 4 * Math.floor(slot / 16) + Math.floor(random() * 3);
    ledge(i, j, false);
  }
  return count;
}
