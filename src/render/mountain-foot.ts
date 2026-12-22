import { passStone } from './pass-textures';
import { rootPatch, understoryMaterial, understoryPatch } from './ecology';
import { growthAt } from './ground-cover';
import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track, TrackPoint } from '../simulation/track';
import { shoulderBlend, terrainNoise } from '../simulation/ground';
import models from './generated/foot.json';
import type { PassSites } from './mountain-pass';
import { isMesa } from './horizon';

export function footGeometry(name: keyof typeof models) {
  const { p, c, i } = models[name];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p.map(n => n * .001), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c.map(n => n * .01), 3));
  geo.setIndex(i);
  geo.computeVertexNormals();
  return geo;
}

// Place a panel only where there is earth behind the cap. Map its two ends
// to the actual bank vertices, including the longitudinal grade. The shared
// endpoint keeps the front of the foundation continuous through a corner.
export function buildRetainingWalls(root: THREE.Object3D, stage: StageDefinition, positions: THREE.BufferAttribute,
  rows: number, stride: number, sites: PassSites) {
  if (stage.scenery?.landscape === 'desert') return;
  const anchors: number[] = [];
  const qualifies = (n: number) => positions.getY(n + 5) - positions.getY(n + 3) > 2.36
    && !sites.reserved(positions.getX(n), positions.getZ(n));
  for (const start of [0, rows * stride]) {
    let run = 0;
    for (let i = 0; i < rows; i++) {
      const n = start + i * stride;
      if (qualifies(n) && i < rows - 1) run++;
      else {
        if (run >= 5) {
          for (let j = i - run; j < i - 1; j++) anchors.push(start + j * stride);
        }
        run = 0;
      }
    }
  }
  if (!anchors.length) return;
  const material = new THREE.MeshLambertMaterial({
    name: 'bedrock', color: new THREE.Color(stage.theme.rock).lerp(new THREE.Color('#af9e85'), .58),
    vertexColors: true, flatShading: true,
  });
  material.userData.drawDistance = 185;
  passStone(material, stage);
  const mesh = new THREE.InstancedMesh(footGeometry('revetment'), material, anchors.length);
  mesh.name = 'retaining-stone';
  const a = new THREE.Vector3(), b = new THREE.Vector3(), across = new THREE.Vector3();
  const along = new THREE.Vector3(), up = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  anchors.forEach((n, i) => {
    const side = n < rows * stride ? -1 : 1;
    a.fromBufferAttribute(positions, n + 3);
    b.fromBufferAttribute(positions, n + 3 + stride);
    along.subVectors(a, b).multiplyScalar(side / 5);
    across.set(along.z, 0, -along.x).normalize();
    const end = (i === 0 || anchors[i - 1] !== n - stride || anchors[i + 1] !== n + stride);
    up.set(0, end ? .68 : 1, 0);
    position.lerpVectors(a, b, .5);
    matrix.makeBasis(across, up, along).setPosition(position);
    mesh.setMatrixAt(i, matrix);
  });
  root.add(mesh);
}

/** A seeded strip of grass on the apron and the valley shelf. Alternate
 * passes keep half the plants on each side in the low-quality subset. */
