import test from 'node:test';
import { railFootprint } from '../src/simulation/track-collision.ts';
import { getAircraft } from '../src/content/aircraft.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { RallyRenderer } from '../src/render/renderer.ts';
import { WheelTravel } from '../src/render/wheel-travel.ts';
import { RouteArrowColors } from '../src/render/route-arrows.ts';
import { DustTrail, type HelmetPlumes } from '../src/render/dust-trail.ts';
import { FINISH_COAST_SECONDS, Race, idleControls } from '../src/simulation/race.ts';
import { vehicleBody } from '../src/simulation/vehicle-collision.ts';
import { Track } from '../src/simulation/track.ts';
import { settings } from '../src/settings.ts';
import { capturePose, RaceTimeline } from '../src/presentation.ts';
import { DOWNHILL_STAGE, MTB_STAGE, STAGES, getStage } from '../src/content/stages.ts';
import { DownhillWind } from '../src/render/downhill-wind.ts';
import { FreeCamera, idleCameraControls } from '../src/render/free-camera.ts';
import { FlightCue, FlightView } from '../src/render/flight-view.ts';
import { SprintView } from '../src/render/sprint-view.ts';
import { ExhaustFlames } from '../src/render/exhaust-flames.ts';
import { SceneryChunks } from '../src/render/scenery-chunks.ts';
import { ribbon } from '../src/render/road.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { FighterJet } from '../src/render/fighter-jet.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { MountainBike } from '../src/render/mountain-bike.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { Motorcycle } from '../src/render/motorcycle.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { DEFAULT_CAR, LONGBOARD, MTB, VEHICLES, getVehicle, roadSpec, vehicleClearance } from '../src/content/vehicles.ts';
import { finishTricks } from '../src/simulation/longboard-motion.ts';
import { flightBank } from '../src/simulation/flight.ts';

// Exercise the production scene/camera update with GPU submission and assets omitted.
// No browser, canvas, WebGL context, or game server is created.
function cameraHarness(track: Track, race?: Race): RallyRenderer {
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#b7b9a7', 140, 800);
  return Object.assign(Object.create(RallyRenderer.prototype), {
    track, contextAvailable: true, spectatorOccluders: [], freeCamera: new FreeCamera(),
    wheelTravel: new WheelTravel(), routeArrows: new THREE.Vector4(), routeColors: new RouteArrowColors(),
    weather: { night: false, rain: false },
    scene, scenery: { treeCount: 0, chunks: new SceneryChunks(scene) },
    camera: new THREE.PerspectiveCamera(64, 1, 0.12, 6500),
    sprintView: new SprintView(), flightView: new FlightView(), flightCue: new FlightCue(),
    car: track.definition.flight ? new FighterJet(getVehicle('falcon')) : {
      vehicle: race?.vehicle ?? getVehicle(DEFAULT_CAR), group: new THREE.Group(), update() {}, setLivery() {},
    },
    rivals: { group: new THREE.Group(), lineup: race?.opponents.cars, update() {} },
    rearLeft: new THREE.Vector3(), rearRight: new THREE.Vector3(),
    targetPosition: new THREE.Vector3(), targetLook: new THREE.Vector3(),
    sky: { position: new THREE.Vector3(), material: { uniforms: { manga: { value: false } } }, update() {} },
    skidMarks: { update() {} }, dust: { update() {}, reset() {} },
    renderer: { render() {} },
  });
}

test('road effects are reused on land, released in flight and recreated on return', () => {
  const land = new Track(), flight = new Track(getStage('cloud-gates'));
  const view = Object.assign(Object.create(RallyRenderer.prototype), { scene: new THREE.Scene(), track: flight });
  try {
    view.syncStageEffects();
    assert.equal(view.scene.children.length, 0);
    view.track = land; view.syncStageEffects();
    const old = view.dust;
    assert.equal(view.scene.children.length, 4);
    let geometry = 0, texture = 0;
    for (const mesh of view.scene.children) mesh.geometry.addEventListener('dispose', () => geometry++);
    old.mesh.material.map.addEventListener('dispose', () => texture++);
    view.syncStageEffects();
    assert.equal(old, view.dust);
    view.track = flight; view.syncStageEffects(); view.syncStageEffects();
    assert.equal(view.scene.children.length, 0);
    assert.equal(view.dust, undefined); assert.equal(view.skidMarks, undefined);
    assert.equal(geometry, 4); assert.equal(texture, 1);
    view.track = land; view.syncStageEffects();
    assert.notEqual(old, view.dust);
    assert.equal(view.scene.children.length, 4);
    assert.ok(view.scene.children.every((m: THREE.Mesh) => !m.visible));
  } finally { disposeObject(view.scene); }
});

test('switching from a car to downhill adds the menu rider on a chunked road', () => {
  const track = new Track(DOWNHILL_STAGE), view = cameraHarness(track);
  const sceneryRoot = new THREE.Group(), half = track.roadWidth / 2;
  const road = ribbon(track, -half, half, .04, new THREE.MeshBasicMaterial());
  road.name = 'rally-road';
  sceneryRoot.add(road);
  const chunks = new SceneryChunks(sceneryRoot);
  const car = { group: new THREE.Group(), vehicle: getVehicle('falcon') };
  Object.assign(view, { sceneryRoot, scenery: { chunks }, car, rivals: undefined, skidMarks: undefined });
  view.scene.add(sceneryRoot, car.group);
  try {
    assert.ok(sceneryRoot.getObjectByName('rally-road') instanceof THREE.Group);
    view.setVehicle(LONGBOARD);
    view.render(new Race(track, LONGBOARD), idleControls(), 0);
    assert.ok(view.car instanceof LongboardRider);
    assert.equal(view.car.group.parent, view.scene);
    assert.ok(view.car.group.visible);
    assert.equal(view.skidMarks.pavement, road.geometry.attributes.position);
  } finally { disposeObject(view.scene); }
});

test('downhill rendering selects the board marks and releases the scuff texture on mode change', () => {
  const track = new Track(DOWNHILL_STAGE), race = new Race(track, getVehicle('longboard'));
  const board = new LongboardRider(), view = cameraHarness(track);
  Object.assign(view, { car: board, sceneryRoot: new THREE.Group(), dust: undefined, skidMarks: undefined,
    weather: { rain: false, night: false } });
  view.syncStageEffects();
  const mesh = view.scene.getObjectByName('longboard-brake-marks') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  let disposed = false;
  mesh.material.alphaMap!.addEventListener('dispose', () => { disposed = true; });
  try {
    race.phase = 'racing';
    race.placeOnTrack(100);
    race.speed = 24;
    race.longboard.chooseBrake = () => 'cross';
    const controls = { ...idleControls(), drift: true };
    for (let i = 0; i < 24; i++) {
      race.update(1 / 60, controls);
      view.render(race, controls, 1 / 60);
    }
    assert.ok(mesh.visible && mesh.geometry.drawRange.count >= 24);
    view.skidMarks.reset();
    assert.equal(mesh.visible, false);
    Object.assign(view, { car: { group: new THREE.Group() } });
    view.syncStageEffects();
    assert.equal(mesh.parent, null);
    assert.ok(disposed);
  } finally {
    disposeObject(board.group);
    disposeObject(view.scene);
  }
});

for (const [stage, vehicle] of [[DOWNHILL_STAGE, LONGBOARD], [MTB_STAGE, MTB]] as const)
test(`${vehicle.mode} comic preview draws one scene, reuses its target, and releases it on exit`, () => {
  const track = new Track(stage), view = cameraHarness(track);
  const race = new Race(track, vehicle);
  const { downhillStyle, quality } = settings;
  const draws: string[] = [];
  let current: THREE.WebGLRenderTarget | null = null;
  const targets: THREE.WebGLRenderTarget[] = [];
  const pixelRatio = () => settings.quality === 'low' ? 1 : 2;
  Object.assign(view.renderer, {
    getDrawingBufferSize: (out: THREE.Vector2) => out.set(1280, 720).multiplyScalar(pixelRatio()),
    getPixelRatio: pixelRatio,
    setRenderTarget(target: THREE.WebGLRenderTarget | null) {
      current = target;
      if (target) targets.push(target);
    },
    render(object: THREE.Scene | THREE.Mesh) {
      if (object instanceof THREE.Scene) {
        assert.equal(view.sky.material.uniforms.manga.value, race.mode !== 'classic' && settings.downhillStyle === 'manga');
        draws.push(current ? 'offscreen' : 'direct');
      } else {
        assert.equal(current, null);
        const shader = object.material as THREE.ShaderMaterial;
        assert.equal(shader.uniforms.depthMap.value, targets.at(-1)!.depthTexture);
        assert.equal(shader.uniforms.manga.value, settings.downhillStyle === 'manga');
        const manga = settings.downhillStyle === 'manga';
        assert.equal(shader.uniforms.dotPitch.value / pixelRatio(), manga ? 4.5 : 5);
        const pen = shader.uniforms.pen.value, width = manga ? 2 : 2.25;
        assert.ok(Math.abs(pen.x * 1280 - width) < 1e-6);
        assert.ok(Math.abs(pen.y * 720 - width) < 1e-6);
        draws.push(shader.name);
      }
    },
  });
  const paint = () => { draws.length = 0; view.render(race, idleControls(), 0); return draws; };
  try {
    settings.downhillStyle = 'original';
    view.camera.aspect = 16 / 9;
    view.camera.updateProjectionMatrix();
    assert.deepEqual(paint(), ['direct']);
    assert.equal(targets.length, 0);
    const original = view.camera.position.clone();
    settings.downhillStyle = 'comic';
    settings.quality = 'standard';
    assert.deepEqual(paint(), ['offscreen', 'DownhillComic']);
    const feet = view.car.group.position.clone();
    if (vehicle === MTB) assert.ok(view.camera.position.equals(original));
    else assert.ok(view.camera.position.distanceTo(feet) < original.distanceTo(feet));
    view.camera.updateMatrixWorld();
    const helmet = feet.clone().add(new THREE.Vector3(0, 1.75, 0)).project(view.camera);
    const base = feet.project(view.camera);
    assert.ok(helmet.x > .16 && helmet.x < .75 && helmet.y < .9);
    assert.ok(base.y > -.57 && base.y < 0);
    const target = targets[0];
    assert.deepEqual([target.width, target.height], [1920, 1080]);
    settings.downhillStyle = 'manga';
    assert.deepEqual(paint(), ['offscreen', 'DownhillComic']);
    assert.equal(targets.at(-1), target);
    settings.quality = 'low';
    assert.deepEqual(paint(), ['offscreen', 'DownhillComic']);
    assert.equal(targets.at(-1), target);
    assert.deepEqual([target.width, target.height], [1280, 720]);
    let disposed = false;
    target.addEventListener('dispose', () => disposed = true);
    for (const style of ['manga', 'comic', 'manga'] as const) {
      settings.downhillStyle = style;
      assert.deepEqual(paint(), ['offscreen', 'DownhillComic']);
      assert.equal(targets.at(-1), target);
      assert.equal(disposed, false);
    }
    settings.downhillStyle = 'original';
    assert.deepEqual(paint(), ['direct']);
    assert.ok(view.camera.position.equals(original));
    assert.ok(disposed);
    settings.downhillStyle = 'manga';
    race.mode = 'classic';
    assert.deepEqual(paint(), ['direct']);
  } finally {
    Object.assign(settings, { downhillStyle, quality });
    disposeObject(view.scene);
  }
});

