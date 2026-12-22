import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Track } from '../simulation/track';
import { mapRandom } from './map-details';
import { passTile } from './pass-textures';
import { tintGeometry } from './vehicle-geometry';

const { smoothstep, lerp } = THREE.MathUtils;
const viaductYaw = .99;
const lakeWidth = 61, lakeDepth = 113;
const bridgeOffset = -81, halfSpan = 34, archRise = 4.6;

type Height = (x: number, z: number) => number;

// Work in metres across the two northbound straights. The basin, reservations
// and meshes use the same anchors so the scenery follows the course in free roam.
export function usuiValley(track: Track) {
  const bridge = track.position(5260, -58);
  const lake = track.position(track.length - 116, -86);
  lake.y = track.elevation(track.length) - 8;
  const abutments = [-1, 1].map(side => ({
    x: bridge.x + side * 48 * Math.cos(viaductYaw),
    z: bridge.z - side * 48 * Math.sin(viaductYaw),
  }));
  function radius(x: number, z: number) {
    const u = (x - lake.x) / lakeWidth, v = (z - lake.z) / lakeDepth;
    return Math.hypot(u, v) + .05 * Math.sin(6 * v + 2 * u) + .035 * Math.sin(7 * u - 3 * v);
  }
  function sculpt(x: number, z: number, y: number, clearance: Height) {
    // Never change a terrain triangle shared with the pavement.
    if (Math.abs(z - bridge.z) >= 100 && Math.abs(z - lake.z) >= 182) return y;
    if (clearance(x,z) < 28) return y;
    if (Math.abs(z - lake.z) < 182) {
      const r = radius(x, z);
      const bank = lake.y - 6 + 12 * smoothstep(r, .68, 1.04) + 14 * smoothstep(r, 1.05, 1.45);
      return lerp(bank, y, smoothstep(r, 1.18, 1.58));
    }
    if (Math.abs(z - bridge.z) < 100) {
      const r = Math.hypot((x - bridge.x) / 62, (z - bridge.z) / 84);
      y = lerp(bridge.y - 15, y, smoothstep(r, .56, 1.12));
      for (const end of abutments) {
        const falloff = smoothstep(Math.hypot(x - end.x, z - end.z), 8, 38);
        y = lerp(bridge.y + 16, y, falloff);
      }
    }
    return y;
  }
  function reserved(x: number, z: number) {
    // Keep the water clear and the approach sightline open through the trees.
    if (Math.abs(z - lake.z) < 138 && (radius(x, z) < 1.06 || (x > lake.x && x < lake.x + 78))) return true;
    return x > bridge.x - 36 && x < bridge.x + 58 && z > bridge.z - 47 && z < bridge.z + 125;
  }
  function build(root: THREE.Object3D, height: Height) {
    const bridgeMesh = meganeBridge();
    bridgeMesh.position.copy(bridge);
    bridgeMesh.rotation.y = viaductYaw;
    const water = lakeSurface(lake, height);
    water.position.copy(lake);
    const z = lake.z + bridgeOffset;
    const left = height(lake.x - halfSpan, z) + .24, right = height(lake.x + halfSpan, z) + .24;
    const footbridge = hohoemiBridge(lake.x, z, left, right, height);
    // The reflection and the deck share their profile, even on sloping banks.
    water.material.userData.footbridge = {
      deck: new THREE.Vector4(halfSpan, archRise, left - lake.y, right - lake.y), offset: bridgeOffset,
    };
    root.add(bridgeMesh, water, footbridge);
    buildShore(root, lake, height);
  }
  return { sculpt, reserved, build };
}

