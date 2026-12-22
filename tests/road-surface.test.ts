import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { STAGES, DOWNHILL_STAGES, MTB_STAGE } from '../src/content/stages.ts';
import { OFFROAD_STAGES, freeStage } from '../src/content/free-roam.ts';
import { Track } from '../src/simulation/track.ts';
import { ribbon, ribbonGeometry } from '../src/render/road.ts';
import { growthAt } from '../src/render/ground-cover.ts';
import { bindRoadSurface, surfaceTile, wheelWear } from '../src/render/road-surface.ts';
import { updateRouteArrows } from '../src/render/route-arrows.ts';
import type { Race } from '../src/simulation/race.ts';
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

test('route arrows scroll with race time and stop at the finish', () => {
  const state = new THREE.Vector4();
  const race = { phase: 'countdown', countdown: 1, distance: 0, lane: -2, speed: -1,
    track: { closed: true, length: 1200 } } as Race;
  const pose = { distance: 0, elapsed: 0, speed: -1 };
  updateRouteArrows(state, race, pose, false);
  assert.ok(state.z < 0 && state.w > 0);
  const reach = state.w;
  race.phase = 'racing'; race.countdown = 0; pose.elapsed = 1;
  race.distance = 1181; pose.distance = 1180;
  updateRouteArrows(state, race, pose, false);
  assert.ok(state.z > 0);
  assert.deepEqual([state.x, state.y, state.w], [1180, 0, 20]);
  const frozen = state.clone();
  race.phase = 'paused';
  updateRouteArrows(state, race, pose, false);
  assert.ok(state.equals(frozen));
  race.phase = 'racing';
  updateRouteArrows(state, race, pose, true);
  assert.equal(state.z, 0);
  assert.equal(state.w, 20);
  for (const hidden of [{ isFree: true }, { isAircraft: true }, { spectating: true }, { phase: 'menu' }, { phase: 'finished' }]) {
    state.w = reach;
    updateRouteArrows(state, { ...race, ...hidden } as Race, pose, false);
    assert.equal(state.w, 0);
  }
});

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
      assert.equal(uniforms.routeArrows, material.userData.routeArrows);
      assert.equal(uniforms.routeArrows.value.w, 0);
      assert.match(fragmentShader, /float across = abs\(metres\.x\)/);
      assert.ok(uniforms.routeTint.value.isColor);
      assert.ok(uniforms.bendTint.value.isColor);
      assert.notEqual(uniforms.routeTint.value, uniforms.bendTint.value);
      assert.ok(uniforms.routeSections.value.isVector3);
      assert.match(fragmentShader, /min\(tip - routeSections.x, routeSections.y - tip\)/);
      assert.match(fragmentShader, /mix\(baseArrow, bendTint, warning\)/);
      assert.ok(fragmentShader.indexOf('float ahead = metres.y') > fragmentShader.indexOf('#include <tonemapping_fragment>'));
      assert.equal(fragmentShader.includes('lineWear.x'), !!stage.grandstands);
      const wetRoad = !stage.venue && stage.surfaceCode !== 'SNOW';
      assert.equal(fragmentShader.includes('float pool ='), wetRoad);
      if (wetRoad) {
        assert.ok(Math.abs(uniforms.dropGrid.value.y * track.length - uniforms.dropCount.value) < 1e-6);
        assert.match(fragmentShader, /roughness < .4/);
      }
      assert.match(fragmentShader, /dFdx\(surfaceHeight\)/);
      assert.match(fragmentShader, /roughnessFactor \* surfaceFinish/);
      assert.equal(fragmentShader.match(/texture2D\(map,/g)?.length, 2);
      assert.equal(fragmentShader.includes('float ice ='), stage.surfaceCode === 'SNOW');
      const circuit = !!stage.grandstands || stage.id === 'monaco';
      assert.equal(fragmentShader.includes('float yellow ='), !stage.venue && !circuit && stage.surfaceCode === 'ASPHALT');
      assert.equal(fragmentShader.includes('.15 / footprint'), !!stage.mountainPass);
      assert.equal(fragmentShader.includes('float kerb ='), circuit);
      if (circuit) {
        const repeats = uniforms.kerbRate.value * track.length;
        assert.ok(Math.abs(repeats - Math.round(repeats)) < 1e-8);
      }
      if (stage.surfaceCode === 'LOOSE DIRT') {
        assert.equal(fragmentShader.includes('float windComb ='), stage.id === 'crescent-dunes');
        assert.match(fragmentShader, /float pressed =/);
        assert.match(fragmentShader, /float puddle =/);
      }
      const key = material.customProgramCacheKey();
      if (programs.has(key)) assert.equal(fragmentShader, programs.get(key));
      programs.set(key, fragmentShader);
      if (track.closed) {
        assert.deepEqual(wear.array.slice(-8), wear.array.slice(0, 8));
        const scale = uniforms.tileScale.value;
        const skew = uniforms.tileSkew.value;
        for (const rate of [scale.y, scale.w, skew.x, skew.y, uniforms.arrowRate.value, uniforms.pitScale.value.y, uniforms.jointRate.value,
          uniforms.rippleRate.value / (2 * Math.PI)]) {
          const repeats = rate * track.length;
          assert.ok(Math.abs(Math.round(repeats) - repeats) < 1e-8, stage.id);
        }
      }
    } finally { disposeObject(road); }
  }
});