test('stable viewport and quality reuse the drawing buffer', () => {
  const previousWindow = globalThis.window;
  const quality = settings.quality;
  const size = new THREE.Vector2(300, 150);
  let ratio = 1, allocations = 0;
  const view = Object.assign(Object.create(RallyRenderer.prototype), {
    camera: new THREE.PerspectiveCamera(), viewport: new THREE.Vector2(),
    renderer: {
      getSize: (out: THREE.Vector2) => out.copy(size), getPixelRatio: () => ratio,
      setDrawingBufferSize(w: number, h: number, r: number) { size.set(w, h); ratio = r; allocations++; },
    },
  });
  try {
    globalThis.window = { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2 } as Window & typeof globalThis;
    settings.quality = 'standard';
    view.resize(); view.resize();
    assert.equal(allocations, 1);
    assert.equal(ratio, 2);
    assert.equal(view.camera.aspect, 1280 / 720);
    settings.quality = 'low';
    view.resize(); view.resize();
    assert.equal(allocations, 2);
    assert.equal(ratio, 1);
    for (const mode of ['standard', 'low'] as const) {
      settings.quality = mode;
      const budget = mode === 'standard' ? 2560 * 1440 : 1600 * 900;
      for (const [w, h, dpr] of [[1280, 720, 1], [1920, 1080, 2], [3840, 2160, 1], [1440, 2560, 3]]) {
        Object.assign(window, { innerWidth: w, innerHeight: h, devicePixelRatio: dpr });
        view.resize();
        assert.equal(view.camera.aspect, w / h);
        assert.ok(ratio <= dpr);
        const pixels = Math.floor(w * ratio) * Math.floor(h * ratio);
        const target = Math.min(budget, w * h * (mode === 'low' ? 1 : dpr) ** 2);
        assert.ok(pixels <= target && pixels >= target - w - h);
        const before = allocations;
        view.resize();
        assert.equal(allocations, before);
      }
    }
  } finally {
    settings.quality = quality;
    globalThis.window = previousWindow;
  }
});

test('opposite rail scrapes share one batch, trail a reversing car, freeze on pause and clear on reset', () => {
  const track = new Track({ ...getStage('pine'), points: [
    { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -500 }, { x: 0, y: 0, z: -1000 },
  ] });
  const race = new Race(track);
  const view = cameraHarness(track, race);
  const draw = () => view.render(race, idleControls(), 1 / 60);
  try {
    race.phase = 'racing';
    race.placeOnTrack(100, track.boundaryEdge - railFootprint(race.vehicle,.15).extent - .005, .15);
    race.speed = -7;
    const rival = race.opponents.cars[0];
    const lane = -track.boundaryEdge + railFootprint(rival.vehicle).extent + .01;
    Object.assign(rival, { distance: 115, lane, targetLane: lane, speed: 35, planIn: 3 });
    rival.heading = track.positionInto(rival.position, rival.distance, lane);
    rival.collisionVelocity.x = -3;
    race.update(1 / 60, idleControls());
    assert.equal(race.scrapes.size, 2);
    draw();
    const batch = view.scene.getObjectByName('contact-sparks') as THREE.InstancedMesh;
    assert.ok(batch.visible);
    assert.deepEqual(batch.instanceMatrix.updateRanges, [{ start: 0, count: batch.count * 16 }]);
    assert.deepEqual(batch.instanceColor!.updateRanges, [{ start: 0, count: batch.count * 3 }]);
    const points = Array.from({ length: batch.count }, (_, i) => {
      const m = new THREE.Matrix4();
      batch.getMatrixAt(i, m);
      return new THREE.Vector3().setFromMatrixPosition(m);
    });
    const rear = race.scrapes.get('player')!, front = race.scrapes.get(rival.id)!;
    assert.ok(rear.z > race.position.z && front.z < rival.position.z);
    assert.ok(points.some(p => p.x > 0 && p.z < rear.z));
    assert.ok(points.some(p => p.x < 0 && p.z > front.z));
    const frozen = batch.instanceMatrix.array.slice();
    race.pause();
    draw();
    assert.deepEqual(batch.instanceMatrix.array, frozen);
    race.resume();
    Object.assign(view, { motionPreference: { matches: true } });
    draw();
    assert.ok(!batch.visible);
    Object.assign(view, { motionPreference: { matches: false } });
    draw();
    assert.ok(batch.visible);
    race.reset();
    draw();
    assert.ok(!batch.visible);
  } finally { disposeObject(view.scene); }
});

test('helmet smoke only follows the active player and respects motion preferences', () => {
  for (const vehicle of [LONGBOARD, getVehicle('apex')]) {
    const mode = vehicle.mode as 'longboard' | 'motorcycle';
    const previous = settings.helmetSmoke[mode];
    const choices = settings.helmetSmoke[mode] = structuredClone(previous);
    const track = mode === 'longboard' ? new Track(DOWNHILL_STAGE) : new Track();
    const race = new Race(track, vehicle), view = cameraHarness(track);
    const car = createPlayerVehicle(vehicle);
    assert.ok(car instanceof LongboardRider || car instanceof Motorcycle);
    let smoke: HelmetPlumes | undefined;
    Object.assign(view, { car, dust: { update(...args: Parameters<DustTrail['update']>) { smoke = args[12]; } } });
    view.scene.add(car.group);
    const sample = () => {
      view.render(race, idleControls(), 1/60);
      if (smoke) for (const side of ['left', 'right'] as const) {
        const jet = smoke[side];
        assert.equal(!!jet, choices[side].enabled);
        if (jet) {
          assert.equal('#' + jet.color.getHexString(), choices[side].color);
          assert.deepEqual(jet.point, car.helmetSmokePoint(new THREE.Vector3(), undefined, side === 'left' ? -1 : 1));
        }
      }
      return (smoke?.right ?? smoke?.left)?.point.clone();
    };
    try {
      race.phase = 'racing';
      choices.left.enabled = choices.right.enabled = false;
      assert.equal(sample(), undefined);
      choices.left = { enabled: true, color: '#12ffcc' };
      assert.ok(sample());
      choices.right = { enabled: true, color: mode === 'longboard' ? '#ef8602' : '#e41c98' };
      assert.ok(sample());
      choices.left.enabled = false;
      const point = sample()!;
      assert.deepEqual(point, car.helmetSmokePoint(new THREE.Vector3()));
      assert.ok(point.y - car.group.position.y > .45);
      race.placeOnTrack(40);
      assert.ok(sample()!.distanceTo(point) > 20);
      if (race.downhillTraffic) {
        race.downhillTraffic.fall = { startedAt: 0, cause: 'car', side: 1, severity: 1 };
        assert.equal(sample(), undefined);
        race.downhillTraffic.fall = undefined;
        assert.ok(sample());
      }
      race.spectating = true;
      assert.equal(sample(), undefined);
      race.spectating = false;
      Object.assign(view, { motionPreference: { matches: true } });
      assert.equal(sample(), undefined);
    } finally {
      settings.helmetSmoke[mode] = previous;
      disposeObject(view.scene);
    }
  }
});

test('a helmet or ribbon selection refreshes the existing vehicle and recovery preserves the lineup', () => {
  for (const vehicle of [LONGBOARD, getVehicle('apex')]) {
    const mode = vehicle.mode as 'longboard' | 'motorcycle';
    const previous = settings.helmets[mode];
    const view = cameraHarness(mode === 'longboard' ? new Track(DOWNHILL_STAGE) : new Track());
    const original = createPlayerVehicle(vehicle);
    Object.assign(view, { car: original, rivals: undefined, skidMarks: undefined });
    view.scene.add(original.group);
    try {
      settings.helmets[mode] = { style: 'pulse', ribbons: true };
      view.setVehicle(vehicle);
      assert.notEqual(view.car, original);
      const first = view.car;
      view.setVehicle(vehicle);
      assert.equal(view.car, first);
      settings.helmets[mode] = { style: 'pulse', ribbons: false };
      view.setVehicle(vehicle);
      assert.notEqual(view.car, first);
      assert.ok(view.car instanceof LongboardRider || view.car instanceof Motorcycle);
      assert.equal(view.car.helmet.ribbons, false);
      const rivals = new RivalCars(mode);
      Object.assign(view, { rivals });
      view.scene.add(rivals.group);
      view.reset(true);
      assert.equal(rivals.group.parent, view.scene);
      view.reset();
      assert.equal(rivals.group.parent, null);
    } finally { settings.helmets[mode] = previous; disposeObject(view.scene); }
  }
});

test('manual recovery keeps rival outfits and a new downhill start releases the old lineup', () => {
  const view = cameraHarness(new Track(DOWNHILL_STAGE));
  const rivals = new RivalCars('longboard');
  Object.assign(view, { car: new LongboardRider(), rivals, skidMarks: undefined });
  view.scene.add(rivals.group);
  const torso = rivals.group.getObjectByName('rider-torso') as THREE.Mesh;
  let disposed = 0;
  torso.geometry.addEventListener('dispose', () => disposed++);
  try {
    view.reset(true);
    assert.equal(rivals.group.parent, view.scene);
    assert.equal(disposed, 0);
    view.reset();
    assert.equal(rivals.group.parent, null);
    assert.equal(disposed, 1);
  } finally {
    disposeObject(view.car.group);
    disposeObject(view.scene);
  }
});

test('menu defers rival construction and reuses the paint until the livery changes', () => {
  const track = new Track();
  const race = new Race(track);
  const view = cameraHarness(track);
  const previous = settings.livery;
  const paints: number[] = [];
  Object.assign(view, { rivals: undefined });
  view.car.setLivery = index => paints.push(index);
  try {
    settings.livery = 0;
    view.render(race, idleControls(), 0);
    view.render(race, idleControls(), 0);
    assert.equal(view.scene.children.length, 0);
    assert.deepEqual(paints, [0]);
    settings.livery = 1;
    race.phase = 'countdown';
    view.render(race, idleControls(), 0);
    assert.deepEqual(paints, [0, 1]);
    assert.equal(view.scene.children[0].children.length, race.opponents.cars.length);
  } finally {
    settings.livery = previous;
    disposeObject(view.scene);
  }
});

