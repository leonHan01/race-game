import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DOWNHILL_STAGES, stageDrop } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { buildWorld } from '../src/render/world.ts';
import banks from '../src/render/generated/banks.json';
import { disposeObject } from '../src/render/dispose.ts';

test('all longboard routes descend from the ridge, switch back and ease into the valley', () => {
  for (const stage of DOWNHILL_STAGES) {
    const track = new Track(stage);
    assert.equal(stage.surfaceCode, 'ASPHALT');
    assert.equal(track.points[0].y - track.points.at(-1)!.y, stageDrop(stage));
    assert.ok(track.grade(20) < track.grade(track.length - 20));
    const headings = new Set<number>();
    for (let i = 1; i < track.points.length; i++) {
      const grade = (track.points[i - 1].y - track.points[i].y) / (track.distances[i] - track.distances[i - 1]);
      assert.ok(grade > .02 && grade < .125, stage.id + ' grade ' + grade);
    }
    for (let d = 0; d < track.length; d += 10) {
      const frame = track.sample(d);
      if (Math.abs(frame.tx) > .82) headings.add(Math.sign(frame.tx));
      assert.ok(Math.abs(track.curvature(d)) * track.shoulderEdge < .5);
      for (const edge of [-track.boundaryEdge, track.boundaryEdge]) {
        const p = track.position(d, edge);
        assert.ok(Math.abs(track.project(p.x, p.z).distance - d) < 1.5, stage.id);
      }
    }
    assert.equal(headings.size, 2, stage.id);
  }
});

