import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAGES, getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { buildCircuitFurniture } from '../src/render/circuit-furniture.ts';
import { buildGrandstands } from '../src/render/grandstands.ts';
import { buildVelocityMap } from '../src/render/velocity-maps.ts';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { ribbonGeometry } from '../src/render/road.ts';
import { wheelWear } from '../src/render/road-surface.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { CircuitAudio } from '../src/circuit-audio.ts';
import { crowdSound } from '../src/crowd-sound.ts';

const circuits = STAGES.filter(stage => stage.grandstands);

test('circuit bridges show five pairs in sequence and boards match each circuit', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const labels: string[] = [];
  const context = { fillRect() {}, fillText(label: string) { labels.push(label); } };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => ({ getContext: () => context }),
  } });
  try {
    for (const stage of circuits) {
      labels.length = 0;
      const track = new Track(stage), root = new THREE.Group();
      try {
        const stands = buildGrandstands(root, track)!;
        buildVelocityMap(root, track, () => 23, stands.reserved);
        const lights = buildCircuitFurniture(root, track);
        assert.ok(labels.includes(stage.english));
        assert.ok(['150', '100', '50', 'S1', 'S2', 'S3', 'S4'].every(label => labels.includes(label)));
        for (const name of ['catch-fencing', 'grandstand-flags', 'start-finish-line', stage.id + '-box']) {
          assert.ok(root.getObjectByName(name), stage.id + ' ' + name);
        }
        const signs = root.getObjectByName('circuit-signs') as THREE.Mesh;
        const pos = signs.geometry.attributes.position, uv = signs.geometry.attributes.uv;
        let braking = 0;
        for (let i = 0; i < pos.count; i += 4) {
          if (uv.getY(i) !== .25) continue;
          const q = track.project((pos.getX(i) + pos.getX(i+1))/2, (pos.getZ(i) + pos.getZ(i+1))/2);
          const [turn, side] = stage.grandstands!.braking[Math.floor(braking / 3)];
          assert.equal(Math.sign(q.lane), side);
          assert.ok(Math.abs(turn - q.distance - (150 - 50 * (braking % 3))) < 1, stage.id);
          braking++;
        }
        assert.equal(braking, stage.grandstands!.braking.length * 3);
        new SceneryChunks(root);
        const bulbs = root.getObjectByName('grid-lights') as THREE.InstancedMesh;
        for (const [seconds, pairs] of [[3.6,0],[2.9,1],[2.3,2],[1.7,3],[1.1,4],[.5,5],[0,0],[3.6,0]]) {
          lights(seconds);
          for (let i = 0; i < 10; i++) assert.equal(bulbs.instanceColor!.getX(i) > .8, i < pairs * 2);
        }
      } finally { disposeObject(root); }
    }
  } finally {
    if (original) Object.defineProperty(globalThis, 'document', original);
    else Reflect.deleteProperty(globalThis, 'document');
  }
});

test('brake marks follow the outside approach and join cleanly at the timing line', () => {
  for (const stage of circuits) {
    const track = new Track(stage), half = stage.roadWidth / 2;
    const road = ribbonGeometry(track, [-half, half], .04);
    try {
      wheelWear(track, road);
      const line = road.attributes.raceLine;
      assert.deepEqual(line.array.slice(0,6), line.array.slice(-6));
      assert.ok(line.array.every(Number.isFinite));
      for (const [turn, side] of stage.grandstands!.braking) {
        const i = 2 * Math.round((turn - 40) / track.roadStep);
        assert.ok(line.getX(i) * side > half * .5 && line.getY(i) > .95);
      }
    } finally { road.dispose(); }
  }
});

test('the grandstand mix follows the listener, fades away, and disconnects only its own taps', () => {
  const param = () => ({ value: 0, setTargetAtTime(value: number) { this.value = value; } });
  const gains: ReturnType<typeof param>[] = [], pan = param(), detached: unknown[] = [];
  const node = { connect: (next: unknown) => next, disconnect: (target: unknown) => detached.push(target) };
  let playing = false;
  const applause = { ...node, playbackRate: param(), start() { playing = true; }, stop() { playing = false; } };
  const context = {
    createBufferSource: () => applause,
    createBuffer(channels: number, length: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (i: number) => data[i] };
    },
    currentTime: 1, createGain() { const gain = param(); gains.push(gain); return { ...node, gain }; },
    createBiquadFilter: () => ({ ...node, frequency: param(), Q: param() }),
    createStereoPanner: () => ({ ...node, pan }), createDelay: () => ({ ...node, delayTime: param() }),
  } as unknown as AudioContext;
  const track = new Track(getStage('fuji'));
  const audio = new CircuitAudio(track, context, node as unknown as AudioNode, node as unknown as GainNode, node as unknown as AudioNode);
  assert.ok(playing);
  const bed = crowdSound(context);
  assert.equal(bed, crowdSound(context));
  const left = bed.getChannelData(0), right = bed.getChannelData(1);
  assert.ok(left.every(x => Math.abs(x) < .5) && right.every(x => Math.abs(x) < .5));
  assert.ok(left.some((x,i) => Math.abs(x - right[i]) > .03));
  audio.update(track.position(1100), 0, undefined, 0, false);
  const quiet = gains[0].value, slow = applause.playbackRate.value;
  audio.update(track.position(1100), 0, undefined, 60, false);
  assert.ok(gains[0].value > quiet && applause.playbackRate.value > slow);
  assert.ok(pan.value < 0 && gains.every(g => g.value > 0));
  audio.update(track.position(600), 0, undefined, 60, false);
  assert.ok(gains.every(g => g.value === 0));
  audio.update(track.position(0), 0, undefined, 0, true);
  assert.ok(gains.every(g => g.value > 0));
  audio.silence();
  assert.ok(gains.every(g => g.value === 0));
  audio.dispose();
  assert.ok(!playing);
  assert.equal(detached.filter(Boolean).length, 4);
});
