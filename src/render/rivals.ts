import { watchRim } from './rim-blur';
import { FleetGroup, groundVehicleInView } from './fleet-group';
import { trafficRim } from './wheel-material';
import { fitLampAssemblies } from './lamp-fit';
import { WheelTravel } from './wheel-travel';
import { ROAD_SURFACE_OFFSET } from './road';
import { applyTeamWrap } from './team-wrap';
import { applyBodyDamage } from './body-damage';
import { applyWheelDamage } from './wheel-damage';
import type { WheelDamage } from '../simulation/wheel-damage';
import type { ImpactDebris } from './impact-debris';
import { isMixedAircraft } from '../content/mixed';
import { Driver, DriverMotion, driverBounds } from './driver';
import { LongboardRider } from './longboard';
import { LongboardMotion, pickBrake, sampleRailBalance } from '../simulation/longboard-motion';
import * as THREE from 'three';
import { FighterJet } from './fighter-jet';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, wheelLayout, rimRadius, WHEEL_RADIUS, carExhaustPorts } from './vehicle-model';
import { bikeGeometry, roadSpec, type VehicleMode } from '../content/vehicles';
import { rivalPants, rivalShirts, type RivalPants, type ShirtId } from '../content/rider-kits';
import { drawHelmets, type HelmetChoice } from '../content/helmets';
import { longboardAppearance, riderMode, settings } from '../settings';
import { rivalDrivers, type Rival, type RivalPose } from '../simulation/opponents';
import type { Race } from '../simulation/race';
import { RoadCar } from './road-car';
import { Offroader } from './offroader';
import { MountainBike } from './mountain-bike';
import { Motorcycle, motorcycleExhaustPort } from './motorcycle';
import { placeGroundShadow } from './ground-shadow';
import { ExhaustFlames } from './exhaust-flames';
import { flightBank } from '../simulation/flight';