test('rock cuts and chevrons stay off the pavement, with a visible drop beyond the valley rail', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  try {
    for (const stage of DOWNHILL_STAGES) {
      const track = new Track(stage), root = new THREE.Group();
      try {
        const scenery = buildWorld(root, track);
        root.updateMatrixWorld(true);
        const cut = root.getObjectByName('mountain-cut')!;
        const terrain = root.getObjectByName('rally-terrain')!;
        const arrow = root.getObjectByName('downhill-chevrons')!;
        const ray = new THREE.Raycaster();
        ray.ray.direction.set(0, -1, 0);
        const height = (object: THREE.Object3D, d: number, lane: number) => {
          const p = track.position(d, lane);
          ray.ray.origin.set(p.x, p.y + 350, p.z);
          return ray.intersectObject(object)[0]?.point.y ?? -Infinity;
        };
        // Static cells share the original vertex buffer. Check every seam
        // vertex on both banks, including the start and finish runouts.
        let bank: THREE.BufferGeometry | undefined;
        cut.traverse(o => { if (o instanceof THREE.Mesh) bank = o.geometry; });
        const { position, color, normal, uv } = bank!.attributes;
        const rows = Math.ceil((track.length + 230) / banks.pitch);
        const stride = banks.cut[0].length;
        assert.equal(position.count, 2 * (rows + 1) * stride);
        assert.ok(color.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
        for (const side of [-1, 1]) for (let i = 0; i <= rows; i++) {
          const start = (i + (side < 0 ? 0 : rows + 1)) * stride;
          const p = track.position(-130 + (track.length + 230) * i / rows, side * track.shoulderEdge);
          assert.ok(Math.hypot(position.getX(start) - p.x, position.getY(start) - p.y + .07,
            position.getZ(start) - p.z) < .001, stage.id + ' bank seam at ' + i);
          assert.equal(uv.getY(start + stride - 1), 1);
          assert.equal(uv.getX(start + stride - 1), 0);
          let previous = 0;
          for (let j = 1; j < stride; j++) {
            const run = Math.hypot(position.getX(start+j) - p.x, position.getZ(start+j) - p.z);
            assert.ok(run > previous, stage.id + ' folded rock shelf at ' + i);
            previous = run;
          }
        }
        // The low-quality prefix must still cover both sides of the road.
        const grass = scenery.cover!;
        const sides = new Set<number>();
        const matrix = new THREE.Matrix4();
        for (let i = 0; i < Math.floor(grass.count / 2); i++) {
          grass.mesh.getMatrixAt(i, matrix);
          const { lane } = track.project(matrix.elements[12], matrix.elements[14]);
          assert.ok(Math.abs(lane) > track.shoulderEdge + 1, stage.id + ' grass inside shoulder');
          sides.add(Math.sign(lane));
        }
        assert.equal(sides.size, 2, stage.id);
        if (stage.id === 'ridge-descent') {
          assert.ok(scenery.forest && scenery.forest.count > 0);
          // The two meshes address separate halves of the same atlas.
          const forest = scenery.forest.mesh.geometry;
          assert.equal(forest.index!.count / 3, 4);
          assert.ok(scenery.crowns!.geometry.index!.count / 3 <= 240);
          assert.equal(scenery.crowns!.instanceMatrix, scenery.trunks!.instanceMatrix);
          assert.ok(scenery.crowns!.material.userData.drawDistance <= 400);
          for (const [geometry, start] of [[forest, .5], [scenery.crowns!.geometry, 0]] as const) {
            const { position, uv } = geometry.attributes;
            assert.equal(uv.count, position.count);
            for (let i = 0; i < uv.count; i++) {
              assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1);
              assert.ok(uv.getY(i) >= start && uv.getY(i) <= start + .5);
            }
          }
          const wall = root.getObjectByName('retaining-stone')!;
          let panels = 0;
          wall.traverse(o => {
            if (!(o instanceof THREE.InstancedMesh)) return;
            for (let i = 0; i < o.count; i++) {
              o.getMatrixAt(i, matrix);
              const { lane } = track.project(matrix.elements[12], matrix.elements[14]);
              assert.ok(Math.abs(lane) > track.shoulderEdge + 2, 'retaining wall inside shoulder');
              panels++;
            }
          });
          assert.ok(panels > 10);
        }
        const sites = passSites(track);
        const outcrops = scenery.verges!.find(layer => layer.mesh.name === 'pass-outcrops')!;
        assert.ok(outcrops.count > 0 && outcrops.count <= 1050, stage.id);
        assert.ok(outcrops.mesh.material.userData.drawDistance <= 140);
        const stone = outcrops.mesh.geometry;
        assert.ok((stone.index?.count ?? stone.attributes.position.count) / 3 <= 96);
        const quarters = new Set<number>();
        for (let i = 0; i < outcrops.count; i++) {
          outcrops.mesh.getMatrixAt(i, matrix);
          const { x, z } = new THREE.Vector3().setFromMatrixPosition(matrix);
          const local = track.project(x,z);
          assert.ok(Math.abs(local.lane) > track.shoulderEdge + 1.5 && !sites.reserved(x,z), stage.id);
          if (i < outcrops.count / 2) quarters.add(Math.floor(4 * local.distance / track.length));
        }
        for (let q = 0; q < 4; q++) assert.ok(quarters.has(q), stage.id + ' reduced rock coverage ' + q);
        const deck = root.getObjectByName('pass-viaduct')!;
        const water = root.getObjectByName('pass-cascade')!;
        const vault = root.getObjectByName('pass-vault')!;
        const bridgeY = track.sample(sites.bridge).y;
        const creek = height(water, sites.bridge, 0);
        assert.ok(creek < bridgeY - 5 && creek > bridgeY - 10, stage.id + ' river');
        assert.ok(height(terrain, sites.bridge, 0) < creek, stage.id + ' blocked channel');
        assert.ok(height(water, sites.bridge, 19 * sites.uphill) > bridgeY + 12, stage.id + ' falls');
        const shelf = height(water, sites.bridge, 15.4 * sites.uphill) - bridgeY;
        assert.ok(shelf > 4 && shelf < 8, stage.id + ' intermediate pool');
        const spray = root.getObjectByName('pass-spray') as THREE.Mesh;
        assert.equal(spray.geometry.attributes.sprayOpacity.count, spray.geometry.attributes.position.count);
        assert.equal(spray.geometry.attributes.sprayOpacity.normalized, true);
        assert.ok(spray.geometry.index!.count / 3 <= 400);
        for (const layer of scenery.verges!) {
          if (!['hillside-fern', 'hillside-juniper'].includes(layer.mesh.name)) continue;
          const banks = new Set<number>();
          for (let i = 0; i < Math.ceil(layer.count / 2); i++) {
            layer.mesh.getMatrixAt(i, matrix);
            const { lane } = track.project(matrix.elements[12], matrix.elements[14]);
            assert.ok(Math.abs(lane) > track.shoulderEdge + 1);
            banks.add(Math.sign(lane));
          }
          assert.equal(banks.size, 2, stage.id + ' reduced foliage on both sides');
        }
        for (const side of [-1, 0, 1]) {
          const lane = side * track.roadWidth / 2;
          const under = height(deck, sites.bridge, lane);
          assert.ok(under < bridgeY && under > creek, stage.id + ' bridge deck');
          for (let d = sites.tunnel - 35; d <= sites.tunnel + 35; d += 5) {
            const p = track.position(d, lane);
            ray.ray.origin.set(p.x, p.y + .1, p.z);
            ray.ray.direction.set(0, 1, 0);
            const roof = ray.intersectObject(vault)[0]?.distance;
            assert.ok(roof > 6 && roof < 12, stage.id + ' tunnel clearance ' + roof);
            ray.ray.direction.set(0, -1, 0);
          }
        }
        const maps = new Set<THREE.DataTexture>();
        root.traverse(o => {
          if (o instanceof THREE.Mesh && o.material.aoMap) {
            const ao = o.material.aoMap;
            assert.equal(ao.channel, 1);
            assert.equal(o.geometry.attributes.uv1.count, o.geometry.attributes.position.count);
            maps.add(ao);
          }
        });
        assert.equal(maps.size, 1, 'shared shade strip');
        const { data, width, height: rowsAO } = [...maps][0].image;
        const centre = (d: number) => data[Math.floor((d + 130) * rowsAO / (track.length + 230)) * width + width / 2];
        assert.ok(data.byteLength <= 262144);
        assert.ok(centre(sites.tunnel) < 100 && centre(sites.bridge) > 170);
        if (stage.id === 'ridge-descent') {
          assert.ok(root.getObjectByName('hillside-fern'));
          // Away from tunnel and rails, only the projected tree shadows
          // can darken the clean asphalt.
          let shaded = 0;
          for (let d = 30; d < track.length; d += 2) {
            if (Math.abs(d - sites.tunnel) > 55 && centre(d) < 225) shaded++;
          }
          assert.ok(shaded > 10, 'tree shade reaches the road');
        }
        const summit = track.sample(40);
        assert.ok(height(cut, 40, track.boundaryEdge + 7) > summit.y + 3, stage.id);
        const fill = height(cut, 40, -track.boundaryEdge - 11);
        assert.ok(fill < summit.y - 2 && fill > summit.y - 12, stage.id + ' valley slope');
        const valley = height(terrain, 40, -80);
        assert.ok(Number.isFinite(valley) && valley < summit.y - 18, stage.id);
        for (let d = 0; d < track.length; d += 73) {
          const y = track.sample(d).y;
          for (const lane of [-track.roadWidth / 2, 0, track.roadWidth / 2]) {
            assert.ok(height(terrain, d, lane) < y, stage.id + ' terrain above road at ' + d);
            assert.equal(height(cut, d, lane), -Infinity, stage.id);
          }
        }
        const signs = new Set<number>();
        arrow.traverse(o => {
          if (!(o instanceof THREE.InstancedMesh)) return;
          const matrix = new THREE.Matrix4();
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, matrix);
            const p = new THREE.Vector3().setFromMatrixPosition(matrix);
            const local = track.project(p.x, p.z);
            assert.ok(Math.abs(local.lane) > track.boundaryEdge);
            signs.add(Math.sign(local.lane));
            assert.equal(Math.sign(local.lane), Math.sign(track.curvature(local.distance)));
          }
        });
        assert.equal(signs.size, 2, stage.id);
      } finally { disposeObject(root); }
    }
  } finally { globalThis.document = original; }
});
