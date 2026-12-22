import test from 'node:test';
import sources from '../scripts/exotic_sources.json';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AUDI_VEHICLES, ELECTRIC_VEHICLES, EXOTIC_VEHICLES, RACING_VEHICLES, SPORTS_VEHICLES, VEHICLES, getVehicle, roadSpec, fuelRoadSpec } from '../src/content/vehicles.ts';
import { eventSelection } from '../src/content/modes.ts';
import { createPlayerVehicle } from '../src/render/car.ts';
import { RoadCar } from '../src/render/road-car.ts';
import { GhostVehicle } from '../src/render/ghost.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { vehicleThumbnail } from '../src/ui/vehicle-thumbnail.ts';
import { vehicleBody } from '../src/simulation/vehicle-collision.ts';
import { Race } from '../src/simulation/race.ts';
import { Track } from '../src/simulation/track.ts';
import { LIVERIES } from '../src/settings.ts';

const near = (a: number, b: number, tolerance = .0001) => assert.ok(Math.abs(a-b) < tolerance, a + ' vs ' + b);
test('P7 has a rear screen and AVATR 12 has a painted hatch within their collision bounds', async () => {
  for (const id of ['p7', 'avatr12'] as const) {
    const vehicle = getVehicle(id);
    const spec = vehicle.electric!;
    const file = readFileSync(new URL('../public/electric/' + id + '.glb', import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    try {
      const box = new THREE.Box3().setFromObject(scene, true);
      near(box.min.z, -spec.nose, .005);
      near(box.max.z, spec.tail, .005);
      near(box.max.y, spec.height, .005);
      assert.ok(Math.max(-box.min.x, box.max.x) <= vehicleBody(vehicle).halfWidth);
      const ray = new THREE.Raycaster(new THREE.Vector3(0, 2, 1.885), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject<THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(scene)[0];
      assert.equal(hit.object.material.name, id === 'p7' ? 'Tinted glass' : 'Paint_avatr12');
    } finally {
      disposeObject(scene);
    }
  }
});

for (const vehicle of [...ELECTRIC_VEHICLES, ...AUDI_VEHICLES, ...SPORTS_VEHICLES, ...EXOTIC_VEHICLES, ...RACING_VEHICLES]) {
  const { id } = vehicle;
  const spec = roadSpec(vehicle)!;
  const rear = vehicle.racer?.rearAxle ?? vehicle.sports?.rearAxle ?? spec;
  const path = (vehicle.racer ? '/racers/' : vehicle.audi ? '/audi/' : vehicle.sports ? '/sports/' : '/electric/') + id;
  test(id + ' is selectable in classic and free driving, with the correct drivetrain', () => {
    assert.ok(VEHICLES.includes(vehicle));
    assert.equal(getVehicle(id), vehicle);
    for (const event of ['free','race'] as const)
      assert.equal(eventSelection(event, 'classic', 'pine', id).vehicle, vehicle);
    assert.notEqual(eventSelection('free','mountain','pine',id).vehicle, vehicle);
    const bounds = vehicleBody(vehicle);
    near(bounds.halfWidth, spec.bodyWidth / 2 + .18);
    near(bounds.halfLength, Math.max(spec.nose, spec.tail));
    near(bounds.height, spec.height);
    const race = new Race(new Track(), vehicle);
    for (const fraction of [0,.08,.25,.42,.58,.75,.92,1]) {
      race.speed = vehicle.topSpeed / 3.6 * fraction;
      const ratios = vehicle.electric ? 1 : vehicle.gears ?? 6;
      // The four-speed 300 SL shifts exactly at the 25% and 75% samples.
      const gear = fraction === 0 ? 0 : Math.min(ratios, Math.floor(fraction * ratios) + 1);
      assert.equal(race.gear, gear);
      near(race.engineRevs, gear ? fraction * ratios - gear + 1 : 0);
    }
    race.speed = -2;
    assert.equal(race.gear, -1);
    assert.ok(vehicleThumbnail(vehicle).includes(path + '.png'));
    const png = readFileSync(new URL('../public' + path + '.png', import.meta.url));
    assert.equal(png.readUInt32BE(16), 528);
    assert.equal(png.readUInt32BE(20), 254);
  });

  test(id + ' uses Blender geometry for both the driver and the historical ghost', async () => {
    const file = readFileSync(new URL('../public' + path + '.glb', import.meta.url));
    const load = () => new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '');
    const asset = await load();
    const replay = await load();
    const original = GLTFLoader.prototype.loadAsync;
    const root = new THREE.Group();
    try {
      GLTFLoader.prototype.loadAsync = async url => {
        assert.equal(url, path + '.glb');
        return asset;
      };
      const car = createPlayerVehicle(vehicle);
      assert.ok(car instanceof RoadCar);
      const fuel = fuelRoadSpec(vehicle);
      if (fuel) {
        const { exhaustX, exhaustY, tail, exhaustInset } = fuel;
        assert.ok(car.exhaust);
        const z = tail - exhaustInset;
        const ports = car.exhaust.group.children;
        const expected = id === 'kite' ? [[0, .525, z]]
          : id === 'sl300' ? [[-.463, .202, z]]
          : id === 'agera' ? [[0, .319, z]]
          : id === 'rx7fd' ? [[-.515, .226, z]]
          : id === 'centenario' ? [-.105, 0, .105].map(x => [x, .36, z])
          : id === 'zonda' ? [-.052, .052].flatMap(x => [.641-.052, .641+.052].map(y => [x, y, z]))
          : id === 's13drift' ? [[-.504, .284, z]]
          : id === 'f40' ? [-.105, 0, .105].map(x => [x, .265, z])
          : id === 'huayra' ? [-.052, .052].flatMap(x => [.673-.052, .673+.052].map(y => [x, y, z]))
          : id === 'jesko' || id === 'jeskoabsolut' ? [[0, .448, z]]
          : [[-exhaustX, exhaustY, z], [exhaustX, exhaustY, z]];
        assert.deepEqual(ports.map(jet => jet.position.toArray()), expected);
        if (id === 'p918') assert.ok(ports.every(jet => jet.rotation.x < -1));
      } else assert.equal(car.exhaust, undefined);
      root.add(car.group);
      car.setLivery(1);
      GLTFLoader.prototype.loadAsync = async () => replay;
      const ghost = new GhostVehicle(vehicle);
      root.add(ghost.group);
      await Promise.resolve();
      assert.ok(car.needsPaint && !car.loadError);
      const body = car.group.getObjectByName(id + '_body')!;
      if (Object.hasOwn(sources, id)) {
        const source = sources[id as keyof typeof sources];
        assert.ok(body.userData.credits.includes(source.author));
        assert.ok(body.userData.credits.includes(source.source));
        if ('secondary' in source) assert.ok(body.userData.credits.includes(source.secondary.source));
        assert.ok(body.userData.credits.includes('https://creativecommons.org/licenses/by/4.0/'));
        const bounds = new THREE.Box3().setFromObject(body, true);
        near(bounds.min.z, -spec.nose, .006);
        near(bounds.max.z, spec.tail, .006);
        near(bounds.max.y, spec.height, .006);
        assert.ok(bounds.min.y > 0, id + ' body clearance');
      }
      if (id === 'rx7fd') assert.match(body.userData.credits, /Lexyc16[\s\S]*creativecommons.org\/licenses\/by\/4.0/);
      // Number plates can be grouped separately. Include their geometry in the clearance sweep.
      const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
      body.traverse(node => {
        if (node instanceof THREE.Mesh) meshes.push(node);
      });
      const paint = meshes.find(m => m.material.name === 'Paint_' + id)!.material;
      assert.equal(paint.color.getHex(), new THREE.Color(LIVERIES[1].color).getHex());
      car.setLivery(0);
      assert.equal(paint.color.getHexString(), spec.color);
      const lens = meshes.find(m => m.material.name === 'Brake')!.material;
      const resting = lens.emissiveIntensity;
      car.update(11,1,0,true,true,.1);
      for (const [index, hub] of car.hubs.entries()) {
        const caliper = hub.getObjectByName(id + '_caliper' + index)!;
        assert.equal(caliper.parent, hub);
        near(caliper.position.y, 0);
        near(caliper.position.z, 0);
        near(caliper.position.x, (index % 2 ? 1 : -1) * (index < 2 ? spec : rear).width * .371 / 2);
        near(caliper.rotation.x, 0);
      }
      assert.ok(lens.emissiveIntensity > 1);
      assert.ok(car.hubs[1].rotation.y < car.hubs[0].rotation.y);
      assert.ok(car.wheels[0].rotation.x < 0 && car.wheels[2].rotation.x === 0);
      car.update(10,0,0,false,false,.1);
      assert.ok(lens.emissiveIntensity < 1);
      assert.equal(lens.emissiveIntensity, resting, id + ' tail lights changed after braking');
      near(car.wheels[2].rotation.x, -1/rear.radius);
      for (const [i, hub] of car.hubs.entries()) {
        near(hub.position.x, (i%2 ? 1 : -1)*(i < 2 ? spec : rear).halfTrack);
        near(hub.position.z, (i<2 ? -1 : 1)*spec.halfBase);
        near(new THREE.Box3().setFromObject(hub, true).min.y,0,.001);
        assert.ok(hub.getObjectByName(id + '_hub' + i));
      }
      const ghostBody = ghost.group.getObjectByName(id + '_body')!;
      assert.ok(ghostBody.children.length > 0);
      ghostBody.traverse(node => {
        if (node instanceof THREE.Mesh) assert.ok(node.material.transparent && node.material.isMeshBasicMaterial);
      });
      // Sample the tread core over the full steering sweep in model space.
      for (const mesh of meshes) {
        const p = mesh.geometry.getAttribute('position');
        for (let i=0; i<p.count; i++) {
          const axle = p.getZ(i) < 0 ? spec : rear;
          const x=Math.abs(p.getX(i))-axle.halfTrack, y=p.getY(i)+spec.radius-axle.radius, z=Math.abs(p.getZ(i))-spec.halfBase;
          if (Math.abs(y)>axle.radius || Math.abs(z)>.51) continue;
          for (let j=-6; j<=6; j++) {
            const a=p.getZ(i)<0 ? j*.52/6 : 0;
            if (Math.abs(x*Math.cos(a)+z*Math.sin(a))<axle.width*.465)
              assert.ok(Math.hypot(y,z*Math.cos(a)-x*Math.sin(a))>axle.radius-.006, mesh.material.name);
          }
        }
      }
    } finally {
      GLTFLoader.prototype.loadAsync = original;
      disposeObject(root);
    }
  });
}
