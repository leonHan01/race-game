import * as THREE from 'three';
import type { Race } from '../simulation/race';
import type { GhostFrame } from '../simulation/ghost';
import { fuelRoadSpec, getVehicle, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { getAircraft } from '../content/aircraft';
import { GHOST_COLORS } from '../content/ghosts';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, wheelLayout, WHEEL_RADIUS, CAR_EXHAUST_PORTS } from './vehicle-model';
import { LongboardRider } from './longboard';
import { Motorcycle, motorcycleExhaustPort } from './motorcycle';
import { disposeObject } from './dispose';
import { RoadCar, roadExhaustPorts } from './road-car';
import { ExhaustFlames } from './exhaust-flames';
import { buildFighterJet, fighterExhaust } from './fighter-jet';
import { getAirframe } from '../content/airframes';
import { flightBank } from '../simulation/flight';

/** A visual-only historical run: no collider, shadow or leaderboard entry. */
export class GhostVehicle {
  readonly group: THREE.Group;
  readonly color: string;
  private readonly rider?: LongboardRider;
  private readonly bike?: Motorcycle;
  private readonly roadCar?: RoadCar;
  private readonly jet?: ReturnType<typeof buildFighterJet>;
  private readonly wheels: THREE.Group[] = [];
  private readonly material = new THREE.MeshBasicMaterial({
    color: '#89e9f2', transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false,
  });
  private time = 0;
  private exhaust?: ReturnType<typeof fighterExhaust>;

