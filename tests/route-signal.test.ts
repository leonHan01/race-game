import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector4 } from 'three';
import { PROCEDURAL_VEHICLES } from '../src/content/vehicles.ts';
import { RouteArrowColors, RouteArrowTint, updateRouteArrows } from '../src/render/route-arrows.ts';
import { routeSignal } from '../src/simulation/route-signal.ts';
import type { Race } from '../src/simulation/race.ts';

// A straight approach followed by a constant-radius turn. No game or renderer.
function approach(bend: number, start = 0) {
  return {
    phase: 'racing', speed: 44, distance: 0, lane: 0, elapsed: 0, heading: 0, travelHeading: 0,
    steerVisual: 0, driftIntensity: 0, vehicle: PROCEDURAL_VEHICLES[1], motorized: true, difficulty: 'medium',
    opponents: { cars: [] },
    track: {
      length: 1200, roadWidth: 17, boundaryEdge: 11, definition: { grip: 1, surfaceCode: 'ASPHALT' },
      headingAt: (d: number) => Math.max(0, d - start) * bend,
      curvature: (d: number) => d >= start ? bend : 0,
    },
  } as unknown as Race;
}

test('arrow colour ignores short fluctuations, blends gradually and freezes during pause', () => {
  const tint = new RouteArrowTint();
  const cyan = tint.value.clone();
  tint.update(-1, 0);
  tint.update(-1, .2);
  tint.update(0, .21);
  tint.update(1, .22);
  tint.update(0, .29);
  assert.ok(tint.value.equals(cyan));
  tint.update(-1, .3);
  tint.update(-1, .59);
  assert.ok(tint.value.equals(cyan));
  tint.update(-1, .61);
  const midway = tint.value.clone();
  assert.ok(midway.b < cyan.b && midway.b > .7);
  tint.update(-1, .61);
  assert.ok(tint.value.equals(midway));
  tint.update(-1, 1.5);
  assert.ok(tint.value.b < .15);
  tint.reset();
  assert.ok(tint.value.equals(cyan));
});

test('urgent red begins immediately and clears only after sustained lower risk', () => {
  const tint = new RouteArrowTint();
  tint.update(2, .02);
  assert.ok(tint.value.r > 0 && tint.value.r < 1);
  tint.update(2, .2);
  assert.ok(tint.value.r > .95);
  tint.update(1, .21);
  tint.update(0, .4);
  tint.update(1, .6);
  assert.ok(tint.value.g < .05);
  tint.update(1, .7);
  assert.ok(tint.value.g > .1);
});

test('arrows warn before a sharp bend, escalate on approach and clear after slowing', () => {
  for (const side of [-1, 1]) {
    const race = approach(side * .017, 30);
    const state = new Vector4();
    updateRouteArrows(state, race, race, false);
    assert.equal(state.y, 1);
    race.distance = 30;
    updateRouteArrows(state, race, race, true);
    assert.equal(state.y, 2);
    race.speed = 12;
    updateRouteArrows(state, race, race, false);
    assert.equal(state.y, 0);
  }
});

test('arrow range grows continuously with displayed speed and shrinks without moving the pattern', () => {
  const race = approach(0), state = new Vector4();
  const pose = { elapsed: 1, distance: 80, speed: 0 };
  race.distance = pose.distance;
  for (const [speed, reach] of [[0, 90], [20, 140], [44, 200], [44.2, 200.5], [90, 315], [20, 140], [-5, 90]]) {
    pose.speed = speed;
    updateRouteArrows(state, race, pose, false);
    assert.equal(state.w, reach);
    assert.equal(state.z, .55);
  }
});

test('speed-dependent preview brings a bend beyond 200 metres into warning range', () => {
  const race = approach(-.017, 240);
  const state = new Vector4(), colors = new RouteArrowColors();
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, -1);
  race.speed = 90;
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, 1);
  assert.equal(colors.bounds.value.x, 240);
  assert.ok(colors.bounds.value.y < state.w);
  race.speed = 20;
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, -1);
  assert.ok(state.w < colors.bounds.value.x);
});

