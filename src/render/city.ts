import * as THREE from 'three';
import { BLOCK_INSET, CITIES, STREET_HALF, cityHeight, HIKARI_PASS, PASS_HALF, type CityId } from '../content/city-maps';
import { MapProps } from './map-props';

export function buildCity(scene: THREE.Object3D, id: CityId) {
  const { streets, west, east, north, south, blocks, columns, rows, river } = CITIES[id];
  const night = id === 'gotham';
  const windowHeight = night ? .75 : 1.9;
  const props = new MapProps();
  const asphalt = night ? '#434957' : '#575e65', pavement = night ? '#858a9c' : '#b9b7ae';
  const window = night ? ['#ffbc67','#8eebff','#fb739b','#ffe9ba'] : ['#507588','#475e6f','#6995ac','#4e7578'];
  const walls = night ? ['#263447','#4c4850','#33425c','#5d555c'] : ['#e6dac5','#cdd4cc','#9aafb8','#dac1ab'];
  const island = (a: number, b: number) => {
    const width = b - a + BLOCK_INSET * 2, depth = south - north + BLOCK_INSET * 2;
    props.at((a + b) / 2, 0, (north + south) / 2);
    props.add('box', pavement, 0, -2.04, 0, width, 4, depth);
    for (const side of [-1, 1]) {
      props.add('box', '#596473', 0, .38, side * (depth / 2 - .3), width, .85, .6);
      // The facing river banks have openings at bridge approaches.
      const x = side * (width / 2 - .3);
      if (!night && side < 0) {
        for (const [from, to] of [[north - BLOCK_INSET, -550 - PASS_HALF], [-550 + PASS_HALF, 550 - PASS_HALF], [550 + PASS_HALF, south + BLOCK_INSET]]) {
          props.add('box', '#596473', x, .38, (from + to) / 2, .6, .85, to - from);
        }
      } else if (river === undefined || (side < 0 ? a === west : b === east)) {
        props.add('box', '#596473', x, .38, 0, .6, .85, depth);
      } else for (let i = 0; i < rows.length; i += 2) {
        const from = i === 0 ? north - BLOCK_INSET : rows[i - 1] + STREET_HALF;
        const to = i === rows.length - 1 ? south + BLOCK_INSET : rows[i + 1] - STREET_HALF;
        props.add('box', '#596473', x, .38, (from + to - north - south) / 2, .6, .85, to - from);
      }
    }
  };
  props.add('box', night ? '#163856' : '#329bb4', 0, -3, 0, 20000, .4, 20000);
  if (river === undefined) island(west, east);
  else { island(west, columns[river]); island(columns[river + 1], east); }

  const markings = (length: number, centre: number) => {
    props.add('box', '#e9b855', 0, .032, centre, .23, .024, length - 28);
    for (const side of [-1, 1]) {
      for (let d = 20; d < length - 17; d += 13) {
        props.add('box', '#e8e6d9', side * 6, .03, centre + d - length / 2, .16, .03, 5);
      }
      for (let i = -4; i <= 4; i++) {
        props.add('box', '#ede7d6', 2.45 * i, .03, centre + side * (length / 2 - 13), 1.4, .03, 2.1);
      }
    }
  };
  for (const { x, z, length, eastWest, bridge } of streets) {
    props.at(x, 0, z, eastWest ? Math.PI / 2 : 0);
    props.add(night ? 'street' : 'box', asphalt, 0, eastWest ? -.49 : -.5, 0, STREET_HALF * 2, 1, length + (eastWest ? -24 : 24));
    if (eastWest) markings(length, 0);
    else for (let i = 1; i < rows.length; i++) markings(rows[i] - rows[i - 1], (rows[i] + rows[i - 1]) / 2 - z);
    if (!bridge) continue;
    for (const side of [-1, 1]) {
      const offset = side * STREET_HALF;
      props.add('box', '#63788d', offset, .6, 0, .5, 1.2, length - 34);
      props.add('light', '#7eeaff', offset, 1.25, 0, .58, .13, length - 34);
      for (const pier of [-76, 76]) {
        props.add('box', '#88919f', offset + side * 1.6, 18, pier, 3, 42, 4);
        props.add('light', '#ff6268', offset + side * 1.6, 39, pier, 1, 1, 1);
        if (side === 1) props.add('box', '#697787', 0, 35, pier, 28, 3, 4);
      }
      for (let i = -9; i <= 9; i++) {
        const h = 6 + 27 * (i / 9) ** 2;
        props.add('light', '#67bed5', offset, h / 2, i * 8, .22, h, .22);
      }
    }
  }

  for (const { x, z, width, depth, park, seed } of blocks) {
    props.at(x, 0, z);
    props.add('box', park ? '#68965a' : '#777c83', 0, .12, 0, width, .4, depth);
    if (park) {
      for (let i = 0; i < 16; i++) props.tree((i % 4 - 1.5) * width / 4, (Math.floor(i / 4) - 1.5) * depth / 4,
        night ? '#386660' : i % 3 ? '#f2aebe' : '#85ab68', 1.6);
      props.add('column', '#a7b7c0', 0, 1, 0, 19, 1.5, 19);
      props.add('column', '#5fb9d6', 0, 1.8, 0, 17, .3, 17);
    } else for (let i = 0; i < 4; i++) {
      const style = (seed + i * 13) % 4;
      const h = night ? 28 + ((seed * 3 + i * 19) % 13) * 5 : 12 + ((seed + i * 5) % 10) * 3;
      const w = width * .43, d = depth * .43;
      const bx = (i % 2 - .5) * width / 2, bz = (Math.floor(i / 2) - .5) * depth / 2;
      props.add('box', walls[style], bx, h / 2, bz, w, h, d);
      props.add('box', walls[(style + 1) % 4], bx, h + 2, bz, w * .72, 5, d * .72);
      if (night) {
        props.add('box', walls[style], bx, h + 5, bz, w * .45, 4, d * .45);
        props.add('light', window[style], bx, h + 7, bz, w * .46, .5, d * .46);
      }
      // A single illuminated band wraps all four façades.
      for (let y = 5; y < h - 1; y += 6) {
        props.add(night && (seed + i + y) % 5 < 2 ? 'light' : 'box', night ? '#8fadc4' : window[style],
          bx, y, bz, w + .25, windowHeight, d + .25);
      }
      props.add('light', window[style], bx, 4, bz + Math.sign(bz) * d / 2, w * .56, 2.8, .7);
    }
    for (const side of [-1, 1]) {
      const dx = side * (width / 2 - .4), dz = side * (depth / 2 - .4);
      props.add('box', '#474e58', dx, 4.5, dz, .35, 9, .35);
      props.add('light', night ? '#ffd99c' : '#faf2de', dx, 9, dz + side * 2, .85, .28, 5);
      if (!night) props.tree(dx, 0, seed % 3 ? '#88ac65' : '#f7afc4', 1.35);
    }
  }
  if (!night) {
    buildPass(scene);
    for (let i = 0; i < 10; i++) {
      props.at(-1480 - 60 * Math.cos(i), -3, i * 180 - 810);
      props.add('roof', i % 2 ? '#567961' : '#728a73', 0, 24, 0, 470, 98 + (i * 37 % 75), 470);
    }
    // Harbour beacons, ship-to-shore cranes and the red observation tower off the eastern quay.
    props.at(east + 57, -3, rows[1]);
    props.add('column', '#cf4832', 0, 48, 0, 9, 100, 9);
    for (let i = 0; i < 4; i++) props.add('column', '#fff1e1', 0, 18 + 20 * i, 0, 9.2, 7, 9.2);
    props.add('column', '#335870', 0, 74, 0, 26, 6, 26);
    props.add('roof', '#ee6046', 0, 82, 0, 29, 11, 29);
    for (let i = 0; i < 5; i++) {
      props.at(east + 44, -3, 120 + i * 86);
      props.add('box', '#e3a632', 0, 22, 0, 5, 45, 5);
      props.add('box', '#ebbb4d', 18, 42, 0, 80, 4, 4);
      props.add('box', '#333c4b', 51, 32, 0, .5, 18, .5);
      props.add('box', i % 2 ? '#bc634b' : '#338a9c', 51, 21, 0, 6, 5, 16);
    }
  }
  props.build(scene, id);
  if (!night) {
    // These two dimensions identify street slabs and window courses in
    // the existing batch, even after it is partitioned for culling.
    const blocks = scene.getObjectByName('hikari-box') as THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
    blocks.material.name = 'harbour-blocks';
    blocks.material.userData.citySizes = new THREE.Vector2(STREET_HALF * 2, windowHeight);
  }
}

// Continuous strips for the two retaining walls, road, centre line and shoulders.
function buildPass(scene: THREE.Object3D) {
  const points = HIKARI_PASS;
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  const w = PASS_HALF;
  const section = [-w, -w, -w, -w + .55, -w + .55, -.15, .15, w - .55, w - .55, w, w, w];
  const palette = ['#566b57','#738978','#d3c7ac','#b5b3a6','#565f65','#e9b855','#565f65','#b5b3a6','#d3c7ac','#738978','#566b57'];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, points.length - 1)];
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    for (let j = 0; j < palette.length; j++) {
      const index = vertices.length / 3;
      const color = new THREE.Color(palette[j]);
      for (const k of [j, j + 1]) {
        const x = p.x - dz / length * section[k], z = p.z + dx / length * section[k];
        const level = Math.min(k, section.length - 1 - k);
        const h = cityHeight('hikari', x);
        vertices.push(x, level === 0 ? -4 : level === 1 ? h - .5 : level < 4 ? h + .85 : h, z);
        colors.push(color.r, color.g, color.b);
      }
      if (i) {
        const prev = index - palette.length * 2;
        indices.push(prev, index, index + 1, prev, index + 1, prev + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'hikari-pass';
  scene.add(mesh);
}
