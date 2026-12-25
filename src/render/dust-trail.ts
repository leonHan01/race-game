import { GRAVITY } from '../simulation/vertical-motion';
import { crossSlideStrength } from '../simulation/longboard-motion';
import { trailWear } from '../simulation/trail-wear';
import { marshMud } from '../simulation/mud-flats';
import { creekDepth } from '../simulation/free-roam';
import * as THREE from 'three';
import { landscapeFor } from '../content/landscapes';
import type { VehiclePose } from '../presentation';
import { smokeSides, type SmokeSide, type Weather } from '../settings';
import type { Race } from '../simulation/race';
import type { Track, TrackFrame, TrackPoint } from '../simulation/track';
import type { RiderFall } from '../simulation/downhill-traffic';
import { fallGround, fallMotion, riderFlightTime } from '../longboard-fall';
import type { freeGroundSampler } from './free-ground';
import { bindDustAtlas, dustAtlas, DustCell, SMOKE_FLAG, TYRE_FLAG } from './dust-atlas';
import { FRAGMENT_COUNT, TyreFragments, type ImpactEffect } from './tyre-fragments';
import { TyreMud } from './tyre-mud';
import { BodyMud, PANEL_FLIGHT } from './body-mud';
import { bikeGeometry, type VehicleDefinition } from '../content/vehicles';
import { AXLES, BIKE_AXLES, halfTrack } from '../content/wheel-layout';

const CAPACITY = 500 - FRAGMENT_COUNT;
// Start from the airborne mineral colour. The road contributes only a
// small local variation so gravel and stone never wash out the amber.
const SAND = new THREE.Color('#ffcd32');
const OCHRE = new THREE.Color('#ffa638');
const CLAY = new THREE.Color('#f5912a');

function powder(surface: string) {
  return surface === 'SAND' ? SAND : surface === 'CLAY' || surface === 'LOOSE DIRT' ? CLAY : OCHRE;
}
const { smoothstep } = THREE.MathUtils;

// Separate rings prevent bursts of debris from evicting the lingering veil.
// Plumes, grit, traffic and contact effects still share one atlas draw.
const CLEARANCE = .09;
const TRAFFIC = 24, CHIPS = 20, IMPACTS = 32;
const PLUMES = CAPACITY - TRAFFIC - CHIPS - IMPACTS;
const DRIFT_LIFE = 2.9;
// Reserve enough slots for both tyres, including a fractional emission each.
const DRIFT_RATE = Math.floor((PLUMES - 2) / (2 * DRIFT_LIFE));
const layers = [DustCell.plume, DustCell.sheet, DustCell.curl, DustCell.veil,
  DustCell.curl, DustCell.plume, DustCell.sheet, DustCell.veil];

function particle() {
  return {
    origin: new THREE.Vector3(), velocity: new THREE.Vector3(), tint: new THREE.Color(),
    birth: -Infinity, cell: 0, life: 1, size: 0, spread: 0, opacity: 0, angle: 0, spin: 0,
    wind: 0, aspect: 1, impact: 0, dry: false, panel: false, smokeSource: undefined as SmokeSide | 'wheel' | undefined,
    slide: 0, rollRadius: 0, rollX: 0, rollZ: 0,
  };
}

type Particle = ReturnType<typeof particle>;

// Fix the slip and wake directions at contact. Neighbouring puffs roll together
// while the thin filaments separate from the denser layer along the road.
function tyreSmoke(p: Particle, side: number, sin: number, cos: number, strength: number,
  lateral: number, pace: number, night: boolean, low: boolean, load = 1) {
  const curl = Math.sin(9 * p.birth + side);
  const seed = Math.random(), wisp = seed < .23;
  const pressure = THREE.MathUtils.clamp(load, 0, 1.45);
  const cross = THREE.MathUtils.clamp(lateral * .42, -2.7, 2.7)
    + side * (1.2 + strength * (wisp ? 2.8 : 1.25) + .55 * curl);
  const back = .6 + pace * (1.8 + seed);
  p.smokeSource = 'wheel';
  p.dry = false;
  p.impact = p.slide = 0;
  p.cell = TYRE_FLAG | (wisp ? DustCell.veil : seed > .6 ? DustCell.curl : DustCell.plume);
  p.tint.setScalar(night ? .52 : 1);
  p.origin.y += .085;
  p.velocity.set(back*sin + cross*cos, wisp ? .85 + strength : .25 + .4*seed, back*cos - cross*sin);
  p.wind = (wisp ? .53 : .18) * (1 + .25 * curl);
  p.angle = (seed - .5) * .58;
  p.spin = side * (wisp ? -1.4 : .68 + .42 * curl);
  p.rollRadius = (.12 + .32 * strength) * (.78 + .38 * seed) * (wisp ? .65 : 1);
  p.rollX = side * cos;
  p.rollZ = -side * sin;
  p.life = .82 + .44 * strength + .1 * curl + (wisp ? .14 : 0);
  p.size = (low ? 1.08 : .72) + .36 * pace + .28 * strength;
  p.spread = (2.15 + 1.9 * strength + .45 * curl) * (wisp ? 1.25 : 1);
  p.aspect = wisp ? .66 : .38;
  p.opacity = Math.min(1, (.22 + .75 * strength) * Math.sqrt(pressure) * (wisp ? .59 : .94));
}

// Fine airborne grit breaks up at contact. Larger, independently rotating
// stones and clods are emitted by TyreFragments from the same tyre path.
function eject(p: Particle, cell: number, rise: number, size: number, clearance = CLEARANCE) {
  p.cell = cell;
  p.velocity.y = rise;
  p.impact = (rise + Math.sqrt(rise*rise + 2 * GRAVITY * clearance)) / GRAVITY;
  p.life = p.impact + (cell === DustCell.grit ? .12 : .055);
  p.size = size;
  p.spread = size * (cell === DustCell.clump ? .25 : 1.4);
  p.aspect = .7 + .32 * Math.random();
  p.spin *= 4;
  p.opacity = .95;
}

// Store the outward axis at birth so countersteering never turns old dust.
// Smaller curls fill gaps without stacking a full-size quad for each puff.
function rollDust(p: Particle, strength: number, lift: number, scale: number, x: number, z: number) {
  const sheet = p.cell === DustCell.sheet, veil = p.cell === DustCell.veil;
  const secondary = p.cell === DustCell.curl;
  p.opacity = Math.min(1, p.opacity * (1 + strength * (veil ? .42 : .32)));
  p.life += p.slide * (sheet ? .28 : veil ? DRIFT_LIFE - p.life : .68 + .16*lift);
  p.size *= 1 + strength * (secondary ? -.25 : sheet ? .18 : .36);
  p.spread *= 1 + strength * (secondary ? -.42 : veil ? .22 : .09);
  if (!sheet) {
    p.rollRadius = strength * (.47 + .39*lift) * scale * (veil ? .65 : 1);
    p.rollX = x;
    p.rollZ = z;
    p.spin *= 1 + .51*strength;
  }
}

