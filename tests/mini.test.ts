import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { eventSelection } from '../src/content/modes.ts';
import { MINI_STAGE, BOOK_TUNNELS } from '../src/content/mini.ts';
import { OFFROAD_VEHICLES, VEHICLES, getVehicle } from '../src/content/vehicles.ts';
import { getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { Race } from '../src/simulation/race.ts';
import { roadProfile } from '../src/simulation/road-profile.ts';
import { settings, recordKey, stageWeather } from '../src/settings.ts';
import { competitionCourses, competitionDialog } from '../src/ui/competition-ui.ts';
import { bindFreeGarage } from '../src/ui/free-ui.ts';
import { selectShowroomVehicle, showroomFinish, showroomModels } from '../src/ui/showroom-catalog.ts';
import { moveWithinTrack } from '../src/simulation/track-collision.ts';
import { VerticalMotion } from '../src/simulation/vertical-motion.ts';
import { buildDesktop, clearDesktopCamera, frameDesktopOblique, frameDesktopOverhead, beneathDesktopRoof } from '../src/render/desktop.ts';
import { CHASE_FOV } from '../src/render/chase-camera.ts';
import { disposeObject } from '../src/render/dispose.ts';

test('Mini keeps its circuit, six entrants, garage and times separate', () => {
  const track = new Track(MINI_STAGE);
  assert.equal(getStage('desktop'), MINI_STAGE);
  assert.ok(track.closed);
  assert.deepEqual(track.sample(0), track.sample(track.length));
  assert.deepEqual(stageWeather(MINI_STAGE, { rain: true, night: true }), { rain: false, night: false });
  for (let d = 0; d < track.length; d += 5) {
    const p = track.position(d);
    assert.ok(Math.abs(track.project(p.x, p.z, d).distance - d) < .001);
    assert.equal(roadProfile(track).height(1, d), 0);
  }
  for (const id of ['relay', 'apex', 'g63', 'gt3rpinky']) {
    const race = new Race(track, getVehicle(id));
    assert.ok(race.isMini && race.hasRoadAI && !race.isMountain);
    assert.equal(race.opponents.cars.length, 5);
    assert.deepEqual(competitionCourses(race), [MINI_STAGE]);
    assert.match(competitionDialog('stage', race, String)!, /书桌大环线/);
    const key = recordKey(race);
    assert.match(key, /desktop-bridge-.*-mini/);
    race.applyDrivingSettings({ ...settings, difficulty: 'medium', aiDifficulty: 'hard' });
    assert.notEqual(key, recordKey(race));
  }
  for (const event of ['free', 'mixed'] as const) {
    const selection = eventSelection(event, 'mini', 'desktop', 'relay');
    assert.notEqual(selection.mode, 'mini');
    assert.notEqual(selection.stage.id, 'desktop');
  }
  assert.notEqual(eventSelection('race', 'classic', 'desktop', 'relay').stage.id, 'desktop');
});

test('Mini garage and showroom preserve every motor vehicle and edition', () => {
  const race = new Race(new Track(MINI_STAGE));
  const html = competitionDialog('garage', race, String)!;
  const tabs = Array.from(html.matchAll(/data-free-category="/g), () => ({
    click() { }, setAttribute() { }, addEventListener(_: string, fn: () => void) { this.click = fn; },
  }));
  assert.equal(tabs.length, 3);
  const grid = { innerHTML: '' };
  bindFreeGarage({ querySelectorAll: () => tabs, querySelector: (s: string) => s === '.catalog-grid' ? grid : null } as unknown as HTMLDialogElement, race);
  const available = tabs.flatMap(tab => {
    tab.click();
    return Array.from(grid.innerHTML.matchAll(/data-vehicle="([^"]+)"/g), match => match[1]);
  });
  const vehicles = [...VEHICLES, ...OFFROAD_VEHICLES];
  assert.deepEqual(available.sort(), vehicles.map(v => v.id).sort());
  for (const vehicle of vehicles) {
    const entry = eventSelection('race', 'mini', 'pine', vehicle.id);
    assert.equal(entry.stage, MINI_STAGE);
    assert.equal(entry.vehicle, vehicle);
    const index = showroomModels.indexOf(vehicle);
    if (index < 0) continue;
    const target = { ...settings, mode: 'mini' as const };
    const mode = selectShowroomVehicle(target, { finish: showroomFinish(index, 0), spray: 'none', sprayPhoto: true });
    assert.equal(mode, 'mini');
    assert.equal(target.miniVehicleId, vehicle.id);
    assert.equal(target.vehicleId, settings.vehicleId);
    assert.equal(target.stageId, settings.stageId);
  }
});

