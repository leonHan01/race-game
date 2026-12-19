import * as THREE from 'three';
import { vergeGeometry } from './verge';
import { beamSection, furnitureGeometry } from './pass-furniture';
import type { Track } from '../simulation/track';

/** Continuous outdoor guardrails share the simulation's inner collision face. */
export function buildTrackBarriers(scene: THREE.Object3D, track: Track) {
  const start = track.closed ? 0 : -130;
  const end = track.length + (track.closed ? 0 : 100);
  const count = Math.ceil((end - start) / 4);
  const vertices: number[] = []; const indices: number[] = [];
  // The folded steel sheet touches the collision plane at both crests.
  const pass = track.definition.downhill;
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
        colors.push(tone, tone, tone);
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
    metal.color.set('#bec7cc');
    metal.roughness = .43;
    if (typeof Image !== 'undefined') {
      const ready = { value: false };
      metal.map = new THREE.TextureLoader().load((import.meta.env?.BASE_URL ?? '/') + 'scenery/guardrail.png',
        () => { ready.value = true; });
      metal.map.wrapS = THREE.RepeatWrapping;
      metal.map.anisotropy = 4;
      metal.onBeforeCompile = shader => {
        shader.uniforms.panelReady = ready;
        shader.fragmentShader = 'uniform bool panelReady;\n' + shader.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor.rgb *= panelReady ? texture2D(map, vMapUv).rgb : vec3(.84);');
      };
    }
  }
  const rails = new THREE.Mesh(geometry, metal); rails.name = 'track-guardrails'; scene.add(rails);

  const postCount = pass ? count + 1 : Math.ceil((end - start) / 10);
  const posts = new THREE.InstancedMesh(pass ? furnitureGeometry('post') : vergeGeometry('reflector'),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: pass ? THREE.DoubleSide : THREE.FrontSide }), postCount * 2);
  posts.name = 'track-guardrail-posts';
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