test('downhill manga smooths pavement before painting bends and leaves shoulders unmasked', () => {
  const track = new Track(DOWNHILL_STAGES[0]), tile = surfaceTile();
  const road = new THREE.MeshStandardMaterial(), shoulder = new THREE.MeshStandardMaterial();
  try {
    const mangaRoad = road.userData.mangaRoad = { value: false };
    bindRoadSurface(track, road, tile, 'road');
    bindRoadSurface(track, shoulder, tile, 'shoulder');
    const { fragmentShader, uniforms } = shaderFor(road);
    assert.equal(uniforms.mangaRoad, mangaRoad);
    const smooth = fragmentShader.indexOf('surfaceHeight *= .16');
    const bars = fragmentShader.indexOf('white = max(white, bar');
    const rain = fragmentShader.indexOf('float pool =');
    assert.ok(smooth > 0 && smooth < bars && bars < rain);
    assert.match(fragmentShader, /if \(mangaRoad\) gl_FragColor\.a = \.75/);
    assert.doesNotMatch(shaderFor(shoulder).fragmentShader, /mangaRoad|routeArrows/);
  } finally {
    road.dispose(); shoulder.dispose(); tile.map.dispose();
  }
});

test('MTB manga masks the dirt trail without requiring paved bend markings', () => {
  const track = new Track(MTB_STAGE), tile = surfaceTile();
  const road = new THREE.MeshStandardMaterial(), shoulder = new THREE.MeshStandardMaterial();
  try {
    const mangaRoad = road.userData.mangaRoad = { value: false };
    bindRoadSurface(track, road, tile, 'road');
    bindRoadSurface(track, shoulder, tile, 'shoulder');
    const { vertexShader, fragmentShader, uniforms } = shaderFor(road);
    assert.equal(uniforms.mangaRoad, mangaRoad);
    assert.match(fragmentShader, /if \(mangaRoad\) gl_FragColor\.a = \.75/);
    assert.match(fragmentShader, /float pressed =/);
    assert.doesNotMatch(vertexShader, /attribute vec2 bend/);
    assert.doesNotMatch(shaderFor(shoulder).fragmentShader, /mangaRoad/);
  } finally {
    road.dispose(); shoulder.dispose(); tile.map.dispose();
  }
});

test('shared shoulder rows preserve the old triangles and join at the finish without a normal seam', () => {
  const track = new Track(STAGES.find(stage => stage.closed && !stage.venue)!);
  const edge = track.shoulderEdge;
  for (const side of [-1, 1]) {
    const lanes = [track.roadWidth/2, edge, edge+1, edge+2, edge+3, edge+4].map(l => side*l);
    const g = ribbonGeometry(track, lanes, x => -.05 * Math.abs(x));
    try {
      const { position, normal } = g.attributes;
      const rows = position.count / lanes.length;
      assert.equal(g.index!.count, (rows-1)*5*6);
      assert.equal(position.count, rows * 6);
      const n = new THREE.Vector3();
      for (let j = 0; j < lanes.length; j++) {
        const end = (rows-1)*lanes.length+j;
        assert.ok(n.fromBufferAttribute(normal, j).y > .9);
        assert.ok(n.equals(new THREE.Vector3().fromBufferAttribute(normal, end)));
      }
    } finally { g.dispose(); }
  }
});

