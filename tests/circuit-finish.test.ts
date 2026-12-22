import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage, STAGES } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { FINISH_COAST_SECONDS, type Race } from '../src/simulation/race.ts';
import { nightFinishTime } from '../src/circuit-finish.ts';
import { FINISH_FOV } from '../src/render/circuit-finish.ts';
import { buildGrandstands } from '../src/render/grandstands.ts';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { RallyAudio } from '../src/audio.ts';
import { settings } from '../src/settings.ts';

function crossed() {
  return { track: new Track(getStage('monza')), phase: 'finished', splits: [{}, {}, {}],
    checkpointCount: 3, finishCoastRemaining: FINISH_COAST_SECONDS } as unknown as Race;
}

test('night finish clock requires a completed player run on a grandstand circuit', () => {
  const race = crossed();
  assert.equal(nightFinishTime(race, false), undefined);
  assert.equal(nightFinishTime(race, true), 0);
  race.finishCoastRemaining -= .75;
  assert.equal(nightFinishTime(race, true), .75);
  for (const change of [{ phase: 'racing' }, { phase: 'countdown' }, { splits: [] }, { spectating: true },
    { isFree: true }, { crashed: true }, { track: new Track(getStage('pine')) }]) {
    assert.equal(nightFinishTime({ ...race, ...change } as Race, true), undefined);
  }
});

test('finish cameras include all six bursts, with paper and trails on the same clock in both quality modes', () => {
  for (const stage of STAGES.filter(stage => stage.grandstands)) {
    const root = new THREE.Group(), track = new Track(stage);
    const { finale } = buildGrandstands(root, track)!;
    try {
      new SceneryChunks(root);
      const show = root.getObjectByName('night-finish')!;
      assert.equal(show.visible, false);
      const sparks = show.getObjectByName('finish-fireworks') as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
      assert.equal(sparks.material.uniforms.seconds, finale.time);
      const { position, timing } = sparks.geometry.attributes;
      for (const low of [true, false]) {
        finale.update(.56, low);
        assert.equal(show.visible, true);
        assert.equal(finale.time.value, .56);
        assert.equal(sparks.geometry.drawRange.count, position.count * (low ? .5 : 1));
        const bursts = new Map<number, THREE.Vector3>();
        for (let i = 0; i < sparks.geometry.drawRange.count; i++) {
          if (!bursts.has(timing.getX(i))) bursts.set(timing.getX(i), sparks.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i)));
        }
        assert.equal(bursts.size, 6);
        for (const aspect of [16/9, 9/16]) for (const lane of [-10, 0, 10]) {
          const camera = new THREE.PerspectiveCamera(FINISH_FOV, aspect, .1, 800), look = new THREE.Vector3();
          finale.frame(camera.position, look, lane);
          camera.lookAt(look);
          camera.updateMatrixWorld();
          for (const centre of bursts.values()) {
            const ndc = centre.clone().project(camera);
            assert.ok(Math.abs(ndc.x) < 1 && ndc.y > 0 && ndc.y < 1 && ndc.z < 1, stage.id);
          }
        }
        for (const name of ['finish-streamers', 'finish-confetti']) {
          const paper = show.getObjectByName(name) as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
          assert.equal(paper.count, paper.instanceMatrix.count * (low ? .5 : 1));
          const shader = { ...THREE.ShaderLib.basic, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
          paper.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
          assert.equal(shader.uniforms.finishSeconds, finale.time);
          assert.match(shader.vertexShader, /#define FINISH_PAPER 1/);
        }
      }
      finale.update(FINISH_COAST_SECONDS, false);
      assert.equal(show.visible, false);
      finale.update(undefined, false);
      assert.equal(finale.time.value, -1);
    } finally { disposeObject(root); }
  }
});

test('finish cheer fades the motor, schedules voices only once and respects mute and reset', () => {
  const param = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; },
    setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = { connect: (next: unknown) => next, disconnect() {} };
  const gain = () => ({ ...node, gain: param() });
  const master = gain(), engineGain = gain(), noiseGain = gain();
  let starts = 0, cancelled = 0;
  const context = {
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => ({ ...node, playbackRate: param(), start() {}, stop() {} }),
    currentTime: 0, createGain: gain, createBiquadFilter: () => ({ ...node, frequency: param(), Q: param() }),
    createStereoPanner: () => ({ ...node, pan: param() }), createDelay: () => ({ ...node, delayTime: param() }),
    createOscillator: () => ({ ...node, frequency: param(), start() { starts++; }, stop(t?: number) { if (t === undefined) cancelled++; } }),
  };
  const audio = new RallyAudio(), race = crossed();
  Object.assign(audio, { context, master, engineGain, noiseGain, roadNoise: node });
  const { night, sound } = settings;
  try {
    settings.sound = true;
    settings.night = false;
    audio.update(race);
    assert.equal(master.gain.value, 0);
    settings.night = true;
    engineGain.gain.value = 1;
    audio.update(race);
    assert.equal(engineGain.gain.value, 0);
    assert.ok(master.gain.value > 0 && starts > 0);
    const voices = starts;
    race.finishCoastRemaining -= .2;
    audio.update(race);
    assert.equal(starts, voices);
    settings.sound = false;
    audio.update(race);
    assert.equal(cancelled, voices);
    assert.equal(master.gain.value, 0);
    settings.sound = true;
    race.finishCoastRemaining = 0;
    audio.update(race);
    assert.equal(master.gain.value, 0);
  } finally { Object.assign(settings, { night, sound }); }
});
