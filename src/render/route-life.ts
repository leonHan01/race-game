import * as THREE from 'three';
import { CITIES, HIKARI_PASS } from '../content/city-maps';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import type { climateFor } from './route-climate';
import { foldedStrip, routeLifeMaterial, shapes as S, type Shape } from './route-life-material';

type Ground = (x: number, z: number) => number;
type Climate = NonNullable<ReturnType<typeof climateFor>>;
type Station = { x: number; z: number; distance: number; seed: number };
// At most 13 groups of 15 ripples + six groups of ten kite parts.
// The indoor rig has 22 parts and never shares a batch with the skyline.
const limit = 256;

// A tight switchback or a grid of islands can contain many overlapping
// sites. Select whole groups by proximity so a flag never loses its pole.
class NearestSites {
  readonly sites: (Station & { range: number })[];
  count = 0;
  constructor(capacity: number) {
    this.sites = Array.from({ length: capacity }, () => ({ x: 0, z: 0, distance: 0, seed: 0, range: 0 }));
  }

  offer(range: number, x: number, z: number, distance: number, seed: number) {
    const list = this.sites;
    if (this.count === list.length && range >= list[this.count - 1].range) return;
    let i = Math.min(this.count, list.length - 1);
    const spare = list[i];
    while (i > 0 && list[i - 1].range > range) {
      list[i] = list[i - 1];
      i--;
    }
    list[i] = spare;
    spare.range = range; spare.x = x; spare.z = z; spare.distance = distance; spare.seed = seed;
    if (this.count < list.length) this.count++;
  }
}

const tau = Math.PI * 2;
const nearShapes = {
  leaf: S.LEAF, seed: S.SEED, snow: S.FLAKE, sand: S.SAND, paper: S.PAPER,
  butterfly: S.BUTTERFLY, water: S.RIPPLE, reed: S.STEM, flower: S.FLOWER,
};
const farShapes = { swifts: S.SWIFT, geese: S.GOOSE, gulls: S.GULL, hawk: S.HAWK, glider: S.GLIDER, airliner: S.AIRLINER };
const wingColors = { swifts: '#3e3540', geese: '#9d917a', gulls: '#fffaea', hawk: '#533523', glider: '#fff6c9', airliner: '#c4dfef' };

function buffer(width: number) {
  return new THREE.InstancedBufferAttribute(new Float32Array(limit * width), width).setUsage(THREE.DynamicDrawUsage);
}

