import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FREE_MAPS } from '../src/content/free-maps.ts';
import { getStage } from '../src/content/stages.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { CITIES } from '../src/content/city-maps.ts';
import { Track } from '../src/simulation/track.ts';
import { settings } from '../src/settings.ts';
import { climateFor, routeClimate } from '../src/render/route-climate.ts';
import { RouteLife } from '../src/render/route-life.ts';
import { shapes as S } from '../src/render/route-life-material.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { RallyRenderer } from '../src/render/renderer.ts';
import { disposeObject } from '../src/render/dispose.ts';

test('every course has a bounded, texture-free animated batch with complete assemblies', () => {
  assert.deepEqual(Object.keys(routeClimate).sort(), FREE_MAPS.map(m => m.id).sort());
  const sky = new ScenicSky();
  try {
    for (const map of FREE_MAPS) {
      const track = new Track(getStage(map.id));
      const stage = landscapeStage(track.definition, 'auto');
      const climate = climateFor(stage)!;
      assert.ok(climate, stage.id);
      assert.equal(climateFor(landscapeStage(map, 'auto')), climate);
      const life = new RouteLife(track, stage, climate, sky.material.uniforms);
      try {
        const g = life.geometry;
        assert.ok(life.material.forceSinglePass && !life.castShadow && !life.receiveShadow);
        assert.ok(!g.groups.length && g.index!.count === 36);
        assert.ok(Object.values(life.material.uniforms).every(u => !(u.value instanceof THREE.Texture)));
        assert.equal(life.material.uniforms.clockTime, sky.material.uniforms.clockTime);
        assert.equal(life.material.uniforms.wind, sky.material.uniforms.routeWind);
        const stops = stage.city ? CITIES[stage.city].starts : stage.freeRoam ?
          [{ x: 0, z: 0 }, { x: 75, z: -213 }, { x: 8493, z: -9104 }] :
          Array.from({ length: 11 }, (_, i) => track.position(track.length * i / 10));
        const shapes = new Set<number>();
        const { home, trait } = g.attributes;
        for (const { x, z } of stops) {
          life.update(x, z);
          assert.ok(life.visible && g.instanceCount <= 256, stage.id);
          assert.ok(g.instanceCount * 12 <= 3072);
          let near = Infinity;
          for (let i = 0; i < g.instanceCount; i++) {
            const k = trait.getX(i);
            shapes.add(k);
            const px = home.getX(i), py = home.getY(i), pz = home.getZ(i);
            assert.ok(Number.isFinite(px + py + pz + home.getW(i) + trait.getY(i) + trait.getZ(i)), stage.id);
            if (k < S.SWIFT) near = Math.min(near, Math.hypot(px - x, pz - z));
            if (k === S.MAST || k === S.KITE || k === S.SIGNAL) {
              assert.ok(i + 1 < g.instanceCount);
              assert.equal(home.getX(i + 1), px);
              assert.equal(home.getZ(i + 1), pz);
              if (k !== S.SIGNAL) assert.equal(trait.getX(i + 1), k + 1);
            }
            if (k === S.MAST) {
              const p = track.project(px, pz);
              assert.ok(Math.hypot(p.x - px, p.z - pz) > track.shoulderEdge + 4, stage.id);
            }
            if (stage.venue) assert.ok(py - track.venueBounds!.floor > 16, stage.id);
            if (stage.flight && !stage.freeRoam) assert.ok(py < .3 || py > stage.flight.ceiling, stage.id);
          }
          if (!stage.freeRoam || stage.city) assert.ok(near < (stage.flight ? 220 : 125), stage.id);
        }
        assert.ok(stage.venue ? shapes.has(S.SIGNAL) : [...shapes].some(k => k >= S.SWIFT), stage.id);
      } finally { disposeObject(life); }
    }
  } finally { disposeObject(sky); }
});

test('local groups stay anchored, skip buffer uploads and regenerate deterministically after travelling', () => {
  const sky = new ScenicSky();
  const track = new Track(getStage('open-range'));
  const life = new RouteLife(track, track.definition, climateFor(track.definition)!, sky.material.uniforms);
  try {
    life.update(0, 0);
    const h = life.geometry.getAttribute('home') as THREE.InstancedBufferAttribute;
    const original = h.array.slice(0, life.geometry.instanceCount * 4);
    const version = h.version;
    life.update(14, 9);
    assert.equal(h.version, version);
    life.update(8201, -10812);
    assert.equal(h.version, version + 1);
    assert.notEqual(h.getX(0), original[0]);
    life.update(0, 0);
    assert.deepEqual(h.array.slice(0, life.geometry.instanceCount * 4), original);
  } finally { disposeObject(life); disposeObject(sky); }
});

test('low quality and motion suppression skip lazy allocation, and hiding does not replace buffers', () => {
  const saved = settings.quality;
  const track = new Track(getStage('valley'));
  const sky = new ScenicSky(), root = new THREE.Group();
  const view = Object.assign(Object.create(RallyRenderer.prototype), {
    track, sky, sceneryRoot: root, scenery: {}, camera: new THREE.PerspectiveCamera(), climate: climateFor(track.definition),
  });
  try {
    settings.quality = 'low';
    view.updateRouteLife(true, 0, 0);
    settings.quality = 'standard';
    view.updateRouteLife(false, 0, 0);
    assert.equal(root.children.length, 0);
    view.updateRouteLife(true, 0, 0);
    const batch = view.routeLife;
    assert.ok(batch.visible);
    settings.quality = 'low';
    view.updateRouteLife(true, 0, 0);
    assert.ok(!batch.visible);
    settings.quality = 'standard';
    view.updateRouteLife(true, 0, 0);
    assert.ok(batch.visible && root.children.length === 1 && view.routeLife === batch);
    view.updateRouteLife(false, 0, 0);
    assert.ok(!batch.visible);
  } finally { settings.quality = saved; disposeObject(root); disposeObject(sky); }
});

test('overrides use the selected biome and both axes of the passing cloud shadow follow the sky', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  try {
    const desert = landscapeStage(getStage('maple-descent'), 'desert');
    assert.equal(climateFor(desert)?.verge, 'sand');
    for (const stage of [desert, getStage('akina'), getStage('spa')]) {
      sky.configure(stage, sun, ambient);
      const u = sky.material.uniforms;
      sky.update(0, false);
      const before = sky.cloudLight.value.clone();
      sky.update(37, false);
      const delta = sky.cloudLight.value.clone().sub(before);
      assert.ok(Math.abs(delta.x + 37 * .002 * u.routeWind.value.x) < 1e-6);
      assert.ok(Math.abs(delta.y + 37 * .002 * u.routeWind.value.y) < 1e-6);
      sky.update(0, false);
      assert.ok(sky.cloudLight.value.equals(before));
    }
  } finally { disposeObject(sky); }
});