test('orbit follows each discipline, clears terrain and restores the selected camera', () => {
  const { camera, vehicleCamera, longboardCamera } = settings;
  try {
    for (const [stage, vehicle, event] of [
      [getStage('pine'), getVehicle('falcon'), 'race'],
      [getStage('open-range'), getVehicle('apex'), 'free'],
      [DOWNHILL_STAGE, LONGBOARD, 'race'],
      [MTB_STAGE, MTB, 'race'],
      [getStage('cloud-gates'), getVehicle('falcon'), 'race'],
      [getStage('open-sky'), getAircraft('falcon'), 'free'],
    ] as const) {
      const track = new Track(stage), race = new Race(track, vehicle, event);
      const view = cameraHarness(track);
      race.phase = 'racing';
      const paint = () => view.render(race, idleControls(), 0);
      for (const camera of [0, 1]) {
        settings.camera = camera;
        settings.vehicleCamera = settings.longboardCamera = camera === 1 ? 'low' : 'follow';
        paint();
        const before = view.camera.position.clone();
        race.orbitCamera(-Math.PI / 2 / .009, 25);
        paint();
        const side = view.camera.position.clone();
        const p = race.position;
        assert.ok((side.x - p.x) * Math.cos(race.heading) - (side.z - p.z) * Math.sin(race.heading) > 2);
        if (race.vehicleMode === 'car' && !race.isFlying) {
          view.render(race, idleControls(), 0, undefined, -1);
          assert.ok(view.camera.position.distanceTo(side) > 1);
          paint(); assert.deepEqual(view.camera.position, side);
        }
        race.orbitCamera(0, -500);
        paint();
        const eye = view.camera.position;
        assert.ok(eye.y >= track.surfaceHeight(eye.x, eye.z) + .79);
        assert.ok(eye.y < side.y);
        const projected = new THREE.Vector3(p.x, p.y + .8, p.z);
        view.camera.updateMatrixWorld(); projected.project(view.camera);
        assert.ok(Math.abs(projected.x) < .01 && Math.abs(projected.y) < .2 && Math.abs(projected.z) < 1);
        assert.ok(race.resetCameraOrbit());
        paint(); assert.deepEqual(view.camera.position, before);
        assert.equal(race.resetCameraOrbit(), false);
      }
      disposeObject(view.scene);
      disposeObject(view.car.group);
    }
  } finally { Object.assign(settings, { camera, vehicleCamera, longboardCamera }); }
});

test('near and close cameras frame the vehicle tail in portrait and landscape and restore after zoom', () => {
  const { vehicleCamera, camera, longboardCamera } = settings;
  const track = new Track(getStage('hangar')), view = cameraHarness(track);
  try {
    settings.camera = 1;
    settings.longboardCamera = 'low';
    for (const vehicle of VEHICLES) {
      const race = new Race(track, vehicle);
      race.phase = 'racing';
      const road = roadSpec(vehicle), bike = vehicle.mode === 'motorcycle';
      const rear = road?.tail ?? (bike ? 1.45 : 2.35) * vehicle.scale[2];
      const width = road ? road.bodyWidth / 2 : (bike ? .58 : 1.2) * vehicle.scale[0];
      const roof = road?.height ?? (bike ? 1.72 : 1.92) * vehicle.scale[1];
      const paint = () => {
        view.render(race, idleControls(), 0);
        view.camera.updateMatrixWorld();
        const eye = view.camera.position;
        return Math.hypot(eye.x - race.position.x, eye.z - race.position.z);
      };
      for (const aspect of [16 / 9, 9 / 19.5]) {
        view.camera.aspect = aspect;
        view.camera.updateProjectionMatrix();
        let last = Infinity;
        for (const preset of ['follow', 'near', 'close'] as const) {
          settings.vehicleCamera = preset;
          const distance = paint();
          assert.ok(distance < last, vehicle.id + ' ' + preset);
          last = distance;
          if (preset === 'follow') continue;
          for (const x of [-width, width]) for (const y of [0, roof]) {
            const point = new THREE.Vector3(x, y, rear).applyMatrix4(view.car.group.matrixWorld).project(view.camera);
            assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1,
              vehicle.id + ' ' + preset + ' ' + point.toArray());
          }
          race.zoomCamera(-100);
          const zoomed = paint();
          assert.ok(zoomed < distance && zoomed > rear);
          race.resetCameraView();
          assert.equal(paint(), distance);
        }
      }
    }
  } finally {
    Object.assign(settings, { vehicleCamera, camera, longboardCamera });
    disposeObject(view.scene);
    disposeObject(view.car.group);
  }
});

test('closer longboard views frame the rider and board in landscape and portrait and allow extra zoom', () => {
  const original = settings.longboardCamera;
  const track = new Track(DOWNHILL_STAGE), race = new Race(track, LONGBOARD), view = cameraHarness(track);
  const board = LongboardRider.player(LONGBOARD);
  Object.assign(view, { car: board });
  race.phase = 'racing';
  const distance = () => Math.hypot(view.camera.position.x - race.position.x, view.camera.position.z - race.position.z);
  const paint = () => { view.render(race, idleControls(), 0); view.camera.updateMatrixWorld(); };
  try {
    for (const aspect of [16 / 9, 9 / 19.5]) {
      view.camera.aspect = aspect; view.camera.updateProjectionMatrix();
      for (const fraction of [.1, .45, .82]) {
        race.placeOnTrack(track.length * fraction);
        let previous = Infinity;
        for (const preset of ['follow', 'near', 'close'] as const) {
          settings.longboardCamera = preset; paint();
          const base = distance();
          assert.ok(base < previous);
          previous = base;
          if (preset === 'follow') continue;
          if (aspect > 1) assert.ok(Math.abs(base - (preset === 'near' ? 3.1 : 2.35)) < 1e-6);
          for (const tuck of [0, 1]) {
            race.longboard.pose.tuck = tuck;
            paint();
            for (const name of ['full-face-helmet', 'left-slide-glove', 'right-slide-glove', 'drop-through-deck']) {
              const screen = board.group.getObjectByName(name)!.getWorldPosition(new THREE.Vector3()).project(view.camera);
              assert.ok(Math.abs(screen.x) < .95 && Math.abs(screen.y) < .95 && Math.abs(screen.z) < 1, name);
            }
          }
          for (let i = 0; i < 5; i++) race.zoomCamera(-150);
          paint();
          assert.ok(distance() >= 1.7 - 1e-6 && distance() < base);
          assert.ok(view.camera.position.y >= track.surfaceHeight(view.camera.position.x, view.camera.position.z) + .79);
          race.resetCameraView(); paint();
          assert.equal(distance(), base);
        }
      }
    }
  } finally {
    settings.longboardCamera = original;
    disposeObject(board.group); disposeObject(view.scene);
  }
});

test('MTB downhill cameras frame the rider and both wheels across jumps in landscape and portrait', () => {
  const { camera, longboardCamera } = settings;
  const track = new Track(MTB_STAGE), race = new Race(track, MTB), view = cameraHarness(track);
  race.phase = 'racing';
  try {
    for (const aspect of [16 / 9, 9 / 19.5]) {
      view.camera.aspect = aspect;
      view.camera.updateProjectionMatrix();
      for (const crest of MTB_STAGE.jumps!) for (const offset of [-5, 0, 6, 18]) {
        race.placeOnTrack(crest.distance + offset);
        const pose = capturePose(race);
        // Test the highest damped camera anchor allowed during a descent.
        pose.cameraHeight += .5;
        const paint = () => {
          view.render(race, idleControls(), 0, pose);
          view.camera.updateMatrixWorld();
          const eye = view.camera.position;
          assert.ok(eye.y >= track.surfaceHeight(eye.x, eye.z) + .79);
          return Math.hypot(eye.x - pose.position.x, eye.z - pose.position.z);
        };
        let previous = Infinity;
        settings.camera = 1;
        for (const preset of ['follow', 'near', 'close'] as const) {
          settings.longboardCamera = preset;
          const base = paint();
          assert.ok(base < previous);
          previous = base;
          if (aspect > 1) assert.ok(Math.abs(base - { follow: 4.6, near: 3.1, close: 2.35 }[preset]) < 1e-6);
          for (const [y, z] of [[1.9, -.35], [0, -.62], [0, .62]]) {
            const point = new THREE.Vector3(0, y, z).applyMatrix4(view.car.group.matrixWorld).project(view.camera);
            assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1,
              `${preset} at ${race.distance} m: ${point.toArray()}`);
          }
          race.zoomCamera(-100);
          assert.ok(paint() < base);
          race.resetCameraView();
          assert.equal(paint(), base);
        }
        settings.camera = 0;
        settings.longboardCamera = 'low';
        assert.ok(paint() < 1);
        assert.equal(view.camera.fov, 72);
      }
    }
  } finally {
    Object.assign(settings, { camera, longboardCamera });
    disposeObject(view.scene);
  }
});

test('wheel zoom moves exterior cameras, changes fixed lenses and resets to the exact original framing', () => {
  const { camera, vehicleCamera, longboardCamera } = settings;
  try {
    for (const [stage, vehicle] of [
      [getStage('pine'), getVehicle('falcon')],
      [getStage('open-range'), getVehicle('apex')],
      [getStage('granite-pass'), getVehicle('falcon')],
      [DOWNHILL_STAGE, LONGBOARD],
      [MTB_STAGE, MTB],
      [getStage('cloud-gates'), getVehicle('falcon')],
      [getStage('open-sky'), getVehicle('falcon')],
    ] as const) {
      const track = new Track(stage), race = new Race(track, vehicle);
      const view = cameraHarness(track);
      race.phase = 'racing';
      const subject = new THREE.Vector3().copy(race.position);
      const modes = ['chase', 'orbit', 'hood'];
      if (race.vehicleMode === 'car' && !race.isFlying) modes.push('side');
      if (race.isMountain) modes.push('right', 'left');
      for (const mode of modes) {
        settings.camera = mode === 'hood' ? 1 : 0;
        settings.vehicleCamera = settings.longboardCamera = mode === 'hood' ? 'low' : 'follow';
        race.mountainCamera = mode === 'left' || mode === 'right' || mode === 'hood' ? mode : 'chase';
        const paint = (dt = 0) => view.render(race, idleControls(), dt, undefined, mode === 'side' ? -1 : 0);
        paint();
        const original = view.camera.position.clone(), projection = view.camera.projectionMatrix.clone();
        if (mode === 'orbit') { race.orbitCamera(90, 20); paint(); }
        const distance = () => view.camera.position.distanceTo(subject);
        const base = distance();
        race.zoomCamera(-100); paint();
        assert.ok(mode === 'hood' ? view.camera.zoom > 1 : distance() < base, stage.id + ' near ' + mode);
        race.zoomCamera(150); paint();
        assert.ok(mode === 'hood' ? view.camera.zoom < 1 : distance() > base, stage.id + ' far ' + mode);
        const far = view.camera.position.clone(), farZoom = view.camera.zoom;
        assert.ok(race.resetCameraView()); view.beginCameraReturn();
        paint(.05);
        if (mode === 'hood') assert.ok(view.camera.zoom > farZoom && view.camera.zoom < 1);
        else {
          assert.ok(view.camera.position.distanceTo(far) < original.distanceTo(far) * .25, stage.id + ' ' + mode);
          assert.ok(view.camera.position.distanceTo(far) > 0);
        }
        for (let i = 0; i < 9; i++) paint(.05);
        assert.equal(view.animating, false);
        assert.deepEqual(view.camera.position, original);
        assert.deepEqual(view.camera.projectionMatrix, projection);
      }
      disposeObject(view.scene); disposeObject(view.car.group);
    }
  } finally { Object.assign(settings, { camera, vehicleCamera, longboardCamera }); }
});

