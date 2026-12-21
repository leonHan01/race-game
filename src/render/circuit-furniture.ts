import * as THREE from 'three';
import { SECTORS, type Track, type TrackPoint } from '../simulation/track';
import { startingGrid } from '../simulation/opponents';
import { BAY_LENGTH } from '../content/stand-layout';
import { MapProps } from './map-props';

const steel = '#313e4b', chalk = '#f6f4df';
const distances = [150, 100, 50];

// One atlas for the bridge, trackside vinyl, braking boards and sector signs.
function circuitAtlas(track: Track) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const accent = track.definition.grandstands!.accent;
  function fill(color: string, x: number, y: number, width: number, height: number) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }
  function label(text: string, x: number, y: number, width: number, color = chalk, size = 82) {
    ctx.font = 'italic 900 ' + size + 'px Arial';
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, x, y, width);
  }
  fill('#102033', 0, 0, 1024, 512);
  fill(accent, 0, 115, 1024, 13);
  label(track.definition.english, 512, 85, 810);
  for (const start of [16, 928]) for (let i = 0; i < 16; i++) {
    const row = Math.floor(i / 4);
    if ((row + i) % 2) fill(chalk, start + i % 4 * 20, 17 + row * 20, 20, 20);
  }
  fill(accent, 0, 128, 512, 128);
  label('DUSTLINE', 256, 222, 440);
  label('MOTORSPORT', 768, 218, 452, chalk, 64);
  distances.forEach((d, i) => {
    fill(chalk, 256 * i + 4, 260, 248, 120);
    label(String(d), 256 * i + 128, 359, 215, '#0a1420', 108);
  });
  for (let i = 1; i < SECTORS; i++) {
    fill(accent, (i - 1) * 256 + 5, 394, 14, 108);
    label('S' + i, (i - .5) * 256, 480, 190);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

function panels() {
  const vertices: number[] = [], uv: number[] = [], indices: number[] = [];
  function add(a: TrackPoint, b: TrackPoint, bottom: number, top: number, u: number, v: number, w: number, h: number) {
    const i = vertices.length / 3;
    vertices.push(a.x,a.y+bottom,a.z, b.x,b.y+bottom,b.z, a.x,a.y+top,a.z, b.x,b.y+top,b.z);
    uv.push(u,v, u+w,v, u,v+h, u+w,v+h);
    indices.push(i,i+1,i+2, i+2,i+1,i+3);
  }
  function build(scene: THREE.Object3D, name: string, material: THREE.Material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name;
    scene.add(mesh);
  }
  return { add, build };
}

function fenceMaterial() {
  // Mipmapped wire diamonds disappear into a faint grey veil in the distance.
  const data = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) {
    const x = i % 32, y = Math.floor(i / 32);
    if ((x + y) % 32 < 2 || (x - y + 32) % 32 < 2) data.set([43, 55, 63, 180], i * 4);
  }
  const map = new THREE.DataTexture(data, 32, 32);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  material.forceSinglePass = true; material.userData.drawDistance = 210;
  return material;
}

function paintGrid(scene: THREE.Object3D, track: Track, props: MapProps) {
  const origin = track.sample(0);
  const cells = Math.round(track.roadWidth / .8) * 2, pitch = track.roadWidth / cells;
  const checker = new THREE.DataTexture(new Uint8Array([
    235,235,226,255, 6,8,12,255, 6,8,12,255, 235,235,226,255,
  ]), 2, 2);
  checker.wrapS = THREE.RepeatWrapping; checker.repeat.x = cells / 2;
  checker.generateMipmaps = true; checker.minFilter = THREE.NearestMipmapLinearFilter; checker.needsUpdate = true;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(track.roadWidth, pitch * 2),
    new THREE.MeshLambertMaterial({ map: checker }));
  line.name = 'start-finish-line';
  line.rotation.set(-Math.PI / 2, origin.heading, 0, 'YXZ');
  line.position.set(origin.x, origin.y + .065, origin.z);
  scene.add(line);
  for (const slot of startingGrid(track)) {
    const p = track.position(slot.distance, slot.lane);
    props.at(p.x, p.y + .079, p.z, track.headingAt(slot.distance));
    props.add('box', chalk, 0, 0, -2.8, 3.15, .012, .14);
    props.add('box', '#ffbe32', -1.87, 0, -1.57, .62, .012, .16);
    for (const side of [-1, 1]) props.add('box', chalk, side * 1.5, 0, -1.74, .14, .012, 2.05);
  }
}

