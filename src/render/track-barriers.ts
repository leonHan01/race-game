import * as THREE from 'three';
import { railFinish, reflectorFinish } from './gunma-rail';
import { vergeGeometry } from './verge';
import { beamSection, furnitureGeometry } from './pass-furniture';
import type { Track } from '../simulation/track';

/** Continuous outdoor guardrails share the simulation's inner collision face. */
export function buildTrackBarriers(scene: THREE.Object3D, track: Track, stage = track.definition) {
  if (track.definition.freeRoam) return;
  if (track.definition.bikeTrail) return buildTrailTape(scene, track);
  const start = track.closed ? 0 : -130;
  const end = track.length + (track.closed ? 0 : 100);
  const count = Math.ceil((end - start) / 4);
  const vertices: number[] = []; const indices: number[] = [];
  // The folded steel sheet touches the collision plane at both crests.
  const pass = track.mountainPass;
  const gunma = !!stage.mountainPass && !stage.scenery?.landscape;
  const dark = gunma && stage.id === 'usui';
  const profile = pass ? beamSection : [[.15,.4,.41],[.01,.43,.76],[0,.51,1.04],[.076,.62,.57],
    [0,.72,1.13],[.01,.81,.91],[.14,.85,1.26],[.17,.75,.64],[.17,.48,.47]];
  const stride = profile.length;
  const colors: number[] = [], uv: number[] = [];
  for (const side of [-1, 1]) {
    const base = vertices.length / 3;
    for (let i = 0; i <= count; i++) {
      const d = start + (end - start) * i / count;
      const frame = track.sample(d);
      const exposure = pass ? .95 + .046 * Math.sin(.31 * d) + .063 * Math.cos(.063 * d) : 1;
      for (const [offset, height, value, unfolded] of profile) {
        const tone = value * exposure;
        if (gunma) {
          const age = .5 + .29 * Math.sin(d * .047 + side) + .21 * Math.cos(2.39 * i);
          const dirt = age * (1 - THREE.MathUtils.smoothstep(height, .44, .72));
          colors.push(tone * (1 - .17 * dirt), tone * (1 - .28 * dirt), tone * (1 - .39 * dirt));
        } else colors.push(tone, tone, tone);
        if (pass) uv.push(i + .5, unfolded);
        const lane = side * (track.boundaryEdge + offset);
        vertices.push(frame.x + frame.rx * lane, frame.y + height, frame.z + frame.rz * lane);
      }
      if (i === count) continue;
      // A folded sheet is open at the back, with a return lip on each edge.
      for (let corner = 0; corner < (pass ? stride - 1 : stride); corner++) {
        const a = base + i * stride + corner; const b = base + i * stride + (corner + 1) % stride;
        if (side > 0) indices.push(a, b, a + stride, b, b + stride, a + stride);
        else indices.push(a, a + stride, b, b, a + stride, b + stride);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const metal = new THREE.MeshStandardMaterial({ color: track.definition.coaster?.rail ?? '#aab4b1', flatShading: true, vertexColors: true, roughness: .53, metalness: .32, side: THREE.DoubleSide });
  if (pass) {
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    metal.name = 'galvanized-rail';
    metal.color.set(dark ? '#646965' : gunma ? (stage.id === 'akina' ? '#c1c5c4' : '#e2e2d9') : '#bec7cc');
    metal.roughness = gunma ? .52 : .43;
    if (gunma) {
      metal.userData.gunmaRail = true;
      metal.metalness = stage.id === 'akina' ? .38 : .16;
      metal.customProgramCacheKey = () => 'gunma-folded-rail';
    }
    if (typeof Image !== 'undefined') {
      const ready = { value: false };
      metal.map = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/guardrail.png',
        () => { ready.value = true; });
      metal.map.wrapS = THREE.RepeatWrapping;
      metal.map.anisotropy = 4;
      metal.onBeforeCompile = shader => {
        shader.uniforms.panelReady = ready;
        shader.fragmentShader = 'uniform bool panelReady;\n' + shader.fragmentShader;
        if (gunma) railFinish(shader, metal);
        else shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor.rgb *= panelReady ? texture2D(map, vMapUv).rgb : vec3(.84);');
      };
    }
  }
  const rails = new THREE.Mesh(geometry, metal); rails.name = 'track-guardrails'; scene.add(rails);

  const postCount = pass ? count + 1 : Math.ceil((end - start) / 10);
  const posts = new THREE.InstancedMesh(pass ? furnitureGeometry('post') : vergeGeometry('reflector'),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: pass ? THREE.DoubleSide : THREE.FrontSide }), postCount * 2);
  posts.name = 'track-guardrail-posts';
  if (gunma) {
    posts.material.onBeforeCompile = reflectorFinish;
    const { position, color } = posts.geometry.attributes;
    for (let i = 0; i < color.count; i++) {
      if (color.getX(i) > 1) continue;
      const stem = (dark ? .36 : 1) * THREE.MathUtils.lerp(.42, 1, THREE.MathUtils.smoothstep(position.getY(i), -.12, .54));
      color.setXYZ(i, color.getX(i) * stem, color.getY(i) * stem, color.getZ(i) * stem);
    }
  }
  const transform = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) for (let side = 0; side < 2; side++) {
    const d = start + (end - start) * i / (pass ? count : postCount);
    const p = track.position(d, (side ? 1 : -1) * (track.boundaryEdge + (pass ? 0 : .25)));
    transform.position.set(p.x, p.y, p.z);
    transform.rotation.y = track.sample(d).heading + (pass && !side ? Math.PI : 0);
    transform.updateMatrix(); posts.setMatrixAt(i * 2 + side, transform.matrix);
  }
  scene.add(posts);
}

/** Flexible course tape on timber stakes. The tape follows the collision
 * boundary, with shorter spans over earthen rollers. */
function buildTrailTape(scene: THREE.Object3D, track: Track) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const orange = new THREE.Color('#ff692c'), ivory = new THREE.Color('#fff6cb');
  const stations: number[] = [];
  for (let d = -12; d <= track.length + 46; d += track.definition.jumps?.some(j => Math.abs(j.distance - d) < 22) ? 3 : 6) {
    stations.push(d);
  }
  const stakes = new THREE.InstancedMesh(new THREE.BoxGeometry(.062, 1.14, .065),
    new THREE.MeshLambertMaterial({ color: '#704529' }), stations.length * 2);
  const matrix = new THREE.Matrix4();
  let count = 0;
  for (const side of [-1, 1]) {
    const lane = side * track.boundaryEdge;
    for (const [i, d] of stations.entries()) {
      const p = track.position(d, lane);
      stakes.setMatrixAt(count++, matrix.makeTranslation(p.x, p.y + .41, p.z));
      if (!i) continue;
      const prev = track.position(stations[i - 1], lane);
      const base = positions.length / 3;
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        const x = prev.x + t * (p.x - prev.x), z = prev.z + t * (p.z - prev.z);
        const y = prev.y + t * (p.y - prev.y) + .75 - .38 * t * (1 - t);
        positions.push(x, y, z, x, y + .107, z);
        const tint = j === 1 || j === 7 ? ivory : orange;
        colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b);
        const k = base + j * 2;
        if (j) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
  }
  const tape = new THREE.BufferGeometry();
  tape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  tape.setIndex(indices);
  const ribbon = new THREE.Mesh(tape, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  ribbon.name = 'mtb-course-tape';
  scene.add(stakes, ribbon);
}