test('same desk coordinates stay on the correct level through the whole crossing', () => {
  const track = new Track(MINI_STAGE);
  const bridge = MINI_STAGE.overpass!;
  const center = track.sample(bridge.distance);
  const race = new Race(track);
  for (const [d, height] of [[bridge.distance, bridge.height], [bridge.under, 0]]) {
    race.placeOnTrack(d, 4);
    assert.equal(race.position.y, height);
    const start = track.sample(d - 3);
    const sweep = moveWithinTrack(track, start, start.tx * 30, start.tz * 30, .2, 1, d - 3);
    assert.ok(!sweep.blocked && Math.abs(sweep.road.distance - (d + 3)) < .1);
    assert.equal(sweep.road.y, height);
    const road = track.project(center.x, center.z, d);
    assert.ok(Math.abs(road.distance - d) < 1);
    assert.equal(track.surfaceHeight(center.x, center.z, d), height);
    for (const lane of [-7, 0, 7]) {
      let reference = d - 62;
      for (let i = -61; i <= 61; i++) {
        const target = track.position(d + i, lane);
        const projection = track.project(target.x, target.z, reference);
        assert.ok(Math.abs(projection.distance - (d + i)) < .5);
        assert.ok(Math.abs(target.y - projection.y) < .1);
        reference = projection.distance;
      }
    }
  }
});

test('all three ruler crests launch at speed, allow a slow crossing and have space to land', () => {
  const track = new Track(MINI_STAGE);
  assert.equal(MINI_STAGE.jumps!.length, 3);
  for (const jump of MINI_STAGE.jumps!) for (const speed of [8, 35]) {
    const motion = new VerticalMotion();
    const dt = 1 / 120, step = dt * speed;
    let peak = 0;
    for (let d = jump.distance - jump.approach; d < jump.distance + 100; d += step) {
      const grade = track.grade(d, 1.3);
      motion.update(dt, {
        height: track.elevation(d), speed, pitch: Math.atan(grade),
        launchVelocity: track.grade(d - step, 1.3) * speed, groundVelocity: grade * speed
      });
      peak = Math.max(peak, motion.clearance);
    }
    assert.equal(motion.airborne, false);
    assert.equal(motion.jumpCount, speed === 8 ? 0 : 1);
    if (speed === 35) assert.ok(peak > .5, String(peak));
  }
});

test('both high views leave the car below centre with a longer view of the straight', () => {
  const camera = new THREE.PerspectiveCamera(CHASE_FOV, 16 / 9, .12, 6500);
  const look = new THREE.Vector3();
  for (const [frame, ahead] of [[frameDesktopOverhead, 60], [frameDesktopOblique, 135]] as const) {
    for (const scale of [.55, 1, 2.5]) {
      frame({ x: 0, z: 0 }, 0, 0, -1, scale, camera.position, look);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      const car = new THREE.Vector3(0, 0, 0).project(camera);
      const road = new THREE.Vector3(0, 0, -ahead * scale).project(camera);
      assert.ok(car.y < -.35 && car.y > -.55);
      assert.ok(road.y > 0 && road.y < 1 && road.z < 1);
    }
  }
});

test('Mini high views keep the road up, including at tunnel and bridge entrances', () => {
  const track = new Track(MINI_STAGE);
  const eye = new THREE.Vector3(), look = new THREE.Vector3();
  const { distance, under } = MINI_STAGE.overpass!;
  for (const d of [100, 174, distance, under, 1840, 1998]) {
    const p = track.sample(d);
    frameDesktopOverhead(p, p.y, p.tx, p.tz, 1, eye, look);
    assert.equal(eye.y, p.y + 66);
    assert.ok((look.x - p.x) * p.tx + (look.z - p.z) * p.tz > 5);
    assert.ok(look.clone().sub(eye).normalize().y < -.97);
    assert.equal(beneathDesktopRoof(p), d === 100 || d === 1840);
    for (const zoom of [.55, 1, 2.5]) {
      frameDesktopOblique(p, p.y, p.tx, p.tz, zoom, eye, look);
      assert.ok((eye.x - p.x) * p.tx + (eye.z - p.z) * p.tz < 0);
      assert.ok((look.x - p.x) * p.tx + (look.z - p.z) * p.tz > 0);
      const angle = Math.asin(look.clone().sub(eye).normalize().y);
      assert.ok(angle < -Math.PI / 5 && angle > -Math.PI / 4);
    }
  }
  for (const t of BOOK_TUNNELS) {
    const exit = t.volumes * 15 + 14;
    const p = { x: t.x - Math.sin(t.heading) * exit, z: t.z - Math.cos(t.heading) * exit };
    assert.ok(!beneathDesktopRoof(p) && beneathDesktopRoof(p, true));
  }
  for (const d of [distance, under]) {
    const p = track.sample(d);
    eye.set(p.x, 18, p.z);
    clearDesktopCamera(eye, look, track, d);
    assert.equal(eye.y, d === distance ? 18 : 11.5);
  }
});