function brickwork() {
  const material = new THREE.MeshStandardMaterial({
    color: '#a56349', vertexColors: true, roughness: .91, normalScale: new THREE.Vector2(.84,.84),
  });
  // A damp, mossy waterline continues across the arch tessellation.
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 pier;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\npier = position.xy;');
    shader.fragmentShader = 'varying vec2 pier;\n' + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float weep = sin(1.7 * pier.x + .63 * sin(pier.y)) + .44 * sin(pier.x * 6.4 + .2 * pier.y);
      float dampFoot = 1. - smoothstep(-6., 5.5, pier.y - 2.6 * weep);
      // Rain leaches pale mineral trails below the coping. Darker bands
      // stay in the sheltered masonry on either side of the pier caps.
      float wash = sin(pier.x*12.4 + .23*sin(pier.y*1.6)) + .6*sin(23.7*pier.x + weep);
      float streak = smoothstep(.35,1.36,wash) * smoothstep(9.,15.8,pier.y + 1.7*weep)
                   * (1. - smoothstep(.055,.23,fwidth(pier.x)));
      float collar = (1. - smoothstep(.1,1.25,abs(pier.y-3.34))) * smoothstep(6.8,9.2,abs(mod(pier.x,22.)-11.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.48,.392,.31),.31*streak) * (1. - .38*collar);
      float lichen = dampFoot * smoothstep(-.65, .9, weep);
      diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .27 * dampFoot), vec3(.063,.105,.032), .78 * lichen);
      roughnessFactor = mix(roughnessFactor, .44, dampFoot);`);
  };
  if (typeof Image === 'undefined') return material;
  // A neutral material stays visible while loading. A late request must not
  // attach new maps to a bridge that has already left the stage.
  let retired = false;
  material.addEventListener('dispose', () => { retired = true; });
  for (const slot of ['map','normalMap'] as const) {
    passTile(slot === 'map' ? 'brick_wall_09_diff' : 'brick_wall_09_nor_gl', texture => {
      if (retired) { texture.dispose(); return; }
      // Eleven bricks across the tile. ExtrudeGeometry supplies metric UVs.
      texture.repeat.set(.37,.37);
      if (slot === 'map') material.color.set('#ffded4');
      material[slot] = texture;
      material.needsUpdate = true;
    });
  }
  return material;
}

function merged(parts: THREE.BufferGeometry[], name: string) {
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  for (const g of parts) g.dispose();
  mesh.name = name;
  return mesh;
}

// Radial brickwork follows each arch instead of continuing the horizontal
// wall courses across its lip. Recessed joints stay dark in direct light.
function archFacing() {
  const n = 88, step = Math.PI / n;
  const xyz: number[] = [], rgb: number[] = [], indices: number[] = [];
  const tint = new THREE.Color();
  for (let j = 0; j < n; j++) {
    const base = xyz.length / 3;
    const shade = .86 + .16 * Math.cos(17 * j);
    for (const [phase,light] of [[0,.43],[.055,1],[.945,1],[1,.43]]) {
      const angle = (j + phase) * step;
      for (const radius of [8.25,9.04]) {
        xyz.push(Math.cos(angle)*radius,Math.sin(angle)*radius,.038 * light);
        tint.set('#9c5941').multiplyScalar(shade * light * (radius < 9 ? .69 : 1));
        rgb.push(tint.r,tint.g,tint.b);
      }
    }
    for (let i = base; i < base + 6; i += 2) indices.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function meganeBridge() {
  // Use one solid profile, including the underside of each 16.5 m arch.
  const wall = new THREE.Shape();
  wall.moveTo(-45.5, 16);
  wall.lineTo(-45.5, -46);
  const trim: THREE.BufferGeometry[] = [];
  const facing = archFacing();
  for (const x of [-33,-11,11,33]) {
    wall.lineTo(x - 8.25, -46);
    wall.lineTo(x - 8.25, 4);
    wall.absarc(x, 4, 8.25, Math.PI, 0, true);
    wall.lineTo(x + 8.25, -46);
    for (const side of [-1,1]) {
      const rim = facing.clone();
      if (side < 0) rim.rotateY(Math.PI);
      trim.push(rim.translate(x,4,side * 3.02));
    }
  }
  facing.dispose();
  wall.lineTo(45.5,-46);
  wall.lineTo(45.5,16);
  wall.closePath();
  const brick = new THREE.ExtrudeGeometry(wall, { depth: 6, bevelEnabled: false, curveSegments: 12 });
  brick.translate(0,0,-3);
  // The barrel vaults stay shaded. Damp masonry darkens near the spring line
  // and at the feet of the piers, with irregular streaks below the coping.
  const { position, normal } = brick.attributes;
  const colors = new Float32Array(3 * position.count);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    const streak = Math.sin(x * 2.3 + .3 * Math.cos(y)) * Math.cos(x * 5.6);
    const damp = smoothstep(y, 8, 16) * smoothstep(streak, -.1, .7);
    const exposure = .49 + .51 * Math.abs(normal.getZ(i));
    const light = exposure * (.52 + .48 * smoothstep(y + 1.7 * streak, -9, 5));
    colors[3*i] = light * (1 - .41 * damp);
    colors[3*i+1] = light * (1 - .22 * damp);
    colors[3*i+2] = light * (1 - .32 * damp);
  }
  brick.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(brick, brickwork());
  mesh.name = 'usui-megane-bridge';
  for (const x of [-22,0,22]) {
    trim.push(tintGeometry(new THREE.BoxGeometry(6.2,.72,6.8).translate(x,3.7,0), '#744b3e'));
    trim.push(tintGeometry(new THREE.BoxGeometry(6.6,.85,7).translate(x,-3,0), '#704f42'));
    for (const z of [-3.12,3.12]) {
      trim.push(tintGeometry(new THREE.BoxGeometry(1.25,11.8,.38).translate(x,10,z), '#a5674f'));
      for (const y of [4.18,14.96,15.41]) {
        trim.push(tintGeometry(new THREE.BoxGeometry(1.62,.22,.73).translate(x,y,z), '#7e5442'));
      }
      for (const dx of [-1.65,1.65]) {
        trim.push(tintGeometry(new THREE.CylinderGeometry(.076,.076,11,7).translate(x+dx,9.94,z), '#4f423c'));
        for (const h of [5,9,13,15]) trim.push(tintGeometry(
          new THREE.BoxGeometry(.26,.095,.39).translate(x+dx,h,z), '#57524d'));
      }
    }
  }
  trim.push(tintGeometry(new THREE.BoxGeometry(92,.55,6.8).translate(0,16.18,0), '#716858'));
  for (const z of [-3,3]) {
    for (const h of [14.84,15.47]) trim.push(tintGeometry(
      new THREE.BoxGeometry(91,.14,.37).translate(0,h,z), '#845340'));
    for (const y of [16.9,17.5]) trim.push(tintGeometry(new THREE.BoxGeometry(91,.09,.1).translate(0,y,z), '#473d34'));
    for (let x = -45; x <= 45; x += 3) {
      trim.push(tintGeometry(new THREE.BoxGeometry(.13,1.2,.13).translate(x,17,z), '#534439'));
    }
  }
  for (const part of trim) part.deleteAttribute('uv');
  mesh.add(merged(trim, 'usui-arch-trim'));
  return mesh;
}

type Lake = { x: number; y: number; z: number };

function lakeSurface(lake: Lake, height: Height) {
  // Sample depth once at build time. Steep wooded shores stay dark while the
  // shallow inlet picks up the colour of its gravel bed.
  const geometry = new THREE.RingGeometry(0, 1.12, 72, 32).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const colors = new Float32Array(3 * position.count);
  const deep = new THREE.Color('#265c67'), shore = new THREE.Color('#305043'), tint = new THREE.Color();
  const shallows = new THREE.Color('#639381');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const ripple = Math.sin(z * 173 + x * 8) * .09 + Math.sin(z * 91 - x * 21) * .06;
    tint.copy(deep).lerp(shore, smoothstep(Math.hypot(x,z) + ripple, .42, .94));
    if (Math.hypot(x,z) > .53) {
      const depth = lake.y - height(lake.x + x * lakeWidth, lake.z + z * lakeDepth);
      tint.lerp(shallows, .66 * (1 - smoothstep(depth, 0, 2.7)));
    }
    tint.multiplyScalar(1 + ripple).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.scale(lakeWidth,1,lakeDepth);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ name: 'water', vertexColors: true }));
  mesh.name = 'usui-lake';
  return mesh;
}

// Locate the irregular waterline on the finished terrain, rather than
// decorating an ellipse that can cut through the banks. One batch for all reeds.
function buildShore(root: THREE.Object3D, lake: Lake, height: Height) {
  const random = mapRandom(1818);
  const xyz: number[] = [], rgb: number[] = [], index: number[] = [];
  const tip = new THREE.Color();
  for (let i = 0; i < 152; i++) {
    const a = (i + random()) * Math.PI * 2 / 152;
    if (Math.sin(9*a) + .57 * Math.cos(23*a) < -.36) continue;
    const dx = lakeWidth * Math.cos(a), dz = lakeDepth * Math.sin(a);
    let wet = .47, dry = 1.1;
    for (let j = 0; j < 7; j++) {
      const r = (wet + dry) * .5;
      if (height(lake.x + r * dx, lake.z + r * dz) > lake.y) dry = r;
      else wet = r;
    }
    const x = lake.x + wet * dx, z = lake.z + wet * dz;
    if (Math.abs(z - lake.z - bridgeOffset) < 4) continue;
    const scale = .69 + random() * .89;
    for (let blade = 0; blade < 17; blade++) {
      const bx = x + (random() - .5) * 2.3, bz = z + (random() - .5) * 2.3;
      const bed = height(bx,bz);
      if (Math.abs(bed - lake.y) > .54) continue;
      const y = bed - .085, h = (.52 + random() * .75) * scale;
      const b = random() * 2 * Math.PI, u = Math.cos(b), v = Math.sin(b);
      const w = .036 + random() * .036, lean = random() * .49;
      const start = xyz.length / 3;
      xyz.push(bx - u*w,y,bz - v*w, bx + u*w,y,bz + v*w,
        bx + u*w - v*lean*.25,y+h*.62,bz + v*w + u*lean*.25,
        bx - v*lean,y+h,bz + u*lean);
      tip.set(blade % 4 ? '#98a649' : '#c6ac63').multiplyScalar(.7 + random() * .49);
      for (const light of [.14,.22,.76,1.1]) rgb.push(tip.r * light,tip.g * light,tip.b * light);
      index.push(start,start+1,start+2, start,start+2,start+3);
    }
  }
  if (!index.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'usui-lakeshore';
  mesh.material.userData.drawDistance = 225;
  mesh.material.userData.understory = true;
  root.add(mesh);
}

function hohoemiBridge(x: number, z: number, left: number, right: number, height: Height) {
  const parts: THREE.BufferGeometry[] = [];
  const step = 2 * halfSpan / 32;
  const deck = (t: number) => lerp(left,right,t) + archRise * Math.sin(t * Math.PI);
  for (let i = 0; i <= 32; i++) {
    const u = i / 32, y = deck(u), start = halfSpan * (2 * u - 1);
    for (const side of [-1,1]) {
      const end = i === 0 || i === 32;
      const w = end ? .66 : .14;
      if (end) {
        for (const [h,size] of [[1.28,.75],[1.41,.63]]) parts.push(tintGeometry(
          new THREE.BoxGeometry(size,.14,size).translate(start,y+h,1.48*side),'#8b8072'));
        parts.push(tintGeometry(new THREE.BoxGeometry(.41,.61,.046).translate(start,y+.7,1.82*side),'#594c3e'));
      }
      parts.push(tintGeometry(new THREE.BoxGeometry(w,1.55,w).translate(start,y + .56,1.48 * side), end ? '#b49e87' : '#a63121'));
    }
    if (i === 32) break;
    const rise = deck(u + 1 / 32) - y;
    const span = Math.hypot(step, rise), angle = Math.atan2(rise, step);
    function beam(h: number, depth: number, offset: number, lane: number, color: string) {
      const box = new THREE.BoxGeometry(span + .025,h,depth).rotateZ(angle);
      parts.push(tintGeometry(box.translate(start + step / 2,y + rise / 2 + offset,lane), color));
    }
    beam(.41,3.2,-.26,0,'#733e32');
    beam(.11,3.14,-.035,0,'#a39782');
    for (const side of [-1,1]) {
      beam(.17,.16,-.38,side*1.53,'#bc4832');
      beam(.067,.17,1.31,side*1.48,'#8d3224');
      for (let j = 1; j <= 4; j++) {
        const t = j/5;
        parts.push(tintGeometry(new THREE.BoxGeometry(.052,1.07,.062)
          .translate(start+t*step,y+t*rise+.66,side*1.48),'#aa3422'));
      }
    }
    for (const side of [-1,1]) for (const h of [.48,1.22]) beam(.14,.15,h,1.48 * side,'#d24329');
    if (i && i % 8 === 0) {
      const foot = height(x + start,z) - 1;
      parts.push(tintGeometry(new THREE.BoxGeometry(1.15,y - foot,3.4).translate(start,(y + foot) / 2,0), '#7d6c5f'));
    }
  }
  const bridge = merged(parts, 'usui-hohoemi-bridge');
  bridge.material.name = 'gunma-built';
  bridge.material.userData.paving = true;
  bridge.position.set(x,0,z);
  return bridge;
}
