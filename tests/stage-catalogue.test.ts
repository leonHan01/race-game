import test from 'node:test';
import assert from 'node:assert/strict';
import { ARCHIVED_STAGES } from '../src/content/archived-stages.ts';
import { STAGES, getStage } from '../src/content/stages.ts';
import { FREE_MAPS, getFreeMap } from '../src/content/free-maps.ts';
import { eventSelection } from '../src/content/modes.ts';
import { EVENT_IDS, eventStageAllowed, parseEvent } from '../src/content/events.ts';

test('retired layouts are absent from both catalogues and old preferences resolve to eligible courses', () => {
  assert.equal(new Set(ARCHIVED_STAGES.map(stage => stage.id)).size, 27);
  const live = new Set([...STAGES, ...FREE_MAPS].map(stage => stage.id));
  for (const { id } of ARCHIVED_STAGES) {
    assert.ok(!live.has(id), id);
    assert.equal(getStage(id).id, 'pine');
    assert.equal(getFreeMap(id).id, 'open-range');
    for (const event of EVENT_IDS) {
      const { stage } = eventSelection(event, 'classic', id, 'falcon');
      assert.ok(live.has(stage.id) && eventStageAllowed(event, stage), event + '/' + id);
    }
  }
});

test('playable course numbers stay consecutive', () => {
  assert.equal(STAGES.length, 26);
  assert.equal(STAGES.filter(stage => stage.closed).length, 15);
  assert.equal(STAGES.filter(stage => stage.jumps?.length).length, 3);
  assert.equal(STAGES.filter(stage => stage.venue).length, 2);
  assert.equal(STAGES.filter(stage => stage.grandstands).length, 6);
  assert.equal(FREE_MAPS.length, 49);
  assert.ok(STAGES.slice(0, 11).every(stage => stage.velocity || stage.grandstands));
  assert.ok(!STAGES.some(stage => stage.coaster));
  assert.equal(FREE_MAPS.filter(stage => stage.velocity).length, 10);
  STAGES.forEach((stage, i) => assert.equal(stage.number, String(i + 1).padStart(2, '0')));
});

test('retired event preferences fall back to racing and preserve the selected road', () => {
  for (const saved of ['drift', 'elimination', 'stunt']) {
    const event = parseEvent(saved);
    assert.equal(event, 'race');
    for (const id of ['pine', 'red-mesa', 'akina', 'akagi', 'myogi', 'usui']) {
      const selected = eventSelection(event, 'classic', id, 'falcon');
      assert.equal(selected.stage.id, id);
      assert.ok(eventStageAllowed(event, selected.stage));
    }
  }
});
