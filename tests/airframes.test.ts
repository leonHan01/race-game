import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import { AIRFRAMES, getAirframe, airframeContacts, airframeSurfacePoint, airframeSurfaces } from '../src/content/airframes.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { getStage } from '../src/content/stages.ts';
import { raceSelection, eventSelection } from '../src/content/modes.ts';
import { FighterJet } from '../src/render/fighter-jet.ts';
import { GhostVehicle } from '../src/render/ghost.ts';
import { RallyRenderer } from '../src/render/renderer.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Race, idleControls } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { FLIGHT_CLEARANCE, flightGroundClearance } from '../src/simulation/flight.ts';
import { RaceTimeline } from '../src/presentation.ts';
import { settings } from '../src/settings.ts';
import { aircraftThumbnail } from '../src/ui/aircraft-thumbnail.ts';
import { flightDialog, configureFlightUI } from '../src/ui/flight-ui.ts';

function bodySignature(group: THREE.Object3D) {
  const body = (group.getObjectByName('fighter-fuselage-wings-tail') ?? group.getObjectByName('skyboard-deck')
    ?? group.getObjectByName('carpet-weave') ?? group.getObjectByName('cloud-core') ?? group.getObjectByName('sword-blade')) as THREE.Mesh;
  return createHash('sha256').update(Buffer.from(body.geometry.getAttribute('position').array.buffer)).digest('hex');
}

test('all selectable airframes have distinct bounded geometry and matching ghost silhouettes and engines', () => {
  const signatures = new Set<string>();
  assert.deepEqual(AIRFRAMES.map(frame => frame.id), AIRCRAFT.map(aircraft => aircraft.id));
  for (const aircraft of AIRCRAFT) {
    const frame = getAirframe(aircraft.id); const player = new FighterJet(aircraft); const ghost = new GhostVehicle(aircraft, 0, true);
    try {
      const signature = bodySignature(player.group); signatures.add(signature);
      assert.equal(bodySignature(ghost.group), signature);
      const model = player.group.getObjectByName('fighter-airframe')!;
      assert.equal(model.userData.airframeId, aircraft.id); assert.equal(model.children.length, frame.id === 'carpet' ? 1 : 'deck' in frame ? 5 : 6);
      const bounds = new THREE.Box3().setFromObject(model);
      assert.ok(bounds.min.x > -FLIGHT_CLEARANCE && bounds.max.x < FLIGHT_CLEARANCE, aircraft.id);
      let triangles = 0;
      model.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        triangles += (object.geometry.index?.count ?? object.geometry.getAttribute('position').count) / 3;
        for (const value of object.geometry.getAttribute('position').array) assert.ok(Number.isFinite(value));
        assert.ok(!Object.values(object.material).some(value => value instanceof THREE.Texture));
      });
      assert.ok(triangles < ('deck' in frame ? 41000 : 4200), aircraft.id);
      player.exhaust.update(true, 200, 0.1);
      if (frame.nozzle === 'none') {
        assert.equal(player.exhaust.group.visible, frame.id !== 'carpet');
        assert.equal(frame.engineX.length, 0);
      } else {
        assert.equal(player.exhaust.group.children.length, frame.engineX.length);
        player.exhaust.group.children.forEach((nozzle, i) => assert.deepEqual(nozzle.position.toArray(),
          'deck' in frame ? [frame.engineX[i], frame.engineY, frame.nozzleZ] : [frame.engineX[i], 0.36, 3.45 * frame.length + 0.05]));
      }
      const [x, , z] = frame.id === 'sword' ? [.13, .15, -.7] : 'deck' in frame ? [.42, .06, .35] : airframeSurfacePoint(airframeSurfaces(frame)[0], 0.65, 0.5);
      model.updateMatrixWorld(true);
      for (const side of [-1, 1]) assert.ok(new THREE.Raycaster(new THREE.Vector3(x * side, 10, z), new THREE.Vector3(0, -1, 0)).intersectObject(model, true).length);
      const preview = aircraftThumbnail(aircraft);
      assert.ok(preview.includes(`src="/aircraft/${aircraft.id}.webp"`));
      assert.doesNotMatch(preview, /<svg|NaN|Infinity|undefined/);
    } finally { disposeObject(player.group); disposeObject(ghost.group); }
  }
  assert.equal(signatures.size, AIRCRAFT.length, 'every selection must change the actual airframe silhouette');
});

