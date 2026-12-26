import { railBounds, railFootprint } from './track-collision';
import type { Race } from './race';
import type { TrackPoint } from './track';
import type { ContactListener, VehicleContact } from './vehicle-collision';

export interface Scrape extends TrackPoint {
  player: boolean;
  /** Only rail contacts have a fixed lane. */
  lane?: number;
  /** Speed into the rail, independent of travel along it. */
  railImpact?: number;
  heading: number;
  pitch: number;
  speed: number;
  lastContact: number;
}

// Keep a short tail at the last contact point so a single physics tick is
// still visible at 30 fps, even when an AI driver steers away immediately.
const TAIL = .1;
const tailTime = (hit: Scrape) => TAIL + .16 * Math.min(1, (hit.railImpact ?? 0) / 30);

function newScrape(player: boolean): Scrape {
  return { player, x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, lastContact: 0 };
}

export function scrapeStrength(scrape: Scrape, elapsed: number) {
  const fade = 1 - Math.max(0, elapsed - scrape.lastContact) / tailTime(scrape);
  const strength = Math.max(Math.abs(scrape.speed) / 100, (scrape.railImpact ?? 0) / 34);
  return Math.min(1, strength) * Math.max(0, fade);
}

/** Only travel along the steel sustains the rasp after the initial clang. */
export function railSlideStrength(hit: Scrape, elapsed: number) {
  const speed = Math.abs(hit.speed);
  if (speed < .5) return 0;
  const fade = Math.max(0, 1 - Math.max(0, elapsed - hit.lastContact) / TAIL);
  return Math.sqrt(Math.min(1, speed / 100)) * fade;
}

function sampleRail(race: Race, id: string, body: Pick<Race, 'vehicle' | 'distance' | 'lane' | 'speed' | 'airborne' | 'railImpact' | 'heading' | 'driftAngle'>,
  enabled: boolean, travelHeading?: number) {
  const { scrapes, track, elapsed } = race;
  const { distance, lane, vehicle, railImpact: impact } = body;
  const rider = vehicle.mode === 'longboard' || vehicle.mode === 'bicycle';
  if (!enabled || body.airborne || (Math.abs(body.speed) < .5 && impact < .5)) {
    scrapes.delete(id);
    return;
  }
  const previous = scrapes.get(id);
  // Once sliding, tolerate tiny changes in the sampled edge on a bend.
  // A rider approaching the rail must still make actual contact first.
  const sliding = rider && previous?.lane !== undefined && previous.lane * lane > 0;
  const gap = track.boundaryEdge - Math.abs(lane) - (sliding ? .045 : .001);
  if (gap > railBounds(vehicle).radius * track.vehicleScale) return;
  const roadHeading = track.headingAt(distance);
  const { extent, along } = railFootprint(vehicle, body.heading + body.driftAngle - roadHeading, lane, track.vehicleScale);
  if (gap > extent) return;
  // AI speed is already measured along the course. A player can reverse
  // or point straight into the wall with almost no motion along it.
  const speed = travelHeading === undefined ? body.speed : body.speed * Math.cos(travelHeading - roadHeading);
  if (Math.abs(speed) < .5 && impact < .5) { scrapes.delete(id); return; }
  if (race.damage.enabled && vehicle.mode === 'car' && Math.abs(speed) >= 4) {
    const yaw = body.heading + body.driftAngle - roadHeading, side = Math.sign(lane);
    race.damage.wall(id, vehicle, elapsed, 0, side * Math.cos(yaw), side * Math.sin(yaw), Math.abs(speed));
  }
  const hit = previous ?? newScrape(id === 'player');
  // Carry a short impulse through the next ticks even if a shove has already stopped.
  hit.railImpact = Math.max(impact, (hit.railImpact ?? 0) * Math.exp(-12 * (elapsed - hit.lastContact)));
  hit.lane = Math.sign(lane) * track.boundaryEdge;
  hit.heading = track.positionInto(hit, distance + along, hit.lane);
  hit.y += vehicle.mode === 'bicycle' ? .75 : vehicle.mode === 'car' ? .71 : .51;
  hit.pitch = Math.atan(track.grade(distance + along));
  hit.speed = speed;
  hit.lastContact = elapsed;
  if (!previous) scrapes.set(id, hit);
}

