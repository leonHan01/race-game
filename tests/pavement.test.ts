import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DOWNHILL_STAGES } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { roadShade } from '../src/render/road-shade.ts';
import { buildPavement } from '../src/render/pavement.ts';
import banks from '../src/render/generated/banks.json';

test('mountain pavement meets both banks, with studs in the centre gap and drains off the riding surface', () => {
  for (const stage of DOWNHILL_STAGES) {
    const track = new Track(stage), root = new THREE.Group();
    const half = track.roadWidth / 2, sites = passSites(track);
    try {
      buildPavement(root, track, sites, roadShade(track, sites));
      const [road, shoulders, fittings] = ['rally-road', 'pass-shoulders', 'pass-fittings'].map(name =>
        (root.getObjectByName(name) as THREE.Mesh).geometry);
      const rows = Math.ceil((track.length + 230) / banks.pitch);
      assert.equal(road.attributes.wheelWear.count, 2 * (rows + 1));
      assert.ok(road.attributes.wheelWear.array.every(Number.isFinite));
      const a = new THREE.Vector3(), b = new THREE.Vector3();
      for (let i = 0; i <= rows; i++) {
        const d = -130 + (track.length + 230) * i / rows;
        for (const side of [0, 1]) {
          const start = 2 * (side * (rows + 1) + i);
          a.fromBufferAttribute(road.attributes.position, 2 * i + side);
          b.fromBufferAttribute(shoulders.attributes.position, start + 1 - side);
          assert.ok(a.equals(b), stage.id + ' asphalt seam');
          a.fromBufferAttribute(shoulders.attributes.position, start + side);
          const p = track.position(d, (side ? 1 : -1) * track.shoulderEdge);
          assert.ok(a.distanceTo(b.set(p.x, p.y - .07, p.z)) < .001, stage.id + ' outer seam');
        }
      }
      const { uv, position } = fittings.attributes;
      let studs = 0, drains = 0;
      for (let i = 0; i < uv.count; i++) {
        const lane = uv.getX(i) * 5, d = uv.getY(i) * 5;
        const lateral = Math.abs(lane);
        const drain = lateral > half;
        if (drain) {
          drains++;
          assert.ok(lateral > half + .39 && lateral < half + .95 && Math.abs(d - sites.bridge) > 20);
        } else {
          studs++;
          assert.ok(lateral < .07);
        }
        const y = track.sample(d).y + .04 - Math.max(0, lateral - half) * .11 / (track.shoulderEdge - half);
        assert.ok(Math.abs(position.getY(i) - y) < .036, stage.id + ' fitting height');
      }
      assert.ok(studs > 0 && drains > 0);
      assert.ok(fittings.index!.count / 3 < rows * 10);
    } finally { disposeObject(root); }
  }
});

test('mountain pavement shares one tile, retains ambient shading and paints lines even before the texture loads', () => {
  const root = new THREE.Group(), track = new Track(DOWNHILL_STAGES[0]), sites = passSites(track);
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const tile = new THREE.Texture();
  let loads = 0, disposals = 0;
  let finish = () => {};
  tile.addEventListener('dispose', () => disposals++);
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      assert.match(url, /scenery\/pavement\.png$/);
      loads++;
      finish = () => done?.(tile);
      return tile;
    };
    buildPavement(root, track, sites, roadShade(track, sites));
    const shaders = ['rally-road', 'pass-shoulders'].map(name => {
      const mat = (root.getObjectByName(name) as THREE.Mesh).material as THREE.MeshStandardMaterial;
      assert.equal(mat.map, tile);
      assert.equal(mat.aoMap?.channel, 1);
      const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      assert.match(shader.fragmentShader, /directDiffuse \*= ambientOcclusion/);
      assert.equal(shader.uniforms.pavementReady.value, false);
      assert.equal(shader.uniforms.halfRoad.value, track.roadWidth / 2);
      return shader;
    });
    assert.match(shaders[0].fragmentShader, /if \(!pavementReady\)[\s\S]*float yellow/);
    assert.doesNotMatch(shaders[1].fragmentShader, /wheelWear|wear\.|float yellow/);
    assert.equal(loads, 1);
    finish();
    assert.ok(shaders.every(shader => shader.uniforms.pavementReady.value));
  } finally {
    globalThis.Image = original;
    THREE.TextureLoader.prototype.load = load;
    disposeObject(root);
  }
  assert.equal(disposals, 1);
});
