import { beneathDesktopRoof, clearDesktopCamera, frameDesktopOblique, frameDesktopOverhead } from './desktop';
import { resolveDriverHelmet, type DriverHelmetChoice } from '../content/driver-helmet-choice';
import { applyCaliperColor } from './caliper-color';
import type { CaliperColor, RimColor, RimStyle } from '../content/rims';
import { applyPlayerRims } from './player-rims';
import { DrivingLamps } from './driving-lamps';
import { lampState } from '../simulation/driving-feedback';
import { applyRollover } from './rollover';
import { applyBodyDamage, restoreBody } from './body-damage';
import { applyWheelDamage, restoreWheels } from './wheel-damage';
import { EngineEffects } from './engine-effects';
import { ImpactDebris } from './impact-debris';
import { applyTeamWrap } from './team-wrap';
import { landscapeStage, supportsLandscape } from '../content/landscapes';
import { VehicleShowroom } from './showroom';
import { MountainBike } from './mountain-bike';
import { RoadCar } from './road-car';
import { Offroader } from './offroader';
import { terrainPitch } from '../simulation/free-roam';
import * as THREE from 'three';
import { FINISH_COAST_SECONDS, type Race, type Controls } from '../simulation/race';
import { Track } from '../simulation/track';
import { settings, smokeSides, stageWeather, supportsDownhillStyle, type Weather } from '../settings';
import { halfTrack, WHEEL_RADIUS } from './vehicle-model';
import { BIKE_WHEEL_RADIUS } from '../content/wheel-layout';
import { usesFlight } from '../content/aircraft';
import { isMixedAircraft } from '../content/mixed';
import { createPlayerVehicle } from './car';
import { SunShadows, bindSceneryShadows, bindVehicleShadows } from './sun-shadows';
import { ScenicSky } from './scenic-sky';
import { Rain } from './rain';
import { SeasonDrift, driftFor } from './season-drift';
import { routeEffects } from './route-effects';
import { RouteLife } from './route-life';
import { climateFor } from './route-climate';
import { Ambience } from '../ambience';
import { buildWorld } from './world';
import { RouteArrowColors, updateRouteArrows } from './route-arrows';
import { DustTrail, type HelmetPlumes } from './dust-trail';
import { SkidMarks } from './skid-marks';
import { CarMarks } from './car-marks';
import { LongboardMarks } from './longboard-marks';
import { capturePose, type VehiclePose } from '../presentation';
import { bikeGeometry, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { eventSelection } from '../content/modes';
import { LongboardRider } from './longboard';
import { sampleCelebration } from './longboard-celebration';
import { nightFinishTime } from '../circuit-finish';
import { FINISH_FOV } from './circuit-finish';
import { impactShake, railShake } from '../longboard-fall';
import { OncomingCarView } from './oncoming-car';
import { disposeObject } from './dispose';
import { RivalCars } from './rivals';
import { ContactSparks } from './scrape-sparks';
import { createVehicleEnvironment } from './vehicle-environment';
import { placeGroundShadow } from './ground-shadow';
import { BIKE_AXLES, Motorcycle } from './motorcycle';
import { DownhillWind } from './downhill-wind';
import { DownhillComic } from './downhill-comic';
import { frameSideCamera, SIDE_FOV } from './side-camera';
import { CHASE_FOV, LOOK_AHEAD, chaseLift, chaseDistance, miniChaseDistance, miniChaseHeight, chaseHeight, chaseTarget, frameVehicleFollow, frameVehicleFinish } from './chase-camera';
import { carGroundOffset, fitVehicleToTrack } from './road';
import { RimBlur } from './rim-blur';
import { WheelTravel } from './wheel-travel';
import { SprintView } from './sprint-view';
import { spectatorFocus } from '../simulation/spectator';
import { FreeCamera } from './free-camera';
import { CameraReturn } from './camera-return';
import { GhostFleet } from './ghost';
import { FighterJet } from './fighter-jet';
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
  private exposureTime = 0;
  private readonly wheelTravel = new WheelTravel();
  private appliedDriverHelmet?: DriverHelmetChoice;
  private appliedLivery?: number | 'team';
  private appliedRim?: RimStyle;
  private appliedRimColor?: RimColor;
  private appliedCaliperColor?: CaliperColor;
  private wrapReady = false;
  private appliedSpray?: typeof settings.spray;
  private appliedSprayPhoto?: boolean;
  private appliedCrash?: boolean;
  private readonly viewport = new THREE.Vector2();
  private rivals?: RivalCars;
  private contactSparks?: ContactSparks;
  private readonly debris = new ImpactDebris();
  private engineEffects?: EngineEffects;
  private fallbackView?: { projection: THREE.Matrix4; frustum: THREE.Frustum };
  private ghost?: GhostFleet;
  private crashEffect?: FlightCrashEffect;
  private sceneryRoot = new THREE.Group();
  private spectatorOccluders: THREE.Object3D[] = [];
  private dust?: DustTrail;
  private helmetSmoke?: HelmetPlumes;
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
  private flightView = new FlightView();
  private vapor?: WingVapor;
  private wind?: DownhillWind;
  private comic?: DownhillComic;
  private oncoming?: OncomingCarView;
  private sprintView = new SprintView();
  private motionPreference?: MediaQueryList;
  private sky = new ScenicSky();
  private environmentKey?: string;
  private weather!: Weather;
  private groundFogNear = 0;
  private groundFogFar = 0;
  private rain?: Rain;
  private drift?: SeasonDrift;
  private season?: ReturnType<typeof driftFor>;
  private routeEffect?: ReturnType<typeof routeEffects>;
  private routeLife?: RouteLife;
  private climate?: ReturnType<typeof climateFor>;
  ambience?: Ambience;
  private headlight?: THREE.SpotLight;
  private lamps?: DrivingLamps;
  private roadMaterials!: Set<THREE.MeshStandardMaterial>;
  private readonly routeArrows = new THREE.Vector4(0, 0, 0, 0);
  private readonly routeColors = new RouteArrowColors();
  private hemisphere = new THREE.HemisphereLight('#fff0d8', '#686e4f', 2.5);
  private sun = new THREE.DirectionalLight('#ffdda4', 3.5);
  private readonly shadows: SunShadows;
  private scenery: ReturnType<typeof buildWorld>;
  showroom?: VehicleShowroom;
  openShowroom(dialog: HTMLDialogElement, id: string) {
    this.showroom = new VehicleShowroom(dialog, id, settings.livery, settings.teamWrap, settings.spray, settings.sprayPhoto);
  }
  closeShowroom() {
    this.showroom?.dispose();
    this.showroom = undefined;
  }
  contextAvailable = true;
  get reducedMotion() { return this.motionPreference?.matches ?? false; }
  get gloveScrape() { return this.car instanceof LongboardRider ? this.car.gloveScrape : undefined; }
  get modelLoadFailed() { return 'loadError' in this.car && this.car.loadError; }
  get homeStatus() { return this.scenery.home; }
  get animating() { return !!this.scenery.home?.needsPaint || this.wrapReady || !!this.cameraReturn || this.sky.needsPaint || this.crashEffect?.active || ('loadError' in this.car && this.car.needsPaint); }

  beginCameraReturn() {
    if (!this.cameraAnchor) return;
    this.cameraReturn = new CameraReturn(this.camera, this.freeCamera.active ? undefined : this.cameraAnchor);
  }
  cancelCameraReturn() { this.cameraReturn = undefined; }

  constructor(canvas: HTMLCanvasElement, public track: Track, onContext: (available: boolean) => void, vehicle?: VehicleDefinition) {
    const initialVehicle = vehicle ?? eventSelection(settings.eventId, settings.mode, track.definition.id,
      settings.eventId === 'mixed' ? settings.mixedVehicleId : settings.mode === 'mini' ? settings.miniVehicleId ?? settings.vehicleId : settings.mode === 'mtb' ? settings.mtbVehicleId : settings.mode === 'mountain' ? settings.mountainVehicleId : settings.mode === 'flight' ? settings.flightVehicleId : settings.mode === 'downhill' ? settings.downhillVehicleId : settings.vehicleId).vehicle;
    this.car = createPlayerVehicle(initialVehicle, usesFlight(track.definition, initialVehicle) || isMixedAircraft(initialVehicle));
    this.motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.scene.fog = new THREE.Fog('#b7b9a7', 140, 800);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.shadows = new SunShadows(this.sun, this.renderer.capabilities.maxTextureSize);
    this.scene.add(this.hemisphere, this.sun, this.sun.target);
    this.scene.add(this.debris.group);
    this.scene.add(this.sky);
    const blur = new RimBlur();
    this.scene.add(blur.mesh);
    this.scene.onBeforeRender = (renderer, _scene, camera) => {
      blur.begin(renderer, camera, this.exposureTime, settings.quality === 'low');
      blur.collect(this.car.group);
      blur.collect(this.rivals?.group);
      blur.collect(this.oncoming?.group);
      blur.collect(this.ghost?.group);
      blur.finish();
    };
    this.scene.add(this.sceneryRoot);
    this.scenery = buildWorld(this.sceneryRoot, track, this.visualStage);
    this.attachPlayer();

    this.syncStageEffects();
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); this.contextAvailable = false; onContext(false); });
    canvas.addEventListener('webglcontextrestored', () => { this.contextAvailable = true; this.setQuality(); onContext(true); });
    this.applyTheme(); this.setQuality();
  }

  private applyTheme() {
    this.routeLife = undefined;
    this.climate = climateFor(this.visualStage);
    this.spectatorOccluders = [];
    this.roadMaterials = new Set();
    this.sky.material.uniforms.manga.value = false;
    const surfaces = new Set<THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>();
    this.sceneryRoot.traverse(object => {
      if (object instanceof THREE.Mesh && (object.material instanceof THREE.MeshStandardMaterial || object.material instanceof THREE.MeshLambertMaterial)) {
        const material = object.material;
        if (material.userData.gunmaRoad || material.userData.gunmaRail) material.userData.passLow = this.sky.material.uniforms.lightweight;
        if (material.userData.routeArrows) {
          material.userData.routeArrows.value = this.routeArrows;
          material.userData.routeColors = this.routeColors;
        }
        if (['landscape', 'water', 'foliage', 'bark', 'turbine', 'road-cut', 'bedrock', 'pass-stone', 'gunma-built', 'city-asphalt', 'harbour-blocks'].includes(material.name)
          || material.userData.freeLandmark || material.userData.bedding) surfaces.add(material);
        if (material instanceof THREE.MeshStandardMaterial &&
          (material.name === 'road' || material.name === 'shoulder' || object.name === 'free-terrain')) {
          if (!this.track.definition.venue && (material.name === 'road' || material.name === 'shoulder')) {
            material.userData.cloudLight = this.sky.cloudLight;
            material.userData.cloudNoise = this.sky.material.uniforms.weather;
          }
          if (material.name === 'road') {
            material.userData.rainTime = this.sky.material.uniforms.clockTime;
            material.userData.rainSky = this.sky.material.uniforms.bottom;
            material.userData.rainLow = this.sky.material.uniforms.lightweight;
            material.userData.rainProfile = this.sky.material.uniforms.skyLight;
            if (this.track.definition.downhill || this.track.definition.bikeTrail) material.userData.mangaRoad = this.sky.material.uniforms.manga;
          }
          this.roadMaterials.add(material);
        }
      }
      if (['mini-book-roofs', 'venue-roof', 'venue-windows', 'roof-beams', 'lamp-housings', 'ceiling-lamps', 'wall-west', 'wall-east', 'wall-north', 'wall-south'].includes(object.name)) this.spectatorOccluders.push(object);
    });
    this.sky.bindSurfaces(surfaces);
    this.routeEffect = routeEffects(this.sceneryRoot, this.visualStage, this.sky.material.uniforms,
      this.scenery?.atmosphereSources, this.scenery?.sight);
    if (this.routeEffect) this.sceneryRoot.add(this.routeEffect);
    if (!this.track.definition.flight || this.track.definition.freeRoam) {
      bindSceneryShadows(this.sceneryRoot, !!this.track.definition.venue, m => this.sky.crownDepth(m));
    }
    // Moving parts share the sky clock and stay out of the shadow pass.
    if (this.scenery?.sight) {
      const landmark = this.scenery.sight.mesh(this.sky.material.uniforms);
      this.sceneryRoot.add(landmark);
      if (this.track.definition.venue) this.spectatorOccluders.push(landmark);
    }
    // Flight's centimetre-separated river layers need more depth precision over kilometre-long views.
    this.camera.near = this.track.definition.flight && !this.track.definition.freeRoam ? 2 : 0.12;
    this.camera.updateProjectionMatrix();
    this.setWeather();
  }

  private get visualStage() {
    return landscapeStage(this.track.definition, settings.landscape);
  }

  private setBeam(headlights: boolean) {
    if (headlights && !this.headlight) {
      // One broad, unshadowed beam shared by the two lamps.
      this.headlight = new THREE.SpotLight('#ffedc4', 50, 65, 0.51, 0.65, 0.65);
      this.scene.add(this.headlight, this.headlight.target);
    }
    if (this.headlight) this.headlight.visible = headlights;
  }

  setWeather() {
    const stage = this.visualStage;
    const { theme, venue } = stage;
    this.weather = stageWeather(stage);
    const { night, rain } = this.weather;
    (this.ambience ??= new Ambience()).configure(stage, this.weather);
    if (this.scenery?.chaletLights) this.scenery.chaletLights.value = night ? 1 : rain ? .36 : 0;
    this.season = rain ? undefined : driftFor(stage);
    if (this.drift) this.drift.visible = false;
    this.scenery?.circuitLighting?.configure(!!night, settings.quality === 'low');
    const palette = this.sky.configure(stage, this.sun, this.hemisphere, this.weather);
    const { light } = palette;
    this.shadows?.configure(this.weather, !!venue, light.shadow);
    if (venue && venue.kind !== 'desk') {
      this.scenery?.setVenueWeather?.(settings.night, settings.rain);
      this.hemisphere.intensity *= settings.night ? .68 : settings.rain ? .84 : 1;
      this.sun.intensity *= settings.night ? .89 : settings.rain ? .82 : 1;
    }
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(palette.fog);
    fog.near = venue ? 100 : stage.flight ? 180 : 140; fog.far = venue ? 600 : stage.flight ? 1400 : 800;
    if (venue?.kind === 'desk') {
      fog.near = 155; fog.far = 995;
    }
    if (stage.freeRoam && stage.flight) {
      fog.near = 500; fog.far = 2200;
    }
    if (stage.offroad) {
      fog.near = 92; fog.far = 375;
    }
    if (rain) fog.near *= .69 - .32 * light.storm;
    fog.far *= light.visibility;
    this.groundFogNear = fog.near;
    this.groundFogFar = fog.far;
    if (rain && !this.rain) {
      this.rain = new Rain();
      this.scene.add(this.rain);
    }
    if (this.rain) {
      this.rain.visible = rain;
      this.rain.configure(light, this.sky.material.uniforms.routeWind.value, this.sky.material.uniforms.sunDirection.value);
    }
    const headlights = this.lamps ? night || rain : night && !stage.flight && !(this.car instanceof FighterJet) && !stage.downhill;
    this.setBeam(headlights);
    const damp = !stage.scenery?.landscape && (stage.id === 'kirisame' || stage.id === 'usui');
    const paved = stage.surfaceCode === 'ASPHALT' || stage.surfaceCode === 'CONCRETE';
    const wetFinish = (paved ? .34 : stage.surfaceCode === 'SNOW' ? .52 : .415) - .102 * light.storm;
    for (const material of this.roadMaterials) {
      const dry = material.name === 'road' ? theme.road : material.name === 'shoulder' ? theme.shoulder : '#ffffff';
      material.color.set(dry).multiplyScalar(rain ? .78 - .15 * light.storm : damp ? .84 : 1);
      material.roughness = rain ? (material.name === 'road' ? wetFinish : .65 - .14 * light.storm) : damp ? .63 : 1;
    }
    this.scene.background = venue ? new THREE.Color(theme.fog) : null;
    this.scene.environmentIntensity = night ? .28 + .14 * light.lights : rain ? .56 : .7;
    // Preserve the filtered reflection map when all its inputs are unchanged.
    const ground = night ? '#' + this.hemisphere.groundColor.getHexString() : theme.ground;
    const key = [palette.sky, palette.horizon, ground, Boolean(venue), this.sun.color.getHex(),
      this.sun.intensity, ...this.sun.position.toArray()].join('|');
    if (key !== this.environmentKey || !this.scene.environment) {
      this.scene.environment?.dispose();
      this.scene.environment = createVehicleEnvironment(palette.sky, palette.horizon, ground, Boolean(venue), this.sun);
      this.environmentKey = key;
    }
  }
  // Keep the pools between road stages, but don't retain their particle
  // histories, atlas and instance buffers throughout a flight session.
  private syncStageEffects() {
    if (this.car instanceof FighterJet) {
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
      const car = this.car.vehicle.mode === 'car';
      if (!this.skidMarks || board !== (this.skidMarks instanceof LongboardMarks) || car !== (this.skidMarks instanceof CarMarks)) {
        if (this.skidMarks) {
          this.scene.remove(this.skidMarks.mesh);
          disposeObject(this.skidMarks.mesh);
        }
        this.skidMarks = board ? new LongboardMarks() : car ? new CarMarks() : new SkidMarks();
        this.scene.add(this.skidMarks.mesh);
        if (this.skidMarks instanceof LongboardMarks) this.skidMarks.bindPavement(this.sceneryRoot);
      }
    }
  }

  setStage(track: Track) {
    this.track = track;
    fitVehicleToTrack(this.car.group, track);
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
  private updateRouteLife(allowed: boolean, offsetX: number, offsetZ: number) {
    if (this.climate && settings.quality !== 'low' && allowed) {
      if (!this.routeLife) {
        this.routeLife = new RouteLife(this.track, this.visualStage, this.climate,
          this.sky.material.uniforms, this.scenery.lifeGround);
        this.sceneryRoot.add(this.routeLife);
      }
      this.routeLife.update(this.camera.position.x - offsetX, this.camera.position.z - offsetZ);
    } else if (this.routeLife) this.routeLife.visible = false;
  }

  private attachPlayer() {
    fitVehicleToTrack(this.car.group, this.track);
    this.scene.add(this.car.group);
    this.lamps = this.car instanceof FighterJet || this.car instanceof MountainBike || this.car instanceof LongboardRider
      ? undefined : new DrivingLamps(this.car.group);
    this.car.group.rotation.order = 'YXZ';
    // Prepare only the small, unlit fire material before the first downhill run.
    if (this.car instanceof LongboardRider && !this.reducedMotion) {
      this.renderer.compile?.(this.car.prepareSpeedFire(), this.camera, this.scene);
    }
  }

  setVehicle(vehicle: VehicleDefinition, keepTrails = false) {
    const flying = usesFlight(this.track.definition, vehicle) || isMixedAircraft(vehicle);
    if (this.oncoming && vehicle.mode !== 'longboard') {
      this.scene.remove(this.oncoming.group); disposeObject(this.oncoming.group); this.oncoming = undefined;
    }
    if (this.wind && !DownhillWind.supports(vehicle.mode)) {
      this.scene.remove(this.wind); disposeObject(this.wind); this.wind = undefined;
    }
    const changedFlight = (this.car instanceof FighterJet) !== flying;
    const changedMode = changedFlight || this.car.vehicle.mode !== vehicle.mode;
    if (changedMode || this.track.definition.freeRoam) this.clearRivals();
    if (!changedMode && this.car instanceof MountainBike && this.car.vehicle.id === vehicle.id) {
      this.car.setAppearance();
      this.appliedLivery = undefined;
      return;
    }
    const changedOutfit = this.car instanceof LongboardRider && (this.car.outfit !== settings.riderOutfit
      || this.car.pantsLength !== settings.riderPantsLength || this.car.tattoos !== settings.riderTattoos);
    const changedHelmet = (this.car instanceof LongboardRider && this.car.helmet !== settings.helmets.longboard)
      || (this.car instanceof Motorcycle && this.car.helmet !== settings.helmets.motorcycle);
    if (this.car.vehicle.id === vehicle.id && !changedMode && !changedOutfit && !changedHelmet) return;
    this.clearGhost();
    if (this.vapor) {
      this.scene.remove(this.vapor.mesh); disposeObject(this.vapor.mesh); this.vapor = undefined;
    }
    restoreBody(this.car.group);
    this.scene.remove(this.car.group); disposeObject(this.car.group);
    this.car = createPlayerVehicle(vehicle, flying);
    if (changedMode) {
      this.syncStageEffects();
      if (changedFlight && this.track.definition.freeRoam) {
        this.setWeather();
        this.setQuality();
      }
    }
    this.appliedLivery = this.appliedCrash = undefined;
    this.attachPlayer(); this.reset(keepTrails);
  }
  setQuality() {
    this.scenery.circuitLighting?.configure(!!this.weather.night, settings.quality === 'low');
    this.scenery.setVenueLightweight?.(settings.quality === 'low');
    const flightCourse = this.track.definition.flight && !this.track.definition.freeRoam;
    this.renderer.shadowMap.enabled = this.sun.castShadow = settings.quality !== 'low' && !flightCourse && !(this.car instanceof FighterJet);
    // Disabling the shadow pass alone keeps its 4096² colour and depth buffers alive.
    // Three allocates a fresh target on the next shadow pass when map is null.
    const shadow = this.sun.shadow;
    if (!this.sun.castShadow && shadow.map) {
      shadow.map.dispose();
      shadow.map = null;
    }
    if (this.scenery.crowns && this.scenery.trunks) {
      const count = Math.round(this.scenery.treeCount * (settings.quality === 'low' ? 1400 / 2400 : 1));
      this.scenery.chunks?.setInstanceCount(this.scenery.crowns, count);
      this.scenery.chunks?.setInstanceCount(this.scenery.trunks, count);
    }
    if (this.scenery.rocks) this.scenery.chunks?.setInstanceCount(this.scenery.rocks, settings.quality === 'low' ? 350 : 650);
    for (const { mesh, count } of this.scenery.verges ?? []) {
      this.scenery.chunks?.setInstanceCount(mesh, settings.quality === 'low' ? Math.ceil(count / 2) : count);
    }
    const { cover, forest, crowd, confetti = [], details, detailCount } = this.scenery;
    for (const layer of [cover, forest, crowd, ...confetti]) {
      if (layer) this.scenery.chunks?.setInstanceCount(layer.mesh, settings.quality === 'low' ? Math.ceil(layer.count / 2) : layer.count);
    }
    for (const prop of crowd?.props ?? []) {
      this.scenery.chunks?.setInstanceCount(prop.mesh, settings.quality === 'low' ? prop.lowCount : prop.count);
    }
    if (details && detailCount) this.scenery.chunks?.setInstanceCount(details, settings.quality === 'low' ? Math.ceil(detailCount / 2) : detailCount);
    this.resize();
  }
  resize() {
    const width = Math.max(1, window.innerWidth), height = Math.max(1, window.innerHeight);
    // Budget physical pixels independently of aspect ratio. Keep the DOM HUD
    // at native resolution and avoid supersampling beyond the display density.
    const low = settings.quality === 'low';
    const pixels = low ? 1600 * 900 : 2560 * 1440;
    const ratio = Math.min(window.devicePixelRatio, low ? 1 : 3, Math.sqrt(pixels / (width * height)));
    const size = this.renderer.getSize(this.viewport);
    if (size.x === width && size.y === height && this.renderer.getPixelRatio() === ratio && this.camera.aspect === width / height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // CSS fills the viewport. Resize the backing buffer once, including DPR changes.
    this.renderer.setDrawingBufferSize(width, height, ratio);
  }
  reset(recovering = false) {
    this.debris?.reset();
    this.engineEffects?.reset();
    this.drift?.resetWake();
    this.wheelTravel.reset();
    // A new race draws fresh outfits and helmets. Manual recovery keeps the same fleet.
    if (!recovering && (this.car instanceof LongboardRider || this.car instanceof Motorcycle || this.car instanceof MountainBike)) this.clearRivals();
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
    this.routeColors.reset();
    this.flightView.reset(); this.vapor?.reset(); this.flightCue.visible = false;
    this.ghost?.reset(recovering);
    this.car.exhaust?.reset();
    if (this.car instanceof MountainBike) this.car.reset();
    if (this.car instanceof LongboardRider) this.car.updateSpeedFire(0, 0, 0);
    this.dust?.reset(recovering);
    this.skidMarks?.reset();
    if (this.contactSparks) this.contactSparks.visible = false;
  }

  private clearRivals() {
    if (!this.rivals) return;
    this.rivals.group.children.forEach(restoreBody);
    this.scene.remove(this.rivals.group); disposeObject(this.rivals.group);
    this.rivals.group.clear(); // Pending GLB loads check whether their model is still attached.
    this.rivals = undefined;
  }

  private clearGhost() {
    if (!this.ghost) return;
    this.scene.remove(this.ghost.group); disposeObject(this.ghost.group); this.ghost = undefined;
  }

  render(race: Race, controls: Controls, dt: number, pose: VehiclePose = capturePose(race), sideView: -1 | 0 | 1 = 0) {
    if (!this.contextAvailable) return;
    this.wrapReady = false;
    const reduced = this.reducedMotion;
    const driving = race.vehicleMode === 'car' && !race.isAircraft;
    const active = race.phase === 'racing' || (race.phase === 'finished' && race.finishCoastRemaining > 0);
    this.exposureTime = active && !reduced ? dt : 0;
    const powered = active && !race.feedback.overturned && (controls.throttle || race.autoThrottle || race.boosting || race.feedback.cruising);
    const wheelHeading = pose.heading + pose.driftAngle + (race.isLongboard ? pose.longboardPose.stanceYaw : 0);
    const motion = race.isAircraft ? undefined : this.wheelTravel.step(pose, wheelHeading, active ? dt : 0,
      race.vehicle, controls.brake && pose.speed > 0, powered || (controls.brake && pose.speed < 0),
      pose.airborne || race.feedback.overturned || !!pose.crashRoll, this.track.vehicleScale);
    this.car.group.visible = !race.spectating && (reduced || !race.feedback.respawnHidden);
    this.spectatorOccluders.forEach(object => { object.visible = !race.spectating; });
    let offsetX = 0, offsetZ = 0;
    this.scenery.extend?.(pose.position.x, pose.position.z);
    const phase = race.phase === 'paused' ? race.previousPhase : race.phase;
    this.scenery.gridLights?.(phase === 'countdown' ? race.countdown : 0);
    // Preserve the ground map's horizontal visibility when flying above its fog range.
    if (race.isFree && race.isFlying && !this.track.definition.flight && this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = Math.hypot(this.groundFogNear, pose.airHeight);
      this.scene.fog.far = Math.hypot(this.groundFogFar, pose.airHeight);
    }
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
    const roadReference = race.isMini ? pose.distance : undefined;
    const forwardX = -Math.sin(pose.roadHeading);
    const forwardZ = -Math.cos(pose.roadHeading);
    const menu = race.phase === 'menu';
    const style = supportsDownhillStyle(race.mode) ? settings.downhillStyle : 'original';
    this.sky.material.uniforms.manga.value = style === 'manga';
    const comic = style !== 'original';
    updateRouteArrows(this.routeArrows, race, pose, reduced, this.routeColors);
    const finaleTime = reduced ? undefined : nightFinishTime(race, this.weather.night);
    this.scenery.finale?.update(finaleTime, settings.quality === 'low');
    if (this.scenery.standClock && !reduced && race.phase !== 'paused') this.scenery.standClock.value += dt;
    if (this.scenery.confetti) {
      for (const { mesh } of this.scenery.confetti) mesh.material.visible = !reduced;
    }
    const lamps = race.motorized ? lampState(race.lights, this.weather.night, this.weather.rain,
      race.speed, controls.brake, race.handbrake,
      !controls.brake && (controls.throttle || (race.autoThrottle && !race.feedback.cruiseBlocked))) : undefined;
    if (lamps) {
      this.lamps?.update(lamps.beam, lamps.reverse, settings.headlightColors[this.car.vehicle.id]);
      this.setBeam(lamps.beam && (menu || !race.damage.engine('player')?.blast));
    } else this.setBeam(this.weather.night && !race.isAircraft && !this.track.definition.downhill);
    const celebrating = race.celebrating;
    const finishTime = race.groundFinish ? FINISH_COAST_SECONDS - race.finishCoastRemaining : 0;
    const celebration = celebrating && race.finishTrick
      ? sampleCelebration(pose, frame, race.lane, race.finishTrick, finishTime, reduced, race.isMTB) : undefined;
    if (celebration) pose = celebration.pose;
    const p = pose.position;
    const traffic = !menu && !celebrating ? race.downhillTraffic : undefined;
    const fall = !race.spectating ? traffic?.fall : undefined;
    if (traffic?.car) {
      if (!this.oncoming) {
        this.oncoming = new OncomingCarView();
        this.scene.add(this.oncoming.group);
      }
      this.oncoming.group.visible = true;
      this.oncoming.update(this.track, traffic.car, pose.elapsed, reduced);
    } else if (this.oncoming) this.oncoming.group.visible = false;
    const bodyHeading = fall ? frame.heading + pose.longboardPose.stanceYaw
      : race.isFlyingRider ? pose.heading : pose.heading + pose.driftAngle + (race.isLongboard ? pose.longboardPose.stanceYaw : 0);
    this.car.group.position.set(p.x, p.y + (driving ? carGroundOffset(this.track) : .065), p.z);
    this.car.group.rotation.y = bodyHeading;
    this.car.group.rotation.x = pose.pitch;
    const freeGround = race.isFree && !race.isFlying && !race.suspension;
    const groundWeight = freeGround ? 1 - THREE.MathUtils.smoothstep(pose.airHeight, 0, 3) : 1;
    const groundRoll = pose.suspension?.roll ?? (freeGround ? terrainPitch(this.track, p.x - offsetX, p.z - offsetZ, bodyHeading - Math.PI / 2) : 0);
    this.car.group.rotation.z = race.isAircraft ? flightBank(pose.steerVisual) + pose.flightRoll : groundRoll * groundWeight;
    // Imported paint arrives asynchronously, before update clears needsPaint.
    if ('needsPaint' in this.car && this.car.needsPaint) this.appliedLivery = undefined;
    if (this.car instanceof Offroader) {
      this.car.steeringMode = race.crawl.steering;
      this.car.frontLocked = race.crawl.frontLock;
      this.car.rearLocked = race.crawl.rearLock;
      if (race.suspension) {
        for (const i of race.suspension.wheels) {
          this.car.treadSlip[i] = race.suspension.wheelSpin(i, i < 2 ? race.crawl.frontLock : race.crawl.rearLock);
        }
      } else if (pose.ride) {
        this.car.treadSlip.fill(0);
        this.car.group.rotation.x += pose.ride.pitch;
        this.car.group.rotation.z += pose.ride.roll;
      }
      this.car.articulate(pose, (x, z) => this.track.surfaceHeight(x - offsetX, z - offsetZ, roadReference));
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
    this.scenery.flight?.update(race.spectating ? Math.max(0, ...race.opponents.cars.map(car => car.gatesPassed)) : race.splits.length);
    const road = roadSpec(race.vehicle);
    const roadPitch = freeGround ? terrainPitch(this.track, p.x - offsetX, p.z - offsetZ, bodyHeading)
      : race.isMountain ? pose.pitch : this.track.hasJumps || race.isMTB ? Math.atan(this.track.grade(pose.distance, 1.3) * Math.cos(bodyHeading - frame.heading)) : 0;
    if (freeGround || this.track.hasJumps || race.isMTB) {
      // Keep both axles clear while the chassis eases onto a ramp or landing slope.
      const axleReach = road?.halfBase ?? (race.isMTB ? bikeGeometry(race.vehicle).halfBase : race.vehicleMode === 'motorcycle' ? 0.9 : 1.3) * race.vehicle.scale[2];
      this.car.group.position.y += Math.abs(Math.sin(roadPitch) - Math.sin(pose.pitch)) * axleReach * this.track.vehicleScale * Math.max(0, 1 - pose.airHeight / 0.25);
    }
    // Deliberate ramp pitch is independent of camera orientation and bike lean.
    if (this.car instanceof LongboardRider || this.car instanceof MountainBike) this.car.celebration = celebration?.gesture;
    if (this.car instanceof LongboardRider || this.car instanceof FighterJet) {
      if (this.car instanceof LongboardRider) {
        this.car.setPantsColor(settings.riderPantsColor);
        if (freeGround) this.car.alignToTerrain(roadPitch, groundRoll, pose.airHeight);
        else this.car.alignToRoad(p.y, this.track.grade(pose.distance), frame.heading);
        this.car.setFall(fall, pose.elapsed, pose.longboardPose.stanceYaw, reduced, this.track);
      }
      this.car.update(pose.speed, pose.steerVisual, pose.driftAngle, race.footbraking, race.handbrake, active ? dt : 0, race.tucking, race.pushing, pose.longboardPose, reduced, 1, motion);
      if (this.car instanceof LongboardRider) {
        const grounded = !pose.airborne && !fall && !race.spectating && !menu && !celebrating;
        this.car.updateHandSparks(pose.longboardPose, pose.driftAngle, grounded ? pose.speed : 0, pose.elapsed, reduced);
        this.car.updateSpeedFire(grounded && !reduced ? pose.speed : 0,
          bodyHeading - pose.travelHeading, active ? dt : 0);
      }
    } else if (this.car instanceof MountainBike) {
      if (pose.ride) this.car.setTravel(pose.ride.travel);
      this.car.setRailContact(race.railBrush, pose.elapsed + finishTime);
      this.car.update(pose.speed, pose.steerVisual, pose.driftAngle, controls.brake, race.handbrake, active ? dt : 0, race.standingPedal ? 'standing' : race.pushing, race.tucking, pose.airborne, reduced, 1, pose, motion);
    } else {
      this.car.update(pose.speed, pose.steerVisual, pose.driftAngle, lamps?.stop ?? controls.brake, race.handbrake, active ? dt : 0,
        this.car instanceof Motorcycle ? reduced : powered, motion);
    }
    if (active && !race.crashed && (!pose.airborne || race.isAircraft)) {
      if (race.boosting && this.car instanceof MountainBike) this.car.tailExhaust();
      if (race.boosting && this.car instanceof LongboardRider) this.car.tailExhaust(pose.longboardPose.stanceYaw);
      this.car.exhaust?.update(race.boosting, pose.speed, dt, reduced, pose.driftAngle, race.feedback.flame);
    } else this.car.exhaust?.reset();
    if (pose.ride && !fall && 'setTravel' in this.car) {
      const ride = pose.ride;
      this.car.group.position.y += ride.height;
      this.car.group.rotation.x += ride.pitch;
      this.car.group.rotation.z += ride.roll;
      if (!(this.car instanceof MountainBike)) this.car.setTravel(ride.travel);
    }
    if (pose.crashRoll) applyRollover(this.car.group, race.vehicle, pose.crashRoll, !reduced && !pose.airborne);
    const motorcycle = race.vehicleMode === 'motorcycle' || race.isMTB;
    const authoredRadius = race.vehicle.suspension?.radius ?? road?.radius;
    const tyreRadius = authoredRadius ?? (motorcycle ? BIKE_WHEEL_RADIUS : WHEEL_RADIUS);
    // Mud isolates paint by cloning the body material. Bind it before installing
    // the spray shader, including the first frame after an asynchronous GLB load.
    if (!race.isAircraft && !race.isLongboard && this.dust?.fragments && 'wheels' in this.car) {
      this.dust.prepareTyres(this.car.wheels, tyreRadius, this.car.group, race.vehicle);
    }
    const rim = settings.rims[this.car.vehicle.id], rimColor = settings.rimColors[this.car.vehicle.id];
    if (!race.isAircraft && !race.isLongboard && (this.appliedLivery === undefined || this.appliedRim !== rim || this.appliedRimColor !== rimColor)) {
      if (this.appliedRim !== rim) restoreWheels(this.car.group);
      applyPlayerRims(this.car, rim, rimColor);
      this.appliedRimColor = rimColor;
      this.appliedRim = rim;
    }
    const caliper = settings.caliperColors[this.car.vehicle.id];
    if (!race.isAircraft && !race.isLongboard && (this.appliedLivery === undefined || this.appliedCaliperColor !== caliper)) {
      applyCaliperColor(this.car, caliper);
      this.appliedCaliperColor = caliper;
    }
    const finish = !race.isAircraft && settings.teamWrap && settings.livery === 0 ? 'team' : settings.livery;
    if ('driver' in this.car && (this.appliedLivery !== finish || this.appliedDriverHelmet !== settings.driverHelmet)) {
      this.car.driver?.setHelmet(resolveDriverHelmet(settings.driverHelmet, this.car.vehicle.id, finish));
      this.appliedDriverHelmet = settings.driverHelmet;
    }
    if (this.appliedLivery !== finish || this.appliedSpray !== settings.spray || this.appliedSprayPhoto !== settings.sprayPhoto) {
      // Reattach the temporary comic pass on top of the permanent frame paint.
      if (this.appliedSpray !== settings.spray) this.comic?.unbindRiders();
      this.car.setLivery(settings.livery);
      if (!race.isAircraft) applyTeamWrap(this.car.group, race.vehicle, finish === 'team' ? 'team' : 'stock', settings.spray, settings.sprayPhoto, () => { this.wrapReady = true; });
      this.appliedLivery = finish;
      this.appliedSpray = settings.spray;
      this.appliedSprayPhoto = settings.sprayPhoto;
    }
    const debris = reduced || menu || !race.damage.enabled ? undefined : this.debris;
    if (debris) debris.beginFrame(this.track, race.elapsed + finishTime, settings.quality === 'low', offsetX, offsetZ);
    else if (this.debris?.group.visible) this.debris.reset();
    if (!race.isAircraft && race.vehicle.mode === 'car') {
      applyBodyDamage(this.car.group, race.vehicle, menu ? undefined : race.damage.get('player'), debris, pose.speed);
      if ('wheels' in this.car) applyWheelDamage(this.car.group,race.vehicle,this.car.wheels,
        menu ? undefined : race.damage.wheels('player'),debris,pose.speed);
    }
    if (this.rivals && this.rivals.lineup !== race.opponents.cars) this.clearRivals();
    if (!menu && !race.track.definition.freeRoam && !this.rivals && race.opponents.cars.some(car => car.active)) {
      this.rivals = new RivalCars(race.vehicleMode, race.isFlying, race.spectating, race.opponents.cars);
      for (const model of this.rivals.group.children) fitVehicleToTrack(model, this.track);
      this.scene.add(this.rivals.group);
    }
    if (race.phase !== 'menu' && race.ghost.replays.length && !this.ghost) {
      this.ghost = new GhostFleet(); this.scene.add(this.ghost.group);
    }
    this.car.group.updateWorldMatrix(true, false);
    if (this.headlight?.visible) {
      this.headlight.intensity = this.car.group.visible ? 50 : 0;
      if (this.lamps) {
        this.headlight.position.copy(this.lamps.beamOrigin);
        this.headlight.color.copy(this.lamps.beamColor);
      } else {
        this.headlight.position.set(0, 1.15, motorcycle ? -1 : -2.3);
        this.headlight.color.set('#ffedc4');
      }
      this.headlight.position.applyMatrix4(this.car.group.matrixWorld);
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
        const rearAxle = race.isLongboard ? .46 : race.isMTB ? bikeGeometry(race.vehicle).halfBase : motorcycle ? BIKE_AXLES[1] : 1.29;
        this.rearLeft.set(-trackOffset, 0, rearAxle).applyMatrix4(this.car.group.matrixWorld);
        this.rearRight.set(trackOffset, 0, rearAxle).applyMatrix4(this.car.group.matrixWorld);
      }
      const ruts = this.scenery.free?.ruts;
      const dust = this.dust;
      const pressMud = dust?.fragments && (dust.fragments.stains.mesh.visible || dust.fragments.mesh.visible || dust.carryingMud);
      const surface = this.track.definition.surfaceCode;
      const wetRoad = dust?.fragments && this.weather.rain && !this.track.definition.freeRoam
        && surface !== 'ASPHALT' && surface !== 'CONCRETE' && surface !== 'SNOW';
      const spray = dust?.fragments && !race.spectating && (this.track.definition.offroad || wetRoad);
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
          const touching = !pose.airborne && this.car.wheels[i].visible && (!pose.suspension || pose.suspension.travel[i] > -race.vehicle.suspension!.droop);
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
            this.car.wheels[i].rotation.x, authoredRadius ?? tyreRadius*race.vehicle.scale[1], pose.speed < 0);
        }
        rutSurface?.commit();
      }
      // Keep scuffs on the rising/falling road even when the car sits across its slope.
      this.rearLeft.y = this.track.surfaceHeight(this.rearLeft.x - offsetX, this.rearLeft.z - offsetZ, roadReference) + 0.065;
      this.rearRight.y = motorcycle ? this.rearLeft.y
        : this.track.surfaceHeight(this.rearRight.x - offsetX, this.rearRight.z - offsetZ, roadReference) + 0.065;
      const marking = active && !race.spectating && !ruts && !pose.airborne && Math.abs(pose.speed) > 3
        && Math.abs(race.lane) < this.track.roadWidth / 2 - .3;
      if (this.car instanceof LongboardRider && this.skidMarks instanceof LongboardMarks) {
        this.skidMarks.updateBoard(this.car, race, pose, offsetX, offsetZ);
      } else if (marking && this.skidMarks instanceof CarMarks && 'wheels' in this.car) {
        this.skidMarks.updateCar(race, pose, this.car.wheels, controls, this.rearLeft, this.rearRight, offsetX, offsetZ);
      } else {
        this.skidMarks?.update(this.rearLeft, motorcycle ? null : this.rearRight, marking ? race.rearWheelSlip : 0, pose.elapsed);
      }
    }

    const chassis = race.vehicle.suspension;
    const distanceScale = menu || race.crashed ? 1 : race.cameraDistanceScale;
    const orbit = !menu && !sideView && !(race.spectating && this.freeCamera.active) ? race.cameraOrbit : undefined;
    const playerOrbit = orbit && !race.spectating && !race.isMountain ? orbit : undefined;
    const settling = race.isMountain && orbit && !reduced ? 1 - THREE.MathUtils.smoothstep(race.elapsed - orbit.startedAt, 0, .22) : 0;
    const fromChase = race.mountainCamera === 'chase' ? settling : 0;
    const preset = race.followCameraKey ? settings[race.followCameraKey] : undefined;
    const closeFollow = preset === 'near' || preset === 'close';
    const closeRider = race.isDownhillRider && closeFollow;
    const closeVehicle = closeFollow && !closeRider && !menu && !sideView && !playerOrbit;
    const hoodView = race.isMountain ? !orbit && race.mountainCamera === 'hood'
      : race.isAircraft ? settings.camera === 1 : preset === 'low';
    const wheelView = race.isMountain && !menu && (!!orbit || race.mountainCamera === 'right' || race.mountainCamera === 'left');
    // Raise the chase boom above tall cabs so the roof leaves the next bend visible.
    const lift = chaseLift(race.vehicle);
    const flyingRider = race.isFlyingRider;
    const focusHeight = flyingRider ? .8 : race.isAircraft ? .48 : race.isLongboard ? .75 : motorcycle ? .9 : .83 + lift * .72;
    if (menu && race.isMini) {
      const portrait = this.camera.aspect < .8;
      const framing = this.track.vehicleScale / 1.5;
      this.targetPosition.set(p.x + 5 * framing, p.y + 4.3 * framing + lift, p.z + 8 * framing);
      this.targetLook.set(p.x - (portrait ? 0 : 3) * framing, p.y + (portrait ? 2.6 : .88) * framing, p.z - 1.6 * framing);
    } else if (menu && chassis) {
      // Preview the nose and flank, leaving room for the menu on the left.
      const mobile = this.camera.aspect < .8;
      const reach = (mobile ? 8.4 : 6.4) + lift * 1.7;
      this.targetPosition.set(p.x - reach, p.y + (mobile ? 4.5 : 3.17) + lift, p.z - reach);
      this.targetLook.set(p.x + (mobile ? 0 : 2.76), p.y + (mobile ? 2.6 : 1.01) + lift * .58, p.z - .42);
    } else if (menu && comic && !race.isMTB) {
      // Cover composition: a low three-quarter view with the deck above
      // the route strip and room for the masthead on the left.
      const offset = Math.min(2.2, 1.04 * this.camera.aspect);
      this.targetPosition.set(p.x + frame.rx * 2.25 - frame.tx * 3.1, p.y + 1.3, p.z + frame.rz * 2.25 - frame.tz * 3.1);
      this.targetLook.set(p.x - frame.rx * offset, p.y + .48, p.z - frame.rz * offset);
    } else if (menu && (race.isLongboard || flyingRider)) {
      this.targetPosition.set(p.x + frame.rx * 3.5 - frame.tx * 4.5, p.y + 2.3, p.z + frame.rz * 3.5 - frame.tz * 4.5);
      const offset = this.camera.aspect < 0.8 ? 0 : 1.4;
      this.targetLook.set(p.x - frame.rx * offset, p.y + 0.85, p.z - frame.rz * offset);
    } else if (menu && race.isMTB) {
      const offset = this.camera.aspect < .8 ? 0 : 1.24;
      this.targetPosition.set(p.x + frame.rx * 3.4 - frame.tx * 2.5, p.y + 1.64, p.z + frame.rz * 3.4 - frame.tz * 2.5);
      this.targetLook.set(p.x - frame.rx * offset, p.y + .86, p.z - frame.rz * offset);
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
      const floor = this.track.surfaceHeight(this.targetPosition.x - offsetX, this.targetPosition.z - offsetZ, roadReference);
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
      frameSideCamera(race.vehicle, p, bodyHeading, this.camera.aspect, sideView, this.targetPosition, this.targetLook, this.track.vehicleScale);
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
    } else if (closeVehicle) {
      frameVehicleFollow(race.vehicle, preset === 'close', this.camera.aspect, distanceScale,
        p, pose.cameraHeight, forwardX, forwardZ, this.targetPosition, this.targetLook, this.track.vehicleScale);
    } else if (closeRider) {
      // A fixed point above the road keeps tucks, pedalling and stance switches out of the camera motion.
      const close = preset === 'close';
      const portrait = THREE.MathUtils.clamp(1 / this.camera.aspect, 1, 1.65);
      const distance = Math.max(1.7, (close ? 2.35 : 3.1) * portrait * distanceScale);
      // Limit how far the damped anchor can lag above a descending rider.
      // A half-metre lag at this range would crop the back wheel on a landing.
      const focus = Math.min(pose.cameraHeight, p.y + .15) + (close ? .96 : 1.08);
      // Average across the MTB jump lips, as in the regular chase and low views.
      const slope = freeGround ? Math.tan(terrainPitch(this.track, p.x - offsetX, p.z - offsetZ, pose.roadHeading)) * groundWeight
        : this.track.grade(pose.distance, race.isMTB ? 17 : 10);
      const height = focus + distance * ((close ? .13 : .18) - slope);
      this.targetPosition.set(p.x - forwardX * distance, height, p.z - forwardZ * distance);
      this.targetLook.set(p.x, focus, p.z);
    } else if (hoodView) {
      const noseOffset = this.track.vehicleScale * (road ? road.nose - .34 : chassis ? chassis.nose - .43 : (race.isLongboard ? .7 : motorcycle ? .78 : 1.55) * race.vehicle.scale[2]);
      this.targetPosition.set(p.x + forwardX * noseOffset, pose.cameraHeight + 0.065 + (race.isLongboard ? 1.2 : motorcycle ? 1.65 : chassis ? 1.84 + lift : road ? road.height * .85 : 1.31) * race.vehicle.scale[1] * this.track.vehicleScale, p.z + forwardZ * noseOffset);
      this.targetLook.set(this.targetPosition.x + forwardX * 35, this.targetPosition.y, this.targetPosition.z + forwardZ * 35);
    } else {
      // Keep the wheels clear of the touch controls in portrait.
      const reach = race.isMTB ? 4.6 : 4.15;
      const distance = race.isDownhillRider ? THREE.MathUtils.clamp(reach / this.camera.aspect, reach, reach + 1.8)
        : race.isMini ? miniChaseDistance(race.vehicle, this.track.vehicleScale, lift) : motorcycle ? 7 : chaseDistance(lift);
      const lookDistance = race.isMini ? 11 : LOOK_AHEAD;
      this.targetPosition.set(p.x - forwardX * distance, pose.cameraHeight + (race.isMini ? miniChaseHeight(this.track.vehicleScale, lift) : race.isLongboard ? 2.04 : race.isMTB ? 2.36 : motorcycle ? 3.1 : chaseHeight(lift)), p.z - forwardZ * distance);
      this.targetLook.set(p.x + forwardX * lookDistance, pose.cameraHeight + chaseTarget(lift), p.z + forwardZ * lookDistance);
    }
    // Translate both ends of the boom together. The hood follows the front
    // suspension more closely, without tilting the horizon or stacking shake.
    if ((pose.ride || race.kerbs) && !reduced && !menu && !race.spectating && !sideView && !playerOrbit) {
      const movement = !pose.ride ? 0 : hoodView ? .56 * (pose.ride.height + pose.ride.pitch) : .2 * pose.ride.height;
      if (race.kerbs && race.motorized) {
        const bump = (race.kerbs.right - race.kerbs.left) * .026;
        this.targetPosition.x += Math.cos(bodyHeading) * bump;
        this.targetPosition.z -= Math.sin(bodyHeading) * bump;
      }
      this.targetPosition.y += movement;
      this.targetLook.y += movement;
    }
    if ((race.isFree || race.isMTB || race.isMini) && !menu && !race.isFlying && !race.spectating && !wheelView && !sideView && !playerOrbit && !closeRider) {
      // Close rider views already include the slope in the variable-length boom.
      const x = p.x - offsetX, z = p.z - offsetZ;
      const slope = race.isMini ? this.track.grade(pose.distance, 8) * (1 - THREE.MathUtils.smoothstep(pose.airHeight, 0, 3))
        : race.isMTB && !freeGround ? this.track.grade(pose.distance, 17)
        : groundWeight * (this.track.surfaceHeight(x + forwardX * 10, z + forwardZ * 10)
        - this.track.surfaceHeight(x - forwardX * 8, z - forwardZ * 8)) / 18;
      this.targetPosition.y += slope * ((this.targetPosition.x - p.x) * forwardX + (this.targetPosition.z - p.z) * forwardZ);
      this.targetLook.y += slope * (hoodView ? 35 : race.isMini && !closeVehicle ? 11 : LOOK_AHEAD);
    }
    if (race.isLongboard && !freeGround && !menu && !playerOrbit && !closeFollow) {
      this.targetLook.y = this.track.elevation(pose.distance + 25) + .8;
    }
    const zoomedChase = distanceScale !== 1 && !race.spectating && !sideView && !wheelView && !playerOrbit && !hoodView && !closeFollow;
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
      const floor = this.track.surfaceHeight(this.targetPosition.x - offsetX, this.targetPosition.z - offsetZ, roadReference);
      this.targetPosition.y = Math.max(this.targetPosition.y, floor + (wheelView || sideView ? .84 : 1.6));
    } else if (!menu && !playerOrbit && (race.isLongboard || freeGround || this.track.hasJumps || closeVehicle || zoomedChase || (sideView && distanceScale !== 1))) {
      const floor = this.track.surfaceHeight(this.targetPosition.x - offsetX, this.targetPosition.z - offsetZ, roadReference);
      const raise = Math.max(0, floor + (race.isAircraft ? 2.5 : .8) - this.targetPosition.y);
      this.targetPosition.y += raise;
      if ((closeVehicle || freeGround || (this.track.hasJumps && !race.isLongboard)) && !sideView) this.targetLook.y += raise;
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
    let crowdTarget = pose.position, crowdSpeed = pose.speed;
    if (race.spectating) {
      const focus = spectatorFocus(race, pose.elapsed);
      const point = focus.index < 5 ? pose.rivals[focus.index].position : focus.position;
      crowdTarget = point;
      crowdSpeed = focus.speed;
      const height = this.camera.aspect < 1 ? 110 : 75;
      this.targetLook.set(point.x, point.y, point.z);
      if (orbit) {
        this.targetPosition.setFromSphericalCoords(Math.hypot(20, height, 38),
          Math.PI / 2 - orbit.pitch, Math.atan2(20, 38) + orbit.yaw).add(this.targetLook);
      } else this.targetPosition.set(point.x + 20, point.y + height, point.z + 38);
      // Frame the smaller ground pack more tightly when there are no replays.
      const framing = race.spectatorMode !== 'ai' || race.isFlying ? 1 : race.isLongboard ? .25 : .4;
      const spectatorZoom = distanceScale * framing;
      if (spectatorZoom !== 1) this.targetPosition.lerp(this.targetLook, 1 - spectatorZoom);
      if (orbit || spectatorZoom !== 1) {
        const floor = this.track.surfaceHeight(this.targetPosition.x, this.targetPosition.z);
        this.targetPosition.y = Math.max(this.targetPosition.y, floor + 3);
      }
    }
    this.scenery.crowd?.follow(crowdTarget, crowdSpeed, phase === 'countdown', reduced || menu, race.phase === 'paused');
    const impact = fall?.cause === 'car' && !reduced ? impactShake(fall, pose.elapsed) : undefined;
    if (fall && this.car instanceof LongboardRider) {
      // Follow the rider, leaving room for the board to slide out to one side.
      this.targetLook.copy(this.car.fallCenter).applyMatrix4(this.car.group.matrixWorld);
      const back = Math.max(4.1, 3.9 / Math.max(.35, this.camera.aspect)) + .65 * fall.severity;
      const follow = (reduced ? .4 : .94) * THREE.MathUtils.smoothstep(pose.elapsed - fall.startedAt, 0, 1.55);
      this.targetPosition.set(p.x + (this.targetLook.x - p.x) * follow - frame.tx * back + frame.rx * fall.side * 2.1,
        p.y + 3.15 - follow * .85, p.z + (this.targetLook.z - p.z) * follow - frame.tz * back + frame.rz * fall.side * 2.1);
      // Kick the boom around the rider so the horizon whips without losing the subject.
      if (impact) {
        this.targetPosition.x += frame.rx * impact.lateral;
        this.targetPosition.z += frame.rz * impact.lateral;
        this.targetPosition.y += impact.lift;
      }
    }
    if (race.crashed) {
      const fx = -Math.sin(pose.heading); const fz = -Math.cos(pose.heading);
      this.targetPosition.set(p.x - fx * 10 - fz * 7, p.y + 5.5, p.z - fz * 10 + fx * 7);
      this.targetLook.set(p.x, p.y + 0.5, p.z);
    }
    let finishFov: number | undefined;
    const pushIn = reduced ? .55 : THREE.MathUtils.smoothstep(finishTime, 0, 2.32);
    if (celebrating) {
      // Track from ahead on the open side of the road. Keep room for both
      // hands even in portrait, independent of chase zoom or the nose camera.
      finishFov = 40;
      const angle = (race.lane > 0 ? -1 : 1) * (.68 - .43 * pushIn);
      const width = race.finishTrick === 'victory' ? .68 : .81;
      // Leave room below the rider for the bike's front tire as the camera pushes in.
      const radius = (4.05 + (race.isMTB ? .75 : 0) - .74 * pushIn) * Math.max(1, width / this.camera.aspect);
      const ahead = Math.cos(angle) * radius, across = Math.sin(angle) * radius;
      const dip = reduced ? 0 : .28 * Math.max(Math.abs(pose.longboardPose.carve), pose.longboardPose.handsDown);
      this.targetLook.set(p.x + .13 * frame.tx, p.y + 1.04 - dip, p.z + .13 * frame.tz);
      this.targetPosition.set(this.targetLook.x + ahead * frame.tx + across * frame.rx, p.y + 1.3 - .4 * pushIn,
        this.targetLook.z + ahead * frame.tz + across * frame.rz);
    } else if (finaleTime !== undefined && this.scenery.finale) {
      this.scenery.finale.frame(this.targetPosition, this.targetLook, race.lane);
      finishFov = FINISH_FOV;
    } else if (race.groundFinish) {
      finishFov = frameVehicleFinish(race, pose, this.camera.aspect, pushIn, this.targetPosition, this.targetLook);
    } else if (race.phase === 'finished' && !race.spectating) {
      this.finishCameraPosition ??= this.targetPosition.clone();
      this.finishCameraLook ??= this.targetLook.clone();
      this.targetPosition.copy(this.finishCameraPosition);
      this.targetLook.copy(this.finishCameraLook);
    }
    if (race.isMini) {
      const elevated = (preset === 'overhead' || preset === 'oblique') && !menu && !sideView && !playerOrbit && race.phase !== 'finished';
      if (elevated) {
        const frameView = preset === 'oblique' ? frameDesktopOblique : frameDesktopOverhead;
        frameView(p, pose.cameraHeight, forwardX, forwardZ, distanceScale, this.targetPosition, this.targetLook);
        if (!this.scenery.home && beneathDesktopRoof(p, preset === 'oblique')) this.spectatorOccluders.forEach(object => { object.visible = false; });
      } else if (!this.scenery.home && !race.spectating) {
        clearDesktopCamera(this.targetPosition, this.targetLook, this.track, pose.distance);
      }
      const bridge = this.track.definition.overpass;
      if (bridge && this.scenery.desktopSpan) {
        let hideSpan = elevated && Math.abs(pose.distance - bridge.under) < 38;
        if (race.spectating && crowdTarget.y < bridge.height / 2) {
          const center = this.track.sample(bridge.under);
          hideSpan = Math.hypot(center.x - crowdTarget.x, center.z - crowdTarget.z) < 38;
        }
        this.scenery.desktopSpan.visible = !hideSpan;
      }
    }
    this.camera.position.copy(this.targetPosition);
    this.camera.lookAt(this.targetLook);
    if (impact) this.camera.rotateZ(impact.roll);
    if (flying && !playerOrbit) this.camera.rotateZ(this.flightView.bank);
    if (race.spectating && this.freeCamera.active) this.freeCamera.apply(this.camera);
    // Both downhill disciplines use the same speed response during the race.
    const feelWind = DownhillWind.supports(race.vehicleMode) && race.phase === 'racing'
      && !race.spectating && !race.crashed && !fall && !reduced;
    if (feelWind && !this.wind) {
      this.wind = new DownhillWind();
      this.scene.add(this.wind);
    }
    const rush = this.wind?.update(feelWind ? pose.speed : 0, pose.steerVisual, dt, this.camera.aspect,
      settings.quality === 'low', comic, this.sprintView.intensity) ?? 0;
    if (this.wind && feelWind && style === 'manga') {
      const bike = this.car instanceof MountainBike ? this.car : undefined;
      const contacts = bike ?? (this.skidMarks instanceof LongboardMarks ? this.skidMarks : undefined);
      const wheels = !hoodView && !playerOrbit && !pose.airborne ? contacts?.slidingWheels : undefined;
      this.wind.setManga(pose, wheels, bike?.windPose, bike ? bike.vehicle.topSpeed / 3.6 : undefined);
    } else this.wind?.setManga();
    let desiredFov = sideView ? SIDE_FOV : playerOrbit ? 52 : flying ? this.flightView.fov : (race.spectating ? 60 : menu ? 44 : wheelView ? 47 + 17 * fromChase : hoodView ? 72 : CHASE_FOV) + this.sprintView.fovIncrease + rush * 6;
    // Fixed nose cameras zoom optically so the eye never passes through the body.
    let zoom = hoodView && !sideView && !playerOrbit && !race.spectating ? 1 / distanceScale : 1;
    let horizontalScale = sideView || playerOrbit ? 1 : this.sprintView.horizontalScale;
    const anchor = this.cameraAnchor ??= new THREE.Vector3();
    if (race.spectating) anchor.copy(this.targetLook);
    else anchor.set(p.x, p.y + focusHeight, p.z);
    if (fall) { desiredFov = CHASE_FOV + (impact?.fov ?? 0); zoom = horizontalScale = 1; }
    if (finishFov !== undefined) { desiredFov = finishFov; zoom = horizontalScale = 1; }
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
        const floor = this.track.surfaceHeight(eye.x - offsetX, eye.z - offsetZ, roadReference);
        eye.y = Math.max(eye.y, floor + (race.spectating ? 3 : race.isAircraft ? 2.5 : .8));
      }
    }
    this.scenery.home?.follow(crowdTarget);
    // Shake the projection without pushing a close camera through the guardrail.
    const rail = race.railBrush && !reduced && !fall && !race.spectating && !pose.airborne
      && (race.phase === 'racing' || race.phase === 'paused')
      ? railShake(race.railBrush, pose.elapsed, race.isMTB ? .25 : 1) : undefined;
    if (rail) {
      this.camera.rotateZ(rail.roll);
      desiredFov += rail.fov;
    }
    // At 1080p speed adds up to one pixel of vibration, jets add up to two.
    // The squared boost envelope settles quickly when the rider releases nitro.
    const shake = feelWind && !pose.airborne && !sideView && !playerOrbit && !returning
      ? .0018 * rush + .0035 * this.sprintView.intensity ** 2 : 0;
    const projection = this.camera.projectionMatrix.elements;
    if (returning || this.camera.fov !== desiredFov || this.camera.zoom !== zoom || this.sprintView.intensity > 0
      || rail || shake || projection[8] || projection[9]) {
      this.camera.fov = desiredFov; this.camera.zoom = zoom; this.camera.updateProjectionMatrix();
      // A slight horizontal squeeze complements the wide-angle rush. Only the
      // world projection changes: the HUD and physical camera anchors stay fixed.
      this.camera.projectionMatrix.elements[0] *= horizontalScale;
      if (rail) {
        projection[8] += rail.x / Math.max(1, this.camera.aspect);
        projection[9] += rail.y;
      }
      if (shake) {
        const t = pose.elapsed;
        projection[8] += shake * (.45 * Math.sin(49 * t) + .18 * Math.sin(77 * t)) / this.camera.aspect;
        projection[9] += shake * (.68 * Math.sin(61 * t) + .32 * Math.sin(87 * t + 1.3));
      }
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    }
    this.sky.position.copy(this.camera.position);
    if (this.scenery.circuitLighting && this.weather.night && settings.quality !== 'low') {
      const distance = race.spectating || race.isFree
        ? this.track.project(this.camera.position.x, this.camera.position.z).distance : pose.distance;
      this.scenery.circuitLighting.follow(distance);
    }
    this.sky.update(reduced ? 0 : pose.elapsed, settings.quality === 'low');
    if (this.track.definition.id === 'bahrain') this.scenery.circuitLighting?.dusk(pose.elapsed, reduced);
    if (this.routeEffect) {
      const id = this.track.definition.id;
      this.routeEffect.visible = settings.quality !== 'low' && !comic &&
        !(id === 'monaco' && (this.weather.night || this.weather.rain)) &&
        !(this.weather.rain && (id === 'bahrain' || this.routeEffect.name === 'route-loess'));
    }
    this.ambience?.listen(this.camera, this.track, this.scenery.passSources, offsetX, offsetZ);
    const tunnel = this.ambience?.tunnel ?? 0;
    this.updateRouteLife(!reduced && !comic && tunnel < .95, offsetX, offsetZ);
    this.renderer.toneMappingExposure = 1.12 - (reduced ? 0 : .18 * tunnel);
    if (this.season && !reduced && settings.quality !== 'low' && !comic && !flying && tunnel < .99) {
      if (!this.drift) {
        this.drift = new SeasonDrift();
        this.scene.add(this.drift);
        this.drift.visible = false;
      }
      if (!this.drift.visible) this.drift.configure(this.season);
      if (this.track.definition.id === 'akina' && this.season === 'maple' && !race.spectating && race.motorized) {
        this.drift.stir(this.rearLeft, this.rearRight, pose.airborne ? 0 : pose.speed, active ? dt : 0, pose.elapsed);
      }
      this.drift.follow(this.camera, pose.elapsed, this.weather.night, tunnel);
    } else if (this.drift) this.drift.visible = false;
    if (this.rain?.visible) {
      this.rain.material.uniforms.shelter.value = tunnel;
      this.rain.update(this.camera, active || race.phase === 'countdown' ? dt : 0, settings.quality === 'low', reduced);
    }
    if (!race.isAircraft) {
      let smoke: HelmetPlumes | undefined;
      const wearer = this.car instanceof MountainBike ? this.car.riderModel
        : this.car instanceof LongboardRider || this.car instanceof Motorcycle ? this.car : undefined;
      if (!race.spectating && !celebrating && !fall && !reduced && (active || race.phase === 'paused')
        && wearer) {
        const mode = wearer instanceof Motorcycle ? 'motorcycle' : 'longboard';
        const choices = settings.helmetSmoke[mode];
        if (choices.left.enabled || choices.right.enabled) {
          smoke = this.helmetSmoke ??= {};
          for (const side of smokeSides) {
            if (!choices[side].enabled) { smoke[side] = undefined; continue; }
            const jet = smoke[side] ??= { point: new THREE.Vector3(), color: new THREE.Color(), outward: new THREE.Vector3() };
            wearer.helmetSmokePoint(jet.point, jet.outward, side === 'left' ? -1 : 1);
            jet.color.set(choices[side].color);
          }
        }
      }
      this.dust?.update(race, pose, frame, this.rearLeft, this.rearRight, this.camera, active ? dt : 0, settings.quality === 'low',
        this.weather, this.scenery.free?.sampleGround, this.shadows?.direction, this.scenery.free ? this.sceneryRoot.position : undefined, smoke, reduced,
        this.skidMarks instanceof LongboardMarks ? this.skidMarks.brakeContacts : undefined);
    }
    if (flying && active && !reduced && settings.quality !== 'low' && settings.camera === 0) {
      if (!this.vapor) {
        this.vapor = new WingVapor(getAirframe(race.vehicleId)); this.scene.add(this.vapor.mesh);
      }
      this.vapor.update(pose, this.car.group.matrixWorld, this.camera.position, this.sprintView.intensity);
    } else this.vapor?.reset();
    const shadow = this.sun?.castShadow ? this.shadows.follow(this.camera) : undefined;
    let frustum = this.scenery.chunks?.update(this.camera, (this.scene.fog as THREE.Fog).far, shadow);
    // Free roam and indoor venues have no spatial chunks to supply the camera frustum.
    if (!frustum && (this.scenery.grass || ((this.rivals || this.ghost) && !menu && !race.isFlying))) {
      const view = this.fallbackView ??= { projection: new THREE.Matrix4(), frustum: new THREE.Frustum() };
      this.camera.updateWorldMatrix(true, false);
      frustum = view.frustum.setFromProjectionMatrix(view.projection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    }
    this.scenery.grass?.(this.camera.position.x - offsetX, this.camera.position.z - offsetZ, settings.quality === 'low', frustum);
    this.rivals?.update(race, pose.rivals, active ? dt : 0, reduced, frustum, pose.elapsed, this.camera.position, debris, shadow);
    debris?.draw(active ? dt : 0);
    if (!menu && race.damage.hasEngineDamage) {
      if (!this.engineEffects) {
        this.engineEffects = new EngineEffects();
        this.scene.add(this.engineEffects.group);
      }
      const effects = this.engineEffects;
      effects.begin(this.track,race.elapsed+finishTime,this.camera,settings.quality === 'low',reduced,offsetX,offsetZ);
      effects.emit(this.car.group,race.vehicle,race.damage.engine('player'),pose.speed,pose.airborne,roadReference);
      this.rivals?.group.children.forEach((root,i) => {
        const rival = race.opponents.cars[i], car = pose.rivals[i];
        if (rival && car) effects.emit(root,rival.vehicle,race.damage.engine(rival.id),car.speed,car.airborne,
          race.isMini ? rival.distance : undefined);
      });
      effects.end();
    } else if (this.engineEffects?.group.visible) this.engineEffects.reset();
    this.ghost?.update(race, pose.elapsed, pose.position, reduced, frustum, this.camera.position);
    if (!reduced && (race.phase === 'racing' || race.phase === 'paused') && race.scrapes.size) {
      if (!this.contactSparks) {
        this.contactSparks = new ContactSparks(race.opponents.cars.length + 1);
        this.scene.add(this.contactSparks);
      }
      this.contactSparks.update(race, pose.elapsed, this.camera.position, settings.quality === 'low');
    } else if (this.contactSparks) this.contactSparks.visible = false;
    if (shadow) {
      bindVehicleShadows(this.car.group);
      if (this.rivals?.group.visible) {
        for (const car of this.rivals.group.children) bindVehicleShadows(car);
      }
      if (this.oncoming) bindVehicleShadows(this.oncoming.group);
    }
    try {
      if (comic) {
        this.comic ??= new DownhillComic();
        this.comic.bindRiders(this.car.group, this.rivals?.group);
        this.comic.render(this.renderer, this.scene, this.camera, settings.quality === 'low', style, this.weather, this.wind);
      } else {
        this.comic?.dispose();
        this.comic = undefined;
        this.renderer.render(this.scene, this.camera);
      }
    } finally {
      this.engineEffects?.finish.restore();
    }
    this.flightCue.update(this.camera, pose, race);
  }

  dispose() {
    this.debris?.dispose();
    this.engineEffects?.dispose();
    restoreBody(this.car.group);
    this.rivals?.group.children.forEach(restoreBody);
    this.closeShowroom(); this.comic?.dispose(); this.sun.dispose(); this.scene.environment?.dispose(); disposeObject(this.scene); this.renderer.dispose();
  }
}
