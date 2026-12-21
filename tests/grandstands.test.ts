import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAGES, getStage } from '../src/content/stages.ts';
import { eventSelection } from '../src/content/modes.ts';
import { Track } from '../src/simulation/track.ts';
import type { Race } from '../src/simulation/race.ts';
import { buildGrandstands } from '../src/render/grandstands.ts';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { UI } from '../src/ui/ui.ts';

const circuits = STAGES.filter(s => s.grandstands);

test('the three Grand Prix routes offer distinct high-speed sections', () => {
  const fuji = new Track(getStage('fuji'));
  const silverstone = new Track(getStage('silverstone'));
  const spa = new Track(getStage('spa'));
  for (const [track, metres] of [[fuji, 4563], [silverstone, 5891], [spa, 7004]] as const) {
    assert.ok(Math.abs(track.length - metres) < .01);
    assert.ok(track.roadWidth >= 22 && track.definition.grip > 1.2);
  }
  for (let d = 0; d <= 900; d += 10) assert.ok(Math.abs(fuji.position(d).x) < .01);
  assert.ok(silverstone.curvature(3900) > .004 && silverstone.curvature(4200) < -.004);
  assert.ok(spa.elevation(2200) - spa.elevation(1000) > 60);
});

test('the supercar filter lists the six outdoor circuits and keeps the chosen car', () => {
  const content = { innerHTML: '' };
  const ui = { stageFilter: 'grandstands', get: () => content,
    dialog: { dataset: {}, open: true, querySelectorAll: () => [], querySelector: () => null } };
  const menu = { phase: 'menu', eventId: 'race', mode: 'classic', stageId: 'fuji',
    track: new Track(circuits[0]), vehicleId: 'laferrari', difficulty: 'medium' };
  UI.prototype.openDialog.call(ui as unknown as UI, 'stage', menu as unknown as Race);
  const ids = [...content.innerHTML.matchAll(/data-stage="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids.sort(), ['bahrain','fuji','monza','silverstone','spa','tsukuba']);
  assert.doesNotMatch(content.innerHTML, /NaN|undefined/);
  for (const stage of circuits) {
    assert.ok(stage.closed && !stage.venue && stage.surfaceCode === 'ASPHALT');
    const { vehicle, stage: selected } = eventSelection('race', 'classic', stage.id, 'laferrari');
    assert.equal(vehicle.id, 'laferrari');
    assert.equal(selected, stage);
    assert.equal(eventSelection('free', 'classic', stage.id, 'svj').stage.grandstands, stage.grandstands);
  }
});

test('covered bays face the track, clear both barriers and retain spectators on low quality', () => {
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  for (const stage of circuits) {
    const track = new Track(stage), root = new THREE.Group();
    const { crowd, reserved } = buildGrandstands(root, track)!;
    try {
      const stands = root.getObjectByName('covered-bays') as THREE.InstancedMesh;
      assert.ok(crowd.count > 25 * stands.count);
      const sides = new Set<number>();
      for (let i = 0; i < stands.count; i++) {
        stands.getMatrixAt(i, matrix);
        point.setFromMatrixPosition(matrix);
        assert.ok(reserved(point.x, point.z));
        const road = track.project(point.x, point.z);
        if (road.distance < 120) sides.add(Math.sign(road.lane));
        assert.ok((road.x - point.x) * matrix.elements[0] + (road.z - point.z) * matrix.elements[2] > 0);
        for (let z = -12; z <= 12; z += 2) for (const x of [-7, 0, 7]) {
          point.set(x, 0, z).applyMatrix4(matrix);
          const q = track.project(point.x, point.z);
          assert.ok(Math.hypot(point.x - q.x, point.z - q.z) > track.boundaryEdge + 3, stage.id);
        }
      }
      assert.equal(sides.size, 2);
      const chunks = new SceneryChunks(root);
      for (const count of [Math.ceil(crowd.count / 2), crowd.count]) {
        chunks.setInstanceCount(crowd.mesh, count);
        let active = 0;
        root.getObjectByName('grandstand-crowd')!.traverse(part => {
          if (part instanceof THREE.InstancedMesh) active += part.count;
        });
        assert.equal(active, count);
      }
    } finally { disposeObject(root); }
  }
});

test('confetti and curling streamers cover the grid and every stand on both quality levels', () => {
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  for (const stage of circuits) {
    const track = new Track(stage), root = new THREE.Group();
    const { confetti, clock } = buildGrandstands(root, track)!;
    try {
      const chunks = new SceneryChunks(root);
      assert.deepEqual(confetti.map(layer => layer.mesh.name), ['circuit-confetti', 'circuit-streamers']);
      for (const { mesh, count } of confetti) {
        const ribbon = mesh.name === 'circuit-streamers';
        assert.equal(mesh.material.side, THREE.DoubleSide);
        assert.equal(mesh.geometry.attributes.position.count > 4, ribbon);
        assert.ok(mesh.geometry.boundingBox!.min.y <= -12 && mesh.geometry.boundingBox!.max.y >= 12);
        assert.ok(mesh.instanceColor && mesh.instanceColor.array.every(Number.isFinite));
        const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
        mesh.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
        assert.equal(shader.uniforms.standTime, clock);
        assert.ok(shader.vertexShader.includes('#define LONG_PAPER ' + Number(ribbon)));
        assert.match(shader.vertexShader, /vec3 transformed = drift/);
        for (const active of [count / 2, count]) {
          chunks.setInstanceCount(mesh, active);
          let total = 0, grid = 0;
          const covered = new Set<number>();
          root.getObjectByName(mesh.name)!.traverse(part => {
            if (!(part instanceof THREE.InstancedMesh)) return;
            total += part.count;
            for (let i = 0; i < part.count; i++) {
              part.getMatrixAt(i, matrix);
              point.setFromMatrixPosition(matrix);
              const road = track.project(point.x, point.z);
              const height = point.y - track.elevation(road.distance);
              assert.ok(height > 10 && height < 14, stage.id);
              if (Math.min(road.distance, track.length - road.distance) < 30) grid++;
              stage.grandstands!.sections.forEach(([centre, side, bays], section) => {
                const delta = Math.abs(road.distance - centre);
                if (side * road.lane > 0 && Math.min(delta, track.length - delta) <= 12 * bays) covered.add(section);
              });
            }
          });
          assert.equal(total, active);
          assert.ok(grid > 0, stage.id);
          assert.equal(covered.size, stage.grandstands!.sections.length, stage.id);
        }
      }
    } finally { disposeObject(root); }
  }
});