test('returning from the nose follows the moving car around a half turn at both frame rates', () => {
  const previous = settings.camera;
  try {
    settings.camera = 0;
    for (const hz of [30, 60]) {
      const race = new Race(new Track(getStage('open-range'))); race.phase = 'racing';
      const view = cameraHarness(race.track);
      const paint = () => view.render(race, idleControls(), 1 / hz);
      paint();
      const rear = view.camera.position.clone().sub(race.position);
      race.orbitCamera(Math.PI / .009, 0);
      race.zoomCamera(-90); paint();
      const front = view.camera.position.clone().sub(race.position);
      assert.ok(front.z * rear.z < 0);
      race.resetCameraView(); view.beginCameraReturn();
      let last = front;
      for (let i = 0; i < hz / 2; i++) {
        race.position.x += 20 / hz;
        paint();
        const offset = view.camera.position.clone().sub(race.position);
        assert.ok(offset.length() > 5, 'camera stays outside the body');
        assert.ok(offset.angleTo(last) < 12 / hz, 'no abrupt heading change');
        last = offset;
      }
      // The terrain and the chase camera's slope have changed since the first frame.
      const live = cameraHarness(race.track);
      live.render(race, idleControls(), 0);
      assert.deepEqual(view.camera.position, live.camera.position);
      assert.deepEqual(view.camera.quaternion.toArray(), live.camera.quaternion.toArray());
      assert.equal(view.animating, false);
    }
  } finally { settings.camera = previous; }
});

test('looking up at a low jet keeps the orbit outside the airframe and above the water', () => {
  const track = new Track(getStage('cloud-gates'));
  const race = new Race(track), view = cameraHarness(track);
  race.phase = 'racing';
  const floor = track.definition.flight!.floor;
  race.position.y = floor + 4;
  race.vertical.clearance = 4;
  race.orbitCamera(0, -500);
  view.render(race, idleControls(), 0);
  assert.ok(view.camera.position.y >= floor + 2.5);
  assert.ok(view.camera.position.distanceTo(view.car.group.position) > 13);
  disposeObject(view.car.group);
});

test('fighter jets bank while both air cameras follow the player heading and preserve a usable horizon', () => {
  const track = new Track(getStage('cloud-gates')); const previous = settings.camera;
  try {
    for (const camera of [0, 1]) {
      settings.camera = camera;
      const race = new Race(track); race.phase = 'racing'; race.placeOnTrack(500);
      race.heading += 0.7; race.steerVisual = 0.8; race.position.y = 180;
      const view = cameraHarness(track); view.render(race, idleControls(), 1 / 60);
      view.camera.updateMatrixWorld(); const direction = view.camera.getWorldDirection(new THREE.Vector3());
      const length = Math.hypot(direction.x, direction.z);
      assert.ok(Math.abs(direction.x / length + Math.sin(race.heading)) < 1e-8);
      assert.ok(Math.abs(direction.z / length + Math.cos(race.heading)) < 1e-8);
      assert.ok(Math.abs(direction.y) < 0.15); assert.ok(view.camera.position.y > race.position.y);
      assert.equal(view.car.group.rotation.z, flightBank(race.steerVisual));
      assert.ok(Math.abs(view.car.group.rotation.z) > 0.5, 'bank is visibly stronger without tilting the camera');
      assert.ok(view.car.group.getObjectByName('fighter-airframe'));
      disposeObject(view.car.group);
    }
  } finally { settings.camera = previous; }
});

test('both flight cameras stay upright while the production fighter makes one full interpolated roll', () => {
  const track = new Track(getStage('cloud-gates')); const previous = settings.camera;
  try {
    for (const camera of [0, 1]) {
      settings.camera = camera;
      const race = new Race(track); race.phase = 'racing'; race.speed = 100;
      const timeline = new RaceTimeline(race); const view = cameraHarness(track);
      race.rollFlight();
      try {
        for (let frame = 0; frame < 60; frame++) {
          timeline.advance(1 / 60, idleControls()); view.render(race, idleControls(), 1 / 60, timeline.pose);
          assert.equal(view.car.group.rotation.z, timeline.pose.flightRoll);
          const up = new THREE.Vector3(0, 1, 0).applyQuaternion(view.camera.quaternion);
          assert.ok(up.y > 0.99, 'the camera must not roll with the aircraft');
          if (frame === 27) {
            const airframeUp = new THREE.Vector3(0, 1, 0).applyQuaternion(view.car.group.quaternion);
            assert.ok(airframeUp.y < -0.99, 'the aircraft must actually pass through inverted flight');
          }
        }
        assert.equal(view.car.group.rotation.z, -Math.PI * 2);
        race.recover(); timeline.reset(); view.render(race, idleControls(), 1 / 60, timeline.pose);
        assert.equal(view.car.group.rotation.z, 0);
      } finally { disposeObject(view.car.group); }
    }
  } finally { settings.camera = previous; }
});

test('crash presentation shows a stopped wreck and smoke, then restores the fighter on restart', () => {
  const track = new Track(getStage('cloud-gates')); const race = new Race(track); race.phase = 'racing';
  race.position.y = 0.1; race.speed = 150;
  for (let i = 0; i < 120 && !race.crashed; i++) race.update(1 / 60, { ...idleControls(), lift: -1 });
  assert.equal(race.crashed, true);
  const view = cameraHarness(track);
  Object.assign(view, { skidMarks: { update() {}, reset() {} } });
  try {
    view.render(race, idleControls(), 1 / 60);
    assert.equal(view.animating, true);
    assert.equal(view.car.group.getObjectByName('fighter-navigation-lights')!.visible, false);
    assert.ok(view.camera.position.y > race.position.y + 4);
    const position = { ...race.position }; const elapsed = race.elapsed;
    const camera = view.camera.position.clone();
    for (let i = 0; i < 120; i++) view.render(race, idleControls(), 1 / 60);
    assert.equal(view.animating, false); assert.equal(view.scene.getObjectByName('flight-crash')!.visible, true);
    assert.deepEqual(race.position, position); assert.equal(race.elapsed, elapsed);
    assert.deepEqual(view.camera.position, camera);
    race.start(); view.reset(); view.render(race, idleControls(), 1 / 60);
    assert.equal(view.scene.getObjectByName('flight-crash')!.visible, false);
    assert.equal(view.car.group.getObjectByName('fighter-navigation-lights')!.visible, true);
    assert.equal(view.animating, false);
  } finally { disposeObject(view.scene); disposeObject(view.car.group); }
});

test('all vehicle cameras face the road ahead while the car can turn independently in the frame', () => {
  const track = new Track(); const distance = 720;
  const a = track.sample(distance - 10); const b = track.sample(distance + 24);
  const roadHeading = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  for (const camera of ['follow', 'near', 'close', 'low'] as const) {
    settings.vehicleCamera = camera;
    const view = cameraHarness(track);
    const race = new Race(track); race.phase = 'racing'; race.placeOnTrack(distance);
    for (const offset of [-0.4, 0, 0.4]) {
      race.heading = roadHeading + offset;
      view.render(race, idleControls(), 1 / 60);
      view.camera.updateMatrixWorld();
      const direction = view.camera.getWorldDirection(new THREE.Vector3());
      const heading = Math.atan2(-direction.x, -direction.z);
      assert.ok(Math.abs(heading - roadHeading) < 1e-9, 'steering must not rotate the camera away from the road');
      assert.ok(Math.abs(view.car.group.rotation.y - heading - offset) < 1e-9, 'car yaw remains visible relative to the road');
    }
  }
  settings.vehicleCamera = 'follow';
});

test('a high-speed fall keeps the rider and loose board in frame on a downhill bend', () => {
  const track = new Track(DOWNHILL_STAGE);
  const race = new Race(track, LONGBOARD);
  const view = cameraHarness(track);
  const board = new LongboardRider();
  const deck = board.group.getObjectByName('drop-through-deck')!;
  Object.assign(view, { car: board });
  const bend = [...track.notes].sort((a, b) => Math.abs(track.curvature(b.distance)) - Math.abs(track.curvature(a.distance)))[0];
  race.phase = 'racing';
  try {
    for (const side of [-1, 1]) for (const stance of [0, Math.PI]) for (const lane of [2, track.boundaryEdge - .8]) {
      view.camera.aspect = side === 1 ? 9 / 19.5 : 16 / 9;
      view.camera.updateProjectionMatrix();
      race.placeOnTrack(bend.distance - 8, -side * lane);
      race.longboardPose.stanceYaw = stance;
      race.downhillTraffic!.fall = { startedAt: 0, cause: 'car', side, severity: 1 };
      for (const time of [.1, .5, .8, 1.3, 1.6, 2.25]) {
        race.elapsed = time;
        view.render(race, idleControls(), 0);
        view.camera.updateMatrixWorld();
        const centre = board.fallCenter.clone().applyMatrix4(board.group.matrixWorld);
        const screen = centre.clone().project(view.camera);
        assert.ok(Math.abs(screen.x) < .01 && Math.abs(screen.y) < .01 && Math.abs(screen.z) < 1);
        assert.ok(Math.abs(track.project(centre.x, centre.z).lane) < track.boundaryEdge);
        const deckPoint = deck.getWorldPosition(new THREE.Vector3());
        const projected = deckPoint.clone().project(view.camera);
        assert.ok(Math.abs(projected.x) < .95 && Math.abs(projected.y) < .95 && Math.abs(projected.z) < 1,
          `lane ${lane} at ${time}s: ${projected.toArray()}`);
        assert.ok(Math.abs(track.project(deckPoint.x, deckPoint.z).lane) < track.boundaryEdge);
        if (time >= 1.6) {
          const shadow = board.group.getObjectByName('longboard-contact-shadow')!.getWorldPosition(new THREE.Vector3());
          assert.ok(shadow.distanceTo(deckPoint) < .2);
          assert.ok(Math.abs(deckPoint.y - track.surfaceHeight(deckPoint.x, deckPoint.z) - .175) < .03);
        }
        if (time >= 1.6) {
          const clearance = centre.y - track.surfaceHeight(centre.x, centre.z);
          assert.ok(clearance > .2 && clearance < .4);
        }
      }
    }
  } finally {
    disposeObject(board.group);
    disposeObject(view.scene);
  }
});

test('MTB rail recoil is lighter than a board strike and respects reduced motion', () => {
  const kick = (track: Track, reduced: boolean) => {
    const race = new Race(track, track.definition.bikeTrail ? MTB : LONGBOARD), view = cameraHarness(track, race);
    Object.assign(view, { motionPreference: { matches: reduced } });
    race.phase = 'paused';
    race.railBrush = { start: 0, lastContact: 0, impulse: 1, impactSpeed: 18 };
    try {
      view.render(race, idleControls(), 0);
      return view.camera.projectionMatrix.elements[8];
    } finally { disposeObject(view.scene); }
  };
  const trail = new Track(MTB_STAGE);
  const bike = kick(trail, false);
  const board = kick(new Track(DOWNHILL_STAGE), false);
  assert.ok(bike > 0 && bike < board / 2);
  assert.equal(kick(trail, true), 0);
});

