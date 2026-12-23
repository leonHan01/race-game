import type { Track } from './track';
import { TrailFeatures } from './trail-features';
import { trailDistance } from './free-roam';
import { marshOffset } from './mud-flats';

function smooth(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Same 32-bit cell mixer on CPU and GPU. Float hashes diverge after a few
// kilometres, which can put a visible pothole under the wrong wheel.
export function pitSeed(x: number, y: number) {
  let h = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

const profiles = new WeakMap<Track, RoadProfile>();
export function roadProfile(track: Track) {
  let profile = profiles.get(track);
  if (!profile) {
    profile = new RoadProfile(track);
    profiles.set(track, profile);
  }
  return profile;
}

/** Wheel-scale relief in metres relative to the existing track/flight datum.
 * Aggregate finer than a tyre's footprint stays in the shader. */
export class RoadProfile {
  readonly features?: TrailFeatures;
  readonly pitRate: number;
  readonly lapCells: number;
  readonly originX: number;
  readonly originY: number;
  readonly rippleRate: number;
  readonly jointRate: number;
  readonly rutDepth: number;
  readonly roughness: number;
  private readonly paved: boolean;
  private readonly concrete: boolean;
  private readonly start: number;
  private readonly step: number;
  private readonly rows: number;
  private readonly rates: number[];
  private readonly wear: Float32Array;

  constructor(private readonly track: Track) {
    const { surfaceCode: code, venue } = track.definition;
    const rate = (period: number) => track.closed ? Math.round(track.length / period) / track.length : 1 / period;
    this.pitRate = rate(8);
    this.lapCells = track.closed ? Math.round(track.length / 8) : 0;
    this.originX = track.length % 113;
    this.originY = track.length % 271;
    this.rippleRate = rate(2 * Math.PI / 11) * 2 * Math.PI;
    this.jointRate = rate(5);
    this.concrete = code === 'CONCRETE';
    this.paved = code === 'ASPHALT' || this.concrete;
    const packed = code === 'CLAY' || code === 'HARDPACK';
    // The road shader reads these same values for the visible ridges and ruts.
    const trail = track.definition.trailRoughness ?? 0;
    if (track.definition.bikeTrail && trail) this.features = new TrailFeatures(track);
    this.rutDepth = (packed ? .022 : code === 'LOOSE DIRT' || code === 'SNOW' ? .053 : .037) + .022 * trail;
    this.roughness = (this.paved ? .004 : packed ? .009 : /QUARRY|VOLCANIC|RIDGE/.test(code) ? .021 : .015) + .014 * trail;
    this.start = track.closed ? 0 : venue ? -24 : -130;
    const span = track.length + (track.closed ? 0 : venue ? 32 : 100) - this.start;
    const pitch = track.roadStep;
    this.rows = Math.ceil(span / pitch - 1e-9);
    this.step = track.mountainPass ? span / this.rows : pitch;
    this.rates = [.089, .047, .042, .057, .073, .037].map(r => rate(2 * Math.PI / r) * 2 * Math.PI);
    this.wear = new Float32Array(4 * (this.rows + 1));
  }

  // Sample each cross-section once. Adjacent wheels, opponents and the
  // ribbon all use the same piecewise-linear bend and tyre path.
  private row(index: number) {
    const i = index * 4;
    if (!this.wear[i + 1]) {
      const d = index === this.rows && this.track.closed ? 0 : this.start + index * this.step;
      const bend = Math.max(-1, Math.min(1, this.track.curvature(d) * 61));
      const r = this.rates;
      this.wear[i] = (-.48 * bend + .096 * Math.sin(r[0] * d)) * this.track.roadWidth / 12;
      this.wear[i + 1] = .4 + .48 * Math.abs(bend) + .12 * Math.cos(r[1] * d);
      this.wear[i + 2] = .26 * Math.sin(r[2] * d) + .14 * Math.cos(r[3] * d);
      this.wear[i + 3] = .76 + .32 * Math.sin(r[4] * d) + .18 * Math.cos(r[5] * d);
    }
    return i;
  }

  writeWear(target: Float32Array) {
    const rows = target.length / 8 - 1;
    for (let n = 0; n <= rows; n++) {
      const i = this.row(Math.round(n * this.rows / rows));
      for (let k = 0; k < 4; k++) target[8*n+k] = target[8*n+k+4] = this.wear[i+k];
    }
  }

  private pit(x: number, d: number, damage: number) {
    const u = x * .2 + this.originX, v = d * this.pitRate + this.originY;
    const ix = Math.floor(u), iy = Math.floor(v);
    const seed = pitSeed(ix, this.lapCells ? iy % this.lapCells : iy);
    const z = (seed >>> 20 & 1023) / 1024;
    const strength = smooth(.68, .96, z + .12 * damage);
    if (!strength) return 0;
    const a = (seed & 1023) / 1024, b = (seed >>> 10 & 1023) / 1024;
    const py = (v - iy - .5 - (b - .5) * .58) / this.pitRate;
    if (Math.abs(py) > 1.1) return 0;
    const px = (u - ix - .5 - (a - .5) * .58) * 5 + (b - .5) * py;
    if (Math.abs(px) > .95) return 0;
    const r = .17 + a * .28;
    const bed = Math.sqrt((1.15 * px) ** 2 + (.83 * py) ** 2) - r;
    const chip = Math.sqrt((px - r * (z - .5)) ** 2 + (py - r * 1.14) ** 2) - .54 * r;
    const edge = Math.min(bed, chip);
    return strength * (.012 * (1 - smooth(.015, .12, Math.abs(edge - .045))) - .043 * (1 - smooth(-.11, .045, edge)));
  }

  height(x: number, distance: number) {
    const track = this.track;
    if (track.definition.surfaceCode === 'WOOD') return 0;
    if (track.definition.freeRoam) return trailRelief(x, distance, track.definition.offroad);
    let d = distance;
    if (track.closed && (d < 0 || d >= track.length)) d -= Math.floor(d / track.length) * track.length;
    const at = Math.max(0, Math.min(this.rows, (d - this.start) / this.step));
    const n = Math.min(this.rows - 1, Math.floor(at));
    const i = this.row(n), j = this.row(n + 1);
    const t = track.closed && n === this.rows - 1 ? (d - n * this.step) / (track.length - n * this.step) : at - n;
    const w = this.wear;
    const shoulder = Math.abs(x) > track.roadWidth / 2;
    const shift = shoulder ? 0 : w[i] + t * (w[j] - w[i]);
    const pressure = w[i+1] + t * (w[j+1] - w[i+1]);
    const damage = w[i+3] + t * (w[j+3] - w[i+3]);
    if (shoulder && (track.mountainPass || track.definition.venue)) return 0;
    let h = this.pit(x, d, shoulder ? 0 : damage);
    if (this.features) h += this.features.height(x, d);
    // A longer broken wave survives the tyre footprint at racing speed.
    h += this.roughness * Math.sin(2 * Math.PI * this.jointRate * d + 1.7 * x) * Math.cos(.87 * x + shift);
    if (shoulder) return h;
    if (this.paved) {
      const tire = Math.abs(Math.abs(Math.abs(x - shift) - track.roadWidth * .25) - .83);
      if (this.concrete) {
        const joint = Math.min(Math.abs(x - Math.round(x / 4) * 4),
          Math.abs(d * this.jointRate - Math.round(d * this.jointRate)) / this.jointRate);
        h -= .006 * (1 - smooth(0, .11, joint));
      }
      return h - .012 * (1 - smooth(.05, .54, tire)) * pressure;
    }
    const rut = Math.abs(Math.abs(Math.abs(x - shift) - 1.68) - .82);
    const compact = (1 - smooth(.09, .41, rut)) * (.59 + .57 * pressure);
    const ridge = 1 - smooth(.015, .17, Math.abs(rut - .44));
    return h + this.rutDepth * (.4 * ridge - compact) + .006 * Math.sin(this.rippleRate * d + 1.7 * x) * pressure;
  }
}

// The large terrain triangles already supply the grade and the mud depth.
// Only add the smaller grooves and displaced ridges at each tyre contact.
export function trailRelief(x: number, z: number, kind?: 'granite' | 'mud') {
  // Granite already has ruts and craters baked into terrainSurface().
  if (kind === 'granite') return 0;
  const mud = kind === 'mud';
  const lane = mud ? Math.abs(marshOffset(x,z)) : trailDistance(x,z);
  const rut = Math.abs(lane - (mud ? 1.05 : 1.02));
  const bed = (mud ? .018 : .048) * (1 - smooth(mud ? .19 : .12, .4, rut));
  const rim = (mud ? .009 : .024) * (1 - smooth(.02, .17, Math.abs(rut - (mud ? .48 : .44))));
  return rim - bed + .012 * Math.sin((x + z) * Math.PI / 2) * Math.cos((x - z) * Math.PI / 4);
}