/** Use the simulation's grid so the model, paint and handling always agree. */
export class RivalCars {
  readonly group = new FleetGroup();
  readonly outfits: readonly ShirtId[];
  readonly pants: readonly (RivalPants | undefined)[];
  readonly helmets: readonly (HelmetChoice | undefined)[];
  private readonly models;
  private readonly exhausts = new Map<number, ExhaustFlames>();
  private sharedDriver?: Driver;
  private readonly cabin = new THREE.Sphere();
  constructor(mode: VehicleMode = 'car', flying = false, spectating = false,
    readonly lineup?: readonly Pick<Rival, 'vehicle' | 'color'>[]) {
    const wheels = new Map<string, ReturnType<typeof buildWheelGeometry>>();
    let sharedBoard: LongboardRider | undefined;
    const sharedKit = {};
    const drivers = lineup ?? rivalDrivers(flying ? 'flight' : mode);
    const playerMode = riderMode(mode);
    const reserved = spectating || playerMode === 'car' ? undefined : settings.helmets[playerMode].style;
    const styles = drawHelmets(flying ? 0 : drivers.filter(d => d.vehicle.mode !== 'car').length, reserved);
    this.helmets = drivers.map(({ vehicle }) => {
      const slot = riderMode(vehicle.mode);
      return flying || slot === 'car' ? undefined : { style: styles.pop()!, ribbons: settings.helmets[slot].ribbons };
    });
    this.outfits = !flying && drivers.some(d => riderMode(d.vehicle.mode) === 'longboard')
      ? rivalShirts(drivers.length, spectating ? undefined : settings.riderOutfit) : [];
    const pants = rivalPants(flying ? 0 : drivers.filter(d => riderMode(d.vehicle.mode) === 'longboard').length);
    this.pants = drivers.map(({ vehicle }) => riderMode(vehicle.mode) === 'longboard' ? pants.pop() : undefined);
    this.models = drivers.map((driver, i) => {
      const vehicle = driver.vehicle;
      if (flying || isMixedAircraft(vehicle)) {
        const jet = new FighterJet(vehicle, driver.color, '#d7e7ed'); this.group.add(jet.group);
        return { car: jet.group, jet };
      }
      if (vehicle.mode === 'longboard') {
        const { length, color } = this.pants[i]!;
        const board = new LongboardRider(driver.color, vehicle, this.outfits[i], 'compact', sharedBoard, length, this.helmets[i]);
        board.setPantsColor(color);
        sharedBoard ??= board;
        this.group.add(board.group);
        return { car: board.group, board, motion: new LongboardMotion(pickBrake), resting: false, wheelTravel: new WheelTravel() };
      }
      if (vehicle.mode === 'bicycle') {
        const { length, color } = this.pants[i]!;
        const mtb = new MountainBike(vehicle, undefined, { color: driver.color, sharedKit }, {
          ...longboardAppearance(), outfit: this.outfits[i], pantsLength: length, pantsColor: color, helmet: this.helmets[i]!,
        });
        this.group.add(mtb.group);
        return { car: mtb.group, mtb, wheelTravel: new WheelTravel() };
      }
      if (vehicle.mode === 'motorcycle') {
        const bike = new Motorcycle(vehicle, 'rival', driver.color, driver.color, this.helmets[i]);
        applyTeamWrap(bike.group, vehicle, 'rival');
        this.group.add(bike.group);
        return { car: bike.group, bike, wheelTravel: new WheelTravel() };
      }
      if (vehicle.suspension || roadSpec(vehicle)) {
        const imported = vehicle.suspension ? new Offroader(vehicle, false) : new RoadCar(vehicle, undefined, this.sharedDriver, false);
        if (imported instanceof RoadCar) this.sharedDriver ??= imported.driver;
        this.group.add(imported.group);
        if (imported.exhaust) this.exhausts.set(i, imported.exhaust);
        return { car: imported.group, imported, wheelTravel: new WheelTravel() };
      }
      const car = new THREE.Group(); car.scale.set(...vehicle.scale); this.group.add(car);
      const materials = createVehicleMaterials(driver.color, driver.color, 'rival');
      materials.glass.transparent = true;
      materials.glass.opacity = .55;
      materials.glass.depthWrite = false;
      const body = buildVehicleBody(vehicle, materials, 'rival', undefined, true);
      fitLampAssemblies(body,vehicle);
      // Only the paint batch needs UVs for the compact race wrap.
      for (const part of body.children) if (part instanceof THREE.Mesh) part.geometry.deleteAttribute('uv');
      car.add(body);
      applyTeamWrap(car, vehicle, 'rival');
      let wheelGeometry = wheels.get(vehicle.body);
      if (!wheelGeometry) {
        wheelGeometry = buildWheelGeometry('rival', vehicle.body);
        wheelGeometry.tyre.deleteAttribute('uv');
        wheelGeometry.rim.deleteAttribute('uv');
        wheels.set(vehicle.body, wheelGeometry);
      }
      const tyres = new THREE.InstancedMesh(wheelGeometry.tyre, materials.rubber, 4);
      const hubs = new THREE.InstancedMesh(wheelGeometry.rim, trafficRim(wheelGeometry.rim, materials.alloy), 4);
      // Each rim follows its tyre exactly, including steering and suspension.
      hubs.instanceMatrix = tyres.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const { scale, centers } = wheelLayout(vehicle);
      tyres.scale.copy(scale); hubs.scale.copy(scale);
      car.add(tyres, hubs);
      const angles = [0, 0, 0, 0];
      centers.forEach((center, i) => watchRim(hubs, rimRadius(vehicle.body), Math.sign(center.x) * .173, false, () => angles[i], i));
      return { car, pilot: undefined as Driver | undefined, pedals: new DriverMotion(), bounds: driverBounds(vehicle),
        tyres, hubs, centers, damaged: [] as THREE.Group[], faults: undefined as WheelDamage | undefined,
        brake: materials.brake, vehicle, wheelTravel: new WheelTravel(),
        angles, steering: NaN, travel: [0, 0, 0, 0] };
    });
  }
  private readonly wheel = new THREE.Object3D();
  private readonly hidden = new THREE.Matrix4().makeScale(0,0,0);

