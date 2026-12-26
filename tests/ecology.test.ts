import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OFFROAD_STAGES, freeStage } from '../src/content/free-roam.ts';
import { bankDistance, trailOffset } from '../src/simulation/mountain.ts';
import { marshOffset } from '../src/simulation/mud-flats.ts';
import { inClimbPark } from '../src/simulation/climb-trails.ts';
import { trailDistance } from '../src/simulation/free-roam.ts';
import { freeDetails, freeUnderstory } from '../src/render/free-details.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { rockGeometry, understoryMaterial, understoryPatch } from '../src/render/ecology.ts';
import { getStage } from '../src/content/stages.ts';
import { groundCoverFor } from '../src/render/ground-cover.ts';
import { roadsideCanopy, treeTrunk } from '../src/render/vegetation.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import models from '../src/render/generated/ecology.json' with { type: 'json' };

test('weathered Blender exports have usable smooth normals and complete low-detail stone fans', () => {
  const v = new THREE.Vector3(), triangle = new THREE.Triangle();
  for (const key of Object.keys(models) as (keyof typeof models)[]) {
    const g = rockGeometry(key);
    try {
      const { position, normal, color } = g.attributes;
      assert.equal(position.count, color.count);
      assert.ok(color.array.every(Number.isFinite));
      const index = g.index!.array;
      assert.ok(index.length / 3 < 1500);
      for (let i = 0; i < position.count; i++) {
        assert.ok(Math.abs(v.fromBufferAttribute(normal, i).length() - 1) < 1e-5, key);
      }
      for (let i = 0; i < index.length; i += 3) {
        triangle.setFromAttributeAndIndices(position, index[i], index[i+1], index[i+2]);
        assert.ok(triangle.getArea() > 1e-8, key);
      }
      if (key === 'pass_talus') {
        const split = index.length * 3/5;
        assert.equal(split % 3, 0);
        const kept = new Set(index.slice(0, split));
        assert.ok(index.slice(split).every(id => !kept.has(id)));
      }
    } finally { g.dispose(); }
  }
});

test('understory cards share one atlas and release it when a route has no grass', () => {
  for (const tile of [0,1,2,3] as const) {
    const g = understoryPatch(tile);
    assert.ok(g.index!.count <= 42);
    assert.equal(g.attributes.uv.count, g.attributes.position.count);
    assert.ok(g.attributes.uv.array.every(v => v >= 0 && v <= 1));
    const uv = g.attributes.uv;
    const columns = new Set<number>();
    for (let i = 0; i < uv.count; i+=4) {
      columns.add(Math.floor(2*(uv.getX(i)+uv.getX(i+1))));
      assert.equal(uv.getY(i), Math.floor(tile/2)*.5);
    }
    const start = (tile%2)*2;
    assert.ok(columns.has(start) && columns.has(start+1));
    g.dispose();
  }
  const sky = new ScenicSky(), texture = new THREE.Texture();
  const materials = [understoryMaterial(100), understoryMaterial(155)];
  const image = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  let loads = 0, disposals = 0;
  texture.addEventListener('dispose', () => disposals++);
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = url => {
      assert.match(url, /scenery\/understory.png$/);
      loads++;
      return texture;
    };
    sky.bindSurfaces(materials);
    for (const material of materials) {
      const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      assert.match(shader.fragmentShader, /texture2D\(branchAtlas, branchUV\)/);
      assert.equal(material.customProgramCacheKey(), 'understory');
    }
    sky.bindSurfaces([materials[0]]);
    assert.equal(loads,1);
    assert.equal(disposals,0);
    sky.bindSurfaces([]);
    assert.equal(disposals,1);
  } finally {
    THREE.TextureLoader.prototype.load = load;
    globalThis.Image = image;
    materials.forEach(m => m.dispose());
    disposeObject(sky);
  }
});