test('desktop geometry keeps the driving corridor clear and covers both tunnels', t => {
  // CPU geometry only. Stub the texture labels without opening a canvas or a renderer.
  const ctx = { beginPath() { }, lineTo() { }, stroke() { }, fillRect() { }, fillText() { } };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ getContext: () => ctx }) } });
  const root = new THREE.Group();
  t.after(() => {
    disposeObject(root);
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  const track = new Track(MINI_STAGE);
  const span = buildDesktop(root, track);
  root.updateMatrixWorld(true);
  const bridge = MINI_STAGE.overpass!;
  for (const lane of [-9, 0, 9]) {
    const p = track.position(bridge.under, lane);
    const up = new THREE.Raycaster(new THREE.Vector3(p.x, .1, p.z), new THREE.Vector3(0, 1, 0));
    assert.ok(up.intersectObject(span)[0]?.distance > 12);
    assert.equal(up.intersectObject(root.getObjectByName('mini-supports')!).length, 0);
  }
  for (const jump of MINI_STAGE.jumps!) {
    for (const d of [jump.distance - 20, jump.distance, jump.distance + 16]) {
      const p = track.position(d);
      const down = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + 1, p.z), new THREE.Vector3(0, -1, 0));
      const top = down.intersectObject(root.getObjectByName('mini-tape')!)[0];
      assert.ok(top && Math.abs(top.point.y - p.y) < .14);
    }
  }
  const { minX, minZ, maxX, maxZ } = track.venueBounds!;
  const desk = root.getObjectByName('mini-maple') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  assert.equal(desk.geometry.parameters.width, maxX - minX);
  assert.equal(desk.geometry.parameters.height, maxZ - minZ);
  assert.ok(maxX - minX < 650 && maxZ - minZ < 600);
  assert.ok(desk.material.map && desk.material.bumpMap === desk.material.map);
  const light = desk.geometry.attributes.color;
  let dark = Infinity, bright = 0;
  for (let i = 0; i < light.count; i++) {
    dark = Math.min(dark, light.getX(i));
    bright = Math.max(bright, light.getX(i));
  }
  assert.ok(bright - dark > .4);
  let meshes = 0, triangles = 0;
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    meshes++;
    triangles += mesh.geometry.index.count / 3;
    const pos = mesh.geometry.attributes.position;
    if (mesh.parent?.name !== 'mini-stationery') return;
    for (let i = 0; i < pos.count; i++) {
      // Tall props must also stay off the driving line in the overhead view.
      assert.ok(pos.getX(i) >= minX && pos.getX(i) <= maxX && pos.getZ(i) >= minZ && pos.getZ(i) <= maxZ);
      const p = track.project(pos.getX(i), pos.getZ(i));
      assert.ok(Math.abs(p.lane) > track.boundaryEdge, 'obstruction at ' + p.distance);
    }
  });
  assert.ok(meshes <= 12 && triangles < 120000);
  const roofs = root.getObjectByName('mini-book-roofs')!;
  // Check the sightline to the roof of the car at both tunnel exits and the
  // underpass, including maximum zoom-out.
  for (const d of [100, 143, 155, bridge.under, bridge.under + 18, 1840, 1893, 1910]) {
    const p = track.sample(d);
    for (const frame of [frameDesktopOverhead, frameDesktopOblique]) for (const zoom of [.55, 1, 2.5]) {
      const eye = new THREE.Vector3(), look = new THREE.Vector3();
      frame(p, p.y, p.tx, p.tz, zoom, eye, look);
      const toCar = new THREE.Vector3(p.x, p.y + 1, p.z).sub(eye);
      const ray = new THREE.Raycaster(eye, toCar.clone().normalize(), 0, toCar.length());
      const visible = root.children.filter(item => !(item === roofs && beneathDesktopRoof(p, frame === frameDesktopOblique))
        && !(item === span && Math.abs(d - bridge.under) < 38));
      assert.equal(ray.intersectObjects(visible).length, 0, frame.name + ' blocked at ' + d);
    }
  }
  for (const tunnel of BOOK_TUNNELS) {
    const d = track.project(tunnel.x, tunnel.z).distance;
    for (const lane of [-track.boundaryEdge, 0, track.boundaryEdge]) {
      const p = track.position(d, lane);
      const ray = new THREE.Raycaster(new THREE.Vector3(p.x, 0, p.z), new THREE.Vector3(0, 1, 0));
      const hit = ray.intersectObject(roofs)[0];
      assert.ok(hit && hit.distance >= 11.9);
    }
  }
});

test('extended chase camera clears the start arch and both book stacks', () => {
  const track = new Track(MINI_STAGE);
  for (const portal of [{ x: 0, z: 0 }, ...BOOK_TUNNELS]) {
    const d = track.project(portal.x, portal.z).distance;
    for (const side of [-1, 1]) {
      const p = track.position(d, 18 * side);
      const eye = new THREE.Vector3(p.x, 14, p.z);
      const look = new THREE.Vector3(portal.x, 5, portal.z);
      clearDesktopCamera(eye, look);
      assert.ok(eye.y < (portal.z === 0 ? 8.2 : 12));
      assert.ok(Math.abs(track.project(eye.x, eye.z).lane) < 11.5);
    }
  }
});
