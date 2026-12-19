/** CPU-only bridge to Blender. No main module, game loop, canvas or WebGL. */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { JET_AIRFRAMES, airframeSurfaces, wingRings, canopyRise, finRings, airframeBodyRings, airframeDuct, FLAT_NOZZLE_SECTIONS } from '../src/content/airframes.ts';
import { PROCEDURAL_VEHICLES as VEHICLES } from '../src/content/vehicles.ts';
import { getAircraft } from '../src/content/aircraft.ts';
import { rimMaterial } from '../src/render/tyre-surface.ts';
import { LIVERIES } from '../src/settings.ts';

const describe = (object: THREE.Object3D) => {
  const { geometry, material, name } = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const attr = (id: string) => {
    const a = geometry.getAttribute(id);
    return Array.from(a.array, (raw, i) => {
      const n = a.normalized ? a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize) : raw;
      return Number(n.toFixed(6));
    });
  };
  const texture = (map: THREE.Texture | null) => map instanceof THREE.DataTexture ? {
    name: map.name, uv: attr('uv'), width: map.image.width, height: map.image.height,
    rgba: Buffer.from(map.image.data as Uint8Array).toString('base64'),
  } : undefined;
  return { name, p: attr('position'), n: attr('normal'), i: Array.from(geometry.index!.array),
    rotor: name === 'Rim' ? texture(material.map) : undefined,
    normalMap: name === 'Tyre' ? texture(material.normalMap) : undefined,
    tint: material.vertexColors && geometry.hasAttribute('color') ? attr('color') : null,
    opacity: material.opacity, color: material.color.toArray(), roughness: material.roughness ?? 0.3, metallic: material.metalness ?? 0,
    emission: material.emissive?.clone().multiplyScalar(material.emissiveIntensity).toArray(),
    coat: (material as THREE.MeshPhysicalMaterial).clearcoat ?? 0,
    coatRoughness: (material as THREE.MeshPhysicalMaterial).clearcoatRoughness ?? 0.03 };
};

