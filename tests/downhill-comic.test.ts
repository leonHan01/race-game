import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DownhillComic } from '../src/render/downhill-comic.ts';
import { DownhillWind } from '../src/render/downhill-wind.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { comicAction } from '../src/ui/longboard-ui.ts';
import type { Race } from '../src/simulation/race.ts';

// Exercise the material hooks on Three's shader source without a WebGL context.
test('comic ink handles shared rider materials once, preserves decals and restores prior hooks', () => {
  const comic = new DownhillComic();
  const player = new THREE.Group(), rivals = new THREE.Group();
  const kit = new THREE.MeshStandardMaterial({ vertexColors: true });
  const other = new THREE.MeshStandardMaterial();
  const glass = new THREE.MeshStandardMaterial({ transparent: true });
  const geometry = new THREE.BufferGeometry();
  const previous = kit.onBeforeCompile = shader => { shader.fragmentShader += '\n// previous hook'; };
  const key = kit.customProgramCacheKey();
  player.add(new THREE.Mesh(geometry, kit), new THREE.Mesh(geometry, kit), new THREE.Mesh(geometry, glass));
  rivals.add(new THREE.Mesh(geometry, other));
  const version = kit.version, glassVersion = glass.version;
  comic.bindRiders(player, rivals);
  comic.bindRiders(player, rivals);
  assert.equal(kit.version, version + 1);
  assert.equal(glass.version, glassVersion);
  assert.match(other.customProgramCacheKey(), /-downhill-cel$/);
  const source = { fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  kit.onBeforeCompile(source as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);
  assert.match(source.fragmentShader, /previous hook/);
  assert.match(source.fragmentShader, /#include <map_fragment>/);
  assert.match(source.fragmentShader, /#include <color_fragment>/);
  assert.match(source.fragmentShader, /gl_FragColor\.a = 0\.;/);
  assert.equal(source.fragmentShader.match(/vec3 cel =/g)?.length, 1);
  comic.bindRiders(player);
  assert.doesNotMatch(other.customProgramCacheKey(), /-downhill-cel$/);
  comic.dispose();
  assert.equal(kit.onBeforeCompile, previous);
  assert.equal(kit.customProgramCacheKey(), key);
  geometry.dispose(); kit.dispose(); glass.dispose(); other.dispose();
});

test('manga reconstructs camera distances and prints speed lines once above the haze', () => {
  const comic = new DownhillComic(), scene = new THREE.Scene(), wind = new DownhillWind();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, .12, 6500);
  scene.add(wind);
  wind.update(60, .4, .016, 16 / 9, false, true);
  const draws: string[] = [];
  let strength = 0;
  const renderer = {
    autoClear: true,
    getDrawingBufferSize: (out: THREE.Vector2) => out.set(1280, 720),
    getPixelRatio: () => 1,
    setRenderTarget() {},
    render(object: THREE.Scene | THREE.Mesh) {
      if (object instanceof THREE.Scene) {
        draws.push(wind.visible ? 'scene+wind' : 'scene');
      } else if (object === wind) {
        assert.equal(wind.visible, true);
        assert.equal(renderer.autoClear, false);
        draws.push('wind');
      } else {
        draws.push('page');
        const u = (object.material as THREE.ShaderMaterial).uniforms;
        strength = u.hazeStrength.value;
        const { x, y } = u.inverseClip.value;
        for (const distance of [5, 32, 112, 340, 760]) {
          const z = new THREE.Vector3(0, 0, -distance).project(camera).z;
          const recovered = 1 / THREE.MathUtils.lerp(y, x, (1 - z) / 2);
          assert.ok(Math.abs(recovered - distance) < 1e-6);
        }
      }
    },
  };
  const paint = (rain: boolean, night: boolean, style: 'manga' | 'comic' = 'manga') => {
    draws.length = 0;
    comic.render(renderer as unknown as THREE.WebGLRenderer, scene, camera, false, style, { rain, night }, wind);
    assert.deepEqual(draws, style === 'manga' ? ['scene', 'page', 'wind'] : ['scene+wind', 'page']);
    assert.ok(renderer.autoClear && wind.visible);
    return strength;
  };
  try {
    const day = paint(false, false);
    camera.near = .3; camera.far = 2500; camera.updateProjectionMatrix();
    assert.ok(day > 0 && day < 1);
    assert.ok(paint(true, false) < day);
    assert.ok(paint(false, true) < day);
    paint(false, false, 'comic');
  } finally { comic.dispose(); disposeObject(scene); }
});

test('comic lettering follows a trick and stays out of spectator and warning views', () => {
  const race = {
    mode: 'downhill', phase: 'racing', longboard: { switching: false },
    handbrake: true, driftIntensity: .1,
  } as Race;
  assert.equal(comicAction(race), '');
  const cue = (changes: object) => comicAction({ ...race, ...changes } as Race);
  assert.equal(cue({ driftIntensity: .6 }), 'slide');
  assert.equal(cue({ longboard: { switching: true }, driftIntensity: .9 }), 'switch');
  assert.equal(cue({ boosting: true }), 'boost');
  assert.equal(cue({ mode: 'mtb', airborne: true, boosting: true }), 'switch');
  assert.equal(cue({ mode: 'mtb', boosting: true }), 'boost');
  assert.equal(cue({ mode: 'mtb', driftIntensity: .3 }), 'slide');
  assert.equal(cue({ mode: 'mtb', airborne: true, wrongWay: true }), '');
  for (const state of [{ phase: 'paused' }, { spectating: true }, { wrongWay: true }, { missedCheckpoint: true },
    { mode: 'classic' }, { downhillTraffic: { fall: {} } }]) {
    assert.equal(cue({ boosting: true, ...state }), '');
  }
});
