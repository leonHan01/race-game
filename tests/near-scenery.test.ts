import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { terrainSurface, trailDistance } from '../src/simulation/free-roam.ts';
import { trailX, creekX } from '../src/simulation/mountain.ts';
import { marshTrailX } from '../src/simulation/mud-flats.ts';
import { grassBlades, meadow, freeGrassGround } from '../src/render/meadow.ts';
import { rangeGroves } from '../src/render/range-groves.ts';
import { roadsideCanopy } from '../src/render/vegetation.ts';
import { disposeObject } from '../src/render/dispose.ts';

const prairie = landscapeStage(getStage('open-range'), 'prairie');

test('both crown types have complete atlas coordinates and finite normals on every added spray', () => {
  for (const kind of ['prairie', 'mountains'] as const) {
    const canopy = roadsideCanopy(landscapeStage(getStage('open-range'),kind));
    const {position, color, normal, uv} = canopy.attributes;
    for (const attribute of [position, color, normal, uv]) {
      assert.equal(attribute.count,position.count);
      assert.ok(attribute.array.every(Number.isFinite));
    }
    assert.ok(uv.array.every(n => n >= 0 && n <= 1));
    assert.ok(canopy.index!.array.every(n => n < position.count));
    canopy.dispose();
  }
});

test('arid range has rocky outcrops without deciduous groves', () => {
  const root = new THREE.Group(), land = new THREE.MeshStandardMaterial();
  const stage = landscapeStage(getStage('open-range'),'desert');
  rangeGroves(root,stage,land)(0,0);
  assert.equal(root.getObjectByName('range-crowns'),undefined);
  assert.ok((root.getObjectByName('range-erratics') as THREE.InstancedMesh).count > 0);
  land.dispose();
  disposeObject(root);
});

test('individual grass blades rise from buried roots to lighter tapered tips', () => {
  const grass = grassBlades(7045);
  const {position, color, normal} = grass.attributes;
  const base = new THREE.Vector3(), edge = new THREE.Vector3(), tip = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 7) {
    base.fromBufferAttribute(position,i);
    edge.fromBufferAttribute(position,i+1);
    tip.fromBufferAttribute(position,i+6);
    assert.ok(base.y < 0 && tip.y > .04);
    const width = base.distanceTo(edge);
    base.fromBufferAttribute(position,i+4);
    edge.fromBufferAttribute(position,i+5);
    assert.ok(width > base.distanceTo(edge));
    assert.ok(color.getY(i) < color.getY(i+6));
    assert.ok(Math.abs(tip.fromBufferAttribute(normal,i+6).length() - 1) < 1e-6);
  }
  grass.dispose();
});

const transforms = (mesh: THREE.InstancedMesh) => mesh.instanceMatrix.array.slice(0, 16 * mesh.count);

test('fully faded grass cells defer sampling and reuse their buffers across the fade boundary', () => {
  const root = new THREE.Group();
  let samples = 0;
  const update = meadow(root, prairie, () => { samples++; return 0; })!;
  const cells = root.getObjectByName('meadow')!.children as THREE.InstancedMesh[];
  update(0, 0, false);
  assert.equal(cells.filter(cell => cell.visible).length, 16);
  const initial = samples;
  update(.5, 0, false);
  assert.equal(samples, initial);
  // Move less than a grid step. The next row now enters the shader's 23 m radius.
  update(3, 0, false);
  const entering = cells.find(cell => cell.position.x === 24 && cell.position.z === 0)!;
  assert.ok(entering.visible && entering.count > 0 && samples > initial);
  const version = entering.instanceMatrix.version;
  const full = transforms(entering);
  update(0, 0, false);
  assert.equal(entering.visible, false);
  update(3, 0, false);
  assert.equal(entering.instanceMatrix.version, version);
  assert.deepEqual(transforms(entering), full);
  update(0, 0, true);
  update(3, 0, true);
  assert.ok(entering.count > 0 && entering.count < full.length / 16);
  assert.deepEqual(transforms(entering), full.slice(0, entering.count * 16));
  disposeObject(root);
});

