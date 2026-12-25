import { fitLampAssemblies } from './lamp-fit';
import { addLampCovers } from './lamp-covers';
import { finishCoachwork } from './finish-panels';
import { finishDoors } from './door-finish';
import { shapeSideProfile } from './side-profile';
import { prepareCarWheels, watchCarRim } from './wheel-finish';
import type { WheelTravel } from './wheel-travel';
import { ROAD_SURFACE_OFFSET } from './road';
import { shadeCarGlass } from './vehicle-glass';
import { pressUndertray } from './undertray';
import { finishLamp, stopIntensity, tailIntensity } from './vehicle-lamps';
import { Driver } from './driver';
import { contactShadow } from './ground-shadow';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleDefinition } from '../content/vehicles';
import type { VehiclePose } from '../presentation';
import { axle, axleZ, frontRack, wheelIndices, rearSteering, side, type SteeringMode } from '../simulation/suspension';
import { applyVehiclePaint } from './vehicle-paint';
import { ExhaustFlames } from './exhaust-flames';
import { disposeObject } from './dispose';

const up = new THREE.Vector3(0, 1, 0);
export { OFFROAD_INNER_LOCK } from '../simulation/suspension';
const rod = new THREE.Vector3();
function span(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  rod.subVectors(b, a);
  mesh.scale.y = rod.length();
  mesh.position.lerpVectors(a, b, .5);
  mesh.quaternion.setFromUnitVectors(up, rod.normalize());
}

