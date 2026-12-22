import { passStone } from './pass-textures';
import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import type { Track, TrackPoint } from '../simulation/track';
import type { PassSites } from './mountain-pass';
import banks from './generated/banks.json';
import { growthAt } from './ground-cover';
import { isMesa } from './horizon';

// Fractured beds in the local frame of the cut. The back of each stone
// extends into the bank. A narrow bevel catches the light above dark joints.
function ledgeGeometry() {
  const p: number[] = [], c: number[] = [], index: number[] = [];
  const outline = [[-.96,-.32], [-.41,-1], [.75,-.81], [.83,.79], [-.52,1], [-1,.43]];
  function slab(x: number, y: number, z: number, depth: number, height: number, span: number, tilt: number) {
    const first = p.length / 3;
    for (const [level, width, shade] of [[-1,.92,.49],[.47,1,.94],[1,.78,1.21]]) {
      for (const [u,v] of outline) {
        const grain = Math.sin(1.75 * first + u * 5 + v * 7);
        p.push(x + depth * (u * width + .14 * grain - .16 * level),
          y + height * (level + .25 * grain) + tilt * v, z + span * (v * width + .09 * level));
        const tone = shade * (1 + .16 * grain);
        c.push(tone, tone * (.96 + .04 * level), tone * (.93 + .04 * u));
      }
    }
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 6; i++) {
      const a = first + ring * 6 + i, b = first + ring * 6 + (i+1)%6;
      index.push(a, a+6, b, b, a+6, b+6);
    }
    for (let i = 1; i < 5; i++) {
      index.push(first, first+i, first+i+1, first+12, first+13+i, first+12+i);
    }
  }
  slab(.06, .07, -.21, .92, .53, .85, .21);
  slab(.16, .74, -.36, .75, .18, .54, .19);
  slab(-.07, -.46, .44, .71, .31, .62, .06);

  const geometry = new THREE.BufferGeometry();
  geometry.name = 'fractured-ledge';
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const broken = geometry.toNonIndexed();
  broken.computeVertexNormals();
  const smooth = geometry.attributes.normal, normal = broken.attributes.normal;
  const n = new THREE.Vector3(), face = new THREE.Vector3();
  for (let i = 0; i < index.length; i++) {
    n.fromBufferAttribute(smooth, index[i]).lerp(face.fromBufferAttribute(normal, i), .57).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  broken.name = geometry.name;
  return broken;
}

export function buildOutcrops(root: THREE.Object3D, track: Track, stage: StageDefinition, sites: PassSites,
  position: THREE.BufferAttribute, sections: number,
  height: (x: number, z: number, slope?: THREE.Vector2) => number,
  shade: (x: number, z: number, radius: number, amount: number, mineral?: THREE.Color) => void) {
  const stride = banks.cut[0].length;
  const dry = isMesa(stage) || stage.scenery?.landscape === 'desert';
  const material = new THREE.MeshLambertMaterial({ name: 'bedrock', vertexColors: true });
  material.userData.landscape = dry ? 'wasteland' : stage.scenery?.landscape;
  material.userData.drawDistance = 128;
  passStone(material, stage);
  const mesh = new THREE.InstancedMesh(ledgeGeometry(), material, Math.min(dry ? 470 : 1050, 2 * sections));
  mesh.name = 'pass-outcrops';
  mesh.count = 0;
  const trees: TrackPoint[] = [], shrubs: TrackPoint[] = [];
  const base = new THREE.Color(stage.theme.rock), tone = new THREE.Color();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
  const slope = new THREE.Vector2(), transform = new THREE.Object3D();
  // An odd stride visits every slot in a power-of-two ring once. Spread
  // early slots along the whole route, even when the dry-course cap or the
  // reduced instance prefix stops partway through a pass.
  const samples = Math.min(sections, 2200);
  const cycle = THREE.MathUtils.ceilPowerOfTwo(samples);
  const step = Math.floor(.618034 * cycle) | 1;
  for (let k = 0; k < cycle; k++) {
    const slot = (k * step) % cycle;
    if (slot >= samples) continue;
    const i = Math.floor(slot * sections / samples);
    for (const side of [-1, 1]) {
      const row = (i + (side < 0 ? 0 : sections + 1)) * stride;
      for (let j = 4; j <= 10; j++) {
        a.fromBufferAttribute(position, row + j - 1);
        b.fromBufferAttribute(position, row + j);
        const run = Math.hypot(b.x - a.x, b.z - a.z), rise = b.y - a.y;
        if (run < .05 || sites.reserved(a.x, a.z) || sites.reserved(b.x, b.z)) continue;
        const seed = i * 2.39996 + j * 4.71 + side;
        const wave = Math.sin(seed), pocket = growthAt(a.x, a.z);
        if (rise > Math.max(.88, run * 1.12) && mesh.count < mesh.instanceMatrix.count) {
          // Broken courses with open stretches of exposed parent rock.
          if (Math.cos(seed * 1.71) < .36 - .7 * pocket) continue;
          p.lerpVectors(a, b, .5 + .24 * wave);
          const depth = .66 + .44 * pocket + .19 * wave;
          const span = 2.17 + .93 * Math.cos(seed * 3.4);
          // Reject hidden faces, sharp bends next to a second arm and the
          // bridge cut. Keep the stone embedded even on sloping stations.
          if (height(p.x, p.z) > p.y + .35 ||
              Math.abs(track.project(p.x, p.z).lane) < track.shoulderEdge + 1.35 * Math.hypot(depth, span)) continue;
          transform.position.copy(p);
          transform.rotation.set(.34 * Math.sin(.32 * i + side) + .12 * wave,
            Math.atan2(a.z - b.z, b.x - a.x) + .21 * wave, -.19 * wave, 'YXZ');
          transform.scale.set(depth, Math.min(1.85, rise * (.38 + .13 * wave)), span);
          transform.updateMatrix();
          mesh.setMatrixAt(mesh.count, transform.matrix);
          tone.copy(base).offsetHSL(.013 * wave, -.02, .092 * (pocket - .5) + .051 * wave);
          mesh.setColorAt(mesh.count++, tone);
          shade(p.x, p.z, 3.2 + .42 * span, .32, tone);
        } else if (!dry && j >= 6 && run > .54 && Math.abs(rise) < .86 * run && pocket > .21) {
          // Actual triangle slope matters at a hairpin. A level cross section
          // can still be a steep chute along the road.
          p.lerpVectors(a, b, .46 + .19 * wave);
          const y = height(p.x, p.z, slope);
          if (!Number.isFinite(y) || slope.length() > .83 || Math.abs(y - p.y) > .35) continue;
          const point = { x: p.x, y, z: p.z };
          if (j >= 9 && run > 1.6 && wave > -.4) trees.push(point);
          else if (wave > -.6 && shrubs.length < 920) shrubs.push(point);
        }
      }
    }
  }
  root.add(mesh);
  return { layer: { mesh, count: mesh.count }, trees, shrubs };
}