test('both margins of unsealed roads reach the same tint in dry and wet conditions', () => {
  const tile = surfaceTile();
  for (const stage of STAGES.filter(s => !s.venue && !s.downhill && !s.flight &&
    !s.freeRoam && !['ASPHALT', 'CONCRETE'].includes(s.surfaceCode))) {
    const track = new Track(stage);
    const edge = (part: 'road' | 'shoulder') => {
      const material = new THREE.MeshStandardMaterial();
      bindRoadSurface(track, material, tile, part);
      const shader = shaderFor(material);
      material.dispose();
      assert.match(shader.fragmentShader, /\.5 \* sharedSoil/);
      const ratio = shader.uniforms.edgeRatio.value;
      const own = new THREE.Color(stage.theme[part]);
      return new THREE.Vector3(own.r, own.g, own.b).multiply(ratio.clone().addScalar(1)).multiplyScalar(.5);
    };
    const road = edge('road'), shoulder = edge('shoulder');
    assert.ok(road.distanceTo(shoulder) < 1e-6, stage.id);
    assert.ok(road.multiplyScalar(.66).distanceTo(shoulder.multiplyScalar(.66)) < 1e-6, stage.id);
  }
  tile.map.dispose();
});

test('soil and grass remain aligned after rebasing and the verge shares the terrain texture and quality switch', () => {
  for (const [x,z] of [[31,-51],[883.3,-112.8],[-71.08,3022]]) {
    assert.ok(Math.abs(growthAt(x,z) - growthAt(x-4096,z+4096)) < 1e-11);
  }
  const track = new Track(STAGES.find(s => !s.venue && !s.downhill)!);
  const sky = new ScenicSky(), tile = surfaceTile();
  const verge = new THREE.MeshStandardMaterial({ name: 'shoulder', vertexColors: true });
  const land = new THREE.MeshStandardMaterial({ name: 'landscape', vertexColors: true });
  const image = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const assets = new Map<string, THREE.Texture>();
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = url => {
      assert.ok(!assets.has(url));
      const texture = new THREE.Texture();
      assets.set(url, texture);
      return texture;
    };
    verge.userData.bedding = land.userData.bedding = 'woods';
    land.userData.terrainDetail = true;
    bindRoadSurface(track, verge, tile, 'shoulder');
    sky.bindSurfaces([verge, land]);
    const shoulder = shaderFor(verge), terrain = shaderFor(land);
    assert.equal(assets.size, 2);
    assert.equal(shoulder.uniforms.bedding.value, terrain.uniforms.bedding.value);
    assert.equal(shoulder.uniforms.shoulderEdge.value, track.shoulderEdge);
    assert.equal(shoulder.fragmentShader.match(/texture2D\(map,/g)?.length, 2);
    for (const shader of [shoulder, terrain]) {
      assert.equal(shader.fragmentShader.match(/texture2D\(bedding,/g)?.length, 1);
      assert.match(shader.fragmentShader, /if \(!lightweight\)[\s\S]*field \+ coverWarp/);
    }
    assert.match(terrain.fragmentShader, /if \(sideWeight > .*\)[\s\S]*textureGrad\(groundTile/);
    sky.update(1, true);
    assert.equal(shoulder.uniforms.lightweight.value, true);
    sky.update(2, false);
    assert.equal(shoulder.uniforms.lightweight.value, false);
  } finally {
    THREE.TextureLoader.prototype.load = load;
    globalThis.Image = image;
    tile.map.dispose(); verge.dispose(); land.dispose(); disposeObject(sky);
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
      assert.ok(route.uniforms.routeArrows && !slab.uniforms.routeArrows);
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
      const { vertexShader, fragmentShader, uniforms } = shaderFor(mesh.material);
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
      if (!stage.flight) {
        const size = stage.offroad ? 4 : 2;
        assert.equal(mesh.geometry.getAttribute('trail').itemSize, size);
        assert.ok(vertexShader.includes(`attribute vec${size} trail; varying vec${size} roadSection;`));
        assert.ok(fragmentShader.includes(`varying vec${size} roadSection;`));
        if (size === 2) assert.doesNotMatch(fragmentShader, /roadSection\.[xy]*[zw]/);
      }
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
