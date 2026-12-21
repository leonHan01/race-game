import { groundCoverFor } from './ground-cover';
import { detailBatch, mapRandom } from './map-details';
import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { SceneryChunks } from './scenery-chunks';
import { understoryMaterial, understoryPatch } from './ecology';

// Stay inside the same unit footprint used to reserve the flying corridor.
function hillside(kind: 'bluff' | 'meadow' | 'mesa' | 'hill' | 'stone') {
  const canyon = kind === 'bluff' || kind === 'mesa';
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  // Scree apron, eroded shoulder and a recessed sandstone cap. The much
  // smaller riverbank buttes share the outline with a low, rounded lip.
  const tiers = kind === 'stone' ? [[1, -.44, .52], [.68, .68, .96]]
    : kind === 'meadow' ? [[1, -.12, .96], [.46, .63, 1.03]]
    : kind === 'bluff' ? [[1, -.6, .62], [.67, .59, .86], [.39, .91, 1.09]] : canyon
    ? [[1, 0, .67], [.68, .31, .92], [.53, .71, .94], [.34, .944, 1.09]]
    : [[1, 0, .71], [.69, .48, .89], [.33, .88, 1.09]];
  const count = { meadow: 8, bluff: 8, mesa: 14, hill: 12, stone: 7 }[kind];
  const stride = tiers.length;
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count;
    const ridge = .65 * Math.cos(3 * angle + .4) + .35 * Math.sin(5 * angle);
    const a = i * stride, b = (i + 1) % count * stride;
    for (const [radius, height, tint] of tiers) {
      const r = radius * (.91 + .073 * ridge + .032 * height * Math.sin(2 * angle));
      const y = height * (1 + (canyon ? .041 : .077) * ridge);
      points.push(Math.cos(angle) * r + Math.max(0, height) * .14, y, Math.sin(angle) * r);
      const value = tint * (1 + .12 * ridge);
      colors.push(value * (canyon ? 1.09 : 1), value, value * .94);
    }
    for (let j = 0; j < stride - 1; j++) indices.push(a + j, a + j + 1, b + j, b + j, a + j + 1, b + j + 1);
    indices.push(a + stride - 1, count * stride, b + stride - 1);
  }
  points.push(.14, 1, 0); colors.push(1.23, 1.17, 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

/** Static scenery stays outside a clear flying corridor and uses no textures or extra lights. */
export function buildFlightLandscape(scene: THREE.Object3D, track: Track) {
  const space = track.definition.flight!; const theme = track.definition.theme;
  const canyon = space.landscape === 'canyon'; const wetland = space.landscape === 'wetland';
  const root = new THREE.Group(); root.name = 'flight-landscape'; scene.add(root);
  let seed = canyon ? 318 : wetland ? 927 : 146;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  const slope = material.clone(); slope.vertexColors = true;
  slope.name = 'landscape';
  if (canyon) slope.userData.landscape = 'wasteland';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 1 }));
  ground.material.name = 'landscape'; ground.name = 'flight-ground';
  ground.material.userData.bedding = groundCoverFor(track.definition);
  slope.userData.bedding = ground.material.userData.bedding;
  const middle = track.sample(track.length / 2); ground.position.set(middle.x, space.floor, middle.z);
  // A moving floor cannot use the static frustum bounds of the race landscape.
  (track.definition.freeCourse ? scene : root).add(ground);

  // A broad river below the route supplies parallax and a continuous navigation reference.
  // Extend open rivers past both ends; closed rivers share the same first/last cross-section.
  const halfWidth = canyon ? 30 : wetland ? 52 : 38;
  const start = track.closed ? 0 : -700; const end = track.length + (track.closed ? 0 : 700);
  const segments = Math.ceil((end - start) / 40);
  const phaseAt = (d: number) => track.closed ? 2 * Math.PI * d / track.length : d * .0009;
  const widthAt = (phase: number) => halfWidth + Math.sin(phase * 3) * 6 + Math.cos(phase * 7) * 3
    + 1.41 * Math.sin(phase*29 + .9) + .82 * Math.sin(phase*43);
  const channel = (name: string, bank: number, height: number, color: string) => {
    const positions: number[] = []; const indices: number[] = []; const tints: number[] = [];
    const columns = bank ? 2 : 3;
    for (let i = 0; i <= segments; i++) {
      const distance = start + (end - start) * i / segments;
      const p = track.sample(distance);
      const phase = phaseAt(distance);
      const width = widthAt(phase) + bank;
      // Meandering dark channel with brighter shallows, using the existing water draw.
      for (let j = 0; j < columns; j++) {
        const middle = !bank && j === 1;
        const lane = width * (middle ? Math.sin(phase * 11) * 0.32 : j === 0 ? -1 : 1);
        positions.push(p.x + p.rx * lane, height, p.z + p.rz * lane);
        if (bank) {
          const damp = Math.sin(phase*19+j*3) + .52*Math.sin(phase*47+j);
          tints.push(.84 + damp*.19, .86 + damp*.16, .83 + damp*.13);
        } else {
          const ripple = Math.sin(phase * 53 + j) * 0.09;
          if (middle) tints.push(0.47 + ripple, 0.66 + ripple, 0.86 + ripple);
          else tints.push(1.45 + ripple, 1.32 + ripple, 1.04 + ripple);
        }
        if (i < segments && j + 1 < columns) {
          const v = i * columns + j;
          indices.push(v, v + 1, v + columns, v + 1, v + columns + 1, v + columns);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: bank ? 1 : 0.48, metalness: bank ? 0 : 0.12 }));
    mesh.material.name = bank ? 'landscape' : 'water';
    if (!bank) mesh.material.userData.aerial = true;
    mesh.name = name;
    root.add(mesh);
  };
  channel('flight-shore', wetland ? 22 : 13, space.floor + 0.04, theme.shoulder);
  channel('flight-water', 0, space.floor + 0.08, canyon ? '#4d8586' : wetland ? '#758ca7' : '#4e8994');

  const transform = new THREE.Object3D(); const color = new THREE.Color();
  // Preserve the navigation corridor. Even the tallest shelf lies below
  // the gate clearance. One batch stays under the canyon triangle limit.
  const bars = detailBatch(canyon ? 'shelf' : wetland ? 'reedbed' : 'sandbar', 28, 720);
  const shoal = mapRandom(canyon ? 213 : wetland ? 515 : 417);
  for (let i = 0; i < bars.instanceMatrix.count; i++) {
    const d = track.length * (i+.67*shoal()) / bars.instanceMatrix.count;
    const f = track.sample(d);
    const lane = (i % 2 ? 1 : -1) * (widthAt(phaseAt(d)) + shoal()*6 - 3);
    transform.position.set(f.x+lane*f.rx,space.floor,f.z+lane*f.rz);
    transform.rotation.y = f.heading + (shoal()-.5)*.36;
    transform.scale.set(5+shoal()*9,(canyon ? 3 : .8) + shoal()*2,14+shoal()*29);
    transform.updateMatrix();
    bars.setMatrixAt(bars.count,transform.matrix);
    bars.setColorAt(bars.count++,color.setScalar(.69+shoal()*.58));
  }
  root.add(bars);
  const rockColor = new THREE.Color(theme.rock); const grassColor = new THREE.Color(theme.ground);
  const treeColor = new THREE.Color(theme.trees);
  const rockGeometry = hillside(canyon ? 'bluff' : 'stone');
  const corridor = Math.max(halfWidth + 24, space.radius + 28);
  // Test the nearest segment too: scenery beside one bend must not block the next bend.
  const besideRoute = (lane: number, footprint: number) => {
    const p = track.position(random() * track.length, (random() < 0.5 ? -1 : 1) * lane);
    const nearest = track.project(p.x, p.z);
    return Math.hypot(p.x - nearest.x, p.z - nearest.z) > corridor + footprint ? p : null;
  };
  const instances = (name: string, geometry: THREE.BufferGeometry, count: number, place: () => boolean) => {
    const mesh = new THREE.InstancedMesh(geometry, geometry.hasAttribute('color') ? slope : material, count); mesh.name = name;
    let used = 0;
    for (let i = 0; i < count; i++) {
      transform.position.set(0, space.floor, 0); transform.rotation.set(0, random() * Math.PI * 2, 0); transform.scale.setScalar(1);
      if (!place()) continue;
      transform.updateMatrix(); mesh.setMatrixAt(used, transform.matrix); mesh.setColorAt(used++, color);
    }
    mesh.count = used; root.add(mesh); return mesh;
  };

  // Sink the irregular outer ring below grade so it meets the floodplain
  // without a flat, painted-on polygon or a coplanar depth fight.
  instances('flight-meadows', hillside('meadow'), Math.ceil(track.length / 60), () => {
    const size = 35 + random() * 70; const p = besideRoute(160 + random() * 520, size * 1.4); if (!p) return false;
    transform.position.set(p.x, space.floor, p.z); transform.scale.set(size, size * (wetland ? .026 : .054), size * 1.4);
    color.copy(grassColor).lerp(rockColor, canyon ? .12 : .05).multiplyScalar(.93 + random() * .14); return true;
  });
  instances('flight-hills', hillside(canyon ? 'mesa' : 'hill'), 65, () => {
    const width = 65 + random() * 85; const p = besideRoute(330 + random() * 520, width * 1.4); if (!p) return false;
    const height = canyon ? 65 + random() * 90 : wetland ? 22 + random() * 30 : 30 + random() * 50;
    transform.position.set(p.x, space.floor - height * 0.15, p.z); transform.scale.set(width, height, width * 1.4);
    color.copy(canyon ? rockColor : grassColor).multiplyScalar(0.82 + random() * 0.3); return true;
  });
  const rocks = instances('flight-bank-rocks', rockGeometry, Math.ceil(track.length / (canyon ? 36 : wetland ? 31 : 24)), () => {
    const width = canyon ? 14 + random() * 24 : wetland ? 12 + random() * 18 : 3 + random() * 8;
    const p = besideRoute(corridor + width * 1.5 + 15 + random() * 150, width * 1.3); if (!p) return false;
    const height = canyon ? 25 + random() * 48 : wetland ? 2 + random() * 3 : 2 + random() * 8;
    transform.position.set(p.x, space.floor + height * 0.2, p.z); transform.scale.set(width, height, width * 1.3);
    color.copy(rockColor).lerp(grassColor, wetland ? 0.65 : 0).multiplyScalar(0.8 + random() * 0.35); return true;
  });

  const trees: { x: number; z: number; height: number; radius: number; tint: number }[] = [];
  const treeAttempts = Math.ceil(track.length * (canyon ? .024 : wetland ? .065 : .095));
  for (let i = 0; i < treeAttempts; i++) {
    const radius = canyon ? 4 + random() * 3 : 6 + random() * 5;
    const p = besideRoute(corridor + 15 + random() ** 1.8 * 208, radius); if (!p) continue;
    trees.push({ x: p.x, z: p.z, height: canyon ? 8 + random() * 8 : 14 + random() * 12, radius, tint: 0.75 + random() * 0.4 });
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 1, 1, 4, 1, true), material, trees.length);
  // Reuse the seven sprays of the Blender shrub inside the reserved
  // crown radius. Keep the same instance indices as the trunks for LOD.
  const crowns = new THREE.InstancedMesh(understoryPatch(3), understoryMaterial(870), trees.length);
  trunks.name = 'flight-tree-trunks'; crowns.name = 'flight-tree-crowns';
  trees.forEach((tree, i) => {
    transform.rotation.set(0, i * 2.4, 0);
    transform.position.set(tree.x, space.floor + tree.height * .34, tree.z); transform.scale.set(.62, tree.height * .68, .62);
    transform.updateMatrix(); trunks.setMatrixAt(i, transform.matrix); trunks.setColorAt(i, color.set('#756a4e').multiplyScalar(tree.tint));
    transform.position.y = space.floor + tree.height * .36;
    transform.scale.set(tree.radius*.67, tree.height*.62, tree.radius*.67); transform.updateMatrix(); crowns.setMatrixAt(i, transform.matrix);
    crowns.setColorAt(i, color.copy(treeColor).multiplyScalar(tree.tint * 1.64));
  });
  root.add(trunks, crowns);
  return { treeCount: trees.length, trunks, crowns, rocks, chunks: new SceneryChunks(root),
    extend: track.definition.freeCourse ? (x: number, z: number) => ground.position.set(x, space.floor, z) : undefined };
}
