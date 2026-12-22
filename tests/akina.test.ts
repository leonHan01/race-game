import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildPassSigns } from '../src/render/pass-furniture.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { getStage, stageDrop, STAGES } from '../src/content/stages.ts';
import { eventSelection } from '../src/content/modes.ts';
import { FREE_MAP_GROUPS } from '../src/content/free-maps.ts';
import { Track } from '../src/simulation/track.ts';
import type { Race } from '../src/simulation/race.ts';
import { UI } from '../src/ui/ui.ts';
import { stagePreview } from '../src/ui/stage-preview.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { passRouteSigns } from '../src/render/pass-route-signs.ts';

const stage = getStage('akina');
const track = new Track(stage);

test('Akina is a classic mountain road with a matching free-roam map', () => {
  assert.equal(stage.id, 'akina');
  assert.ok(STAGES.includes(stage) && track.mountainPass && !track.closed && !stage.downhill);
  for (const vehicle of ['falcon', 'apex']) {
    const choice = eventSelection('race', 'classic', stage.id, vehicle);
    assert.equal(choice.stage, stage);
    assert.equal(choice.vehicle.id, vehicle);
  }
  const free = FREE_MAP_GROUPS.find(group => group.label === '公路')!.maps.find(map => map.id === stage.id)!;
  assert.ok(free.freeCourse && free.freeRoam && new Track(free).mountainPass);
  assert.equal(free.points, stage.points);
  assert.match(stagePreview(stage).html, /高差 360 M/);
});

test('the classic picker lists all four Gunma passes under outdoor and technical routes only', () => {
  const menu = { phase: 'menu', eventId: 'race', mode: 'classic', stageId: stage.id,
    track, vehicleId: 'falcon', difficulty: 'medium' } as unknown as Race;
  for (const stageFilter of ['all', 'outdoor', 'adventure', 'circuit', 'jumps', 'indoor', 'endurance']) {
    const content = { innerHTML: '' };
    const dialog = { dataset: {}, open: true, querySelector: () => null, querySelectorAll: () => [] };
    UI.prototype.openDialog.call({ stageFilter, dialog, get: () => content } as unknown as UI, 'stage', menu);
    for (const id of ['akina', 'akagi', 'myogi', 'usui']) {
      assert.equal(content.innerHTML.includes(`data-stage="${id}"`), ['all', 'outdoor', 'adventure'].includes(stageFilter));
    }
  }
});

test('the entire Akina descent has a continuous grade and both shoulders project onto the correct road', () => {
  assert.ok(Math.abs(track.length - 5600) < 1e-6);
  assert.equal(stageDrop(stage), 360);
  for (let d = 5; d < track.length; d += 5) {
    const grade = track.grade(d, 2);
    assert.ok(grade < -.04 && grade > -.09, `grade at ${d}`);
    assert.ok(Math.abs(track.curvature(d)) * track.shoulderEdge < .3, `tight rail at ${d}`);
    for (const lane of [-track.shoulderEdge, 0, track.shoulderEdge]) {
      const { x, z } = track.position(d, lane);
      assert.ok(Math.abs(track.project(x, z).distance - d) < .5, `wrong branch at ${d}/${lane}`);
    }
  }
});

test('the five hairpins have matching advance signs and tight-turn pace notes before the tunnel', () => {
  const sites = passSites(track);
  const signs = passRouteSigns(track, sites).filter(sign => !sign.route);
  assert.deepEqual(signs.map(sign => sign.badge), ['01', '02', '03', '04', '05']);
  assert.ok(sites.bridge < signs[0].distance && sites.tunnel > signs[4].distance + 250);
  for (const [i, sign] of signs.entries()) {
    const side = i % 2 ? -1 : 1;
    assert.equal(sign.title, side > 0 ? '左急カーブ' : '右急カーブ');
    const bend = sites.warnings.find(turn => turn.start === sign.distance + 80)!;
    assert.equal(bend.side, side);
    let angle = 0;
    for (let d = bend.start; d < bend.end; d++) angle += track.curvature(d);
    assert.ok(angle * side > 2.5);
    assert.ok(track.notes.some(note => note.distance >= bend.start && note.distance <= bend.end
      && note.direction === (side > 0 ? 'left' : 'right') && note.severity === 2));
  }
});

for (const id of ['akina', 'akagi', 'myogi']) test(`${id} keeps its eight blue signs on one atlas outside the left guardrail`, () => {
  const track = new Track(getStage(id));
  const original = globalThis.document;
  const root = new THREE.Group();
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  try {
    buildPassSigns(root, track, passSites(track));
    const boards = root.getObjectByName(id + '-route-signs') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    assert.ok(boards.material.map instanceof THREE.CanvasTexture);
    const { position, uv } = boards.geometry.attributes;
    assert.equal(position.count, 8 * 4);
    for (let i = 0; i < position.count; i++) {
      const road = track.project(position.getX(i), position.getZ(i));
      assert.ok(road.lane < -track.boundaryEdge);
      assert.equal(uv.getY(i), 1 - (Math.floor(i / 4) + (i % 4 >= 2 ? 1 : 0)) / 8);
    }
  } finally {
    globalThis.document = original;
    disposeObject(root);
  }
});
