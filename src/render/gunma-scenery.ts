import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Track } from '../simulation/track';
import { tintGeometry } from './vehicle-geometry';

type Sample = (x: number, z: number) => number;
type Shade = (x: number, z: number, radius: number, strength: number) => void;

function batch(root: THREE.Object3D, name: string, parts: THREE.BufferGeometry[]) {
  if (!parts.length) return;
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = name;
  root.add(mesh);
  for (const part of parts) part.dispose();
  return mesh;
}

// Myogi's skyline is a row of weathered buttresses. Keep the same flutes
// from foot to crown, with ledges breaking up the exposed grey upper faces.
function crags(root: THREE.Object3D, track: Track, height: Sample, clearance: Sample, random: () => number) {
  const vertices: number[] = [], colors: number[] = [], faces: number[] = [];
  const stone = new THREE.Color('#a29e94'), pine = new THREE.Color('#395632');
  const tint = new THREE.Color();
  const rings = [[-.8,1.16],[.12,1],[.34,.91],[.43,.72],[.73,.66],[.79,.52],[.97,.42],[1,.19]];
  const sides = 17;
  // Anchor scrub directly on the ledge vertices. Only a handful of exposed
  // shelves carry crowns, so the vertical flutes remain visible between them.
  function scrub(rootIndex: number, size: number) {
    const x = vertices[3 * rootIndex], y = vertices[3 * rootIndex + 1], z = vertices[3 * rootIndex + 2];
    const start = vertices.length / 3;
    for (let level = 0; level < 3; level++) {
      for (let j = 0; j < 6; j++) {
        const a = j * Math.PI / 3 + rootIndex;
        const r = size * [.52, 1, .39][level] * (1 + .22 * Math.sin(7 * a + level));
        vertices.push(x + r * Math.cos(a) + .18 * size * level,
          y + size * (level * .97 - .56 + .23 * Math.cos(3 * a)), z + r * Math.sin(a));
        tint.set('#446438').multiplyScalar(.35 + level * .42 + .19 * Math.cos(a));
        colors.push(tint.r,tint.g,tint.b);
        const i = start + level * 6 + j, b = start + level * 6 + (j + 1) % 6;
        if (level < 2) faces.push(i,i + 6,b, b,i + 6,b + 6);
        else if (j > 0 && j < 5) faces.push(start + 12,b,i);
      }
    }
  }
  // Station, offset, height above road. The last two spurs frame the runout.
  for (const [d, lane, rise] of [[305,94,94],[1080,-105,75],[1820,92,90],[2740,-88,77],
    [3520,120,101],[4550,96,74],[track.length + 86,91,108],[track.length + 135,-83,72]]) {
    const f = track.sample(d);
    for (const [offset, scale] of [[-34,.54],[-18,.81],[0,1],[21,.65],[35,.83]]) {
      const x = f.x + (lane + offset) * f.rx + (random() - .5) * 30 * f.tx;
      const z = f.z + (lane + offset) * f.rz + (random() - .5) * 30 * f.tz;
      const y = height(x, z), radius = 14 + random() * 10;
      if (!Number.isFinite(y) || clearance(x, z) < track.shoulderEdge + radius * 1.6 + 8) continue;
      const heightFactor = scale * (1 + .12 * Math.sin(d + offset * 1.7));
      const top = Math.max(f.y + rise * heightFactor, y + 38 * heightFactor);
      const base = vertices.length / 3;
      const ribs = Array.from({ length: sides }, () => .74 + random() * .49);
      for (const [h, width] of rings) {
        for (let j = 0; j < sides; j++) {
          const a = j * 2 * Math.PI / sides;
          const r = radius * width * ribs[j] * (.94 + .12 * random());
          vertices.push(x + r * Math.cos(a) + h * offset * .15, y + h * (top - y) + (random() - .5) * 4,
            z + r * Math.sin(a));
          const shrubs = h < .34 || (h === .43 || h >= .79) && random() < .45;
          tint.copy(shrubs ? pine : stone).multiplyScalar((.5 + .54 * random()) * ribs[j]);
          colors.push(tint.r, tint.g, tint.b);
          if (h === 1) continue;
          const i = vertices.length / 3 - 1, next = j + 1 === sides ? i + 1 - sides : i + 1;
          faces.push(i, i + sides, next, next, i + sides, next + sides);
        }
      }
      const cap = base + (rings.length - 1) * sides;
      for (let j = 1; j < sides - 1; j++) faces.push(cap, cap + j + 1, cap + j);
      for (const level of [3,5,7]) {
        const count = level === 7 ? 2 : 4;
        for (let n = 0; n < count; n++) {
          const anchor = base + level * sides + (base + 5 * n) % sides;
          scrub(anchor, 1.4 + .77 * (1 + Math.sin(anchor)));
        }
      }
    }
  }
  if (!vertices.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ name: 'bedrock', vertexColors: true }));
  mesh.name = 'myogi-crags';
  mesh.material.userData.passRange = 1.8;
  mesh.material.userData.mossyStone = true;
  root.add(mesh);
}

