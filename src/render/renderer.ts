import { landscapeStage, supportsLandscape } from '../content/landscapes';
import { VehicleShowroom } from './showroom';
import { RoadCar } from './road-car';
import { Offroader } from './offroader';
import { creekDepth, terrainPitch } from '../simulation/free-roam';
import * as THREE from 'three';
import type { Race } from '../simulation/race';
import type { Controls } from '../simulation/race';
import { Track } from '../simulation/track';
import { settings, smokeSides, stageWeather, type Weather } from '../settings';
import { halfTrack, WHEEL_RADIUS } from './vehicle-model';
import { BIKE_WHEEL_RADIUS } from '../content/wheel-layout';
import { MIXED_JET } from '../content/mixed';
import { createPlayerVehicle } from './car';
import { ScenicSky } from './scenic-sky';
import { Rain } from './rain';
import { buildWorld } from './world';
import { DustTrail, type WaistPlumes } from './dust-trail';
import { SkidMarks } from './skid-marks';
import { LongboardMarks } from './longboard-marks';
import { capturePose, type VehiclePose } from '../presentation';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { eventSelection } from '../content/modes';
import { LongboardRider } from './longboard';
import { OncomingCarView } from './oncoming-car';
import { disposeObject } from './dispose';
import { RivalCars } from './rivals';
import { ContactSparks } from './scrape-sparks';
import { createVehicleEnvironment } from './vehicle-environment';
import { placeGroundShadow } from './ground-shadow';
import { BIKE_AXLES, Motorcycle } from './motorcycle';
import { DownhillWind } from './downhill-wind';
import { frameSideCamera, SIDE_FOV } from './side-camera';
import { CHASE_FOV, ROAD_SURFACE_OFFSET, LOOK_AHEAD, chaseLift, chaseDistance, chaseHeight, chaseTarget } from './chase-camera';
import { SprintView } from './sprint-view';
import { spectatorFocus } from '../simulation/spectator';
import { FreeCamera } from './free-camera';
import { CameraReturn } from './camera-return';
import { GhostFleet } from './ghost';
import { FighterJet } from './fighter-jet';
import { AirCombatView } from './air-combat-view';
import { FlightCrashEffect } from './flight-crash';
import { FlightCue, FlightView } from './flight-view';
import { WingVapor } from './wing-vapor';
import { getAirframe } from '../content/airframes';
import { flightBank } from '../simulation/flight';

