import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DESK_SUN } from '../content/mini';
import type { Track } from '../simulation/track';
import { Batch, DeskShade, covers, horizontal, ink, labels, paper, red, teal } from './desktop-model';
import { ROAD_SURFACE_OFFSET } from './road';
import { tube, vehicleSurface } from './vehicle-geometry';

// Longitudinal fibres, darker growth rings and fine pores share one small,
// seamless texture. Use the same grain as a shallow relief in grazing light.
function maple() {
  const w = 1024, h = 512, data = new Uint8Array(w * h * 4);
  let seed = 327;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  const fibre = Float32Array.from({ length: h }, () => rand() - .5);
  const tau = Math.PI * 2;
  for (let x = 0; x < w; x++) {
    const u = x * tau / w, curl = Math.sin(u) * 6 + Math.sin(4 * u + 1.2) * 1.2;
    const knot = Math.pow(.5 + .5 * Math.cos(u - 2.4), 5);
    for (let y = 0; y < h; y++) {
      const v = y * tau / h;
      const bent = y + curl + knot * (15 * Math.sin(3 * v) + 6 * Math.sin(8 * v));
      const t = Math.floor(bent), f = bent - t;
      const line = THREE.MathUtils.lerp(fibre[t & 511], fibre[(t + 1) & 511], f);
      const ring = Math.sin(bent * tau / 16 + Math.sin(v * 9) * .6);
      const tone = 17 * line - 13 * Math.pow((ring + 1) / 2, 6) + 5 * Math.cos(v * 4 + Math.sin(u))
        + (rand() - .5) * 10 - (rand() < .014 ? 17 : 0);
      const k = (x + y * w) * 4;
      data[k] = 205 + tone; data[k + 1] = 156 + tone; data[k + 2] = 105 + tone * .88; data[k + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(data, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4; map.needsUpdate = true;
  return map;
}

const windowZ = -115, halfWindow = 196, sill = 19, lintel = 337;
const round = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 1, r);

function tabletop(root: THREE.Object3D, track: Track, walls: Batch, windowX: number) {
  const { minX, maxX, minZ, maxZ } = track.venueBounds!;
  const w = maxX - minX, d = maxZ - minZ, x = (minX + maxX) / 2, z = (minZ + maxZ) / 2;
  const wood = maple();
  wood.repeat.set(w / 182, d / 91);
  const g = new THREE.PlaneGeometry(w, d, 96, 84).rotateX(horizontal);
  const position = g.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  // Project the window rails onto the desk once, also in low quality mode.
  for (let i = 0; i < position.count; i++) {
    const dx = (windowX - x - position.getX(i)) / DESK_SUN.x;
    const u = z + position.getZ(i) + dx * DESK_SUN.z - windowZ, v = dx * DESK_SUN.y;
    const opening = Math.min(halfWindow - Math.abs(u), v - sill, lintel - v,
      Math.abs(u) - 7, Math.abs(v - 206) - 6);
    const sun = THREE.MathUtils.smoothstep(opening, -9, 14);
    const edge = THREE.MathUtils.smoothstep(position.getZ(i) + d / 2, -28, 52);
    const lamp = Math.max(0, 1 - Math.hypot(position.getX(i) + x - 134, position.getZ(i) + z + 63) / 92);
    colors.setXYZ(i, (.62 + .55 * sun + .52 * lamp * lamp) * edge,
      (.69 + .43 * sun + .31 * lamp * lamp) * edge, (.81 + .23 * sun) * edge);
  }
  g.setAttribute('color', colors);
  const floor = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    map: wood, bumpMap: wood, bumpScale: .045, vertexColors: true, roughness: .46,
  }));
  floor.name = 'mini-maple';
  floor.position.set(x, ROAD_SURFACE_OFFSET, z);
  root.add(floor);
  walls.add(round(w + 3, 16, d + 3, 1.5), '#a76d43', [x, -8, z]);
  walls.box([w + 3.2, 1, d + 3.2], [x, -3, z], '#dfae7d');
  for (const side of [-1, 1]) {
    walls.box([36, 357, d - 64], [x + side * (w / 2 - 40), -194, z], '#785038');
  }
}

