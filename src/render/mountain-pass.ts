import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { planBends } from './pass-furniture';
import { crossingDetails } from './gunma-crossings';
import models from './generated/pass.json';

const { smoothstep } = THREE.MathUtils;

// Prefer gently curving sections on a cross slope. Keep the downhill
// sightline open for the length of a chase camera plus the approach.
function station(track: Track, fraction: number, span: number) {
  const target = track.length * fraction;
  let best = Infinity, distance = target;
  for (let i = -32; i <= 32; i++) {
    const d = target + i * 10;
    const f = track.sample(d);
    let curvature = 0;
    for (let k = -span; k <= span; k += 10) curvature = Math.max(curvature, Math.abs(track.curvature(d + k)));
    const score = curvature * 500 + Math.abs(i) * .023 - .68 * Math.abs(f.rz + .48 * f.rx);
    if (score < best) { best = score; distance = d; }
  }
  return Math.round(distance / 5) * 5;
}

export function passSites(track: Track) {
  const variation = Number(track.definition.number.slice(-1)) || 1;
  const bridge = station(track, .15 + .023 * (variation % 5), 50);
  const tunnel = station(track, .56 + .037 * (variation % 6), 70);
  const f = track.sample(bridge);
  const uphill = Math.sign(f.rz + .48 * f.rx) || 1;
  const t = track.sample(tunnel);
  // Reserve the two local footprints without querying the track index for
  // every bit of grass. Bedrock, tunnel walls and bridge own these areas.
  function reserved(x: number, z: number) {
    const dx = x - f.x, dz = z - f.z;
    if (Math.abs(dx * f.tx + dz * f.tz) < 26 && Math.abs(dx * f.rx + dz * f.rz) < 54) return true;
    return Math.abs((x - t.x) * t.tx + (z - t.z) * t.tz) < 42
      && Math.abs((x - t.x) * t.rx + (z - t.z) * t.rz) < 29;
  }
  // Incise the coarse mesh under the road as well as the two finer banks.
  // The river floats at a single datum independent of deck crossfall.
  function carve(x: number, z: number, y: number, margin: number) {
    const u = Math.abs((x - f.x) * f.tx + (z - f.z) * f.tz);
    const v = ((x - f.x) * f.rx + (z - f.z) * f.rz) * uphill;
    const weight = (1 - smoothstep(u, 7 + margin, 23 + margin)) *
      smoothstep(v, -57 - margin, -32 - margin) * (1 - smoothstep(v, 19 + margin, 42 + margin));
    const floor = f.y - 10 + Math.min(0, v + 7) * .64 + 22 * smoothstep(v, 17 + margin, 23 + margin);
    return THREE.MathUtils.lerp(y, Math.min(y, floor), weight);
  }
  return { bridge, tunnel, uphill, reserved, carve, ...planBends(track, bridge, tunnel) };
}

export type PassSites = ReturnType<typeof passSites>;

// The same station transform that bends the cliff also anchors its plants.
// Interleave both banks so the half-density prefix keeps a mixed skyline.
export function passShelves(track: Track, sites: PassSites) {
  const base = track.sample(sites.bridge).y;
  return models.shelves.map((_, i, all) => {
    const [x, along, h] = all[i % 2 ? all.length - 1 - (i >> 1) : i >> 1];
    const p = track.position(sites.bridge + along * .001, x * .001 * sites.uphill);
    return { x: p.x, y: base + h * .001, z: p.z };
  });
}

export function understoryGeometry(name: 'fern' | 'brush') {
  const { p, c, i } = models[name];
  const geometry = new THREE.BufferGeometry();
  const xyz: number[] = [];
  for (let j = 0; j < p.length; j += 3) xyz.push(p[j] * .001, p[j + 2] * .001, -p[j + 1] * .001);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c.map(n => n * .001), 3));
  geometry.setIndex(i);
  geometry.computeVertexNormals();
  return geometry;
}

// Encode time along the flow at each vertex. Small changes in height at
// the lip cover more seconds than the same drop near the plunge pool.
function flowTime(x: number, height: number) {
  const upper = THREE.MathUtils.clamp(14.4 - height, 0, 9.1);
  const lower = THREE.MathUtils.clamp(5.2 - height, 0, 10.9);
  const flight = Math.sqrt(2 * upper / 9.81) + Math.sqrt(2 * lower / 9.81);
  const horizontal = Math.max(0, x - 19) + Math.min(0, x - 11.5);
  return horizontal / 2.7 + (x - 19) * .045 - flight;
}

export function buildPass(root: THREE.Object3D, track: Track, sites: PassSites, detailed = !!track.definition.mountainPass && !track.definition.scenery?.landscape) {
  for (const name of ['viaduct', 'channel', 'cascade', 'spray', 'vault'] as const) {
    const { p, c, i } = models[name];
    const spray = name === 'spray', water = name === 'cascade' || spray, river = water || name === 'channel';
    const centre = name === 'vault' ? sites.tunnel : sites.bridge;
    const datum = track.sample(centre).y;
    const geo = new THREE.BufferGeometry(), xyz: number[] = [], uv: number[] = [];
    for (let n = 0; n < p.length; n += 3) {
      const x = p[n] * .001, d = p[n + 1] * .001, h = p[n + 2] * .001;
      const offset = river ? x * sites.uphill : x * track.shoulderEdge / 7.5;
      const point = track.position(centre + d, offset);
      xyz.push(point.x, (river ? datum : point.y) + h, point.z);
      if (water) uv.push(d, spray ? h : flowTime(x, h));
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c.map(n => n * .001), 3));
    if (water) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (spray) geo.setAttribute('sprayOpacity', new THREE.Uint8BufferAttribute(models.spray.opacity, 1, true));
    geo.setIndex(i);
    geo.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ name: water ? 'water' : 'pass-stone',
      vertexColors: true, side: THREE.DoubleSide, flatShading: !river });
    if (water) {
      if (spray) {
        material.transparent = true;
        material.depthWrite = false;
        material.forceSinglePass = true;
        material.userData.spray = true;
        material.userData.drawDistance = 145; // Fully faded by 142 m in ScenicSky.
      }
      material.userData.creek = true;
      material.userData.cascade = true;
    }
    if (detailed && (name === 'viaduct' || name === 'vault')) {
      geo.setAttribute('sectionMetres', new THREE.Float32BufferAttribute(p.map(v => v * .001),3));
      material.userData.crossing = name;
      material.userData.brickPortal = name === 'vault' && track.definition.id === 'usui';
      root.add(crossingDetails(track, centre, name));
    }
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'pass-' + name;
    root.add(mesh);
  }
}