export function buildGroundCover(root: THREE.Object3D, stage: StageDefinition, track: Track,
  sample: (x: number, z: number, slope?: THREE.Vector2) => number, random: () => number,
  distance: (x: number, z: number) => number, pockets: TrackPoint[] = []) {
  const kind = stage.scenery?.landscape;
  const arid = isMesa(stage) || kind === 'desert';
  const alpine = !kind && stage.surfaceCode === 'SNOW';
  const spacing = arid ? 3.85 : alpine ? 3.2 : track.mountainPass ? 1.52 : 1.62;
  const runs = Math.min(6900, Math.ceil(track.length / spacing));
  const gunma = stage.mountainPass && !kind;
  const grass = understoryPatch(arid || kind === 'fields' || (gunma && stage.id === 'akagi') ? 1 : alpine || (gunma && stage.id === 'akina') ? 2 : 0);
  const tufts = new THREE.InstancedMesh(grass, understoryMaterial(100), runs * (track.mountainPass ? 2 : 4) + pockets.length * 2);
  tufts.name = 'bank-grass';
  tufts.count = 0;
  const leaf = new THREE.Color(arid ? '#ca9958' : alpine ? '#a4bdb8' : kind === 'fields' ? '#dcb356' : '#90aa4b');
  if (gunma) {
    leaf.set(stage.id === 'usui' ? '#739246' : stage.id === 'akina' ? '#b39a46' : stage.id === 'myogi' ? '#798b42' : '#9ab94a');
  }
  const base = new THREE.Color(stage.theme.ground);
  const straw = new THREE.Color(stage.theme.shoulder).lerp(leaf, .31);
  const tint = new THREE.Color(), transform = new THREE.Object3D();
  const slope = new THREE.Vector2();
  for (const parity of [0, 1]) for (let i = parity; i < runs; i += 2) {
    for (const side of [-1, 1]) {
      const d = (i + .15 + .7 * random()) * track.length / runs;
      const frame = track.sample(d);
      const patch = terrainNoise(frame.x * 2.3 + side * 131, frame.z * 2.3);
      if (patch < -.48) continue;
      const edge = track.mountainPass ? 1.63 + 2.1 * random() ** 2 : 2.15 + 4.3 * random() ** 2;
      const layers = !track.mountainPass && patch > -.23 ? 2 : 1;
      for (let row = 0; row < layers; row++) {
        const offset = row ? 5.3 + random()*5.8 + patch*2.5 : edge;
        const lane = side * (track.shoulderEdge + offset);
        const x = frame.x + lane * frame.rx, z = frame.z + lane * frame.rz;
        if (distance(x, z) < track.shoulderEdge + 1.56) continue;
        let y = sample(x, z, slope);
        if (!track.mountainPass && offset < 4) {
          // The shoulder ribbon rises above the base heightfield.
          const start = track.shoulderEdge + Math.floor(offset);
          const inner = shoulderBlend(start, track.shoulderEdge);
          const fall = -1.03 * (shoulderBlend(start + 1, track.shoulderEdge) - inner);
          const apron = frame.y - .07 - 1.03 * inner + fall * (Math.abs(lane) - start);
          if (apron > y) {
            y = apron;
            const grade = track.grade(d);
            slope.set(frame.tx * grade + side * frame.rx * fall, frame.tz * grade + side * frame.rz * fall);
          }
        }
        if (!Number.isFinite(y)) continue;
        // The same pockets carry more humus in the ground shader. Keep
        // growth stunted near the gravel edge and on steep exposed faces.
        const growth = growthAt(x, z);
        const shelter = THREE.MathUtils.smoothstep(offset + 1.85 * (growth - .5), 1.28, 4.55);
        const exposed = THREE.MathUtils.smoothstep(slope.length(), .36, 1.08);
        const vigour = (.52 + .48 * shelter) * (.74 + .54 * growth) * (1 - .38 * exposed);
        const height = (arid ? .87 : alpine ? .9 : 1.32) * (.69 + random() * .75 + .47 * patch) * vigour;
        transform.position.set(x, y - .085, z);
        transform.rotation.y = frame.heading + (side < 0 ? Math.PI : 0) + (random() - .5) * .61;
        const spread = .71 + .29 * shelter;
        transform.scale.set((.83 + row*.51 + random() * .46)*spread, height*(.78+row*.34), (1.21 + random() * 1.16)*spread);
        transform.updateMatrix();
        tufts.setMatrixAt(tufts.count, rootPatch(transform.matrix, slope));
        tint.copy(base).lerp(leaf, .49 + random() * .49).multiplyScalar(.98 + random() * .73);
        tint.lerp(straw, .39 * (1 - shelter) + .24 * (1 - growth)).lerp(base, .43 * exposed);
        tufts.setColorAt(tufts.count++, tint);
      }
    }
  }
  // Short fans of grass around shrubs, aligned to the individual ledge
  // rather than to the road. These are the first to go at reduced detail.
  for (const p of pockets) {
    for (const side of [-1, 1]) {
      const angle = random() * Math.PI;
      const x = p.x + side * Math.cos(angle) * .74, z = p.z + side * Math.sin(angle) * .74;
      const y = sample(x, z, slope);
      if (!Number.isFinite(y) || Math.abs(y - p.y) > .68 || slope.length() > .9 || distance(x,z) < track.shoulderEdge + 2.4) continue;
      const size = .48 + .51 * random();
      transform.position.set(x, y - .075, z);
      transform.rotation.y = angle;
      transform.scale.set(size, size * (.54 + .73 * random()), size * 1.23);
      transform.updateMatrix();
      tufts.setMatrixAt(tufts.count, rootPatch(transform.matrix, slope));
      tint.copy(base).lerp(leaf, random()).multiplyScalar(1.32 + random() * .65);
      tufts.setColorAt(tufts.count++, tint);
    }
  }
  root.add(tufts);
  return { mesh: tufts, count: tufts.count };
}