function studyWindow(walls: Batch, x: number) {
  const frame = new Batch();
  const trim = '#fff2d9';
  // Recessed view, with a pale skyline behind two layers of leafy branches.
  frame.box([432, 361, 3], [0, 169, -34], '#bde6fa');
  // A bright overcast sky seen through the recess. Keep it in the room batch.
  const glass = frame.parts[0].attributes.color;
  for (let i = 0; i < glass.count; i++) glass.setXYZ(i, 1.65, 2.45, 3.1);
  for (let i = 0; i < 12; i++) {
    const height = 50 + 42 * Math.sin(i * 4.1);
    frame.box([38, height, 4], [i * 36 - 198, height / 2, -30], i % 2 ? '#cadad6' : '#e2e9e1');
  }
  for (const side of [-1, 1]) {
    frame.add(tube([[side * 188, 6, -16], [side * 165, 87, -17], [side * 95, 194, -17]], 6), '#716c49', [0, 0, 0]);
    for (let i = 0; i < 64; i++) {
      const a = i * 2.4, r = 65 * Math.sqrt(i / 64);
      const color = ['#6d9863', '#9ac179', '#bed38a', '#588467', '#94b07a'][i % 5];
      frame.add(new THREE.IcosahedronGeometry(1, 0).scale(23, 29, 6), color,
        [side * (139 + r * Math.cos(a)), 114 + 1.65 * r * Math.sin(a) + 23 * Math.sin(7 * a), -20 + 8 * Math.cos(2 * a)]);
    }
  }
  for (const u of [-halfWindow, 0, halfWindow]) frame.box([12, 338, 22], [u, 178, 0], trim);
  for (const y of [sill, 206, lintel]) frame.box([408, 11, 24], [0, y, 0], trim);
  frame.box([444, 12, 62], [0, sill - 7, 18], trim);
  for (let i = 0; i < 5; i++) {
    frame.add(new THREE.BoxGeometry(416, 3, 24).rotateX(-.49), '#d5bda0', [0, lintel - 11 - i * 12, 17]);
  }
  for (const u of [-140, 140]) frame.cylinder(.9, .9, 81, [u, 308, 23], '#b38f64');
  walls.place(frame, [x, 0, windowZ], -Math.PI / 2);
}

function bookcase(walls: Batch, x: number, z: number) {
  const unit = new Batch();
  unit.box([494, 524, 10], [0, 102, -33], '#654a3b');
  for (const side of [-1, 1]) unit.box([12, 524, 82], [side * 246, 102, 0], '#976341');
  for (let row = 0; row < 4; row++) {
    const y = -141 + row * 127;
    unit.box([492, 12, 84], [0, y - 6, 0], '#b98151');
    for (let i = 0; i < 22; i++) {
      const h = 78 + (i * 29 + row * 37) % 37;
      const color = [paper, '#56433b', '#bf8554', '#54726b', ...covers][(i * 7 + row) % 9];
      const spine = new Batch();
      spine.box([19.4, h, 54], [0, h / 2, 0], color);
      for (const band of [9, 14, h - 8]) spine.box([19, 1.3, 1], [0, band, 27], '#ccad78');
      if (i % 3 === 1) {
        const title = new Batch();
        title.label(labels[1 + i % 5], 48, 8, [0, 0, 0]);
        spine.place(title, [0, h / 2, 27.2], 0, Math.PI / 2);
      }
      unit.place(spine, [i * 21 - 220, y, Math.sin(i * 4 + row) * 4]);
    }
  }
  walls.place(unit, [x, 0, z], Math.PI / 2);
}

