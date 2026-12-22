import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { supporter } from '../src/render/supporter.ts';
import { getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { buildIndoorVenue } from '../src/render/venue.ts';
import { disposeObject } from '../src/render/dispose.ts';

test('seated fans have adult proportions and fit the circuit and dome mesh budgets', () => {
  for (const indoor of [false, true]) {
    const mesh = supporter(indoor);
    const { position, normal, fanPart } = mesh.attributes;
    assert.ok(position.count <= 313);
    assert.ok(mesh.index!.count <= (indoor ? 126 : 489) * 3);
    assert.equal(position.count, fanPart.count);
    const head = new THREE.Box3(), shoulders = new THREE.Box3(), shoes = new THREE.Box3();
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      assert.ok(Math.abs(p.fromBufferAttribute(normal,i).length() - 1) < .001);
      p.fromBufferAttribute(position,i);
      assert.ok(mesh.boundingBox!.containsPoint(p));
      const part = fanPart.getX(i);
      if (part === 6 || part === 3) head.expandByPoint(p);
      if (part === 0) shoulders.expandByPoint(p);
      if (part === 1) shoes.expandByPoint(p);
    }
    const headSize = head.getSize(p);
    assert.ok(headSize.y > .21 && headSize.y < .27);
    assert.ok(headSize.z > .15 && headSize.z < .21);
    assert.ok(shoulders.max.z - shoulders.min.z > 2.6 * headSize.z);
    assert.ok(Math.abs(shoes.min.y + (indoor ? .345 : .585)) < .001);
    mesh.dispose();
  }
});

test('the dome uses the shared animated crowd and keeps spectators on low quality', () => {
  const root = buildIndoorVenue(new THREE.Group(), new Track(getStage('dome')));
  try {
    const crowd = root.getObjectByName('grandstand-crowd') as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    assert.ok(crowd.geometry.attributes.fanPart && crowd.instanceColor && root.standClock);
    assert.equal(crowd.material.flatShading, false);
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    crowd.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.equal(shader.uniforms.standTime, root.standClock);
    const count = crowd.count;
    assert.ok(count > 0);
    root.setLightweight(true);
    assert.equal(crowd.count, Math.ceil(count / 2));
    root.setLightweight(false);
    assert.equal(crowd.count, count);
  } finally { disposeObject(root); }
});
