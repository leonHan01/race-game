import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLIGHT_STAGES } from '../src/content/flight-stages.ts';
import { Track } from '../src/simulation/track.ts';
import { flightGates, FLIGHT_CLEARANCE, FLIGHT_MIN_ALTITUDE } from '../src/simulation/flight.ts';
import { movingFlightGate } from '../src/simulation/air-obstacles.ts';
import { buildWorld } from '../src/render/world.ts';
import { disposeObject } from '../src/render/dispose.ts';

test('low-altitude routes and moving gate openings stay fully within the flyable height range', () => {
  for (const stage of FLIGHT_STAGES) {
    const track = new Track(stage); const space = stage.flight!;
    for (const point of track.points) assert.ok(point.y - space.floor >= 30 && point.y - space.floor <= 55, stage.id);
    for (let i = 0; i < space.gates; i++) for (let time = 0; time < 120; time += 1.7) {
      const gate = movingFlightGate(track, i, time);
      assert.ok(gate.y - space.radius - 3.45 >= space.floor + FLIGHT_MIN_ALTITUDE, `${stage.id}: submerged gate`);
      assert.ok(gate.y + space.radius + 3.45 < space.ceiling, `${stage.id}: unreachable gate`);
      const base = flightGates(track)[i];
      assert.ok(Math.hypot(gate.x - base.x, gate.y - base.y, gate.z - base.z) <= space.radius - FLIGHT_CLEARANCE - 2 + 1e-8,
        `${stage.id}: gate movement leaves no room for the car on the route`);
    }
  }
});

test('river surfaces face upward and nearby scenery leaves the full moving-gate corridor clear', () => {
  const waterColors = new Set<number>();
  for (const stage of FLIGHT_STAGES) {
    const track = new Track(stage); const root = new THREE.Group(); buildWorld(root, track); root.updateMatrixWorld(true);
    try {
      const landscape = root.getObjectByName('flight-landscape')!;
      const water = root.getObjectByName('flight-water') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      waterColors.add(water.material.color.getHex());
      const normal = water.geometry.getAttribute('normal');
      for (let i = 0; i < normal.count; i++) assert.ok(normal.getY(i) > 0.99);
      for (let d = 0; d < track.length; d += 110) {
        const p = track.sample(d);
        const down = new THREE.Raycaster(new THREE.Vector3(p.x, stage.flight!.floor + 5, p.z), new THREE.Vector3(0, -1, 0), 0, 10);
        assert.ok(down.intersectObject(water).length, `${stage.id}: river gap at ${d}`);
      }
      for (const gate of flightGates(track)) for (const lane of [-1, 0, 1]) {
        const offset = lane * (stage.flight!.radius + 11);
        const origin = new THREE.Vector3(gate.x + gate.rx * offset, stage.flight!.floor + FLIGHT_MIN_ALTITUDE, gate.z + gate.rz * offset);
        const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, 1, 0), 0, stage.flight!.ceiling);
        assert.equal(ray.intersectObject(landscape, true).length, 0, `${stage.id}: scenery blocks a gate approach`);
      }
    } finally { disposeObject(root); }
  }
  assert.equal(waterColors.size, 3);
});

test('flight landscapes cull distant batches and reduce foliage at low quality without allocating textures', () => {
  const triangles = (mesh: THREE.Mesh) => (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3
    * (mesh instanceof THREE.InstancedMesh ? mesh.count : 1);
  for (const stage of FLIGHT_STAGES) {
    const track = new Track(stage); const root = new THREE.Group(); const scenery = buildWorld(root, track);
    try {
      root.updateMatrixWorld(true); let total = 0;
      root.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        total += triangles(object);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          assert.ok(!Object.values(material).some(value => value instanceof THREE.Texture));
        }
      });
      assert.ok(total < 35000, `${stage.id}: too much static geometry`);
      for (const fraction of [0, 0.1, 0.25, 0.5, 0.75, 0.9]) {
        const p = track.sample(track.length * fraction); const camera = new THREE.PerspectiveCamera(82, 16 / 9, 0.12, 6500);
        camera.position.set(p.x - p.tx * 13, p.y + 3.2, p.z - p.tz * 13);
        camera.lookAt(p.x + p.tx * 55, p.y + 0.6, p.z + p.tz * 55); scenery.chunks!.update(camera, 1400);
        const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        let batches = 0; let submitted = 0;
        root.traverseVisible(object => {
          if (object instanceof THREE.Mesh && (!object.frustumCulled || frustum.intersectsObject(object))) { batches++; submitted += triangles(object); }
        });
        assert.ok(batches <= 80 && submitted < 25000, `${stage.id}/${fraction}: visible scenery budget exceeded`);
      }
      for (const count of [Math.round(scenery.treeCount * 1400 / 2400), scenery.treeCount]) {
        for (const source of [scenery.trunks!, scenery.crowns!]) {
          scenery.chunks!.setInstanceCount(source, count); let actual = 0;
          root.getObjectByName(source.name)!.traverse(object => { if (object instanceof THREE.InstancedMesh) actual += object.count; });
          assert.equal(actual, count);
        }
      }
    } finally { disposeObject(root); }
  }
});
