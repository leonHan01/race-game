import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildPavement } from '../src/render/pavement.ts';
import { roadShade } from '../src/render/road-shade.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { getStage, stageDrop, STAGES } from '../src/content/stages.ts';
import { eventSelection } from '../src/content/modes.ts';
import { getFreeMap } from '../src/content/free-maps.ts';
import { Track } from '../src/simulation/track.ts';
import { stagePreview } from '../src/ui/stage-preview.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { passRouteSigns } from '../src/render/pass-route-signs.ts';
import { specimens } from '../src/render/map-details.ts';
import { panoramaFor } from '../src/render/horizon.ts';

const stage = getStage('akagi');
const track = new Track(stage);

test('Akagi is a classic road with summer scenery and an independent free-roam entry', () => {
  assert.equal(stage.id, 'akagi');
  assert.ok(STAGES.includes(stage) && track.mountainPass && !track.closed && !stage.downhill);
  for (const vehicle of ['falcon', 'apex']) {
    const choice = eventSelection('race', 'classic', 'akagi', vehicle);
    assert.equal(choice.stage, stage);
    assert.equal(choice.vehicle.id, vehicle);
  }
  assert.equal(eventSelection('mixed', 'classic', 'akagi', 'falcon').stage, stage);
  const free = getFreeMap('akagi');
  assert.equal(eventSelection('free', 'classic', 'akagi', 'falcon').stage, free);
  assert.ok(free.freeCourse && free.freeRoam && new Track(free).mountainPass);
  assert.equal(free.points, stage.points);
  assert.equal(panoramaFor(free), 'woods');
  assert.deepEqual(specimens(stage), ['poppies', 'pasture']);
  assert.match(stagePreview(stage).html, /高差 420 M/);
});

test('Akagi descends continuously without rail folds or ambiguous progress on either shoulder', () => {
  assert.ok(Math.abs(track.length - 6200) < 1e-6);
  assert.equal(stageDrop(stage), 420);
  for (let d = 5; d < track.length; d += 5) {
    const grade = track.grade(d, 2);
    assert.ok(grade > -.095 && grade < -.045, `grade at ${d}`);
    assert.ok(Math.abs(track.curvature(d)) * track.shoulderEdge < .3, `rail at ${d}`);
    for (const lane of [-track.shoulderEdge, 0, track.shoulderEdge]) {
      const p = track.position(d, lane);
      assert.ok(Math.abs(track.project(p.x, p.z).distance - d) < .5, `wrong branch at ${d}/${lane}`);
    }
  }
});

test('Route 4 signs match the opening pair and the tight left beyond the tunnel', () => {
  const sites = passSites(track);
  const signs = passRouteSigns(track, sites);
  assert.ok(signs.filter(sign => sign.route).every(sign => sign.badge === '4'));
  const hairpins = signs.filter(sign => !sign.route);
  assert.deepEqual(hairpins.map(sign => [sign.badge, sign.title]), [
    ['01', '右急カーブ'], ['02', '左急カーブ'], ['03', '左急カーブ'],
  ]);
  assert.ok(hairpins[1].distance < sites.bridge);
  assert.ok(signs.some(sign => sign.title.includes('出口') && sign.distance < sites.tunnel - 42));
  assert.ok(hairpins[2].distance > sites.tunnel + 42);
  for (const [i, sign] of hairpins.entries()) {
    const bend = sites.warnings.find(warning => warning.start === sign.distance + 80)!;
    const side = i === 0 ? -1 : 1;
    let angle = 0;
    for (let d = bend.start; d < bend.end; d++) angle += track.curvature(d);
    assert.ok(angle * side > 2.5);
    assert.ok(track.notes.some(note => note.distance >= bend.start && note.distance <= bend.end
      && note.direction === (side > 0 ? 'left' : 'right') && note.severity === 2));
  }
  // Alternating sweepers between the bridge and tunnel should allow more speed.
  const ridge = track.notes.filter(note => note.distance > sites.bridge && note.distance < sites.tunnel);
  assert.ok(ridge.every(note => note.severity >= 3));
  assert.deepEqual(ridge.filter((n, i) => n.direction !== ridge[i - 1]?.direction).map(n => n.direction),
    ['right', 'left', 'right', 'left', 'right']);
});

test('Akagi pairs its numbered warnings with braking marks on the asphalt', () => {
  const sites = passSites(track);
  const root = new THREE.Group();
  try {
    buildPavement(root, track, sites, roadShade(track, sites));
    const road = root.getObjectByName('rally-road') as THREE.Mesh;
    const { position, bend, uv, wheelWear } = road.geometry.attributes;
    assert.equal(position.count, bend.count);
    assert.equal(position.count, wheelWear.count);
    for (const sign of passRouteSigns(track, sites).filter(s => !s.route)) {
      let marks = 0;
      for (let i = 0; i < uv.count; i += 2) {
        const ahead = uv.getY(i) * 5 - sign.distance;
        if (ahead < 5 || ahead > 75) continue;
        assert.equal(bend.getY(i), 1);
        assert.ok(Math.abs(bend.getX(i) + ahead - 80) < .01);
        marks++;
      }
      assert.ok(marks >= 13);
    }
  } finally { disposeObject(root); }
});