// Project the contacting face (or corner for an angled car) onto the
// collision normal and tangent. Clipping both faces locates the shared seam.
function face(body: VehicleContact['a'], nx: number, nz: number, side: number, ahead: number) {
  const x = body.position.x + body.vx * ahead, z = body.position.z + body.vz * ahead;
  const f = body.fx * nx + body.fz * nz, r = body.rx * nx + body.rz * nz;
  const normal = x * nx + z * nz + side * (Math.abs(f) * body.halfLength + Math.abs(r) * body.halfWidth);
  let center = -x * nz + z * nx, span = 0;
  if (Math.abs(f) < .001) span += body.halfLength;
  else center -= side * Math.sign(f) * r * body.halfLength;
  if (Math.abs(r) < .001) span += body.halfWidth;
  else center += side * Math.sign(r) * f * body.halfWidth;
  return { normal, low: center - span, high: center + span, y: body.position.y + body.vy * ahead };
}

export function vehicleScrapes(race: Race, start: number): ContactListener {
  return ({ a, b, nx, nz }, elapsed, ahead) => {
    // A direct bumper impact has no sideways sliding. A door swipe can
    // produce sparks even when both cars have the same forward speed.
    const va = -a.vx * nz + a.vz * nx, vb = -b.vx * nz + b.vz * nx;
    const fasterA = Math.abs(va) >= Math.abs(vb);
    const speed = fasterA ? va : vb;
    const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    const sliding = Math.abs(speed) >= .5 && (Math.abs(va - vb) >= .25 || closing >= .15);
    if (!sliding && (closing <= 0 || !race.damage.enabled)) return;
    const left = face(a, nx, nz, 1, ahead), right = face(b, nx, nz, -1, ahead);
    const normal = (left.normal + right.normal) * .5;
    const tangent = (Math.max(left.low, right.low) + Math.min(left.high, right.high)) * .5;
    const bottom = Math.max(left.y, right.y), top = Math.min(left.y + a.height, right.y + b.height);
    if (top <= bottom) return;
    const x = normal * nx - tangent * nz, z = normal * nz + tangent * nx;
    const y = bottom + .45 * (top - bottom);
    // A square hit has no sparks. Split the closing speed by mass before
    // the solver applies restitution or the pair separates.
    const slide = Math.abs(va - vb);
    if (race.damage.enabled && (closing > 0 || slide >= 4)) {
      const impulse = Math.max(0, closing) / (a.inverseMass + b.inverseMass);
      race.damage.contact(a, start + elapsed, ahead, impulse * a.inverseMass, x, y, z, nx, nz, slide);
      race.damage.contact(b, start + elapsed, ahead, impulse * b.inverseMass, x, y, z, -nx, -nz, slide);
    }
    if (!sliding) return;
    const key = a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id;
    const previous = race.scrapes.get(key);
    // A pile-up can revisit the same pair many times in a single tick.
    if (previous && previous.lastContact === start + elapsed && Math.abs(previous.speed) >= Math.abs(speed)) return;
    const hit = previous ?? newScrape(a.id === 'player' || b.id === 'player');
    hit.x = x; hit.z = z; hit.y = y;
    hit.heading = Math.atan2(nz, -nx);
    hit.pitch = Math.atan((fasterA ? a.vy : b.vy) / speed);
    hit.speed = speed;
    hit.lastContact = start + elapsed;
    if (!previous) race.scrapes.set(key, hit);
  };
}

/** Sample after pack collisions and falls, including spectator-only ticks. */
export function updateScrapes(race: Race) {
  for (const [id, hit] of race.scrapes) {
    if (race.elapsed - hit.lastContact >= tailTime(hit)) race.scrapes.delete(id);
  }
  sampleRail(race, 'player', race, !race.spectating && !race.isAircraft && !race.downhillTraffic?.fall, race.travelHeading);
  for (const car of race.opponents.cars) {
    sampleRail(race, car.id, car, car.active && car.finishTime === null && !car.fall);
  }
}
