import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Track } from '../simulation/track';
import type { roadShade } from './road-shade';
import { uphillSide } from './downhill-road';
import type { PassSites } from './mountain-pass';
import { bindRoadSurface, surfaceTile, wheelWear } from './road-surface';
import { ribbon } from './road';
import { mapRandom } from './map-details';
import hardware from './generated/pavement.json';
import banks from './generated/banks.json';

type Shade = ReturnType<typeof roadShade>;

export function buildPavement(root: THREE.Object3D, track: Track, sites: PassSites, shade: Shade, stage = track.definition) {
  const half = track.roadWidth / 2, edge = track.shoulderEdge;
  const tile = surfaceTile();
  const { theme } = track.definition;
  const surface = new THREE.MeshStandardMaterial({ name: 'road', color: theme.road, side: THREE.DoubleSide });
  if (stage.mountainPass && !stage.scenery?.landscape) surface.userData.gunmaRoad = stage.id;
  const verge = new THREE.MeshStandardMaterial({ name: 'shoulder', color: theme.shoulder, side: THREE.DoubleSide });
  const strip = (left: number, right: number, material: THREE.MeshStandardMaterial) => {
    const mesh = ribbon(track, left, right, lane => Math.abs(lane) > half ? -.07 : .04, material, banks.pitch);
    shade.bind(mesh.geometry, material);
    return mesh;
  };
  const road = strip(-half, half, surface);
  const sides = [strip(-edge, -half, verge).geometry, strip(half, edge, verge).geometry];
  const shoulders = new THREE.Mesh(mergeGeometries(sides)!, verge);
  road.name = 'rally-road';
  shoulders.name = 'pass-shoulders';
  root.add(road, shoulders);
  const litter = stage.mountainPass && !stage.scenery?.landscape ? stage.id : undefined;
  verge.userData.forestLitter = litter === 'akina' || litter === 'usui';
  bindRoadSurface(track, surface, tile, 'road');
  bindRoadSurface(track, verge, tile, 'shoulder');
  wheelWear(track, road.geometry);
  const uv = road.geometry.attributes.uv;
  const approaches = [];
  let warning = 0;
  for (let i = 0; i < uv.count; i += 2) {
    const d = uv.getY(i) * 5;
    while (warning < sites.warnings.length && d > sites.warnings[warning].start) warning++;
    const remaining = (sites.warnings[warning]?.start ?? Infinity) - d;
    const active = remaining <= 78;
    const metres = active ? remaining : 0;
    approaches.push(metres, +active, metres, +active);
  }
  road.geometry.setAttribute('bend', new THREE.Float32BufferAttribute(approaches, 2));
  addFittings(root, track, sites, shade, road.geometry, sides, litter);
  sides.forEach(side => side.dispose());
}

// Millimetres, like the baked hardware. A raised midrib and five pointed
// lobes keep each leaf legible against the darker shoulder under the trees.
function mapleDrift(random: () => number) {
  const patch: typeof hardware.stud = { p: [], c: [], i: [] };
  const tones = ['#d79726','#e9b64a','#b64419','#8c4022','#cc541c'].map(hex => new THREE.Color(hex));
  for (let n = 0; n < 10; n++) {
    const x = (random() - .5) * 720, z = (random() - .5) * 3430;
    const heading = random() * 2 * Math.PI, size = 82 + random() * 57;
    const tint = tones[Math.floor(random() * tones.length)];
    const base = patch.p.length / 3;
    patch.p.push(x,z,23);
    patch.c.push(tint.r * 1000,tint.g * 1000,tint.b * 1000);
    for (let j = 0; j < 10; j++) {
      const a = heading + j * Math.PI / 5;
      const r = size * (j % 2 ? .41 : j === 0 ? 1 : .8);
      patch.p.push(x + Math.cos(a) * r, z + Math.sin(a) * r, 9 + 5 * random());
      const fade = 640 + random() * 310;
      patch.c.push(tint.r * fade,tint.g * fade,tint.b * fade);
      patch.i.push(base,base + 1 + j,base + 1 + (j + 1) % 10);
    }
  }
  return patch;
}

