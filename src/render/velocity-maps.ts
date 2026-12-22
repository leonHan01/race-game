import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import { MapProps } from './map-props';
import type { CircuitLighting } from './circuit-lighting';

// Level a small clearing beside the flat start straight, keeping its driving surface on the terrain mesh.
function clearing(stage: StageDefinition) {
  if (stage.driftPad) return stage.driftPad;
  if (stage.id === 'kelo') return { x: -124, radius: 88 };
  if (stage.id === 'monaco') return { x: -131, radius: 105 };
}

export function levelClearing(stage: StageDefinition, positions: Float64Array) {
  const site = clearing(stage);
  if (!site) return;
  const floor = stage.points[0].y - 1.1;
  for (let i = 0; i < positions.length; i += 3) {
    const distance = Math.hypot(positions[i] - site.x, positions[i + 2]) - site.radius;
    if (distance < 52) positions[i + 1] = THREE.MathUtils.lerp(floor, positions[i + 1], THREE.MathUtils.smoothstep(distance, 18, 52));
  }
}

export function buildVelocityMap(scene: THREE.Object3D, track: Track, ground: (x: number, z: number) => number,
  otherSite?: (x: number, z: number) => boolean, lighting?: CircuitLighting, chimneys?: THREE.Vector3[]) {
  const stage = track.definition, id = stage.id;
  const props = new MapProps();
  // Small grid shared by all planting passes, independent of the number of buildings.
  const occupied = new Set<number>();
  const cell = (n: number) => Math.floor(n / 8);
  const reserve = (x: number, z: number, radius: number) => {
    for (let a = cell(x - radius); a <= cell(x + radius); a++) {
      for (let b = cell(z - radius); b <= cell(z + radius); b++) occupied.add(a * 65536 + b);
    }
  };
  const reserved = (x: number, z: number) => occupied.has(cell(x) * 65536 + cell(z)) || !!otherSite?.(x, z);
  function place(d: number, lane: number, radius: number) {
    const p = track.position(d, lane);
    const y = ground(p.x, p.z);
    if (!Number.isFinite(y) || reserved(p.x, p.z)) return false;
    const near = track.project(p.x, p.z);
    if (Math.hypot(p.x - near.x, p.z - near.z) < track.shoulderEdge + radius + 1) return false;
    props.at(p.x, y, p.z, track.headingAt(d));
    reserve(p.x, p.z, radius);
    return true;
  }

  const site = clearing(stage);
  if (site) {
    const y = stage.points[0].y - 1.1;
    reserve(site.x, 0, site.radius + 5);
    props.at(site.x, y, 0);
    const pad = id === 'kirisame', harbour = id === 'monaco';
    const color = pad ? '#53555e' : harbour ? '#228fa8' : '#91c3d6';
    const disk = new THREE.Mesh(new THREE.CircleGeometry(site.radius, 80), new THREE.MeshStandardMaterial({ color, roughness: pad ? .93 : .28 }));
    disk.position.set(site.x, y + .045, 0); disk.rotation.x = -Math.PI / 2;
    disk.name = pad ? 'drift-pad' : harbour ? 'marina' : 'frozen-lake';
    if (harbour) {
      disk.material.name = 'water';
      disk.material.userData.marina = true;
    }
    scene.add(disk);
    if (pad) {
      for (const r of [14, 32, 54, 79]) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r - .4, r, 80), new THREE.MeshLambertMaterial({ color: r === 79 ? '#ffd268' : '#d2cfbf' }));
        ring.position.set(site.x, y + .075, 0); ring.rotation.x = -Math.PI / 2;
        scene.add(ring);
      }
    } else if (harbour) {
      for (const z of [-48, 0, 48]) {
        props.add('box', '#d4bc98', 30, .45, z, 122, .9, 4);
        for (let i = 0; i < 5; i++) {
          const x = -20 + i * 20;
          props.add('crown', '#fbfbef', x, .8, z - 15, 12, 5, 25);
          props.add('box', '#cadee2', x, 3, z - 14, 7, 2, 10);
          props.add('box', '#31506d', x, 4, z - 14, 7.2, 1, 10.2);
          props.add('box', '#f8f2ed', x, 5, z - 14, 8, 1, 11);
          props.add('column', '#e6e3d5', x, 10, z - 14, .3, 17, .3);
        }
      }
    }
  }

  if (stage.grandstands) {
    const accent = stage.grandstands.accent;
    const colors = id === 'monza' ? ['#22865a','#f6f0db','#db3b3d'] : [accent,'#eee9db','#445471'];
    // The shared grid points north. Keep one level pit deck on the right,
    // stopping short of the last bend on Tsukuba's shorter straight.
    const bays = id === 'tsukuba' ? 2 : 4;
    const y = stage.points[0].y;
    const doors: number[] = [];
    for (let i = 0; i < bays; i++) {
      const z = 37 + i * 24;
      reserve(33, z, 18);
      props.at(33, y, z);
      props.add('box', '#777e83', 0, -2.5, 0, 24, 5, 24);
      props.add('box', '#d6d9d6', 1, 2.5, 0, 16, 5, 24);
      props.add('box', '#284356', .5, 6.6, 0, 17, 3.2, 24);
      props.add('box', colors[i % 3], 0, 8.48, 0, 19, .6, 24);
      props.add('box', '#d9dedc', 0, 4.77, 0, 21, .37, 24);
      for (let j = -11; j < 12; j += 2) props.add('box', '#738895', -8, 6.6, j, .2, 3.2, .13);
      const lamps = lighting?.fixtures;
      lamps?.at(33, y, z);
      lamps?.add('light', accent, -9.53, 8.48, 0, .08, .16, 23.9);
      for (let j = -10; j <= 10; j += 2) {
        const pane = Math.abs(j + i * 3) % 7;
        const tint = pane < 2 ? '#647f98' : pane < 5 ? '#f8ca8e' : '#ffebbf';
        lamps?.add('light', tint, -8.04, 6.63, j, .06, 2.37, 1.82);
        lamps?.add('light', '#fff4d5', -8.07, 7.89, j, .08, .09, 1.8);
      }
      for (const door of [-8,0,8]) {
        doors.push(z + door);
        props.add('box', '#202a33', -7, 1.9, door, .24, 3.8, 6.8);
        props.add('box', accent, -7.2, 4.14, door, .16, .42, 6.8);
        props.add('box', '#b6c6cd', -8.6, 4.54, door, .31, .09, 5.4);
        lamps?.add('light', '#fff4db', -8.6, 4.48, door, .32, .08, 5.2);
        lamps?.add('light', '#4c6478', -7.16, 1.95, door, .07, 3.58, 6.5);
        lamps?.add('light', '#b9eaff', -7.22, 3.56, door, .07, .16, 6.4);
        for (const side of [-1, 1]) lamps?.add('light', '#ffe6be', -7.26, 1.88, door + side * 3.08, .09, 3.25, .095);
        props.add('box', '#ffe69a', -9.6, .01, door - 3.5, 4.8, .02, .12);
      }
      if (id === 'bahrain') props.add('roof', '#fff0ca', 0, 12, 0, 23, 6.5, 24);
      if (!i) {
        props.add('box', '#57616e', 1, 11, 0, 12, 5, 14);
        props.add('box', '#244258', 0, 14, 0, 16, 3.4, 17);
        props.add('box', '#f4f5ea', 0, 15.92, 0, 18, .5, 19);
        for (let j = -3; j <= 3; j++) {
          lamps?.add('light', '#a8dbff', -8.03, 14, j * 2.35, .07, 2.58, 2.21);
          for (const side of [-1,1]) lamps?.add('light', '#ffdb9e', j * 2.26, 14, side * 8.53, 2.1, 2.58, .07);
        }
        for (const x of [-5, 3]) lamps?.add('light', '#ff2b1d', x, 22.08, 0, .26, .28, .26);
        for (const x of [-5, 3]) props.add('column', '#89939e', x, 19, 0, .17, 6, .17);
      }
    }
    lighting?.pitWash(23.5, y + .035, doors);
    if (id === 'tsukuba') {
      for (let i = 0; i < 115; i++) if (place(i * 18, i % 3 ? -24 : 23, 5)) props.tree(0, 0, i % 2 ? '#ffbacb' : '#f4d2d3', 1.45);
    } else if (id === 'monza') {
      for (let i = 0; i < 32; i++) if (place(130 + i * 19, -22, 4)) {
        props.add('column', '#d7dbe3', 0, 5, 0, .28, 11, .28);
        for (let j = 0; j < 3; j++) props.add('box', colors[j], 0, 9, 1 + 2 * j, .15, 3, 2);
      }
    } else if (id === 'bahrain') {
      if (place(234, 83, 31)) {
        props.add('column', '#987866', 0, 22, 0, 23, 62, 23);
        for (let i = 0; i < 7; i++) {
          props.add('column', '#3b4a62', 0, 13 + i * 7, 0, 38, 5.9, 38);
          props.add('column', '#fff0d3', 0, 16 + i * 7, 0, 44, 1.4, 44);
          props.add('light', '#ffa745', 0, 15 + i * 7, 0, 42, .5, 42);
        }
        props.add('roof', '#ffdfb8', 0, 64, 0, 55, 12, 55);
      }
    }
  } else if (id === 'eifelring') {
    if (place(4200, -96, 48)) {
      props.add('box', '#918371', 0, 5, 0, 54, 37, 43);
      for (const x of [-25,25]) for (const z of [-19,19]) {
        props.add('column', '#bbab92', x, 10, z, 16, 53, 16);
        props.add('roof', '#434955', x, 44, z, 21, 20, 21);
      }
    }
    for (let d = 40; d < track.length; d += 230) if (place(d, 32, 11)) {
      for (const x of [-5,5]) props.add('roof', x < 0 ? '#eab844' : '#ea7358', x, 1.4, 0, 10, 5, 9);
    }
  } else if (id === 'monaco') {
    for (let i = 0; i < 93; i++) for (const side of [-1,1]) {
      const d = i * 36;
      if (!place(d, side * 36, 19)) continue;
      const h = 16 + (i * 13 % 31);
      props.add('box', ['#ffdca5','#e79974','#f9cdad'][i % 3], 0, h / 2 - 5, 0, 21, h + 10, 26);
      for (let y = 4; y < h; y += 4) {
        props.add('box', '#567987', -side * 10.6, y, 0, .4, 2, 22);
        props.add('box', '#fbf1de', -side * 11, y - 1, 0, 3, .5, 25);
        if (y === 4 || y === 12) for (const z of [-8, 0, 8]) {
          props.add('box', i % 2 ? '#cf5840' : '#277e84', -side * 11.8, y + 1.3, z, 2.8, .19, 6.6, .19 * side);
        }
      }
    }
    for (let d = 1810; d <= 2010; d += 10) {
      const f = track.sample(d);
      props.at(f.x, f.y, f.z, f.heading);
      props.add('box', '#a59587', 0, 11, 0, 30, 2, 10.3);
      for (const side of [-1,1]) {
        props.add('box', '#ccc1b2', side * 13, 4, 0, 2, 14, 1.6);
        props.add('light', '#ffdf97', side * 7, 9.85, 0, .55, .3, 7);
      }
    }
  } else if (id === 'red-mesa') {
    for (let i = 0; i < 40; i++) if (place(i * 83, i % 2 ? -74 : 88, 31)) {
      const h = 20 + i * 7 % 34;
      props.add('roof', '#ab482a', 0, 4, 0, 59, h + 19, 52);
      props.add('column', '#ce683c', 0, h * .56, 0, 27, h * .6, 24);
      props.add('column', '#e8985f', 0, h * .86, 0, 30, 3, 27);
      if (i % 5 === 0) {
        props.add('crown', i % 2 ? '#e7563f' : '#1e93bc', 0, 113, 0, 28, 34, 28);
        props.add('column', '#ffd164', 0, 112, 0, 27, 4, 27);
        props.add('box', '#83573a', 0, 94, 0, 4, 4, 4);
      }
    }
    for (let i = 0; i < 130; i++) if (place(i * 25, i % 2 ? 25 : -23, 3)) {
      props.add('column', '#527652', 0, 2, 0, .8, 5, .8);
      props.add('box', '#527652', 0, 2, 0, 3, .6, .6);
      for (const x of [-1.25,1.25]) props.add('column', '#527652', x, 2.8, 0, .6, 2, .6);
    }
  } else if (id === 'kelo') {
    for (let i = 0; i < 16; i++) if (place(70 + i * 245, i % 2 ? -37 : 37, 13)) {
      props.add('box', '#90472f', 0, 1, 0, 13, 8, 14);
      props.add('roof', '#f3f3fb', 0, 7, 0, 23, 6, 23);
      props.add('box', '#655755', 4, 8.4, 0, 1.5, 6, 1.5);
      props.add('box', '#e5efff', 4, 11.42, 0, 1.9, .32, 1.9);
      chimneys?.push(props.point(4, 11.6, 0));
      const side = i % 2 ? 1 : -1;
      for (const z of [-4, 3]) {
        props.add('light', '#ffbd63', side * 6.5, 3, z, .25, 1.8, 2.5);
        props.add('box', '#543b33', side * 6.68, 3, z, .16, 1.9, .13);
        props.add('box', '#fcf4f2', side * 6.72, 2, z, .7, .21, 2.9);
      }
    }
  } else if (id === 'kirisame') {
    if (place(145, 64, 24)) {
      for (let i = 0; i < 5; i++) {
        props.add('box', '#94352a', 0, i * 7, 0, 18 - i * 2, 10, 18 - i * 2);
        props.add('roof', '#3a4142', 0, i * 7 + 6, 0, 36 - i * 4, 6, 36 - i * 4);
      }
      props.add('column', '#eab654', 0, 39, 0, 1, 9, 1);
    }
    for (let i = 0; i < 145; i++) if (place(i * 23, i % 2 ? -18 : 18, 2)) {
      props.add('box', '#563a31', 0, 1.6, 0, .32, 4.2, .32);
      props.add('light', '#ff994f', 0, 3.4, 0, 1.2, 1.6, 1.2);
      for (const y of [2.65, 4.17]) props.add('box', '#482924', 0, y, 0, 1.42, .15, 1.42);
      for (const x of [-.58, .58]) for (const z of [-.58, .58]) props.add('box', '#522f24', x, 3.4, z, .13, 1.58, .13);
      props.add('roof', '#393238', 0, 4.45, 0, 2.4, .8, 2.4);
    }
  }
  props.build(scene, id);
  return reserved;
}