// Only the camera neighbourhood is uploaded. All motion within a group is
// evaluated on the GPU from the original site and the shared simulation clock.
export class RouteLife extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private home = buffer(4);
  private trait = buffer(4);
  private tint = buffer(3);
  private color = new THREE.Color();
  private point = { x: 0, y: 0, z: 0 };
  private stations: Station[] = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  private seed = 0;
  private used = 0;
  private salt = 0;
  private open: boolean;
  private near: NearestSites;
  private far = new NearestSites(6);

  constructor(private track: Track, private stage: StageDefinition, private air: Climate,
    sky: Record<string, THREE.IUniform>, private ground?: Ground) {
    super(foldedStrip(), routeLifeMaterial(sky));
    this.name = 'route-life';
    this.geometry.setAttribute('home', this.home);
    this.geometry.setAttribute('trait', this.trait);
    this.geometry.setAttribute('tint', this.tint);
    this.geometry.instanceCount = 0;
    this.frustumCulled = false;
    this.visible = false;
    this.open = !!stage.freeRoam && !stage.freeCourse;
    this.near = new NearestSites(stage.venue ? 10 : 13);
    for (const c of stage.id) this.salt = Math.imul(31, this.salt) + c.charCodeAt(0);
    if (stage.city) {
      for (const road of CITIES[stage.city].streets) {
        const n = Math.ceil(road.length / 82);
        for (let i = 0; i < n; i++) {
          const step = ((i + .5) / n - .5) * road.length;
          const lane = i % 2 ? 9 : -9;
          const x = road.x + (road.eastWest ? step : lane);
          const z = road.z + (road.eastWest ? lane : step);
          this.stations.push({ x, z, distance: road.eastWest ? Math.PI / 2 : 0, seed: this.salt ^ Math.imul(73471, this.stations.length + 1) });
        }
      }
      if (stage.city === 'hikari') {
        let last = HIKARI_PASS[0];
        for (const point of HIKARI_PASS) {
          const dx = point.x - last.x, dz = point.z - last.z;
          if (dx * dx + dz * dz < 64 * 64) continue;
          const yaw = Math.atan2(-dx, -dz);
          this.stations.push({
            x: point.x + Math.cos(yaw) * 8, z: point.z - Math.sin(yaw) * 8,
            distance: yaw, seed: this.salt ^ Math.imul(73471, this.stations.length + 1)
          });
          last = point;
        }
      }
    }
    if (this.open) return;
    const spacing = stage.venue ? 58 : stage.flight ? 63 : stage.grandstands ? 64 : 39;
    const n = Math.ceil(track.length / spacing);
    for (let i = 0; i < n; i++) {
      const distance = (i + .52) * track.length / n;
      const { x, z } = track.position(distance);
      this.stations.push({ x, z, distance, seed: this.salt ^ Math.imul(73471, i + 1) });
    }
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private emit(kind: Shape, x: number, y: number, z: number, size: number, color: string,
    angle: number, phase: number, variation = 0) {
    if (this.used >= limit) return;
    const i = this.used++;
    this.home.setXYZW(i, x, y, z, phase);
    this.trait.setXYZW(i, kind, size, angle, variation);
    this.color.set(color);
    this.tint.setXYZ(i, this.color.r, this.color.g, this.color.b);
  }

  private verge(x: number, y: number, z: number, yaw: number) {
    const { verge, color, accent } = this.air;
    const phase = this.random() * tau;
    if (verge === 'flag') {
      // The pole and both cloth edges use the same origin and wind.
      const size = 1.08 + .27 * this.random();
      this.emit(S.MAST, x, y, z, size, '#afbbc4', yaw, phase);
      this.emit(S.FLAG, x, y, z, size, this.random() < .5 ? color : accent, yaw, phase);
      return;
    }
    if (verge === 'vent' || verge === 'pennants') {
      const w = this.track.roadWidth * .54;
      const roof = y + this.stage.venue!.height;
      for (let j = -5; j <= 5; j++) {
        const dx = Math.cos(yaw) * j * w / 5, dz = -Math.sin(yaw) * j * w / 5;
        const high = roof - (verge === 'vent' ? .4 : 1.1);
        this.emit(S.SIGNAL, x + dx, high, z + dz, w / 10 + .03, accent, yaw, phase + j * .63);
        this.emit(verge === 'vent' ? S.VENT : S.PENNANT, x + dx, high - .15, z + dz, 1.21, j % 2 ? color : accent, yaw, phase + j * .4);
      }
      return;
    }
    const plant = verge === 'reed' || verge === 'flower';
    const water = verge === 'water';
    const width = water ? 21 : plant ? 4.5 : 7;
    const number = plant ? 13 : water ? 15 : verge === 'butterfly' ? 5 : 9;
    for (let j = 0; j < number; j++) {
      const along = (this.random() - .5) * width;
      const lateral = (this.random() - .5) * (water ? 11 : 2.8);
      const px = x + Math.sin(yaw) * along + Math.cos(yaw) * lateral;
      const pz = z + Math.cos(yaw) * along - Math.sin(yaw) * lateral;
      const h = plant || water && this.open ? this.ground?.(px, pz) ?? this.track.surfaceHeight(px, pz) : y;
      if (!Number.isFinite(h) || (water && this.open && h > .04)) continue;
      const n = this.random();
      const size = (.7 + .65 * n) * (water ? 1.75 : plant ? (verge === 'reed' ? 1.46 : .93) :
        verge === 'paper' ? .235 : verge === 'butterfly' ? .168 : verge === 'seed' ? .066 : verge === 'sand' ? .31 : .125);
      const lift = water ? .15 : plant ? 0 : verge === 'butterfly' ? 1.38 + n : .26 + n * .53;
      this.emit(nearShapes[verge], px, h + lift, pz, size, this.random() < .43 ? color : accent,
        this.random() * tau, this.random() * tau, n);
    }
  }

  private skyline(x: number, y: number, z: number) {
    const { skyline: kind, color, accent } = this.air;
    if (kind === 'signal') return;
    const yaw = this.random() * tau;
    const phase = this.random() * tau;
    if (kind === 'lanterns' || kind === 'kites') {
      for (let i = 0; i < 5; i++) {
        const px = x + this.random() * 31 - 15, pz = z + this.random() * 31 - 15;
        const height = y + this.random() * 14;
        const seed = phase + i * .38;
        if (kind === 'lanterns') this.emit(S.LANTERN, px, height, pz, 1.21, '#ff8326', yaw + i, seed);
        else {
          this.emit(S.KITE, px, height, pz, 2.1, i % 2 ? color : '#e44a32', yaw, seed);
          this.emit(S.TAIL, px, height, pz, 2.1, accent, yaw, seed);
        }
      }
      return;
    }
    const plane = kind === 'glider' || kind === 'airliner';
    const count = plane || kind === 'hawk' ? 1 : kind === 'swifts' ? 7 : 5;
    const span = plane ? (kind === 'airliner' ? 11 : 8.4) : kind === 'hawk' ? 2.1 : kind === 'swifts' ? .84 : 1.46;
    for (let i = 0; i < count; i++) {
      // Stagger birds along the tangent, with the leader at the apex.
      const offset = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 4.7;
      this.emit(farShapes[kind], x, y + this.random() * 1.7, z, span, wingColors[kind], yaw, phase + i * 1.68, offset);
    }
  }

  private collect(cx: number, cz: number) {
    const { stage, stations, near, far } = this;
    near.count = far.count = 0;
    const stride = stage.flight ? 5 : stage.grandstands ? 6 : 8;
    const plane = this.air.skyline === 'airliner' || this.air.skyline === 'glider';
    const radius = stage.flight ? 280 : 168;
    for (let i = 0; i < stations.length; i++) {
      const { x, z, seed, distance } = stations[i];
      const range = (x - cx) ** 2 + (z - cz) ** 2;
      if (range < radius * radius) near.offer(range, x, z, distance, seed);
      if (!stage.venue && !this.open && (i - 2) % (stride * (plane ? 2 : 1)) === 0 && range < 680 ** 2)
        far.offer(range, x, z, distance, seed);
    }
    if (!this.open) return;
    this.grid(cx, cz, far, 328, 640);
    if (!stage.city) this.grid(cx, cz, near, stage.flight ? 151 : 77, stage.flight ? 275 : 161);
  }

  private grid(cx: number, cz: number, bucket: NearestSites, step: number, radius: number) {
    const half = Math.ceil(radius / step);
    const ix = Math.floor(cx / step), iz = Math.floor(cz / step);
    for (let i = ix - half; i <= ix + half; i++) for (let j = iz - half; j <= iz + half; j++) {
      this.seed = this.salt ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663);
      const x = (i + .24 + this.random() * .52) * step;
      const z = (j + .24 + this.random() * .52) * step;
      const range = (x - cx) ** 2 + (z - cz) ** 2;
      if (range < radius * radius) bucket.offer(range, x, z, 0, this.seed);
    }
  }

  private populate() {
    const { stage, track, point, near, far } = this;
    for (let i = 0; i < far.count; i++) {
      const site = far.sites[i];
      this.seed = site.seed;
      if (this.open) {
        const h = stage.city ? (stage.city === 'gotham' ? 158 : 76) : stage.flight ? 83 : 37;
        this.skyline(site.x, track.surfaceHeight(site.x, site.z) + h, site.z);
        continue;
      }
      const side = this.random() < .5 ? -1 : 1;
      track.positionInto(point, site.distance, side * (stage.flight ? 142 : 57 + this.random() * 32));
      const plane = this.air.skyline === 'airliner' || this.air.skyline === 'glider';
      const height = stage.flight ? stage.flight.ceiling + 22 : point.y + (plane ? 92 : this.air.skyline === 'lanterns' ? 12 : 34);
      this.skyline(point.x, height, point.z);
    }
    for (let i = 0; i < near.count; i++) {
      const site = near.sites[i];
      this.seed = site.seed;
      if (this.open) {
        this.verge(site.x, track.surfaceHeight(site.x, site.z), site.z, site.distance);
        continue;
      }
      const side = this.random() < .5 ? -1 : 1;
      const lane = stage.venue ? 0 : side * (stage.flight ? 11 : track.shoulderEdge + 4.9 + this.random() * 2.5);
      const yaw = track.positionInto(point, site.distance, lane);
      const { x, z } = point;
      if (this.air.verge === 'flag' || this.air.verge === 'flower' || this.air.verge === 'reed') {
        const road = track.project(x, z);
        if (Math.hypot(road.x - x, road.z - z) < track.shoulderEdge + 4.3) continue;
      }
      const y = stage.venue ? track.venueBounds!.floor : stage.flight ? stage.flight.floor :
        this.ground?.(x, z) ?? track.surfaceHeight(x, z);
      if (Number.isFinite(y)) this.verge(x, y, z, yaw);
    }
  }

  update(x: number, z: number) {
    if ((x - this.lastX) ** 2 + (z - this.lastZ) ** 2 >= 24 ** 2) {
      this.lastX = x; this.lastZ = z;
      this.used = 0;
      this.collect(x, z);
      this.populate();
      this.geometry.instanceCount = this.used;
      for (const attribute of [this.home, this.trait, this.tint]) {
        attribute.clearUpdateRanges();
        if (this.used) attribute.addUpdateRange(0, this.used * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    }
    this.visible = this.used > 0;
  }
}
