import { Driver } from './driver';
import { contactShadow } from './ground-shadow';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { VehicleDefinition } from '../content/vehicles';
import type { VehiclePose } from '../presentation';
import { axle, frontRack, wheelIndices, rearSteering, side, type SteeringMode } from '../simulation/suspension';
import { LIVERIES } from '../settings';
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
  private readonly shadow: THREE.Mesh;
  needsPaint = false;
  loadError = false;

  constructor(readonly vehicle: VehicleDefinition) {
    const { halfTrack, halfBase, radius, width, lift, tail, tower, nose, sideExhaust } = vehicle.suspension!;
    this.indices = wheelIndices(vehicle.suspension!);
    this.treadSlip = this.indices.map(() => 0);
    this.hubs = this.indices.map(() => new THREE.Group());
    this.wheels = this.indices.map(() => new THREE.Group());
    this.fairlead.set(0, lift + .244, -nose - .047);
    this.cable.name = 'recovery-cable';
    this.cable.visible = false;
    this.group.add(this.cable);
    this.driver = new Driver(vehicle);
    this.group.add(this.driver.mesh);
    const solid = vehicle.id === 'titan';
    if (sideExhaust) {
      const { x, y, z } = sideExhaust;
      const ports = [-1, 1].flatMap(sign => z.map(offset => [sign * x, lift + y, offset] as const));
      this.exhaust = new ExhaustFlames(ports, undefined, 0, false, .42);
      for (const jet of this.exhaust.group.children) {
        jet.rotation.y = Math.sign(jet.position.x) * Math.PI / 2;
      }
    } else {
      this.exhaust = new ExhaustFlames([[-.38, lift + .02, tail + .11], [.38, lift + .02, tail + .11]]);
    }
    this.group.add(this.exhaust.group);
    const arm = new THREE.CylinderGeometry(solid ? .057 : .036, solid ? .057 : .036, 1, 8);
    // Turned damper bodies with spring seats, a piston seal and stepped
    // lower mount. Their end points stay at ±.5 for span() at any travel.
    const lathe = (profile: number[][]) =>
      new THREE.LatheGeometry(profile.map(([y,r]) => new THREE.Vector2(r,y)), 12);
    const shaft = lathe([[-.5,.034],[.295,.034],[.31,.05],[.371,.05],[.382,.098],[.436,.098],[.452,.056],[.5,.056]]);
    const tube = lathe([[-.5,.058],[-.448,.058],[-.439,.099],[-.369,.099],[-.352,.055],
      [.335,.055],[.352,.063],[.446,.063],[.466,.054],[.5,.054],[.5,.034]]);
    const spring = coilSpring();
    const graphite = new THREE.MeshStandardMaterial({ color: '#323a43', metalness: .54, roughness: .34 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#becad2', metalness: .68, roughness: .22 });
    const copper = new THREE.MeshStandardMaterial({ color: solid ? '#ef452a' : '#ef913d', metalness: .33, roughness: .29 });
    for (const i of this.indices) {
      const z = axle(i) * halfBase;
      const hub = this.hubs[i];
      hub.rotation.order = 'ZYX';
      hub.add(this.wheels[i]);
      const arms = [-1, 1].map(sign => ({
        pivot: solid ? new THREE.Vector3(side(i) * .562, .453 + sign * .145, z - axle(i) * 1.345)
          : new THREE.Vector3(side(i) * .321, -.043, z + sign * .28),
        sign,
        mesh: new THREE.Mesh(arm, graphite),
      }));
      const mount = new THREE.Vector3(side(i) * (solid ? .69 : .49), tower, z);
      const foot = new THREE.Vector3(), joint = new THREE.Vector3(), collar = new THREE.Vector3();
      const piston = new THREE.Mesh(shaft, chrome), damper = new THREE.Mesh(tube, graphite), coil = new THREE.Mesh(spring, copper);
      this.group.add(hub, ...arms.map(a => a.mesh), piston, damper, coil);
      const opposite = this.hubs[i ^ 1];
      this.links.push(() => {
        for (const a of arms) {
          if (solid) {
            joint.lerpVectors(hub.position, opposite.position, (halfTrack - .807) / (2 * halfTrack));
            joint.y += a.sign * .083;
          } else {
            joint.copy(hub.position);
            joint.y -= .043;
          }
          span(a.mesh, a.pivot, joint);
        }
        if (solid) foot.lerpVectors(hub.position, opposite.position, (width / 2 + .032) / (2 * halfTrack));
        else {
          foot.copy(hub.position);
          foot.x -= side(i) * (width / 2 + .032);
        }
        collar.copy(foot).sub(mount);
        collar.setLength(Math.min(tower * .52, collar.length() * .92)).add(mount);
        span(damper, mount, collar);
        span(piston, collar, foot);
        span(coil, mount, foot);
      });
    }
    if (solid) {
      const casing = new THREE.CylinderGeometry(.121, .121, 1, 14);
      const diff = new THREE.SphereGeometry(.242, 16, 10);
      const drive = new THREE.CylinderGeometry(.063, .063, 1, 10);
      const gearbox = new THREE.Vector3(0, .208, 0);
      const direction = new THREE.Vector3();
      for (const i of [0, 2]) {
        const beam = new THREE.Mesh(casing, graphite);
        const centre = new THREE.Mesh(diff, graphite);
        const prop = new THREE.Mesh(drive, chrome);
        beam.name = i === 0 ? 'front-axle' : 'rear-axle';
        this.group.add(beam, centre, prop);
        const left = this.hubs[i], right = this.hubs[i + 1];
        this.links.push(() => {
          span(beam, left.position, right.position);
          centre.position.copy(beam.position);
          span(prop, gearbox, centre.position);
          direction.subVectors(right.position, left.position);
          left.rotation.z = right.rotation.z = Math.atan2(direction.y, direction.x);
        });
      }
    }
    this.shadow = contactShadow(halfTrack + width / 2, (nose + tail) / 2, halfTrack, halfBase, width, true, this.indices.length === 6);
    (this.shadow.geometry.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.shadow);
    // Load only the selected model. Switching cars while a fetch is pending
    // must never add its resources to a previously disposed scene.
    const id = vehicle.id;
    void new GLTFLoader().loadAsync('/offroad/' + id + '.glb').then(({ scene }) => {
      if (!this.group.parent) { disposeObject(scene); return; }
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        if (node.material.name === 'Tinted glass') {
          node.material.opacity = .57;
          node.material.depthWrite = false;
          node.material.side = THREE.FrontSide;
        }
        if (node.material.name === 'Brake') this.brakeLight = node.material;
        if (node.material.name === 'Paint_' + id) this.paint = node.material;
      });
      for (const i of this.indices) {
        const mesh = scene.getObjectByName(id + '_hub' + i)!;
        // Keep brake castings on the knuckle as the tyre rolls and rebounds.
        const caliper = scene.getObjectByName(id + '_caliper' + i)!;
        caliper.position.sub(mesh.position);
        this.hubs[i].add(caliper);
        mesh.position.set(0, 0, 0);
        this.wheels[i].add(mesh);
      }
      scene.position.y = -radius;
      this.group.add(scene);
      this.needsPaint = true;
    }).catch(error => {
      console.error('Off-road model failed to load', error);
      this.loadError = this.needsPaint = true;
    });
  }

  setLivery(index: number) {
    this.paint?.color.set(index === 0 ? '#' + this.vehicle.suspension!.color : LIVERIES[index].color);
  }

  articulate(pose: Pick<VehiclePose, 'position' | 'suspension' | 'airHeight'>, surface: (x: number, z: number) => number) {
    const { radius, halfBase, halfTrack } = this.vehicle.suspension!;
    this.group.position.y = pose.position.y + radius;
    this.inverse.copy(this.group.quaternion).invert();
    this.vertical.copy(up).applyQuaternion(this.inverse);
    for (const i of this.indices) {
      this.hubs[i].position.set(side(i) * halfTrack, 0, axle(i) * halfBase)
        .addScaledVector(this.vertical, pose.suspension!.travel[i]);
    }
    for (const update of this.links) update();
    // Fit a small shadow patch to the actual rocks, independent of body roll.
    this.shadow.quaternion.copy(this.inverse);
    this.shadow.rotateY(this.group.rotation.y);
    const attr = this.shadow.geometry.getAttribute('position');
    const c = Math.cos(this.group.rotation.y), s = Math.sin(this.group.rotation.y);
    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i), z = attr.getZ(i);
      attr.setY(i, surface(pose.position.x + x * c + z * s, pose.position.z + z * c - x * s) + .045 - this.group.position.y);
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

  update(speed: number, steering: number, driftAngle: number, brake: boolean, handbrake: boolean, dt: number, throttle = false) {
    this.needsPaint = false;
    const { halfBase, halfTrack, radius } = this.vehicle.suspension!;
    const rearRatio = rearSteering(this.vehicle.suspension!, speed, this.steeringMode);
    const front = Math.tan(frontRack(this.vehicle.suspension!, this.vehicle.steering, speed, rearRatio, steering, driftAngle));
    const rear = -front * rearRatio;
    const curvature = (front - rear) / (2 * halfBase);
    for (const i of this.indices) {
      const path = 1 + side(i) * halfTrack * curvature;
      const tangent = i < 2 ? front : i < 4 ? rear : (front + rear) / 2;
      this.hubs[i].rotation.y = Math.atan(tangent / Math.max(.1, path));
      const locked = i < 2 ? this.frontLocked : this.rearLocked;
      const rolling = Math.hypot(locked ? 1 : path, tangent);
      if (!handbrake || i < 2) this.wheels[i].rotation.x -= (speed * rolling + this.treadSlip[i]) * dt / radius;
    }
    this.driver.update((this.hubs[0].rotation.y + this.hubs[1].rotation.y) / 2, driftAngle, speed, brake, throttle, dt);
    if (this.brakeLight) this.brakeLight.emissiveIntensity = brake || handbrake ? 3 : .38;
  }
}
