import { MIXED_JET } from '../content/mixed';
import { Driver, DriverMotion, driverBounds } from './driver';
import { LongboardRider } from './longboard';
import { LongboardMotion, sampleRailBalance } from '../simulation/longboard-motion';
import * as THREE from 'three';
import { FighterJet } from './fighter-jet';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, wheelLayout, WHEEL_RADIUS, CAR_EXHAUST_PORTS } from './vehicle-model';
import type { VehicleMode } from '../content/vehicles';
import { rivalPants, rivalShirts, type RivalPants, type ShirtId } from '../content/rider-kits';
import { drawHelmets, type HelmetChoice } from '../content/helmets';
import { longboardAppearance, riderMode, settings } from '../settings';
import { rivalDrivers, type RivalPose } from '../simulation/opponents';
import type { Race } from '../simulation/race';
import { MountainBike } from './mountain-bike';
import { PEDAL_LIMIT } from '../simulation/mountain-bike';
import { Motorcycle, motorcycleExhaustPort } from './motorcycle';
import { placeGroundShadow } from './ground-shadow';
import { ExhaustFlames } from './exhaust-flames';
import { flightBank } from '../simulation/flight';

/** Rivals share the sculpted silhouette, with fewer subdivisions and two wheel batches. */
export class RivalCars {
  readonly group = new THREE.Group();
  readonly outfits: readonly ShirtId[];
  readonly pants: readonly (RivalPants | undefined)[];
  readonly helmets: readonly (HelmetChoice | undefined)[];
  private readonly models;
  private readonly exhausts = new Map<number, ExhaustFlames>();
  private sharedDriver?: Driver;
  private readonly cabin = new THREE.Sphere();
  constructor(mode: VehicleMode = 'car', flying = false, spectating = false, readonly mixedPlayer?: string) {
    const wheels = new Map<string, ReturnType<typeof buildWheelGeometry>>();
    let sharedBoard: LongboardRider | undefined;
    const drivers = rivalDrivers(mode, mixedPlayer);
    const playerMode = riderMode(mode);
    const reserved = spectating || playerMode === 'car' ? undefined : settings.helmets[playerMode].style;
    const styles = drawHelmets(flying ? 0 : drivers.filter(d => d.vehicle.mode !== 'car').length, reserved);
    this.helmets = drivers.map(({ vehicle }) => {
      const slot = riderMode(vehicle.mode);
      return flying || slot === 'car' ? undefined : { style: styles.pop()!, ribbons: settings.helmets[slot].ribbons };
    });
    this.outfits = (mixedPlayer || playerMode === 'longboard') && !flying
      ? rivalShirts(drivers.length, spectating ? undefined : settings.riderOutfit) : [];
    const pants = rivalPants(flying ? 0 : drivers.filter(d => riderMode(d.vehicle.mode) === 'longboard').length);
    this.pants = drivers.map(({ vehicle }) => riderMode(vehicle.mode) === 'longboard' ? pants.pop() : undefined);
    const trailBike = mode === 'bicycle' ? MountainBike.load() : undefined;
    this.models = drivers.map((driver, i) => {
      const vehicle = driver.vehicle;
      if (flying || (mixedPlayer && vehicle.id === MIXED_JET)) {
        const jet = new FighterJet(vehicle, driver.color, '#d7e7ed'); this.group.add(jet.group);
        return { car: jet.group, jet };
      }
      if (vehicle.mode === 'longboard') {
        const { length, color } = this.pants[i]!;
        const board = new LongboardRider(driver.color, vehicle, this.outfits[i], 'compact', sharedBoard, length, this.helmets[i]);
        board.setPantsColor(color);
        sharedBoard ??= board;
        this.group.add(board.group);
        return { car: board.group, board, motion: new LongboardMotion(), resting: false };
      }
      if (trailBike) {
        const { length, color } = this.pants[i]!;
        const mtb = new MountainBike(vehicle, undefined, { source: trailBike, color: driver.color }, {
          ...longboardAppearance(), outfit: this.outfits[i], pantsLength: length, pantsColor: color, helmet: this.helmets[i]!,
        });
        this.group.add(mtb.group);
        return { car: mtb.group, mtb };
      }
      if (vehicle.mode === 'motorcycle') {
        const bike = new Motorcycle(vehicle, 'rival', driver.color, driver.color, this.helmets[i]);
        this.group.add(bike.group);
        return { car: bike.group, bike };
      }
      const car = new THREE.Group(); car.scale.set(...vehicle.scale); this.group.add(car);
      const materials = createVehicleMaterials(driver.color, driver.color, 'rival');
      materials.glass.transparent = true;
      materials.glass.opacity = .55;
      materials.glass.depthWrite = false;
      const body = buildVehicleBody(vehicle, materials, 'rival', undefined, true);
      // Rival finishes are untextured. Keep normals and vertex tints intact.
      for (const part of body.children) if (part instanceof THREE.Mesh) part.geometry.deleteAttribute('uv');
      car.add(body);
      let wheelGeometry = wheels.get(vehicle.body);
      if (!wheelGeometry) {
        wheelGeometry = buildWheelGeometry('rival', vehicle.body);
        wheelGeometry.tyre.deleteAttribute('uv');
        wheelGeometry.rim.deleteAttribute('uv');
        wheels.set(vehicle.body, wheelGeometry);
      }
      const tyres = new THREE.InstancedMesh(wheelGeometry.tyre, materials.rubber, 4);
      const hubs = new THREE.InstancedMesh(wheelGeometry.rim, materials.alloy, 4);
      // Each rim follows its tyre exactly, including steering and suspension.
      hubs.instanceMatrix = tyres.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const { scale, centers } = wheelLayout(vehicle);
      tyres.scale.copy(scale); hubs.scale.copy(scale);
      car.add(tyres, hubs);
      return { car, pilot: undefined as Driver | undefined, pedals: new DriverMotion(), bounds: driverBounds(vehicle),
        tyres, centers, brake: materials.brake, vehicle, wheelAngle: 0, steering: NaN, travel: [0, 0, 0, 0] };
    });
  }
  private readonly wheel = new THREE.Object3D();