test('overlapping free-roam cells match a fresh window after travelling across a boundary', () => {
  for (const stage of [...OFFROAD_STAGES, freeStage(false), freeStage(true)]) {
    const root = new THREE.Group();
    const details = freeDetails(root, stage);
    const grass = stage.flight ? undefined : freeUnderstory(root, stage);
    const sample = (x: number, z: number, low: boolean) => {
      details(x, z, low);
      grass?.(x, z, low);
      return root.children.map(child => {
        const mesh = child as THREE.InstancedMesh;
        return [mesh.position.toArray(), mesh.instanceMatrix.array.slice(0, mesh.count * 16),
          mesh.count ? mesh.instanceColor!.array.slice(0, mesh.count * 3) : null];
      });
    };
    try {
      for (const low of [false, true]) {
        sample(-1, -1, low);
        const across = sample(1, -1, low);
        const diagonal = sample(-1, 1, low);
        sample(1e7, -1e7, low);
        assert.deepEqual(sample(1, -1, low), across);
        sample(-1e7, 1e7, low);
        assert.deepEqual(sample(-1, 1, low), diagonal);
      }
    } finally { disposeObject(root); }
  }
});

test('grass ribbons leave off-road lanes and creek banks open and restore their density after recycling', () => {
  const matrix = new THREE.Matrix4();
  for (const stage of [...OFFROAD_STAGES, freeStage(false)]) {
    const root = new THREE.Group(), update = freeUnderstory(root,stage);
    const mesh = root.getObjectByName('trail-grass') as THREE.InstancedMesh;
    try {
      update(0,-32,false);
      const count = mesh.count;
      const initial = mesh.instanceMatrix.array.slice(0,16*count);
      assert.ok(count > 300 && count <= mesh.instanceMatrix.count);
      for (let i = 0; i < count; i++) {
        mesh.getMatrixAt(i,matrix);
        const x = mesh.position.x + matrix.elements[12], z = mesh.position.z + matrix.elements[14];
        if (stage.offroad) assert.ok(!inClimbPark(x,z));
        if (stage.offroad === 'granite') assert.ok(trailOffset(x,z) > 5.64 && bankDistance(x,z) > 1.54);
        else if (stage.offroad === 'mud') assert.ok(Math.abs(marshOffset(x,z)) > 7.29);
        else assert.ok(trailDistance(x,z) > 12.49);
      }
      update(0,-32,true);
      assert.ok(mesh.count > 0 && mesh.count < count);
      update(12200,3500,false);
      update(0,-32,false);
      assert.deepEqual(mesh.instanceMatrix.array.slice(0,mesh.count*16),initial);
    } finally { disposeObject(root); }
  }
});

test('tree atlas UVs stay in bounds and the Blender trunks extend below the roots', () => {
  for (const id of ['kirisame','alpine']) {
    const canopy = roadsideCanopy(getStage(id));
    const wood = treeTrunk(10,id === 'kirisame',false);
    wood.computeBoundingBox();
    assert.ok(wood.boundingBox!.min.y < 0 && wood.boundingBox!.max.y > 4);
    assert.equal(canopy.attributes.uv.count,canopy.attributes.position.count);
    assert.ok(canopy.attributes.uv.array.every(v => v >= 0 && v <= 1));
    for (const g of [wood,canopy]) {
      assert.ok(g.attributes.normal.array.every(Number.isFinite));
      assert.equal(g.attributes.color.count,g.attributes.position.count);
      g.dispose();
    }
  }
});

test('bedding uses a single shared tile for different climates and releases it on leaving the ground', () => {
  const sky = new ScenicSky(), texture = new THREE.Texture();
  const image = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const stages = [getStage('kirisame'),getStage('crescent-dunes'),getStage('alpine'), ...OFFROAD_STAGES];
  const materials = stages.map(stage => {
    const m = new THREE.MeshLambertMaterial({name:'landscape'});
    m.userData.bedding = groundCoverFor(stage);
    return m;
  });
  let loads = 0, disposals = 0;
  texture.addEventListener('dispose',() => disposals++);
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = url => {
      assert.match(url,/scenery\/forest-floor.png$/);
      loads++;
      return texture;
    };
    assert.deepEqual(materials.map(m => m.userData.bedding),['autumn','sand','snow','woods','marsh']);
    sky.bindSurfaces(materials);
    for (const material of materials) {
      const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader,{} as THREE.WebGLRenderer);
      assert.equal(shader.uniforms.bedding.value,texture);
      assert.equal(shader.fragmentShader.match(/texture2D\(bedding,/g)?.length,1);
      assert.doesNotMatch(shader.fragmentShader,/roadSection/);
    }
    assert.equal(loads,1);
    sky.bindSurfaces([]);
    assert.equal(disposals,1);
  } finally {
    THREE.TextureLoader.prototype.load = load;
    globalThis.Image = image;
    materials.forEach(m => m.dispose());
    disposeObject(sky);
  }
});