  update(race: Race, poses: RivalPose[], dt: number, reduced = false, frustum?: THREE.Frustum, elapsed = race.elapsed,
    eye?: THREE.Vector3, debris?: ImpactDebris, shadow?: THREE.Frustum) {
    this.group.visible = race.phase !== 'menu';
    if (!this.group.visible) { this.exhausts.forEach(exhaust => exhaust.reset()); this.models.forEach(model => model.jet?.exhaust.reset()); return; }
    this.models.forEach((model, i) => {
      const pose = poses[i]; if (!pose) return;
      const wasVisible = model.car.visible;
      const rival = race.opponents.cars[i];
      const range = model.mtb ? (settings.quality === 'low' ? 90 : 150) : 230;
      model.car.visible = rival.active && (race.spectating || (pose.position.x - race.position.x) ** 2 + (pose.position.z - race.position.z) ** 2 < range ** 2);
      // Keep board motion, aircraft and detached parts/fire on their original timelines.
      if (model.car.visible && frustum && !model.jet && !model.board && !rival.fall
        && !groundVehicleInView(pose.position, race.track.vehicleScale, pose.airHeight, frustum, shadow)
        && !race.damage.get(rival.id)) {
        model.car.visible = false;
        if (model.pilot) model.pilot.mesh.visible = false;
        if (model.imported) model.imported.driver?.motion.update(pose.speed, rival.braking, !rival.braking, dt);
        else model.pedals?.update(pose.speed, rival.braking, false, dt);
      }
      if (!model.car.visible) { this.exhausts.get(i)?.reset(); model.jet?.exhaust.reset(); return; }
      const heading = pose.heading + pose.driftAngle;
      if (!wasVisible || !dt) model.wheelTravel?.reset();
      model.car.position.set(pose.position.x, pose.position.y + (model.imported || model.tyres ? ROAD_SURFACE_OFFSET : .065), pose.position.z);
      model.car.rotation.y = heading;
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
        const motion = model.wheelTravel.step(pose, model.car.rotation.y, dt, rival.vehicle, false, false);
        model.board.update(pose.speed, pose.steering, model.motion.angle, brake, slide, dt, tuck, push, model.motion.pose, reduced, windDetail, motion);
        return;
      }
      const braking = rival.braking;
      const motion = model.wheelTravel.step(pose, heading, dt, rival.vehicle, braking, !braking, pose.airborne, race.track.vehicleScale);
      const groundPitch = race.opponents.usesVerticalMotion ? Math.atan(race.track.grade(race.opponents.cars[i].distance, 1.3)) : 0;
      if (race.opponents.usesVerticalMotion) {
        const reach = (model.mtb ? bikeGeometry(rival.vehicle).halfBase : rival.vehicle.mode === 'motorcycle' ? 0.9 : 1.3) * rival.vehicle.scale[2];
        model.car.position.y += Math.abs(Math.sin(groundPitch) - Math.sin(pose.pitch)) * reach * race.track.vehicleScale * Math.max(0, 1 - pose.airHeight / 0.25);
      }
      if (pose.ride) {
        model.car.position.y += pose.ride.height;
        model.car.rotation.x += pose.ride.pitch;
        model.car.rotation.z += pose.ride.roll;
        (model.mtb ?? model.bike)?.setTravel(pose.ride.travel);
      }
      if (model.imported) {
        const car = model.imported;
        if (car.needsPaint) applyTeamWrap(car.group, car.vehicle, 'rival');
        if (car instanceof Offroader) {
          car.articulate(pose, (x, z) => race.track.surfaceHeight(x, z, race.isMini ? race.opponents.cars[i].distance : undefined));
        } else {
          if (pose.ride) car.setTravel(pose.ride.travel);
          model.car.updateWorldMatrix(true, false);
          placeGroundShadow(model.car, pose.position, pose.airHeight, pose.heading + pose.driftAngle, groundPitch);
        }
        applyBodyDamage(car.group, car.vehicle, race.damage.get(rival.id), debris, pose.speed);
        car.update(pose.speed, pose.steering, pose.driftAngle, braking, pose.drifting, dt, !braking, motion);
        applyWheelDamage(car.group,car.vehicle,car.wheels,race.damage.wheels(rival.id),debris,pose.speed);
        if (race.phase === 'racing' && race.opponents.cars[i].finishTime === null) {
          car.exhaust?.update(pose.boosting, pose.speed, dt, reduced, pose.driftAngle);
        } else car.exhaust?.reset();
        return;
      }
      if (model.mtb || model.bike) {
        model.car.updateWorldMatrix(true, false);
        placeGroundShadow(model.car, pose.position, pose.airHeight, pose.heading + pose.driftAngle, groundPitch);
      }
      if (model.mtb) {
        if (model.mtb.needsPaint) applyTeamWrap(model.car, model.mtb.vehicle, 'rival');
        if (race.phase === 'countdown') model.mtb.reset();
        model.mtb.setRailContact(rival.railBrush, elapsed);
        const action = braking || pose.airborne ? 'coast' : pose.bikeAction;
        model.mtb.update(pose.speed, pose.steering, pose.driftAngle, braking, false, dt,
          action === 'standing' ? 'standing' : action === 'seated', action === 'tuck', pose.airborne, reduced, windDetail, pose, motion);
      }
      // Create jets only for visible opponents that actually boost; no idle effect cost.
      let exhaust = this.exhausts.get(i);
      if (!exhaust && pose.boosting && model.car.visible && race.phase === 'racing' && (!pose.airborne || race.isFlying)) {
        const vehicle = race.opponents.cars[i].vehicle;
        if (model.mtb) exhaust = model.mtb.tailExhaust();
        else {
          exhaust = new ExhaustFlames(model.bike ? [motorcycleExhaustPort(vehicle)] : carExhaustPorts(vehicle));
          (model.bike?.suspension ?? model.car).add(exhaust.group);
        }
        if (exhaust) this.exhausts.set(i, exhaust);
      }
      if (race.phase === 'countdown' || race.phase === 'finished' || (pose.airborne && !race.isFlying) || race.opponents.cars[i].finishTime !== null) exhaust?.reset();
      else if (race.phase === 'racing') exhaust?.update(pose.boosting, pose.speed, dt, reduced, pose.driftAngle);
      if (model.mtb) return;
      if (model.bike) {
        model.bike.update(pose.speed, pose.steering, pose.driftAngle, braking, pose.drifting, dt, reduced, motion);
        return;
      }
      applyBodyDamage(model.car, model.vehicle, race.damage.get(rival.id), debris, pose.speed);
      const steer = -pose.steering * .28;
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
        model.pilot.update(steer, pose.driftAngle, pose.speed, braking, false, dt);
      } else {
        if (model.pilot) model.pilot.mesh.visible = false;
        model.pedals.update(pose.speed, braking, false, dt);
      }
      model.brake.emissiveIntensity = braking ? 2.8 : 0.3;
      const scale = model.vehicle.scale[1];
      const faults = race.damage.wheels(rival.id);
      let changed = !wasVisible || model.steering !== pose.steering || model.faults !== faults;
      for (let w = 0; w < 4; w++) {
        const hub = model.centers[w];
        const distance = motion?.roll(w, hub.x * scale, hub.z * scale, w < 2 ? steer : 0, pose.drifting && w >= 2) ?? pose.speed * dt;
        model.angles[w] -= distance / (WHEEL_RADIUS * scale);
        const travel = pose.ride?.travel[w] ?? 0;
        if (distance || model.travel[w] !== travel) changed = true;
        model.travel[w] = travel;
      }
      if (!changed) return;
      model.steering = pose.steering;
      model.faults = faults;
      for (let w = 0; w < 4; w++) {
        this.wheel.position.copy(model.centers[w]);
        this.wheel.position.y += model.travel[w] / scale;
        if (w % 2 === 0 || model.angles[w] !== model.angles[w - 1]) {
          this.wheel.rotation.set(model.angles[w], w < 2 ? steer : 0, 0, 'YXZ');
          this.wheel.updateMatrix();
        } else this.wheel.matrix.setPosition(this.wheel.position);
        // Promote only a damaged instance to a private, deformable wheel.
        // The other cars and wheels retain the shared tyre and rim batches.
        if (faults?.wheels[w]) {
          let wheel = model.damaged[w];
          if (!wheel) {
            const hub = new THREE.Group();
            wheel = model.damaged[w] = new THREE.Group();
            wheel.add(new THREE.Mesh(model.tyres.geometry,model.tyres.material),
              new THREE.Mesh(model.hubs.geometry,model.hubs.material));
            hub.add(wheel);
            model.tyres.add(hub);
          }
          wheel.parent!.position.copy(this.wheel.position);
          wheel.parent!.rotation.y = w < 2 ? steer : 0;
          wheel.rotation.x = model.angles[w];
          model.tyres.setMatrixAt(w,this.hidden);
        } else {
          if (model.damaged[w]) {
            model.damaged[w].parent?.removeFromParent();
            delete model.damaged[w];
          }
          model.tyres.setMatrixAt(w,this.wheel.matrix);
        }
      }
      model.tyres.instanceMatrix.needsUpdate = true;
      applyWheelDamage(model.car,model.vehicle,model.damaged,faults,debris,pose.speed);
    });
  }
}
