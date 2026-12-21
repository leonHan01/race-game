import assert from 'node:assert/strict';
import test from 'node:test';
import { eventSelection } from '../src/content/modes.ts';
import { getMountainBikeStage, getStage, MTB_STAGE, MTB_STAGES, stageDrop } from '../src/content/stages.ts';
import { MOUNTAIN_BIKES } from '../src/content/vehicles.ts';
import { ghostTrackSignature } from '../src/simulation/ghost.ts';
import { startingGrid } from '../src/simulation/opponents.ts';
import type { Race } from '../src/simulation/race.ts';
import { roadProfile } from '../src/simulation/road-profile.ts';
import { SECTORS, Track } from '../src/simulation/track.ts';
import { competitionCourses } from '../src/ui/competition-ui.ts';
import { mountainBikeDialog } from '../src/ui/mountain-bike-ui.ts';

test('the MTB picker keeps each bike, offers only bike trails and locks during a race', () => {
  assert.equal(new Set(MTB_STAGES.map(s => s.id)).size, 6);
  assert.equal(getMountainBikeStage(undefined), MTB_STAGE);
  assert.equal(getMountainBikeStage('pine'), MTB_STAGE);
  for (const stage of MTB_STAGES) {
    assert.equal(getStage(stage.id), stage);
    for (const bike of MOUNTAIN_BIKES) {
      const pick = eventSelection('race', 'mtb', stage.id, bike.id);
      assert.equal(pick.stage, stage);
      assert.equal(pick.vehicle, bike);
      assert.equal(eventSelection('race', 'classic', stage.id, bike.id).stage.id, 'pine');
    }
    const race = { isMTB: true, stageId: stage.id, eventId: 'race', phase: 'menu',
      vehicleId: 'mtb-xc', difficulty: 'medium', autoThrottle: false, track: new Track(stage) } as Race;
    assert.deepEqual(competitionCourses(race), MTB_STAGES);
    const html = mountainBikeDialog('stage', race, String)!;
    assert.deepEqual(Array.from(html.matchAll(/data-stage="([^"]+)"/g), match => match[1]), MTB_STAGES.map(s => s.id));
    assert.ok(html.includes(`data-stage="${stage.id}" aria-pressed="true"`));
    assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
    assert.equal(html.match(/class="stage-elevation"/g)?.length, MTB_STAGES.length);
    assert.doesNotMatch(html, /disabled|NaN/);
    race.phase = 'paused';
    assert.equal(mountainBikeDialog('stage', race, String)!.match(/disabled/g)?.length, MTB_STAGES.length);
  }
});

for (const stage of MTB_STAGES) test(`${stage.id} has uneven ground and clear takeoffs and landings`, () => {
  const track = new Track(stage);
  const smooth = new Track({ ...stage, trailRoughness: 0 });
  assert.notEqual(ghostTrackSignature(track), ghostTrackSignature(smooth));
  assert.equal(track.length, smooth.length);
  assert.equal(Math.round(track.elevation(0) - track.elevation(track.length)), stageDrop(stage));
  assert.ok(roadProfile(track).rutDepth > roadProfile(smooth).rutDepth);
  assert.ok(roadProfile(track).roughness > roadProfile(smooth).roughness);
  for (const slot of startingGrid(track)) {
    assert.equal(track.elevation(slot.distance), smooth.elevation(slot.distance));
    assert.ok(Math.abs(slot.lane) + .4 < track.roadWidth / 2);
  }
  let uneven = 0;
  for (let d = 0; d < track.length; d += 2) {
    if (Math.abs(track.elevation(d) - smooth.elevation(d)) > .25) uneven++;
    assert.ok(Math.abs(track.grade(d, 1.3)) < .48, `grade at ${d}m`);
    assert.ok(Math.abs(track.curvature(d)) < .04, `bend at ${d}m`);
  }
  assert.ok(uneven * 2 > track.length * .2);
  for (const { distance } of stage.jumps!) {
    const sector = track.length / SECTORS;
    assert.ok(Math.abs(distance - Math.round(distance / sector) * sector) > 35);
    for (let d = distance - 25; d <= distance + 32; d++) {
      assert.equal(track.elevation(d), smooth.elevation(d));
      assert.ok(Math.abs(track.headingAt(d) - track.headingAt(distance)) < .35);
    }
  }
});
