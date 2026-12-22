import { passStone } from './pass-textures';
import { rockGeometry, rootPatch, understoryMaterial, understoryPatch } from './ecology';
import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track, TrackPoint } from '../simulation/track';
import { understoryGeometry } from './mountain-pass';
import { uphillSide } from './downhill-road';
import { isMesa } from './horizon';
type Patch = 'scarp' | 'talus' | 'juniper' | 'gneiss';
type BankPatch = Exclude<Patch, 'gneiss'> | 'fern';

export function patchGeometry(name: Patch) {
  return name === 'juniper' ? understoryPatch(3) : rockGeometry(name);
}

/** Follow contours with exposed ledges and plant only on shelves. The local
 * X axis points away from the road, Z follows the direction of the bedding. */
export function buildHillside(root: THREE.Object3D, track: Track, stage: StageDefinition,
  height: (x: number, z: number) => number, distance: (x: number, z: number) => number, random: () => number,
  shade?: (x: number, z: number, radius: number, amount: number, mineral?: THREE.Color) => void, shelves: TrackPoint[] = [],
  pockets: TrackPoint[] = []) {
  const kind = stage.scenery?.landscape;
  const dry = isMesa(stage) || kind === 'desert';
  const meadow = kind === 'prairie' || kind === 'fields';
  const groups = new Map<BankPatch, THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>>();
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  const slope = new THREE.Vector2();
  const stone = new THREE.Color(stage.theme.rock).lerp(new THREE.Color(stage.theme.shoulder), .19);
  const foliage = new THREE.Color(stage.theme.trees).lerp(new THREE.Color(stage.theme.ground), .28);
  function batch(name: BankPatch) {
    const existing = groups.get(name);
    if (existing) return existing;
    const brush = name === 'juniper';
    const shrub = name === 'juniper' || name === 'fern';
    const material = brush ? understoryMaterial(155) : new THREE.MeshLambertMaterial({
      name: shrub ? 'foliage' : 'bedrock', vertexColors: true,
      side: name === 'fern' ? THREE.DoubleSide : THREE.FrontSide,
    });
    if (!shrub) {
      material.userData.landscape = dry ? 'wasteland' : kind;
      passStone(material, stage);
    }
    material.userData.drawDistance = name === 'fern' ? 82 : name === 'scarp' ? (track.mountainPass ? 245 : 330) : 155;
    const geometry = name === 'fern' ? understoryGeometry('fern') : patchGeometry(name);
    const capacity = name === 'fern' ? 900 : brush ? 2400 : 300;
    const group = new THREE.InstancedMesh(geometry, material, capacity);
    group.name = 'hillside-' + name;
    group.count = 0;
    root.add(group);
    groups.set(name, group);
    return group;
  }

  if (!dry) shelves.forEach((point, i) => {
    const group = batch(i % 3 ? 'juniper' : 'fern');
    const size = .64 + .63 * Math.sin(i * 1.71) ** 2;
    transform.position.set(point.x, point.y - .06, point.z);
    transform.rotation.set(0, i * 2.4, 0);
    transform.scale.set(size, size * 1.43, size);
    transform.updateMatrix();
    group.setMatrixAt(group.count, transform.matrix);
    group.setColorAt(group.count++, tint.copy(foliage).multiplyScalar(1.34 + .42 * Math.cos(i)));
  });

  function add(name: BankPatch, d: number, side: number, offset: number, scale: number, length: number, rise: number) {
    const frame = track.sample(d);
    const lane = side * (track.shoulderEdge + offset);
    const x = frame.x + lane * frame.rx, z = frame.z + lane * frame.rz;
    const radius = name === 'fern' ? 1.52 : name === 'scarp' ? 6.72 : name === 'talus' ? 5.04 : 2.28;
    if (distance(x, z) < track.shoulderEdge + .6 + radius * Math.max(length, scale)) return;
    // Key the scarp into the lower side of the bench. On the edge of a
    // steep ledge a centre sample alone can leave the entire face hanging.
    const inner = height(x - frame.rx * side * scale, z - frame.rz * side * scale);
    const outer = height(x + frame.rx * side * scale, z + frame.rz * side * scale);
    let y = Math.min(height(x, z), inner + .33, outer + .33);
    if (name === 'scarp') {
      // The toe extends further than the main ledge. Check both ends
      // against the downhill shelf before embedding it across a bend.
      const toe = Math.sign(outer - inner) * side * 2.05 * scale;
      for (const u of [-3, 0, 3]) {
        const foot = height(x - frame.rx * toe + frame.tx * u * length, z - frame.rz * toe + frame.tz * u * length);
        y = Math.min(y, foot + 1.48 * rise);
      }
    }
    const before = height(x - frame.tx * 1.4, z - frame.tz * 1.4);
    const after = height(x + frame.tx * 1.4, z + frame.tz * 1.4);
    if (![y, before, after].every(Number.isFinite)) return;
    const shrub = name === 'juniper' || name === 'fern';
    if (name === 'talus' && (Math.abs(inner - outer) > 2.1 * scale || Math.abs(before - after) > 2.6)) return;
    if (shrub && (Math.abs(inner - outer) > scale * 1.36 || Math.abs(after - before) > 1.6 || Math.abs(y - (before + after) / 2) > .48)) return;
    const group = batch(name);
    if (group.count >= group.instanceMatrix.count) return;
    const yaw = frame.heading + (side < 0 ? Math.PI : 0) + (random() - .5) * (shrub ? 2.4 : .45);
    const maxTilt = name === 'scarp' ? .19 : .51;
    const tilt = THREE.MathUtils.clamp(Math.atan2(after - before, 2.8), -maxTilt, maxTilt);
    transform.position.set(x, y - (name === 'scarp' ? .41 : .13) * rise, z);
    const roll = (random() - .5) * .23;
    transform.rotation.set(shrub ? 0 : side * tilt, yaw, shrub ? 0 : roll, 'YXZ');
    transform.scale.set(scale, rise, length);
    transform.updateMatrix();
    if (shrub) {
      const along = (after - before) / 2.8, across = side * (outer - inner) / (2 * scale);
      slope.set(frame.tx * along + frame.rx * across, frame.tz * along + frame.rz * across);
      rootPatch(transform.matrix, slope);
    }
    group.setMatrixAt(group.count, transform.matrix);
    tint.copy(shrub ? foliage : stone).offsetHSL((random() - .5) * .046, 0, (random() - .5) * .085);
    group.setColorAt(group.count++, tint.multiplyScalar(name === 'fern' ? 1.67 : shrub ? 1.72 : 1.09));
    shade?.(x, z, name === 'scarp' ? 6 : name === 'talus' ? 4 : 2.1, shrub ? .19 : .34, shrub ? undefined : tint);
  }
  // Scatter groups in random order. A reduced instance prefix still samples
  // the whole route. Use the slope on each arm instead of alternating sides.
  for (let i = 0; i < Math.min(314, track.length / 17); i++) {
    const d = random() * track.length;
    const frame = track.sample(d);
    const uphill = track.mountainPass ? Math.sign(uphillSide(frame.rx, frame.rz)) || 1 : (random() < .5 ? -1 : 1);
    const shelf = 6.8 + random() * 2.4;
    if (!meadow && random() < (track.mountainPass ? .46 : .28)) {
      const reach = track.mountainPass ? shelf + 1.2 * Math.cos(d * .061) : shelf + 6 + random() * 17;
      const size = .74 + random() * .67;
      add('scarp', d, uphill, reach, .8 + random() * .28, .76 + random() * .39, size);
      if (random() < .65) add('scarp', d + 8, uphill, reach + 1.3, .96, 1.08, size * .57);
    }
    if (random() < (meadow ? .19 : .68)) {
      add('talus', d - 4, random() < .6 ? uphill : -uphill, 5.7 + random() * 6,
        .73 + random() * .59, .82 + random() * .73, .53 + random() * .9);
    }
    if (!dry) {
      const side = random() < .68 ? -uphill : uphill;
      const bench = track.mountainPass && side === uphill ? 10 + random() * 6 : 4.6 + random() ** 2 * 8;
      for (let j = 0; j < 4; j++) {
        add('juniper', d + 2.37 * j, side, bench + random() * 2.5,
          .85 + random() * .84, .89 + random() * 1.02, .6 + random() * 1.26);
      }
    }
  }
  // Broken scrub follows the outer edge of the grassy apron. Use a
  // separate sequence from the cliff placement so low quality covers both banks.
  if (!dry && !track.mountainPass) {
    const groups = Math.min(540, Math.ceil(track.length / (meadow ? 43 : 26)));
    for (let i = 0; i < groups; i++) {
      const d = (i * .61803398875 % 1) * track.length;
      const side = i%2 ? 1 : -1;
      const shelf = 5.6 + random()**2 * 11;
      const size = .84 + random() * (meadow ? .48 : 1.14);
      for (let j = 0; j < 3; j++) {
        add('juniper', d + 2.48*j, side, shelf + random()*2.4, size, size*1.24, size*(.75+random()*.58));
      }
    }
  }
  // Key a second, uneven course of stone and dwarf conifers into the
  // crown of the bank. Keep the same spatial batches as the foot rocks.
  if (track.mountainPass && kind === 'mountains') {
    for (let i = 0; i < track.length / 28; i++) {
      const d = random() * track.length, f = track.sample(d);
      const side = Math.sign(uphillSide(f.rx, f.rz)) || 1;
      const bench = 9.1 + random() * 4.7;
      add('scarp', d, side, bench, 1.17 + random() * .26, 1.01 + random() * .32, .75 + random() * .68);
      add('juniper', d + 5, side, bench + 1.8, 1.02, 1.44, 1.57);
      // Wider broken shoulders on the lower course, with loose scree
      // below the fractured lip instead of a solitary projecting tooth.
      add('scarp', d - 6, side, 7.1, .93, .94, .71);
      add('talus', d - 10, -side, 8.1, .84, 1.25, .91);
    }
  }
  if (track.mountainPass && !dry) {
    // Broken colonies at the toes of cuts, with occasional patches of
    // taller growth on the sheltered valley bench.
    // Alternate through the entire stage, even when using the low quality
    // prefix. Fit larger shrubs on the valley side and on shelves above cuts.
    const colonies = Math.min(352, Math.ceil(track.length / 15));
    for (let i = 0; i < colonies; i++) {
      const d = (i * .61803398875 % 1) * track.length;
      const frame = track.sample(d);
      const side = i % 2 ? 1 : -1;
      const uphill = side * uphillSide(frame.rx, frame.rz) > 0;
      const shelf = uphill || random() < .61 ? 2.36 : 4.5 + random() * 1.38;
      const lush = .97 + .22 * Math.sin(.087 * d + side);
      for (let j = 0; j < 3; j++) {
        const scale = .58 + .48 * random();
        add('fern', d + j * 1.05, side, shelf + random() * .55, scale, scale, scale * lush * (1.35 + random()));
      }
      const crown = uphill ? 11 + 4 * random() : 4.38 + random() * 2;
      add('juniper', d + 2.12, side, crown, .96, 1.17, lush * (1.13 + random()));
    }
  }
  // Low spreading scrub and taller shoots break the exposed lips of the
  // cut. Share the existing atlas, material and culling cells.
  if (pockets.length) {
    const brush = batch('juniper');
    const tips = new THREE.Color(stage.theme.ground);
    for (const p of pockets) {
      if (brush.count >= brush.instanceMatrix.count) break;
      if (distance(p.x, p.z) < track.shoulderEdge + 2.8) continue;
      const size = .37 + random() * .64;
      transform.position.set(p.x, p.y - .16 * size, p.z);
      transform.rotation.set(0, random() * Math.PI * 2, 0);
      transform.scale.set(size, size * (.5 + random() * .84), size * 1.18);
      transform.updateMatrix();
      brush.setMatrixAt(brush.count, transform.matrix);
      tint.copy(foliage).lerp(tips, .16 + random() * .55).multiplyScalar(1.24 + .88 * random());
      brush.setColorAt(brush.count++, tint);
      shade?.(p.x, p.z, 1.85 * size, .22);
    }
  }
  return Array.from(groups.values(), mesh => ({ mesh, count: mesh.count }));
}
