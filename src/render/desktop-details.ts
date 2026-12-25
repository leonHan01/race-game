import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Batch, DeskShade, gold, horizontal, ink, paper, red, teal, type XYZ } from './desktop-model';

const rounded = (x: number, y: number, z: number, r: number) => new RoundedBoxGeometry(x, y, z, 1, r);

// The pocket calculator doubles as a race souvenir. Its LCD shows the lap length in metres.
export function calculator(length: number) {
  const b = new Batch();
  b.add(rounded(22, 2.8, 32, .9), ink, [0, 1.4, 0]);
  b.add(rounded(21.6, 1.5, 31.6, .56), '#e6decb', [0, 2.7, 0]);
  b.box([19, .22, 6], [0, 3.48, -11.5], ink);
  b.box([17.9, .18, 5], [0, 3.6, -11.5], '#b5c5a6');
  for (const [i, digit] of String(Math.round(length)).split('').reverse().entries()) {
    b.label(Number(digit), 2.5, 3.9, [7.1 - i * 2.5, 3.74, -11.5], ink, horizontal);
  }
  for (let k = 0; k < 4; k++) b.box([1.65, .12, 1.55], [-8.3 + k * 1.8, 3.45, -6.75], '#593f39');
  b.label('MINI', 6.5, 1.6, [5.2, 3.56, -6.75], teal, horizontal);
  const keys = ['789/', '456*', '123-', 'C0=+'];
  for (const [row, line] of keys.entries()) for (const [col, key] of [...line].entries()) {
    const x = col * 5 - 7.5, z = row * 4.96 - 2.6;
    const color = key === 'C' ? red : key === '=' ? teal : col === 3 ? gold : ink;
    b.box([4.5, .4, 4.4], [x, 3.58, z], '#81796b');
    b.add(rounded(4.2, 1.13, 4.1, .31), color, [x, 4, z]);
    const symbol = (angle: number, dz = 0) =>
      b.add(new THREE.BoxGeometry(2.15, .05, .35).rotateY(angle), col === 3 ? ink : paper, [x, 4.61, z + dz]);
    if (key === '=') { symbol(0, -.39); symbol(0, .39); }
    else if (key === '*') { symbol(.785); symbol(-.785); }
    else if (key === '/') symbol(1);
    else if (key === '+') { symbol(0); symbol(Math.PI / 2); }
    else if (key === '-') symbol(0);
    else b.label(key === 'C' ? key : Number(key), 2.3, 2.65, [x, 4.62, z], paper, horizontal);
  }
  return b;
}

export function sharpener() {
  const b = new Batch();
  b.add(rounded(10, 6, 15, .8), '#bb493a', [0, 3, 0]);
  for (const s of [-1, 1]) for (let j = -4; j <= 4; j++) {
    b.box([.36, 4.6, .44], [s * 5, 3, j * 1.25], '#f3724b');
  }
  b.add(new THREE.RingGeometry(1.72, 2.21, 24), '#ff9c59', [0, 3, 7.55]);
  b.add(new THREE.CircleGeometry(1.75, 24), '#321f26', [0, 3, 7.56]);
  b.box([3.6, .18, 12.3], [-.64, 6, 0], ink);
  b.box([3.9, .34, 12.6], [1.8, 6.18, 0], '#acb6bd');
  b.box([.45, .12, 12.6], [-.15, 6.36, 0], '#eef3ed');
  b.cylinder(1.08, 1.13, .3, [1.9, 6.49, 0], '#697881', 16);
  b.add(new THREE.BoxGeometry(1.72, .08, .25).rotateY(.54), ink, [1.9, 6.65, 0]);
  return b;
}

// Real folds, with the keel resting on the desk and two different paper faces.
export function paperPlane() {
  const b = new Batch();
  function fold(points: XYZ[], front: string, back: string) {
    for (const reverse of [false, true]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
      g.setIndex(reverse ? [0, 2, 1] : [0, 1, 2]);
      g.computeVertexNormals();
      b.add(g, reverse ? back : front, [0, 0, 0]);
    }
  }
  const nose: XYZ = [0, 2, -28];
  for (const s of [-1, 1]) {
    const ridge: XYZ = [s * 2.5, 9, 25], tip: XYZ = [s * 22, 6, 18];
    fold([nose, [0, .05, 26], ridge], '#d2c6ae', '#e6dabc');
    fold(s > 0 ? [nose, ridge, tip] : [nose, tip, ridge], '#fff7de', '#d8cbb1');
    fold([nose, tip, [s * 22, 9, 15]], teal, teal);
    // A pen stripe along each wing.
    const stripe = (u: number, v: number): XYZ => [
      s * (2.5 + 19.5 * u) * v, 2.04 + (7 - 3 * u) * v, -28 + (53 - 7 * u) * v,
    ];
    fold([stripe(.48, .06), stripe(.42, 1), stripe(.54, 1)], red, red);
  }
  return b;
}

// Clip-on signal boards either side of the grid. Only update the six lenses
// when the countdown advances, with all sockets in the stationery batch.
export function startSignals(root: THREE.Object3D, props: Batch, shade: DeskShade, roadWidth: number) {
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(.85, 12, 8),
    new THREE.MeshBasicMaterial({ toneMapped: false }), 6);
  lights.name = 'mini-start-lights';
  const m = new THREE.Matrix4();
  for (const s of [-1, 1]) {
    const x = s * (roadWidth / 2 + 4), z = -10;
    const stand = new Batch();
    stand.add(rounded(4.8, 1.6, 4, .45), red, [0, .8, 0]);
    stand.box([1, 2.4, .8], [0, 2.2, 0], '#a0aeb7');
    stand.add(rounded(3.3, 8.1, 1.55, .58), ink, [0, 6.7, 0]);
    for (let i = 0; i < 3; i++) {
      const y = 9.1 - i * 2.4;
      stand.add(new THREE.CylinderGeometry(1.08, 1.08, .35, 16).rotateX(horizontal), '#665d52', [0, y, .87]);
      lights.setMatrixAt(i + (s > 0 ? 3 : 0), m.makeScale(1, 1, .68).setPosition(x, y, z + 1.02));
    }
    props.place(stand, [x, 0, z]);
    shade.patch(x, z, 0, 4.8, 4, 1.3, .48);
  }
  root.add(lights);
  const dark = new THREE.Color('#44242b'), lit = new THREE.Color('#ff3523');
  let last = -1;
  function countdown(seconds: number) {
    const count = seconds > 0 ? THREE.MathUtils.clamp(4 - Math.ceil(seconds), 0, 3) : 0;
    if (count === last) return;
    last = count;
    for (let i = 0; i < 6; i++) lights.setColorAt(i, i % 3 < count ? lit : dark);
    lights.instanceColor!.needsUpdate = true;
  }
  countdown(0);
  return countdown;
}