test('grass culling preserves visible roots, overhanging tips and colours after rebasing and turning in place', () => {
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera(60, 16/9, .1, 200);
  const x = 12288, z = -24576;
  root.position.set(-x, 0, -z);
  let samples = 0;
  const update = meadow(root, prairie, (wx, wz, slope) => {
    samples++;
    slope.set(.2, -.1);
    return .2 * (wx - x) - .1 * (wz - z);
  })!;
  const cells = root.getObjectByName('meadow')!.children as THREE.InstancedMesh[];
  const snapshot = () => cells.map(m => ({
    matrices: transforms(m), colors: m.instanceColor!.array.slice(0, m.count * 3),
  }));
  const view = new THREE.Frustum(), projection = new THREE.Matrix4();
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  camera.position.y = 2;
  for (const low of [false, true]) {
    update(x, z, low);
    const full = snapshot(), initial = samples;
    let edges = 0;
    for (const direction of [-1, 1]) {
      camera.lookAt(0, 0, direction * 16);
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      update(x, z, low, view);
      const versions = cells.map(m => m.instanceMatrix.version);
      update(x, z, low, view);
      assert.deepEqual(cells.map(m => m.instanceMatrix.version), versions);
      let drawn = 0, total = 0;
      cells.forEach((mesh, index) => {
        const { matrices, colors } = full[index];
        const tips = mesh.geometry.getAttribute('position');
        const offset = mesh.position.clone().add(root.position);
        let next = 0;
        for (let src = 0; src < matrices.length; src += 16) {
          total++;
          matrix.fromArray(matrices, src);
          point.setFromMatrixPosition(matrix).add(offset);
          const distance = Math.hypot(point.x, point.z);
          const kept = next < mesh.count && mesh.instanceMatrix.array[next * 16 + 12] === matrices[src + 12];
          if (distance < 23 && view.containsPoint(point)) assert.ok(kept);
          else if (distance < 14) {
            for (let k = 6; k < tips.count; k += 7) {
              point.fromBufferAttribute(tips, k).applyMatrix4(matrix).add(offset);
              if (!view.containsPoint(point)) continue;
              assert.ok(kept);
              edges++;
              break;
            }
          }
          if (!kept) continue;
          assert.ok(distance <= 23.051);
          assert.deepEqual(mesh.instanceMatrix.array.slice(next*16, next*16+16), matrices.slice(src, src+16));
          const color = src / 16 * 3;
          assert.deepEqual(mesh.instanceColor!.array.slice(next*3, next*3+3), colors.slice(color, color+3));
          next++;
        }
        assert.equal(next, mesh.count);
        drawn += next;
      });
      assert.ok(drawn > 0 && drawn < total / 2);
    }
    assert.ok(edges > 0);
    update(x, z, low);
    assert.deepEqual(snapshot(), full);
    assert.equal(samples, initial);
  }
  disposeObject(root);
});

test('streamed tufts follow the slope, avoid gravel and retain their roots across detail changes and travel', () => {
  const root = new THREE.Group(), slope = new THREE.Vector2();
  const update = meadow(root, prairie, freeGrassGround(prairie))!;
  const cells = root.getObjectByName('meadow')!.children as THREE.InstancedMesh[];
  update(0,0,false);
  const original = cells.map(transforms);
  assert.ok(original.some(a => a.length > 0));
  cells.forEach((cell,index) => {
    const a = original[index];
    for (let i = 0; i < a.length; i += 16) {
      const x = cell.position.x + a[i+12], z = cell.position.z + a[i+14];
      assert.ok(trailDistance(x,z) >= 12.54);
      assert.ok(Math.abs(terrainSurface(x,z,false,false,slope) - a[i+13]) < .0001);
      assert.ok(Math.abs(a[i+1] - a[i]*slope.x - a[i+2]*slope.y) < .0001);
    }
  });
  update(0,0,true);
  cells.forEach((cell,i) => assert.deepEqual(transforms(cell),original[i].slice(0,cell.count*16)));
  update(1e7,-1e7,false);
  update(0,0,false);
  assert.deepEqual(cells.map(transforms),original);
  disposeObject(root);
});

test('marsh trails, granite roads and the creek are clear of close grass', () => {
  const pass = freeGrassGround(getStage('granite-pass'));
  const marsh = freeGrassGround(getStage('mud-flats'));
  const slope = new THREE.Vector2();
  for (const z of [-210,320,611]) {
    assert.ok(Number.isNaN(pass(trailX(z),z,slope)));
    assert.ok(Number.isNaN(pass(creekX(z),z,slope)));
    assert.ok(Number.isNaN(marsh(marshTrailX(z),z,slope)));
  }
});

test('groves, erratics and their ground shadows stay registered after a long round trip', () => {
  const root = new THREE.Group(), land = new THREE.MeshStandardMaterial();
  const update = rangeGroves(root,prairie,land);
  update(0,0);
  const get = (name: string) => root.getObjectByName('range-' + name) as THREE.InstancedMesh;
  const crowns = get('crowns'), trunks = get('trunks'), rocks = get('erratics');
  assert.equal(crowns.instanceMatrix,trunks.instanceMatrix);
  assert.equal(crowns.count,trunks.count);
  const texture = land.userData.groveShade as THREE.DataTexture;
  const shade = texture.image.data as Uint8Array;
  const original = shade.slice(), trees = transforms(crowns), stones = transforms(rocks);
  for (const [instances,clearance] of [[trees,22],[stones,16]] as const) {
    assert.ok(instances.length > 0);
    for (let i = 0; i < instances.length; i += 16) {
      const x = instances[i+12], z = instances[i+14];
      assert.ok(trailDistance(x,z) >= clearance - .001);
      assert.ok(shade[(Math.floor(x*2)&1023) + (Math.floor(z*2)&1023)*1024] > 0);
    }
  }
  update(-1e7,1e7);
  update(0,0);
  assert.deepEqual(transforms(crowns),trees);
  assert.deepEqual(transforms(rocks),stones);
  assert.deepEqual(shade,original);
  let disposed = false;
  texture.addEventListener('dispose', () => { disposed = true; });
  land.dispose();
  assert.ok(disposed);
  disposeObject(root);
});