function coilSpring() {
  const points = Array.from({ length: 73 }, (_, i) => {
    const a = i * Math.PI / 6;
    return new THREE.Vector3(.077 * Math.sin(a), i / 72 - .5, .077 * Math.cos(a));
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 72, .014, 5);
}

// Batch the guard and hydraulic hardware into the two existing steering
// meshes. Author in metres at zero travel, then align with span's Y axis.
const steeringInset = .185;
const ramFraction = .59;
function steeringHardware(halfTrack: number, d: number) {
  const metal: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [];
  type Point = [number, number, number];
  const tube = (parts: THREE.BufferGeometry[], radius: number, a: Point, b: Point) => {
    const start = new THREE.Vector3().fromArray(a), end = new THREE.Vector3().fromArray(b);
    const axis = end.clone().sub(start);
    const g = new THREE.CylinderGeometry(radius, radius, axis.length(), 8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
    g.translate(...start.lerp(end, .5).toArray());
    parts.push(g);
  };
  const half = halfTrack * (1 - 2 * steeringInset), barrel = half * ramFraction;
  tube(metal,.029,[-half*.83,0,0],[half*.83,0,0]);
  tube(dark,.056,[-barrel,0,0],[barrel,0,0]);
  tube(dark,.044,[-half*.86,-.148,.031*d],[half*.86,-.148,.031*d]);
  for (const s of [-1,1]) {
    const x = s*half;
    tube(metal,.029,[x*.83,0,0],[x,0,-.18*d]);
    tube(dark,.045,[x*.86,-.148,.031*d],[x,-.045,-.195*d]);
    tube(dark,.075,[x,-.071,-.182*d],[x,.091,-.182*d]);
    tube(metal,.029,[x,.091,-.182*d],[x,.116,-.182*d]);
    for (const k of [.37,.93]) {
      const u = s*barrel*k;
      tube(metal,.069,[u-.019,0,0],[u+.019,0,0]);
    }
    // Pressure lines and the triangulated carrier behind the cylinder.
    tube(metal,.016,[s*.108,.034,0],[s*.108,.107,0]);
    tube(metal,.011,[s*.108,.107,0],[s*.32,.132,-.032*d]);
    tube(metal,.011,[s*.32,.132,-.032*d],[s*.463,.088,-.195*d]);
    tube(dark,.035,[x*.631,.075,-.221*d],[s*.135,.283,-.27*d]);
    tube(dark,.028,[s*.135,.283,-.27*d],[s*.121,.128,-.167*d]);
  }
  tube(dark,.043,[-.151,.283,-.27*d],[.151,.283,-.27*d]);
  const pack = (parts: THREE.BufferGeometry[], spanLength: number) => {
    const result = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    return result.rotateZ(Math.PI/2).scale(1,1/spanLength,1);
  };
  return { rod: pack(metal,2*half), barrel: pack(dark,2*barrel) };
}

/** The GLB uses the same hub coordinates as the contact solver. The chassis
 * rotates about the axle datum, while suspension travel is in world vertical. */
export class Offroader {
  readonly group = new THREE.Group();
  readonly driver: Driver;
  readonly exhaust: ExhaustFlames;
  readonly hubs: THREE.Group[];
  readonly wheels: THREE.Group[];
  readonly treadSlip: number[];
  private readonly indices: readonly number[];
  steeringMode: SteeringMode = 'counter';
  frontLocked = false;
  rearLocked = false;
  private readonly cable = new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,1,7),
    new THREE.MeshStandardMaterial({ color: '#fa9932', metalness: .36, roughness: .41 }));
  private readonly fairlead = new THREE.Vector3();
  private readonly hook = new THREE.Vector3();
  private readonly vertical = new THREE.Vector3();
  private readonly inverse = new THREE.Quaternion();
  private readonly links: Array<() => void> = [];
  private brakeLight?: THREE.MeshStandardMaterial;
  private paint?: THREE.MeshStandardMaterial;
  private livery = 0;
  private rimPaint?: THREE.MeshStandardMaterial;
  private readonly shadow: THREE.Mesh;
  needsPaint = false;
  loadError = false;

  constructor(readonly vehicle: VehicleDefinition, detailed = true) {
    const { halfTrack, halfBase, radius, width, lift, tail, tower, nose, sideExhaust } = vehicle.suspension!;
    this.indices = wheelIndices(vehicle.suspension!);
    this.treadSlip = this.indices.map(() => 0);
    this.hubs = this.indices.map(() => new THREE.Group());
    this.wheels = this.indices.map(() => new THREE.Group());
    const cobra = vehicle.id === 'cobra';
    if (cobra) this.fairlead.set(0, .268, -1.923);
    else this.fairlead.set(0, lift + .244, -nose - .047);
    this.cable.name = 'recovery-cable';
    this.cable.visible = false;
    this.group.add(this.cable);
    this.driver = new Driver(vehicle);
    this.group.add(this.driver.mesh);
    const titan = vehicle.id === 'titan';
    const expedition = vehicle.id === 'wrangler318' || vehicle.id === 'broncor' || vehicle.id === 'mjxh12y' || vehicle.id === 'fmsfj45';
    const gecko = vehicle.id === 'gecko';
    const ultra4 = vehicle.id === 'scorpion' || cobra;
    if (vehicle.electric) {
      this.exhaust = new ExhaustFlames([]);
    } else if (sideExhaust) {
      const { x, y, z } = sideExhaust;
      const ports = [-1, 1].flatMap(sign => z.map(offset => [sign * x, lift + y, offset] as const));
      this.exhaust = new ExhaustFlames(ports, undefined, 0, false, .42);
      for (const jet of this.exhaust.group.children) {
        jet.rotation.y = Math.sign(jet.position.x) * Math.PI / 2;
      }
    } else if (cobra) {
      this.exhaust = new ExhaustFlames([[-.064, .422, 1.888], [.064, .422, 1.888]]);
    } else if (gecko) {
      const ports = [-1,1].flatMap(sign => [0,1,2].map(i =>
        [sign*.464, .788-.045*i, .88+.087*i] as const));
      this.exhaust = new ExhaustFlames(ports, undefined, 0, false, .32);
      for (const jet of this.exhaust.group.children) jet.rotation.y = Math.sign(jet.position.x)*Math.PI/2;
    } else if (vehicle.id === 'fennec' || vehicle.id === 'viper' || vehicle.id === 'wildcat') {
      const outlet = { fennec: [.383,1.988], viper: [.329,1.758], wildcat: [.288,1.943] }[vehicle.id];
      this.exhaust = new ExhaustFlames([[0,outlet[0],outlet[1]]]);
    } else if (vehicle.id === 'scorpion') {
      const ports = [-1,1].flatMap(sign => [.704,.822].map(y => [sign*.691,y,1.238] as const));
      this.exhaust = new ExhaustFlames(ports, undefined, 0, false, .42);
      for (const jet of this.exhaust.group.children) jet.rotation.y = Math.sign(jet.position.x)*.644;
    } else {
      this.exhaust = new ExhaustFlames([[-.38, lift + .02, tail + .11], [.38, lift + .02, tail + .11]]);
    }
    this.group.add(this.exhaust.group);
    const armRadius = titan ? .057 : vehicle.id === 'fennec' ? .047 : .036;
    const arm = new THREE.CylinderGeometry(armRadius, armRadius, 1, 8);
    // Turned damper bodies with spring seats, a piston seal and stepped
    // lower mount. Their end points stay at ±.5 for span() at any travel.
    const lathe = (profile: number[][]) =>
      new THREE.LatheGeometry(profile.map(([y,r]) => new THREE.Vector2(r,y)), 12);
    const shaft = lathe([[-.5,.034],[.295,.034],[.31,.05],[.371,.05],[.382,.098],[.436,.098],[.452,.056],[.5,.056]]);
    const tube = lathe([[-.5,.058],[-.448,.058],[-.439,.099],[-.369,.099],[-.352,.055],
      [.335,.055],[.352,.063],[.446,.063],[.466,.054],[.5,.054],[.5,.034]]);
    // The monster truck rides on paired nitrogen dampers, with no coil sleeves.
    const spring = titan ? undefined : coilSpring();
    const graphite = new THREE.MeshStandardMaterial({ color: '#323a43', metalness: .54, roughness: .34 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#becad2', metalness: .68, roughness: .22 });
    const armFinish = vehicle.id === 'fennec'
      ? new THREE.MeshStandardMaterial({ color: '#ffbe0e', metalness: .24, roughness: .305 })
      : gecko || cobra || vehicle.id === 'wildcat' ? chrome : graphite;
    const springFinish = spring && new THREE.MeshStandardMaterial({
      color: vehicle.id === 'wildcat' ? '#76bb2e' : vehicle.id === 'fennec' || vehicle.id === 'viper' ? '#444952'
        : vehicle.id === 'broncor' ? '#272b32' : expedition ? '#ae192d' : gecko ? '#c5cbd0' : vehicle.id === 'scorpion' ? '#343a40' : '#ef913d',
      metalness: .33, roughness: .29,
    });
    for (const i of this.indices) {
      const z = axleZ(vehicle.suspension!, i);
      const liveRear = (gecko || ultra4 || vehicle.id === 'traxxasudr' || vehicle.id === 'wpld14') && i >= 2;
      const solid = titan || expedition || liveRear;
      const hub = this.hubs[i];
      hub.rotation.order = 'ZYX';
      hub.add(this.wheels[i]);
      const link = (x: number, y: number, depth: number, height: number, endX = .807) => ({
        pivot: new THREE.Vector3(side(i) * x, y, depth), height, endX,
        mesh: new THREE.Mesh(arm, armFinish),
      });
      const arms: ReturnType<typeof link>[] = [];
      if (expedition) {
        // Two triangulated links per side tie each axle to the lifted frame.
        arms.push(link(.404, .183, axle(i) * .382, -.046, .805),
          link(.404, .325, axle(i) * .54, .059, .158));
      } else if (liveRear && ultra4) {
        // The Campbell car triangulates the uppers. The Healy car carries
        // the trailing arms above the converging pair instead.
        const upperTrailing = cobra;
        arms.push(link(.51, .088, .17, -.048, upperTrailing ? .151 : .852),
          link(.52, .274, .32, .063, upperTrailing ? .852 : .151));
      } else if (liveRear) {
        arms.push(link(.437, .098, .155, -.034, vehicle.id === 'wpld14' ? .536 : .807));
      } else {
        for (const sign of [-1, 1]) {
          arms.push(titan ? link(.562, .453 + sign * .145, z - axle(i) * 1.345, sign * .083)
            : link(.321, -.043, z + sign * .28, -.043));
          if (gecko || ultra4) arms.push(link(.29, .199, z + sign * .18, .128));
        }
      }
      if (ultra4) arms.forEach(({mesh}, j) => { mesh.name = 'link-' + i + '-' + j; });
      const mount = new THREE.Vector3(side(i) * (titan ? .69 : .49), tower, z);
      const foot = new THREE.Vector3(), joint = new THREE.Vector3(), collar = new THREE.Vector3();
      const coil = spring && new THREE.Mesh(spring, springFinish);
      if (coil) this.group.add(coil);
      this.group.add(hub, ...arms.map(a => a.mesh));
      // A separate bypass shares the shock tower and the double-shear
      // lower mount with the coilover. Both move with the suspension.
      const bypass = -axle(i) * .202;
      const reach = .62;
      const frontOverhang = .28 * (1 - reach);
      const saddle = ultra4 ? new THREE.Mesh(arm, graphite) : undefined;
      if (saddle) {
        saddle.rotation.x = Math.PI / 2;
        saddle.scale.set(1.46, .251 + (liveRear ? 0 : frontOverhang), 1.46);
        this.group.add(saddle);
      }
      const dampers = (titan ? [-.109, .109] : ultra4 ? [0, bypass] : [0]).map(offset => {
        const piston = new THREE.Mesh(shaft, chrome);
        const damper = new THREE.Mesh(tube, ultra4 && offset ? chrome : graphite);
        damper.name = 'damper-' + i;
        piston.name = 'piston-' + i;
        this.group.add(piston, damper);
        return { offset, piston, damper };
      });
      const opposite = this.hubs[i ^ 1];
      this.links.push(() => {
        for (const a of arms) {
          if (solid) {
            joint.lerpVectors(hub.position, opposite.position, (halfTrack - a.endX) / (2 * halfTrack));
          } else {
            joint.copy(hub.position);
          }
          joint.y += a.height;
          span(a.mesh, a.pivot, joint);
        }
        if (solid) {
          const inset = ultra4 ? halfTrack - .852 : width / 2 + .032;
          foot.lerpVectors(hub.position, opposite.position, inset / (2 * halfTrack));
        } else if (ultra4) {
          // Span both branches of the lower wishbone at the bracket.
          foot.lerpVectors(arms[0].pivot, arms[2].pivot, .5);
          foot.lerp(hub.position, reach);
          foot.y += arms[0].height * reach;
        } else {
          foot.copy(hub.position);
          foot.x -= side(i) * (width / 2 + .032);
        }
        if (saddle) {
          saddle.position.copy(foot);
          saddle.position.z += (bypass - (liveRear ? 0 : frontOverhang)) / 2;
        }
        collar.copy(foot).sub(mount);
        collar.setLength(Math.min(tower * .52, collar.length() * .92)).add(mount);
        for (const { offset, damper, piston } of dampers) {
          span(damper, mount, collar);
          span(piston, collar, foot);
          damper.position.z += offset;
          piston.position.z += offset;
        }
        if (coil) span(coil, mount, foot);
      });
    }
    if (titan || expedition || gecko || ultra4 || vehicle.id === 'traxxasudr' || vehicle.id === 'wpld14') {
      const r = titan ? .121 : ultra4 || expedition ? .087 : .067;
      const casing = titan ? lathe([[-.5,r],[-.33,r],[-.327,.151],[-.294,.151],
        [-.292,r],[-.103,r],[-.073,.18],[.073,.18],[.103,r],[.292,r],[.294,.151],
        [.327,.151],[.33,r],[.5,r]]) : new THREE.CylinderGeometry(r, r, 1, 14);
      const diff = vehicle.id === 'broncor' ? undefined : new THREE.SphereGeometry(2 * r, 16, 10);
      const driveRadius = titan ? .063 : .035;
      const drive = new THREE.CylinderGeometry(driveRadius, driveRadius, 1, 10);
      const gearbox = gecko ? new THREE.Vector3(.217, .21, .321) : new THREE.Vector3(0, .208, 0);
      const direction = new THREE.Vector3();
      for (const i of titan || expedition ? [0, 2] : [2]) {
        const finish = vehicle.id === 'scorpion' ? chrome : graphite;
        const beam = new THREE.Mesh(casing, finish);
        const housing = diff && new THREE.Mesh(diff, finish);
        const driveEnd = housing?.position ?? beam.position;
        const prop = new THREE.Mesh(drive, chrome);
        beam.name = i === 0 ? 'front-axle' : 'rear-axle';
        this.group.add(beam);
        if (housing) {
          housing.name = i === 0 ? 'front-differential' : 'rear-differential';
          this.group.add(housing);
        }
        this.group.add(prop);
        const left = this.hubs[i], right = this.hubs[i + 1];
        this.links.push(() => {
          span(beam, left.position, right.position);
          housing?.position.lerpVectors(left.position, right.position, gecko ? .74 : .5);
          span(prop, gearbox, driveEnd);
          direction.subVectors(right.position, left.position);
          left.rotation.z = right.rotation.z = Math.atan2(direction.y, direction.x);
        });
        if (titan) {
          // Outboard steering ram and tie rods move with the live axle.
          const hardware = steeringHardware(halfTrack, axle(i));
          const ram = new THREE.Mesh(hardware.barrel, graphite);
          const offset = axle(i) * .27;
          const bar = new THREE.Mesh(hardware.rod, chrome);
          ram.name = i === 0 ? 'front-steering-ram' : 'rear-steering-ram';
          const start = new THREE.Vector3(), finish = new THREE.Vector3();
          this.group.add(ram, bar);
          this.links.push(() => {
            start.lerpVectors(left.position, right.position, steeringInset);
            finish.lerpVectors(left.position, right.position, 1 - steeringInset);
            span(bar, start, finish);
            bar.position.z += offset;
            ram.position.copy(bar.position);
            ram.quaternion.copy(bar.quaternion);
            ram.scale.y = bar.scale.y * ramFraction;
          });
        } else if (gecko) {
          // Three longitudinal links and a Panhard rod locate the offset rear axle.
          const upper = new THREE.Mesh(arm, graphite), lateral = new THREE.Mesh(arm, graphite);
          lateral.name = 'rear-panhard';
          this.group.add(upper, lateral);
          const top = new THREE.Vector3(.183, .236, .298), rail = new THREE.Vector3(.48, .157, 1.169);
          const joint = new THREE.Vector3();
          this.links.push(() => {
            joint.copy(driveEnd);
            joint.y += .102;
            span(upper, top, joint);
            joint.lerpVectors(left.position, right.position, .148);
            joint.y += .044;
            span(lateral, rail, joint);
          });
        }
      }
    }
    this.shadow = contactShadow(halfTrack + width / 2, (nose + tail) / 2, halfTrack, halfBase, width,
      { nose, terrain: true, middleAxle: this.indices.length === 6, middleAxleZ: vehicle.suspension!.middleAxleZ });
    (this.shadow.geometry.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.shadow);
    // Load only the selected model. Switching cars while a fetch is pending
    // must never add its resources to a previously disposed scene.
    const id = vehicle.id;
    void new GLTFLoader().loadAsync('/offroad/' + id + '.glb').then(({ scene }) => {
      if (!this.group.parent) { disposeObject(scene); return; }
      finishCoachwork(scene.getObjectByName(id + '_body')!, id);
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        if (node.material.name === 'Graphite' && node.parent?.name === id+'_body') pressUndertray(node.geometry,vehicle);
        finishLamp(node.material, node.geometry);
        if (node.material.name === 'Tinted glass') shadeCarGlass(node.geometry, node.material, vehicle);
        if (node.material.name === 'Brake') this.brakeLight = node.material;
        if (node.material.name === 'Paint_' + id) {
          // Beadlock rings share the body colour in some GLBs, but never the body UVs.
          if (node.parent?.name === id + '_body') this.paint = node.material;
          else node.material = this.rimPaint ??= node.material.clone();
        }
      });
      const body = scene.getObjectByName(id + '_body')!;
      fitLampAssemblies(body,vehicle);
      shapeSideProfile(body,vehicle);
      if (detailed) addLampCovers(body,vehicle);
      finishDoors(body, vehicle);
      const wheels = this.indices.map(i => scene.getObjectByName(id + '_hub' + i)!);
      wheels.forEach((mesh, i) => watchCarRim(this.wheels[i], mesh, i));
      prepareCarWheels(wheels, vehicle);
      for (const [i, mesh] of wheels.entries()) {
        // Keep brake castings on the knuckle as the tyre rolls and rebounds.
        const caliper = scene.getObjectByName(id + '_caliper' + i)!;
        caliper.position.sub(mesh.position);
        this.hubs[i].add(caliper);
        mesh.position.set(0, 0, 0);
        this.wheels[i].add(mesh);
      }
      scene.position.y = -radius;
      this.group.add(scene);
      this.setLivery(this.livery);
      this.needsPaint = true;
    }).catch(error => {
      console.error('Off-road model failed to load', error);
      this.loadError = this.needsPaint = true;
    });
  }

  setLivery(index: number) {
    this.livery = index;
    const stock = this.vehicle.suspension!.color;
    if (this.paint) applyVehiclePaint(this.paint, index, stock);
    if (this.rimPaint) applyVehiclePaint(this.rimPaint, index, stock);
  }

  articulate(pose: Pick<VehiclePose, 'position' | 'suspension' | 'ride' | 'airHeight'>, surface: (x: number, z: number) => number) {
    const { radius, halfBase, halfTrack } = this.vehicle.suspension!;
    // On mixed race roads the same chassis uses the four road contact points.
    const travel = pose.suspension?.travel ?? pose.ride?.travel;
    const scale = this.group.scale.y;
    this.group.position.y = pose.position.y + radius * scale + (pose.ride ? pose.ride.height + ROAD_SURFACE_OFFSET : 0);
    this.inverse.copy(this.group.quaternion).invert();
    this.vertical.copy(up).applyQuaternion(this.inverse);
    for (const i of this.indices) {
      // For a third axle, interpolate between the front and rear wheel on this side.
      const z = axleZ(this.vehicle.suspension!, i);
      const offset = travel?.length === 4 && i >= 4
        ? THREE.MathUtils.lerp(travel[i - 4], travel[i - 2], .5 + z / (2 * halfBase)) : travel?.[i] ?? 0;
      this.hubs[i].position.set(side(i) * halfTrack, 0, z)
        .addScaledVector(this.vertical, offset / scale);
    }
    for (const update of this.links) update();
    // Fit a small shadow patch to the actual rocks, independent of body roll.
    this.shadow.quaternion.copy(this.inverse);
    this.shadow.rotateY(this.group.rotation.y);
    const attr = this.shadow.geometry.getAttribute('position');
    const c = Math.cos(this.group.rotation.y), s = Math.sin(this.group.rotation.y);
    // Mixed races can have several off-roaders. Sample the smooth road once per
    // axis instead of projecting every shadow vertex onto the route.
    const { x: px, z: pz } = pose.position;
    const center = pose.ride ? surface(px, pz) : 0;
    const slopeX = pose.ride ? surface(px + c, pz - s) - center : 0;
    const slopeZ = pose.ride ? surface(px + s, pz + c) - center : 0;
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i) * scale, z = attr.getZ(i) * scale;
      const y = pose.ride ? center + x * slopeX + z * slopeZ : surface(px + x * c + z * s, pz + z * c - x * s);
      attr.setY(i, (y + .045 - this.group.position.y) / scale);
    }
    attr.needsUpdate = true;
    this.shadow.frustumCulled = false;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 1 / (1 + pose.airHeight);
  }

  setAnchor(anchor: {x: number; y: number; z: number} | undefined, offsetX: number, offsetZ: number) {
    this.cable.visible = !!anchor;
    if (!anchor) return;
    this.hook.set(anchor.x + offsetX, anchor.y, anchor.z + offsetZ).sub(this.group.position).applyQuaternion(this.inverse);
    span(this.cable, this.fairlead, this.hook);
  }

  update(speed: number, steering: number, driftAngle: number, brake: boolean, handbrake: boolean, dt: number, throttle = false, motion?: WheelTravel) {
    this.needsPaint = false;
    const { halfBase, halfTrack, radius } = this.vehicle.suspension!;
    const rearRatio = rearSteering(this.vehicle.suspension!, speed, this.steeringMode);
    const front = Math.tan(frontRack(this.vehicle.suspension!, this.vehicle.steering, speed, rearRatio, steering, driftAngle));
    const rear = -front * rearRatio;
    const curvature = (front - rear) / (2 * halfBase);
    for (const i of this.indices) {
      const path = 1 + side(i) * halfTrack * curvature;
      const z = axleZ(this.vehicle.suspension!, i);
      const tangent = i < 2 ? front : i < 4 ? rear : (front + rear) / 2 - z * curvature;
      this.hubs[i].rotation.y = Math.atan(tangent / Math.max(.1, path));
      const locked = i < 2 ? this.frontLocked : this.rearLocked;
      if (locked && i % 2 === 0) motion?.lockAxle(i);
      const held = handbrake && i >= 2;
      const extra = this.treadSlip[i] * dt;
      const distance = motion ? motion.roll(i, locked ? 0 : side(i) * halfTrack, z,
        locked ? Math.atan(tangent) : this.hubs[i].rotation.y, held, extra)
        : held ? 0 : speed * dt * Math.hypot(locked ? 1 : path, tangent) + extra;
      this.wheels[i].rotation.x -= distance / radius;
    }
    this.driver.update((this.hubs[0].rotation.y + this.hubs[1].rotation.y) / 2, driftAngle, speed, brake, throttle, dt);
    if (this.brakeLight) this.brakeLight.emissiveIntensity = brake || handbrake ? stopIntensity : tailIntensity;
  }
}
