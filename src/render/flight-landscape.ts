import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { SceneryChunks } from './scenery-chunks';

/** Static scenery stays outside a clear flying corridor and uses no textures or extra lights. */
export function buildFlightLandscape(scene: THREE.Object3D, track: Track) {
  const space = track.definition.flight!; const theme = track.definition.theme;
  const canyon = space.landscape === 'canyon'; const wetland = space.landscape === 'wetland';
  const root = new THREE.Group(); root.name = 'flight-landscape'; scene.add(root);
  let seed = canyon ? 318 : wetland ? 927 : 146;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const material = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: theme.ground, roughness: 1 }));
  ground.name = 'flight-ground';
  const middle = track.sample(track.length / 2); ground.position.set(middle.x, space.floor, middle.z); root.add(ground);

  // A broad river below the route supplies parallax and a continuous navigation reference.
  // Extend open rivers past both ends; closed rivers share the same first/last cross-section.
  const halfWidth = canyon ? 30 : wetland ? 52 : 38;
  const start = track.closed ? 0 : -700; const end = track.length + (track.closed ? 0 : 700);
  const segments = Math.ceil((end - start) / 40);
  const channel = (name: string, bank: number, height: number, color: string) => {
    const positions: number[] = []; const indices: number[] = [];
    for (let i = 0; i <= segments; i++) {
      const distance = start + (end - start) * i / segments;
      const p = track.sample(distance);
      const phase = (track.closed ? 2 * Math.PI * distance / track.length : distance * 0.0009);
      const width = halfWidth + bank + Math.sin(phase * 3) * 6 + Math.cos(phase * 7) * 3;
      for (const side of [-1, 1]) positions.push(p.x + p.rx * width * side, height, p.z + p.rz * width * side);
      if (i < segments) { const v = i * 2; indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: bank ? 1 : 0.48, metalness: bank ? 0 : 0.12 }));
    mesh.name = name; root.add(mesh);
  };
  channel('flight-shore', wetland ? 22 : 13, space.floor + 0.04, theme.shoulder);
  channel('flight-water', 0, space.floor + 0.08, canyon ? '#4d8586' : wetland ? '#758ca7' : '#4e8994');

  const transform = new THREE.Object3D(); const color = new THREE.Color();
  const rockColor = new THREE.Color(theme.rock); const grassColor = new THREE.Color(theme.ground);
  const treeColor = new THREE.Color(theme.trees);
  const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
  const corridor = Math.max(halfWidth + 24, space.radius + 28);
  // Test the nearest segment too: scenery beside one bend must not block the next bend.
  const besideRoute = (lane: number, footprint: number) => {
    const p = track.position(random() * track.length, (random() < 0.5 ? -1 : 1) * lane);
    const nearest = track.project(p.x, p.z);
    return Math.hypot(p.x - nearest.x, p.z - nearest.z) > corridor + footprint ? p : null;
  };
  const instances = (name: string, geometry: THREE.BufferGeometry, count: number, place: () => boolean) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count); mesh.name = name;
    let used = 0;
    for (let i = 0; i < count; i++) {
      transform.position.set(0, space.floor, 0); transform.rotation.set(0, random() * Math.PI * 2, 0); transform.scale.setScalar(1);
      if (!place()) continue;
      transform.updateMatrix(); mesh.setMatrixAt(used, transform.matrix); mesh.setColorAt(used++, color);
    }
    mesh.count = used; root.add(mesh); return mesh;
  };

  instances('flight-meadows', new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2), Math.ceil(track.length / 36), () => {
    const size = 35 + random() * 70; const p = besideRoute(160 + random() * 520, size * 1.4); if (!p) return false;
    transform.position.set(p.x, space.floor + 0.02, p.z); transform.scale.set(size, 1, size * 1.4);
    color.copy(grassColor).lerp(rockColor, canyon ? 0.25 : 0.08).multiplyScalar(0.85 + random() * 0.3); return true;
  });
  instances('flight-hills', rockGeometry, 72, () => {
    const width = 65 + random() * 85; const p = besideRoute(330 + random() * 520, width * 1.4); if (!p) return false;
    const height = canyon ? 65 + random() * 90 : wetland ? 22 + random() * 30 : 30 + random() * 50;
    transform.position.set(p.x, space.floor - height * 0.15, p.z); transform.scale.set(width, height, width * 1.4);
    color.copy(canyon ? rockColor : grassColor).multiplyScalar(0.82 + random() * 0.3); return true;
  });
  const rocks = instances('flight-bank-rocks', rockGeometry, Math.ceil(track.length / 24), () => {
    const width = canyon ? 14 + random() * 24 : wetland ? 12 + random() * 18 : 3 + random() * 8;
    const p = besideRoute(corridor + width * 1.5 + 15 + random() * 150, width * 1.3); if (!p) return false;
    const height = canyon ? 25 + random() * 48 : wetland ? 2 + random() * 3 : 2 + random() * 8;
    transform.position.set(p.x, space.floor + height * 0.2, p.z); transform.scale.set(width, height, width * 1.3);
    color.copy(rockColor).lerp(grassColor, wetland ? 0.65 : 0).multiplyScalar(0.8 + random() * 0.35); return true;
  });

  const trees: { x: number; z: number; height: number; radius: number; tint: number }[] = [];
  const treeAttempts = Math.ceil(track.length * (canyon ? 0.012 : wetland ? 0.04 : 0.065));
  for (let i = 0; i < treeAttempts; i++) {
    const radius = canyon ? 4 + random() * 3 : 6 + random() * 5;
    const p = besideRoute(corridor + 20 + random() * 220, radius); if (!p) continue;
    trees.push({ x: p.x, z: p.z, height: canyon ? 8 + random() * 8 : 14 + random() * 12, radius, tint: 0.75 + random() * 0.4 });
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 1, 1, 5), material, trees.length);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), material, trees.length);
  trunks.name = 'flight-tree-trunks'; crowns.name = 'flight-tree-crowns';
  trees.forEach((tree, i) => {
    transform.rotation.set(0, i * 2.4, 0);
    transform.position.set(tree.x, space.floor + tree.height * 0.5, tree.z); transform.scale.set(0.8, tree.height, 0.8);
    transform.updateMatrix(); trunks.setMatrixAt(i, transform.matrix); trunks.setColorAt(i, color.set('#756a4e').multiplyScalar(tree.tint));
    transform.position.y = space.floor + tree.height * 0.9;
    transform.scale.set(tree.radius, tree.height * 0.45, tree.radius); transform.updateMatrix(); crowns.setMatrixAt(i, transform.matrix);
    crowns.setColorAt(i, color.copy(treeColor).multiplyScalar(tree.tint));
  });
  root.add(trunks, crowns);
  return { treeCount: trees.length, trunks, crowns, rocks, chunks: new SceneryChunks(root) };
}
