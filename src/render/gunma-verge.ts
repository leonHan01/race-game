import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import { rootPatch } from './ecology';
import { growthAt } from './ground-cover';

// Leaf blades at the gravel margin. Each tapers from a buried collar through
// two folded sections to a drooping tip. Use the existing near grass fade.
function leafFan(width: number, rise: number, droop: number) {
  const p: number[] = [], c: number[] = [], indices: number[] = [];
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4, cos = Math.cos(a), sin = Math.sin(a);
    const reach = .23 + .19 * Math.cos(j * 4.5) ** 2;
    const height = rise * (1.24 - reach + .22 * Math.sin(j));
    const root = p.length / 3;
    const vertex = (t: number, s: number, y: number, light: number) => {
      const r = .035 + reach * t, w = width * s + .046 * t * t;
      p.push(cos * r - sin * w, y, sin * r + cos * w);
      c.push(light * (.73 + .45 * t), light, light * (.81 + .17 * Math.cos(j)));
    };
    vertex(0, 0, -.065, .32);
    for (const t of [.27, .65]) for (const s of [-1, 0, 1]) {
      const y = height * Math.sin(t * 2.19) - width * Math.abs(s) * .52;
      vertex(t, s * (t < .5 ? .67 : 1), y, .58 + .74 * t + (s ? s * .13 : .29));
    }
    vertex(1, 0, height * (1 - droop), 1.36);
    for (const k of [root + 1, root + 2]) {
      indices.push(root, k+1, k, k, k+1, k+3, k+1, k+4, k+3, k+3, k+4, root+7);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildVergeLeaves(root: THREE.Object3D, stage: StageDefinition, track: Track,
  sample: (x: number, z: number, slope?: THREE.Vector2) => number, distance: (x: number, z: number) => number,
  random: () => number, shade?: (x: number, z: number, radius: number, strength: number) => void) {
  if (!stage.mountainPass || stage.scenery?.landscape) return;
  const valley = stage.id === 'usui', grass = stage.id === 'akagi';
  const fan = grass ? leafFan(.017, .66, .23) : valley ? leafFan(.065, .53, .61) : leafFan(.039, .38, .43);
  const material = new THREE.MeshLambertMaterial({ name: 'foliage', vertexColors: true, side: THREE.DoubleSide });
  Object.assign(material.userData, { blades: true, drawDistance: 26 });
  const clumps = Math.ceil(track.length / (valley ? 12 : 18));
  const mesh = new THREE.InstancedMesh(fan, material, clumps * 4);
  mesh.name = 'pass-verge-leaves';
  mesh.count = 0;
  const fresh = new THREE.Color(valley ? '#517233' : grass ? '#94ae47' : '#7e9140');
  const faded = new THREE.Color(stage.id === 'akina' ? '#b7732d' : valley ? '#295234' : '#b3a35c');
  const pose = new THREE.Object3D(), slope = new THREE.Vector2(), tint = new THREE.Color();
  // Interleave both sides and the entire course before the half-density cut.
  for (let i = 0; i < clumps; i++) {
    const d = (.618033989 * (i + 1) % 1) * (track.length - 20) + 20;
    const side = i % 2 ? 1 : -1;
    const bank = .98 + random() ** 2 * 1.37;
    const count = 2 + Math.floor(3 * random());
    for (let j = 0; j < count; j++) {
      const f = track.sample(d + .53 * j + .19 * random());
      const lane = (track.shoulderEdge + bank + .31 * Math.sin(i + j * 2.4)) * side;
      const x = f.x + lane * f.rx, z = f.z + lane * f.rz;
      const y = sample(x, z, slope);
      if (!Number.isFinite(y) || slope.lengthSq() > .76 || distance(x, z) < track.shoulderEdge + .79) continue;
      const wet = growthAt(x, z);
      const size = .54 + wet * .36 + random() * .3;
      pose.position.set(x, y - .014, z);
      pose.rotation.y = random() * 2 * Math.PI;
      pose.scale.set(size, size * (.69 + random() * .55), size);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count, rootPatch(pose.matrix, slope));
      tint.copy(fresh).lerp(faded, .17 * random() + .83 * (valley ? wet : 1 - wet));
      mesh.setColorAt(mesh.count++, tint.multiplyScalar(.81 + .42 * random()));
      shade?.(x, z, 1.06 * size, .15);
    }
  }
  root.add(mesh);
  return { mesh, count: mesh.count };
}