test('a rail strike kicks once with impact speed while sparks keep streaming along the rail', () => {
  const track = new Track({ ...DOWNHILL_STAGE, points: [
    { x: 0, y: 100, z: 0 }, { x: 0, y: 50, z: -1000 }, { x: 0, y: 0, z: -2000 },
  ] });
  const race = new Race(track, LONGBOARD), view = cameraHarness(track, race);
  const board = new LongboardRider();
  Object.assign(view, { car: board });
  view.scene.add(board.group);
  const edge = track.boundaryEdge - vehicleClearance(LONGBOARD);
  const frame = () => {
    view.render(race, idleControls(), 0);
    return view.camera.projectionMatrix.elements[8];
  };
  const hit = (side: number, speed: number, angle: number) => {
    race.placeOnTrack(50, side * (edge - .01), -side * angle);
    race.speed = speed;
    race.update(1 / 60, idleControls());
    assert.ok(!race.downhillTraffic!.fall && race.railBrush);
    return side * frame();
  };
  const camera = settings.longboardCamera;
  race.phase = 'racing';
  try {
    for (const side of [-1, 1]) {
      settings.longboardCamera = side === 1 ? 'low' : 'follow';
      const glance = hit(side, 70, .08), medium = hit(side, 30, .78), hard = hit(side, 70, .78);
      assert.ok(glance > 0 && medium > glance && hard > medium && hard > .1);
      const inverse = view.camera.projectionMatrix.clone().multiply(view.camera.projectionMatrixInverse);
      assert.ok(inverse.elements.every((v, i) => Math.abs(v - Number(i % 5 === 0)) < 1e-8));
      const sparks = view.scene.getObjectByName('contact-sparks') as THREE.InstancedMesh;
      assert.ok(sparks.visible && sparks.count > 0);
      race.pause();
      const frozen = frame();
      assert.ok(Math.abs(frozen) > .1 && frame() === frozen);
      race.resume();
      Object.assign(view, { motionPreference: { matches: true } });
      assert.equal(frame(), 0);
      assert.ok(!sparks.visible);
      Object.assign(view, { motionPreference: { matches: false } });
      const brush = race.railBrush;
      race.heading = race.travelHeading = 0;
      for (let i = 0; i < 60; i++) {
        race.update(1 / 60, idleControls());
        const x = frame();
        assert.equal(race.railBrush, brush);
        assert.ok(sparks.visible && sparks.count > 0);
        if (i > 33) assert.ok(Math.abs(x) < .002);
      }
      assert.equal(race.scrapes.get('player')!.lastContact, race.elapsed);
      assert.equal(board.group.getObjectByName('downhill-athlete')!.parent, board.suspension);
      race.heading = race.travelHeading = side * .25;
      for (let i = 0; i < 15; i++) race.update(1 / 60, idleControls());
      frame();
      assert.ok(!sparks.visible);
    }
  } finally { settings.longboardCamera = camera; disposeObject(view.scene); }
});

test('car impacts throw the rider through a twisting tumble with two camera kicks and mist bursts', () => {
  const track = new Track(DOWNHILL_STAGE), race = new Race(track, LONGBOARD);
  const view = cameraHarness(track), board = new LongboardRider(), dust = new DustTrail();
  const { mesh } = dust;
  const rider = board.group.getObjectByName('downhill-athlete')!;
  Object.assign(view, { car: board, dust, weather: { night: false, rain: false } });
  view.scene.add(board.group, mesh, dust.fragments.mesh, dust.fragments.stains.mesh);
  const quality = settings.quality;
  race.phase = 'racing';
  race.placeOnTrack(100);
  const traffic = race.downhillTraffic!;
  traffic.fall = { startedAt: 0, cause: 'car', side: 1, severity: 1 };
  const sample = (time: number) => {
    race.elapsed = time;
    view.render(race, idleControls(), 0);
    return view.camera.fov;
  };
  try {
    settings.quality = 'standard';
    assert.ok(sample(0) > 75);
    assert.ok(new THREE.Vector3(1, 0, 0).applyQuaternion(view.camera.quaternion).y > .12);
    sample(.12);
    const count = mesh.count, tint = mesh.geometry.getAttribute('color');
    assert.ok(mesh.visible && count > 0 && tint.getX(0) > 10 * tint.getZ(0));
    const frozen = mesh.instanceMatrix.array.slice(), rotation = view.camera.quaternion.clone();
    race.phase = 'paused';
    sample(.12);
    assert.deepEqual(mesh.instanceMatrix.array, frozen);
    assert.ok(view.camera.quaternion.equals(rotation));
    race.phase = 'racing';
    settings.quality = 'low';
    sample(.12);
    assert.ok(mesh.count > 0 && mesh.count < count);
    assert.equal(sample(.8), 64);
    assert.ok(board.fallCenter.y > 4 && Math.abs(rider.rotation.y) > Math.PI);
    sample(1.2);
    assert.equal(mesh.visible, false);
    assert.ok(sample(1.6) > 70 && mesh.visible);
    assert.ok(Math.abs(rider.rotation.x) > 8 * Math.PI);
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    const landing = board.fallCenter.clone().applyMatrix4(board.group.matrixWorld);
    assert.ok(landing.distanceTo(new THREE.Vector3().setFromMatrixPosition(m)) < .25);
    assert.equal(sample(2.2), 64);
    assert.equal(mesh.count, 0);
    Object.assign(view, { motionPreference: { matches: true } });
    assert.equal(sample(.1), 64);
    assert.ok(!mesh.visible && Math.abs(rider.rotation.x) < 1);
    Object.assign(view, { motionPreference: { matches: false } });
    sample(.1);
    assert.ok(mesh.visible);
    traffic.fall = undefined;
    sample(.11);
    assert.ok(!mesh.visible && rider.parent === board.suspension);
  } finally { settings.quality = quality; disposeObject(view.scene); }
});

test('MTB and longboard share wind, field of view and ground vibration at matching speeds', () => {
  const { camera, longboardCamera, downhillStyle, quality } = settings;
  const bike = new Race(new Track(MTB_STAGE), MTB);
  const board = new Race(new Track(DOWNHILL_STAGE), LONGBOARD);
  const trail = cameraHarness(bike.track), road = cameraHarness(board.track);
  const sample = (view: RallyRenderer, race: Race, speed: number) => {
    race.speed = speed;
    race.steerVisual = .6;
    race.elapsed = 1;
    view.render(race, idleControls(), 1 / 60);
    const wind = view.scene.getObjectByName('downhill-wind');
    assert.ok(wind instanceof DownhillWind);
    const { strength, travel, turn } = wind.material.uniforms;
    return { visible: wind.visible, strength: strength.value, travel: travel.value, turn: turn.value,
      fov: view.camera.fov, shake: view.camera.projectionMatrix.elements.slice(8, 10) };
  };
  try {
    settings.downhillStyle = 'original';
    settings.quality = 'standard';
    bike.phase = board.phase = 'racing';
    for (const lowView of [false, true]) {
      settings.camera = lowView ? 1 : 0;
      settings.longboardCamera = lowView ? 'low' : 'follow';
      const base = sample(trail, bike, 0);
      assert.equal(base.visible, false);
      sample(road, board, 0);
      let last = base.fov;
      for (const speed of [8, 15, MTB.topSpeed / 3.6]) {
        const riding = sample(trail, bike, speed);
        assert.deepEqual(riding, sample(road, board, speed));
        assert.ok(riding.visible && riding.turn > 0 && riding.fov > last && Math.hypot(...riding.shake) > 0);
        last = riding.fov;
      }
      bike.vertical.airborne = true;
      const jump = sample(trail, bike, MTB.topSpeed / 3.6);
      assert.ok(jump.visible && jump.fov === last);
      assert.deepEqual(jump.shake, [0, 0]);
      bike.vertical.airborne = false;
    }
    for (const phase of ['paused', 'finished', 'racing'] as const) {
      bike.phase = phase;
      bike.finishCoastRemaining = 1;
      Object.assign(trail, { motionPreference: { matches: phase === 'racing' } });
      const still = sample(trail, bike, 20);
      assert.equal(still.visible, false);
      assert.equal(still.fov, 72);
      assert.deepEqual(still.shake, [0, 0]);
    }
  } finally {
    Object.assign(settings, { camera, longboardCamera, downhillStyle, quality });
    disposeObject(trail.scene); disposeObject(road.scene);
  }
});

test('downhill speed builds a subtle vibration, jets amplify it and falls, pause and reduced motion suppress it', () => {
  const track = new Track(DOWNHILL_STAGE);
  const race = new Race(track, LONGBOARD);
  const view = cameraHarness(track);
  const camera = view.camera;
  const original = settings.longboardCamera;
  const frame = (dt = 1 / 60) => {
    race.elapsed += dt;
    view.render(race, idleControls(), dt);
    const m = camera.projectionMatrix.elements;
    return [m[8] * camera.aspect, m[9]];
  };
  try {
    for (const mode of ['follow', 'near', 'close', 'low'] as const) {
      settings.longboardCamera = mode;
      race.phase = 'racing'; race.boosting = false; race.speed = 0;
      Object.assign(view, { motionPreference: { matches: false } });
      assert.deepEqual(frame(), [0, 0]);
      race.speed = 18;
      const slow = frame(0);
      race.speed = 65;
      const fast = frame(0);
      assert.ok(Math.hypot(...fast) > Math.hypot(...slow) && Math.hypot(...slow) > 0);
      assert.ok(Math.abs(fast[0]) < .0012 && Math.abs(fast[1]) < .0018);
      const eye = camera.position.clone(), rotation = camera.quaternion.clone();
      race.boosting = true;
      const offsets = Array.from({ length: 40 }, () => frame());
      assert.ok(offsets.every(([x, y]) => Math.abs(x) <= .0034 && Math.abs(y) <= .0053));
      assert.ok(offsets.some(([, y]) => y > .002) && offsets.some(([, y]) => y < -.002));
      assert.deepEqual(frame(0), offsets.at(-1));
      assert.deepEqual(camera.position, eye);
      assert.ok(camera.quaternion.equals(rotation));
      const inverse = camera.projectionMatrix.clone().multiply(camera.projectionMatrixInverse);
      inverse.elements.forEach((value, i) => assert.ok(Math.abs(value - (i % 5 === 0 ? 1 : 0)) < 1e-9));
      race.boosting = false;
      for (let i = 0; i < 5; i++) frame(.1);
      assert.ok(frame().every(value => Math.abs(value) < .0018));
      race.speed = 0;
      assert.ok(frame().every(value => Math.abs(value) < .00001));
      race.speed = 65;
      race.boosting = true; frame(.1);
      race.downhillTraffic!.fall = { cause: 'car', startedAt: race.elapsed, side: 1, severity: 1 };
      assert.deepEqual(frame(), [0, 0]);
      race.downhillTraffic!.fall = undefined;
      race.phase = 'paused';
      assert.deepEqual(frame(), [0, 0]);
      race.phase = 'racing';
      Object.assign(view, { motionPreference: { matches: true } });
      assert.deepEqual(frame(.1), [0, 0]);
    }
  } finally {
    settings.longboardCamera = original;
    disposeObject(view.scene);
  }
});