  update(race: Race, poses: RivalPose[], dt: number, reduced = false, frustum?: THREE.Frustum, elapsed = race.elapsed, eye?: THREE.Vector3) {
    this.group.visible = race.phase !== 'menu';
    if (!this.group.visible) { this.exhausts.forEach(exhaust => exhaust.reset()); this.models.forEach(model => model.jet?.exhaust.reset()); return; }
    this.models.forEach((model, i) => {
      const pose = poses[i]; if (!pose) return;
      const wasVisible = model.car.visible;
      const range = model.mtb ? (settings.quality === 'low' ? 90 : 150) : 230;
      model.car.visible = race.opponents.cars[i].active && (race.spectating || (pose.position.x - race.position.x) ** 2 + (pose.position.z - race.position.z) ** 2 < range ** 2);
      if (!model.car.visible) { this.exhausts.get(i)?.reset(); model.jet?.exhaust.reset(); return; }
      model.car.position.set(pose.position.x, pose.position.y + 0.065, pose.position.z); model.car.rotation.y = pose.heading + pose.driftAngle;
      model.car.rotation.order = 'YXZ'; model.car.rotation.x = pose.pitch;
      model.car.rotation.z = model.jet ? flightBank(pose.steering) : 0;
      if (model.jet) {
        model.jet.update(pose.speed, pose.steering, 0, false, false, dt);
        if (race.phase === 'racing' && race.opponents.cars[i].finishTime === null) model.jet.exhaust.update(pose.boosting, pose.speed, dt, reduced);
        else model.jet.exhaust.reset();
        return;
      }
      let windDetail = 0;
      if ((model.board || model.mtb) && !reduced && race.phase !== 'countdown' && !race.opponents.cars[i].fall) {
        // Fade subpixel cloth motion relative to the actual camera, including spectator views.
        const low = settings.quality === 'low';
        const distanceSq = eye ? model.car.position.distanceToSquared(eye) : 0;
        windDetail = 1 - THREE.MathUtils.smoothstep(distanceSq, low ? 10 ** 2 : 18 ** 2, low ? 24 ** 2 : 42 ** 2);
        if (windDetail && frustum && !frustum.intersectsSphere(this.cabin.set(model.car.position, 2))) windDetail = 0;
      }
      if (model.board) {
        const rival = race.opponents.cars[i];
        const slide = rival.braking && pose.speed > 13 && Math.abs(pose.steering) > .25;
        const brake = rival.braking && !slide;
        const tuck = pose.speed > 9 && !rival.braking;
        const resting = race.phase === 'countdown' || !!rival.fall;
        const push = !resting && pose.speed < 9 && !rival.braking;
        if (resting && !model.resting) model.motion.reset();
        model.resting = resting;
        if (!resting) model.motion.update(dt, { speed: pose.speed, steering: pose.steering, slide, standup: false, brake, tuck, push });
        sampleRailBalance(model.motion.pose, rival.railBrush, elapsed);
        if (rival.fall) model.car.rotation.y = race.track.headingAt(rival.distance);
        else model.car.rotation.y += model.motion.angle;
        model.board.alignToRoad(pose.position.y, race.track.grade(rival.distance), race.track.headingAt(rival.distance));
        model.board.setFall(rival.fall, elapsed, model.motion.pose.stanceYaw, reduced, race.track);
        if (pose.ride && !rival.fall) {
          model.car.position.y += pose.ride.height;
          model.car.rotation.x += pose.ride.pitch;
          model.car.rotation.z += pose.ride.roll;
          model.board.setTravel(pose.ride.travel);
        }
        model.board.update(pose.speed, pose.steering, model.motion.angle, brake, slide, dt, tuck, push, model.motion.pose, reduced, windDetail);
        return;
      }
      const groundPitch = race.track.hasJumps ? Math.atan(race.track.grade(race.opponents.cars[i].distance, 1.3)) : 0;
      if (race.track.hasJumps) {
        const rival = race.opponents.cars[i];
        const reach = (model.mtb ? .62 : rival.vehicle.mode === 'motorcycle' ? 0.9 : 1.3) * rival.vehicle.scale[2];
        model.car.position.y += Math.abs(Math.sin(groundPitch) - Math.sin(pose.pitch)) * reach * Math.max(0, 1 - pose.airHeight / 0.25);
      }
      if (pose.ride) {
        model.car.position.y += pose.ride.height;
        model.car.rotation.x += pose.ride.pitch;
        model.car.rotation.z += pose.ride.roll;
        (model.mtb ?? model.bike)?.setTravel(pose.ride.travel);
      }
      if (model.mtb || model.bike) {
        model.car.updateWorldMatrix(true, false);
        placeGroundShadow(model.car, pose.position, pose.airHeight, pose.heading + pose.driftAngle, groundPitch);
      }
      if (model.mtb) {
        if (race.phase === 'countdown') model.mtb.reset();
        const braking = race.opponents.cars[i].braking;
        const rolling = !braking && !pose.airborne && pose.speed > .05;
        model.mtb.update(pose.speed, pose.steering, pose.driftAngle, braking, false, dt,
          rolling && pose.speed < PEDAL_LIMIT, rolling && pose.speed >= PEDAL_LIMIT, pose.airborne, reduced, windDetail);
        return;
      }
      // Create jets only for visible opponents that actually boost; no idle effect cost.
      let exhaust = this.exhausts.get(i);
      if (!exhaust && pose.boosting && model.car.visible && race.phase === 'racing' && (!pose.airborne || race.isFlying)) {
        const vehicle = race.opponents.cars[i].vehicle;
        exhaust = new ExhaustFlames(model.bike ? [motorcycleExhaustPort(vehicle)] : CAR_EXHAUST_PORTS);
        (model.bike?.suspension ?? model.car).add(exhaust.group);
        this.exhausts.set(i, exhaust);
      }
      if (race.phase === 'countdown' || race.phase === 'finished' || (pose.airborne && !race.isFlying) || race.opponents.cars[i].finishTime !== null) exhaust?.reset();
      else if (race.phase === 'racing') exhaust?.update(pose.boosting, pose.speed, dt, reduced, pose.driftAngle);
      if (model.bike) {
        model.bike.update(pose.speed, pose.steering, pose.driftAngle, race.opponents.cars[i].braking, pose.drifting, dt, reduced);
        return;
      }
      const braking = race.opponents.cars[i].braking;
      if (frustum) {
        model.car.updateWorldMatrix(true, false);
        this.cabin.copy(model.bounds).applyMatrix4(model.car.matrixWorld);
      }
      if (!frustum || frustum.intersectsSphere(this.cabin)) {
        if (!model.pilot) {
          model.pilot = new Driver(model.vehicle, this.sharedDriver, model.pedals);
          this.sharedDriver ??= model.pilot;
          model.car.add(model.pilot.mesh);
        }
        model.pilot.mesh.visible = true;
        model.pilot.update(-pose.steering * .28, pose.driftAngle, pose.speed, braking, false, dt);
      } else {
        if (model.pilot) model.pilot.mesh.visible = false;
        model.pedals.update(pose.speed, braking, false, dt);
      }
      model.brake.emissiveIntensity = braking ? 2.8 : 0.3;
      const spin = pose.speed * dt / (WHEEL_RADIUS * model.vehicle.scale[1]);
      let changed = !wasVisible || spin !== 0 || model.steering !== pose.steering;
      for (let w = 0; w < 4; w++) {
        const travel = pose.ride?.travel[w] ?? 0;
        if (model.travel[w] !== travel) changed = true;
        model.travel[w] = travel;
      }
      if (!changed) return;
      model.wheelAngle -= spin;
      model.steering = pose.steering;
      for (let w = 0; w < 4; w++) {
        this.wheel.position.copy(model.centers[w]);
        this.wheel.position.y += model.travel[w] / model.vehicle.scale[1];
        // Both wheels on an axle share rotation, with independent suspension.
        if (w % 2 === 0) {
          this.wheel.rotation.set(model.wheelAngle, w === 0 ? -pose.steering * 0.28 : 0, 0, 'YXZ');
          this.wheel.updateMatrix();
        } else this.wheel.matrix.setPosition(this.wheel.position);
        model.tyres.setMatrixAt(w, this.wheel.matrix);
      }
      model.tyres.instanceMatrix.needsUpdate = true;
    });
  }
}
