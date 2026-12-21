import * as THREE from 'three';
import type { VehiclePose } from '../presentation';
import type { Race } from '../simulation/race';
import type { Track } from '../simulation/track';
import type { LongboardRider } from './longboard';
import { SkidMarks } from './skid-marks';

// A small repeating alpha mask. Longitudinal grooves and broken edges leave
// the asphalt grain visible through the deposited rubber.
function scuffTexture() {
  const width = 64, height = 128;
  const pixels = new Uint8Array(width * height * 4);
  let seed = 17;
  const noise = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let x = 0; x < width; x++) {
    const edge = Math.abs((x + .5) * 2 / width - 1);
    const groove = .68 + .32 * noise();
    for (let y = 0; y < height; y++) {
      const soft = 1 - THREE.MathUtils.smoothstep(edge + .12 * (noise() - .5), .55, 1);
      const value = soft * groove * (.75 + .25 * noise());
      pixels[(width * y + x) * 4 + 1] = Math.round(255 * value); // alphaMap samples green
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height);
  texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The four wheel strokes share a pool with the single shoe scuff. */
export class LongboardMarks extends SkidMarks {
  private readonly contacts = Array.from({ length: 4 }, () => new THREE.Vector3());
  private readonly shoeContact = [this.contacts[0]];
  brakeContacts?: readonly THREE.Vector3[];
  get slidingWheels() { return this.brakeContacts === this.contacts ? this.contacts : undefined; }
  private pavement?: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

  constructor() {
    super(2048, 12, scuffTexture());
    this.mesh.name = 'longboard-brake-marks';
  }

  bindPavement(root: THREE.Object3D) {
    // SceneryChunks splits only the indices. Every road mesh still shares the full ribbon.
    const mesh = root.getObjectByName('rally-road')?.getObjectByProperty('isMesh', true);
    this.pavement = mesh instanceof THREE.Mesh ? mesh.geometry.getAttribute('position') : undefined;
  }

  // Downhill ribbon rows are evenly spaced from -130 m through the 100 m
  // runout. Interpolate on the actual triangle, including the inside of bends.
  private roadHeight(track: Track, distance: number, point: THREE.Vector3, offsetX: number, offsetZ: number) {
    const p = this.pavement;
    if (p && track.definition.downhill) {
      const row = Math.floor((distance + 130) / (track.length + 230) * (p.count / 2 - 1));
      // The two triangles of a row use consecutive triples of vertices.
      for (let a = Math.max(0, row * 2 - 2); a < Math.min(row * 2 + 4, p.count - 2); a++) {
        const x = p.getX(a), z = p.getZ(a);
        const bx = p.getX(a + 1) - x, bz = p.getZ(a + 1) - z;
        const cx = p.getX(a + 2) - x, cz = p.getZ(a + 2) - z;
        const det = bx * cz - bz * cx;
        const u = ((point.x - x) * cz - (point.z - z) * cx) / det;
        const v = ((point.z - z) * bx - (point.x - x) * bz) / det;
        if (u >= 0 && v >= 0 && u + v <= 1) {
          return p.getY(a) * (1 - u - v) + p.getY(a + 1) * u + p.getY(a + 2) * v;
        }
      }
    }
    return track.surfaceHeight(point.x - offsetX, point.z - offsetZ) + .04;
  }

  updateBoard(rider: LongboardRider, race: Race, pose: VehiclePose, offsetX = 0, offsetZ = 0) {
    this.brakeContacts = undefined;
    const { elapsed, speed, longboardPose: state } = pose;
    const sole = this.contacts[0];
    const braking = race.phase === 'racing' && !race.spectating && !race.downhillTraffic?.fall
      && !pose.airborne && speed > 1.5 && !race.longboard.switching
      && Math.abs(race.lane) < race.track.roadWidth / 2;
    if (braking && race.footbraking) {
      rider.brakeContact(sole, state.stanceYaw);
      const road = this.roadHeight(race.track, pose.distance, sole, offsetX, offsetZ);
      // Wait for the sole to clear the board and descend to the road.
      if (sole.y < road + .045 && state.footbrake > .5) {
        sole.y = road;
        this.brakeContacts = this.shoeContact;
        this.drawContacts(this.contacts, 1, .85 * state.footbrake, elapsed);
        return;
      }
    } else if (braking && race.longboard.style !== 'none') {
      const radius = rider.vehicle.board!.wheelRadius;
      for (let i = 0; i < 4; i++) {
        const wheel = rider.wheels[i], p = this.contacts[i];
        p.copy(wheel.position);
        p.y -= radius;
        wheel.parent!.localToWorld(p);
        p.y = this.roadHeight(race.track, pose.distance, p, offsetX, offsetZ);
      }
      const slip = Math.abs(Math.sin(pose.driftAngle));
      this.brakeContacts = this.contacts;
      const intensity = (.72 + .28 * slip) * THREE.MathUtils.smoothstep(state.slide, 0, .75);
      this.drawContacts(this.contacts, 4, intensity, elapsed);
      return;
    }
    this.drawContacts(this.contacts, 0, 0, elapsed);
  }
}