test('nitro widens and compresses all vehicle views smoothly without moving their anchors or horizon', () => {
  const track = new Track(); const race = new Race(track); race.phase = 'racing'; race.speed = 80;
  for (const camera of ['follow', 'near', 'close', 'low'] as const) {
    settings.vehicleCamera = camera;
    const view = cameraHarness(track);
    race.boosting = false; view.render(race, idleControls(), 1 / 60);
    const position = view.camera.position.clone(); const rotation = view.camera.quaternion.clone();
    const baseFov = view.camera.fov;
    race.boosting = true; view.render(race, idleControls(), 1 / 60);
    assert.ok(view.camera.fov > baseFov && view.camera.fov < baseFov + 4, 'smooth attack');
    for (let i = 0; i < 60; i++) view.render(race, idleControls(), 1 / 60);
    assert.ok(view.camera.fov > baseFov + 17 && view.camera.fov <= baseFov + 18);
    assert.deepEqual(view.camera.position, position); assert.ok(view.camera.quaternion.equals(rotation));
    assert.deepEqual(view.camera.projectionMatrix.elements.slice(8, 10), [0, 0]);
    const uncompressed = new THREE.PerspectiveCamera(view.camera.fov, view.camera.aspect, view.camera.near, view.camera.far);
    assert.ok(view.camera.projectionMatrix.elements[0] < uncompressed.projectionMatrix.elements[0] * 0.95);
    const identity = view.camera.projectionMatrix.clone().multiply(view.camera.projectionMatrixInverse);
    identity.elements.forEach((value, i) => assert.ok(Math.abs(value - (i % 5 === 0 ? 1 : 0)) < 1e-9));
    race.boosting = false; view.render(race, idleControls(), 1 / 60);
    assert.ok(view.camera.fov > baseFov + 12, 'smooth release');
    for (let i = 0; i < 120; i++) view.render(race, idleControls(), 1 / 60);
    assert.equal(view.camera.fov, baseFov);
  }
  settings.vehicleCamera = 'follow';
});

test('pause, finish, menu, reduced motion and airborne poses clear or suppress sprint presentation', () => {
  const race = new Race(new Track()); const view = cameraHarness(race.track);
  const exhaust = new ExhaustFlames([[0, 0.5, 2.2]]);
  Object.assign(view.car, { exhaust });
  for (const phase of ['paused', 'finished', 'menu', 'countdown'] as const) {
    race.phase = 'racing'; race.boosting = true; view.render(race, idleControls(), 0.1);
    assert.ok(exhaust.group.visible && view.camera.fov > 64);
    race.phase = phase; view.render(race, idleControls(), 0.1);
    assert.equal(exhaust.group.visible, false); assert.equal(view.camera.fov, phase === 'menu' ? 44 : 64);
  }
  race.phase = 'racing'; race.boosting = true;
  Object.assign(view, { motionPreference: { matches: true } });
  view.render(race, idleControls(), 0.1); assert.equal(view.camera.fov, 64);
  const timeline = new RaceTimeline(race); timeline.pose.airborne = true;
  view.render(race, idleControls(), 0.1, timeline.pose); assert.equal(exhaust.group.visible, false);
});

test('camera remains at a fixed distance from the car as frame times change', () => {
  const track = new Track();
  for (const camera of [0, 1]) {
    settings.vehicleCamera = camera === 1 ? 'low' : 'follow';
    const view = cameraHarness(track);
    const race = new Race(track); race.phase = 'racing'; race.placeOnTrack(-2000); race.speed = 250 / 3.6;
    const distances: number[] = [];
    for (let i = 0; i < 180; i++) {
      const dt = [1 / 60, 1 / 30, 1 / 120, 1 / 75][i % 4];
      race.update(dt, { ...idleControls(), throttle: true });
      view.render(race, idleControls(), dt);
      const behind = (view.camera.position.x - view.car.group.position.x) * Math.sin(race.heading)
        + (view.camera.position.z - view.car.group.position.z) * Math.cos(race.heading);
      if (i > 60) distances.push(behind);
    }
    const swing = Math.max(...distances) - Math.min(...distances);
    assert.ok(swing < 0.001, `camera ${camera}: relative distance jumps by ${swing.toFixed(3)} m`);
    assert.ok(Math.abs(distances[0] - (camera === 0 ? 9.5 : -1.55)) < 0.001);
  }
  settings.vehicleCamera = 'follow';
});

test('crossing the gravel shoulder does not introduce a height step', () => {
  const track = new Track();
  for (const side of [-1, 1]) {
    const inside = track.position(200, side * (track.shoulderEdge - 0.001));
    const outside = track.position(200, side * (track.shoulderEdge + 0.001));
    const jump = Math.abs(track.surfaceHeight(inside.x, inside.z) - track.surfaceHeight(outside.x, outside.z));
    assert.ok(jump < 0.02, `2 mm of sideways movement changes height by ${jump.toFixed(3)} m`);
  }
});

test('the production renderer uses the shared interpolated pose for both car and cameras', () => {
  const track = new Track();
  const race = new Race(track); race.phase = 'racing'; race.placeOnTrack(-2000); race.speed = 250 / 3.6;
  const timeline = new RaceTimeline(race);
  timeline.advance(1 / 40, { ...idleControls(), throttle: true, steering: 1 });
  assert.notEqual(timeline.pose.position.z, race.position.z);
  for (const camera of [0, 1]) {
    settings.vehicleCamera = camera === 1 ? 'low' : 'follow';
    const view = cameraHarness(track);
    view.render(race, idleControls(), 1 / 40, timeline.pose);
    assert.equal(view.car.group.position.z, timeline.pose.position.z);
    assert.equal(view.car.group.rotation.y, timeline.pose.heading + timeline.pose.driftAngle);
    view.camera.updateMatrixWorld();
    const direction = view.camera.getWorldDirection(new THREE.Vector3());
    const expectedPitch = camera === 0 ? -2.8 / Math.hypot(29.5, 2.8) : 0;
    assert.ok(Math.abs(direction.y - expectedPitch) < 1e-9, 'horizon pitch stays fixed');
  }
  settings.vehicleCamera = 'follow';
});

test('pause freezes the displayed pose and resume does not jump back a physical tick', () => {
  const race = new Race(new Track()); race.phase = 'racing'; race.placeOnTrack(-2000); race.speed = 30;
  const timeline = new RaceTimeline(race);
  timeline.advance(0.025, { ...idleControls(), throttle: true });
  race.pause(); const frozen = JSON.stringify(timeline.pose);
  timeline.advance(10, idleControls());
  assert.equal(JSON.stringify(timeline.pose), frozen);
  const before = { ...timeline.pose.position };
  race.resume(); timeline.advance(1 / 144, idleControls());
  assert.ok(timeline.pose.position.z < before.z);
  assert.ok(Math.abs(timeline.pose.position.z - before.z) < 0.3);
});

test('rescue and restart discard the old interpolation path', () => {
  const race = new Race(new Track()); race.phase = 'racing'; race.speed = 40;
  const timeline = new RaceTimeline(race);
  timeline.advance(0.025, { ...idleControls(), throttle: true, steering: 1 });
  race.recover(); timeline.reset();
  assert.deepEqual(timeline.pose.position, race.position);
  timeline.advance(0.001, idleControls());
  assert.deepEqual(timeline.pose.position, race.position);
  race.start(); timeline.reset();
  assert.equal(timeline.pose.speed, 0);
  assert.deepEqual(timeline.pose.position, race.position);
});

test('heading interpolation crosses the angle seam without a full camera spin', () => {
  const race = new Race(new Track()); race.phase = 'racing';
  race.placeOnTrack(-2000, 0, Math.PI - 0.001); race.speed = 30;
  const timeline = new RaceTimeline(race);
  timeline.advance(0.025, { ...idleControls(), throttle: true, steering: -1 });
  assert.ok(Math.abs(timeline.pose.heading - Math.PI) < 0.01);
});

test('road camera turns smoothly through bends at all paint rates without steering the car', () => {
  const angleDifference = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  for (const stage of STAGES) {
    const track = new Track(stage);
    const bend = [...track.notes].sort((a, b) => Math.abs(track.curvature(b.distance)) - Math.abs(track.curvature(a.distance)))[0];
    const finalHeadings: number[] = [];
    for (const hz of [30, 60, 90, 144]) {
      const race = new Race(track); race.phase = 'racing'; race.placeOnTrack(bend.distance - 25); race.speed = 35;
      const original = race.heading; const timeline = new RaceTimeline(race);
      const initialCamera = timeline.pose.roadHeading;
      for (let i = 0; i < hz * 2; i++) {
        const previous = timeline.pose.roadHeading;
        timeline.advance(1 / hz, { ...idleControls(), throttle: true });
        assert.ok(Math.abs(angleDifference(timeline.pose.roadHeading, previous)) <= 1.4 / hz + 1e-9);
        assert.ok(Math.abs(angleDifference(race.heading, original)) < 1e-9);
      }
      assert.ok(Math.abs(angleDifference(timeline.pose.roadHeading, initialCamera)) > 0.03, 'camera follows the bending road');
      finalHeadings.push(timeline.pose.roadHeading);
    }
    for (const heading of finalHeadings) assert.ok(Math.abs(angleDifference(heading, finalHeadings[0])) < 1e-8);
  }
});

async function bikeCamera(t: import('node:test').TestContext, track: Track) {
  const bytes = readFileSync(new URL('../public/vehicles/mtb.glb', import.meta.url));
  const gltf = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => gltf);
  const race = new Race(track, MTB), view = cameraHarness(track);
  const bike = new MountainBike(MTB);
  Object.assign(view, { car: bike });
  view.scene.add(bike.group);
  t.after(() => disposeObject(view.scene));
  await new Promise(resolve => setImmediate(resolve));
  return { race, view, bike };
}

test('MTB fence contact shifts the rider inward, counterbalances and settles while still scraping', async t => {
  const track = new Track({ ...MTB_STAGE, jumps: [], points: [
    { x: 0, y: 100, z: 0 }, { x: 0, y: 50, z: -1000 }, { x: 0, y: 0, z: -2000 },
  ] });
  const { race, view, bike } = await bikeCamera(t, track);
  const { helmet, pelvis, torso } = bike.riderModel!;
  const edge = track.boundaryEdge - vehicleClearance(MTB);
  const controls = idleControls();
  const frame = (ticks: number, reduced = false) => {
    for (let i = 0; i < ticks; i++) race.update(1 / 60, controls);
    Object.assign(view, { motionPreference: { matches: reduced } });
    view.render(race, controls, ticks / 60);
    return helmet.position.x;
  };
  for (const side of [-1, 1]) {
    race.phase = 'racing';
    race.placeOnTrack(100, side * (edge - .01), -side * .45);
    race.speed = 18;
    const peak = side * frame(6);
    assert.ok(peak < -.08 && side * pelvis.position.x < -.02 && side * torso.rotation.z > .12);
    race.pause();
    assert.equal(side * frame(0), peak);
    assert.ok(Math.abs(frame(0, true)) < Math.abs(peak) / 2);
    race.resume();
    race.heading = race.travelHeading = 0;
    const rebound = side * frame(17);
    assert.ok(rebound > .02 && rebound < -peak / 2);
    assert.equal(frame(22), 0);
    assert.equal(race.scrapes.get('player')?.lastContact, race.elapsed);
  }
});