function wheel(phase: number) {
  return { previous: new THREE.Vector3(), connected: false, fraction: phase, fragments: 0, phase, sequence: 0 };
}

export interface HelmetSmoke {
  point: THREE.Vector3;
  color: THREE.Color;
  outward: THREE.Vector3;
}
export type HelmetPlumes = Partial<Record<SmokeSide, HelmetSmoke>>;

function plumeSource() {
  return { previous: new THREE.Vector3(), connected: false, fraction: 0, sequence: 0 };
}

/** One camera-facing batch shared by both rear contacts and the rider. */
export class DustTrail {
  readonly bodyMud = new BodyMud();
  readonly fragments: TyreFragments;
  private readonly tyres = Array.from({ length: 6 }, () => new TyreMud());
  private prepared = false;
  private bodyMatrix = new THREE.Matrix4();
  get carryingMud() { return this.tyres.some(tyre => tyre.dirty); }

  prepareTyres(wheels: readonly THREE.Object3D[], radius: number, root: THREE.Object3D, vehicle: VehicleDefinition) {
    if (this.prepared) return;
    this.prepared = wheels.every((wheel, i) => this.tyres[i].bind(wheel, radius));
    if (this.prepared) {
      this.bodyMatrix = root.matrixWorld;
      this.bodyMud.bind(root, vehicle);
    }
  }
  private readonly wheels = [wheel(0.5), wheel(0)];
  // Keep the dragging shoe separate so its trail never bridges to a wheel.
  private readonly boardSources = Array.from({ length: 5 }, plumeSource);
  private readonly plumeSources = { left: plumeSource(), right: plumeSource() };
  private readonly particles = Array.from({ length: CAPACITY }, particle);
  private readonly cells = new THREE.InstancedBufferAttribute(new Uint8Array(CAPACITY), 1).setUsage(THREE.DynamicDrawUsage);
  private readonly ages = new THREE.InstancedBufferAttribute(new Int8Array(CAPACITY), 1, true).setUsage(THREE.DynamicDrawUsage);
  private readonly traffic = new Float32Array(5);
  private readonly light = new THREE.Vector3();
  private readonly colors = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly spinAxis = new THREE.Vector3(0, 0, 1);
  private readonly matrix = new THREE.Matrix4();
  private readonly direction = new THREE.Vector3();
  private readonly cameraRight = new THREE.Vector3();
  private readonly cameraUp = new THREE.Vector3();
  private readonly delta = new THREE.Vector3();
  private readonly groundTint = new THREE.Color();
  private time = 0;
  private tailUntil = 0;
  private cursor = 0;
  private oldest = 0;
  private chips = 0;
  private impacts = 0;
  private rivals = 0;
  private weather?: Weather;
  readonly mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 5, 5), new THREE.MeshBasicMaterial({
    map: dustAtlas(), vertexColors: true, transparent: true, depthWrite: false,
  }), CAPACITY);

  constructor() {
    this.fragments = new TyreFragments(this.impactDust);
    this.mesh.name = 'tyre-dust';
    this.mesh.geometry.setAttribute('color', this.colors);
    this.mesh.geometry.setAttribute('dustCell', this.cells);
    this.mesh.geometry.setAttribute('dustAge', this.ages);
    this.mesh.material.onBeforeCompile = bindDustAtlas;
    this.mesh.material.addEventListener('dispose', () => this.bodyMud.map.dispose());
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.reset();
  }

  reset(keepBody = false) {
    if (!keepBody) this.bodyMud.reset();
    this.fragments.reset();
    this.prepared = false;
    for (const tyre of this.tyres) tyre.reset();
    this.time = this.tailUntil = 0;
    for (const source of this.boardSources) source.connected = false;
    for (const side of smokeSides) this.plumeSources[side].connected = false;
    this.cursor = this.oldest = this.chips = this.impacts = this.rivals = this.mesh.count = 0;
    // Stagger opponents so the starting grid does not emit in lockstep.
    for (let i = 0; i < this.traffic.length; i++) this.traffic[i] = i / this.traffic.length;
    this.mesh.visible = false;
    for (const p of this.particles) p.birth = -Infinity;
    for (const w of this.wheels) { w.connected = false; w.fraction = w.phase; w.fragments = 0; w.sequence = 0; }
  }

  // The leading wheels reach wet patches separately, sometimes with only
  // one wheel in the rut. The same soil samples drive the rear particle fan.
  sprayAxle(race: Race, wheel: number, x: number, z: number, speed: number, dt: number) {
    if (!dt || Math.abs(speed) <= .6) return;
    const mud = race.isMarsh ? marshMud(x, z) : race.isPass ? trailWear(x, z, true) : 0;
    if (mud <= .15 && (race.isPass || race.isMarsh || Math.abs(speed) <= 3 ||
      landscapeFor(race.track.definition, 'auto') === 'desert' && race.track.definition.surfaceCode === 'LOOSE DIRT')) return;
    const rate = mud > .15 ? 2 + 4*mud : 1.25;
    this.bodyMud.splash(wheel, dt*rate*Math.min(1, Math.abs(speed)/15), true, speed < 0);
  }

  // Called at the interpolated wheel centres before this frame's new deposits.
  // Reuse the impact ring: secondary droplets cannot seed another splash.
  pressTyre(wheel: number, point: THREE.Vector3, width: number, load: number, slip: number, dt: number, low: boolean,
    angle = 0, radius = .46, reverse = false) {
    if (!dt) return;
    const hit = this.fragments.stains.press(wheel, point.x, point.z, width, load, slip, this.time + dt, dt);
    const tyre = this.tyres[wheel];
    tyre.roll(point.x, point.z, angle, dt, load > .01, hit, low);
    if (tyre.print > .055) {
      const back = tyre.travel * tyre.printLag;
      this.fragments.stains.print(point.x - back*tyre.dx, point.z - back*tyre.dz, tyre.dx, tyre.dz,
        width, tyre.print * Math.min(1, load), tyre.load.z > .5, this.time + dt*(1-tyre.printLag));
    }
    if (tyre.fling > (low ? .36 : .14)) {
      this.bodyMud.splash(wheel, tyre.fling * .56, tyre.load.z > .5, reverse);
      // Peel away at the rising side of the tyre, above the contact patch.
      const back = tyre.travel * tyre.flingLag + radius*.96;
      const x = point.x - back*tyre.dx, z = point.z - back*tyre.dz;
      const edge = (wheel % 2 ? -1 : 1) * width*.34;
      const p = this.nextImpact();
      const ground = this.fragments.ground(x, z);
      const height = Math.max(radius*.76, point.y - ground - radius*.24);
      p.birth = this.time + dt*(1-tyre.flingLag);
      p.origin.set(x + tyre.dz*edge, ground + height, z - tyre.dx*edge);
      const kick = .8 + 2.6*tyre.fling;
      p.velocity.set(-tyre.dx*kick + tyre.dz*edge*7, 0, -tyre.dz*kick - tyre.dx*edge*7);
      p.dry = false;
      p.angle = Math.random()*Math.PI;
      p.spin = (Math.random() - .5)*4;
      p.tint.set(tyre.load.z > .5 ? '#693e26' : '#ac6932').multiplyScalar(this.weather?.night ? .31 : 1);
      eject(p, DustCell.spatter, .46 + 1.42*tyre.fling, .14 + .26*tyre.fling, height);
      p.opacity = .44 + .48*tyre.fling;
    }
    if (!hit || hit.energy <= .035) return;
    const { energy, dx, dz, wet } = hit;
    this.bodyMud.splash(wheel, energy * .43, wet, reverse);
    const count = low || energy < .28 ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const p = this.nextImpact();
      const side = (i + wheel) % 2 ? -1 : 1;
      const across = side * (.65 + (1.7 + Math.random())*energy);
      const back = .32 + energy*(.7 + 2.1*slip);
      const edge = side * width * .36;
      p.birth = this.time + dt - hit.lag;
      p.origin.set(hit.x + dz*edge, hit.y + .028, hit.z - dx*edge);
      p.velocity.set(dz*across - dx*back, 0, -dx*across - dz*back);
      p.angle = side * (.26 + .56*Math.random());
      p.spin = across;
      p.dry = false;
      p.tint.set(wet ? '#61341c' : '#ab622c').multiplyScalar(this.weather?.night ? .31 : 1);
      eject(p, DustCell.spatter, .34 + energy*(.92 + .65*Math.random()), .19 + .42*energy, .028);
      p.opacity = .48 + .48*energy;
    }
  }

  update(race: Race, pose: VehiclePose, frame: TrackFrame, left: THREE.Vector3, right: THREE.Vector3,
    camera: THREE.Camera, dt: number, low: boolean, weather?: Weather, sampleGround?: ReturnType<typeof freeGroundSampler>,
    sun?: THREE.Vector3, renderOrigin?: THREE.Vector3, helmetSmoke?: HelmetPlumes, reduced = false,
    brakeContacts?: readonly THREE.Vector3[]) {
    if (this.weather?.rain !== weather?.rain || this.weather?.night !== weather?.night) {
      this.reset(true);
      this.weather = weather;
    }

    this.time += dt;
    const stage = race.track.definition;
    const paved = stage.surfaceCode === 'WOOD' || stage.surfaceCode === 'ASPHALT' || stage.surfaceCode === 'CONCRETE';
    // Dunes and red clay share a surface code. Scenery overrides don't change the road.
    const duneRoad = stage.surfaceCode === 'LOOSE DIRT' && landscapeFor(stage, 'auto') === 'desert';
    // The interpolated pose can trail the physics position by part of a tick.
    const offsetX = renderOrigin ? -renderOrigin.x : sampleGround || race.isMountain ? race.position.x - pose.position.x : 0;
    const offsetZ = renderOrigin ? -renderOrigin.z : sampleGround || race.isMountain ? race.position.z - pose.position.z : 0;
    this.fragments.setGround(race.track, offsetX, offsetZ);
    const speed = Math.abs(pose.speed);
    const slip = race.rearWheelSlip;
    const faults = race.damage?.wheels('player');
    const pace = Math.min(1, speed / 36);
    const scale = race.isLongboard || race.isMTB ? 0.42 : race.vehicleMode === 'motorcycle' ? 0.75 : 1;
    const lateral = Math.sin(pose.driftAngle) * pose.speed * .28;
    const drift = smoothstep(speed, 4, 16) * Math.max(smoothstep(Math.abs(pose.driftAngle), .04, .53),
      race.drifting ? .7 * slip : 0);
    const carDrift = !reduced && race.vehicleMode === 'car' && (race.drifting || (slip > .15 && Math.abs(pose.driftAngle) > .08));
    const sin = Math.sin(pose.travelHeading), cos = Math.cos(pose.travelHeading);
    for (let i = 0; i < 2; i++) {
      const point = i ? right : left;
      const w = this.wheels[i];
      const lane = (point.x - frame.x) * frame.rx + (point.z - frame.z) * frame.rz;
      const shoulder = !stage.freeRoam && !stage.venue && Math.abs(lane) > stage.roadWidth / 2;
      const load = race.ride?.load[race.vehicleMode === 'motorcycle' || race.isMTB ? 1 : i + 2] ?? 1;
      const lifted = faults?.wheels[i+2]?.lost || load <= .01 || (pose.suspension && pose.suspension.travel[i + 2] <= -race.vehicle.suspension!.droop);
      const mud = race.isMarsh ? marshMud(point.x + offsetX, point.z + offsetZ)
        : race.isPass ? trailWear(point.x + offsetX, point.z + offsetZ, true) : 0;
      const muddy = mud > .15;
      const spin = muddy && race.isMarsh && race.suspension ? race.suspension.wheelSpin(i + 2, race.crawl.rearLock) : 0;
      const treadSpeed = pose.speed + spin;
      const depth = race.isPass ? creekDepth(point.x + offsetX, point.z + offsetZ) : 0;
      const wading = depth > .01;
      const wet = muddy || wading || weather?.rain;
      const smoke = !wet && paved && !shoulder;
      if (race.spectating || pose.airborne || lifted || Math.abs(treadSpeed) <= (wading || muddy ? .6 : 3) || (race.isLongboard && !shoulder)
        || (smoke && !carDrift && slip <= 0.2)) {
        w.connected = false; w.fraction = w.phase; w.fragments = 0;
        continue;
      }

      let surface = duneRoad ? 'SAND' : stage.surfaceCode;
      if (sampleGround && !muddy && !wading) {
        surface = sampleGround(point.x + offsetX, point.y, point.z + offsetZ, this.groundTint);
      } else if (!wet) {
        this.groundTint.set(smoke ? '#c2c4c5' : shoulder ? stage.theme.shoulder : stage.theme.road);
      }
      const snow = surface === 'SNOW';
      const fineDirt = surface === 'SAND' || surface === 'LOOSE DIRT';
      const grass = surface === 'GRASS';
      const loose = shoulder || fineDirt || surface === 'TRAIL';
      let density = 1;
      let opacity = 0.39 + pace * 0.23 + slip * 0.16;
      if (wet) {
        density = muddy ? 1.7 + mud + Math.abs(spin) * .35 : wading ? 2.25 : 0.85;
        if (loose) opacity *= 1.14;
      } else if (smoke) {
        density = 0.55 * slip;
        opacity *= 0.38;
      } else if (snow) {
        density = 0.8 + 0.4 * slip;
      } else if (loose) {
        density = 1.25;
        opacity = fineDirt ? 0.76 + 0.2 * pace + 0.04 * slip : opacity * 1.25;
      } else if (grass) {
        density = 0.35;
        opacity *= 0.4;
      } else if (surface === 'HARDPACK' || surface === 'CLAY') {
        density = 0.7;
        opacity *= 0.8;
      }
      const soil = (!paved || shoulder) && !snow && !grass && !wading;
      const burnRubber = carDrift && !wet && !snow && !grass && !shoulder;
      if (soil && !wet) this.groundTint.lerp(powder(surface), .95);
      const rainSoil = weather?.rain && soil && !muddy && surface !== 'SAND';
      if ((muddy || rainSoil) && dt > 0) {
        const churn = Math.min(1, Math.abs(treadSpeed)/15 + .45*slip + Math.abs(spin)*.1);
        this.bodyMud.splash(i + 2, dt*churn*(muddy ? 2 + 4*mud : 1.25), true, treadSpeed < 0);
      }
      const pressure = Math.min(1, Math.max(0, load - 1));
      // Touchdown and the exit lip of a pothole kick up a denser burst.
      // Fill gaps between tyre samples at high speed. Smaller puffs limit
      // overdraw, and low quality keeps its original emission budget.
      const extra = !low && soil && !wet ? smoothstep(speed, 36, 65) : 0;
      const slide = soil && !wet ? drift : 0;
      const baseRate = burnRubber && paved ? Math.min(DRIFT_RATE, 14 + .8 * speed + 10 * drift)
        : Math.min(42, (5 + 24 * pace + 13 * slip + 9 * pressure) * density);
      // Keep the airborne veil alive when accelerating out of a slide.
      // Use larger, overlapping lobes instead of overwriting the ring faster.
      if (slide > .1 && dt > 0) this.tailUntil = this.time + DRIFT_LIFE;
      const requested = baseRate * (1 + 2.5*extra + (w.connected ? .56*slide : 0));
      const rate = low ? baseRate * .46 : this.time < this.tailUntil ? Math.min(requested, DRIFT_RATE) : requested;
      // Cover the same area with slightly wider lobes at the reduced ring limit.
      const footprint = scale * (1 - .37*extra * (rate / requested)) * (rate < requested && !low ? 1.055 : 1);
      if (!w.connected || w.previous.distanceToSquared(point) > 100) {
        w.previous.copy(point);
        w.fragments = 0;
        if (burnRubber && dt > 0) w.fraction = 1;
      }
      // Meter individual solids separately from the smoke atlas. At maximum
      // slip both wheels together use 48 slots/s for a 1.5 s life.
      const shear = Math.max(drift, Math.min(1, Math.abs(spin) / 7));
      if (soil && shear > .04 && (!wet || muddy || rainSoil)) {
        const side = i ? 1 : -1;
        const throws = shear * (low ? 9 : 30) * (.8 + .2 * side * Math.sign(lateral));
        w.fragments += throws * dt;
        while (w.fragments >= 1) {
          w.fragments--;
          const lag = w.fragments / throws;
          const x = THREE.MathUtils.lerp(point.x, w.previous.x, lag / dt);
          const z = THREE.MathUtils.lerp(point.z, w.previous.z, lag / dt);
          const clod = !!wet || Math.random() < (surface === 'SAND' ? .06 : fineDirt || surface === 'CLAY' ? .48 : .23);
          const cross = side * (.85 + Math.random()*2.8) + THREE.MathUtils.clamp(lateral, -6, 6)*.38;
          const back = THREE.MathUtils.clamp(treadSpeed * (.025 + .046*Math.random()), -3.4, 3.4);
          // Low throws skip close to the contact, with occasional high arcs.
          const lift = .26 + Math.random()**2 * (.62 + shear + .45*pressure);
          if (clod && !wet && surface !== 'SAND') {
            this.bodyMud.splash(i + 2, (.04 + .08*lift) * (low ? 3 : 1), false, treadSpeed < 0);
          }
          this.fragments.emit(this.time - lag, x, z, sin*back + cos*cross, cos*back - sin*cross,
            lift, scale, clod, !!wet);
        }
      } else w.fragments = 0;
      w.fraction += dt * rate;
      while (w.fraction >= 1) {
        w.fraction--;
        const p = this.particles[this.cursor++ % PLUMES];
        const n = w.sequence++;
        // Backdate each puff to its own point along the wheel path, even on slow frames.
        const lag = w.fraction / rate;
        p.birth = this.time - lag;
        p.origin.lerpVectors(point, w.previous, lag / dt);
        const side = i ? 1 : -1;
        // On loose roads keep the sheets and veils of dust in the same particle budget.
        if (burnRubber && (paved || n % 2 === 0)) {
          tyreSmoke(p, side, sin, cos, drift, lateral, pace, !!weather?.night, low, load);
          continue;
        }
        p.smokeSource = undefined;
        p.dry = soil && !wet;
        p.slide = slide;
        p.rollRadius = 0;
        p.cell = layers[(n + (p.dry ? i * 4 : 0)) % layers.length];
        p.impact = p.wind = 0;
        p.aspect = .86;
        const ground = p.origin.y;
        p.origin.y += 0.25 * scale;
        const spray = lateral + side * (1.15 + 3.2 * slip + Math.random() * 1.4);
        const kick = pose.speed * (0.06 + Math.random() * 0.07) + spin * .43;
        const lift = Math.random();
        const rise = (1.1 + lift * 2.4 + 1.5 * slip) * (snow ? 0.6 : 1) * scale;
        p.velocity.set(sin * kick + cos * spray, rise, cos * kick - sin * spray);
        p.angle = (Math.random() - .5) * 2.4;
        p.spin = side * (0.35 + Math.random() * 0.9);
        p.life = smoke ? 0.72 : snow ? 0.7 + 0.4 * lift : 1.05 + 0.5 * lift + 0.2 * slip;
        p.size = (1.08 + 0.8 * pace + Math.random() * 0.5 + 0.65 * slip) * footprint;
        p.spread = (3 + lift * 1.9 + slip * 1.7) * (smoke ? 0.55 : 1) * footprint;
        p.opacity = opacity;
        if (muddy || (rainSoil && n % 3 === 1)) {
          const churn = Math.min(1, .16 + .8*pace + Math.abs(spin)*.09 + slip*.32);
          const clump = muddy && n % 3 !== 1;
          p.origin.y = ground + CLEARANCE;
          p.velocity.multiplyScalar(.48 + .65*churn);
          eject(p, clump ? DustCell.clump : DustCell.spatter, .58 + churn*(1.35 + 2.35*lift),
            (clump ? .27 + .3*mud : .48) * scale);
          p.tint.set(muddy ? '#794932' : '#513d31').multiplyScalar(1.48 - .62*mud + .45*lift);
          if (rainSoil) p.opacity = .42;
        } else if (wading) {
          p.origin.y += depth - .19;
          p.velocity.multiplyScalar(.38 + .93 * pace);
          p.life = .35 + .22 * lift; p.size *= .41; p.spread *= .38;
          p.cell = n % 2 ? DustCell.spray : DustCell.curl;
          p.opacity = Math.min(1, opacity * 1.35); p.tint.set('#c2f2f1');
        } else if (wet) {
          p.life = 0.35 + 0.2 * lift;
          p.size *= 0.55; p.spread *= 0.45; p.opacity *= 0.56;
          p.cell = n % 3 === 2 ? DustCell.spray : DustCell.veil;
          p.tint.set('#bacee0');
        } else {
          p.tint.copy(this.groundTint);
          p.tint.multiplyScalar((p.dry ? .87 : smoke || snow ? 1 : 1.26) + Math.random() * .26);
          if (soil) {
            // A compressed sheet peels off the tyre, rolling into broader
            // lobes. Only the finest fraction is carried away by the wind.
            const sheet = p.cell === DustCell.sheet, veil = p.cell === DustCell.veil;
            p.origin.y -= (sheet ? .14 : .055) * scale;
            p.size *= sheet ? 1.16 : veil ? 1.07 : .78;
            p.spread *= (fineDirt ? 1.18 : 1) * (sheet ? .67 : 1);
            p.aspect = sheet ? .21 : veil ? .61 : .73 + .28*lift;
            // Shear the lower layer outward along the tyre fan. The finer
            // fraction rises closer to the centre of the wake.
            const fan = spray * (sheet ? .52 : veil ? -.36 : .08);
            p.velocity.x += cos * fan;
            p.velocity.z -= sin * fan;
            p.velocity.y *= (sheet ? .26 : veil ? 1.2 : .87) * (.6 + .5*pace + .3*pressure);
            p.angle *= sheet ? .09 : .72;
            p.spin *= sheet ? .11 : .77;
            p.life = sheet ? .79 + .2*lift : veil ? 1.65 + .1*slip : p.life;
            p.wind = stage.venue ? 0 : (veil ? 1.55 : sheet ? .16 : .64) * (1 + .35*Math.sin(this.time*1.7));
            // The heaviest sand stays orange near the tread. Smaller grains
            // scatter more yellow light as they rise out of the wake.
            if (sheet) p.tint.multiplyScalar(.75);
            if (veil) {
              p.tint.lerp(SAND, .44);
              p.opacity *= .72;
            }
            if (slide) {
              const strength = slide * (low ? .76 : 1) * (1 + .16 * side * Math.sign(lateral));
              rollDust(p, strength, lift, scale, side * cos, -side * sin);
            }
            if (!low && (n % 5 === 4 || (pressure > .65 && n % 2 === 1))) {
              const grit = this.particles[PLUMES + this.chips++ % CHIPS];
              grit.birth = p.birth;
              grit.origin.copy(p.origin);
              grit.origin.y = ground + CLEARANCE;
              grit.velocity.copy(p.velocity).multiplyScalar(1.25 + .45*lift);
              grit.angle = p.angle;
              grit.spin = side * (1 + lift);
              grit.tint.copy(this.groundTint).multiplyScalar((.45 + lift*.57) * (weather?.night ? .31 : 1));
              eject(grit, DustCell.grit, .8 + lift*1.65 + slip + pressure, (.38 + .42*pace)*scale);
            }
          } else if (grass) p.life *= .55;
        }
        if (weather?.night) p.tint.multiplyScalar(0.31);
      }
      w.previous.copy(point); w.connected = true;
    }
    if (!low && !weather?.rain && !(paved && reduced) && stage.surfaceCode !== 'SNOW' && pose.rivals?.length) {
      this.trafficDust(race, pose, camera, dt, duneRoad, weather?.night ?? false, paved);
    }
    if (dt > 0 && race.isLongboard) {
      const shoe = brakeContacts?.length === 1;
      const cross = brakeContacts?.length === 4 && race.longboard.crossBraking;
      const highSpeed = smoothstep(speed, 100 / 3.6, 120 / 3.6);
      const slip = shoe ? 1 : crossSlideStrength(pose.speed, pose.driftAngle);
      const strength = slip * (cross ? 1 : highSpeed);
      for (let i = 0; i < this.boardSources.length; i++) {
        const source = this.boardSources[i];
        const shoeSource = i === 4;
        if (!brakeContacts || reduced || !strength || shoeSource !== shoe) {
          source.connected = false;
          continue;
        }
        const point = brakeContacts[shoe ? 0 : i];
        // Fan away from the travel centreline even when Switch swaps the trucks.
        const across = (point.x - pose.position.x) * cos - (point.z - pose.position.z) * sin;
        this.emitSmoke(source, point, across < 0 ? -1 : 1, dt, low, sin, cos, strength, undefined, cross ? highSpeed : 1);
      }
    }
    for (const side of smokeSides) {
      const jet = helmetSmoke?.[side];
      if (jet && dt > 0) this.emitSmoke(this.plumeSources[side], jet.point, side === 'left' ? -1 : 1, dt, low, sin, cos, 1, jet);
      else if (!jet && this.plumeSources[side].connected) {
        this.plumeSources[side].connected = false;
        for (const p of this.particles) if (p.smokeSource === side) p.birth = -Infinity;
      }
    }
    this.fragments.draw(this.time, camera, low);
    this.bodyMud.update(dt, low, this.prepared ? this.panelSpray : undefined);
    let mist = 0;
    if (race.downhillTraffic && race.phase !== 'menu' && !reduced) {
      const fall = race.downhillTraffic.fall;
      if (!race.spectating && fall?.cause === 'car') {
        mist = this.drawBloodMist(0, fall, pose.elapsed, pose, race.track, camera, low);
      }
      for (const rival of race.opponents.cars) {
        if (!rival.active || rival.fall?.cause !== 'car' || camera.position.distanceToSquared(rival.position) > 80 ** 2) continue;
        mist = this.drawBloodMist(mist, rival.fall, pose.elapsed, rival, race.track, camera, true);
      }
    }
    if (mist || this.mesh.visible || this.cursor || this.rivals || this.chips || this.impacts) this.draw(camera, sun, mist);
  }

  // Sample both bursts directly from the race clock so a skipped frame cannot
  // miss touchdown, and the mist stays at the impact site as the rider slides.
  private drawBloodMist(count: number, fall: RiderFall, elapsed: number, rider: { position: TrackPoint; distance: number },
    track: Track, camera: THREE.Camera, low: boolean) {
    const time = elapsed - fall.startedAt;
    const flight = riderFlightTime(fall);
    const landing = time >= flight;
    const age = landing ? time - flight : time;
    const life = landing ? .52 : .88;
    if (age < 0 || age >= life) return count;
    const frame = track.sample(rider.distance);
    const origin = this.delta.copy(rider.position);
    if (landing) {
      const { reach, side } = fallMotion(fall, fall.startedAt + flight, 'rider', false);
      const along = reach / Math.hypot(1, track.grade(rider.distance));
      origin.x += frame.tx * along + frame.rx * side;
      origin.z += frame.tz * along + frame.rz * side;
      fallGround(track, origin, 1.3);
    }
    origin.y += landing ? .23 : 1.1;
    const strength = (.65 + .35 * fall.severity) * (landing ? .72 : 1);
    const total = low ? 9 : 18;
    for (let i = 0; i < total && count < CAPACITY; i++) {
      const spray = i % 3 === 2;
      const seed = (i * .618034 + .21) % 1;
      const t = age / (life * (.7 + .3 * seed));
      if (t >= 1) continue;
      const angle = i * 2.39996;
      const drift = age / (1 + age * (spray ? .7 : 3.2));
      const across = fall.side * Math.cos(angle) * (.12 + strength * drift * (spray ? 6 : 4.8));
      const along = strength * drift * (1.6 + 4 * seed + 2 * Math.sin(angle));
      const rise = spray ? age * (2 + 3 * seed - .5 * GRAVITY * age) : drift * (.6 + 4.5 * seed);
      this.position.set(origin.x + frame.rx * across + frame.tx * along, origin.y + strength * rise,
        origin.z + frame.rz * across + frame.tz * along);
      const size = strength * (.55 + .38 * seed + (spray ? 1.35 : 1.9) * t);
      this.scale.set(size, size * (landing ? .68 : 1), 1);
      this.rotation.setFromAxisAngle(this.spinAxis, angle + age * (seed - .5) * 6).premultiply(camera.quaternion);
      this.mesh.setMatrixAt(count, this.matrix.compose(this.position, this.rotation, this.scale));
      this.cells.setX(count, spray ? DustCell.spatter : layers[i % layers.length] | SMOKE_FLAG);
      this.ages.setX(count, spray ? 0 : (i % 2 ? -1 : 1) * (.01 + .99 * t));
      const opacity = (spray ? .98 : low ? .68 : .48) * (1 - smoothstep(t, .12, 1));
      this.colors.setXYZW(count++, .29 + .59 * seed, .002, .012 + .01 * seed, opacity);
    }
    return count;
  }

  // Use the existing cloud atlas and instance buffer. Interpolate in world space
  // so a turn changes new smoke without dragging the old trail around the rider.
  private emitSmoke(source: ReturnType<typeof plumeSource>, point: THREE.Vector3, sign: number,
    dt: number, low: boolean, sin: number, cos: number, strength: number, jet?: HelmetSmoke, density = 0) {
    let distance = point.distanceTo(source.previous);
    if (!source.connected || distance > 2 + 120 * dt) {
      source.previous.copy(point);
      distance = 0;
      source.fraction = 1;
      source.sequence = 0;
      source.connected = true;
    }
    // Keep a continuous core between frames, with lighter wisps peeling away.
    const amount = jet ? Math.min(40, (dt * 18 + distance * 4.5) * (low ? .62 : 1))
      : Math.min(12, (dt * 16 + distance * 1.9) * (.45 + .55 * strength) * (low ? .48 : 1));
    source.fraction += amount;
    while (source.fraction >= 1) {
      source.fraction--;
      const lag = source.fraction / amount;
      const p = this.particles[this.cursor++ % PLUMES];
      p.smokeSource = jet ? (sign < 0 ? 'left' : 'right') : 'wheel';
      p.dry = false;
      p.impact = p.slide = p.rollRadius = 0;
      p.origin.lerpVectors(point, source.previous, lag);
      p.birth = this.time - lag * dt;
      p.life = jet ? Math.min(1.1, 17 * dt / (distance + dt)) : Math.min(1.12, 14 * dt / (distance + dt));
      const phase = 13 * p.birth + sign * .9;
      const curl = Math.sin(phase);
      const n = source.sequence++;
      const wisp = n % 4 === 3;
      p.cell = wisp ? DustCell.veil : n % 2 ? DustCell.curl : DustCell.plume;
      p.angle = phase * .37 + n * 2.4;
      p.spin = sign * (wisp ? -2.8 : 1.9 + curl);
      p.wind = .26;
      if (!jet) {
        // Dense at the contact patch, widening low and outwards clear of the rider.
        const spread = sign * (1.7 + strength * (wisp ? 4.2 : 2.6) + .7 * curl);
        p.origin.y += .045;
        p.tint.setScalar(1);
        p.velocity.set(sin + spread*cos, (wisp ? 1.25 : .45) + .38*density, cos - spread*sin);
        p.size = (low ? .37 : .28) + .22*density;
        p.spread = (.78 + 1.66 * strength + .56*density) * (wisp ? 1.2 : 1);
        p.aspect = wisp ? .85 : .68;
        p.opacity = strength * (low ? 1 : .83 + .17*density) * (wisp ? .68 + .16*density : 1);
        continue;
      }
      p.tint.copy(jet.color);
      const across = .55 * curl;
      p.velocity.set(1.7*sin + across*cos, (wisp ? .9 : .42) + .25*Math.cos(phase), 1.7*cos - across*sin)
        .addScaledVector(jet.outward, wisp ? 2.9 : 2.05);
      // Keep the two mouth vents distinct before the smoke expands into the wake.
      p.size = low ? .14 : .12;
      p.spread = (wisp ? 2.32 : 1.8) + .22*curl;
      p.aspect = wisp ? .68 : .92;
      p.opacity = (low ? .86 : .73) * (wisp ? .55 : 1);
    }
    source.previous.copy(point);
  }

  private nextImpact() {
    const p = this.particles[CAPACITY - IMPACTS + this.impacts++ % IMPACTS];
    p.panel = false;
    return p;
  }

  private readonly panelSpray = (from: THREE.Vector3, to: THREE.Vector3, strength: number, wet: boolean) => {
    const p = this.nextImpact();
    p.birth = this.time;
    p.panel = true;
    p.origin.copy(from);
    p.velocity.subVectors(to, from).divideScalar(PANEL_FLIGHT);
    p.velocity.y += .5 * GRAVITY * PANEL_FLIGHT;
    p.cell = DustCell.spatter;
    p.life = p.impact = PANEL_FLIGHT;
    p.dry = false;
    p.size = .13 + .14*strength;
    p.spread = .18 + .28*strength;
    p.aspect = .78;
    p.angle = Math.sign(from.x)*.54;
    p.spin = p.angle*5;
    p.opacity = .53 + .4*strength;
    p.tint.set(wet ? '#694129' : '#a9612e').multiplyScalar(this.weather?.night ? .31 : 1);
  };

  // Contact sprites never create more contacts. The physics callback supplies
  // the exact point and age, even when two bounces fall in the same frame.
  private readonly impactDust: ImpactEffect = (piece, speed, lag) => {
    const { motion: m, wet, clod, low, axis } = piece;
    const strength = Math.min(1, speed * .52);
    const scale = Math.min(1.3, .45 + m.radius * 14);
    const birth = this.time - lag;
    const light = this.weather?.night ? .31 : 1;
    const life = .18 + .26*strength;
    if (lag < life) {
      const p = this.nextImpact();
      p.birth = birth;
      p.origin.set(m.x, m.y + .025, m.z);
      const carry = Math.min(.92, m.speed * .24);
      p.velocity.set(-axis.z * carry, .12 + .56*strength, axis.x * carry);
      p.cell = DustCell.curl;
      p.dry = true;
      p.impact = 0;
      p.angle = (Math.random() - .5) * .55;
      p.spin = (Math.random() < .5 ? -1 : 1) * (1.1 + strength);
      p.tint.copy(OCHRE).lerp(SAND, .25 + .44*Math.random()).multiplyScalar(light);
      p.opacity = (.28 + .59*strength) * (wet ? .52 : 1);
      p.size = (.10 + .14*strength) * scale;
      p.spread = (.24 + .56*strength) * scale;
      p.aspect = .42 + .23*strength;
      p.life = life;
    }
    if (!clod || lag > .34) return;
    // Two diverging fans inherit the parent direction. Heavier crumbs stay
    // closer to the centre, while fine flecks fan out at lower angles.
    const side = Math.random() < .5 ? -1 : 1;
    for (let i = 0; i < (low ? 1 : 2); i++) {
      const p = this.nextImpact();
      const across = (i ? -side : side) * (.45 + .8*strength + .42*Math.random());
      const along = .18 + m.speed * .43 + Math.random() * .45;
      p.birth = birth;
      p.origin.set(m.x, m.y + .02, m.z);
      p.velocity.set(-axis.z*along + axis.x*across, 0, axis.x*along + axis.z*across);
      p.angle = Math.random() * Math.PI;
      p.spin = across * 1.7;
      p.dry = false;
      p.tint.copy(piece.tint).multiplyScalar(light * (i ? 1.48 : 1.12));
      const rise = (.42 + .78*strength + .18*Math.random()) * (i ? .68 : 1);
      eject(p, i ? DustCell.spatter : DustCell.clump, rise, (i ? .29 : .22) * scale, .02);
    }
  };

  // Distant racers need only a faint wake. Alternate the two rear contacts
  // and keep these in a small ring independent of the player's emission rate.
  private trafficDust(race: Race, pose: VehiclePose, camera: THREE.Camera, dt: number, sand: boolean, night: boolean, paved: boolean) {
    if (!dt) return;
    for (let i = 0; i < Math.min(pose.rivals.length, this.traffic.length); i++) {
      const car = pose.rivals[i], rival = race.opponents.cars[i];
      if (paved && (!car.drifting || rival.vehicle.mode !== 'car')) continue;
      if (!rival.active || car.airborne || car.speed < 6 || this.delta.copy(car.position).distanceToSquared(camera.position) > 70*70) continue;
      const phase = this.traffic[i];
      this.traffic[i] = (phase + dt * Math.min(5, car.speed*.19)) % 2;
      if (Math.floor(phase) === Math.floor(this.traffic[i])) continue;
      const side = phase < 1 ? -1 : 1;
      const vehicle = rival.vehicle, bike = vehicle.mode === 'motorcycle' || vehicle.mode === 'bicycle';
      if (rival.ride && rival.ride.load[bike ? 1 : side < 0 ? 2 : 3] <= .01) continue;
      const yaw = car.heading + car.driftAngle, c = Math.cos(yaw), s = Math.sin(yaw);
      const arm = bike ? 0 : halfTrack(vehicle) * vehicle.scale[0] * side;
      const reach = vehicle.mode === 'bicycle' ? bikeGeometry(vehicle).halfBase : (bike ? BIKE_AXLES : AXLES)[1] * vehicle.scale[2];
      const p = this.particles[PLUMES + CHIPS + this.rivals++ % TRAFFIC];
      p.origin.set(car.position.x + arm*c + reach*s, car.position.y, car.position.z - arm*s + reach*c);
      p.birth = this.time;
      if (paved) {
        tyreSmoke(p, side, Math.sin(car.heading), Math.cos(car.heading), smoothstep(Math.abs(car.driftAngle), .04, .48),
          Math.sin(car.driftAngle) * car.speed * .28, Math.min(1, car.speed / 36), night, false, rival.ride?.load[side < 0 ? 2 : 3]);
        continue;
      }
      p.origin.y += .23;
      p.smokeSource = undefined;
      p.velocity.set(1.6*side*c + 2*s, 1.4 + Math.random(), 2*c - 1.6*side*s);
      p.dry = true;
      p.tint.copy(sand ? SAND : powder(race.track.definition.surfaceCode)).multiplyScalar(night ? .28 : .94);
      p.life = .92;
      p.angle = Math.random() - .5;
      p.spin = side;
      p.cell = side < 0 ? DustCell.plume : DustCell.curl;
      p.wind = race.track.definition.venue ? 0 : .52;
      p.size = vehicle.mode === 'bicycle' ? .48 : bike ? .82 : 1.45;
      p.spread = car.drifting ? 3.9 : 2.65;
      p.aspect = .7;
      p.opacity = (sand ? .46 : .32) * Math.min(1, car.speed/22);
      p.slide = car.drifting ? .7 * smoothstep(Math.abs(car.driftAngle), .04, .48) : 0;
      p.rollRadius = 0;
      if (p.slide) rollDust(p, p.slide, .5, bike ? .75 : 1, side*c, -side*s);
    }
  }

  private draw(camera: THREE.Camera, sun: THREE.Vector3 | undefined, count: number) {
    this.direction.set(0, 0, -1).applyQuaternion(camera.quaternion);
    this.cameraRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.cameraUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const projection = camera.projectionMatrix.elements;
    const position = this.position;
    const backlight = sun && !this.weather?.night ? Math.max(0, this.direction.dot(this.light.copy(sun).normalize())) ** 4 : 0;
    let alive = false;
    // Draw traffic first, then the oldest dust, then nearby fragments.
    // Ring order keeps fresh, dark material visible through the pale veil.
    this.oldest = Math.max(this.oldest, this.cursor - PLUMES);
    while (this.oldest < this.cursor) {
      const first = this.particles[this.oldest % PLUMES];
      if (this.time - first.birth < first.life) break;
      this.oldest++;
    }
    const plumes = this.cursor - this.oldest;
    const traffic = Math.min(TRAFFIC, this.rivals), chips = Math.min(CHIPS, this.chips);
    const impacts = Math.min(IMPACTS, this.impacts), impactStart = plumes + chips;
    let liveImpacts = false;
    for (let n = -traffic; n < impactStart + impacts; n++) {
      const index = n < 0 ? PLUMES + CHIPS + traffic + n
        : n < plumes ? (this.oldest + n) % PLUMES
        : n < impactStart ? PLUMES + n - plumes
        : CAPACITY - IMPACTS + (this.impacts - impacts + n - impactStart) % IMPACTS;
      const p = this.particles[index];
      const age = this.time - p.birth;
      if (age >= p.life) continue;
      alive = true;
      const contact = n >= impactStart;
      if (contact) liveImpacts = true;
      if (count >= CAPACITY) continue;
      const t = age / p.life;
      const tyre = (p.cell & TYRE_FLAG) !== 0;
      if (p.panel) {
        position.copy(p.origin).addScaledVector(p.velocity, age);
        position.y -= .5 * GRAVITY * age*age;
        position.applyMatrix4(this.bodyMatrix);
      } else if (p.impact) {
        const flight = Math.min(age, p.impact);
        position.copy(p.origin).addScaledVector(p.velocity, flight / (1 + flight*.64));
        position.y = p.origin.y + flight * (p.velocity.y - GRAVITY * flight * .5);
      } else {
        const reach = age / (1 + 1.7*age);
        position.copy(p.origin).addScaledVector(p.velocity, reach);
        position.y += age * (.38 + .2*p.wind);
        if (p.wind) {
          const drift = age*age*p.wind / (1 + .55 * p.slide * age);
          position.x += drift;
          position.z += drift*.23;
        }
        // Behind a moving chase camera, most of a long trail can skip
        // the vortex math. Include its full arc and the smaller wind curl.
        if ((p.slide || tyre) && this.delta.subVectors(position, camera.position).dot(this.direction)
          + 2*p.rollRadius + .68*reach <= 1 + p.slide) continue;
        if (p.rollRadius) {
          // Roll out along the road, climb and fold back into the wake.
          // Slow the vortex as air entrains the fine dust. Its phase depends
          // only on age so pausing and changes in frame rate cannot shift it.
          const turn = age * (6.7 + 1.7 * Math.abs(p.spin)) / (1 + .94*age);
          const radius = p.rollRadius * (1 - .52*t);
          const arc = radius * Math.sin(turn);
          position.x += p.rollX * arc;
          position.z += p.rollZ * arc;
          position.y += radius * (1 - Math.cos(turn));
        }
        if (p.wind) {
          const turn = age * p.spin;
          const curl = reach * .54 * Math.sin(2.7*turn);
          position.x += curl;
          position.y += Math.abs(curl)*.74;
        }
      }
      const depth = this.delta.subVectors(position, camera.position).dot(this.direction);
      if (depth <= (contact ? .55 : 1)) continue;
      const fade = p.impact ? smoothstep(age, p.impact*.75, p.life) : smoothstep(t, p.smokeSource ? .17 : .06 + .23*p.slide, 1);
      const growth = t + (tyre ? .8 : .94*p.slide)*t*(1-t);
      const size = p.size + p.spread * growth * (2 - growth);
      // Small contact bursts can pass closer to the chase camera than the wake.
      const near = contact ? .55 : tyre ? Math.max(1, size * .46) : 1 + p.slide * Math.max(1, size*.52 - 1);
      const clear = contact ? 2.2 : p.smokeSource ? near + 1.85 : near + 3.5;
      const opacity = p.opacity * smoothstep(depth, near, clear) * (1 - fade);
      if (opacity < 0.005) continue;
      // Conservative projected bounds for a rotated billboard. Skip the
      // instance upload when a long-lived cloud is entirely off screen.
      if (projection[11] === -1) {
        const radius = .72 * size;
        if (Math.abs(this.delta.dot(this.cameraRight) * projection[0] - depth * projection[8]) > depth + radius * projection[0]
          || Math.abs(this.delta.dot(this.cameraUp) * projection[5] - depth * projection[9]) > depth + radius * projection[5]) continue;
      }
      // Camera-facing rotation followed by spin, without syncing Euler angles per puff.
      const angle = p.angle + p.spin * age / (1 + .31*p.slide*age);
      this.rotation.setFromAxisAngle(this.spinAxis, angle).premultiply(camera.quaternion);
      const aspect = tyre ? THREE.MathUtils.lerp(p.aspect, .91, smoothstep(age, 0, .48)) : p.aspect;
      this.scale.set(size, size * aspect, 1);
      this.mesh.setMatrixAt(count, this.matrix.compose(position, this.rotation, this.scale));
      this.cells.setX(count, p.smokeSource ? p.cell | SMOKE_FLAG : p.cell);
      this.ages.setX(count, p.dry || p.smokeSource ? Math.sign(p.spin) * (.01 + .99*t) : 0);
      const light = tyre ? 1 + backlight*(.14 + .32*t) : p.impact || p.smokeSource ? 1 : 1 + .38*t + backlight*(.12 + .42*t);
      const warmth = p.dry ? 1 + t * .16 : 1;
      this.colors.setXYZW(count++, p.tint.r * light, p.tint.g * light * warmth, p.tint.b * light, opacity);
    }
    if (!liveImpacts) this.impacts = 0;
    if (!alive) this.cursor = this.oldest = this.rivals = this.chips = 0;
    this.mesh.count = count;
    this.mesh.visible = count > 0;
    if (!count) return;
    this.ages.clearUpdateRanges();
    this.cells.clearUpdateRanges();
    this.colors.clearUpdateRanges();
    this.mesh.instanceMatrix.clearUpdateRanges();
    this.ages.addUpdateRange(0, count);
    this.cells.addUpdateRange(0, count);
    this.mesh.instanceMatrix.addUpdateRange(0, count * 16);
    this.colors.addUpdateRange(0, count * 4);
    this.mesh.instanceMatrix.needsUpdate = this.colors.needsUpdate = this.cells.needsUpdate = this.ages.needsUpdate = true;
  }
}