const [mode, path] = process.argv.slice(2);
if (!path || !['wings', 'fleet', 'bikes', 'shells', 'sports', 'equipment'].includes(mode)) throw new Error('Specify wings|fleet|bikes|shells|sports|equipment and output path');
if (mode === 'equipment') {
  const { AIRFRAMES } = await import('../src/content/airframes.ts');
  const { LONGBOARDS } = await import('../src/content/vehicles.ts');
  const { buildFighterJet } = await import('../src/render/fighter-jet.ts');
  const { LongboardRider } = await import('../src/render/longboard.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const models = [];
  // Bake nested rider poses and wheel transforms into the static studio meshes.
  const capture = (id: string, kind: 'aircraft' | 'boards', group: THREE.Group) => {
    group.updateMatrixWorld(true);
    const meshes: ReturnType<typeof describe>[] = [];
    group.traverseVisible(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const mesh = node.clone(false);
      mesh.geometry = node.geometry.clone().applyMatrix4(node.matrixWorld);
      if (!mesh.geometry.index) mesh.geometry.setIndex(Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => i));
      meshes.push(describe(mesh));
      mesh.geometry.dispose();
    });
    models.push({ id, kind, meshes });
  };
  const selected = new Set(process.argv.slice(4));
  for (const frame of AIRFRAMES) {
    if (selected.size && !selected.has(frame.id)) continue;
    const model = buildFighterJet(frame, frame.finish.color, frame.finish.accent);
    capture(frame.id, 'aircraft', model.group);
    if (frame.sweep) {
      model.setSpeed(frame.sweep.endSpeed);
      capture(frame.id + '-swept', 'aircraft', model.group);
    }
    disposeObject(model.group);
  }
  for (const board of LONGBOARDS) {
    if (selected.size && !selected.has(board.id)) continue;
    const { group } = new LongboardRider(undefined, board);
    group.getObjectByName('downhill-athlete')!.visible = false;
    capture(board.id, 'boards', group);
    disposeObject(group);
  }
  writeFileSync(path, JSON.stringify(models));
} else if (mode === 'sports') {
  const { sportsBody } = await import('../src/render/sports-body.ts');
  const { sportsNoseJoint } = await import('../src/render/vehicle-model.ts');
  const joints = VEHICLES.filter(sportsBody).map(car => [car.body, sportsNoseJoint(car)]);
  writeFileSync(path, JSON.stringify(Object.fromEntries(joints)));
} else if (mode === 'shells') {
  const frames = JET_AIRFRAMES.map(frame => ({
    id: frame.id, faceted: frame.faceted, inlet: frame.inlet, fin: frame.fin, blade: finRings(frame), finX: frame.finX,
    rings: airframeBodyRings(frame), duct: airframeDuct(frame),
  }));
  writeFileSync(path, JSON.stringify({ frames, flatNozzle: FLAT_NOZZLE_SECTIONS }));
} else if (mode === 'wings') {
  const wings = Object.fromEntries(JET_AIRFRAMES.flatMap(frame => airframeSurfaces(frame).map(surface =>
    [surface.kind + '-' + frame.id, wingRings(surface)])));
  const glazing = (steps: number) => Array.from({ length: steps + 1 }, (_, i) => {
    const z = -Math.cos(Math.PI * i / steps);
    return [z, Math.sqrt(1 - z * z), canopyRise(z)];
  });
  writeFileSync(path, JSON.stringify({ wings, glass: glazing(12), stealth: glazing(8) }));
} else if (mode === 'bikes') {
  const { Motorcycle } = await import('../src/render/motorcycle.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const bikes = VEHICLES.filter(v => v.mode === 'motorcycle').map(vehicle => {
    const paint = LIVERIES[vehicle.id === 'ember' ? 1 : vehicle.id === 'apex' || vehicle.id === 'iron' ? 2 : 0];
    const bike = new Motorcycle(vehicle, 'player', paint.color, paint.accent);
    bike.group.name = vehicle.name;
    bike.suspension.name = 'Chassis';
    bike.frontAxle.name = 'Steering';
    const meshes: ReturnType<typeof describe>[] = [];
    const ids = new Map<THREE.BufferGeometry, number>();
    const node = (object: THREE.Object3D): object => {
      const { geometry } = object as THREE.Mesh;
      if (geometry && !ids.has(geometry)) ids.set(geometry, meshes.push(describe(object)) - 1);
      return {
        name: object.name, position: object.position.toArray(), scale: object.scale.toArray(),
        mesh: ids.get(geometry),
        children: object.children.filter(o => o.visible && o.name !== 'motorcycle-shadow').map(node),
      };
    };
    const root = node(bike.group);
    disposeObject(bike.group);
    return { id: vehicle.id, root, meshes };
  });
  writeFileSync(path, JSON.stringify(bikes));
} else {
  const { buildFighterJet, airframeLivery } = await import('../src/render/fighter-jet.ts');
  const { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, wheelLayout, playerWheelYaw } = await import('../src/render/vehicle-model.ts');
  const { disposeObject } = await import('../src/render/dispose.ts');
  const fleet = [];
  for (const frame of JET_AIRFRAMES) {
    const livery = airframeLivery(frame, 0);
    const { group } = buildFighterJet(frame, livery.color, livery.accent);
    fleet.push({ id: frame.id, name: getAircraft(frame.id).name.split(' · ')[0], kind: 'Air',
      scale: [1, 1, 1], meshes: group.children.map(describe) });
    disposeObject(group);
  }
  for (const [i, car] of VEHICLES.filter(v => v.mode === 'car').entries()) {
    const livery = LIVERIES[(i + 1) % 3];
    const materials = createVehicleMaterials(livery.color, livery.accent);
    const body = buildVehicleBody(car, materials);
    const { tyre, rim } = buildWheelGeometry('player', car.body);
    const rimFinish = rimMaterial();
    const wheels = (['Tyre', 'Rim'] as const).map(name => {
      const mesh = name === 'Tyre' ? new THREE.Mesh(tyre, materials.rubber) : new THREE.Mesh(rim, rimFinish);
      mesh.name = name;
      return describe(mesh);
    });
    const { scale, centers } = wheelLayout(car);
    fleet.push({ id: car.id, name: car.name, kind: 'Road', scale: car.scale, meshes: body.children.map(describe),
      wheels, wheelScale: scale.toArray(), wheelCenters: centers.map(c => c.toArray()), wheelYaw: centers.map(playerWheelYaw) });
    disposeObject(body); tyre.dispose(); rim.dispose(); rimFinish.map!.dispose(); rimFinish.dispose();
    Object.values(materials).forEach(material => material.dispose());
  }
  for (const model of fleet) {
    const triangles = model.meshes.reduce((n, mesh) => n + mesh.i.length / 3, 0)
      + (model.wheels ?? []).reduce((n, mesh) => n + mesh.i.length * 4 / 3, 0);
    console.log(model.kind, model.id, triangles);
  }
  writeFileSync(path, JSON.stringify(fleet));
}
