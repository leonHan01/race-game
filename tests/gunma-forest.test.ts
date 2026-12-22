import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { Track } from '../src/simulation/track.ts';
import { akagiPasture, fitCrown, gunmaForest, gunmaProfile, gunmaRelief } from '../src/render/gunma-forest.ts';
import { crownSprays, roadsideCanopy } from '../src/render/vegetation.ts';
import { PASS_SUN, ridgeShade, roadShade } from '../src/render/road-shade.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Geometry and shader templates only. Do not construct a world or renderer.
test('Gunma stands share a continuous palette from the verge to the ridge and preserve landscape overrides', () => {
  const colours = new Set<number>(), relief = new Set<number>();
  for (const id of ['akina', 'akagi', 'usui', 'myogi'] as const) {
    const stage = getStage(id), profile = gunmaProfile(stage)!;
    assert.ok(profile);
    assert.equal(gunmaProfile(landscapeStage(stage, 'mountains')), undefined);
    const woods = gunmaForest(profile, (_x, y) => y < 10 ? 1 : 0);
    const tint = (x: number, h: number) => woods.tint(new THREE.Color(), x, h, 18, 0);
    const sun = tint(71, 15), shade = tint(71, 2);
    colours.add(sun.getHex());
    assert.ok(shade.r < sun.r && shade.b / shade.r > sun.b / sun.r);
    assert.ok(Math.abs(tint(71.01, 15).g - sun.g) < .001);
    relief.add(gunmaRelief(profile, 0, 0, 1, 18));
    const geo = roadsideCanopy(stage);
    try {
      const sprays = crownSprays(geo);
      assert.equal(sprays.length * 12 + 8, geo.attributes.position.count);
      assert.ok(sprays.every(s => s.radius > 1 && s.center.y > 3 && s.center.y < 12));
      assert.ok(geo.attributes.normal.array.every(Number.isFinite));
    } finally { geo.dispose(); }
  }
  assert.equal(colours.size, 4);
  assert.equal(relief.size, 4);
  assert.equal(gunmaProfile(getStage('ridge-descent')), undefined);
  const track = new Track(getStage('akagi')), pasture = akagiPasture(track);
  const clearing = track.position(153, -54), birch = track.position(153, 28);
  assert.equal(pasture(clearing.x, clearing.z), 1);
  assert.equal(pasture(birch.x, birch.z), 0);
});

test('a tilted roadside tree can spread high branches while leaving the traffic lane clear', () => {
  const tree = new THREE.Object3D(), point = new THREE.Vector3();
  let highBranches = 0;
  for (const id of ['akina', 'akagi', 'usui', 'myogi'] as const) {
    const stage = getStage(id), profile = gunmaProfile(stage)!;
    const geo = roadsideCanopy(stage);
    const p = geo.attributes.position;
    try {
      for (const elevation of [-7, 0, 5]) for (let i = 0; i < 12; i++) {
        tree.position.set(5.4, elevation, 0);
        tree.scale.set(1.4 * profile.spread, 1.3 * profile.height, 1.26 * profile.spread);
        tree.rotation.set(.02, i * Math.PI / 6, profile.lean);
        fitCrown(tree, 5.4, 0);
        tree.updateMatrix();
        assert.ok(tree.scale.x > 0 && tree.scale.z > 0);
        for (let j = 0; j < p.count; j++) {
          point.fromBufferAttribute(p, j).applyMatrix4(tree.matrix);
          if (point.y <= 5.5) assert.ok(point.x > -.75, id);
          else if (point.x < 0) highBranches++;
        }
      }
    } finally { geo.dispose(); }
  }
  assert.ok(highBranches > 0);
});

test('ridge shade falls away from the sun, leaves high branches lit and clears beyond the ridge', () => {
  const cols = 16, rows = 10;
  const xyz = new Float64Array((cols + 1) * (rows + 1) * 3);
  const rgb = new Float64Array(xyz.length).fill(1);
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    xyz.set([10 * j, i === 2 && j >= 7 && j <= 12 ? 45 : 0, -10 * i], 3 * (i * (cols + 1) + j));
  }
  const shade = ridgeShade(xyz, rgb, cols, rows);
  assert.equal(shade(80, 0, -10), 0);
  assert.equal(shade(80, 0, -40), 1);
  assert.equal(shade(80, 40, -40), 0);
  assert.equal(shade(140, 0, -40), 0);
  assert.equal(shade(70, 0, -100), 0);
  const n = 3 * (4 * (cols + 1) + 8);
  assert.ok(rgb[n] < rgb[n+1] && rgb[n+1] < rgb[n+2] && rgb[n+2] < 1);
});

test('actual limb positions project onto the road, preserving the tunnel and the 256 KiB strip budget', () => {
  const stage = getStage('usui'), track = new Track(stage), sites = passSites(track);
  const mask = roadShade(track, sites, () => 0);
  const geo = roadsideCanopy(stage), material = new THREE.MeshStandardMaterial();
  const patch = new THREE.PlaneGeometry(1, 1);
  mask.bind(patch, material);
  try {
    const { data, width, height } = (material.aoMap as THREE.DataTexture).image;
    const original = data.slice(), sprays = crownSprays(geo);
    const road = track.sample(150);
    const pose = new THREE.Matrix4().makeScale(1.4, 1.55, 1.26);
    const x = 11 * PASS_SUN.x / PASS_SUN.y, z = 11 * PASS_SUN.z / PASS_SUN.y;
    pose.setPosition(road.x + x, road.y, road.z + z);
    mask.branches(pose, sprays);
    assert.ok(data.byteLength <= 262144);
    let changed = 0;
    for (let i = 0; i < data.length; i++) {
      if (original[i] === data[i]) continue;
      changed++;
      assert.ok(data[i] < original[i]);
      const d = (Math.floor(i / width) + .5) / height * (track.length + 230) - 130;
      assert.ok(Math.abs(d - 150) < 23);
    }
    assert.ok(changed > 25);
    const before = data.slice();
    mask.branches(pose, sprays);
    assert.deepEqual(data, before);
    pose.setPosition(road.x + x + 4, road.y, road.z + z);
    mask.branches(pose, sprays);
    assert.ok(data.some((v, i) => v < before[i]));
    const program = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(program, {} as THREE.WebGLRenderer);
    assert.match(program.fragmentShader, /defined\(USE_SHADOWMAP\) && NUM_DIR_LIGHT_SHADOWS > 0/);
  } finally { geo.dispose(); patch.dispose(); material.aoMap?.dispose(); material.dispose(); }
});

test('branches, distant silhouettes and trunks use the same moving cloud field as the landscape', () => {
  const sky = new ScenicSky();
  try {
    for (const [name, kind] of [['foliage', 'lambert'], ['foliage', 'standard'], ['bark', 'standard']] as const) {
      const mat = kind === 'lambert' ? new THREE.MeshLambertMaterial({ name }) : new THREE.MeshStandardMaterial({ name });
      mat.userData.gunmaTree = mat.userData.broadleaf = true;
      sky.bindSurface(mat);
      const shader = { ...THREE.ShaderLib[kind], uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      assert.equal(shader.uniforms.weather, sky.material.uniforms.weather);
      assert.equal(shader.uniforms.cloudLight, sky.cloudLight);
      assert.match(shader.vertexShader, /if \(cloudLight.z > 0.\)/);
      assert.match(shader.fragmentShader, /directDiffuse \*= treeSun/);
      if (name === 'foliage') assert.match(shader.fragmentShader, /treeSun \* smoothstep\(.+crownLight\)/);
      mat.dispose();
    }
  } finally { disposeObject(sky); }
});
