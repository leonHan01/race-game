import { rockGeometry, weathered } from './ecology';
import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import models from './generated/map-details.json';
import { isMesa, panoramaFor } from './horizon';

type Model = keyof typeof models;

// Blender stores metres as integer millimetres. Material seams have separate
// vertices so the bark, end grain, snow caps and petals retain distinct colours.
export function mapGeometry(name: Model) {
  if (weathered(name)) return rockGeometry(name);
  return paletteGeometry(name, models[name]);
}

export function paletteGeometry(name: string, { p, i, c, palette }: typeof models[Model]) {
  const geometry = new THREE.BufferGeometry();
  const swatches = palette.map(hex => new THREE.Color('#' + hex));
  const rgb = new Float32Array(c.length * 3);
  c.forEach((index, k) => swatches[index].toArray(rgb, 3*k));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p.map(v => v * .001), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  geometry.setIndex(i);
  geometry.computeVertexNormals();
  geometry.name = name;
  return geometry;
}

export function specimens(stage: StageDefinition): [Model, Model] {
  const landscape = stage.scenery?.landscape;
  const park = stage.coaster;
  switch (landscape) {
    case 'desert': return ['agave', 'saguaro'];
    case 'fields': return ['wheat', 'bales'];
    case 'wasteland': return /basalt|caldera/.test(stage.id) ? ['scoria','basalt'] : ['strata','butte'];
    case 'mountains': return ['saxifrage','cordwood'];
    case 'prairie': return ['poppies',park ? 'marquee' : 'pasture'];
  }
  if (stage.surfaceCode === 'SNOW') return ['frost', 'serac'];
  if (isMesa(stage)) return ['strata','butte'];
  if (park) return ['poppies','marquee'];
  if (stage.id === 'myogi') return ['ferns','basalt'];
  if (stage.id === 'akagi') return ['poppies','pasture'];
  if (stage.id === 'bamboo-descent' || stage.id === 'jade-serpent') return ['ferns','bamboo'];
  if (panoramaFor(stage) === 'autumn' || /maple|amber/.test(stage.id)) return ['bracken','cordwood'];
  if (/meadow|open-range|valley|garden|windmill/.test(stage.id)) return ['poppies','pasture'];
  if (panoramaFor(stage) === 'desert') return ['agave','saguaro'];
  return [stage.scenery?.trees === 'broadleaf' ? 'ferns' : 'saxifrage','cordwood'];
}

export function detailBatch(name: Model, capacity: number, distance: number) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !weathered(name), side: THREE.DoubleSide });
  if (name === 'butte' || name === 'basalt' || name === 'serac') {
    mat.name = 'bedrock';
    mat.userData.landscape = name === 'serac' ? 'mountains' : 'wasteland';
  }
  mat.userData.drawDistance = distance;
  const mesh = new THREE.InstancedMesh(mapGeometry(name), mat, capacity);
  mesh.name = 'habitat-' + name;
  mesh.count = 0;
  return mesh;
}

export function mapRandom(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

type Sampler = (x: number, z: number) => number;
export function roadsideDetails(scene: THREE.Object3D, track: Track, stage: StageDefinition,
  height: Sampler, distance: Sampler, shade: (x: number, z: number, radius: number, strength: number) => void) {
  const random = mapRandom([...stage.id].reduce((seed, c) => Math.imul(seed, 31) + c.charCodeAt(0), 935));
  const transform = new THREE.Object3D(), tint = new THREE.Color(), normal = new THREE.Vector3();
  return specimens(stage).map((name, layer) => {
    const large = layer === 1;
    const rock = name === 'butte' || name === 'serac' || name === 'basalt';
    const upright = large && !rock;
    const pitch = large ? rock ? 83 : name === 'marquee' ? 253 : 154 : 13;
    const groups = Math.min(large ? 92 : 385, Math.ceil(track.length / pitch));
    const mesh = detailBatch(name, groups * (large ? 2 : 4), large ? 298 : 134);
    const pos = mesh.geometry.attributes.position;
    let radius = 0;
    for (let i = 0; i < pos.count; i++) radius = Math.max(radius, Math.hypot(pos.getX(i),pos.getZ(i)));
    // Interleave sections so the half-count quality setting keeps both banks.
    for (const pass of [0,1]) for (let i = pass; i < groups; i += 2) {
      const d = (i + .15 + random() * .67) * track.length / groups;
      const side = random() < .5 ? 1 : -1;
      const base = large ? 8 + random() * (rock ? 23 : 15) : (track.mountainPass ? 2.3 : 4.85) + random() ** 2 * 3.4;
      const copies = large ? (rock && random() < .53 ? 2 : 1) : 2 + Math.floor(random()*3);
      for (let j = 0; j < copies; j++) {
        const f = track.sample(d + j * (large ? 8 : 1.28) + random()*.65);
        const size = (rock ? 1.36 : .74) + random() * (rock ? 1.69 : .61);
        const lane = side * (track.shoulderEdge + base + random() * (large ? 5 : 1.6));
        const x = f.x + f.rx * lane, z = f.z + f.rz * lane;
        const footprint = radius * size;
        if (distance(x,z) < track.shoulderEdge + footprint + .55) continue;
        const nearest = track.project(x,z);
        if (Math.hypot(nearest.x-x, nearest.z-z) < track.shoulderEdge + footprint + .34) continue;
        const y = height(x,z);
        if (!Number.isFinite(y)) continue;
        const r = large ? footprint * .85 : .43;
        const a = height(x-r,z), b = height(x+r,z), c = height(x,z-r), e = height(x,z+r);
        if (![a,b,c,e].every(Number.isFinite)) continue;
        const rise = Math.max(a,b,c,e)-Math.min(a,b,c,e);
        if (upright && rise > (name === 'bales' ? .34 : .79) * size) continue;
        transform.position.set(x, y - (rock ? .13 : .034) * size, z);
        const yaw = upright ? f.heading + (name === 'pasture' ? Math.PI/2 : 0) + .27*(random()-.5) : random()*Math.PI*2;
        transform.rotation.set(0,yaw,0);
        if (!large) {
          // Follow the actual triangle slope, keeping roots inside switchback banks.
          normal.set(a-b,2*r,c-e).normalize();
          transform.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP,normal);
          transform.rotateY(yaw);
        }
        transform.scale.set(size, size * (upright ? 1 : .73 + .56*random()), size);
        transform.updateMatrix();
        mesh.setMatrixAt(mesh.count,transform.matrix);
        tint.setScalar(.76 + random()*.48).offsetHSL((random()-.5)*.038,0,0);
        mesh.setColorAt(mesh.count++,tint);
        if (large) shade(x,z,Math.max(4,footprint*1.54),.28);
      }
    }
    scene.add(mesh);
    return { mesh, count: mesh.count };
  });
}
