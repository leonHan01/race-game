import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { STAGES, DOWNHILL_STAGES } from '../src/content/stages.ts';
import { OFFROAD_STAGES, freeStage } from '../src/content/free-roam.ts';
import { Track } from '../src/simulation/track.ts';
import { ribbon } from '../src/render/road.ts';
import { bindRoadSurface, surfaceTile, wheelWear } from '../src/render/road-surface.ts';
import { buildIndoorVenue } from '../src/render/venue.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { trailDistance } from '../src/render/free-ground.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Inspect Three's material hooks without creating a renderer, browser or game.
function shaderFor(material: THREE.MeshStandardMaterial) {
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

test('road detail wraps at the finish line and does not change surface geometry', () => {
  const programs = new Map<string, string>();
  for (const stage of [...STAGES, ...DOWNHILL_STAGES]) {
    const track = new Track(stage), tile = surfaceTile();
    const material = new THREE.MeshStandardMaterial();
    const half = track.roadWidth / 2;
    const road = ribbon(track, -half, half, .04, material);
    try {
      const { position, uv } = road.geometry.attributes;
      const vertices = position.array.slice();
      bindRoadSurface(track, material, tile, 'road');
      wheelWear(track, road.geometry);
      const wear = road.geometry.attributes.wheelWear;
      assert.deepEqual(position.array, vertices);
      assert.ok(Math.abs(uv.getX(0) * 5 + half) < .00001);
      assert.ok(Math.abs(uv.getX(1) * 5 - half) < .00001);
      assert.equal(wear.count, uv.count);
      assert.ok(wear.array.every(Number.isFinite));
      const { fragmentShader, uniforms } = shaderFor(material);
      assert.match(fragmentShader, /dFdx\(surfaceHeight\)/);
      assert.match(fragmentShader, /roughnessFactor \* surfaceFinish/);
      assert.equal(fragmentShader.match(/texture2D\(map,/g)?.length, 2);
      assert.equal(fragmentShader.includes('float ice ='), stage.surfaceCode === 'SNOW');
      assert.equal(fragmentShader.includes('float yellow ='), !stage.venue && stage.surfaceCode === 'ASPHALT');
      if (stage.surfaceCode === 'LOOSE DIRT') {
        assert.equal(fragmentShader.includes('float windComb ='), ['dune-ring', 'dune-switchbacks', 'crescent-dunes'].includes(stage.id));
        assert.match(fragmentShader, /float pressed =/);
        assert.match(fragmentShader, /float puddle =/);
      }
      const key = material.customProgramCacheKey();
      if (programs.has(key)) assert.equal(fragmentShader, programs.get(key));
      programs.set(key, fragmentShader);
      if (track.closed) {
        assert.deepEqual(wear.array.slice(-8), wear.array.slice(0, 8));
        const scale = uniforms.tileScale.value;
        for (const rate of [scale.y, scale.w, uniforms.pitScale.value.y, uniforms.jointRate.value,
          uniforms.rippleRate.value / (2 * Math.PI)]) {
          const repeats = rate * track.length;
          assert.ok(Math.abs(Math.round(repeats) - repeats) < 1e-8, stage.id);
        }
      }
    } finally { disposeObject(road); }
  }
});

test('indoor floor and road share one tile, retaining lamp pools and venue paint', () => {
  for (const stage of STAGES.filter(s => s.venue)) {
    const root = buildIndoorVenue(new THREE.Group(), new Track(stage));
    try {
      const material = (name: string) => (root.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
      const floor = material('venue-floor'), road = material('indoor-road');
      assert.ok(road.map && floor.map === road.map);
      assert.notEqual(road.customProgramCacheKey(), floor.customProgramCacheKey());
      const route = shaderFor(road), slab = shaderFor(floor);
      assert.equal(route.uniforms.lampGrid.value, slab.uniforms.lampGrid.value);
      assert.match(route.fragmentShader, /stripe \* intact/);
      assert.match(slab.fragmentShader, /float joint =/);
      assert.doesNotMatch(slab.vertexShader, /wheelWear/);
    } finally { disposeObject(root); }
  }
});

test('free terrain carries its tyre grooves across tile seams and leaves flight terrain alone', () => {
  for (const stage of [freeStage(false), ...OFFROAD_STAGES, freeStage(true)]) {
    const root = new THREE.Group(), sky = new ScenicSky();
    try {
      const { ruts } = buildFreeWorld(root, stage);
      const mesh = root.getObjectByName('free-terrain') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      sky.bindSurface(mesh.material);
      const { fragmentShader, uniforms } = shaderFor(mesh.material);
      assert.equal(!!ruts, stage.offroad === 'mud');
      assert.equal(!!uniforms.rutMap, !!ruts);
      if (ruts) {
        assert.equal(uniforms.rutMap.value, ruts.texture);
        assert.equal(uniforms.rutWindow.value, ruts.window);
        assert.match(fragmentShader, /surfaceHeight = .* - imprint;/);
        assert.match(fragmentShader, /float churn =/);
        assert.match(fragmentShader, /float silt =/);
      }
      assert.equal(mesh.geometry.hasAttribute('trail'), !stage.flight);
      assert.equal(fragmentShader.includes('dFdx(surfaceHeight)'), !stage.flight);
      assert.equal(fragmentShader.includes('float soaked ='), stage.offroad === 'mud');
      assert.equal(fragmentShader.includes('float rutMask ='), stage.offroad === 'granite');
    } finally { disposeObject(root); disposeObject(sky); }
  }
  const prev = new THREE.Vector2(), next = new THREE.Vector2();
  trailDistance(-400, 0, prev);
  for (let x = -392; x <= 400; x += 8) {
    const d = trailDistance(x, 0, next);
    assert.equal(Math.min(Math.abs(next.x), Math.abs(next.y)), d);
    assert.ok(Math.abs(next.x - prev.x) <= 8, 'no extra wheel paths between adjacent roads');
    prev.copy(next);
  }
});