export class RallyRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly freeCamera = new FreeCamera();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.12, 6500);
  car: ReturnType<typeof createPlayerVehicle>;
  private appliedLivery?: number;
  private appliedCrash?: boolean;
  private readonly viewport = new THREE.Vector2();
  private rivals?: RivalCars;
  private contactSparks?: ContactSparks;
  private indoorView?: { projection: THREE.Matrix4; frustum: THREE.Frustum };
  private ghost?: GhostFleet;
  private crashEffect?: FlightCrashEffect;
  private sceneryRoot = new THREE.Group();
  private spectatorOccluders: THREE.Object3D[] = [];
  private dust?: DustTrail;
  private waistSmoke?: WaistPlumes;
  private rutContact = new THREE.Vector3();
  private rearLeft = new THREE.Vector3();
  private rearRight = new THREE.Vector3();
  private skidMarks?: SkidMarks;
  private targetPosition = new THREE.Vector3();
  private targetLook = new THREE.Vector3();
  private cameraAnchor?: THREE.Vector3;
  private cameraReturn?: CameraReturn;
  private finishCameraPosition?: THREE.Vector3;
  private finishCameraLook?: THREE.Vector3;
  readonly flightCue = new FlightCue();
  private combatView?: AirCombatView;
  private flightView = new FlightView();
  private vapor?: WingVapor;
  private wind?: DownhillWind;
  private oncoming?: OncomingCarView;
  private sprintView = new SprintView();
  private motionPreference?: MediaQueryList;
  private sky = new ScenicSky();
  private environmentKey?: string;
  private weather!: Weather;
  private rain?: Rain;
  private headlight?: THREE.SpotLight;
  private roadMaterials!: Set<THREE.MeshStandardMaterial>;
  private hemisphere = new THREE.HemisphereLight('#fff0d8', '#686e4f', 2.5);
  private sun = new THREE.DirectionalLight('#ffdda4', 3.5);
  private scenery: ReturnType<typeof buildWorld>;
  showroom?: VehicleShowroom;
  openShowroom(dialog: HTMLDialogElement, id: string) {
    this.showroom = new VehicleShowroom(dialog, id, settings.livery);
  }
  closeShowroom() {
    this.showroom?.dispose();
    this.showroom = undefined;
  }
  contextAvailable = true;
  get reducedMotion() { return this.motionPreference?.matches ?? false; }
  get modelLoadFailed() { return (this.car instanceof Offroader || this.car instanceof RoadCar) && this.car.loadError; }
  get animating() { return !!this.cameraReturn || this.sky.needsPaint || this.crashEffect?.active || ((this.car instanceof Offroader || this.car instanceof RoadCar) && this.car.needsPaint); }

  beginCameraReturn() {
    if (!this.cameraAnchor) return;
    this.cameraReturn = new CameraReturn(this.camera, this.freeCamera.active ? undefined : this.cameraAnchor);
  }
  cancelCameraReturn() { this.cameraReturn = undefined; }

  constructor(canvas: HTMLCanvasElement, public track: Track, onContext: (available: boolean) => void, vehicle?: VehicleDefinition) {
    const initialVehicle = vehicle ?? eventSelection(settings.eventId, settings.mode, track.definition.id,
      settings.eventId === 'mixed' ? settings.mixedVehicleId : settings.mode === 'mountain' ? settings.mountainVehicleId : settings.mode === 'flight' ? settings.flightVehicleId : settings.mode === 'downhill' ? settings.downhillVehicleId : settings.vehicleId).vehicle;
    this.car = createPlayerVehicle(initialVehicle, Boolean(track.definition.flight) || initialVehicle.id === MIXED_JET);
    this.motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene.fog = new THREE.Fog('#b7b9a7', 140, 800);
    this.sun.position.set(-220, 330, -450); this.scene.add(this.hemisphere, this.sun);
    this.scene.add(this.sky);
    this.scene.add(this.sceneryRoot);
    this.scenery = buildWorld(this.sceneryRoot, track, this.visualStage);
    this.scene.add(this.car.group);
    this.car.group.rotation.order = 'YXZ';

    this.syncStageEffects();
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.contextAvailable = false; onContext(false); });
    canvas.addEventListener('webglcontextrestored', () => { this.contextAvailable = true; this.setQuality(); onContext(true); });
    this.applyTheme(); this.setQuality();
  }

  private applyTheme() {
    this.spectatorOccluders = [];
    this.roadMaterials = new Set();
    const surfaces = new Set<THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>();
    this.sceneryRoot.traverse(object => {
      if (object instanceof THREE.Mesh && (object.material instanceof THREE.MeshStandardMaterial || object.material instanceof THREE.MeshLambertMaterial)) {
        const material = object.material;
        if (['landscape', 'water', 'foliage', 'bark', 'turbine', 'road-cut', 'bedrock', 'pass-stone'].includes(material.name)
          || material.userData.freeLandmark || material.userData.bedding) surfaces.add(material);
        if (material instanceof THREE.MeshStandardMaterial &&
          (material.name === 'road' || material.name === 'shoulder' || object.name === 'free-terrain')) {
          this.roadMaterials.add(material);
        }
      }
      if (['venue-roof', 'venue-windows', 'roof-beams', 'lamp-housings', 'ceiling-lamps', 'wall-west', 'wall-east', 'wall-north', 'wall-south'].includes(object.name)) this.spectatorOccluders.push(object);
    });
    this.sky.bindSurfaces(surfaces);
    // Flight's centimetre-separated river layers need more depth precision over kilometre-long views.
    this.camera.near = this.track.definition.flight ? 2 : 0.12;
    this.camera.updateProjectionMatrix();
    this.setWeather();
  }

  private get visualStage() {
    return landscapeStage(this.track.definition, settings.landscape);
  }

  setWeather() {
    const stage = this.visualStage;
    const { theme, venue } = stage;
    this.weather = stageWeather(stage);
    const { night, rain } = this.weather;
    const palette = this.sky.configure(stage, this.sun, this.hemisphere, this.weather);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(palette.fog);
    fog.near = venue ? 100 : stage.flight ? 180 : 140; fog.far = venue ? 600 : stage.flight ? 1400 : 800;
    if (stage.freeRoam && stage.flight) {
      fog.near = 500; fog.far = 2200;
    }
    if (stage.offroad) {
      fog.near = 92; fog.far = 375;
    }
    if (rain) { fog.near *= 0.45; fog.far *= 0.68; }
    if (rain && !this.rain) {
      this.rain = new Rain();
      this.scene.add(this.rain);
    }
    if (this.rain) {
      this.rain.visible = rain;
      this.rain.material.uniforms.night.value = night;
    }
    const headlights = night && !stage.flight && !stage.downhill;
    if (headlights && !this.headlight) {
      // One broad, unshadowed beam shared by the two lamps.
      this.headlight = new THREE.SpotLight('#ffedc4', 50, 65, 0.51, 0.65, 0.65);
      this.scene.add(this.headlight, this.headlight.target);
    }
    if (this.headlight) this.headlight.visible = headlights;
    for (const material of this.roadMaterials) {
      const dry = material.name === 'road' ? theme.road : material.name === 'shoulder' ? theme.shoulder : '#ffffff';
      material.color.set(dry).multiplyScalar(rain ? 0.66 : 1);
      material.roughness = rain ? (material.name === 'road' ? 0.27 : 0.54) : 1;
    }
    this.scene.background = venue ? new THREE.Color(theme.fog) : null;
    this.scene.environmentIntensity = night ? 0.32 : 0.7;
    // Preserve the filtered reflection map when all its inputs are unchanged.
    const ground = night ? '#253454' : theme.ground;
    const key = [palette.sky, palette.horizon, ground, Boolean(venue)].join('|');
    if (key !== this.environmentKey || !this.scene.environment) {
      this.scene.environment?.dispose();
      this.scene.environment = createVehicleEnvironment(palette.sky, palette.horizon, ground, Boolean(venue));
      this.environmentKey = key;
    }
  }
  // Keep the pools between road stages, but don't retain their particle
  // histories, atlas and instance buffers throughout a flight session.
  private syncStageEffects() {
    if (this.track.definition.flight) {
      if (this.dust && this.skidMarks) {
        const { mesh, fragments } = this.dust;
        for (const object of [mesh, fragments.mesh, fragments.stains.mesh, this.skidMarks.mesh]) {
          this.scene.remove(object);
          disposeObject(object);
        }
        this.dust = undefined;
        this.skidMarks = undefined;
      }
    } else {
      if (this.crashEffect) {
        this.scene.remove(this.crashEffect.group);
        disposeObject(this.crashEffect.group);
        this.crashEffect = undefined;
      }
      if (!this.dust) {
        this.dust = new DustTrail();
        this.scene.add(this.dust.mesh, this.dust.fragments.mesh, this.dust.fragments.stains.mesh);
      }
      const board = this.car instanceof LongboardRider;
      if (!this.skidMarks || board !== (this.skidMarks instanceof LongboardMarks)) {
        if (this.skidMarks) {
          this.scene.remove(this.skidMarks.mesh);
          disposeObject(this.skidMarks.mesh);
        }
        this.skidMarks = board ? new LongboardMarks() : new SkidMarks();
        this.scene.add(this.skidMarks.mesh);
        if (this.skidMarks instanceof LongboardMarks) this.skidMarks.bindPavement(this.sceneryRoot);
      }
    }
  }

  setStage(track: Track) {
    this.track = track;
    this.clearGhost();
    this.syncStageEffects();
    this.sceneryRoot.position.set(0, 0, 0);
    this.rebuildScenery();
    this.reset();
  }
  setLandscape() {
    if (supportsLandscape(this.track.definition)) this.rebuildScenery();
  }
  private rebuildScenery() {
    disposeObject(this.sceneryRoot); this.sceneryRoot.clear();
    this.scenery = buildWorld(this.sceneryRoot, this.track, this.visualStage);
    if (this.skidMarks instanceof LongboardMarks) this.skidMarks.bindPavement(this.sceneryRoot);
    this.applyTheme(); this.setQuality();
  }
  setVehicle(vehicle: VehicleDefinition) {
    const flying = Boolean(this.track.definition.flight) || vehicle.id === MIXED_JET;
    if (this.oncoming && vehicle.mode !== 'longboard') {
      this.scene.remove(this.oncoming.group); disposeObject(this.oncoming.group); this.oncoming = undefined;
    }
    if (this.wind && vehicle.mode !== 'longboard') {
      this.scene.remove(this.wind); disposeObject(this.wind); this.wind = undefined;
    }
    const changedMode = (this.car instanceof FighterJet) !== flying || this.car.vehicle.mode !== vehicle.mode;
    if (changedMode || this.track.definition.freeRoam) this.clearRivals();
    const changedOutfit = this.car instanceof LongboardRider && (this.car.outfit !== settings.riderOutfit
      || this.car.pantsLength !== settings.riderPantsLength || this.car.tattoos !== settings.riderTattoos);
    const changedHelmet = (this.car instanceof LongboardRider && this.car.helmet !== settings.helmets.longboard)
      || (this.car instanceof Motorcycle && this.car.helmet !== settings.helmets.motorcycle);
    if (this.car.vehicle.id === vehicle.id && !changedMode && !changedOutfit && !changedHelmet) return;
    this.clearGhost();
    if (this.vapor) {
      this.scene.remove(this.vapor.mesh); disposeObject(this.vapor.mesh); this.vapor = undefined;
    }
    this.scene.remove(this.car.group); disposeObject(this.car.group);
    this.car = createPlayerVehicle(vehicle, flying); this.car.group.rotation.order = 'YXZ';
    if (changedMode) this.syncStageEffects();
    this.appliedLivery = this.appliedCrash = undefined;
    this.scene.add(this.car.group); this.reset();
  }
  setQuality() {
    if (this.scenery.crowns && this.scenery.trunks) {
      const count = Math.round(this.scenery.treeCount * (settings.quality === 'low' ? 1400 / 2400 : 1));
      this.scenery.chunks?.setInstanceCount(this.scenery.crowns, count);
      this.scenery.chunks?.setInstanceCount(this.scenery.trunks, count);
    }
    if (this.scenery.rocks) this.scenery.chunks?.setInstanceCount(this.scenery.rocks, settings.quality === 'low' ? 350 : 650);
    for (const { mesh, count } of this.scenery.verges ?? []) {
      this.scenery.chunks?.setInstanceCount(mesh, settings.quality === 'low' ? Math.ceil(count / 2) : count);
    }
    const { cover, forest, details, detailCount } = this.scenery;
    for (const layer of [cover, forest]) {
      if (layer) this.scenery.chunks?.setInstanceCount(layer.mesh, settings.quality === 'low' ? Math.ceil(layer.count / 2) : layer.count);
    }
    if (details && detailCount) this.scenery.chunks?.setInstanceCount(details, settings.quality === 'low' ? Math.ceil(detailCount / 2) : detailCount);
    this.resize();
  }
  resize() {
    const width = window.innerWidth, height = window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio, settings.quality === 'low' ? 1 : 1.35);
    const size = this.renderer.getSize(this.viewport);
    if (size.x === width && size.y === height && this.renderer.getPixelRatio() === ratio && this.camera.aspect === width / height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // CSS fills the viewport. Resize the backing buffer once, including DPR changes.
    this.renderer.setDrawingBufferSize(width, height, ratio);
  }
  reset(recovering = false) {
    // A new race draws fresh outfits and helmets. Manual recovery keeps the same fleet.
    if (!recovering && (this.car instanceof LongboardRider || this.car instanceof Motorcycle || this.rivals?.mixedPlayer)) this.clearRivals();
    this.cancelCameraReturn();
    this.cameraAnchor = undefined;
    this.scenery.free?.ruts?.reset(recovering);
    this.crashEffect?.reset();
    if (this.car instanceof FighterJet) {
      this.car.setCrashed(false);
      this.appliedCrash = false;
      this.appliedLivery = undefined;
    }
    this.finishCameraPosition = undefined;
    this.finishCameraLook = undefined;
    this.freeCamera.reset();
    this.sprintView.reset();
    this.flightView.reset(); this.vapor?.reset(); this.flightCue.visible = false;
    this.ghost?.reset();
    this.car.exhaust?.reset();
    this.dust?.reset(recovering);
    this.skidMarks?.reset();
    if (this.contactSparks) this.contactSparks.visible = false;
  }

  private clearRivals() {
    if (!this.rivals) return;
    this.scene.remove(this.rivals.group); disposeObject(this.rivals.group);
    this.rivals = undefined;
  }

  private clearGhost() {
    if (!this.ghost) return;
    this.scene.remove(this.ghost.group); disposeObject(this.ghost.group); this.ghost = undefined;
  }

  render(race: Race, controls: Controls, dt: number, pose: VehiclePose = capturePose(race), sideView: -1 | 0 | 1 = 0) {
    if (!this.contextAvailable) return;
    this.car.group.visible = !race.spectating;
    this.spectatorOccluders.forEach(object => { object.visible = !race.spectating; });
    let offsetX = 0, offsetZ = 0;
    if (this.scenery.free) {
      const origin = this.sceneryRoot.position;
      const { x, z } = pose.position;
      this.scenery.free.update(x, z, settings.quality === 'low', race.suspension?.rocks);
      // Keep float32 trails and instance transforms close to the camera while
      // simulation and tile generation retain double-precision world coordinates.
      if (Math.abs(x + origin.x) > 8192 || Math.abs(z + origin.z) > 8192) {
        origin.set(-Math.round(x / 4096) * 4096, 0, -Math.round(z / 4096) * 4096);
        this.skidMarks?.reset(); this.vapor?.reset();
        this.dust?.reset(true);
      }
      offsetX = origin.x; offsetZ = origin.z;
      pose = { ...pose, position: { x: x + offsetX, y: pose.position.y, z: z + offsetZ } };
    }
    const frame = this.track.sample(race.isFree ? 0 : pose.distance);
    const p = pose.position;
    const forwardX = -Math.sin(pose.roadHeading);
    const forwardZ = -Math.cos(pose.roadHeading);
    const menu = race.phase === 'menu';
    const reduced = this.reducedMotion;
    const active = race.phase === 'racing' || (race.phase === 'finished' && race.finishCoastRemaining > 0);
    const traffic = !menu ? race.downhillTraffic : undefined;
    const fall = !race.spectating ? traffic?.fall : undefined;
    if (traffic?.car) {
      if (!this.oncoming) {
        this.oncoming = new OncomingCarView();
        this.scene.add(this.oncoming.group);
      }
      this.oncoming.group.visible = true;
      this.oncoming.update(this.track, traffic.car, pose.elapsed);
    } else if (this.oncoming) this.oncoming.group.visible = false;
    const bodyHeading = fall ? frame.heading + pose.longboardPose.stanceYaw
      : race.isFlyingRider ? pose.heading : pose.heading + pose.driftAngle + (race.isLongboard ? pose.longboardPose.stanceYaw : 0);
    this.car.group.position.set(p.x, p.y + ROAD_SURFACE_OFFSET, p.z);
    this.car.group.rotation.y = bodyHeading;
    this.car.group.rotation.x = pose.pitch;
    const range = race.stageId === 'open-range';
    const groundWeight = range ? 1 - THREE.MathUtils.smoothstep(pose.airHeight, 0, 3) : 1;
    const groundRoll = pose.suspension?.roll ?? (range ? terrainPitch(p.x - offsetX, p.z - offsetZ, bodyHeading - Math.PI / 2) : 0);
    this.car.group.rotation.z = race.isAircraft ? flightBank(pose.steerVisual) + pose.flightRoll : groundRoll * groundWeight;
    if (this.car instanceof Offroader) {
      // The paint material arrives asynchronously, before update clears needsPaint.
      if (this.car.needsPaint) this.appliedLivery = undefined;
      this.car.steeringMode = race.crawl.steering;
      this.car.frontLocked = race.crawl.frontLock;
      this.car.rearLocked = race.crawl.rearLock;
      for (const i of race.suspension!.wheels) {
        this.car.treadSlip[i] = race.suspension!.wheelSpin(i, i < 2 ? race.crawl.frontLock : race.crawl.rearLock);
      }
      this.car.articulate(pose, (x, z) => this.track.surfaceHeight(x - offsetX, z - offsetZ));
      this.car.setAnchor(race.crawl.anchor,offsetX,offsetZ);
    }
    if (this.car instanceof FighterJet && this.appliedCrash !== race.crashed) {
      this.car.setCrashed(race.crashed);
      this.appliedCrash = race.crashed;
      this.appliedLivery = undefined;
    }
    if (race.crashed) {
      if (!this.crashEffect) { this.crashEffect = new FlightCrashEffect(); this.scene.add(this.crashEffect.group); }
      this.crashEffect.update(p, this.track.definition.flight!.floor, dt);
    } else this.crashEffect?.reset();
    this.scenery.flight?.update(race.spectating ? Math.max(0, ...race.opponents.cars.map(car => car.gatesPassed)) : race.splits.length, pose.elapsed, race.eventId === 'air-obstacles');
    const road = roadSpec(race.vehicle);
    const roadPitch = range ? terrainPitch(p.x - offsetX, p.z - offsetZ, bodyHeading)
      : race.isMountain ? pose.pitch : this.track.hasJumps ? Math.atan(this.track.grade(pose.distance, 1.3) * Math.cos(bodyHeading - frame.heading)) : 0;
    if (range || this.track.hasJumps) {
      // Keep both axles clear while the chassis eases onto a ramp or landing slope.
      const axleReach = road?.halfBase ?? (race.vehicleMode === 'motorcycle' ? 0.9 : 1.3) * race.vehicle.scale[2];
      this.car.group.position.y += Math.abs(Math.sin(roadPitch) - Math.sin(pose.pitch)) * axleReach * Math.max(0, 1 - pose.airHeight / 0.25);
    }
    // Deliberate ramp pitch is independent of camera orientation and bike lean.
    if (this.car instanceof LongboardRider || this.car instanceof FighterJet) {
      if (this.car instanceof LongboardRider) {
        this.car.setPantsColor(settings.riderPantsColor);
        this.car.alignToRoad(p.y, this.track.grade(pose.distance), frame.heading);
        this.car.setFall(fall, pose.elapsed, pose.longboardPose.stanceYaw, reduced, this.track);
      }
      this.car.update(pose.speed, pose.steerVisual, pose.driftAngle, race.footbraking, race.handbrake, active ? dt : 0, race.tucking, race.pushing, pose.longboardPose, reduced);
    } else {
      this.car.update(pose.speed, pose.steerVisual, pose.driftAngle, controls.brake, race.handbrake, active ? dt : 0,
        this.car instanceof Motorcycle ? reduced : active && (controls.throttle || race.autoThrottle || race.boosting));
    }
    if (active && !race.crashed && (!pose.airborne || race.isAircraft)) {
      if (race.boosting && this.car instanceof LongboardRider) this.car.tailExhaust(pose.longboardPose.stanceYaw);
      this.car.exhaust?.update(race.boosting, pose.speed, dt, reduced, pose.driftAngle);
    } else this.car.exhaust?.reset();
    if (pose.ride && !fall && 'setTravel' in this.car) {
      const ride = pose.ride;
      this.car.group.position.y += ride.height;
      this.car.group.rotation.x += ride.pitch;
      this.car.group.rotation.z += ride.roll;
      this.car.setTravel(ride.travel);
    }
    if (this.appliedLivery !== settings.livery) {
      this.car.setLivery(settings.livery);
      this.appliedLivery = settings.livery;
    }
    const mixedPlayer = race.isMixed ? race.vehicleId : undefined;
    if (this.rivals && this.rivals.mixedPlayer !== mixedPlayer) this.clearRivals();
    if (!menu && !race.track.definition.freeRoam && !this.rivals && race.opponents.cars.some(car => car.active)) {
      this.rivals = new RivalCars(race.vehicleMode, race.isFlying, race.spectating, mixedPlayer);
      this.scene.add(this.rivals.group);
    }
    if (race.phase !== 'menu' && race.ghost.replays.length && !this.ghost) {
      this.ghost = new GhostFleet(); this.scene.add(this.ghost.group);
    }
    this.ghost?.update(race, pose.elapsed, pose.position, reduced);
    this.car.group.updateWorldMatrix(true, false);
    const motorcycle = race.vehicleMode === 'motorcycle';
    if (this.headlight?.visible) {
      this.headlight.intensity = race.spectating ? 0 : 50;
      this.headlight.position.set(0, 1.15, motorcycle ? -1 : -2.3).applyMatrix4(this.car.group.matrixWorld);
      this.headlight.target.position.set(0, -0.55, -18).applyMatrix4(this.car.group.matrixWorld);
    }
    const flying = race.isAircraft && !menu && !race.spectating && !race.crashed;
    this.sprintView.update(race.boosting && (!pose.airborne || race.isAircraft), active, dt, reduced);
    if (!race.isAircraft) {
      placeGroundShadow(this.car.group, p, pose.airHeight, bodyHeading, roadPitch, groundRoll);
      if (this.car instanceof Offroader || this.car instanceof RoadCar) {
        this.car.hubs[2].getWorldPosition(this.rearLeft);
        this.car.hubs[3].getWorldPosition(this.rearRight);
      } else {
        const trackOffset = race.isLongboard ? 0.18 : motorcycle ? 0 : halfTrack(race.vehicle);
        this.rearLeft.set(-trackOffset, 0, race.isLongboard ? 0.46 : motorcycle ? BIKE_AXLES[1] : 1.29).applyMatrix4(this.car.group.matrixWorld);
        this.rearRight.set(trackOffset, 0, race.isLongboard ? 0.46 : motorcycle ? BIKE_AXLES[1] : 1.29).applyMatrix4(this.car.group.matrixWorld);
      }
      const ruts = this.scenery.free?.ruts;
      const dust = this.dust;
      const authoredRadius = race.vehicle.suspension?.radius ?? road?.radius;
      const radius = authoredRadius ?? (motorcycle ? BIKE_WHEEL_RADIUS : WHEEL_RADIUS);
      if (dust?.fragments && 'wheels' in this.car && !race.isLongboard) {
        dust.prepareTyres(this.car.wheels, radius, this.car.group, race.vehicle);
      }
      const pressMud = dust?.fragments && (dust.fragments.stains.mesh.visible || dust.fragments.mesh.visible || dust.carryingMud);
      const surface = this.track.definition.surfaceCode;
      const wetRoad = dust?.fragments && this.weather.rain && !this.track.definition.freeRoam
        && surface !== 'ASPHALT' && surface !== 'CONCRETE' && surface !== 'SNOW';
      const spray = dust?.fragments && !race.spectating && (race.isMountain || race.isMarsh || wetRoad);
      const rutSurface = this.car instanceof Offroader && race.suspension && pose.suspension ? ruts : undefined;
      if (active && (pressMud || rutSurface || spray) && 'wheels' in this.car && !race.isLongboard) {
        // Ruts and loose surface deposits share the same wheel sweep.
        rutSurface?.center(p.x - offsetX, p.z - offsetZ, offsetX, offsetZ);
        const width = race.vehicle.suspension?.width ?? road?.width ?? (motorcycle ? .16 : .342 * race.vehicle.scale[1]);
        const hubs = this.car instanceof Offroader || this.car instanceof RoadCar ? this.car.hubs : undefined;
        const wheels = hubs ?? this.car.wheels;
        for (let i = 0; i < wheels.length; i++) {
          const point = hubs && i === 2 ? this.rearLeft : hubs && i === 3 ? this.rearRight
            : wheels[i].getWorldPosition(this.rutContact);
          const touching = !pose.airborne && (!pose.suspension || pose.suspension.travel[i] > -race.vehicle.suspension!.droop);
          rutSurface?.press(i, point.x - offsetX, point.z - offsetZ, width, touching ? race.suspension!.sink[i] : 0);
          const load = !touching || race.spectating ? 0 : race.ride?.load[i] ?? 1;
          // Rear contact spray is already metered by DustTrail.update.
          if (spray && load > .01 && (i < (motorcycle ? 1 : 2) || i >= 4)) {
            const spin = this.car instanceof Offroader ? this.car.treadSlip[i] : 0;
            dust.sprayAxle(race, i, point.x - offsetX, point.z - offsetZ, pose.speed + spin, dt);
          }
          if (!pressMud || !dust) continue;
          const slide = i < (motorcycle ? 1 : 2) ? Math.abs(Math.sin(pose.driftAngle)) : race.rearWheelSlip;
          const slip = this.car instanceof Offroader ? Math.max(slide, Math.min(1, Math.abs(this.car.treadSlip[i])/7)) : slide;
          dust.pressTyre(i, point, width, load, slip, dt, settings.quality === 'low',
            this.car.wheels[i].rotation.x, authoredRadius ?? radius*race.vehicle.scale[1], pose.speed < 0);
        }
        rutSurface?.commit();
      }
      // Keep scuffs on the rising/falling road even when the car sits across its slope.
      this.rearLeft.y = this.track.surfaceHeight(this.rearLeft.x - offsetX, this.rearLeft.z - offsetZ) + 0.065;
      this.rearRight.y = motorcycle ? this.rearLeft.y
        : this.track.surfaceHeight(this.rearRight.x - offsetX, this.rearRight.z - offsetZ) + 0.065;
      // Use actual tyre contacts: a sideways car must not emit straight, centred trails.
      const rearGrip = !pose.suspension || (pose.suspension.travel[2] > -race.vehicle.suspension!.droop
        && pose.suspension.travel[3] > -race.vehicle.suspension!.droop);
      const inCreek = race.isMountain && !race.isMarsh && (creekDepth(this.rearLeft.x - offsetX, this.rearLeft.z - offsetZ) > .01
        || creekDepth(this.rearRight.x - offsetX, this.rearRight.z - offsetZ) > .01);
      if (this.car instanceof LongboardRider && this.skidMarks instanceof LongboardMarks) {
        this.skidMarks.updateBoard(this.car, race, pose);
      } else {
        this.skidMarks?.update(this.rearLeft, motorcycle ? null : this.rearRight, active && !ruts && !inCreek && rearGrip && !pose.airborne && Math.abs(pose.speed) > 3 && Math.abs(race.lane) < this.track.roadWidth / 2 - 0.3 ? race.rearWheelSlip : 0, pose.elapsed);
      }
    }

    const chassis = race.vehicle.suspension;
    const distanceScale = menu || race.crashed ? 1 : race.cameraDistanceScale;
    const orbit = !menu && !sideView && !(race.spectating && this.freeCamera.active) ? race.cameraOrbit : undefined;
    const playerOrbit = orbit && !race.spectating && !race.isMountain ? orbit : undefined;
    const settling = race.isMountain && orbit && !reduced ? 1 - THREE.MathUtils.smoothstep(race.elapsed - orbit.startedAt, 0, .22) : 0;
    const fromChase = race.mountainCamera === 'chase' ? settling : 0;
    const hoodView = race.isMountain ? !orbit && race.mountainCamera === 'hood' : settings.camera === 1;
    const wheelView = race.isMountain && !menu && (!!orbit || race.mountainCamera === 'right' || race.mountainCamera === 'left');
    // Raise the chase boom above tall cabs so the roof leaves the next bend visible.
    const lift = chaseLift(race.vehicle);
    const flyingRider = race.isFlyingRider;
    const focusHeight = flyingRider ? .8 : race.isAircraft ? .48 : race.isLongboard ? .75 : motorcycle ? .9 : .83 + lift * .72;
    if (menu && chassis) {
      // Preview the nose and flank, leaving room for the menu on the left.
      const mobile = this.camera.aspect < .8;
      const reach = (mobile ? 8.4 : 6.4) + lift * 1.7;
      this.targetPosition.set(p.x - reach, p.y + (mobile ? 4.5 : 3.17) + lift, p.z - reach);
      this.targetLook.set(p.x + (mobile ? 0 : 2.76), p.y + (mobile ? 2.6 : 1.01) + lift * .58, p.z - .42);
    } else if (menu && (race.isLongboard || flyingRider)) {
      this.targetPosition.set(p.x + frame.rx * 3.5 - frame.tx * 4.5, p.y + 2.3, p.z + frame.rz * 3.5 - frame.tz * 4.5);
      const offset = this.camera.aspect < 0.8 ? 0 : 1.4;
      this.targetLook.set(p.x - frame.rx * offset, p.y + 0.85, p.z - frame.rz * offset);
    } else if (menu && motorcycle) {
      const mobile = this.camera.aspect < 0.8;
      this.targetPosition.set(p.x + frame.rx * 5.2 - frame.tx * 6.3, p.y + (mobile ? 4.1 : 2.7), p.z + frame.rz * 5.2 - frame.tz * 6.3);
      this.targetLook.set(p.x - frame.rx * (mobile ? 0 : 2.4), p.y + (mobile ? 2.6 : 1.05), p.z - frame.rz * (mobile ? 0 : 2.4));
    } else if (menu) {
      const mobile = this.camera.aspect < 0.8;
      this.targetPosition.set(p.x + frame.rx * (mobile ? 7.8 : 7.2) - frame.tx * 8.5, p.y + (mobile ? 5.6 : 3.7), p.z + frame.rz * (mobile ? 7.8 : 7.2) - frame.tz * 8.5);
      this.targetLook.set(p.x - frame.rx * (mobile ? 0 : 3.5) + frame.tx * 1.2, p.y + (mobile ? 3.4 : 1.2), p.z - frame.rz * (mobile ? 0 : 3.5) + frame.tz * 1.2);
    } else if (playerOrbit) {
      // Follow the subject, ignoring transient board switches and aerobatic rolls.
      const heading = race.isLongboard ? pose.heading : bodyHeading;
      const radius = (flyingRider ? 4.6 : race.isAircraft ? 14 : race.isLongboard ? 3.8 : motorcycle ? 5 : 7.5 + lift)
        * distanceScale / Math.min(1, this.camera.aspect);
      // At low altitude, limit the downward arc before the floor pushes the eye into the fuselage.
      const minimumPitch = race.isAircraft ? -Math.asin(THREE.MathUtils.clamp((pose.airHeight + focusHeight - 2.5) / radius, 0, 1)) : 0;
      const pitch = Math.max(playerOrbit.pitch, minimumPitch);
      this.targetLook.set(p.x, p.y + focusHeight, p.z);
      this.targetPosition.setFromSphericalCoords(radius, Math.PI / 2 - pitch, heading + playerOrbit.yaw).add(this.targetLook);
      const floor = this.track.surfaceHeight(this.targetPosition.x - offsetX, this.targetPosition.z - offsetZ);
      this.targetPosition.y = Math.max(this.targetPosition.y, floor + (race.isAircraft ? 2.5 : .8));
    } else if (race.isAircraft) {
      this.flightView.frame(pose, this.targetPosition, this.targetLook, settings.camera === 1,
        this.camera.aspect, this.sprintView.intensity, active ? dt : 0, reduced, flyingRider ? race.vehicleId : undefined);
      if (race.isMixedJet) {
        // Look down the road so the ground pack and the next bend stay in sight.
        this.targetLook.y -= pose.airHeight * 1.35;
      }
      if (race.isFree) {
        // Tilt down around the aircraft as the shoreline recedes below the horizon.
        const tilt = THREE.MathUtils.smoothstep(pose.airHeight, 150, 900);
        if (settings.camera === 0) this.targetPosition.y += tilt * (flyingRider ? 2 : 5);
        this.targetLook.y -= tilt * 18;
      }
    } else if (sideView) {
      frameSideCamera(race.vehicle, p, bodyHeading, this.camera.aspect, sideView, this.targetPosition, this.targetLook);
      this.targetPosition.lerp(this.targetLook, 1 - distanceScale);
    } else if (wheelView && chassis) {
      // A level horizon makes roll visible. Do not inherit spring movement
      // from the body or the wheel being observed.
      const reach = Math.max(5.3 + 1.6 * lift, (chassis.nose + chassis.tail) * 1.53 / this.camera.aspect);
      const side = race.mountainCamera === 'right' ? 1 : -1;
      const yaw = bodyHeading + (orbit?.yaw ?? side * Math.atan2(1, .29));
      // Ease in from the longer chase boom while keeping mouse rotation immediate.
      const radius = THREE.MathUtils.lerp(reach * Math.hypot(1, .29), 10 + 1.85 * lift, fromChase) * distanceScale;
      const distance = orbit ? radius * Math.cos(orbit.pitch) : radius;
      const focus = pose.cameraHeight + .83 + lift * .72;
      const height = orbit ? focus + radius * Math.sin(orbit.pitch) : pose.cameraHeight + 1.13 + lift;
      const lead = !orbit ? .42 : race.mountainCamera === 'hood' ? 0 : .42 * settling;
      this.targetPosition.set(p.x + Math.sin(yaw) * distance, height, p.z + Math.cos(yaw) * distance);
      this.targetLook.set(p.x + forwardX * lead, focus, p.z + forwardZ * lead);
      this.targetLook.y += fromChase * (2.15 + .4 * lift);
    } else if (hoodView) {
      const noseOffset = road ? road.nose - .34 : chassis ? chassis.nose - .43 : (race.isLongboard ? .7 : motorcycle ? .78 : 1.55) * race.vehicle.scale[2];
      this.targetPosition.set(p.x + forwardX * noseOffset, pose.cameraHeight + 0.065 + (race.isLongboard ? 1.2 : motorcycle ? 1.65 : chassis ? 1.84 + lift : road ? road.height * .85 : 1.31) * race.vehicle.scale[1], p.z + forwardZ * noseOffset);
      this.targetLook.set(this.targetPosition.x + forwardX * 35, this.targetPosition.y, this.targetPosition.z + forwardZ * 35);
    } else {
      // Keep the board above the touch controls in portrait, while bringing
      // the hand positions closer in the normal landscape chase view.
      const distance = race.isLongboard ? THREE.MathUtils.clamp(4.15 / this.camera.aspect, 4.15, 5.95)
        : motorcycle ? 7 : chaseDistance(lift);
      const lookDistance = LOOK_AHEAD;
      this.targetPosition.set(p.x - forwardX * distance, pose.cameraHeight + (race.isLongboard ? 2.04 : motorcycle ? 3.1 : chaseHeight(lift)), p.z - forwardZ * distance);
      this.targetLook.set(p.x + forwardX * lookDistance, pose.cameraHeight + chaseTarget(lift), p.z + forwardZ * lookDistance);
    }
    // Translate both ends of the boom together. The hood follows the front
    // suspension more closely, without tilting the horizon or stacking shake.
    if (pose.ride && !reduced && !menu && !race.spectating && !sideView && !playerOrbit) {
      const movement = hoodView ? .56 * (pose.ride.height + pose.ride.pitch) : .2 * pose.ride.height;
      this.targetPosition.y += movement;
      this.targetLook.y += movement;
    }
    if (race.isFree && !menu && !race.isFlying && !wheelView && !sideView && !playerOrbit) {
      // Look along the local slope in both camera positions.
      const x = p.x - offsetX, z = p.z - offsetZ;
      // Average the grade across several triangles and ease toward the horizon in midair.
      const slope = groundWeight * (this.track.surfaceHeight(x + forwardX * 10, z + forwardZ * 10)
        - this.track.surfaceHeight(x - forwardX * 8, z - forwardZ * 8)) / 18;
      this.targetPosition.y += slope * ((this.targetPosition.x - p.x) * forwardX + (this.targetPosition.z - p.z) * forwardZ);
      this.targetLook.y += slope * (hoodView ? 35 : LOOK_AHEAD);
    }
    if (race.isLongboard && !menu && !playerOrbit) {
      this.targetLook.y = this.track.elevation(pose.distance + 25) + .8;
    }
    const zoomedChase = distanceScale !== 1 && !race.spectating && !sideView && !wheelView && !playerOrbit && !hoodView;
    if (zoomedChase) {
      // Move the chase eye and its look-ahead point together to keep the subject framed.
      const pivotY = pose.cameraHeight + focusHeight;
      const dx = (this.targetPosition.x - p.x) * (distanceScale - 1);
      const dy = (this.targetPosition.y - pivotY) * (distanceScale - 1);
      const dz = (this.targetPosition.z - p.z) * (distanceScale - 1);
      this.targetPosition.x += dx; this.targetPosition.y += dy; this.targetPosition.z += dz;
      this.targetLook.x += dx; this.targetLook.y += dy; this.targetLook.z += dz;
    }
    if (race.isMountain) {
      const floor = this.track.surfaceHeight(this.targetPosition.x - offsetX, this.targetPosition.z - offsetZ);
      this.targetPosition.y = Math.max(this.targetPosition.y, floor + (wheelView || sideView ? .84 : 1.6));
    } else if (!menu && !playerOrbit && (race.isLongboard || range || this.track.hasJumps || zoomedChase || (sideView && distanceScale !== 1))) {
      const floor = this.track.surfaceHeight(this.targetPosition.x - offsetX, this.targetPosition.z - offsetZ);
      const raise = Math.max(0, floor + (race.isAircraft ? 2.5 : .8) - this.targetPosition.y);
      this.targetPosition.y += raise;
      if ((range || this.track.hasJumps) && !sideView && !race.isLongboard) this.targetLook.y += raise;
    }
    // Share the interpolated horizontal position, framing the road independently
    // of steering and body pitch. Raising both view points keeps the horizon steady.
    // Keep the view inside solid walls without changing its road-facing direction.
    const cameraX = this.targetPosition.x; const cameraZ = this.targetPosition.z;
    if (this.track.confine(this.targetPosition, 0.4)) {
      if (sideView || playerOrbit) {
        // A wall can shorten the lateral boom. Gain height to retain the
        // framing instead of moving the focus off the vehicle.
        const desired = Math.hypot(cameraX - this.targetLook.x, cameraZ - this.targetLook.z);
        const gap = Math.hypot(this.targetPosition.x - this.targetLook.x, this.targetPosition.z - this.targetLook.z);
        this.targetPosition.y = Math.max(this.targetPosition.y, this.targetLook.y + Math.sqrt(Math.max(0, desired * desired - gap * gap)));
      } else {
        this.targetLook.x += this.targetPosition.x - cameraX; this.targetLook.z += this.targetPosition.z - cameraZ;
      }
    }
    if (race.spectating) {
      const focus = spectatorFocus(race, pose.elapsed);
      const point = focus.index < 5 ? pose.rivals[focus.index].position : focus.position;
      const height = this.camera.aspect < 1 ? 110 : 75;
      this.targetLook.set(point.x, point.y, point.z);
      if (orbit) {
        this.targetPosition.setFromSphericalCoords(Math.hypot(20, height, 38),
          Math.PI / 2 - orbit.pitch, Math.atan2(20, 38) + orbit.yaw).add(this.targetLook);
      } else this.targetPosition.set(point.x + 20, point.y + height, point.z + 38);
      if (distanceScale !== 1) this.targetPosition.lerp(this.targetLook, 1 - distanceScale);
      if (orbit || distanceScale !== 1) {
        const floor = this.track.surfaceHeight(this.targetPosition.x, this.targetPosition.z);
        this.targetPosition.y = Math.max(this.targetPosition.y, floor + 3);
      }
    }
    if (fall && this.car instanceof LongboardRider) {
      // Follow the rider, leaving room for the board to slide out to one side.
      this.targetLook.copy(this.car.fallCenter).applyMatrix4(this.car.group.matrixWorld);
      const back = Math.max(4.1, 3.9 / Math.max(.35, this.camera.aspect)) + .65 * fall.severity;
      const follow = (reduced ? .4 : .94) * THREE.MathUtils.smoothstep(pose.elapsed - fall.startedAt, 0, 1.55);
      this.targetPosition.set(p.x + (this.targetLook.x - p.x) * follow - frame.tx * back + frame.rx * fall.side * 2.1,
        p.y + 3.15 - follow * .85, p.z + (this.targetLook.z - p.z) * follow - frame.tz * back + frame.rz * fall.side * 2.1);
    }
    if (race.crashed) {
      const fx = -Math.sin(pose.heading); const fz = -Math.cos(pose.heading);
      this.targetPosition.set(p.x - fx * 10 - fz * 7, p.y + 5.5, p.z - fz * 10 + fx * 7);
      this.targetLook.set(p.x, p.y + 0.5, p.z);
    }
    if (race.phase === 'finished' && !race.spectating) {
      this.finishCameraPosition ??= this.targetPosition.clone();
      this.finishCameraLook ??= this.targetLook.clone();
      this.targetPosition.copy(this.finishCameraPosition);
      this.targetLook.copy(this.finishCameraLook);
    }
    this.camera.position.copy(this.targetPosition);
    this.camera.lookAt(this.targetLook);
    if (flying && !playerOrbit) this.camera.rotateZ(this.flightView.bank);
    if (race.spectating && this.freeCamera.active) this.freeCamera.apply(this.camera);
    const feelWind = race.isLongboard && active && !race.spectating && !race.crashed && !fall && !reduced;
    if (feelWind && !this.wind) {
      this.wind = new DownhillWind();
      this.scene.add(this.wind);
    }
    const rush = this.wind?.update(feelWind ? pose.speed : 0, pose.steerVisual, dt, this.camera.aspect, settings.quality === 'low') ?? 0;
    let desiredFov = sideView ? SIDE_FOV : playerOrbit ? 52 : flying ? this.flightView.fov : (race.spectating ? 60 : menu ? 44 : wheelView ? 47 + 17 * fromChase : hoodView ? 72 : CHASE_FOV) + this.sprintView.fovIncrease + rush * 6;
    // Fixed nose cameras zoom optically so the eye never passes through the body.
    let zoom = hoodView && !sideView && !playerOrbit && !race.spectating ? 1 / distanceScale : 1;
    let horizontalScale = sideView || playerOrbit ? 1 : this.sprintView.horizontalScale;
    const anchor = this.cameraAnchor ??= new THREE.Vector3();
    if (race.spectating) anchor.copy(this.targetLook);
    else anchor.set(p.x, p.y + focusHeight, p.z);
    if (fall) { desiredFov = CHASE_FOV; zoom = horizontalScale = 1; }
    if (menu || race.crashed || fall || (race.phase === 'finished' && !race.spectating)) this.cancelCameraReturn();
    const returning = this.cameraReturn;
    if (returning) {
      const t = returning.apply(this.camera, this.freeCamera.active ? undefined : anchor, dt, reduced);
      if (t === 1) this.cancelCameraReturn();
      else {
        desiredFov = THREE.MathUtils.lerp(returning.fov, desiredFov, t);
        zoom = THREE.MathUtils.lerp(returning.zoom, zoom, t);
        horizontalScale = THREE.MathUtils.lerp(returning.horizontalScale, horizontalScale, t);
        const eye = this.camera.position;
        if (!race.spectating) this.track.confine(eye, .4);
        const floor = this.track.surfaceHeight(eye.x - offsetX, eye.z - offsetZ);
        eye.y = Math.max(eye.y, floor + (race.spectating ? 3 : race.isAircraft ? 2.5 : .8));
      }
    }
    // At 1080p speed adds up to one pixel of vibration, jets add up to two.
    // The squared boost envelope settles quickly when the rider releases nitro.
    const shake = feelWind && race.phase === 'racing' && !pose.airborne && !sideView && !playerOrbit && !returning
      ? .0018 * rush + .0035 * this.sprintView.intensity ** 2 : 0;
    const projection = this.camera.projectionMatrix.elements;
    if (returning || this.camera.fov !== desiredFov || this.camera.zoom !== zoom || this.sprintView.intensity > 0
      || shake || projection[8] || projection[9]) {
      this.camera.fov = desiredFov; this.camera.zoom = zoom; this.camera.updateProjectionMatrix();
      // A slight horizontal squeeze complements the wide-angle rush. Only the
      // world projection changes: the HUD and physical camera anchors stay fixed.
      this.camera.projectionMatrix.elements[0] *= horizontalScale;
      if (shake) {
        const t = pose.elapsed;
        projection[8] += shake * (.45 * Math.sin(49 * t) + .18 * Math.sin(77 * t)) / this.camera.aspect;
        projection[9] += shake * (.68 * Math.sin(61 * t) + .32 * Math.sin(87 * t + 1.3));
      }
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    }
    this.sky.position.copy(this.camera.position);
    this.scenery.grass?.(this.camera.position.x - offsetX, this.camera.position.z - offsetZ, settings.quality === 'low');
    this.sky.update(reduced ? 0 : pose.elapsed, settings.quality === 'low');
    if (this.rain?.visible) {
      this.rain.update(this.camera, active || race.phase === 'countdown' ? dt : 0, settings.quality === 'low', reduced);
    }
    if (!race.isAircraft) {
      let smoke: WaistPlumes | undefined;
      if (!race.spectating && !fall && !reduced && (active || race.phase === 'paused')
        && (this.car instanceof LongboardRider || this.car instanceof Motorcycle)) {
        const mode = this.car instanceof LongboardRider ? 'longboard' : 'motorcycle';
        const choices = settings.waistSmoke[mode];
        if (choices.left.enabled || choices.right.enabled) {
          smoke = this.waistSmoke ??= {};
          for (const side of smokeSides) {
            if (!choices[side].enabled) { smoke[side] = undefined; continue; }
            const jet = smoke[side] ??= { point: new THREE.Vector3(), color: new THREE.Color(), outward: new THREE.Vector3() };
            this.car.waistPoint(jet.point, jet.outward, side === 'left' ? -1 : 1);
            jet.color.set(choices[side].color);
          }
        }
      }
      this.dust?.update(race, pose, frame, this.rearLeft, this.rearRight, this.camera, active ? dt : 0, settings.quality === 'low',
        this.weather, this.scenery.free?.sampleGround, this.sun?.position, this.scenery.free ? this.sceneryRoot.position : undefined, smoke);
    }
    if (flying && active && !reduced && settings.quality !== 'low' && settings.camera === 0) {
      if (!this.vapor) {
        this.vapor = new WingVapor(getAirframe(race.vehicleId)); this.scene.add(this.vapor.mesh);
      }
      this.vapor.update(pose, this.car.group.matrixWorld, this.camera.position, this.sprintView.intensity);
    } else this.vapor?.reset();
    const combat = race.challenge.combat;
    if (combat && !menu) {
      if (!this.combatView) {
        this.combatView = new AirCombatView();
        this.scene.add(this.combatView.group);
      }
      this.combatView.update(combat, race.position, p, reduced);
    } else if (this.combatView) {
      this.scene.remove(this.combatView.group);
      disposeObject(this.combatView.group);
      this.combatView = undefined;
    }
    let frustum = this.scenery.chunks?.update(this.camera, (this.scene.fog as THREE.Fog).far);
    // Indoor venues have no spatial chunks to supply the current camera frustum.
    if (!frustum && this.rivals && !menu && race.vehicleMode === 'car' && !race.isFlying) {
      const view = this.indoorView ??= { projection: new THREE.Matrix4(), frustum: new THREE.Frustum() };
      this.camera.updateWorldMatrix(true, false);
      frustum = view.frustum.setFromProjectionMatrix(view.projection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    }
    this.rivals?.update(race, pose.rivals, active ? dt : 0, reduced, frustum, pose.elapsed, this.camera.position);
    if (!reduced && (race.phase === 'racing' || race.phase === 'paused') && race.scrapes.size) {
      if (!this.contactSparks) {
        this.contactSparks = new ContactSparks(race.opponents.cars.length + 1);
        this.scene.add(this.contactSparks);
      }
      this.contactSparks.update(race, pose.elapsed, this.camera.position, settings.quality === 'low');
    } else if (this.contactSparks) this.contactSparks.visible = false;
    this.renderer.render(this.scene, this.camera);
    this.flightCue.update(this.camera, pose, race);
  }

  dispose() { this.closeShowroom(); this.scene.environment?.dispose(); disposeObject(this.scene); this.renderer.dispose(); }
}
