import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LONGBOARD, getVehicle } from '../src/content/vehicles.ts';
import { HelmetRibbons } from '../src/render/helmet-ribbons.ts';
import { LongboardRider } from '../src/render/longboard.ts';
import { Motorcycle } from '../src/render/motorcycle.ts';
import { RivalCars } from '../src/render/rivals.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { DOWNHILL_STAGE } from '../src/content/stages.ts';
import { drawHelmets, helmets, helmetIds } from '../src/content/helmets.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { helmetPicker } from '../src/ui/helmet-picker.ts';
import { settings } from '../src/settings.ts';

const mesh = (root: THREE.Object3D, name: string) => root.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry>;

function rowsPerTail(p: THREE.BufferAttribute) {
  return p.updateRanges[0].count / (3 * 2 * 5);
}

test('the same tails swing wider and faster through cruising, racing and nitro speeds', () => {
  function measure(speed: number) {
    const ribbons = new HelmetRibbons(true);
    const p = ribbons.geometry.attributes.position;
    const tip = rowsPerTail(p as THREE.BufferAttribute) * 6 - 2;
    let low = Infinity, high = -Infinity, motion = 0, previous = 0;
    for (let i = 0; i < 90; i++) {
      ribbons.update(speed, 0, 0, 1/60, false);
      const y = (p.getY(tip) + p.getY(tip + 1)) / 2;
      high = Math.max(y, high); low = Math.min(y, low);
      if (i) motion += Math.abs(y - previous);
      previous = y;
    }
    ribbons.geometry.dispose();
    return { range: high - low, motion };
  }
  const slow = measure(20), fast = measure(62), boost = measure(98);
  assert.ok(boost.range > fast.range && fast.range > slow.range);
  assert.ok(boost.motion > fast.motion && fast.motion > slow.motion);
});

test('all eight helmet styles share one small rear clasp that disappears with the tails', () => {
  const paints = new Set<string>(), mounts = new Set<string>();
  for (const style of helmetIds) {
    const { shell, trim } = helmets[style];
    paints.add(shell + trim);
    const fixed = new HelmetRibbons(true, undefined, { style, ribbons: false });
    const loose = new HelmetRibbons(true, undefined, { style, ribbons: true });
    fixed.update(90, -1, .4, 1/30, false);
    assert.equal(fixed.geometry.attributes.position.count, 0);
    assert.equal(fixed.geometry.index!.count, 0);
    const p = loose.geometry.attributes.position as THREE.BufferAttribute;
    const start = 5 * 17 * 2;
    assert.deepEqual(p.updateRanges, [{ start: 0, count: 3 * start }]);
    const mount = p.array.slice(3 * start);
    mounts.add(mount.join(','));
    assert.ok(mount.length > 0);
    for (let i = start; i < p.count; i++) {
      assert.ok(Math.abs(p.getX(i)) < .027 && p.getY(i) < .13 && p.getZ(i) > .095);
    }
    loose.update(95, 1, .5, 1/30, false);
    assert.deepEqual(p.array.slice(3 * start), mount);
    fixed.geometry.dispose(); loose.geometry.dispose();
  }
  assert.equal(paints.size, 8);
  assert.equal(mounts.size, 1);
  for (const style of helmetIds) {
    const lineup = drawHelmets(7, style);
    assert.equal(new Set(lineup).size, 7);
    assert.ok(!lineup.includes(style));
  }
  assert.equal(helmetPicker('car'), '');
});

for (const mode of ['longboard', 'motorcycle'] as const) {
  test(mode + ' garage can enable player smoke independently of helmet tails', () => {
    const old = settings.helmetSmoke[mode];
    try {
      settings.helmetSmoke[mode] = {
        left: { enabled: true, color: '#fa129a' }, right: { enabled: false, color: '#0245ff' },
      };
      const html = helmetPicker(mode);
      assert.ok(html.includes('头盔口部彩烟'));
      assert.match(html, /name="helmet-smoke" data-side="left" checked/);
      assert.doesNotMatch(html, /name="helmet-smoke" data-side="right" checked/);
      assert.match(html, /type="color" name="helmet-smoke-color" data-side="left" value="#fa129a"/);
      assert.match(html, /type="color" name="helmet-smoke-color" data-side="right" value="#0245ff"/);
    } finally { settings.helmetSmoke[mode] = old; }
  });

  test(mode + ' garage, player, five rivals and fixed helmet paint agree across livery changes', () => {
    const old = settings.helmets[mode];
    settings.helmets[mode] = { style: 'fox', ribbons: false };
    const model = createPlayerVehicle(mode === 'longboard' ? LONGBOARD : getVehicle('north'));
    const fleet = new RivalCars(mode);
    try {
      const html = helmetPicker(mode);
      const previews = [...html.matchAll(/<g class="helmet-tails"[^>]*>([\s\S]*?)<\/g>/g)];
      assert.equal(previews.length, helmetIds.length);
      assert.ok(previews.every(match => match[1].match(/<path /g)?.length === 5));
      assert.equal(html.match(/name="helmet-style"/g)?.length, helmetIds.length);
      assert.match(html, /value="fox" checked/);
      assert.doesNotMatch(html, /name="helmet-ribbons" checked/);
      assert.ok(model instanceof LongboardRider || model instanceof Motorcycle);
      assert.deepEqual(model.helmet, settings.helmets[mode]);
      const styles = fleet.helmets.map(choice => choice!.style);
      assert.equal(new Set(styles).size, 5);
      assert.ok(!styles.includes('fox') && fleet.helmets.every(choice => choice?.ribbons === false));
      const name = mode === 'longboard' ? 'helmet-shell' : 'motorcycle-accent';
      const color = mesh(model.group, name).geometry.attributes.color;
      const c = new THREE.Color();
      for (const index of [0, 1, 2]) {
        model.setLivery(index);
        const palette = new Set(Array.from({length: color.count}, (_, i) => '#' + c.fromBufferAttribute(color, i).getHexString()));
        assert.ok(palette.has(helmets.fox.shell) && palette.has(helmets.fox.trim));
      }
    } finally {
      settings.helmets[mode] = old;
      disposeObject(model.group); disposeObject(fleet.group);
    }
  });
}