test('MTB finish gestures release the grips, keep feet on pedals and fit the shared camera', async t => {
  const track = new Track(MTB_STAGE);
  const { race, view, bike } = await bikeCamera(t, track);
  const rider = bike.riderModel!, fork = bike.group.getObjectByName('Fork') as THREE.Mesh;
  const crank = bike.group.getObjectByName('Crank')!;
  const world = (part: THREE.Object3D) => part.getWorldPosition(new THREE.Vector3());
  const controls = idleControls();
  for (const trick of finishTricks) for (const reduced of [false, true]) for (const side of [-1, 1]) {
    race.reset(); bike.reset();
    race.phase = 'finished';
    race.splits = [1, 2, 3, 4, 5].map(total => ({ time: 1, total, delta: 0 }));
    race.placeOnTrack(track.length + 8, side * 1.7);
    race.finishTrick = trick;
    race.speed = 12;
    const pose = capturePose(race);
    const original = structuredClone(pose);
    let raised = 0;
    view.camera.aspect = side === 1 ? 9 / 19.5 : 16 / 9;
    view.camera.updateProjectionMatrix();
    Object.assign(view, { motionPreference: { matches: reduced } });
    for (let tick = 0; tick <= 30; tick++) {
      race.finishCoastRemaining = 2.5 - tick / 12;
      view.render(race, controls, 1 / 12, pose);
      view.camera.updateMatrixWorld();
      const released = rider.gloves[0].visible;
      assert.equal(released, rider.gloves[1].visible);
      assert.equal(fork.geometry.drawRange.count < fork.geometry.index!.count, released);
      if (!tick) assert.equal(released, false);
      for (let i = 0; i < 2; i++) {
        const sign = i ? 1 : -1;
        const pedal = new THREE.Vector3(sign * .127, 0, -sign * .166).applyQuaternion(crank.quaternion).add(crank.position);
        assert.ok(Math.abs(rider.shoes[i].position.y - pedal.y - .065) < .001);
        assert.ok(Math.abs(rider.shoes[i].position.z - pedal.z - .042) < .001);
      }
      const points = [world(rider.helmet), ...['FrontWheel', 'RearWheel'].map(name =>
        world(bike.group.getObjectByName(name)!).add(new THREE.Vector3(0, -.37, 0)))];
      if (released) points.push(...rider.gloves.map(world));
      for (const point of points) {
        const p = point.project(view.camera);
        assert.ok(Math.abs(p.x) < .95 && Math.abs(p.y) < .95 && Math.abs(p.z) < 1,
          `${trick}, side ${side}, tick ${tick}: ${p.toArray()}`);
      }
      if (reduced) assert.equal(bike.group.rotation.y, pose.heading);
      if (trick === 'victory') {
        const height = world(rider.gloves[1]).y;
        if (tick === 16) raised = height;
        if (tick === 20) assert.ok(reduced ? Math.abs(raised - height) < .04 : raised - height > .18);
      }
      if (trick === 'carve' && !reduced) {
        if (tick === 9) assert.ok(bike.windPose.carve * side < -.7);
        if (tick === 18) assert.ok(bike.windPose.carve * side > .7);
      }
      if (tick === 15 && trick === 'slide' && !reduced) assert.ok(Math.abs(bike.group.rotation.y - pose.heading) > .25);
    }
    assert.deepEqual(pose, original);
    const [left, right] = rider.gloves.map(world), head = world(rider.helmet);
    assert.ok(rider.gloves.every(glove => glove.visible));
    if (trick === 'victory') assert.ok(Math.min(left.y, right.y) > head.y + .1);
    if (trick === 'carve') assert.ok(left.distanceTo(right) > 1.35);
    if (trick === 'slide') assert.ok(Math.abs(left.y - head.y) < .16 && Math.abs(right.y - head.y) < .16);
    if (trick === 'switch') {
      assert.ok(right.y > head.y && left.y < head.y - .3);
      assert.ok(Math.abs(crank.rotation.x + (reduced ? 0 : Math.PI)) < .001);
    }
    bike.reset();
    assert.equal(fork.geometry.drawRange.count, Infinity);
    assert.ok(rider.gloves.every(glove => !glove.visible));
  }
});

test('the finish camera keeps every longboard trick in frame in both stances', () => {
  const track = new Track(DOWNHILL_STAGE), view = cameraHarness(track);
  const board = new LongboardRider(), originalCamera = settings.longboardCamera;
  Object.assign(view, { car: board });
  const point = (name: string) => board.group.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
  try {
    for (const trick of finishTricks) for (const side of [-1, 1]) for (const reduced of [false, true]) {
      const race = new Race(track, LONGBOARD);
      race.phase = 'racing';
      race.speed = 65;
      if (side === 1) race.switchLongboardStance();
      for (let i = 0; i < 100; i++) race.update(1 / 60, { ...idleControls(), tuck: true });
      race.placeOnTrack(track.length - .1, side * (track.boundaryEdge - .9));
      race.splits = [1, 2, 3, 4].map(total => ({ time: 1, total, delta: 0 }));
      race.elapsed = 5;
      const timeline = new RaceTimeline(race);
      timeline.advance(1 / 60, { ...idleControls(), tuck: true });
      assert.ok(race.celebrating);
      race.finishTrick = trick;
      const clock = race.elapsed;
      settings.longboardCamera = side === 1 ? 'low' : 'follow';
      view.camera.aspect = side === 1 ? 9 / 19.5 : 16 / 9;
      view.camera.updateProjectionMatrix();
      Object.assign(view, { motionPreference: { matches: reduced } });
      let raised = 0;
      for (let frame = 0; frame <= 150; frame++) {
        if (frame) timeline.advance(1 / 60, idleControls());
        if (frame % 5) continue;
        view.render(race, idleControls(), 1 / 12, timeline.pose);
        view.camera.updateMatrixWorld();
        const head = point('full-face-helmet'), left = point('left-slide-glove'), right = point('right-slide-glove');
        const deck = point('drop-through-deck');
        for (const p of [head, left, right, deck]) {
          const screen = p.clone().project(view.camera);
          assert.ok(Math.abs(screen.x) < .94 && Math.abs(screen.y) < .94 && Math.abs(screen.z) < 1,
            `${trick}, side ${side}, frame ${frame}: ${screen.toArray()}`);
        }
        if (trick === 'victory' && (frame === 80 || frame === 150)) {
          assert.ok(Math.min(left.y, right.y) > head.y + .12 && left.distanceTo(right) > .6);
          assert.ok(Math.abs(head.project(view.camera).x) < .18);
          if (frame === 80) raised = right.y;
        }
        if (trick === 'victory' && frame === 100) assert.ok(reduced ? Math.abs(raised - right.y) < .04 : raised - right.y > .18);
        const yaw = board.group.rotation.y - timeline.pose.heading - timeline.pose.longboardPose.stanceYaw;
        if (reduced) assert.ok(Math.abs(yaw) < .01 && Math.abs(board.suspension.rotation.z) < .01);
        if (!reduced && trick === 'carve') {
          if (frame === 50) assert.ok(board.suspension.rotation.z < -.06);
          if (frame === 90) assert.ok(board.suspension.rotation.z > .06);
        }
        if (!reduced && trick === 'switch' && frame === 120) assert.ok(Math.abs(Math.abs(yaw) - Math.PI) < .01);
        if (!reduced && trick === 'slide' && frame === 75) {
          assert.ok(Math.abs(yaw) > 1 && point('rider-pelvis').y < deck.y + .7);
        }
        if (frame === 150) {
          if (trick === 'switch') assert.ok(right.y > head.y && left.y < head.y - .35);
          if (trick === 'carve') assert.ok(left.distanceTo(right) > 1.35);
          if (trick === 'slide') assert.ok(Math.abs(right.y - head.y) < .16 && Math.abs(left.y - head.y) < .16);
        }
      }
      assert.equal(race.elapsed, clock);
      assert.ok(race.distance > track.length + 20);
      race.reset();
      view.render(race, idleControls(), 0);
      assert.ok(point('right-slide-glove').y < point('full-face-helmet').y);
    }
  } finally {
    settings.longboardCamera = originalCamera;
    disposeObject(board.group);
    disposeObject(view.scene);
  }
});

test('the finish camera tracks the car while timing and rank stay fixed at the line', () => {
  // A short fixture ends just after a bend, while the camera is still easing out.
  const points = [[0, 22, 100], [0, 22, 40], [10, 22, 0], [35, 22, -10], [40, 22, -35]].map(([x, y, z]) => ({ x, y, z }));
  const track = new Track({ ...getStage('pine'), points }); const race = new Race(track); race.phase = 'racing';
  race.placeOnTrack(track.length - 8); race.speed = 30;
  race.splits = [1, 2, 3, 4].map(total => ({ time: 1, total, delta: 0 })); race.elapsed = 4;
  const timeline = new RaceTimeline(race);
  let before = timeline.pose.roadHeading;
  for (let i = 0; i < 60 && race.phase === 'racing'; i++) {
    before = timeline.pose.roadHeading; timeline.advance(1 / 60, idleControls());
  }
  assert.equal(race.phase, 'finished');
  assert.ok(Math.abs(timeline.pose.roadHeading - before) < 0.003);
  const view = cameraHarness(track, race); view.render(race, idleControls(), 1 / 60, timeline.pose);
  const cameraPosition = view.camera.position.clone(), rank = race.rank;
  const finishDistance = timeline.pose.distance; const finishTime = race.elapsed;
  const finishHeading = timeline.pose.roadHeading;
  timeline.advance(1, idleControls()); view.render(race, idleControls(), 1 / 60, timeline.pose);
  assert.ok(timeline.pose.distance > finishDistance);
  assert.equal(race.elapsed, finishTime);
  assert.equal(timeline.pose.roadHeading, finishHeading);
  assert.ok(view.camera.position.distanceTo(cameraPosition) > 1);
  for (let i = 0; i < 180; i++) timeline.advance(1 / 60, idleControls());
  assert.equal(race.rank, rank);
  assert.equal(race.elapsed, finishTime);
  assert.equal(race.finishTrick, undefined);
  assert.ok(race.distance < track.length + 36);
  const stopped = JSON.stringify(timeline.pose); timeline.advance(1, idleControls());
  assert.equal(JSON.stringify(timeline.pose), stopped);
});

test('vehicle finish pushes in from the open side and frames cars and motorcycles in both orientations', () => {
  const track = new Track({ ...getStage('pine'), points: [{ x: 0, y: 30, z: 0 }, { x: 0, y: 30, z: -360 }] });
  for (const id of ['falcon', 'mega', 'apex']) for (const side of [-1, 1]) {
    const race = new Race(track, getVehicle(id)), view = cameraHarness(track, race);
    race.phase = 'finished';
    race.splits = [1, 2, 3, 4, 5].map(total => ({ time: 1, total, delta: 0 }));
    race.placeOnTrack(track.length, side * 4);
    race.zoomCamera(-150); race.orbitCamera(180, 50);
    const { halfWidth, halfLength, height } = vehicleBody(race.vehicle);
    for (const aspect of [16 / 9, 9 / 19.5]) for (const reduced of [false, true]) {
      view.camera.aspect = aspect;
      view.camera.updateProjectionMatrix();
      Object.assign(view, { motionPreference: { matches: reduced } });
      let first: THREE.Vector3 | undefined;
      for (const t of [0, 1.25, FINISH_COAST_SECONDS]) {
        race.finishCoastRemaining = FINISH_COAST_SECONDS - t;
        view.render(race, idleControls(), 0);
        view.camera.updateMatrixWorld();
        const eye = view.camera.position;
        assert.ok(eye.z < race.position.z && (eye.x - race.position.x) * side < 0);
        assert.equal(view.camera.zoom, 1);
        first ??= eye.clone();
        if (reduced) assert.deepEqual(eye, first);
        else if (t > 0) assert.ok(eye.y < first.y && Math.abs(eye.x - race.position.x) < Math.abs(first.x - race.position.x));
        for (const x of [-halfWidth, halfWidth]) for (const z of [-halfLength, halfLength]) for (const y of [0, height]) {
          const point = new THREE.Vector3(x, y, z).applyMatrix4(view.car.group.matrixWorld).project(view.camera);
          assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1, id + ' ' + point.toArray());
        }
      }
    }
  }
});

