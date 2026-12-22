import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FREE_MAPS } from '../src/content/free-maps.ts';
import { landscapeStage } from '../src/content/landscapes.ts';
import { getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { terrainOffset } from '../src/simulation/ground.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { hillsideHeight, uphillSide } from '../src/render/downhill-road.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { planSight } from '../src/render/stage-sights.ts';
import { routeEffects } from '../src/render/route-effects.ts';
import { scenicRoute, stageMoods } from '../src/render/stage-moods.ts';
import { disposeObject } from '../src/render/dispose.ts';

const existing = new Set(['akina', 'akagi', 'myogi', 'usui', 'pine', 'gotham', 'monaco', 'bahrain', 'kirisame', 'kelo']);
const additions = FREE_MAPS.filter(s => !existing.has(s.id));

test('every selectable route keeps its own scene in the regular and exploration catalogues', () => {
  assert.deepEqual(Object.keys(stageMoods).sort(), additions.map(s => s.id).sort());
  assert.equal(new Set(Object.values(stageMoods).map(s => s.label)).size, additions.length);
  assert.equal(new Set(Object.values(stageMoods).map(s => s.sky + s.horizon)).size, additions.length);
  for (const map of additions) {
    for (const s of [map, getStage(map.id)]) {
      assert.equal(scenicRoute(landscapeStage(s, 'auto')), s.id);
    }
  }
  assert.equal(scenicRoute(landscapeStage(getStage('valley'), 'desert')), undefined);
});

test('sights fit the nearest road, roof or flight corridor in one small mesh per map', () => {
  const sky = new ScenicSky();
  try {
    for (const { id } of additions) {
      const stage = landscapeStage(getStage(id), 'auto');
      const track = new Track(stage);
      const sites = track.mountainPass ? passSites(track) : undefined;
      // Sample only the ground under candidate sites without loading whole maps.
      function ground(x: number, z: number) {
        const p = track.project(x, z);
        const distance = Math.hypot(p.x - x, p.z - z);
        if (distance > (sites ? 470 : 260)) return NaN;
        return sites ? hillsideHeight(x, z, p.y, distance, Math.sign(p.lane) * uphillSide(p.rx, p.rz), 29)
          : p.y + terrainOffset(x, z, distance);
      }
      const site = planSight(track, stage, ground, sites?.reserved);
      assert.ok(site, id);
      const mesh = site.mesh(sky.material.uniforms);
      try {
        const geometry = mesh.geometry;
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!;
        assert.ok(!box.isEmpty() && Number.isFinite(geometry.boundingSphere?.radius), id);
        assert.ok(geometry.index!.count / 3 < 3300 && !geometry.groups.length, id);
        assert.ok(mesh.position.toArray().every(Number.isFinite), id);
        assert.ok(!mesh.castShadow && !mesh.material.map, id);
        for (const key of ['color', 'movement', 'lamp', 'normal']) {
          assert.equal(geometry.attributes[key].count, geometry.attributes.position.count, id);
        }
        if (stage.venue) {
          assert.ok(box.min.y > 10 && box.max.y <= stage.venue.height, id);
        } else if (stage.flight && !stage.freeRoam) {
          mesh.updateMatrixWorld();
          const p = new THREE.Vector3();
          const positions = geometry.attributes.position;
          for (let i = 0; i < positions.count; i++) {
            p.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
            const nearest = track.project(p.x, p.z);
            const distance = Math.hypot(nearest.x - p.x, nearest.z - p.z);
            assert.ok(distance > stage.flight.radius + 11, id);
            if (id === 'sunset-skyway') assert.ok(distance < 52, id);
          }
        } else if (!stage.freeRoam) {
          const p = track.project(site.x, site.z);
          assert.ok(Math.hypot(p.x - site.x, p.z - site.z) >= track.shoulderEdge + site.radius + 3, id);
          assert.ok(site.reserved(site.x, site.z) && !sites?.reserved(site.x, site.z), id);
        }
      } finally { disposeObject(mesh); }
    }
  } finally { disposeObject(sky); }
});

test('landmark lighting uses sky uniforms, leaves weather in control and anchors spray after relocation', () => {
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const u = sky.material.uniforms;
  const stage = getStage('jade-serpent');
  const track = new Track(stage);
  const mood = stageMoods['jade-serpent'];
  const blocked = track.position(mood.station, mood.offset);
  const site = planSight(track, stage, () => 14, (x, z) => Math.hypot(x - blocked.x, z - blocked.z) < 36)!;
  const mesh = site.mesh(u);
  const effect = routeEffects(new THREE.Group(), stage, u, undefined, site)!;
  try {
    assert.ok(Math.hypot(site.x - blocked.x, site.z - blocked.z) >= 36);
    const matrix = new THREE.Matrix4();
    effect.getMatrixAt(2, matrix);
    assert.ok(Math.abs(matrix.elements[13] - 15.6) < .001);
    assert.ok(Math.abs(Math.hypot(matrix.elements[12] - site.x, matrix.elements[14] - site.z) - 8) < .001);
    assert.equal(effect.name, 'route-spray');
    const program = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
    mesh.material.onBeforeCompile(program, {} as THREE.WebGLRenderer);
    assert.equal(program.uniforms.scenicClock, u.clockTime);
    assert.equal(program.uniforms.stillScenery, u.lightweight);
    assert.equal(program.uniforms.afterDark, u.night);
    assert.match(program.vertexShader, /if \(!stillScenery\)/);
    assert.match(program.fragmentShader, /outgoingLight \+= diffuseColor/);
    sky.update(0, true);
    assert.equal(program.uniforms.stillScenery.value, true);
    for (const { id } of additions) {
      const s = landscapeStage(getStage(id), 'auto');
      if (s.venue) continue;
      const colors = stageMoods[scenicRoute(s)!];
      const palette = sky.configure(s, sun, ambient);
      assert.equal(palette.sky, colors.sky, id);
      assert.equal(palette.horizon, colors.horizon, id);
      assert.equal('#' + sun.color.getHexString(), colors.sun, id);
      assert.equal(u.cover.value, colors.cover, id);
    }
    const night = sky.configure(stage, sun, ambient, { night: true, rain: true });
    assert.notEqual(night.sky, mood.sky);
    assert.equal(u.night.value, true);
    assert.equal(sky.configure(stage, sun, ambient).sky, mood.sky);
  } finally { disposeObject(effect); disposeObject(mesh); disposeObject(sky); }
});
