import * as THREE from 'three';
import type { IndoorVenue } from '../content/stages';
import type { Track } from '../simulation/track';
import { paletteGeometry } from './map-details';
import models from './generated/venues.json';

export function venueGeometry(name: keyof typeof models) {
  return paletteGeometry(name, models[name]);
}

export function venueFinish() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .81,
    flatShading: true, side: THREE.DoubleSide });
}

// The small pools of contact shade are baked into a single feathered footprint
// per exhibit. No extra shadow casters, lighting passes or image requests.
function footprint(kind: IndoorVenue['kind']) {
  const points: number[] = [], rgba: number[] = [], indices: number[] = [];
  function patch(x: number, z: number, w: number, d: number, opacity: number) {
    const start = points.length / 3;
    for (const t of [.72, 1.22]) for (const [a, b] of [[-1,-1], [-1,1], [1,1], [1,-1]]) {
      points.push(x + a*w*t, .004, z + b*d*t);
      rgba.push(.012, .017, .026, t < 1 ? opacity : 0);
    }
    indices.push(start, start+1, start+2, start, start+2, start+3);
    for (let i = 0; i < 4; i++) {
      const a = start+i, b = start+(i+1)%4;
      indices.push(a, a+4, b, b, a+4, b+4);
    }
  }
  if (kind === 'hangar') {
    patch(0, .76, 7.9, 1.62, .29);
    patch(0, -.64, 1.46, 5.75, .32);
    for (const x of [-2,2]) patch(x, 1.78, .42, .54, .67);
  } else if (kind === 'dome') {
    patch(0, 0, 8, 3.6, .55);
  } else {
    for (const x of [-8,8]) patch(x, 0, 1.06, 3.7, .6);
    for (const z of [-2.72,2.81]) patch(2.6, z, 3.68, 1.67, .56);
    patch(-1, 0, 3.75, 1.62, .33);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
  g.setIndex(indices);
  return g;
}

export function addInfield(root: THREE.Group, track: Track, kind: IndoorVenue['kind']) {
  const { minX, maxX, minZ, maxZ, floor } = track.venueBounds!;
  const model = { hangar: 'trainer', dome: 'race-control', depot: 'gantry-crane' } as const;
  const geometry = venueGeometry(model[kind]);
  const position = geometry.attributes.position;
  let radius = 0;
  for (let i = 0; i < position.count; i++) {
    radius = Math.max(radius, Math.hypot(position.getX(i), position.getZ(i)));
  }
  const count = kind === 'dome' ? 12 : kind === 'hangar' ? 22 : 24;
  const exhibits = new THREE.InstancedMesh(geometry, venueFinish(), count);
  const shade = new THREE.InstancedMesh(footprint(kind), new THREE.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthWrite: false,
  }), count);
  exhibits.name = model[kind];
  shade.name = 'infield-shade';
  const placed: { x: number; z: number }[] = [];
  const matrix = new THREE.Matrix4();
  // All three loops run clockwise. Leave the outside for the existing seats,
  // generators and racks. Check against the whole route at the hairpins.
  // Even stations first so the first half still covers a full lap on low.
  for (const pass of [0, 1]) for (let i = pass; i < count; i += 2) {
    const d = 66 + i * track.length / count;
    const p = track.position(d, track.boundaryEdge + radius + 5 + (i%3)*3);
    const q = track.project(p.x, p.z);
    if (Math.hypot(p.x-q.x, p.z-q.z) < track.boundaryEdge + radius + 4 ||
        Math.min(p.x-minX, maxX-p.x, p.z-minZ, maxZ-p.z) < radius + 18 ||
        placed.some(a => Math.hypot(a.x-p.x, a.z-p.z) < 2*radius + 4)) continue;
    const angle = kind === 'hangar' ? .63 * Math.cos(i*2.4) : .16 * Math.sin(i*3.7);
    matrix.makeRotationY(track.headingAt(d) - Math.PI/2 + angle).setPosition(p.x, floor, p.z);
    exhibits.setMatrixAt(placed.length, matrix);
    shade.setMatrixAt(placed.length, matrix);
    placed.push(p);
  }
  exhibits.count = shade.count = placed.length;
  root.add(exhibits, shade);
  return [exhibits, shade];
}

export function addSpectators(root: THREE.Group, seats: THREE.Matrix4[]) {
  const fans = new THREE.InstancedMesh(venueGeometry('fan'), venueFinish(), seats.length);
  fans.name = 'grandstand-crowd';
  // The Blender model reserves pure white for the shirt and sleeves.
  fans.material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>',
      'vColor.xyz = all(equal(color.xyz, vec3(1.))) ? instanceColor.xyz : color.xyz;');
  };
  const colors = ['#ff773c', '#70bfff', '#fff2c2', '#ffc432', '#6ad8bb', '#f65658'];
  const pose = new THREE.Object3D(), color = new THREE.Color();
  let count = 0;
  for (const pass of [0, 1]) for (let i = pass; i < seats.length; i += 2) {
    // Keep clusters of empty seats and stagger the rows.
    if (Math.sin(i*6.09) + Math.cos(i*2.13) < .36) continue;
    const seat = seats[i];
    pose.position.setFromMatrixPosition(seat);
    pose.position.y += .045;
    pose.rotation.y = Math.atan2(-seat.elements[2], seat.elements[0]) + Math.sin(i*13)*.32;
    pose.scale.setScalar(.91 + .12*Math.cos(i*7));
    pose.updateMatrix();
    fans.setMatrixAt(count, pose.matrix);
    fans.setColorAt(count++, color.set(colors[(i*17 + Math.floor(i/3)) % colors.length]));
  }
  fans.count = count;
  root.add(fans);
  return fans;
}
