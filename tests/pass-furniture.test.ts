import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DOWNHILL_STAGES } from '../src/content/stages.ts';
import { Track, SECTORS } from '../src/simulation/track';
import { passSites } from '../src/render/mountain-pass';
import { buildPassSigns, beamSection } from '../src/render/pass-furniture';
import { buildTrackBarriers } from '../src/render/track-barriers';
import { SceneryChunks } from '../src/render/scenery-chunks';
import { disposeObject } from '../src/render/dispose';

test('mountain rail splices meet the posts and share one linear detail texture', () => {
  const root = new THREE.Group(), track = new Track(DOWNHILL_STAGES[0]);
  const original = globalThis.Image, load = THREE.TextureLoader.prototype.load;
  const tile = new THREE.Texture();
  let loads = 0, disposals = 0;
  let finish = () => {};
  tile.addEventListener('dispose', () => disposals++);
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done) => {
      assert.match(url, /scenery\/guardrail\.png$/);
      loads++;
      finish = () => done?.(tile);
      return tile;
    };
    buildTrackBarriers(root, track);
    const beam = root.getObjectByName('track-guardrails') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    const posts = root.getObjectByName('track-guardrail-posts') as THREE.InstancedMesh;
    const { position, uv } = beam.geometry.attributes;
    const matrix = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Vector3();
    assert.equal(position.count, posts.count * beamSection.length);
    assert.ok(posts.geometry.index!.count / 3 <= 40);
    const crest = beamSection.findIndex(([x]) => x === 0);
    for (let i = 0; i < posts.count; i++) {
      const row = Math.floor(i / 2);
      const index = (row + (i % 2) * posts.count / 2) * beamSection.length + crest;
      assert.equal(uv.getX(index), row + .5);
      posts.getMatrixAt(i, matrix);
      p.setFromMatrixPosition(matrix);
      q.fromBufferAttribute(position, index);
      q.y -= beamSection[crest][1];
      assert.ok(q.distanceTo(p) < .001);
    }
    assert.equal(loads, 1);
    assert.equal(tile.colorSpace, THREE.NoColorSpace);
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    beam.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    assert.equal(shader.uniforms.panelReady.value, false);
    finish();
    assert.equal(shader.uniforms.panelReady.value, true);
  } finally {
    globalThis.Image = original;
    THREE.TextureLoader.prototype.load = load;
    disposeObject(root);
  }
  assert.equal(disposals, 1);
});

test('mountain signs face arriving riders, clear the rails and retain every bend through spatial splitting', () => {
  for (const stage of DOWNHILL_STAGES) {
    const track = new Track(stage), root = new THREE.Group(), sites = passSites(track);
    try {
      buildPassSigns(root, track, sites);
      const panels = root.getObjectByName('pass-boards') as THREE.Mesh;
      const positions = panels.geometry.attributes.position;
      const p = new THREE.Vector3();
      assert.ok(sites.warnings.length > 0);
      for (const { start, side } of sites.warnings) {
        assert.equal(Math.sign(track.curvature(start)), side);
        assert.ok(Math.abs(start - 80 - sites.bridge) >= 25);
        assert.ok(Math.abs(start - 80 - sites.tunnel) >= 42);
      }
      const sectors = new Set<number>();
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i);
        const { lane, distance } = track.project(p.x, p.z);
        assert.ok(Math.abs(lane) > track.boundaryEdge, stage.id);
        const sector = Math.round(distance * SECTORS / track.length);
        if (Math.abs(distance - sector * track.length / SECTORS) < 1) sectors.add(sector * Math.sign(lane));
      }
      assert.equal(sectors.size, 2 * (SECTORS - 1));
      new SceneryChunks(root);
      const matrix = new THREE.Matrix4(), forward = new THREE.Vector3();
      let count = 0;
      root.getObjectByName('downhill-chevrons')!.traverse(o => {
        if (!(o instanceof THREE.InstancedMesh)) return;
        for (let i = 0; i < o.count; i++) {
          count++;
          o.getMatrixAt(i, matrix);
          p.setFromMatrixPosition(matrix);
          const { distance } = track.project(p.x, p.z);
          const eye = track.sample(distance - 28);
          forward.set(0, 0, 1).transformDirection(matrix);
          assert.ok(forward.dot(new THREE.Vector3(eye.x - p.x, 0, eye.z - p.z).normalize()) > .99);
        }
      });
      assert.equal(count, sites.chevrons.length);
    } finally { disposeObject(root); }
  }
});