// Sparse scree on the inside of the cut, mixed with folded, narrow leaves
// on Route 18. Use the same millimetre coordinates as the stamped hardware.
function shoulderDrift(random: () => number, forest: boolean) {
  const patch: typeof hardware.stud = { p: [], c: [], i: [] };
  const tone = new THREE.Color();
  for (let n = 0; n < 8; n++) {
    const leaf = forest && n % 3 !== 0;
    const x = 420 * (random() - .5), z = 3100 * (random() - .5);
    const yaw = random() * Math.PI, c = Math.cos(yaw), s = Math.sin(yaw);
    const length = leaf ? 54 + 47 * random() : 21 + 33 * random();
    const width = length * (leaf ? .39 : .78);
    const base = patch.p.length / 3;
    tone.set(leaf ? (n % 2 ? '#946637' : '#918844') : '#827c6e').multiplyScalar(.63 + .69 * random());
    patch.p.push(x, z, leaf ? 18 : length * .69);
    patch.c.push(tone.r * 1110, tone.g * 1110, tone.b * 1110);
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      const u = length * Math.cos(angle), v = width * Math.sin(angle) * (.69 + .5 * random());
      patch.p.push(x + c*u - s*v, z + s*u + c*v, 4 + 6 * random());
      const light = 460 + 340 * random();
      patch.c.push(tone.r * light, tone.g * light, tone.b * light);
      patch.i.push(base, base + 1 + i, base + 1 + (i + 1) % 6);
    }
  }
  return patch;
}

// Project directly onto the two triangles of the rendered ribbon. Sampling
// the centreline again at the stud can bury it on the inside of a hairpin.
function addFittings(root: THREE.Object3D, track: Track, sites: PassSites, shade: Shade,
  road: THREE.BufferGeometry, sides: THREE.BufferGeometry[], litter?: Track['definition']['id']) {
  const xyz: number[] = [], rgb: number[] = [], uv: number[] = [], indices: number[] = [];
  const half = track.roadWidth / 2;
  const point = new THREE.Vector3(), temp = new THREE.Vector3();
  function place(row: number, strip: THREE.BufferGeometry, lane: number, model: typeof hardware.stud) {
    const { position, uv: coords } = strip.attributes;
    const first = row * 2;
    const left = coords.getX(first) * 5, width = coords.getX(first + 1) * 5 - left;
    const start = coords.getY(first) * 5, span = coords.getY(first + 2) * 5 - start;
    const base = xyz.length / 3;
    for (let i = 0; i < model.p.length; i += 3) {
      const x = lane + model.p[i] * .001, y = .5 + model.p[i + 1] * .001 / span;
      const u = (x - left) / width, second = u + y > 1;
      point.fromBufferAttribute(position, first + (second ? 3 : 0)).multiplyScalar(Math.abs(1 - u - y));
      point.addScaledVector(temp.fromBufferAttribute(position, first + 1), second ? 1 - y : u);
      point.addScaledVector(temp.fromBufferAttribute(position, first + 2), second ? 1 - u : y);
      xyz.push(point.x, point.y + model.p[i + 2] * .001, point.z);
      uv.push(x / 5, (start + span * y) / 5);
    }
    for (const v of model.c) rgb.push(v * .001);
    for (const i of model.i) indices.push(base + i);
  }
  const coords = road.attributes.uv;
  for (let row = 1; row < coords.count / 2 - 1; row += 3) {
    place(row, road, 0, hardware.stud);
    if (row % 9 !== 1) continue;
    const d = coords.getY(row * 2) * 5;
    if (Math.abs(d - sites.bridge) < 24) continue;
    const f = track.sample(d);
    const side = Math.sign(uphillSide(f.rx, f.rz)) || 1;
    place(row, sides[side > 0 ? 1 : 0], side * (half + .67), hardware.drain);
  }
  if (litter) {
    const autumn = litter === 'akina', forest = litter === 'usui';
    const random = mapRandom(autumn ? 33 : forest ? 18 : litter === 'myogi' ? 196 : 4);
    const patches = Array.from({ length: 8 }, () => autumn ? mapleDrift(random) : shoulderDrift(random, forest));
    for (let row = 1; row < coords.count / 2 - 1; row++) {
      const d = coords.getY(row * 2) * 5;
      if (Math.abs(d - sites.tunnel) < 46 || Math.abs(d - sites.bridge) < 28) continue;
      // Leave drainage grates, the start grid and all road paint exposed.
      if (d < 25 || d > track.length + 30 || row % 9 === 1) continue;
      const density = autumn && d > track.length - 260 ? .62 : .19 + .17 * Math.cos(d * .074);
      const f = track.sample(d);
      for (const side of [-1,1]) {
        const uphill = uphillSide(f.rx, f.rz) * side;
        const amount = autumn ? 1 : forest ? .91 : (litter === 'myogi' ? .61 : .31) * (1 + .77 * uphill);
        if (random() > density * amount) continue;
        const patch = patches[Math.floor(random() * patches.length)];
        const inset = autumn ? .53 + .29 * random() : .76 + .24 * random();
        place(row, sides[side > 0 ? 1 : 0], side * (half + inset), patch);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .59 });
  metal.userData.drawDistance = 105;
  shade.bind(geo, metal);
  const fittings = new THREE.Mesh(geo, metal);
  fittings.name = 'pass-fittings';
  root.add(fittings);
}
