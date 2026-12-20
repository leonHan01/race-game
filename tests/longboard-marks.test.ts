import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { LONGBOARDS } from '../src/content/vehicles.ts';
import { capturePose } from '../src/presentation.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { LongboardMarks } from '../src/render/longboard-marks.ts';
import { ribbon } from '../src/render/road.ts';
import { idleControls, Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';

function fixture() {
  const track = new Track({ ...DOWNHILL_STAGE, points: [
    { x: 0, y: 100, z: 0 }, { x: 0, y: 50, z: -1000 }, { x: 0, y: 0, z: -2000 },
  ] });
  const race = new Race(track, LONGBOARDS[1]);
  race.phase = 'racing';
  race.placeOnTrack(100);
  race.speed = 25;
  const rider = new LongboardRider(undefined, race.vehicle);
  const marks = new LongboardMarks();
  // Exaggerate the difference between the rendered triangles and the
  // physics centreline so a fallback to surfaceHeight would fail.
  const road = ribbon(track, -5, 5, .07, new THREE.MeshBasicMaterial());
  road.name = 'rally-road';
  marks.bindPavement(road);
  const frame = (controls = idleControls()) => {
    race.update(1 / 60, controls);
    const pose = capturePose(race);
    rider.group.position.copy(pose.position);
    rider.group.rotation.y = pose.heading + pose.driftAngle + pose.longboardPose.stanceYaw;
    rider.alignToRoad(pose.position.y, track.grade(pose.distance), 0, false);
    rider.update(pose.speed, pose.steerVisual, pose.driftAngle, race.footbraking, race.handbrake,
      1 / 60, false, false, pose.longboardPose);
    marks.updateBoard(rider, race, pose);
  };
  const geometry = marks.mesh.geometry;
  const centre = (i: number) => {
    const p = geometry.attributes.position;
    return new THREE.Vector3().fromBufferAttribute(p, i).lerp(new THREE.Vector3().fromBufferAttribute(p, i + 1), .5);
  };
  const dispose = () => [road, rider.group, marks.mesh].forEach(disposeObject);
  return { race, rider, marks, frame, geometry, centre, dispose };
}

for (const mode of ['cross', 'hand', 'standup'] as const) {
  test(mode + ' slide lays four dark, continuous marks under the moving wheels on a slope', () => {
    const { race, rider, marks, frame, geometry, centre, dispose } = fixture();
    try {
      race.longboard.chooseBrake = () => mode === 'hand' ? 'hand' : 'cross';
      for (let i = 0; i < 60; i++) frame({ ...idleControls(), drift: mode !== 'standup', standupSlide: mode === 'standup' });
      const count = geometry.drawRange.count;
      assert.equal(race.longboard.crossBraking, mode === 'cross');
      assert.equal(marks.slidingWheels?.length, 4);
      assert.ok(count > 24 && marks.mesh.visible && marks.mesh.material.alphaMap);
      const base = count / 6 * 4 - 16;
      for (let i = 0; i < 4; i++) {
        const end = base + i * 4 + 2;
        const wheel = rider.wheels[i], point = wheel.position.clone();
        point.y -= race.vehicle.board!.wheelRadius;
        wheel.parent!.localToWorld(point);
        const mark = centre(end);
        assert.ok(marks.slidingWheels![i].distanceTo(point) < .04);
        assert.ok(Math.hypot(mark.x - point.x, mark.z - point.z) < .001);
        assert.ok(Math.abs(mark.y - race.track.surfaceHeight(point.x, point.z) - .095) < .001);
        assert.ok(geometry.attributes.markFade.getY(end) * marks.mesh.material.opacity > .68);
        assert.ok(centre(end - 2).distanceTo(centre(end - 16)) < .0001);
      }
      frame();
      assert.equal(marks.slidingWheels, undefined);
      assert.equal(geometry.drawRange.count, count);
      race.elapsed += 13;
      frame();
      assert.equal(marks.mesh.visible, false);
    } finally { dispose(); }
  });
}

test('footbraking starts on sole contact in either stance and never bridges to a slide', () => {
  for (const reverse of [false, true]) {
    const { race, rider, marks, frame, geometry, centre, dispose } = fixture();
    try {
      if (reverse) {
        race.longboard.requestSwitch(race.speed, 0);
        for (let i = 0; i < 65; i++) frame();
      }
      for (let i = 0; i < 10; i++) frame({ ...idleControls(), brake: true });
      assert.equal(marks.brakeContacts, undefined);
      assert.equal(geometry.drawRange.count, 0);
      for (let i = 0; i < 42; i++) frame({ ...idleControls(), brake: true });
      const count = geometry.drawRange.count;
      assert.ok(count > 0);
      const shoe = rider.group.getObjectByName(reverse ? 'left-foot' : 'right-foot')!;
      assert.equal(marks.brakeContacts?.length, 1);
      assert.equal(marks.slidingWheels, undefined);
      const sole = shoe.localToWorld(new THREE.Vector3(0, -.054, .015));
      const end = centre(count / 6 * 4 - 2);
      assert.ok(Math.hypot(end.x - sole.x, end.z - sole.z) < .001);
      race.longboard.chooseBrake = () => 'cross';
      for (let i = 0; i < 25; i++) frame({ ...idleControls(), drift: true });
      assert.equal(marks.brakeContacts?.length, 4);
      assert.ok(geometry.drawRange.count > count);
      assert.ok(centre(count / 6 * 4).distanceTo(end) > 1);
    } finally { dispose(); }
  }
});

test('ordinary carving, switching, spectating and airborne slides leave no marks', () => {
  const { race, rider, frame, marks, geometry, dispose } = fixture();
  try {
    for (let i = 0; i < 15; i++) frame({ ...idleControls(), steering: .6 });
    race.longboard.requestSwitch(race.speed, 0);
    for (let i = 0; i < 64; i++) frame();
    const pose = capturePose(race);
    pose.longboardPose.slide = 1;
    race.longboard.style = 'standup';
    for (const spectating of [false, true]) {
      race.spectating = spectating;
      pose.airborne = !spectating;
      for (let i = 0; i < 3; i++) {
        pose.elapsed += .1;
        rider.group.position.z -= 1;
        marks.updateBoard(rider, race, pose);
        assert.equal(marks.brakeContacts, undefined);
      }
    }
    assert.equal(geometry.drawRange.count, 0);
  } finally { dispose(); }
});
