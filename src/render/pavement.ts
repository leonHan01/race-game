import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Track } from '../simulation/track';
import type { roadShade } from './road-shade';
import { uphillSide } from './downhill-road';
import type { PassSites } from './mountain-pass';
import { bindRoadSurface, surfaceTile, wheelWear } from './road-surface';
import { ribbon } from './road';
import hardware from './generated/pavement.json';
import banks from './generated/banks.json';

type Shade = ReturnType<typeof roadShade>;

export function buildPavement(root: THREE.Object3D, track: Track, sites: PassSites, shade: Shade) {
  const half = track.roadWidth / 2, edge = track.shoulderEdge;
  const tile = surfaceTile();
  const { theme } = track.definition;
  const surface = new THREE.MeshStandardMaterial({ name: 'road', color: theme.road, side: THREE.DoubleSide });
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
  addFittings(root, track, sites, shade, road.geometry, sides);
  sides.forEach(side => side.dispose());
}

// Project directly onto the two triangles of the rendered ribbon. Sampling
// the centreline again at the stud can bury it on the inside of a hairpin.
function addFittings(root: THREE.Object3D, track: Track, sites: PassSites, shade: Shade,
  road: THREE.BufferGeometry, sides: THREE.BufferGeometry[]) {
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