// Akagi's open-sided lookout stands on piles on the valley side.
export function buildLookout(root: THREE.Object3D, track: Track, height: Sample) {
  const site = track.position(track.length - 48, -track.shoulderEdge - 8);
  const parts: THREE.BufferGeometry[] = [];
  const timber = '#694431', roof = '#414446';
  const beam = (x: number, y: number, z: number, w: number, h: number, depth: number, color: string, roll = 0) =>
    parts.push(tintGeometry(new THREE.BoxGeometry(w, h, depth).rotateZ(roll).translate(x, y, z), color));
  beam(0,0,0,5,.32,7,'#957050');
  for (const x of [-2,2]) {
    for (const z of [-3,0,3]) {
      const foot = Math.min(-.5, height(site.x + x, site.z + z) - site.y - .5);
      beam(x,(foot + 3.2) / 2,z,.26,3.2 - foot,.26,timber);
    }
    beam(x,3.04,0,.32,.32,7.6,timber);
    beam(x,.94,0,.13,.14,6,'#b78b61');
    const angle = -Math.sign(x) * .46;
    beam(x * .75,3.92,0,3.4,.2,8,roof,angle);
    for (let i = -5; i <= 5; i++) beam(x * .75,3.75,i * .75,3.4,.15,.12,'#926045',angle);
  }
  for (const z of [-3,0,3]) {
    beam(0,3,z,5.5,.28,.24,timber);
    beam(0,3.8,z,.2,1.45,.2,timber);
  }
  beam(0,4.7,0,.28,.26,8.2,roof);
  const hut = batch(root, 'akagi-lookout', parts)!;
  hut.position.set(site.x, site.y, site.z);
  hut.rotation.y = track.headingAt(track.length - 48);
  return (x: number, z: number) => Math.abs(x - site.x) < 4 && Math.abs(z - site.z) < 6;
}

