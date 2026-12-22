import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SECTORS, type Track } from '../simulation/track';
import models from './generated/pass-furniture.json';
import type { PassSites } from './mountain-pass';
import { buildPassRouteSigns } from './pass-route-signs';
import { SceneryGroup } from './scenery-chunks';

type Model = Exclude<keyof typeof models, 'beam'>;

export function furnitureGeometry(name: Model) {
  const model = models[name];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(model.p.map(v => v * .001), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(model.c.map(v => v * .001), 3));
  geometry.setIndex(model.i);
  geometry.computeVertexNormals();
  return geometry;
}

export const beamSection = models.beam;

// Group sustained changes in heading into bends. Ignore brief fluctuations
// in curvature and never mark a new approach in the middle of a switchback.
export function planBends(track: Track, bridge: number, tunnel: number) {
  const bends: { start: number; end: number; side: number; peak: number; warning: boolean }[] = [];
  for (let d = 80; d < track.length - 55; d += 5) {
    const turn = track.curvature(d);
    if (Math.abs(turn) < .0044) continue;
    const side = Math.sign(turn);
    const prev = bends.at(-1);
    if (prev && prev.side === side && d - prev.end <= 35) {
      prev.end = d;
      prev.peak = Math.max(prev.peak, Math.abs(turn));
    } else {
      bends.push({ start: d, end: d, side, peak: Math.abs(turn), warning: false });
    }
  }
  const onSpan = (d: number) => Math.abs(d - bridge) < 25 || Math.abs(d - tunnel) < 42;
  const sector = track.length / SECTORS;
  const nearSplit = (d: number) => Math.abs(d - Math.round(d / sector) * sector) < 10;
  const chevrons: { d: number; side: number }[] = [];
  for (const [i, bend] of bends.entries()) {
    const warning = bend.start - 80;
    bend.warning = warning > 60 && bend.end - bend.start >= 15 && !nearSplit(warning)
      && !onSpan(warning) && !onSpan(bend.start) && (!i || warning > bends[i - 1].end + 20);
    const pitch = bend.peak > .01 ? 16 : 23;
    for (let d = bend.start; d <= bend.end; d += pitch) {
      if (!nearSplit(d) && !onSpan(d) && track.curvature(d) * bend.side > .002) {
        chevrons.push({ d, side: bend.side });
      }
    }
  }
  return { chevrons, warnings: bends.filter(bend => bend.warning) };
}

export function buildPassSigns(root: THREE.Object3D, track: Track, sites: PassSites) {
  const metal = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  // Return a little light towards the rider from the reflective lettering
  // and warning film. The galvanized backs and poles stay normally shaded.
  metal.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float headOn = smoothstep(.57, .95, abs(dot(normal, normalize(vViewPosition))));
      float film = smoothstep(.77, .91, diffuseColor.r);
      outgoingLight += diffuseColor.rgb * (.42 * film * headOn);
      #include <opaque_fragment>`);
  };
  metal.name = 'pass-sign';
  const pose = new THREE.Object3D();
  function mount(d: number, side: number, lookBack: number) {
    const frame = track.sample(d);
    const lane = side * (track.boundaryEdge + .88);
    pose.position.set(frame.x + lane * frame.rx, frame.y, frame.z + lane * frame.rz);
    // Face the approaching rider, including on the outside of tight bends.
    const eye = track.sample(d - lookBack);
    pose.rotation.y = Math.atan2(eye.x - pose.position.x, eye.z - pose.position.z);
    pose.updateMatrix();
    return pose.matrix;
  }
  const arrows = new SceneryGroup();
  arrows.name = 'downhill-chevrons';
  for (const side of [-1, 1]) {
    const turns = sites.chevrons.filter(turn => turn.side === side);
    if (!turns.length) continue;
    const geo = furnitureGeometry('chevron');
    if (side < 0) geo.scale(-1, 1, 1);
    const mesh = new THREE.InstancedMesh(geo, metal, turns.length);
    turns.forEach(({ d }, i) => mesh.setMatrixAt(i, mount(d, side, 28)));
    mesh.computeBoundingSphere();
    arrows.add(mesh);
  }
  root.add(arrows);
  // All numbered split panels and advance warnings share one material.
  const panels = [];
  for (const bend of sites.warnings) {
    const plate = furnitureGeometry(bend.side > 0 ? 'left' : 'right');
    panels.push(plate.applyMatrix4(mount(bend.start - 80, 1, 32)));
  }
  for (let i = 1; i < SECTORS; i++) for (const side of [-1, 1]) {
    const plate = furnitureGeometry(('split' + i) as Model);
    panels.push(plate.applyMatrix4(mount(track.length * i / SECTORS, side, 34)));
  }
  buildPassRouteSigns(root, track, sites, panels);
  const signs = new THREE.Mesh(mergeGeometries(panels)!, metal);
  signs.name = 'pass-boards';
  panels.forEach(plate => plate.dispose());
  root.add(signs);
}
