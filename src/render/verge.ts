import { passStone } from './pass-textures';
import { rockGeometry, rootPatch, understoryMaterial, understoryPatch } from './ecology';
import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import { uphillSide } from './downhill-road';
import models from './generated/roadside.json';
import { isMesa } from './horizon';

type Model = keyof typeof models;

/** Blender exports millimetres with a shared palette index per vertex. */
export function vergeGeometry(name: Model) {
  if (name === 'scree') return rockGeometry('scree');
  const model = models[name];
  const geometry = new THREE.BufferGeometry();
  const colors = new Float32Array(model.c.length * 3);
  const palette = model.palette.map(hex => new THREE.Color('#' + hex));
  model.c.forEach((value, i) => palette[value].toArray(colors, i * 3));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(model.p.map(v => v / 1000), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(model.i);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildVerges(root: THREE.Object3D, track: Track, stage: StageDefinition, sample: (x: number, z: number, slope?: THREE.Vector2) => number,
  distance: (x: number, z: number) => number, random: () => number) {
  const landscape = stage.scenery?.landscape;
  const arid = isMesa(stage) || landscape === 'desert';
  const rugged = landscape === 'mountains' || (!arid && !landscape);
  const [high, low] = landscape === 'wasteland' ? ['salvage', 'yucca'] as const
    : arid ? ['yucca', 'oats'] as const : rugged ? ['scree', 'alpine'] as const : ['oats', 'alpine'] as const;
  const count = Math.min(350, Math.ceil(track.length / 14));
  const transform = new THREE.Object3D(), color = new THREE.Color();
  const slope = new THREE.Vector2(), normal = new THREE.Vector3();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.userData.drawDistance = 210;
  function batch(name: Model, limit: number) {
    const tuft = name === 'oats' || name === 'alpine';
    const geometry = tuft ? understoryPatch(name === 'oats' ? 1 : 0) : vergeGeometry(name);
    const mesh = new THREE.InstancedMesh(geometry, tuft ? understoryMaterial(130) : name === 'lodge'
      ? new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true }) : material, limit);
    if (tuft) {
      mesh.material.color.set(name === 'oats' ? (arid ? '#c79a5d' : '#b3a25d') : '#879d52');
      geometry.scale(1.18, name === 'oats' ? 1.36 : .94, 1.12);
    }
    if (name === 'scree') {
      mesh.material = material.clone();
      mesh.material.name = 'bedrock';
      mesh.material.userData.landscape = landscape;
      passStone(mesh.material, stage);
    }
    mesh.name = 'verge-' + name;
    mesh.count = 0;
    root.add(mesh);
    return mesh;
  }
  function place(mesh: THREE.InstancedMesh, x: number, y: number, z: number, yaw: number, size: number, stretch: number) {
    transform.position.set(x, y, z);
    transform.rotation.set(0, yaw, 0);
    if (mesh.name === 'verge-scree') {
      normal.set(-slope.x, 1, -slope.y).normalize().lerp(THREE.Object3D.DEFAULT_UP, .35).normalize();
      transform.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, normal);
      transform.rotateY(yaw);
      transform.position.y -= .12 * size;
    }
    transform.scale.set(size, size * stretch, size);
    transform.updateMatrix();
    if (mesh.name === 'verge-oats' || mesh.name === 'verge-alpine' || mesh.name === 'verge-yucca')
      rootPatch(transform.matrix, slope);
    mesh.setMatrixAt(mesh.count, transform.matrix);
    mesh.setColorAt(mesh.count++, color.setScalar(.75 + random() * .48));
  }

  const tall = batch(high, count * 2), short = batch(low, count * 2);
  // Visit alternate sections first. Low quality takes a prefix of each batch
  // so neither side disappears, including at the far end of long descents.
  for (const parity of [0, 1]) for (let i = parity; i < count; i += 2) {
    for (const side of [-1, 1]) {
      const d = (i + .07 + random() * .86) * track.length / count;
      const frame = track.sample(d);
      const uphill = track.mountainPass ? side * uphillSide(frame.rx, frame.rz) : 0;
      const inside = Math.sign(track.curvature(d)) === -side;
      const prominent = random() < (inside ? .54 : .35) + .38 * uphill;
      const size = .72 + random() * (prominent && uphill > .4 ? .92 : .59);
      const close = track.mountainPass && (uphill > .3 || random() < .68);
      const offset = close ? Math.max(2.15 + random() * .72, size * 1.95 + .27) : 5.4 + random() ** 2 * 10;
      const lane = side * (track.shoulderEdge + offset);
      const x = frame.x + frame.rx * lane, z = frame.z + frame.rz * lane;
      if (distance(x, z) < track.shoulderEdge + size * 1.8 + .16) continue;
      const y = sample(x, z, slope);
      if (!Number.isFinite(y)) continue;
      place(prominent ? tall : short, x, y, z, random() * Math.PI * 2, size, .84 + random() * .47);
    }
  }
  if (rugged && (track.mountainPass || landscape === 'mountains')) {
    const lodges = batch('lodge', Math.ceil(track.length / 780));
    for (let d = 215; d < track.length; d += 780) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const f = track.sample(d + random() * Math.min(240, track.length - d));
        const side = random() < .5 ? 1 : -1;
        const lane = side * (32 + random() * 43);
        const x = f.x + f.rx * lane, z = f.z + f.rz * lane;
        if (distance(x, z) < track.shoulderEdge + 21) continue;
        const y = sample(x, z);
        const heights = [sample(x - 7, z), sample(x + 7, z), sample(x, z - 7), sample(x, z + 7)];
        if (!heights.every(h => h > y - 4.8 && h < y + 3)) continue;
        place(lodges, x, y + .2, z, f.heading - side * 1.57 + random() * .4 - .2, .95 + random() * .37, 1);
        break;
      }
    }
  }
  return [tall, short].map(mesh => ({ mesh, count: mesh.count }));
}