// Place the lamps beyond the front row. Only their colours change at countdown ticks.
function startBridge(scene: THREE.Object3D, track: Track, props: MapProps, signs: ReturnType<typeof panels>) {
  const d = 34, p = track.sample(d), span = track.boundaryEdge + .65;
  props.at(p.x, p.y, p.z, p.heading);
  for (const side of [-1, 1]) {
    props.add('box', steel, side * span, 3.3, 0, .58, 9, 1.25);
    props.add('box', track.definition.grandstands!.accent, side * span, 3.6, .68, .62, 4.7, .15);
    props.add('box', steel, side * (span - 1.2), 5.85, 0, 3.6, .24, .6, -side * .76);
  }
  props.add('box', steel, 0, 7.75, 0, span * 2 + 1, 2.48, 1.36);
  props.add('box', steel, 0, 5.82, 0, 6.6, 1.7, .85);
  for (let i = -5; i <= 5; i++) props.add('light', '#fff3da', i * 2, 6.49, 0, 1.48, .08, .25);
  signs.add(track.position(d - .71, -span), track.position(d - .71, span), 6.57, 8.94, 0, .75, 1, .25);
  const lights = new THREE.InstancedMesh(new THREE.CircleGeometry(.317, 18), new THREE.MeshBasicMaterial(), 10);
  lights.name = 'grid-lights';
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 10; i++) {
    const x = (Math.floor(i / 2) - 2) * 1.28;
    const point = track.position(d - .46, x);
    lights.setMatrixAt(i, matrix.makeRotationY(p.heading).setPosition(point.x, p.y + 5.48 + i % 2 * .69, point.z));
  }
  scene.add(lights);
  const red = new THREE.Color('#ff230b'), dark = new THREE.Color('#431a21');
  let last = -1;
  function countdown(seconds: number) {
    const lit = seconds > 0 ? THREE.MathUtils.clamp(6 - Math.ceil(seconds / .6), 0, 5) : 0;
    if (lit === last) return;
    last = lit;
    for (let i = 0; i < 10; i++) lights.setColorAt(i, i < 2 * lit ? red : dark);
    lights.instanceColor!.needsUpdate = true;
  }
  countdown(0);
  return countdown;
}

export function buildCircuitFurniture(scene: THREE.Object3D, track: Track) {
  const layout = track.definition.grandstands!;
  const props = new MapProps(), signs = panels(), net = panels();
  paintGrid(scene, track, props);
  const countdown = startBridge(scene, track, props, signs);
  for (const [centre, side, bays] of layout.sections) {
    const lane = side * (track.boundaryEdge + .85);
    const start = centre - BAY_LENGTH * bays / 2;
    for (let i = 0; i <= 4 * bays; i++) {
      const d = start + i * 6;
      const a = track.position(d, lane);
      props.at(a.x, a.y, a.z, track.headingAt(d));
      props.add('box', steel, 0, 1.65, 0, .115, 5.75, .115);
      props.add('box', steel, -side * .23, 4.78, 0, .09, .82, .09, side * .62);
      if (i === 4 * bays) break;
      const b = track.position(d + 6, lane);
      signs.add(side < 0 ? a : b, side < 0 ? b : a, .36, 1.69, i % 2 * .5, .5, .5, .25);
      net.add(a, b, 1.69, 4.47, 0, 0, 24, 11);
      const mid = track.position(d + 3, lane);
      props.at(mid.x, mid.y, mid.z, track.headingAt(d + 3));
      props.add('box', steel, 0, 4.46, 0, .09, .09, Math.hypot(b.x-a.x,b.z-a.z) + .08);
    }
  }
  function board(d: number, side: number, index: number, split = false) {
    const lane = side * (track.boundaryEdge - .72);
    const p = track.position(d, lane);
    props.at(p.x, p.y, p.z, track.headingAt(d));
    props.add('box', steel, 0, 1.05, -.1, .12, 2.25, .12);
    signs.add(track.position(d, lane - 1.18), track.position(d, lane + 1.18),
      1.38, 2.7, index * .25, split ? 0 : .25, .25, .25);
  }
  for (const [turn, side] of layout.braking) distances.forEach((m, i) => board(turn - m, side, i));
  for (let i = 1; i < SECTORS; i++) {
    const d = track.sectorLength * i;
    for (const side of [-1, 1]) {
      if (!layout.braking.some(([turn, s]) => s === side && distances.some(m => Math.abs(turn - m - d) < 25))) {
        board(d, side, i - 1, true);
      }
    }
  }
  signs.build(scene, 'circuit-signs', new THREE.MeshBasicMaterial({ map: circuitAtlas(track), side: THREE.DoubleSide }));
  net.build(scene, 'catch-fencing', fenceMaterial());
  props.build(scene, 'circuit');
  return countdown;
}
