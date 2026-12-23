import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getFreeMap } from '../src/content/free-maps.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { buildFujiLake, fujiCherry, fujiClearing } from '../src/render/fuji-lake.ts';
import { fujiUV } from '../src/render/fuji-panorama.ts';
import { routeEffects } from '../src/render/route-effects.ts';
import { chaseHeight } from '../src/render/chase-camera.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';

const stage = getStage('fuji-lake');
const track = new Track(stage);

test('the finish and opening straight face the fallback snowcap in both catalogues', () => {
  assert.equal(stage.number, '27');
  assert.ok(track.closed && Math.abs(track.length - 5652) < 1);
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight();
  const ray = new THREE.Raycaster();
  try {
    for (const map of [stage, getFreeMap(stage.id)]) {
      sky.configure(landscapeStage(map, 'auto'), sun, fill);
      const peak = sky.getObjectByName('mount-fuji') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      assert.ok(peak?.visible && peak.renderOrder > sky.renderOrder);
      assert.ok(peak.geometry.index!.count / 3 < 8000);
      assert.equal(peak.material.fog, false);
      // Compare a ray through the upper snowfields with one on the rock face.
      function brightness(slope: number) {
        ray.ray.direction.set(.05, slope, -1).normalize();
        const hit = ray.intersectObject(peak)[0];
        assert.ok(hit && hit.distance < sky.geometry.parameters.radius);
        return peak.geometry.attributes.color.getX(hit.face!.a);
      }
      assert.ok(brightness(.19) > brightness(.11) * 2);
      for (let d = -160; d <= 780; d += 10) {
        const p = track.sample(d);
        assert.ok(Math.abs(Math.atan2(p.tx, -p.tz) - .05) < Math.PI / 12, String(d));
      }
      let disposed = false;
      peak.geometry.addEventListener('dispose', () => { disposed = true; });
      sky.configure(getStage('fuji'), sun, fill);
      assert.ok(disposed && !sky.getObjectByName('mount-fuji'));
    }
  } finally { disposeObject(sky); sun.dispose(); }
});

test('the Fuji panorama replaces the cone, survives weather changes and ignores late loads', () => {
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight();
  const u = sky.material.uniforms;
  const pending: { texture: THREE.Texture; ready(): void; fail(): void }[] = [];
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done, _, error) => {
      const texture = new THREE.Texture();
      if (url.endsWith('/scenery/fuji.webp')) {
        pending.push({ texture, ready: () => done?.(texture), fail: () => error?.(new Error('offline')) });
      }
      return texture;
    };
    sky.configure(stage, sun, fill);
    const fallback = sky.getObjectByName('mount-fuji') as THREE.Mesh;
    let released = false, disposed = false;
    fallback.geometry.addEventListener('dispose', () => { released = true; });
    pending[0].texture.addEventListener('dispose', () => { disposed = true; });
    pending[0].ready();
    assert.ok(released && u.fujiRange.value && u.hasPanorama.value);
    assert.equal(u.panorama.value, pending[0].texture);
    for (const weather of [{ night: true, rain: false }, { night: false, rain: true }]) {
      sky.configure(getFreeMap(stage.id), sun, fill, weather);
      assert.equal(pending.length, 1);
      assert.equal(u.panorama.value, pending[0].texture);
      assert.equal(u.rangeParallax.value, 0);
      assert.ok(!sky.getObjectByName('mount-fuji'));
    }
    sky.configure(landscapeStage(stage, 'desert'), sun, fill);
    assert.ok(disposed && !u.fujiRange.value);
    sky.configure(stage, sun, fill);
    pending[1].fail();
    assert.ok(!u.hasPanorama.value && sky.getObjectByName('mount-fuji'));
    sky.configure(stage, sun, fill);
    sky.configure(getStage('fuji'), sun, fill);
    pending[2].ready();
    assert.ok(!u.fujiRange.value && !u.hasPanorama.value && !sky.getObjectByName('mount-fuji'));
  } finally {
    globalThis.Image = original;
    THREE.TextureLoader.prototype.load = load;
    disposeObject(sky);
    sun.dispose();
  }
});

