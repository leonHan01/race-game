/** Bake an in-place demonstration from the same fixed-step poses and IK as the player. */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { LongboardRider } from '../src/render/longboard.ts';
import { LongboardMotion } from '../src/simulation/longboard-motion.ts';

const rider = new LongboardRider();
// Author the two brake takes explicitly so repeated Blender bakes match.
let handBrake = false;
const motion = new LongboardMotion(() => handBrake ? 'hand' : 'cross');
const parts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
rider.group.traverse(node => { if (node instanceof THREE.Mesh) parts.push(node); });
const round = (n: number) => Number(n.toFixed(6));
const meshes = parts.map(({ name, geometry, material }) => {
  const attr = (id: string) => Array.from(geometry.getAttribute(id).array, round);
  return {
    name: name || (geometry.type === 'ShapeGeometry' ? 'grip' : material.metalness ? 'truck' : 'stripe'),
    p: attr('position'), n: attr('normal'),
    i: geometry.index ? Array.from(geometry.index.array) : Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i),
    tint: material.vertexColors ? attr('color') : null, color: material.color.toArray(),
    roughness: material.roughness, metallic: material.metalness, coat: 0,
  };
});
const fps = 30;
const markers = { Cruise: 0, Push: .4, Tuck: 3.2, Carve: 5, 'Low slide': 6.7,
  '180 Switch': 7.7, Footbrake: 9.25, 'Stand up': 11, '180 Regular': 12.5,
  'Tuck lean': 14, 'Toeside': 16, 'Recover': 17.4,
  'Linked bends': 18.5, 'Change edge': 19.5, 'Reach down': 20.5, 'Heel turn': 21.75, 'Exit': 23.25,
  'Left entry': 24.5, 'Left brake': 24.9, 'Left release': 25.4,
  'Right entry': 27, 'Right brake': 27.45, 'Right release': 27.95, 'Relaxed glide': 29, 'Straight hand brake': 34, 'Cross brake': 36.5 };
const frames = [];
const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
let steerVisual = 0;
for (let tick = 0; tick < 39 * 60; tick++) {
  const t = tick / 60;
  const during = (a: number, b: number) => t >= a && t < b;
  const speed = t < 3 ? 5 : 22;
  const standup = during(markers['Stand up'], 12);
  const toeside = during(markers.Toeside, markers.Recover);
  const low = during(markers['Low slide'], markers['180 Switch']) || toeside;
  handBrake = during(markers['Left brake'], markers['Left release']) || during(markers['Right brake'], markers['Right release'])
    || during(markers['Straight hand brake'], 35.2);
  const slide = low || standup || handBrake || during(markers['Cross brake'], 37.7);
  const sweeper = during(markers['Tuck lean'], markers.Toeside);
  let steering = standup ? -1 : low ? (toeside ? -.5 : .5) : sweeper ? -.30 : during(markers.Carve, 6.05) ? 1 : 0;
  // Rear-view study of the linked turns at 06:52–06:58 and the low left at 08:14.
  if (during(markers['Linked bends'], markers['Change edge'])) steering = -.55;
  if (during(markers['Change edge'], markers['Reach down'])) steering = .55;
  if (during(markers['Reach down'], markers['Heel turn'])) steering = 1;
  if (during(markers['Heel turn'], markers.Exit)) steering = -1;
  // 05:48 left and 07:29 right. Bank first, brake for half a second, then unwind.
  if (during(markers['Left entry'], markers['Left release'])) steering = -1;
  if (during(markers['Right entry'], markers['Right release'])) steering = 1;
  const rack = steering === 0 ? 14 : steering * steerVisual < 0 ? 11 : 8;
  steerVisual += (steering - steerVisual) * (1 - Math.exp(-rack / 60));
  if (t === markers['180 Switch'] || t === markers['180 Regular']) motion.requestSwitch(speed, t < 10 ? 1 : -1);
  const brake = during(markers.Footbrake, 10.35);
  motion.update(1/60, { speed, steering, slide, standup, brake, tuck: during(markers.Tuck, 6.05) || sweeper || during(26.1, markers['Right entry']), push: during(markers.Push, 2.7) });
  rider.group.rotation.y = motion.pose.stanceYaw + motion.angle;
  rider.update(speed, steerVisual, motion.angle, brake, slide, 1/60, false, false, motion.pose);
  if (tick % 2) continue;
  rider.group.updateMatrixWorld(true);
  frames.push(parts.map(part => {
    part.matrixWorld.decompose(p, q, s);
    return [p.x, -p.z, p.y, q.w, q.x, -q.z, q.y, s.x, s.z, s.y].map(round);
  }));
}
writeFileSync(process.argv[2], JSON.stringify({ meshes, frames, markers, fps }));
console.log(meshes.length, 'parts,', frames.length, 'frames');