  constructor(readonly vehicle: VehicleDefinition, readonly index = 0, readonly flying = false) {
    this.color = GHOST_COLORS[index] ?? GHOST_COLORS[0]; this.material.color.set(this.color);
    if (flying) {
      this.jet = buildFighterJet(getAirframe(vehicle.id), this.color, this.color, this.material);
      this.group = new THREE.Group(); this.group.add(this.jet.group);
    } else if (roadSpec(vehicle)) {
      this.roadCar = new RoadCar(vehicle, this.material);
      this.group = this.roadCar.group;
    } else if (vehicle.mode === 'longboard') {
      this.rider = new LongboardRider(this.color, vehicle, 'leathers', 'compact'); this.group = this.rider.group;
    } else if (vehicle.mode === 'motorcycle') {
      this.bike = new Motorcycle(vehicle, 'ghost'); this.group = this.bike.group;
    } else {
      this.group = new THREE.Group(); this.group.scale.set(...vehicle.scale);
      const materials = createVehicleMaterials(this.color, this.color, 'rival');
      this.group.add(buildVehicleBody(vehicle, materials, 'rival'));
      const geometry = buildWheelGeometry('rival', vehicle.body);
      const layout = wheelLayout(vehicle), axles = new THREE.Group();
      axles.scale.copy(layout.scale); this.group.add(axles);
      for (const center of layout.centers) {
        const wheel = new THREE.Group(); wheel.position.copy(center);
        wheel.rotation.order = 'YXZ';
        wheel.add(new THREE.Mesh(geometry.tyre, materials.rubber), new THREE.Mesh(geometry.rim, materials.alloy));
        this.wheels.push(wheel); axles.add(wheel);
      }
    }
    const originals = new Set<THREE.Material>(); const textures = new Set<THREE.Texture>();
    this.group.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      // Only local procedural meshes use this unlit, untextured silhouette.
      // Preserve the position morphs that animate the rider's sleeves.
      if (!flying && !this.roadCar) {
        const geometry = object.geometry;
        geometry.deleteAttribute('normal');
        geometry.deleteAttribute('uv');
        geometry.deleteAttribute('color');
        delete geometry.morphAttributes.normal;
      }
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) if (material !== this.material) originals.add(material);
      object.material = this.material; object.castShadow = false; object.receiveShadow = false;
    });
    for (const material of originals) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
      material.dispose();
    }
    textures.forEach(texture => texture.dispose());
    this.group.name = `history-ghost-${index + 1}`; this.group.rotation.order = 'YXZ';
    this.reset();
  }

  reset() { this.group.visible = false; this.time = 0; this.exhaust?.reset(); this.jet?.setSpeed(0); }

  update(race: Race, elapsed: number, playerPosition: { x: number; y: number; z: number }, reduced = false) {
    const pose = race.phase === 'menu' ? null : race.ghost.sample(race.spectating ? Math.min(elapsed, race.ghost.replays[this.index]?.duration ?? elapsed) : elapsed, this.index);
    if (elapsed < this.time) this.exhaust?.reset();
    const dt = race.phase === 'racing' ? Math.max(0, Math.min(0.1, elapsed - this.time)) : 0; this.time = elapsed;
    const separation = pose ? Math.hypot(pose.position.x - playerPosition.x, pose.position.y - playerPosition.y, pose.position.z - playerPosition.z) : Infinity;
    this.group.visible = pose !== null && (race.spectating || separation < 230);
    if (!this.group.visible || !pose) { this.exhaust?.reset(); return; }
    // Keep the player's vehicle readable when the two trajectories overlap.
    this.material.opacity = race.spectating ? 0.75 : THREE.MathUtils.lerp(0.07, 0.28, THREE.MathUtils.clamp(separation / 6, 0, 1));
    this.place(race, pose);
    this.jet?.setSpeed(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt,
      pose.boosting, false, pose.longboardPose, reduced);
    if (this.rider) this.rider.update(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt, false, false, pose.longboardPose, reduced);
    else if (this.roadCar) this.roadCar.update(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt);
    else if (this.bike) this.bike.update(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt);
    else this.wheels.forEach((wheel, i) => {
      if (!race.isFlying && (!pose.handbrake || i < 2)) wheel.rotation.x -= pose.speed * dt / (WHEEL_RADIUS * this.vehicle.scale[1]);
      wheel.rotation.y = i < 2 ? THREE.MathUtils.clamp(-pose.steering * 0.3 - pose.driftAngle * 0.95, -0.52, 0.52) : 0;
    });
    if (this.rider && pose.boosting && !pose.airborne && race.phase === 'racing') {
      this.exhaust = this.rider.tailExhaust(pose.longboardPose?.stanceYaw ?? 0, this.color);
    } else if (!this.rider && !this.vehicle.electric && (pose.boosting || this.vehicle.id === 'cloud')
      && (!pose.airborne || race.isFlying) && race.phase === 'racing' && !this.exhaust) {
      const fuel = fuelRoadSpec(this.vehicle);
      this.exhaust = this.flying ? fighterExhaust(getAirframe(this.vehicle.id), this.color)
        : new ExhaustFlames(this.bike ? [motorcycleExhaustPort(this.vehicle)]
          : fuel ? roadExhaustPorts(fuel) : CAR_EXHAUST_PORTS, this.color);
      (this.bike?.suspension ?? this.group).add(this.exhaust.group);
    }
    if ((pose.airborne && !race.isFlying) || race.phase === 'countdown' || race.phase === 'finished') this.exhaust?.reset();
    else if (race.phase === 'racing') this.exhaust?.update(pose.boosting ?? false, pose.speed, dt, reduced, pose.driftAngle);
  }

  private place(race: Race, pose: GhostFrame) {
    this.group.position.set(pose.position.x, pose.position.y + 0.065, pose.position.z);
    this.group.rotation.set(pose.pitch, pose.yaw, race.isFlying ? flightBank(pose.steering) + (pose.flightRoll ?? 0) : 0, 'YXZ');
    if (!this.rider && !race.track.hasJumps) return;
    const heading = race.track.headingAt(pose.distance);
    if (this.rider) {
      this.rider.alignToRoad(pose.position.y, race.track.grade(pose.distance), heading, false);
    } else {
      const roadPitch = Math.atan(race.track.grade(pose.distance, 1.3) * Math.cos(pose.yaw - heading));
      const reach = this.roadCar?.spec.halfBase ?? (this.bike ? 0.9 : 1.3) * this.vehicle.scale[2];
      this.group.position.y += Math.abs(Math.sin(roadPitch) - Math.sin(pose.pitch)) * reach * Math.max(0, 1 - pose.airHeight / 0.25);
    }
  }
}

/** Models are created only for recorded runs and reused across matching starts. */
export class GhostFleet {
  readonly group = new THREE.Group();
  private readonly models: GhostVehicle[] = [];
  constructor() { this.group.name = 'historical-ghosts'; }

  reset() { this.models.forEach(model => model.reset()); }

  update(race: Race, elapsed: number, playerPosition: { x: number; y: number; z: number }, reduced = false) {
    const count = race.ghost.replays.length;
    while (!race.ghost.loading && this.models.length > count) {
      const model = this.models.pop()!; this.group.remove(model.group); disposeObject(model.group);
    }
    for (let i = 0; i < count; i++) {
      const id = race.ghost.replays[i].vehicleId;
      if (this.models[i]?.vehicle.id === id && this.models[i]?.flying === race.isFlying) continue;
      const vehicle = race.isFlying ? getAircraft(id) : getVehicle(id);
      if (this.models[i]?.vehicle.id === vehicle.id && this.models[i]?.flying === race.isFlying) continue;
      if (this.models[i]) {
        this.group.remove(this.models[i].group); disposeObject(this.models[i].group);
      }
      const model = new GhostVehicle(vehicle, i, race.isFlying); this.models[i] = model; this.group.add(model.group);
    }
    this.models.forEach(model => model.update(race, elapsed, playerPosition, reduced));
  }
}