function azaleas(root: THREE.Object3D, track: Track, height: Sample, random: () => number, shade?: Shade) {
  // Three overlapping leaf masses, with small five-lobed flower clusters on
  // the outside. Build the shared shrub once instead of one mesh per flower.
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const leaves = new THREE.IcosahedronGeometry(.83, 0).scale(1,.98,1.12)
      .translate((i - 1) * .51, i === 1 ? .23 : .04, .16 * Math.cos(i * 3));
    parts.push(tintGeometry(leaves, ['#34491c','#5a762a','#445f27'][i]));
  }
  const blooms = new THREE.BufferGeometry();
  const xyz: number[] = [], rgb: number[] = [];
  const normal = new THREE.Vector3(), tangent = new THREE.Vector3(), up = new THREE.Vector3();
  const center = new THREE.Vector3(), petal = new THREE.Vector3(), tint = new THREE.Color();
  for (let j = 0; j < 46; j++) {
    const a = j * 2.39996, lift = (j + .5) / 46, r = Math.sqrt(1 - lift * lift);
    normal.set(r * Math.cos(a),lift,r * Math.sin(a));
    tangent.set(-Math.sin(a),0,Math.cos(a));
    up.crossVectors(normal,tangent);
    center.copy(normal).multiply(new THREE.Vector3(1.17,.79,.85));
    center.y += .19;
    const radius = .165 + .04 * Math.sin(j * 7);
    tint.set(['#ff592a','#fc7328','#dd3c18','#ff9540'][j % 4]);
    for (let k = 0; k < 5; k++) {
      xyz.push(center.x,center.y,center.z);
      rgb.push(.45,.025,.004);
      for (const phase of [-.55,.55]) {
        const angle = a + k * Math.PI * .4 + phase;
        petal.copy(center).addScaledVector(tangent, radius * Math.cos(angle))
          .addScaledVector(up, radius * Math.sin(angle)).addScaledVector(normal, .082);
        xyz.push(petal.x,petal.y,petal.z);
        rgb.push(tint.r,tint.g,tint.b);
      }
    }
  }
  blooms.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  blooms.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  blooms.computeVertexNormals();
  for (const part of parts) part.deleteAttribute('uv');
  parts.push(blooms);
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const beds = [52,128,244,1520,1850,2810,4210,5350,track.length - 260,track.length - 145,track.length - 55];
  const flowers = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }), beds.length * 40);
  flowers.name = 'akagi-azaleas';
  flowers.material.userData.drawDistance = 192;
  const pose = new THREE.Object3D();
  let count = 0;
  // Low quality takes a prefix of instances. Keep both banks and all beds.
  for (let i = 0; i < 40; i++) for (const d of beds) {
    const side = i % 3 ? 1 : -1;
    const p = track.position(d + (random() - .5) * 51, side * (track.shoulderEdge + 2.1 + random() ** 2 * 6));
    const y = height(p.x, p.z);
    if (!Number.isFinite(y)) continue;
    pose.position.set(p.x, y + .18, p.z);
    pose.rotation.y = random() * 6.28;
    pose.scale.setScalar(.65 + random() * .71);
    pose.updateMatrix();
    shade?.(p.x, p.z, 1.68 * pose.scale.y, .18);
    flowers.setMatrixAt(count, pose.matrix);
    flowers.setColorAt(count++, tint.setRGB(.84 + random() * .23, .73 + random() * .39, .7 + random() * .4));
  }
  flowers.count = count;
  root.add(flowers);
  return { mesh: flowers, count };
}

// Two timber rails and paired sagging utility lines along the Haruna straightaways.
function harunaRoadside(root: THREE.Object3D, track: Track, height: Sample) {
  const parts: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0,1,0);
  function beam(a: THREE.Vector3, b: THREE.Vector3, width: number, color: string) {
    const delta = b.clone().sub(a);
    const box = new THREE.BoxGeometry(width, delta.length(), width);
    box.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()));
    box.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
    parts.push(tintGeometry(box, color));
  }
  for (const start of [30, track.length - 129]) {
    let last: THREE.Vector3 | undefined, pole: THREE.Vector3 | undefined;
    for (let i = 0; i <= 48; i++) {
      const p = track.position(start + i * 3, track.shoulderEdge + 2.9);
      const y = height(p.x, p.z);
      if (!Number.isFinite(y)) { last = pole = undefined; continue; }
      const foot = new THREE.Vector3(p.x,y,p.z);
      beam(foot.clone().addScaledVector(up,-.25),foot.clone().addScaledVector(up,1.32),.19,'#6e4832');
      if (last) for (const h of [.55,1.15]) {
        beam(last.clone().addScaledVector(up,h),foot.clone().addScaledVector(up,h),.14,'#936846');
      }
      last = foot;
      if (i % 12) continue;
      const top = foot.clone().add(new THREE.Vector3(.6,10,0));
      beam(top.clone().addScaledVector(up,-11),top,.28,'#8a8476');
      beam(top.clone().add(new THREE.Vector3(-1,0,0)),top.clone().add(new THREE.Vector3(1,0,0)),.14,'#4b4944');
      if (pole) for (const dx of [-.8,.8]) {
        let a = pole.clone(); a.x += dx;
        for (let j = 1; j <= 6; j++) {
          const t = j / 6;
          const b = pole.clone().lerp(top,t);
          b.x += dx; b.y -= 4.8 * t * (1 - t);
          beam(a,b,.044,'#28282b');
          a = b;
        }
      }
      pole = top;
    }
  }
  batch(root, 'akina-roadside', parts);
}

export function buildGunmaScenery(root: THREE.Object3D, track: Track, height: Sample, clearance: Sample, random: () => number, shade?: Shade) {
  switch (track.definition.id) {
    case 'myogi': crags(root, track, height, clearance, random); break;
    case 'akagi': return azaleas(root, track, height, random, shade);
    case 'akina': harunaRoadside(root, track, height); break;
  }
}