test('each airframe contact hull follows its real wings, fuselage and tail through banks and full rolls', () => {
  const point = new THREE.Vector3();
  for (const aircraft of AIRCRAFT) {
    const frame = getAirframe(aircraft.id);
    if ('deck' in frame) continue; // Articulated rider contacts are checked in skyboard.test.ts.
    const jet = new FighterJet(aircraft);
    try {
      for (const pitch of [-0.4, -0.24, 0, 0.08, 0.4]) for (const bank of [0, 0.7, -0.7, Math.PI / 2, -Math.PI / 2, Math.PI, 9 * Math.PI / 8, 5 * Math.PI / 4]) {
        const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, 0, bank, 'YXZ')); let lowest = Infinity;
        jet.group.getObjectByName('fighter-airframe')!.traverse(object => {
          if (!(object instanceof THREE.Mesh)) return;
          const vertices = object.geometry.getAttribute('position');
          for (let i = 0; i < vertices.count; i++) lowest = Math.min(lowest, point.fromBufferAttribute(vertices, i).applyMatrix4(matrix).y);
        });
        const contact = flightGroundClearance(pitch, bank, airframeContacts(frame)) + 0.065 + lowest;
        assert.ok(contact > 0.069 && contact < 0.1, `${aircraft.id}: surface contact at ${contact}`);
      }
      const roll = Math.PI / 2; const clearance = flightGroundClearance(0, roll, airframeContacts(frame));
      for (const offset of [-0.01, 0.1]) {
        const race = new Race(new Track(getStage('cloud-gates')), aircraft); race.phase = 'racing'; race.flight.roll = roll;
        race.position.y = clearance + offset; race.update(1 / 60, idleControls());
        assert.equal(race.crashed, offset < 0, `${aircraft.id}: the simulation must use the selected hull`);
      }
    } finally { disposeObject(jet.group); }
  }
});

test('hangar selection installs every real aircraft model and persists its independent flight choice', () => {
  const source = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const callback = source.slice(source.indexOf('ui.onSelect ='), source.indexOf('input.onCommand ='));
  const track = new Track(getStage('cloud-gates')); const race = new Race(track);
  const view = Object.assign(Object.create(RallyRenderer.prototype), { contextAvailable: true, track,
    car: new FighterJet(race.vehicle), scene: new THREE.Scene(), reset() {} });
  view.scene.add(view.car.group);
  const ui = { dialog: { open: true, dataset: { page: 'garage' } }, setSelection() {}, closeDialog() {}, toast() {} };
  const context = vm.createContext({ Track, Race, RaceTimeline, getVehicle, AIRCRAFT, raceSelection, eventSelection, track, race,
    timeline: new RaceTimeline(race), view, ui, settings: { ...settings, mode: 'flight', vehicleId: 'trail' }, saveSettings() {},
    input: { clear() {} }, audio: { reset() {} }, performance: { now: () => 1000 }, dirty: false, lastFrame: 0 });
  vm.runInContext(ts.transpile(callback, { target: ts.ScriptTarget.ES2022 }), context);
  try {
    for (const aircraft of AIRCRAFT) {
      context.ui.onSelect('vehicle', aircraft.id);
      assert.equal(context.race.isFlying, true); assert.equal(context.race.vehicleId, aircraft.id);
      assert.equal(context.settings.flightVehicleId, aircraft.id); assert.equal(context.settings.vehicleId, 'trail');
      assert.equal(view.car.group.getObjectByName('fighter-airframe')!.userData.airframeId, aircraft.id);
      const menu = flightDialog('garage', context.race, String)!;
      assert.match(menu, new RegExp(`data-vehicle="${aircraft.id}"[^>]*aria-pressed="true"`));
      for (const frame of AIRFRAMES) assert.ok(menu.includes(frame.style));
    }
    const current = view.car; context.race.start(); context.ui.onSelect('vehicle', 'swift');
    assert.equal(view.car, current, 'active runs cannot replace their selected model');
  } finally { disposeObject(view.scene); }
});

test('the flight menu distinguishes magic rides, single and twin engines', () => {
  const previous = globalThis.document; const text = new Map<string, { textContent: string }>();
  globalThis.document = { querySelector(selector: string) {
    if (selector !== '#car-spec') return null;
    if (!text.has(selector)) text.set(selector, { textContent: '' }); return text.get(selector);
  } } as unknown as Document;
  try {
    for (const aircraft of AIRCRAFT) {
      configureFlightUI(new Race(new Track(getStage('cloud-gates')), aircraft));
      const frame = getAirframe(aircraft.id);
      const description = text.get('#car-spec')!.textContent;
      if (frame.nozzle === 'none') {
        assert.ok(description.includes(frame.style));
        assert.doesNotMatch(description, /单发|双发|喷气/);
      } else assert.ok(description.includes(frame.engineX.length === 1 ? '单发' : '双发'));
    }
  } finally { if (previous) globalThis.document = previous; else delete (globalThis as { document?: Document }).document; }
});

test('aircraft-only choices work in flight challenges and stay out of ground and downhill events', () => {
  for (const id of ['manta', 'kestrel', 'specter', 'lancer', 'tomcat', 'j20', 'su35', 'rafale', 'f35a', 'skyboard', 'carpet', 'cloud', 'sword']) {
    assert.equal(raceSelection('flight', 'cloud-gates', id).vehicle.id, id);
    for (const event of ['race', 'elimination', 'survival', 'air-obstacles', 'air-combat', 'free'] as const) {
      const selection = eventSelection(event, 'flight', 'cloud-gates', id);
      assert.equal(selection.mode, 'flight'); assert.equal(selection.vehicle.id, id);
      assert.equal(new Race(new Track(selection.stage), selection.vehicle, event).vehicleId, id);
    }
    assert.equal(raceSelection('classic', 'pine', id).vehicle.id, 'falcon');
    assert.equal(raceSelection('downhill', 'mist-descent', id).vehicle.id, 'longboard');
    for (const event of ['drift', 'stunt', 'pursuit'] as const) {
      const selection = eventSelection(event, 'flight', 'cloud-gates', id);
      assert.equal(selection.mode, 'classic'); assert.equal(selection.vehicle.id, 'falcon');
    }
  }
});