test('indoor cameras remain inside outer walls without rotating away from the road', () => {
  for (const stage of STAGES.filter(stage => stage.venue)) for (const camera of ['follow', 'near', 'close', 'low'] as const) {
    const track = new Track(stage); const race = new Race(track); race.phase = 'racing';
    const view = cameraHarness(track); const bounds = track.venueBounds!;
    race.position.z = bounds.maxZ - 3;
    settings.vehicleCamera = camera;
    const timeline = new RaceTimeline(race);
    view.render(race, idleControls(), 1 / 60, timeline.pose); view.camera.updateMatrixWorld();
    assert.ok(view.camera.position.x >= bounds.minX + 0.39 && view.camera.position.x <= bounds.maxX - 0.39);
    assert.ok(view.camera.position.z >= bounds.minZ + 0.39 && view.camera.position.z <= bounds.maxZ - 0.39);
    const direction = view.camera.getWorldDirection(new THREE.Vector3());
    const heading = Math.atan2(-direction.x, -direction.z);
    assert.ok(Math.abs(heading - timeline.pose.roadHeading) < 1e-9);
  }
  settings.vehicleCamera = 'follow';
});

test('jump cameras keep the horizon fixed and soften landing at all paint rates', () => {
  for (const stage of STAGES.filter(stage => stage.jumps)) {
    const endings: number[][] = [];
    for (const hz of [30, 60, 144]) {
      const race = new Race(new Track(stage)); race.phase = 'racing';
      const crest = stage.jumps![0]; race.placeOnTrack(crest.distance - crest.approach - 8); race.speed = 45;
      const timeline = new RaceTimeline(race); const view = cameraHarness(race.track);
      let flight = false; let landed = false; let landingBuffer = 0;
      for (let i = 0; i < 6 * hz; i++) {
        const wasAirborne = race.airborne;
        timeline.advance(1 / hz, { ...idleControls(), throttle: true });
        flight ||= race.airborne;
        if (wasAirborne && !race.airborne && !landed) { landed = true; landingBuffer = timeline.pose.cameraHeight - timeline.pose.position.y; }
        for (const camera of [0, 1]) {
          settings.vehicleCamera = camera === 1 ? 'low' : 'follow'; view.render(race, idleControls(), 1 / hz, timeline.pose); view.camera.updateMatrixWorld();
          const direction = view.camera.getWorldDirection(new THREE.Vector3());
          const expected = camera === 0 ? -2.8 / Math.hypot(29.5, 2.8) : 0;
          assert.ok(Math.abs(direction.y - expected) < 1e-9, 'ramp pitch and landing must not rotate the horizon');
          assert.ok(view.camera.position.y >= race.track.surfaceHeight(view.camera.position.x, view.camera.position.z) + 0.79);
          assert.equal(view.car.group.rotation.x, timeline.pose.pitch);
        }
      }
      assert.ok(flight && landed);
      assert.ok(landingBuffer > 0.5, 'camera settles down after the car lands instead of inheriting the impact');
      endings.push([timeline.pose.position.y, timeline.pose.pitch, timeline.pose.cameraHeight]);
    }
    for (const values of endings) values.forEach((value, i) => assert.ok(Math.abs(value - endings[0][i]) < 1e-8));
  }
  settings.vehicleCamera = 'follow';
});

test('the renderer disconnects tyre marks during flight and reconnects only on contact', () => {
  const race = new Race(new Track(getStage('meadow'))); race.phase = 'racing';
  const view = cameraHarness(race.track, race); const intensities: number[] = [];
  Object.assign(view.car, { vehicle: race.vehicle });
  Object.assign(view, { skidMarks: { update(_left: unknown, _right: unknown, intensity: number) { intensities.push(intensity); } } });
  race.speed = 30; race.handbrake = true; race.driftAngle = 0.7;
  const timeline = new RaceTimeline(race);
  view.render(race, idleControls(), 0, timeline.pose);
  timeline.pose.airborne = true; timeline.pose.airHeight = 4; timeline.pose.position.y += 4;
  view.render(race, idleControls(), 0, timeline.pose);
  timeline.pose.airborne = false; timeline.pose.airHeight = 0; timeline.pose.position.y -= 4;
  view.render(race, idleControls(), 0, timeline.pose);
  assert.ok(intensities[0] > 0); assert.equal(intensities[1], 0); assert.ok(intensities[2] > 0);
});


test('aerial spectator camera follows the selected AI independently of the parked player', () => {
  const track = new Track(); const race = new Race(track); race.start(); race.phase = 'racing';
  race.spectating = true; race.spectatorTarget = 2;
  const car = race.opponents.cars[2]; Object.assign(car.position, track.position(700, 0));
  const view = cameraHarness(track); view.render(race, idleControls(), 1 / 60);
  assert.equal(view.car.group.visible, false);
  assert.equal(view.camera.position.y, car.position.y + 75);
  view.camera.updateMatrixWorld();
  const direction = view.camera.getWorldDirection(new THREE.Vector3());
  const expected = new THREE.Vector3(car.position.x, car.position.y, car.position.z).sub(view.camera.position).normalize();
  assert.ok(direction.distanceTo(expected) < 1e-8);
  const initial = view.camera.position.clone();
  race.zoomCamera(-100); view.render(race, idleControls(), 0);
  assert.ok(view.camera.position.y < initial.y);
  race.orbitCamera(90, -40); view.render(race, idleControls(), 0);
  assert.ok(view.camera.position.distanceTo(initial) > 10);
  view.camera.updateMatrixWorld();
  const focus = new THREE.Vector3().copy(car.position).project(view.camera);
  assert.ok(Math.hypot(focus.x, focus.y) < 1e-8);
  race.resetCameraView(); view.beginCameraReturn();
  for (let i = 0; i < 15; i++) {
    car.position.x += 1;
    view.render(race, idleControls(), 1 / 30);
    view.camera.updateMatrixWorld();
    const point = new THREE.Vector3().copy(car.position).project(view.camera);
    assert.ok(Math.hypot(point.x, point.y) < 1e-8);
  }
  initial.x += 15;
  assert.deepEqual(view.camera.position, initial);
  race.spectating = false; view.render(race, idleControls(), 1 / 60);
  assert.equal(view.car.group.visible, true);
});

test('free spectator view keeps painting until both look and wheel travel have eased back', () => {
  const race = new Race(new Track()); race.spectating = true; race.phase = 'finished';
  const view = cameraHarness(race.track);
  view.render(race, idleControls(), 0);
  const original = view.camera.position.clone(), rotation = view.camera.quaternion.clone();
  view.freeCamera.enter(view.camera);
  view.freeCamera.update(.1, { ...idleCameraControls(), dolly: 25, lookX: 180 }, race.track);
  view.render(race, idleControls(), 0);
  const start = view.camera.position.clone();
  view.freeCamera.restoreView(race.track); view.beginCameraReturn();
  view.render(race, idleControls(), .1);
  assert.ok(view.camera.position.distanceTo(start) < 1);
  assert.ok(view.animating);
  for (let i = 0; i < 6; i++) view.render(race, idleControls(), .075);
  assert.equal(view.animating, false);
  assert.deepEqual(view.camera.position, original);
  assert.ok(view.camera.quaternion.angleTo(rotation) < 1e-6);
});

test('free spectator camera stays independent of racers, then returns to the selected car', () => {
  const track = new Track(); const race = new Race(track); race.start(); race.phase = 'racing';
  race.spectating = true; race.spectatorTarget = 0;
  const view = cameraHarness(track); view.render(race, idleControls(), 1 / 60);
  view.freeCamera.enter(view.camera); const fixedPosition = view.camera.position.clone();
  Object.assign(race.opponents.cars[0].position, track.position(1000, 0));
  view.render(race, idleControls(), 1 / 60);
  assert.deepEqual(view.camera.position, fixedPosition);
  race.phase = 'finished'; view.freeCamera.position.y += 10; view.render(race, idleControls(), 1 / 60);
  assert.equal(view.camera.position.y, fixedPosition.y + 10);
  view.freeCamera.reset(); view.render(race, idleControls(), 1 / 60);
  assert.equal(view.camera.position.x, race.opponents.cars[0].position.x + 20);
});

test('flight omits road effects and keeps wing vapor out of low quality, reduced motion and nose view', () => {
  const track = new Track(getStage('cloud-gates')), race = new Race(track);
  race.phase = 'racing'; race.speed = 150;
  const view = cameraHarness(track);
  const { camera, quality } = settings;
  Object.assign(view, { dust: { update: () => assert.fail('updated road dust') }, skidMarks: { update: () => assert.fail('updated tyre marks') } });
  try {
    settings.camera = 0; settings.quality = 'low';
    const paint = () => {
      race.elapsed += 1 / 60; race.position.z -= 2.5;
      view.render(race, idleControls(), 1 / 60);
      return view.scene.getObjectByName('wing-vapor');
    };
    assert.equal(paint(), undefined);
    settings.quality = 'standard';
    paint(); assert.equal(paint()?.visible, true);
    settings.camera = 1; assert.equal(paint()?.visible, false);
    settings.camera = 0; paint(); assert.equal(paint()?.visible, true);
    Object.assign(view, { motionPreference: { matches: true } });
    assert.equal(paint()?.visible, false);
  } finally {
    settings.camera = camera; settings.quality = quality;
    disposeObject(view.scene); disposeObject(view.car.group);
  }
});

test('open-range cameras clear the terrain and level out over a jump', () => {
  const previous = settings.vehicleCamera;
  try {
    const track = new Track(getStage('open-range'));
    const race = new Race(track); race.start();
    const timeline = new RaceTimeline(race), view = cameraHarness(track);
    const drive = { ...idleControls(), throttle: true };
    let high = false;
    for (let tick = 0; tick < 600 && race.distance < 325; tick++) {
      timeline.advance(1 / 60, drive);
      for (const camera of [0, 1]) {
        settings.vehicleCamera = camera === 1 ? 'low' : 'follow';
        view.render(race, drive, 1 / 60, timeline.pose);
        const { x, y, z } = view.camera.position;
        assert.ok(y >= track.surfaceHeight(x, z) + 0.79);
        if (timeline.pose.airHeight > 4) {
          high = true;
          const direction = view.camera.getWorldDirection(new THREE.Vector3());
          const expected = camera === 0 ? -2.8 / Math.hypot(29.5, 2.8) : 0;
          assert.ok(Math.abs(direction.y - expected) < 1e-8);
          assert.equal(Math.abs(view.car.group.rotation.z), 0);
        }
      }
    }
    assert.ok(high && !race.airborne);
  } finally { settings.vehicleCamera = previous; }
});
