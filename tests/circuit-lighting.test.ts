import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAGES, getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { CircuitLighting } from '../src/render/circuit-lighting.ts';
import { buildGrandstands } from '../src/render/grandstands.ts';
import { buildVelocityMap } from '../src/render/velocity-maps.ts';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { bindRoadSurface, surfaceTile } from '../src/render/road-surface.ts';
import { disposeObject } from '../src/render/dispose.ts';

function shaderFor(material: THREE.Material, kind: 'standard' | 'lambert' | 'basic') {
  const shader = { ...THREE.ShaderLib[kind], uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

test('floodlight banks alternate outside the barriers and the two moving lights wrap across the line', () => {
  for (const stage of STAGES.filter(stage => stage.grandstands)) {
    const root = new THREE.Group(), track = new Track(stage);
    const lighting = new CircuitLighting(root, track);
    try {
      const towers = root.getObjectByName('circuit-floodlights') as THREE.InstancedMesh;
      assert.equal(towers.count % 2, 0);
      assert.ok(Math.abs(lighting.spacing - 40) < 1);
      const pose = new THREE.Matrix4(), point = new THREE.Vector3();
      for (let i = 0; i < towers.count; i++) {
        towers.getMatrixAt(i, pose);
        point.setFromMatrixPosition(pose);
        const near = track.project(point.x, point.z);
        assert.ok(lighting.reserved(point.x, point.z));
        assert.ok(Math.hypot(near.x-point.x, near.z-point.z) > track.boundaryEdge + 1, stage.id + ' ' + i);
        assert.equal(Math.sign(near.lane), i % 2 ? 1 : -1);
        assert.ok((near.x-point.x)*pose.elements[0] + (near.z-point.z)*pose.elements[2] > 0);
      }
      lighting.configure(true, false);
      const lights = root.getObjectByName('night-race-lighting')!.children.filter(o => o instanceof THREE.PointLight);
      assert.equal(lights.length, 2);
      lighting.follow(0);
      const start = lights.map(l => l.position.clone());
      const levels = lights.map(l => l.intensity);
      lighting.follow(track.length);
      lights.forEach((l, i) => {
        assert.ok(l.position.distanceTo(start[i]) < .001);
        assert.ok(l.intensity > 0 && Math.abs(l.intensity - levels[i]) < .001);
      });
      lighting.follow(1.5 * lighting.spacing);
      assert.ok(lights[0].intensity < .001 && lights[1].intensity > 0);
    } finally { disposeObject(root); }
  }
});

test('night fixtures, pit spill and crowd lighting switch together after scenery partitioning', () => {
  const track = new Track(getStage('monza')), root = new THREE.Group();
  const lighting = new CircuitLighting(root, track);
  const { crowd, reserved, clock } = buildGrandstands(root, track, lighting)!;
  buildVelocityMap(root, track, () => 0, reserved, lighting);
  lighting.finish();
  try {
    const lit = root.getObjectByName('night-race-lighting')!;
    const glow = lit.getObjectByName('floodlight-halos') as THREE.InstancedMesh;
    const fixtures = lit.getObjectByName('stadium-light') as THREE.InstancedMesh;
    const seats = root.getObjectByName('covered-bays') as THREE.InstancedMesh;
    const spill = lit.getObjectByName('pit-apron-light') as THREE.InstancedMesh;
    assert.equal(spill.count, 12);
    assert.ok(fixtures.count > glow.count * 6 + seats.count * 10 + spill.count * 4);
    assert.ok(fixtures.instanceMatrix.array.every(Number.isFinite));
    assert.equal(crowd.mesh.geometry.attributes.fanPart.count, crowd.mesh.geometry.attributes.position.count);
    assert.ok(crowd.count > 50 * seats.count);
    assert.ok(crowd.mesh.instanceColor);
    const fans = shaderFor(crowd.mesh.material, 'lambert');
    const deck = shaderFor(seats.material as THREE.Material, 'lambert');
    assert.equal(fans.uniforms.standTime, clock);
    assert.match(fans.vertexShader, /fanPart.y/);
    assert.match(fans.fragmentShader, /totalEmissiveRadiance \+= .*fanLight/);
    assert.match(deck.fragmentShader, /totalEmissiveRadiance \+= .*seatWash/);
    assert.match(shaderFor(glow.material as THREE.Material, 'basic').vertexShader, /mvPosition.xy \+= position.xy/);
    new SceneryChunks(root);
    for (const [night, low] of [[false,false], [true,false], [true,true], [false,true]]) {
      lighting.configure(night, low);
      assert.equal(lit.visible, night);
      assert.equal(deck.uniforms.stadiumNight.value, +night);
      assert.equal(fans.uniforms.stadiumNight.value, +night);
      lit.traverse(child => {
        if (child instanceof THREE.PointLight) assert.equal(child.visible, night && !low);
        if (child instanceof THREE.InstancedMesh) assert.equal(child.material.visible, child.material !== glow.material || !low);
      });
    }
  } finally { disposeObject(root); }
});

test('night pavement retains surface detail, shares lamp spacing and stays lit on low quality', () => {
  const root = new THREE.Group(), track = new Track(getStage('spa'));
  const lighting = new CircuitLighting(root, track), tile = surfaceTile();
  for (const part of ['road','shoulder'] as const) {
    const material = new THREE.MeshStandardMaterial();
    bindRoadSurface(track, material, tile, part);
    lighting.pavement(material);
    const { fragmentShader, uniforms } = shaderFor(material, 'standard');
    assert.match(fragmentShader, /vec2 metres = vMapUv/);
    assert.match(fragmentShader, /totalEmissiveRadiance \+= .*pools/);
    assert.match(fragmentShader, /vec2 wet = exp/);
    assert.equal(uniforms.lampSpacing.value, lighting.spacing);
    lighting.configure(true, true);
    assert.equal(uniforms.raceNight.value, 1);
    lighting.configure(false, false);
    assert.equal(uniforms.raceNight.value, 0);
    material.dispose();
  }
  tile.map.dispose();
  disposeObject(root);
});