test('five prints share a clasp but each pair of free ends can flutter in opposite directions', () => {
  for (const detailed of [true, false]) for (const bike of [true, false]) {
    const ribbons = new HelmetRibbons(detailed, bike ? [0, 1.9, -.3] : undefined);
    const { position, uv } = ribbons.geometry.attributes;
    const rows = rowsPerTail(position as THREE.BufferAttribute);
    const strips = [0, 1, 2, 3, 4];
    const center = (s: number, row: number) => {
      const i = 2 * (s * rows + row);
      return new THREE.Vector3().fromBufferAttribute(position, i)
        .lerp(new THREE.Vector3().fromBufferAttribute(position, i+1), .5);
    };
    assert.equal(new Set(strips.map(s => uv.getX(s * 2 * rows))).size, 5);
    const roots = strips.map(s => center(s, 0));
    const tips = () => strips.map(s => center(s, rows-1));
    let previous = tips();
    const opposed = new Set<string>();
    for (let frame = 0; frame < 120; frame++) {
      ribbons.update(89, .5, .1, 1/60, false);
      const current = tips();
      for (const s of strips) {
        assert.ok(roots[s].distanceTo(roots[2]) < .016);
        assert.deepEqual(center(s, 0), roots[s]);
        for (let j = 0; j < s; j++) {
          const dy = current[s].y - previous[s].y;
          if (dy * (current[j].y - previous[j].y) < -.00001) opposed.add(s + '-' + j);
        }
      }
      previous = current;
    }
    assert.equal(opposed.size, 10);
    ribbons.geometry.dispose();
  }
});

test('helmet tails keep fixed roots and length while lifting, twisting and trailing the turn', () => {
  const ribbons = new HelmetRibbons(true);
  ribbons.setColors('#164998', '#ffe95c');
  const p = ribbons.geometry.getAttribute('position');
  const rows = rowsPerTail(p as THREE.BufferAttribute);
  const row = (i: number) => new THREE.Vector3().fromBufferAttribute(p, 2*i)
    .lerp(new THREE.Vector3().fromBufferAttribute(p, 2*i+1), .5);
  const strips = [0, 1, 2, 3, 4];
  const roots = strips.map(i => row(i * rows));
  assert.equal(new Set(roots.map(point => point.x)).size, 5);
  const colors = ribbons.geometry.getAttribute('color');
  assert.equal(new Set(strips.map(i => new THREE.Color().fromBufferAttribute(colors, 2*i*rows).getHex())).size, 5);
  const length = () => Array.from({ length: rows - 2 }, (_, i) => row(i + 1).distanceTo(row(i))).reduce((a, b) => a + b);
  const rest = row(rows-1), span = length();
  const advance = (speed: number, steering = 0, reduced = false) => {
    for (let i = 0; i < 20; i++) ribbons.update(speed, steering, 0, 1/60, reduced);
    return row(rows-1);
  };
  const breeze = advance(6);
  const fast = advance(73);
  assert.ok(breeze.y > rest.y && fast.y > breeze.y && fast.z > rest.z);
  assert.ok(Math.abs(span - length()) < .00001);
  assert.ok(advance(73).distanceTo(fast) > .01);
  const frozen = p.array.slice();
  ribbons.update(73, 0, 0, 0, false);
  assert.deepEqual(p.array, frozen);
  const right = advance(60, 1), left = advance(60, -1);
  assert.ok(right.x < left.x - .12);
  assert.deepEqual(roots, strips.map(i => row(i * rows)));
  advance(55, 1, true);
  const reduced = p.array.slice();
  advance(55, -1, true);
  assert.deepEqual(p.array, reduced);
  ribbons.geometry.dispose();
});