test('cherry avenues keep both shoulders clear and leave the view across the lake open', () => {
  const rows = new Set<number>();
  for (let i = 0; i < 144; i++) {
    const { d, lane, size } = fujiCherry(i)!;
    const p = track.position(d, lane), near = track.project(p.x, p.z);
    assert.ok(!fujiClearing(p.x, p.z));
    // A five-metre crown scales to 6.8 m across the road, plus wind and lean.
    assert.ok(Math.hypot(near.x - p.x, near.z - p.z) > track.shoulderEdge + 7.2 * size);
    if (d < 600 || d > 4400) assert.ok(lane < 0);
    else rows.add(Math.sign(lane));
  }
  assert.equal(rows.size, 2);
  assert.equal(fujiCherry(144), undefined);
});

test('the lake reflects the gate over water and shares the sky clock with its mist', () => {
  const scene = new THREE.Group(), sky = new ScenicSky();
  const distance = (x: number, z: number) => {
    const p = track.project(x, z);
    return Math.hypot(x - p.x, z - p.z);
  };
  try {
    buildFujiLake(scene, new Float64Array(), distance);
    const lake = scene.getObjectByName('fuji-lake') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
    const gate = scene.getObjectByName('fuji-torii') as THREE.Mesh;
    const reflected = gate.position.clone();
    reflected.y -= new THREE.Box3().setFromObject(gate).max.y - lake.position.y;
    const samples: number[] = [];
    for (let d = 100; d <= 230; d += 10) {
      const p = track.sample(d), eye = new THREE.Vector3(p.x, p.y + chaseHeight(0), p.z);
      const hit = eye.clone().lerp(reflected, (eye.y - lake.position.y) / (eye.y - reflected.y));
      assert.ok(eye.y - (eye.y - hit.y) * track.boundaryEdge / (hit.x - eye.x) > p.y + .85);
      samples.push(hit.x, p.y, hit.z);
    }
    const bed = Float64Array.from(samples), probe = new THREE.Group();
    buildFujiLake(probe, bed, distance);
    disposeObject(probe);
    for (let i = 1; i < bed.length; i += 3) assert.ok(bed[i] < lake.position.y);

    const mist = routeEffects(scene, stage, sky.material.uniforms)!;
    scene.add(mist);
    assert.equal(mist.material.uniforms.clockTime, sky.material.uniforms.clockTime);
    assert.equal(routeEffects(scene, landscapeStage(stage, 'desert'), sky.material.uniforms), undefined);
    sky.bindSurface(lake.material);
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    lake.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    const gateFrame = shader.uniforms.fujiGate.value;
    assert.equal(lake.position.x + gateFrame.x, gate.position.x);
    assert.equal(lake.position.z + gateFrame.y, gate.position.z);
    assert.equal(shader.uniforms.lightweight, sky.material.uniforms.lightweight);
    for (const key of ['panorama', 'hasPanorama', 'rangeParallax']) {
      assert.equal(shader.uniforms[key], sky.material.uniforms[key]);
    }
    assert.ok(shader.fragmentShader.includes(fujiUV) && sky.material.fragmentShader.includes(fujiUV));
    assert.match(shader.fragmentShader, /if \(!lightweight && eye.y > 0\.\)/);
    assert.match(shader.vertexShader, /gateOffset = position.xz - fujiGate.xy/);
  } finally { disposeObject(scene); disposeObject(sky); }
});

test('the lake clears the road apron and keeps trees out of the water', () => {
  const scene = new THREE.Group();
  const distance = (x: number, z: number) => {
    const p = track.project(x, z);
    return Math.hypot(x - p.x, z - p.z);
  };
  const points: number[] = [];
  for (let x = -48; x <= 624; x += 12) for (let z = -900; z <= 180; z += 12) points.push(x, 32, z);
  const terrain = Float64Array.from(points);
  try {
    buildFujiLake(scene, terrain, distance);
    const lake = new THREE.Box3().setFromObject(scene.getObjectByName('fuji-lake')!);
    let wet = 0;
    for (let i = 0; i < terrain.length; i += 3) {
      const x = terrain[i], y = terrain[i + 1], z = terrain[i + 2];
      if (y !== 32) assert.ok(distance(x, z) > track.shoulderEdge + 17);
      if (y >= lake.min.y) continue;
      assert.ok(fujiClearing(x, z) && lake.containsPoint(new THREE.Vector3(x, lake.min.y, z)));
      wet++;
    }
    assert.ok(wet > 2000);
  } finally { disposeObject(scene); }
});