function room(track: Track, walls: Batch, windowX: number) {
  const { minX, maxX, minZ, maxZ, height } = track.venueBounds!;
  const { wall, structure } = track.definition.venue!;
  const x = (minX + maxX) / 2, z = (minZ + maxZ) / 2;
  const back = minZ - 38, front = maxZ + 458, left = minX - 142;
  const w = windowX - left, d = front - back;
  walls.box([w, 10, d], [left + w / 2, -378, back + d / 2], '#90644e');
  for (const side of [front, back]) walls.box([w, height + 380, 8], [left + w / 2, height / 2 - 190, side], wall);
  for (const side of [left, windowX + 41]) walls.box([8, height + 380, d], [side, height / 2 - 190, back + d / 2], wall);
  studyWindow(walls, windowX);
  bookcase(walls, left + 42, z);
  // Cork rail above the desk, clipped sketches and a brass-rimmed clock.
  const board = new Batch();
  board.box([326, 150, 8], [0, 0, 0], '#966441');
  board.box([312, 136, 4], [0, 0, 5], '#bb8555');
  for (let i = 0; i < 6; i++) {
    const note = new Batch();
    note.box([52, 49, .6], [0, 0, 0], [paper, '#edce73', '#f3aa86', '#a7ccc3'][i % 4]);
    for (let j = 0; j < 4; j++) note.box([23 + 8 * Math.sin(7 * j + i), 1, .15], [-4, 8 - j * 5, .4], '#716555');
    note.add(new THREE.SphereGeometry(2.5, 8, 5), red, [0, 18, 2]);
    board.place(note, [-119 + (i % 4) * 76 + (i > 3 ? 44 : 0), i > 3 ? -29 : 26, 8], 0, .18 * Math.cos(2 * i));
  }
  walls.place(board, [x - 50, 130, back + 8]);
  const clock = new Batch();
  clock.add(new THREE.CylinderGeometry(60, 60, 12, 56).rotateX(-horizontal), '#976439', [0, 0, 0]);
  clock.add(new THREE.CylinderGeometry(56, 56, 2, 56).rotateX(-horizontal), structure, [0, 0, 6]);
  for (let i = 0; i < 60; i++) {
    const a = i * Math.PI / 30;
    clock.add(new THREE.BoxGeometry(i % 5 ? .6 : 2.5, i % 5 ? 2 : 7, .4).rotateZ(-a), ink, [49 * Math.sin(a), 49 * Math.cos(a), 7.2]);
  }
  for (const [angle, length] of [[1.88, 28], [3.8, 43], [5.37, 47]]) {
    clock.add(new THREE.BoxGeometry(length === 47 ? 1 : 3, length, .8).translate(0, length / 2, 0).rotateZ(-angle),
      length === 47 ? red : ink, [0, 0, length === 47 ? 10 : 9]);
  }
  clock.add(new THREE.SphereGeometry(3.6, 12, 6), red, [0, 0, 10]);
  walls.place(clock, [x + 213, 148, back + 11]);
  // A chair back breaking the silhouette beyond the front lip gives a scale cue.
  walls.add(round(254, 220, 28, 13), '#445f62', [x, 14, maxZ + 135]);
  walls.add(round(238, 204, 25, 11), '#607b78', [x, 14, maxZ + 130]);
  for (const s of [-1, 1]) walls.box([12, 112, 14], [x + 83 * s, -111, maxZ + 131], ink);
  walls.add(round(255, 33, 222, 14), '#476360', [x, -152, maxZ + 23]);
}

function keyboard() {
  const keys = new Batch();
  keys.add(round(172, 5.6, 63, 2.4), '#9d9c91', [0, 2.8, 0]);
  keys.add(round(171, 4.6, 62, 2.1), '#e7e2d6', [0, 4.7, 0]);
  keys.box([165, .5, 57], [0, 7, 0], '#555450');
  const rows = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM', ''];
  const widths = [
    [1, ...Array(12).fill(1), 2],
    [1.5, ...Array(12).fill(1), 1.5],
    [1.75, ...Array(11).fill(1), 2.25],
    [2.25, ...Array(10).fill(1), 2.75],
    [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
  ];
  widths.forEach((row, i) => {
    let offset = -7.5;
    row.forEach((width, j) => {
      const x = (offset + width / 2) * 10.9, z = (i - 2) * 11, w = width * 10.9 - .85;
      const paint = !i && !j ? red : width > 1 && width < 4 ? '#acb8b9' : '#f6eee1';
      const cap = new THREE.CylinderGeometry(1, 1, 4.3, 4, 1, false, Math.PI / 4);
      const pos = cap.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const inset = pos.getY(k) > 0 ? 1.6 : 0;
        pos.setX(k, pos.getX(k) * (w - inset) * Math.SQRT1_2);
        pos.setZ(k, pos.getZ(k) * (10 - inset) * Math.SQRT1_2);
      }
      const flat = cap.toNonIndexed();
      flat.computeVertexNormals();
      keys.add(flat, paint, [x, 9.4, z]);
      const char = rows[i][j - 1];
      if (char) keys.label(i === 0 ? Number(char) : char, 4, 4, [x - 1.1, 11.62, z - 1], ink, horizontal);
      offset += width;
    });
  });
  return keys;
}

