import test from 'node:test';
import assert from 'node:assert/strict';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { getVehicle, LONGBOARD, PROCEDURAL_VEHICLES, vehicleClearance } from '../src/content/vehicles.ts';
import { FALL_SECONDS, OncomingCar } from '../src/simulation/downhill-traffic.ts';
import { idleControls, Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { longboardDriveState } from '../src/ui/longboard-ui.ts';

const step = 1 / 60;
function straight() {
  const track = new Track({ ...DOWNHILL_STAGE, points: [
    { x: 0, y: 100, z: 0 }, { x: 0, y: 50, z: -1000 }, { x: 0, y: 0, z: -2000 },
  ] });
  const race = new Race(track, LONGBOARD);
  race.phase = 'racing';
  return race;
}

test('uphill traffic stays out of other modes, the starting grid, and the standings', () => {
  assert.equal(new Race(new Track()).downhillTraffic, undefined);
  const race = straight();
  const traffic = race.downhillTraffic!;
  race.update(step, idleControls());
  assert.equal(traffic.car, undefined);
  race.placeOnTrack(155);
  race.update(step, idleControls());
  const car = traffic.car!;
  assert.ok(car && car.start - race.distance > 240);
  assert.ok(car.distanceAt(1) < car.start);
  assert.equal(race.standings.length, 6);
  traffic.update(race.track, 500, 2);
  assert.equal(traffic.car, undefined);
  traffic.update(race.track, 1100, 3);
  assert.ok(traffic.car && traffic.car !== car);
  race.reset();
  assert.equal(traffic.car, undefined);
});

test('occasional uphill motorcycles and cars cycle independently across restarts', () => {
  const race = straight(), traffic = race.downhillTraffic!;
  let lastBike = -1;
  const encounters = Array.from({length: 70}, (_, i) => {
    traffic.reset();
    traffic.update(race.track, 155, 0);
    const car = traffic.car!;
    if (car.vehicle.mode === 'motorcycle') {
      assert.ok(lastBike < 0 ? i < 6 : i - lastBike >= 4 && i - lastBike <= 7);
      lastBike = i;
    }
    traffic.update(race.track, 240, 1);
    assert.equal(traffic.car, car);
    return car.vehicle;
  });
  for (const mode of ['car', 'motorcycle']) {
    const pool = PROCEDURAL_VEHICLES.filter(v => v.mode === mode);
    const drawn = encounters.filter(v => v.mode === mode);
    assert.ok(drawn.length >= pool.length * 2);
    for (let i = 0; i + pool.length <= drawn.length; i += pool.length) {
      assert.deepEqual(new Set(drawn.slice(i, i + pool.length)), new Set(pool));
      if (i && pool.length > 1) assert.notEqual(drawn[i], drawn[i-1]);
    }
  }
});

test('a near miss beside a hatchback hits a wider truck, which also makes earlier head-on contact', () => {
  const { track } = straight();
  const hit = (id: string, lane: number) => new OncomingCar(106, 0, lane, 18, getVehicle(id)).contact(track, {
    id: 'player', vehicle: LONGBOARD, heading: track.headingAt(100),
    before: track.position(100, 0), after: track.position(107, 0),
  }, 107, 0, .1);
  assert.equal(hit('swift', 1.4), undefined);
  assert.equal(hit('apex', 1.1), undefined);
  assert.ok(hit('swift', 1.1) !== undefined);
  assert.ok(hit('apex', 0)! > hit('swift', 0)!);
  assert.ok(hit('nomad', 1.4) !== undefined);
  assert.ok(hit('nomad', 0)! < hit('swift', 0)!);
});

test('each uphill vehicle uses its own body, wheel scale and shadow without retaining old meshes', async () => {
  const { Mesh } = await import('three');
  const { OncomingCarView } = await import('../src/render/oncoming-car.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const { WHEEL_RADIUS } = await import('../src/content/wheel-layout.ts');
  const { track } = straight(), view = new OncomingCarView();
  let disposed = 0, built = 0;
  try {
    for (const vehicle of PROCEDURAL_VEHICLES.filter(v => v.mode === 'car')) {
      const car = new OncomingCar(100, 0, -2, 16, vehicle);
      view.update(track, car, .5);
      assert.equal(disposed, built++);
      const [body, axles, shadow] = view.group.children;
      assert.equal(view.group.children.length, 3);
      assert.equal(body.name, 'uphill-' + vehicle.id);
      assert.deepEqual(view.group.scale.toArray(), vehicle.scale);
      assert.equal(shadow.name, 'rally-contact-shadow');
      assert.equal(axles.children.length, 4);
      const panel = body.children.find(part => part instanceof Mesh)!;
      panel.geometry.addEventListener('dispose', () => disposed++);
      view.update(track, car, 1);
      assert.equal(view.group.children[0], body);
      for (const wheel of axles.children) {
        assert.ok(Math.abs(wheel.rotation.x + 16 / (WHEEL_RADIUS * vehicle.scale[1])) < 1e-6);
      }
    }
  } finally { disposeObject(view.group); }
  assert.equal(disposed, built);
});

test('uphill bikes reuse the leaning rider and rolling wheels, pause and release them on car change', async () => {
  const { Box3, Mesh } = await import('three');
  const { OncomingCarView } = await import('../src/render/oncoming-car.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const { BIKE_WHEEL_RADIUS } = await import('../src/content/wheel-layout.ts');
  const view = new OncomingCarView(), track = new Track(DOWNHILL_STAGE);
  const bend = track.distances.find(d => d > 100 && Math.abs(track.curvature(d)) > .002)!;
  assert.ok(bend);
  try {
    for (const vehicle of PROCEDURAL_VEHICLES.filter(v => v.mode === 'motorcycle')) {
      const car = new OncomingCar(bend + 18.4, 1, 2, 16, vehicle);
      view.update(track, car, 2);
      const [bike] = view.group.children;
      assert.equal(view.group.children.length, 1);
      assert.equal(bike.name, 'motorcycle-' + vehicle.id);
      assert.deepEqual(view.group.scale.toArray(), [1, 1, 1]);
      assert.deepEqual(bike.scale.toArray(), vehicle.scale);
      assert.ok(bike.getObjectByName('motorcycle-shadow'));
      const chassis = bike.getObjectByName('Lean pivot')!.children[0];
      assert.ok(chassis.rotation.z * track.curvature(bend) < 0);
      const visor = bike.getObjectByName('motorcycle-glass')!;
      assert.ok(visor instanceof Mesh);
      assert.ok(new Box3().setFromBufferAttribute(visor.geometry.attributes.position).max.y > 1.8);
      const front = bike.getObjectByName('front-wheel')!, rear = bike.getObjectByName('rear-wheel')!;
      const spin = front.rotation.x;
      assert.ok(Math.abs(spin + 16 / (BIKE_WHEEL_RADIUS * vehicle.scale[1])) < 1e-6);
      view.update(track, car, 2);
      assert.equal(front.rotation.x, spin);
      assert.equal(rear.rotation.x, spin);
      view.update(track, car, 2.1);
      assert.ok(front.rotation.x < spin);
      let disposed = false;
      visor.geometry.addEventListener('dispose', () => { disposed = true; });
      view.update(track, new OncomingCar(500, 3, -2, 15, getVehicle('nomad')), 3);
      assert.ok(disposed && !bike.parent);
      assert.equal(view.group.children[0].name, 'uphill-nomad');
    }
  } finally { disposeObject(view.group); }
});

test('a swept hit stops at contact before a gate and preserves the exact lane during recovery', () => {
  const race = straight();
  const traffic = race.downhillTraffic!;
  race.splits.push({ total: 20, time: 20, delta: 0 });
  race.elapsed = 30;
  const gate = race.nextCheckpointDistance;
  race.placeOnTrack(gate - 4, -2.5);
  race.speed = 80;
  traffic.car = new OncomingCar(gate + 2, race.elapsed, -2.5, 18);
  assert.match(longboardDriveState(race)!, /左侧来车/);
  const boost = { ...idleControls(), nitro: true, tuck: true };
  race.update(.1, boost);
  assert.ok(traffic.fall);
  assert.ok(race.distance > gate - 4 && race.distance < gate);
  assert.equal(race.splits.length, 1);
  assert.equal(race.speed, 0);
  assert.equal(race.boosting || race.tucking || race.crashed, false);
  const { distance, elapsed, nitro } = race;
  const position = { ...race.position };
  race.pause();
  race.update(2, boost);
  assert.equal(race.elapsed, elapsed);
  race.resume();
  race.recover();
  const rival = race.opponents.cars[0], previous = rival.distance;
  for (let i = 0; i < FALL_SECONDS * 60 && traffic.fall; i++) race.update(step, boost);
  assert.equal(traffic.fall, undefined);
  assert.ok(rival.distance > previous);
  assert.equal(race.distance, distance);
  assert.deepEqual(race.position, position);
  assert.equal(race.lane, -2.5);
  assert.equal(race.nitro, nitro);
  assert.equal(race.penalty, 0);
  assert.equal(race.phase, 'racing');
  race.update(step, idleControls());
  assert.ok(race.distance > distance && race.speed > 0);
  assert.equal(traffic.fall, undefined);
});

test('a clean pass does not stop the board, and resetting mid-fall clears the hazard', () => {
  const race = straight();
  const traffic = race.downhillTraffic!;
  race.placeOnTrack(100, 2);
  race.speed = 75;
  traffic.car = new OncomingCar(105, 0, -2, 18);
  race.update(.1, idleControls());
  assert.equal(traffic.fall, undefined);
  assert.ok(race.speed > 70);
  traffic.car = new OncomingCar(race.distance + 3, race.elapsed, 2, 18);
  race.update(step, idleControls());
  assert.ok(traffic.fall);
  race.reset();
  assert.equal(traffic.fall, undefined);
  assert.equal(traffic.car, undefined);
});

test('the uphill car launches the rider and rolling board separately, then both reset in either stance', async () => {
  const { Box3, Vector3 } = await import('three');
  const { LongboardRider } = await import('../src/render/longboard.ts');
  const { OncomingCarView } = await import('../src/render/oncoming-car.ts');
  const { idleLongboardPose } = await import('../src/simulation/longboard-motion.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const car = new OncomingCarView();
  const board = new LongboardRider();
  try {
    car.update(straight().track, new OncomingCar(100, 0, 2, 15), 1);
    assert.ok(Math.abs(car.group.position.z + 85) < 1e-6);
    const direction = new Vector3(0, 0, -1).applyQuaternion(car.group.quaternion);
    assert.ok(direction.z > .99 && direction.y > 0);

    const rider = board.group.getObjectByName('downhill-athlete')!;
    const deck = board.group.getObjectByName('drop-through-deck')!;
    const assembly = board.group.getObjectByName('rolling-longboard')!;
    const centre = () => deck.getWorldPosition(new Vector3());
    const wheel = () => board.wheels[0].getWorldPosition(new Vector3());
    for (const stanceYaw of [0, Math.PI]) {
      const pose = { ...idleLongboardPose(), stanceYaw };
      board.group.rotation.y = stanceYaw;
      const bounds = (time?: number) => {
        board.setFall(time === undefined ? undefined : { startedAt: 0, cause: 'car', severity: 1, side: 1 }, time ?? 0, stanceYaw, false);
        board.update(0, 0, 0, false, false, 0, false, false, pose);
        board.group.updateMatrixWorld(true);
        return new Box3().setFromObject(rider, true);
      };
      const rest = bounds();
      const start = centre(), spacing = wheel().distanceTo(start);
      const air = bounds(.7);
      assert.ok(air.min.y > 2 && air.max.z < -1);
      assert.ok(centre().y > 1 && centre().z < -2);
      assert.ok(Math.abs(wheel().distanceTo(centre()) - spacing) < 1e-6);
      assert.ok(assembly.quaternion.angleTo(rider.quaternion) > .5);
      const firstTouch = bounds(1.18);
      const contact = centre();
      assert.ok(firstTouch.min.y > .5 && contact.y < .2);
      bounds(1.3);
      assert.ok(centre().y > contact.y + .1);
      bounds(1.44);
      const rolling = centre();
      assert.ok(rolling.z < contact.z - 1 && rolling.y < .2);
      let riderTouch = 0;
      for (const time of [1.6, 1.85, FALL_SECONDS - step]) {
        const landing = bounds(time);
        assert.ok(rider.visible && landing.min.y >= -.005 && landing.min.y < .05);
        assert.ok(landing.max.y < .65);
        if (time === 1.6) riderTouch = landing.min.z;
        else assert.ok(landing.min.z < riderTouch);
      }
      const stop = centre();
      assert.ok(stop.z < rolling.z - 1 && stop.y < .2 && Math.abs(stop.x - board.fallCenter.x * Math.cos(stanceYaw)) > 2);
      bounds(FALL_SECONDS - .1);
      assert.ok(centre().distanceTo(stop) < 1e-6);
      assert.deepEqual(bounds(), rest);
      assert.ok(centre().distanceTo(start) < 1e-6 && assembly.quaternion.w === 1);
      assert.equal(rider.parent, board.suspension);
      bounds(.45);
      assert.deepEqual(bounds(), rest, 'resetting in flight restores the rider and deck');
      assert.ok(centre().distanceTo(start) < 1e-6);
    }
  } finally {
    disposeObject(board.group);
    disposeObject(car.group);
  }
});

function placeRival(race: Race, index: number, distance: number, lane: number, speed: number) {
  const rival = race.opponents.cars[index];
  Object.assign(rival, { distance, lane, targetLane: lane, speed, planIn: 3 });
  rival.heading = race.track.positionInto(rival.position, distance, lane);
  return rival;
}

test('harder player and AI impacts keep gaining height and distance through boost speeds', async () => {
  const { LongboardRider } = await import('../src/render/longboard.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const board = new LongboardRider();
  try {
    for (const ai of [false, true]) {
      let height = 0, reach = 0, spin = 0, boardReach = 0;
      const deck = board.group.getObjectByName('rolling-longboard')!;
      for (const speed of [8, 30, 60, 81, 100]) {
        const race = straight();
        const lane = 2;
        race.downhillTraffic!.car = new OncomingCar(102, 0, lane, 18);
        if (ai) {
          placeRival(race, 0, 100, lane, speed);
        } else {
          race.placeOnTrack(100, lane);
          race.speed = speed;
        }
        race.update(step, idleControls());
        const fall = ai ? race.opponents.cars[0].fall : race.downhillTraffic!.fall;
        assert.ok(fall && fall.cause === 'car');
        board.setFall(fall, fall.startedAt + .65, 0, false);
        assert.ok(board.fallCenter.y > height);
        height = board.fallCenter.y;
        board.setFall(fall, fall.startedAt + FALL_SECONDS - step, 0, false);
        const rotation = Math.abs(board.group.getObjectByName('downhill-athlete')!.rotation.x);
        assert.ok(-board.fallCenter.z > reach && rotation >= spin - 1e-6);
        reach = -board.fallCenter.z;
        spin = rotation;
        assert.ok(-deck.position.z > boardReach && -deck.position.z > reach);
        boardReach = -deck.position.z;
      }
      assert.ok(reach > 14 && spin > 4 * Math.PI);
    }
  } finally {
    disposeObject(board.group);
  }
});

test('AI riders allow more room to pass wider oncoming vehicles', () => {
  function avoidance(id: string) {
    const race = straight();
    race.placeOnTrack(25, 0);
    const rider = placeRival(race, 0, 100, 0, 32);
    rider.planIn = 0;
    race.downhillTraffic!.car = new OncomingCar(180, 0, .5, 18, getVehicle(id));
    race.update(step, idleControls());
    return Math.abs(rider.targetLane - .5);
  }
  assert.ok(avoidance('nomad') > avoidance('swift'));
  assert.ok(avoidance('swift') > avoidance('apex'));
});

test('an AI hit stops only that board, keeps its place in the standings and resumes at contact', async () => {
  const race = straight();
  race.placeOnTrack(75, 0);
  const rider = placeRival(race, 0, 100, -2.5, 70);
  const safe = placeRival(race, 1, 98, 2.5, 35);
  race.downhillTraffic!.car = new OncomingCar(106, 0, -2.5, 18);
  race.update(.1, idleControls());
  assert.ok(rider.fall);
  assert.equal(safe.fall, undefined);
  assert.equal(race.downhillTraffic!.fall, undefined);
  assert.ok(rider.distance > 100 && rider.distance < 104);
  assert.equal(rider.speed, 0);
  const distance = rider.distance, contact = { ...rider.position };
  const fall = rider.fall;
  race.pause();
  race.update(3, idleControls());
  assert.equal(rider.fall, fall);
  race.resume();
  for (let i = 0; i < 35; i++) race.update(step, idleControls());
  assert.deepEqual(rider.position, contact);
  assert.ok(safe.distance > rider.distance);
  assert.equal(race.standings.find(row => row.id === rider.id)?.distance, distance);
  assert.equal(race.standings.length, 6);

  const { RivalCars } = await import('../src/render/rivals.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const fleet = new RivalCars('longboard');
  try {
    fleet.update(race, race.opponents.cars, step);
    const athlete = fleet.group.children[0].getObjectByName('downhill-athlete')!;
    const board = fleet.group.children[0].getObjectByName('rolling-longboard')!;
    assert.ok(athlete.position.y > 2);
    assert.ok(board.position.y > .5 && board.position.z < -1);
    assert.equal(fleet.group.children[1].getObjectByName('rolling-longboard')!.position.length(), 0);
    assert.equal(fleet.group.children[1].getObjectByName('downhill-athlete')!.position.length(), 0);
    while (rider.fall && race.elapsed < FALL_SECONDS + .2) race.update(step, idleControls());
    assert.equal(rider.fall, undefined);
    assert.ok(Math.abs(race.elapsed - fall.startedAt - FALL_SECONDS) <= step);
    assert.deepEqual(rider.position, contact);
    assert.equal(rider.lane, -2.5);
    fleet.update(race, race.opponents.cars, step);
    assert.equal(athlete.position.length(), 0);
    assert.equal(board.position.length(), 0);
    race.update(step, idleControls());
    assert.ok(rider.distance > distance && rider.speed > 0);
  } finally {
    disposeObject(fleet.group);
  }
});

test('an uphill motorcycle can hit the player and a trailing AI while the next lane stays clear', () => {
  const race = straight();
  race.placeOnTrack(110, 2);
  race.speed = 35;
  const behind = placeRival(race, 0, 98, 2, 5);
  const clear = placeRival(race, 1, 98, -2, 5);
  const traffic = race.downhillTraffic!;
  traffic.car = new OncomingCar(114, 0, 2, 18, getVehicle('trail'));
  for (let i = 0; i < 60; i++) race.update(step, idleControls());
  assert.ok(traffic.fall && behind.fall && behind.fall.startedAt > traffic.fall.startedAt);
  assert.equal(clear.fall, undefined);
  const contact = race.distance;
  for (let i = 0; i < 150 && traffic.fall; i++) race.update(step, idleControls());
  assert.equal(traffic.fall, undefined);
  assert.equal(race.distance, contact);
});

test('one uphill car can hit two trailing AI riders while the player is still down', () => {
  const race = straight();
  race.placeOnTrack(110, 2);
  race.speed = 35;
  const first = placeRival(race, 0, 98, 2, 5);
  const second = placeRival(race, 1, 84, 2, 5);
  race.downhillTraffic!.car = new OncomingCar(113, 0, 2, 18);
  for (let i = 0; i < 95; i++) race.update(step, idleControls());
  assert.ok(race.downhillTraffic!.fall && first.fall && second.fall);
  assert.ok(race.downhillTraffic!.fall.startedAt < first.fall.startedAt && first.fall.startedAt < second.fall.startedAt);
  while (race.elapsed < FALL_SECONDS + .1) race.update(step, idleControls());
  assert.equal(race.downhillTraffic!.fall, undefined);
  assert.ok(first.fall && second.fall);
  race.reset();
  assert.ok(race.opponents.cars.every(rider => !rider.fall));
});

test('spectating keeps the uphill car active for riders behind the leader', () => {
  const race = straight();
  race.spectating = true;
  placeRival(race, 0, 240, 2, 15);
  const rider = placeRival(race, 1, 160, -2, 25);
  race.update(step, idleControls());
  assert.ok(race.downhillTraffic!.car);
  race.downhillTraffic!.car = new OncomingCar(163, race.elapsed, -2, 18);
  race.update(step, idleControls());
  assert.ok(rider.fall);
  assert.equal(race.downhillTraffic!.fall, undefined);
  assert.equal(race.distance, 0);
});

test('riding the shoulder matches the centre until the board hits either rail', () => {
  for (const side of [-1, 1]) {
    const centre = straight(), shoulder = straight();
    const edge = shoulder.track.boundaryEdge - vehicleClearance(LONGBOARD);
    centre.placeOnTrack(100);
    shoulder.placeOnTrack(100, side * (edge - .01));
    centre.speed = shoulder.speed = 30;
    for (let i = 0; i < 60; i++) {
      centre.update(step, idleControls());
      shoulder.update(step, idleControls());
      assert.equal(shoulder.railImpact, 0);
      assert.equal(shoulder.speed, centre.speed);
      assert.equal(shoulder.integrity, 100);
    }
    assert.match(longboardDriveState(shoulder)!, /重力滑行/);
    shoulder.heading = shoulder.travelHeading = -side * .3;
    shoulder.update(step, idleControls());
    assert.ok(shoulder.railImpact > 0);
    assert.ok(shoulder.speed < centre.speed && shoulder.integrity < 100);
  }
});

test('a shallow scrape slides along either rail and leaves room to steer away at speed', () => {
  for (const sign of [-1, 1]) {
    const race = straight();
    const edge = race.track.boundaryEdge - vehicleClearance(LONGBOARD);
    race.placeOnTrack(100, sign * (edge - .02), -sign * Math.PI / 18);
    race.speed = 60;
    race.update(.1, idleControls());
    assert.ok(Math.abs(race.lane - sign * edge) < .002);
    assert.ok(race.distance > 105, 'use the remaining tick after first contact');
    assert.ok(race.speed > 48 && race.speed < 60);
    for (let i = 0; i < 54; i++) {
      race.update(step, { ...idleControls(), steering: -sign });
      assert.ok(Math.abs(race.lane) <= edge + .001);
      assert.equal(race.downhillTraffic!.fall, undefined);
    }
    assert.ok(Math.abs(race.lane) < edge - .1 && race.speed > 0);
  }
});

test('a rail brush loads once, catches with the arms, and settles during continuous contact', () => {
  for (const side of [-1, 1]) {
    const race = straight();
    const edge = race.track.boundaryEdge - vehicleClearance(LONGBOARD);
    race.placeOnTrack(100, side * (edge - .01), -side * .18);
    race.speed = 30;
    const pose = race.longboardPose;
    const advance = (steps: number) => {
      for (let i = 0; i < steps; i++) race.update(step, idleControls());
    };
    advance(6);
    const first = side * pose.railSway;
    assert.ok(first > .4 && first < 1);
    assert.ok(side * pose.railBrace > 0 && side * pose.railBrace < first);
    race.pause();
    advance(5);
    assert.equal(side * pose.railSway, first);
    race.resume();
    advance(6);
    assert.ok(side * pose.railBrace > side * pose.railSway);
    advance(11);
    assert.ok(side * pose.railSway < 0 && Math.abs(pose.railSway) < .35 * first);
    advance(35);
    assert.ok(Math.abs(race.lane - side * edge) < .002);
    assert.equal(pose.railSway, 0);
    assert.equal(pose.railBrace, 0);
    assert.equal(race.downhillTraffic!.fall, undefined);
    race.heading = race.travelHeading = side * .22;
    advance(16);
    race.heading = race.travelHeading = -side * .24;
    for (let i = 0; i < 60 && !pose.railSway; i++) advance(1);
    assert.ok(side * pose.railSway > 0, 'a separate contact can trigger again');
    race.reset();
    assert.equal(pose.railSway, 0);
    assert.equal(race.railBrush, undefined);
  }
});

test('a harder rail hit mid-brace keeps the rider on the board', () => {
  const race = straight();
  race.placeOnTrack(100, race.track.boundaryEdge - vehicleClearance(LONGBOARD) - .01, -.16);
  race.speed = 35;
  race.update(.1, idleControls());
  assert.ok(race.longboardPose.railSway > 0);
  race.heading = race.travelHeading = -Math.PI / 3;
  race.update(step, idleControls());
  assert.equal(race.downhillTraffic!.fall, undefined);
  assert.ok(race.longboardPose.railSway > 0 && race.longboardPose.railBrace > 0);
  assert.ok(race.scrapes.get('player')!.railImpact! > 20);
});

test('steeper rail hits increase speed loss without triggering a fall', () => {
  let previous = 45;
  for (const degrees of [18, 22, 60, 90]) {
    const race = straight();
    const edge = race.track.boundaryEdge - vehicleClearance(LONGBOARD);
    race.placeOnTrack(100, edge - .02, -degrees * Math.PI / 180);
    race.speed = 45;
    race.update(step, idleControls());
    assert.equal(race.downhillTraffic!.fall, undefined);
    assert.ok(race.speed > 0 && race.speed < previous);
    assert.ok(race.scrapes.has('player') && Math.abs(race.railBrush!.impulse) <= 1);
    previous = race.speed;
  }
});

test('slow steep contacts and gentle AI shoves do not launch riders', () => {
  const race = straight();
  const edge = race.track.boundaryEdge - vehicleClearance(LONGBOARD);
  race.placeOnTrack(100, edge - .02, -Math.PI / 3);
  race.speed = 7;
  const rival = placeRival(race, 0, 60, -edge + .01, 18);
  rival.collisionVelocity.x = -3;
  for (let i = 0; i < 12; i++) race.update(step, idleControls());
  assert.equal(race.downhillTraffic!.fall, undefined);
  assert.equal(rival.fall, undefined);
  assert.ok(race.distance > 100 && race.speed > 0 && race.lane <= edge);
  assert.ok(rival.distance > 60 && rival.lane >= -edge);
});

test('a hard strike slides along either rail and the player stays in control', () => {
  for (const sign of [-1, 1]) {
    const race = straight();
    const edge = race.track.boundaryEdge - vehicleClearance(race.vehicle);
    race.placeOnTrack(100, sign * (edge - .15), -sign * Math.PI / 4);
    race.speed = 48;
    race.update(.1, idleControls());
    assert.equal(race.downhillTraffic!.fall, undefined);
    assert.ok(race.distance > 103 && race.speed > 0);
    assert.ok(Math.abs(race.lane - sign * edge) < .002);
    assert.ok(race.scrapes.has('player') && !race.airborne);
    assert.equal(race.penalty, 0);
    for (let i = 0; i < 120; i++) race.update(step, { ...idleControls(), throttle: true, steering: -sign });
    assert.ok(!race.downhillTraffic!.fall && race.speed > 0 && Math.abs(race.lane) < edge - .05);
  }
});

test('a rival pushed against the rail keeps rolling during play and spectating', () => {
  for (const spectating of [false, true]) {
    const race = straight();
    race.spectating = spectating;
    race.placeOnTrack(38, race.track.roadWidth / 2 + .1);
    race.speed = 14;
    const rival = placeRival(race, 0, 100, 0, 18);
    const edge = race.track.boundaryEdge - vehicleClearance(rival.vehicle);
    rival.lane = rival.targetLane = edge - .03;
    rival.collisionVelocity.x = 8;
    race.update(step, idleControls());
    assert.equal(race.downhillTraffic!.fall, undefined);
    assert.equal(rival.fall, undefined);
    assert.ok(race.scrapes.has(rival.id) && rival.distance > 100 && !rival.airborne);
    rival.targetLane = 0;
    for (let i = 0; i < 40; i++) race.update(step, idleControls());
    assert.ok(!rival.fall && rival.speed > 0 && rival.lane < edge - .05);
  }
});

test('a sideways pack collision can pin a board to a rail without throwing either rider', () => {
  const race = straight();
  const edge = race.track.boundaryEdge - vehicleClearance(LONGBOARD);
  const rival = placeRival(race, 0, 100, edge - .03, 18);
  race.placeOnTrack(rival.distance, edge - 1.08, -Math.PI / 2);
  race.speed = 20;
  race.update(step, idleControls());
  assert.equal(rival.fall, undefined);
  assert.equal(race.downhillTraffic!.fall, undefined);
  assert.ok(rival.lane <= edge + .001 && race.scrapes.has(rival.id));
});
