import { watchRim } from './rim-blur';
import { FleetGroup, groundVehicleInView } from './fleet-group';
import { applyRollover } from './rollover';
import { WheelTravel } from './wheel-travel';
import { fitVehicleToTrack, ROAD_SURFACE_OFFSET } from './road';
import * as THREE from 'three';
import type { Race } from '../simulation/race';
import type { GhostFrame, GhostRun } from '../simulation/ghost';
import { longboardAppearance, settings, type LongboardAppearance } from '../settings';
import { bikeGeometry, fuelRoadSpec, getVehicle, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { getAircraft } from '../content/aircraft';
import { GHOST_COLORS, MAX_GHOSTS } from '../content/ghosts';
import { drawHelmets } from '../content/helmets';
import { rivalPants, rivalShirts } from '../content/rider-kits';
import { buildVehicleBody, buildWheelGeometry, createVehicleMaterials, wheelLayout, rimRadius, WHEEL_RADIUS, carExhaustPorts } from './vehicle-model';
import { LongboardRider } from './longboard';
import { MountainBike } from './mountain-bike';
import { Motorcycle, motorcycleExhaustPort } from './motorcycle';
import { disposeObject } from './dispose';
import { RoadCar, roadExhaust, turnRoadWheels } from './road-car';
import { ExhaustFlames } from './exhaust-flames';
import { buildFighterJet, fighterExhaust } from './fighter-jet';
import { getAirframe } from '../content/airframes';
import { flightBank } from '../simulation/flight';

/** Assign older runs distinct outfits without writing random choices back into the records. */
export function legacyRiderLooks(count: number, random = Math.random): LongboardAppearance[] {
  const player = longboardAppearance();
  const shirts = rivalShirts(count, player.outfit, random);
  const helmets = drawHelmets(count, player.helmet.style, random);
  return rivalPants(count, random).map(({ length, color }, i) => ({
    ...player, outfit: shirts[i], pantsLength: length, pantsColor: color,
    helmet: { style: helmets[i], ribbons: player.helmet.ribbons },
  }));
}

/** A visual-only historical run: no collider, shadow or leaderboard entry. */
export class GhostVehicle {
  readonly group: THREE.Group;
  readonly color: string;
  private readonly rider?: LongboardRider;
  private readonly riderMaterials = new Set<THREE.Material>();
  private readonly marker?: THREE.Mesh;
  private readonly helmet?: THREE.Object3D;
  private readonly bounds = new THREE.Sphere(new THREE.Vector3(), 2.5);
  private readonly bike?: Motorcycle;
  private readonly mtb?: MountainBike;
  private readonly roadCar?: RoadCar;
  private readonly jet?: ReturnType<typeof buildFighterJet>;
  private readonly wheels: THREE.Group[] = [];
  private readonly wheelTravel?: WheelTravel;
  private readonly material = new THREE.MeshBasicMaterial({
    color: '#89e9f2', transparent: true, opacity: 0.28, depthWrite: false, toneMapped: false,
  });
  private time = 0;
  private riderTime = -1;
  private exhaust?: ReturnType<typeof fighterExhaust>;

  constructor(readonly vehicle: VehicleDefinition, readonly index = 0, readonly flying = false,
    readonly appearance?: LongboardAppearance) {
    this.color = GHOST_COLORS[index] ?? GHOST_COLORS[0]; this.material.color.set(this.color);
    if (!flying) this.wheelTravel = new WheelTravel();
    if (flying) {
      this.jet = buildFighterJet(getAirframe(vehicle.id), this.color, this.color, this.material);
      this.group = new THREE.Group(); this.group.add(this.jet.group);
    } else if (roadSpec(vehicle)) {
      this.roadCar = new RoadCar(vehicle, this.material);
      this.group = this.roadCar.group;
    } else if (vehicle.mode === 'longboard') {
      this.appearance = appearance ?? legacyRiderLooks(1)[0];
      this.rider = LongboardRider.player(vehicle, this.appearance);
      this.group = this.rider.group;
      this.group.traverse(part => {
        if (!(part instanceof THREE.Mesh)) return;
        for (const material of Array.isArray(part.material) ? part.material : [part.material]) {
          // Keep depth testing between articulated limbs as a close pass fades out.
          material.alphaHash = true;
          this.riderMaterials.add(material);
        }
      });
      this.helmet = this.group.getObjectByName('full-face-helmet');
      this.marker = new THREE.Mesh(new THREE.OctahedronGeometry(.075), this.material);
      this.marker.name = 'ghost-rank';
      this.marker.scale.y = 1.35;
      this.group.add(this.marker);
    } else if (vehicle.mode === 'bicycle') {
      this.mtb = new MountainBike(vehicle, this.material, undefined, appearance);
      this.group = this.mtb.group;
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
        watchRim(wheel, rimRadius(vehicle.body), Math.sign(center.x) * .173);
        this.wheels.push(wheel); axles.add(wheel);
      }
    }
    if (!this.rider) this.applySilhouette();
    this.group.name = `history-ghost-${index + 1}`; this.group.rotation.order = 'YXZ';
    this.reset();
  }

  private applySilhouette() {
    const originals = new Set<THREE.Material>(); const textures = new Set<THREE.Texture>();
    this.group.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      // Only local procedural meshes use this unlit, untextured silhouette.
      // Preserve the position morphs that animate the rider's sleeves.
      if (!this.flying && !this.roadCar) {
        const geometry = object.geometry;
        geometry.deleteAttribute('normal');
        geometry.deleteAttribute('uv');
        geometry.deleteAttribute('color');
        geometry.deleteAttribute('wheelSurface');
        geometry.deleteAttribute('lampProfile');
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
  }

  reset() {
    this.wheelTravel?.reset(); this.mtb?.reset(); this.group.visible = false; this.time = 0; this.riderTime = -1;
    this.exhaust?.reset(); this.jet?.setSpeed(0);
  }

  update(race: Race, elapsed: number, playerPosition: { x: number; y: number; z: number }, reduced = false,
    frustum?: THREE.Frustum, eye?: THREE.Vector3) {
    const pose = race.phase === 'menu' ? null : race.ghost.sample(race.spectating ? Math.min(elapsed, race.ghost.replays[this.index]?.duration ?? elapsed) : elapsed, this.index);
    if (elapsed < this.time) this.exhaust?.reset();
    const dt = race.phase === 'racing' ? Math.max(0, Math.min(0.1, elapsed - this.time)) : 0; this.time = elapsed;
    const separation = pose ? Math.hypot(pose.position.x - playerPosition.x, pose.position.y - playerPosition.y, pose.position.z - playerPosition.z) : Infinity;
    this.group.visible = pose !== null && (race.spectating || separation < 230) && (reduced || !pose.respawnHidden);
    if (this.rider && pose && this.group.visible) {
      this.bounds.center.copy(pose.position);
      this.group.visible = (race.spectating || separation > .45) && (!frustum || frustum.intersectsSphere(this.bounds));
    } else if (!this.flying && pose && this.group.visible && frustum) {
      this.group.visible = groundVehicleInView(pose.position, race.track.vehicleScale, 0, frustum);
    }
    if (!this.group.visible || !pose) { this.riderTime = -1; this.wheelTravel?.reset(); this.exhaust?.reset(); return; }
    if (!dt || pose.cut) this.wheelTravel?.reset();
    const motion = this.rider ? undefined : this.wheelTravel?.step(pose, pose.yaw, dt, this.vehicle,
      pose.braking, !pose.braking, pose.airborne || !!pose.crashRoll, race.track.vehicleScale);
    // Keep the player's vehicle readable when the two trajectories overlap.
    if (!this.rider) this.material.opacity = race.spectating ? 0.75 : THREE.MathUtils.lerp(0.07, 0.28, THREE.MathUtils.clamp(separation / 6, 0, 1));
    this.place(race, pose, reduced);
    this.jet?.setSpeed(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt,
      pose.boosting, false, pose.longboardPose, reduced);
    if (this.rider) {
      const opacity = race.spectating ? 1 : THREE.MathUtils.smoothstep(separation, .45, 2.5);
      for (const material of this.riderMaterials) material.opacity = opacity;
      this.material.opacity = opacity;
      const distance = eye ? this.group.position.distanceTo(eye) : separation;
      const wind = 1 - THREE.MathUtils.smoothstep(distance, 10, settings.quality === 'low' ? 24 : 42);
      // Position stays interpolated every paint. Distant joints and cloth only need the recording rate.
      const sincePose = elapsed - this.riderTime;
      if (wind > 0 || this.riderTime < 0 || sincePose < 0 || sincePose >= .05 || race.phase !== 'racing') {
        const step = this.riderTime < 0 || sincePose < 0 || race.phase !== 'racing' ? dt : Math.min(.1, sincePose);
        this.riderTime = elapsed;
        this.rider.update(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, step,
          false, false, pose.longboardPose, reduced, wind, this.wheelTravel?.step(pose, pose.yaw, step, this.vehicle, false, false));
        if (this.helmet && this.marker) {
          this.group.worldToLocal(this.helmet.getWorldPosition(this.marker.position));
          this.marker.position.y += .32;
        }
      }
    } else if (this.roadCar) this.roadCar.update(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt, false, motion);
    else if (this.mtb) this.mtb.update(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt, pose.standingPedal ? 'standing' : !!pose.pedalling, !!pose.tucked, pose.airborne, reduced, 1, pose, motion);
    else if (this.bike) this.bike.update(pose.speed, pose.steering, pose.driftAngle, pose.braking, pose.handbrake, dt, reduced, motion);
    else if (!race.isFlying && this.wheels.length) {
      const scale = this.vehicle.scale[1], radius = WHEEL_RADIUS * scale;
      // YXZ groups combine the steering pivot and rolling mesh.
      turnRoadWheels(this.wheels, this.wheels, radius, motion ?? pose.speed * dt,
        pose.steering, pose.driftAngle, pose.handbrake, radius, scale, pose.speed);
    }
    if (this.mtb) {
      if (pose.boosting && !pose.airborne && race.phase === 'racing') this.exhaust = this.mtb.tailExhaust(this.color);
    } else if (this.rider && pose.boosting && !pose.airborne && race.phase === 'racing') {
      this.exhaust = this.rider.tailExhaust(pose.longboardPose?.stanceYaw ?? 0, this.color);
    } else if (!this.rider && !this.vehicle.electric && (pose.boosting || this.vehicle.id === 'cloud')
      && (!pose.airborne || race.isFlying) && race.phase === 'racing' && !this.exhaust) {
      const fuel = fuelRoadSpec(this.vehicle);
      this.exhaust = this.flying ? fighterExhaust(getAirframe(this.vehicle.id), this.color)
        : fuel ? roadExhaust(fuel, this.color)
        : new ExhaustFlames(this.bike ? [motorcycleExhaustPort(this.vehicle)] : carExhaustPorts(this.vehicle), this.color);
      (this.bike?.suspension ?? this.group).add(this.exhaust.group);
    }
    if ((pose.airborne && !race.isFlying) || race.phase === 'countdown' || race.phase === 'finished') this.exhaust?.reset();
    else if (race.phase === 'racing') this.exhaust?.update(pose.boosting ?? false, pose.speed, dt, reduced, pose.driftAngle);
  }

  private place(race: Race, pose: GhostFrame, reduced: boolean) {
    this.group.position.set(pose.position.x, pose.position.y + (this.vehicle.mode === 'car' && !this.flying ? ROAD_SURFACE_OFFSET : .065), pose.position.z);
    this.group.rotation.set(pose.pitch, pose.yaw, race.isFlying ? flightBank(pose.steering) + (pose.flightRoll ?? 0) : 0, 'YXZ');
    if (pose.crashRoll && !race.isFlying) applyRollover(this.group, this.vehicle, pose.crashRoll, !reduced && !pose.airborne);
    if (!this.rider && !race.track.hasJumps) return;
    const heading = race.track.headingAt(pose.distance);
    if (this.rider) {
      this.rider.alignToRoad(pose.position.y, race.track.grade(pose.distance), heading, false);
    } else {
      const roadPitch = Math.atan(race.track.grade(pose.distance, 1.3) * Math.cos(pose.yaw - heading));
      const reach = this.roadCar?.spec.halfBase ?? (this.mtb ? bikeGeometry(this.vehicle).halfBase : this.bike ? 0.9 : 1.3) * this.vehicle.scale[2];
      this.group.position.y += Math.abs(Math.sin(roadPitch) - Math.sin(pose.pitch)) * reach * race.track.vehicleScale * Math.max(0, 1 - pose.airHeight / 0.25);
    }
  }
}

/** Models are created only for recorded runs and reused across matching starts. */
export class GhostFleet {
  readonly group = new FleetGroup();
  private readonly models: GhostVehicle[] = [];
  private runs?: readonly GhostRun[];
  private legacyLooks?: LongboardAppearance[];
  constructor() { this.group.name = 'historical-ghosts'; }

  reset(recovering = false) {
    if (!recovering) { this.legacyLooks = undefined; this.runs = undefined; }
    this.models.forEach(model => model.reset());
  }

  update(race: Race, elapsed: number, playerPosition: { x: number; y: number; z: number }, reduced = false,
    frustum?: THREE.Frustum, eye?: THREE.Vector3) {
    if (this.runs !== race.ghost.replays && !race.ghost.loading) {
      this.syncModels(race);
      this.runs = race.ghost.replays;
    }
    this.models.forEach(model => model.update(race, elapsed, playerPosition, reduced, frustum, eye));
  }

  private syncModels(race: Race) {
    const count = race.ghost.replays.length;
    while (this.models.length > count) {
      const model = this.models.pop()!; this.group.remove(model.group); disposeObject(model.group);
    }
    for (let i = 0; i < count; i++) {
      const { vehicleId: id, rider } = race.ghost.replays[i];
      const vehicle = race.isFlying ? getAircraft(id) : getVehicle(id);
      const current = this.models[i];
      let look: LongboardAppearance | undefined;
      if (vehicle.mode === 'bicycle') look = longboardAppearance(rider);
      else if (!race.isFlying && vehicle.mode === 'longboard') {
        look = rider ? longboardAppearance(rider) : (this.legacyLooks ??= legacyRiderLooks(MAX_GHOSTS))[i];
      }
      if (current?.vehicle.id === vehicle.id && current.flying === race.isFlying
        && JSON.stringify(current.appearance) === JSON.stringify(look)) continue;
      if (this.models[i]) {
        this.group.remove(this.models[i].group); disposeObject(this.models[i].group);
      }
      const model = new GhostVehicle(vehicle, i, race.isFlying, look);
      fitVehicleToTrack(model.group, race.track);
      this.models[i] = model; this.group.add(model.group);
    }
  }
}