function workstation(props: Batch, shade: DeskShade) {
  const pad = new Batch();
  pad.add(round(273, 1.6, 96, .75), '#26383d', [0, .8, 0]);
  pad.add(round(271, .4, 94, .2), '#3a5255', [0, 1.63, 0]);
  for (const s of [-1, 1]) pad.box([265, .04, .32], [0, 1.87, s * 45.2], '#7d8a80');
  pad.add(round(176, .18, 65, .09), '#25393b', [-38, 1.93, .5]);
  pad.place(keyboard(), [-36, 2, 0]);
  const mouse = new Batch();
  mouse.add(new THREE.CylinderGeometry(1, 1, 1.2, 32).scale(15, 1, 24), '#242929', [0, .6, 0]);
  mouse.add(new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(15.4, 15, 24.8), '#dbd7cd', [0, 1, 0]);
  mouse.add(tube([[0, 1, -24.8], [0, 9.1, -21], [0, 14.9, -10], [0, 16, -.5]], .42, 16), ink, [0, 0, 0]);
  mouse.add(new THREE.CylinderGeometry(4.2, 4.2, 2.7, 20).rotateZ(horizontal), '#455255', [0, 12.8, -10]);
  pad.place(mouse, [101, 1.9, 1], -.22);
  props.place(pad, [177, 0, 10]);
  shade.patch(177, 10, 0, 271, 95, 4, .48);
}

function coffee(props: Batch, shade: DeskShade) {
  const cup = new Batch();
  cup.cylinder(30, 29, 1.7, [0, .85, 0], '#9a6745', 48);
  cup.cylinder(28.8, 28.8, .18, [0, 1.75, 0], '#c59263', 48);
  cup.cylinder(21, 21, .16, [0, 1.89, 0], '#886046', 48);
  const profile = [[0, 2], [16, 2], [18, 2.6], [19.5, 4.8], [21, 9], [22, 46],
  [21.8, 47.2], [21, 47.6], [20.1, 47.2], [19.8, 46], [19, 30], [0, 30]];
  cup.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 48), '#f5eee0', [0, 0, 0]);
  cup.add(new THREE.TorusGeometry(12.8, 2.8, 10, 24, Math.PI).rotateZ(horizontal), '#efe5d3', [21, 25, 0]);
  for (const y of [10, 13]) cup.cylinder(21.3, 21.3, 1.2, [0, y, 0], teal, 48);
  cup.cylinder(19.6, 19, 2, [0, 39, 0], '#452314', 48);
  cup.add(new THREE.TorusGeometry(19, .66, 6, 48).rotateX(horizontal), '#a8632d', [0, 40, 0]);
  for (let i = 0; i < 21; i++) {
    const a = i * .27, r = 18 - Math.sin(i * 3);
    cup.cylinder(.24 + .2 * Math.cos(i), .1, .08, [Math.sin(a) * r, 40.06, r * Math.cos(a)], '#d49752', 7);
  }
  props.place(cup, [253, 0, -83], -.42);
  shade.round(253, -83, 29);
}

function houseplant(props: Batch, shade: DeskShade) {
  const plant = new Batch();
  plant.cylinder(33, 33, 3, [0, 1.5, 0], '#9e4f31', 36);
  plant.cylinder(29, 21, 39, [0, 22.5, 0], '#bf6945', 36);
  plant.cylinder(30.5, 30.5, 7, [0, 40, 0], '#d88356', 36);
  plant.cylinder(27, 27, 1, [0, 43.2, 0], '#412f22', 36);
  for (let i = 0; i < 23; i++) {
    const yaw = i * 2.4;
    const reach = 59 - i * 2.1, rise = 23 + i * 2.4;
    const point = (u: number, v: number): [number, number, number] => {
      const width = Math.sin(Math.PI * u) * (6 + i % 5);
      return [(2 * v - 1) * width, rise * u + 26 * Math.sin(Math.PI * u) + width * Math.abs(v - .5) * .56, -reach * u];
    };
    const leaf = new Batch();
    for (const reverse of [false, true]) {
      leaf.add(vehicleSurface(9, 2, point, reverse), reverse ? '#345a37' :
        ['#65853d', '#477041', '#789447', '#416e4d'][i % 4], [0, 0, 0]);
    }
    leaf.add(tube([point(0, .5), point(.3, .5), point(.6, .5), point(.94, .5)], .28), '#95a85a', [0, .25, 0]);
    plant.place(leaf, [0, 42, 0], yaw);
  }
  props.place(plant, [451, 0, -57]);
  shade.round(451, -57, 33);
}

export function buildStudy(root: THREE.Object3D, track: Track, walls: Batch, props: Batch, shade: DeskShade) {
  const windowX = track.venueBounds!.maxX + 65;
  tabletop(root, track, walls, windowX);
  room(track, walls, windowX);
  workstation(props, shade);
  coffee(props, shade);
  houseplant(props, shade);
}
