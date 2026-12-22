import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { Track } from '../src/simulation/track.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { SeasonDrift } from '../src/render/season-drift.ts';
import { routeBanks, routeEffects } from '../src/render/route-effects.ts';
import { buildVelocityMap } from '../src/render/velocity-maps.ts';
import { CircuitLighting } from '../src/render/circuit-lighting.ts';
import { buildCity } from '../src/render/city.ts';
import { usuiValley } from '../src/render/usui-scenery.ts';

function shaderFor(material: THREE.Material, base = THREE.ShaderLib.standard) {
  const program = { ...base, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(program, {} as THREE.WebGLRenderer);
  return program;
}

test('leaf wake alternates rear contacts, skips stops and clears on restart', () => {
  const drift = new SeasonDrift();
  try {
    drift.configure('maple');
    const births = drift.material.uniforms.births.value as THREE.Vector4[];
    const left = new THREE.Vector3(-1, 30, 11), right = new THREE.Vector3(1, 30, 11);
    drift.stir(left, right, 3, .1, 1);
    drift.stir(left, right, 46, 0, 1);
    assert.ok(births.every(b => b.w < 0));
    drift.stir(left, right, 36, .1, 2);
    assert.deepEqual(births[0].toArray(), [1,30,11,2]);
    assert.deepEqual(births[1].toArray(), [-1,30,11,2]);
    left.set(0,0,0);
    assert.equal(births[1].y, 30);
    drift.resetWake();
    assert.ok(births.every(b => b.w < 0));
    drift.configure('snow');
    assert.equal(drift.material.uniforms.stirred.value, false);
  } finally { disposeObject(drift); }
});

test('mist banks, sand, searchlights, gulls and chimney plumes use bounded landmark batches', () => {
  const sky = new ScenicSky();
  const u = sky.material.uniforms;
  try {
    for (const [id, name] of [['akagi','route-meadow'], ['usui','route-lake'], ['kirisame','route-temple'],
      ['bahrain','route-dust'], ['kelo','route-smoke'], ['monaco','marina-gulls'], ['gotham','bridge-searchlights']] as const) {
      const track = new Track(getStage(id)), root = new THREE.Group();
      const sources = routeBanks(track, track.definition, () => 23) ?? [];
      try {
        if (id === 'usui') usuiValley(track).build(root, () => 0);
        if (id === 'gotham') buildCity(root, id);
        else if (track.definition.velocity) buildVelocityMap(root, track, () => 23, undefined, undefined, sources);
        const layer = routeEffects(root, track.definition, u, sources)!;
        assert.ok(layer, id);
        root.add(layer);
        assert.equal(layer.name, name);
        assert.ok(layer.count > 0 && layer.count <= 80);
        assert.equal(layer.material.uniforms.clockTime, u.clockTime);
        assert.ok(Number.isFinite(layer.boundingSphere?.radius));
        if (id === 'kelo') {
          assert.equal(layer.count, sources.length * 5);
          assert.ok(sources.every(p => Math.abs(p.y - 34.6) < .001));
          const matrix = new THREE.Matrix4();
          sources.forEach((p, index) => {
            layer.getMatrixAt(index * 5, matrix);
            assert.ok(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(p) < .001);
          });
        }
        if (id === 'monaco' || id === 'gotham') {
          const { material } = root.getObjectByName(id === 'monaco' ? 'marina' : 'gotham-street') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
          sky.bindSurface(material);
          const program = shaderFor(material);
          assert.equal(program.uniforms.weather, u.weather);
          if (id === 'gotham') assert.equal(program.uniforms.wetStreet, u.rain);
          else assert.match(program.fragmentShader, /float glints/);
        }
        if (id === 'usui' || id === 'akagi') {
          assert.equal(routeEffects(root, landscapeStage(track.definition, 'desert'), u), undefined);
        }
      } finally { disposeObject(root); }
    }
  } finally { disposeObject(sky); }
});

test('dusk lights ramp without daytime point lights and return to full strength at night', () => {
  const root = new THREE.Group(), track = new Track(getStage('bahrain'));
  const lighting = new CircuitLighting(root, track);
  try {
    const bank = root.getObjectByName('floodlight-halos') as THREE.InstancedMesh;
    const { bankLevel } = shaderFor(bank.material as THREE.Material, THREE.ShaderLib.basic).uniforms;
    const towers = root.getObjectByName('circuit-floodlights') as THREE.InstancedMesh;
    const panels = shaderFor(towers.material as THREE.Material, THREE.ShaderLib.lambert);
    assert.equal(panels.uniforms.bankLevel, bankLevel);
    assert.match(panels.fragmentShader, /lamps \* bankLevel/);
    lighting.dusk(0, false);
    const level = bankLevel.value;
    lighting.dusk(14, false);
    assert.ok(bankLevel.value > level && bankLevel.value < 1);
    assert.equal(root.getObjectByName('night-race-lighting')?.visible, false);
    lighting.configure(true, false);
    lighting.dusk(0, false);
    assert.equal(bankLevel.value, 1);
    lighting.configure(false, true);
    assert.equal((bank.material as THREE.Material).visible, false);
    lighting.dusk(24, false);
    assert.ok(panels.uniforms.bankLevel.value > .9);
  } finally { disposeObject(root); }
});

test('sky changes clear the city cloud deck, sunset tint, dust and amplified snowy skyline', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const u = sky.material.uniforms;
  try {
    sky.configure(getStage('gotham'), sun, ambient, { night: true, rain: false });
    assert.equal(u.cityClouds.value, true);
    sky.configure(getStage('bahrain'), sun, ambient);
    assert.ok(!u.cityClouds.value && u.dust.value);
    sky.configure(getStage('myogi'), sun, ambient);
    assert.ok(u.warmSky.value && !u.dust.value);
    sky.configure(landscapeStage(getStage('pine'), 'auto'), sun, ambient);
    assert.ok(!u.warmSky.value && u.rangeHeight.value > 1);
    sky.configure(getStage('kelo'), sun, ambient);
    assert.equal(u.rangeHeight.value, 1);
    assert.equal(u.top.value.getHexString(), '657fa2');
  } finally { disposeObject(sky); }
});