test('preview marks a distant sharp bend while the approach is still green', () => {
  const race = approach(.017, 145);
  const state = new Vector4(), colors = new RouteArrowColors();
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.w, 200);
  assert.equal(state.y, 1);
  // Bend bounds use two-metre road stations, independent of the five-metre preview.
  const entry = colors.bounds.value.x;
  assert.ok(entry >= 145 && entry < 147);
  assert.ok(colors.bounds.value.y > 160 && colors.bounds.value.y < state.w);
  assert.equal(colors.bounds.value.z, 145);
  race.elapsed = .8;
  updateRouteArrows(state, race, race, false, colors);
  assert.ok(colors.straight.value.b < .2 && colors.bend.value.r > .9);
  race.distance = 135;
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, 2);
  assert.equal(colors.bounds.value.x + race.distance, entry);
});

test('far preview ignores gentle bends, isolated curvature spikes and turns beyond the finish', () => {
  assert.equal(routeSignal(approach(.003, 145), 200), -1);
  const spike = approach(0);
  spike.track.curvature = d => d === 145 ? .02 : 0;
  assert.equal(routeSignal(spike, 200), -1);
  const race = approach(-.02, 1210);
  race.distance = 1080;
  const state = new Vector4(), colors = new RouteArrowColors();
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.w, 120);
  assert.equal(state.y, -1);
  Object.assign(race.track, { closed: true });
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, -1);
});

test('warning stays on the risky turn through approach and fade, ending before an opposite turn', () => {
  const race = approach(.017, 30);
  race.track.curvature = d => d < 30 ? 0 : d < 86 ? .017 : -.017;
  const state = new Vector4(), colors = new RouteArrowColors();
  updateRouteArrows(state, race, race, false, colors);
  assert.deepEqual(colors.bounds.value.toArray(), [30, 84, 0]);
  race.distance = 20; race.elapsed = .45;
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, 2);
  assert.equal(colors.bounds.value.x, 10);
  assert.equal(colors.bounds.value.y, 64);
  assert.ok(colors.bend.value.r > .9);
  assert.equal(colors.straight.value.r, 0);
  race.speed = 12; race.distance = 24; race.elapsed = .6;
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, 0);
  assert.equal(colors.bounds.value.x, 6);
  assert.equal(colors.bounds.value.y, 60);
  assert.ok(colors.bend.value.r > .9);
});

test('a green straight stops at the bend', () => {
  const race = approach(.017, 70);
  race.speed = 20;
  const state = new Vector4(), colors = new RouteArrowColors();
  updateRouteArrows(state, race, race, false, colors);
  assert.equal(state.y, -1);
  assert.ok(colors.bounds.value.z >= 70 && colors.bounds.value.z < 74);
  colors.reset();
  assert.deepEqual(colors.bounds.value.toArray(), [0, 0, 0]);
});

test('steering into a manageable turn clears the warning and the preview stops at the finish', () => {
  const race = approach(.01);
  assert.equal(routeSignal(race, 110), 2);
  race.steerVisual = -1;
  assert.equal(routeSignal(race, 110), 0);
  assert.equal(routeSignal(approach(.02), 8), 0);
});

test('green needs a clear straight, forward alignment and room to brake after accelerating', () => {
  const straight = approach(0);
  straight.lane = 4;
  const state = new Vector4();
  updateRouteArrows(state, straight, straight, false);
  assert.equal(state.y, -1);
  straight.travelHeading = .3;
  assert.equal(routeSignal(straight, 110), 0);
  straight.travelHeading = 0;
  straight.speed = 0;
  assert.equal(routeSignal(straight, 110), -1);
  const fast = approach(.02, 130);
  fast.speed = 90;
  assert.equal(routeSignal(fast, 110), 0);
  fast.speed = 35;
  assert.equal(routeSignal(fast, 110), -1);
});

test('predicts catching a slower car in a bend and ignores separate lanes and inactive rivals', () => {
  const race = approach(.003);
  const car = { active: true, distance: 17, speed: 15, lane: 0, laneVelocity: 0, finishTime: null, vehicle: race.vehicle };
  Object.assign(race.opponents, { cars: [car] });
  assert.equal(routeSignal(race, 110), 2);
  const straight = approach(0);
  Object.assign(straight.opponents, { cars: [car] });
  assert.equal(routeSignal(straight, 110), 0);
  car.lane = -6;
  assert.equal(routeSignal(straight, 110), -1);
  assert.equal(routeSignal(race, 110), 0);
  car.lane = 0; car.active = false;
  assert.equal(routeSignal(race, 110), 0);
  Object.assign(race, { downhillTraffic: { car: { ...car, distanceAt: (t: number) => 35 - t * car.speed } } });
  assert.equal(routeSignal(race, 110), 2);
});
