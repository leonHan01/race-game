import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { Track } from '../src/simulation/track.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { buildPavement } from '../src/render/pavement.ts';
import { buildVergeLeaves } from '../src/render/gunma-verge.ts';
import { buildTrackBarriers } from '../src/render/track-barriers.ts';
import { beamSection } from '../src/render/pass-furniture.ts';
import { mapRandom } from '../src/render/map-details.ts';
import { roadShade } from '../src/render/road-shade.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { usuiValley } from '../src/render/usui-scenery.ts';

type Surface = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
function shaderFor(material: Surface) {
  const base = material instanceof THREE.MeshStandardMaterial ? THREE.ShaderLib.standard : THREE.ShaderLib.lambert;
  const shader = { ...base, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

// No DOM, renderer, or network. Complete texture requests on either side of a map change.
function withTextures(run: (requests: Map<string, { map: THREE.Texture; finish: () => void }>) => void) {
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const requests = new Map<string, { map: THREE.Texture; finish: () => void }>();
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      const map = new THREE.Texture();
      const name = url.split('/').at(-1)!;
      assert.ok(!requests.has(name), 'duplicate tile ' + name);
      requests.set(name, { map, finish: () => done?.(map) });
      return map;
    };
    run(requests);
  } finally {
    THREE.TextureLoader.prototype.load = load;
    globalThis.Image = original;
  }
}

test('Gunma scans are local 1K WebP tiles under 2 MiB together', () => {
  let bytes = 0;
  for (const name of ['asphalt_02_diff','asphalt_02_disp','mossy_rock_diff','mossy_rock_disp','forest_floor_diff','brick_wall_09_diff','brick_wall_09_nor_gl']) {
    const data = readFileSync(new URL('../public/scenery/gunma/' + name + '.webp', import.meta.url));
    assert.equal(data.toString('ascii',8,16), 'WEBPVP8 ');
    assert.equal(data.readUInt16LE(26) & 0x3fff, 1024);
    assert.equal(data.readUInt16LE(28) & 0x3fff, 1024);
    bytes += data.length;
  }
  assert.ok(bytes < 2 * 1024 * 1024);
});