test('both smoke jets stay beside the mouth below the visor through tucks and bike lean', () => {
  for (const rider of [new LongboardRider(undefined, LONGBOARD, 'alpine'), new Motorcycle(getVehicle('apex'))]) {
    const side = new THREE.Vector3();
    const local = rider instanceof Motorcycle ? rider.suspension : rider.group.getObjectByName('full-face-helmet')!;
    try {
      for (const turn of [-.75, 0, .75]) {
        rider.group.rotation.y = turn;
        for (let i = 0; i < 15; i++) {
          if (rider instanceof Motorcycle) rider.update(50, turn, .1, false, false, 1/60);
          else rider.update(50, turn, .1, false, false, 1/60, true);
        }
        for (const sign of [-1, 1] as const) {
          const nozzle = local.worldToLocal(rider.helmetSmokePoint(new THREE.Vector3(), side, sign));
          assert.ok(sign * nozzle.x > .06 && sign * nozzle.x < .12);
          assert.ok(side.dot(new THREE.Vector3(sign, 0, 0).transformDirection(local.matrixWorld)) > .999);
          if (rider instanceof Motorcycle) nozzle.sub(new THREE.Vector3(0, 1.85, -.37)); // Apex helmet center
          assert.ok(nozzle.y < -.07 && nozzle.y > -.15);
          assert.ok(nozzle.z < -.1 && nozzle.z > -.21);
        }
      }
    } finally { disposeObject(rider.group); }
  }
});

test('kit ribbons follow the helmet during a fall and keep their dyes across deck changes', () => {
  const board = new LongboardRider(undefined, LONGBOARD, 'voltage');
  try {
    const ribbon = mesh(board.group, 'helmet-ribbons');
    const print = (ribbon.material as THREE.MeshStandardMaterial).map!;
    assert.equal(print.name, 'ribbon-webbing');
    assert.ok(print.version > 0);
    const helmet = board.group.getObjectByName('full-face-helmet')!;
    assert.ok(helmet.getObjectByName(ribbon.name) === ribbon);
    const colors = ribbon.geometry.getAttribute('color').array.slice();
    board.setLivery(2);
    assert.deepEqual(ribbon.geometry.getAttribute('color').array, colors);
    board.setFall({ startedAt: 0, side: 1, severity: 1, cause: 'car' }, .52, 0, false);
    board.update(0, 0, 0, false, false, 1/60);
    assert.ok(helmet.getWorldPosition(new THREE.Vector3()).distanceTo(ribbon.getWorldPosition(new THREE.Vector3())) < 1e-6);
  } finally { disposeObject(board.group); }
});

test('bike ribbons move independently of the rigid accent vertices and recolor with paint', () => {
  const bike = new Motorcycle(getVehicle('north'));
  try {
    const geometry = mesh(bike.group, 'motorcycle-accent').geometry;
    const material = mesh(bike.group, 'motorcycle-accent').material as THREE.MeshStandardMaterial;
    assert.equal(material.map?.name, 'ribbon-webbing');
    const { position, normal, color } = geometry.attributes;
    const before = position.array.slice(), dyes = color.array.slice();
    bike.update(65, .8, -.16, false, false, 1/60);
    const [{ start, count }] = (position as THREE.BufferAttribute).updateRanges;
    assert.ok(start > 0 && start + count < before.length);
    assert.deepEqual(position.array.slice(start + count), before.slice(start + count));
    const uv = geometry.attributes.uv;
    assert.ok(uv && uv.count === position.count);
    assert.ok(uv.array.slice(0, start / 3 * 2).every(n => n === 0));
    assert.deepEqual(position.array.slice(0, start), before.slice(0, start));
    assert.notDeepEqual(position.array.slice(start), before.slice(start));
    assert.ok(Array.from(normal.array).every(Number.isFinite));
    bike.setLivery(1);
    assert.notDeepEqual(color.array.slice(start), dyes.slice(start));
    const reduced = () => bike.update(65, .8, -.16, false, false, 1/60, true);
    reduced();
    const frozen = position.array.slice();
    reduced();
    assert.deepEqual(position.array, frozen);
  } finally { disposeObject(bike.group); }
});

for (const mode of ['longboard', 'motorcycle'] as const) {
  test(mode + ' AI ribbons move independently and freeze with the pack', () => {
    const track = mode === 'longboard' ? new Track(DOWNHILL_STAGE) : new Track();
    const race = new Race(track, mode === 'longboard' ? LONGBOARD : getVehicle('apex'));
    race.phase = 'racing';
    const fleet = new RivalCars(mode);
    try {
      const [a, b] = fleet.group.children.map(group => mesh(group, mode === 'longboard' ? 'helmet-ribbons' : 'motorcycle-accent').geometry.attributes.position);
      const first = a.array.slice(), second = b.array.slice();
      race.opponents.cars[0].speed = 55;
      fleet.update(race, race.opponents.cars, 1/60);
      assert.notDeepEqual(a.array, first);
      assert.deepEqual(b.array, second);
      const held = a.array.slice();
      race.pause();
      fleet.update(race, race.opponents.cars, 0);
      assert.deepEqual(a.array, held);
    } finally { disposeObject(fleet.group); }
  });
}
