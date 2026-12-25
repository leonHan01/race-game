import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HOME_SCALE } from '../content/mini-home';
import { startingGrid } from '../simulation/opponents';
import { SECTORS, type Track } from '../simulation/track';
import { Batch, DeskShade, gold, horizontal, ink, paper, red, startLineTiles, teal } from './desktop-model';
import { disposeObject } from './dispose';
import { ribbonGeometry } from './road';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';

// Lay tape directly on the wood and tiles so the surface changes at doorways.
export function homeCourse(track: Track) {
  const marks = new Batch(), edge = track.roadWidth / 2;
  const strip = (a: number, b: number, color: string, start?: number, end?: number) => {
    marks.parts.push(tintGeometry(ribbonGeometry(track, [a, b], .07, 2.5, start, end), color));
  };
  for (const s of [-1, 1]) {
    strip((edge - .6) * s, (edge - .22) * s, paper);
    strip((edge - .22) * s, (edge + .5) * s, ink);
    strip((edge + .5) * s, (edge + .8) * s, gold);
  }
  const place = (d: number, lane: number, g: THREE.BufferGeometry, color: string) => {
    const p = track.position(d, lane);
    marks.add(g.rotateY(track.headingAt(d)), color, [p.x, .075, p.z]);
  };
  for (let d = 32; d < track.length - 14; d += 24) {
    const bend = track.curvature(d + 14);
    const tight = Math.abs(bend) > .012;
    for (const side of [-1, 1]) {
      const arm = new THREE.PlaneGeometry(2.25, .65).rotateZ(-side * .52).rotateX(horizontal);
      place(d, side * .9, tight ? arm.clone() : arm, ink);
      if (tight) {
        place(d + 1.6, side * .9, arm, red);
      }
    }
    if (tight) {
      const outside = Math.sign(bend) * (edge - 1.05);
      for (let i = 0; i < 6; i++) strip(outside - .42, outside + .42, i % 2 ? paper : red, d + i * 4, d + i * 4 + 4);
    }
  }
  for (let i = 1; i < SECTORS; i++) strip(-edge + .6, edge - .6, teal, i * track.sectorLength, i * track.sectorLength + .48);
  startLineTiles(track.roadWidth, (lane, z, size, color) => {
    place(0, lane, new THREE.PlaneGeometry(size, size).rotateX(horizontal).translate(0, 0, z), color);
  });
  for (const { distance, lane } of startingGrid(track)) {
    place(distance + 3.1 * track.vehicleScale, lane, new THREE.PlaneGeometry(3 * track.vehicleScale, .28).rotateX(horizontal), ink);
  }
  return new THREE.Mesh(mergeVehicleGeometry(marks.parts, 'solid'), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .78, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }));
}

// Only cut away surfaces between the lens and the car. The chase camera
// passes below the bed slats, so the roof stays intact from that viewpoint.
function cutaway(material: THREE.MeshStandardMaterial, focus: THREE.Vector3) {
  material.onBeforeCompile = shader => {
    shader.uniforms.homeFocus = { value: focus };
    shader.vertexShader = 'varying vec3 homePosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      homePosition = (modelMatrix * vec4(position, 1.)).xyz;
    `);
    shader.fragmentShader = 'varying vec3 homePosition;\nuniform vec3 homeFocus;\n' +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        vec3 boom = cameraPosition - homeFocus;
        vec3 delta = homePosition - homeFocus;
        float t = clamp(dot(delta, boom) / max(dot(boom, boom), 0.01), 0., 1.);
        float radius = 3.5;
        if (delta.y > 6.) radius += smoothstep(10., 24., boom.y) * min(95., boom.y * 1.2);
        vec3 offset = delta - boom * t;
        if (delta.y > -0.9 && dot(offset, offset) < radius * radius) discard;
      `);
  };
}

export function buildMiniHome(parent: THREE.Object3D, track: Track) {
  const group = new THREE.Group(), focus = new THREE.Vector3();
  group.name = 'mini-home';
  parent.add(group);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(10.33 * HOME_SCALE, 10.51 * HOME_SCALE),
    new THREE.MeshStandardMaterial({ color: '#bfa589' }));
  base.rotation.x = horizontal;
  base.position.set(-1.48 * HOME_SCALE, -.025, .31 * HOME_SCALE);
  group.add(base, homeCourse(track));
  const state = {
    loading: true, failed: false, needsPaint: false,
    follow(p: { x: number; y: number; z: number }) {
      focus.set(p.x, p.y + 1, p.z);
      state.needsPaint = false;
    },
  };
  const url = (import.meta.env?.BASE_URL ?? '/') + 'scenery/mini-home.glb';
  void new GLTFLoader().loadAsync(url).then(({ scene }) => {
    if (!group.parent) { disposeObject(scene); return; }
    scene.scale.setScalar(HOME_SCALE);
    const surfaces = new Set<THREE.MeshStandardMaterial>();
    scene.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return;
      mesh.receiveShadow = true;
      surfaces.add(mesh.material);
    });
    for (const material of surfaces) cutaway(material, focus);
    group.add(scene);
    // Contact shadows in plan coordinates. No additional shadow pass per frame.
    const shade = new DeskShade();
    for (const [x, z, width, depth, opacity] of [
      [-5.53, -3.159, 2.1, 1.77, .52], [-2.245, -2.37, 2.1, 1.46, .52],
      [-5.769, -4.446, 1.47, .65, .36], [-2.544, 2.109, .69, 1.61, .3],
      [1.22, -1.69, .82, 1.59, .29], [.708, 1.869, 1.11, .91, .41],
    ]) shade.patch(x * HOME_SCALE, z * HOME_SCALE, 0, width * HOME_SCALE, depth * HOME_SCALE, 18, opacity);
    shade.build(group);
  }).catch(error => {
    state.failed = true;
    console.error('全屋穿梭模型加载失败', error);
  }).finally(() => { state.loading = false; state.needsPaint = true; });
  return state;
}