test('Akina scatters leaves inside the shoulders, clear of grates, bridges and tunnel portals', () => {
  const stage = getStage('akina'), track = new Track(stage), sites = passSites(track);
  const root = new THREE.Group(), custom = new THREE.Group();
  try {
    buildPavement(root, track, sites, roadShade(track,sites));
    buildPavement(custom, track, sites, roadShade(track,sites), landscapeStage(stage,'desert'));
    const fittings = (group: THREE.Group) => (group.getObjectByName('pass-fittings') as THREE.Mesh).geometry;
    const first = fittings(custom).attributes.uv.count;
    const { uv, position } = fittings(root).attributes;
    assert.ok(uv.count > first && uv.count < first + 70000);
    let finish = false;
    for (let i = first; i < uv.count; i++) {
      const lane = Math.abs(uv.getX(i) * 5), d = uv.getY(i) * 5;
      assert.ok(lane > track.roadWidth / 2 && lane < track.shoulderEdge);
      assert.ok(Math.abs(d - sites.tunnel) > 42 && Math.abs(d - sites.bridge) > 25);
      assert.ok(Number.isFinite(position.getY(i)));
      if (d > track.length - 100) finish = true;
    }
    assert.ok(finish);
    const verge = (group: THREE.Group) => (group.getObjectByName('pass-shoulders') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
    assert.ok(shaderFor(verge(root)).uniforms.passScan);
    assert.ok(!shaderFor(verge(custom)).uniforms.passScan);
    assert.notEqual(verge(root).customProgramCacheKey(),verge(custom).customProgramCacheKey());
  } finally { disposeObject(root); disposeObject(custom); }
});

test('cut banks and pillars share the mineral scan, including late readiness and disposal', () => {
  const sky = new ScenicSky();
  const surfaces = ['road-cut','bedrock'].map(name => new THREE.MeshStandardMaterial({ name }));
  for (const m of surfaces) m.userData.mossyStone = true;
  try {
    withTextures(requests => {
      sky.bindSurfaces(surfaces);
      const scan = requests.get('mossy_rock_diff.webp')!;
      const height = requests.get('mossy_rock_disp.webp')!;
      const shaders = surfaces.map(shaderFor);
      for (const shader of shaders) {
        assert.equal(shader.uniforms.stoneScan.value, scan.map);
        assert.equal(shader.uniforms.stoneHeight.value, height.map);
        assert.match(shader.fragmentShader, /surfaceHeight \+= ledgeRelief/);
        assert.equal(shader.uniforms.stoneReady.value, false);
        assert.match(shader.fragmentShader, /if \(!lightweight\)[\s\S]*if \(stoneReady\)/);
      }
      scan.finish();
      assert.ok(shaders.every(shader => shader.uniforms.stoneReady.value));
      assert.ok(shaders.every(shader => !shader.uniforms.stoneHeightReady.value));
      height.finish();
      assert.ok(shaders.every(shader => shader.uniforms.stoneHeightReady.value));
      let disposed = 0;
      height.map.addEventListener('dispose', () => disposed++);
      scan.map.addEventListener('dispose', () => disposed++);
      sky.bindSurfaces([]);
      assert.equal(disposed,2);
    });
  } finally { disposeObject(sky); surfaces.forEach(m => m.dispose()); }
});

test('Usui water shares the sky clock and bridge profile, with late normal maps discarded', () => {
  const sky = new ScenicSky(), root = new THREE.Group();
  const track = new Track(getStage('usui'));
  const elevation = track.elevation(track.length);
  try {
    withTextures(requests => {
      usuiValley(track).build(root, () => elevation);
      const bridge = root.getObjectByName('usui-megane-bridge') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
      const water = root.getObjectByName('usui-lake') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshLambertMaterial>;
      const albedo = requests.get('brick_wall_09_diff.webp')!, normal = requests.get('brick_wall_09_nor_gl.webp')!;
      assert.equal(bridge.material.map,null);
      albedo.finish();
      assert.equal(bridge.material.map,albedo.map);
      assert.equal(albedo.map.colorSpace,THREE.SRGBColorSpace);
      assert.equal(normal.map.colorSpace,THREE.NoColorSpace);
      sky.bindSurface(water.material);
      const shader = shaderFor(water.material);
      assert.equal(shader.uniforms.clockTime, sky.material.uniforms.clockTime);
      assert.ok(Math.abs(shader.uniforms.bridgeDeck.value.z - 8.24) < .001);
      assert.equal(shader.uniforms.bridgeOffset.value, root.getObjectByName('usui-hohoemi-bridge')!.position.z - water.position.z);
      assert.match(shader.fragmentShader, /if \(!lightweight && abs\(eye.z\)/);
      let releases = 0;
      normal.map.addEventListener('dispose', () => releases++);
      disposeObject(root);
      root.clear();
      normal.finish();
      assert.equal(releases,1);
      assert.equal(bridge.material.normalMap,null);
    });
  } finally { disposeObject(root); disposeObject(sky); }
});

test('the four daylight profiles reset on rainy, night and custom landscape selections', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  try {
    const direct = new Set<number>();
    for (const id of ['akina','akagi','myogi','usui']) {
      const stage = getStage(id);
      sky.configure(stage,sun,ambient);
      direct.add(sun.intensity);
      sky.configure(stage,sun,ambient,{ rain: true, night: false });
      assert.equal(sky.material.uniforms.clearPass.value, 0);
      sky.configure(stage,sun,ambient,{ rain: false, night: true });
      assert.ok(sun.intensity < 1);
      sky.configure(landscapeStage(stage,'fields'),sun,ambient);
      assert.equal(sun.intensity, 4.45);
    }
    assert.equal(direct.size,4);
  } finally { disposeObject(sky); }
});

test('matched asphalt relief is disposable, keeps paint registered and only Myogi has oxide bands', () => {
  for (const id of ['akina','akagi','myogi','usui'] as const) {
    const track = new Track(getStage(id)), sites = passSites(track);
    withTextures(requests => {
      const root = new THREE.Group();
      let disposed = 0;
      try {
        buildPavement(root, track, sites, roadShade(track, sites));
        const road = root.getObjectByName('rally-road') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        const height = requests.get('asphalt_02_disp.webp')!;
        height.map.addEventListener('dispose', () => disposed++);
        const shader = shaderFor(road.material);
        assert.equal(shader.uniforms.asphaltDepth.value, height.map);
        assert.equal(shader.uniforms.asphaltReady.value, false);
        height.finish();
        assert.equal(shader.uniforms.asphaltReady.value, true);
        assert.match(shader.fragmentShader, /!passLow && asphaltReady/);
        assert.match(shader.fragmentShader, /texture2D\(asphaltDepth, scanUV\)/);
        assert.match(shader.fragmentShader, /surfaceHeight \+= .0018 \* enamel/);
        assert.equal(shader.fragmentShader.includes('float oxide'), id === 'myogi');
        assert.equal(requests.has('forest_floor_diff.webp'), id === 'akina' || id === 'usui');
        const fittings = root.getObjectByName('pass-fittings') as THREE.Mesh;
        const { uv } = fittings.geometry.attributes;
        let loose = 0;
        for (let i = 0; i < uv.count; i++) {
          const lane = Math.abs(uv.getX(i) * 5), d = uv.getY(i) * 5;
          if (lane < track.roadWidth / 2 + .96) continue;
          assert.ok(lane < track.shoulderEdge && Math.abs(d - sites.tunnel) > 42 && Math.abs(d - sites.bridge) > 25);
          loose++;
        }
        assert.ok(loose > 100, id);
      } finally { disposeObject(root); }
      assert.equal(disposed, 1);
    });
  }
});

test('embossed rail splices and lens caps stay on the two existing batches at the collision edge', () => {
  for (const id of ['akina','akagi','myogi','usui'] as const) {
    const track = new Track(getStage(id));
    withTextures(requests => {
      const root = new THREE.Group();
      try {
        buildTrackBarriers(root, track);
        assert.equal(root.children.length, 2);
        const rail = root.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        const posts = root.children[1] as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
        assert.equal(requests.size, 1);
        assert.equal(rail.material.map, requests.get('guardrail.png')!.map);
        const beam = shaderFor(rail.material), reflector = shaderFor(posts.material);
        assert.match(beam.fragmentShader, /float dome/);
        assert.match(beam.fragmentShader, /dFdx\(surfaceHeight\)/);
        assert.match(reflector.fragmentShader, /pow\(facing, 6.\)/);
        const crease = beamSection.findIndex(p => p[0] === 0);
        const { uv, position } = rail.geometry.attributes;
        const matrix = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3();
        for (let j = 0; j < posts.count; j += 7) {
          const i = (Math.floor(j/2) + (j%2) * posts.count/2) * beamSection.length + crease;
          posts.getMatrixAt(j, matrix);
          p.setFromMatrixPosition(matrix);
          q.fromBufferAttribute(position, i);
          q.y -= beamSection[crease][1];
          assert.ok(p.distanceTo(q) < .001);
          assert.equal(uv.getX(i) % 1, .5);
        }
      } finally { disposeObject(root); }
    });
  }
});

test('folded verge leaves stay outside rails and reserved sites at either quality level', () => {
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  for (const id of ['akina','akagi','myogi','usui'] as const) {
    const stage = getStage(id), track = new Track(stage), sites = passSites(track);
    const root = new THREE.Group();
    try {
      const sample = (x: number, z: number, slope?: THREE.Vector2) => {
        slope?.set(.2, -.1);
        return sites.reserved(x, z) ? NaN : 1;
      };
      const distance = (x: number, z: number) => Math.abs(track.project(x, z).lane);
      const layer = buildVergeLeaves(root, stage, track, sample, distance, mapRandom(347))!;
      assert.ok(layer.count > 400 && layer.count <= layer.mesh.instanceMatrix.count);
      const { position, normal } = layer.mesh.geometry.attributes;
      assert.ok(normal.array.every(Number.isFinite));
      assert.ok(layer.mesh.geometry.index!.count <= 96 * 3);
      for (const prefix of [.5, 1]) {
        const sides = new Set<number>(), sectors = new Set<number>();
        for (let i = 0; i < Math.ceil(layer.count * prefix); i++) {
          layer.mesh.getMatrixAt(i, matrix);
          point.setFromMatrixPosition(matrix);
          assert.ok(!sites.reserved(point.x, point.z));
          const road = track.project(point.x, point.z);
          sides.add(Math.sign(road.lane));
          sectors.add(Math.min(3, Math.floor(4 * road.distance / track.length)));
          if (i % 13 === 0) for (let k = 0; k < position.count; k++) {
            point.fromBufferAttribute(position, k).applyMatrix4(matrix);
            assert.ok(distance(point.x, point.z) > track.shoulderEdge);
          }
        }
        assert.equal(sides.size, 2);
        assert.equal(sectors.size, 4);
      }
      assert.equal(buildVergeLeaves(root, landscapeStage(stage, 'desert'), track, sample, distance, mapRandom(347)), undefined);
    } finally { disposeObject(root); }
  }
});
