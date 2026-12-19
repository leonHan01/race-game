import * as THREE from 'three';
import type { VehicleId } from '../content/vehicles';
import type { VehiclePose } from '../presentation';
import { flightBank, flightGates, FLIGHT_CLEARANCE } from '../simulation/flight';
import { movingFlightGate } from '../simulation/air-obstacles';
import { SQUAD } from '../simulation/air-combat';
import type { Race } from '../simulation/race';
import { clamp } from '../simulation/track';

/** Follow the pilot's turn, keeping the horizon independent of aerobatic rolls. */
export class FlightView {
  bank = 0;
  fov = 64;

  reset() { this.bank = 0; this.fov = 64; }

  frame(pose: VehiclePose, position: THREE.Vector3, look: THREE.Vector3, low: boolean,
    aspect: number, boost: number, dt: number, reduced: boolean, riderId?: VehicleId) {
    const p = pose.position;
    const speed = reduced ? 0 : THREE.MathUtils.smoothstep(pose.speed, 15, 280);
    const rush = reduced ? 0 : boost;
    const target = reduced ? 0 : flightBank(pose.steerVisual) * (low ? 0.12 : 0.18);
    this.bank = reduced ? 0 : THREE.MathUtils.damp(this.bank, target, 8, clamp(dt, 0, 0.1));
    this.fov = (low ? 72 : 62) + speed * 8 + rush * 10;

    const fx = -Math.sin(pose.heading), fz = -Math.cos(pose.heading);
    // Rise above the tail in a dive, and stay clear of the river in a climb.
    const pitch = Math.sin(pose.pitch);
    if (riderId && !low) {
      const tailRoom = riderId === 'cloud' ? 1.65 : riderId === 'sword' ? 1.32 : riderId === 'carpet' ? .58 : 0;
      // Pull back through a roll so the helmet has room below the deck.
      const inverted = (1 - Math.cos(pose.flightRoll + flightBank(pose.steerVisual))) * .5;
      const distance = 5.4 + tailRoom + .5 * speed + 4 * clamp(1 - aspect, 0, 1) + 2.4 * inverted + 6 * Math.max(0, pitch) ** 2;
      position.set(p.x - fx * distance, p.y + 2.24 + .16 * speed - pitch * 1.65, p.z - fz * distance);
      look.set(p.x + fx * 55, p.y - .5 + pitch * 17, p.z + fz * 55);
      return;
    }
    // Leave space below the tail for an inverted aircraft climbing at low speed.
    const distance = low ? -2.1 : 13.5 + 3 * clamp(1 - aspect, 0, 1) + speed * 1.5 + 12 * Math.max(0, pitch) ** 2;
    const height = low ? 1.65 + pitch * 2.1 : 3.85 + speed * 0.4 - pitch * 3.6;
    position.set(p.x - fx * distance, p.y + height, p.z - fz * distance);
    look.set(p.x + fx * 55, p.y + (low ? 1 : 0.8) + pitch * (low ? 27 : 17),
      p.z + fz * 55);
  }
}

/** The instantaneous flight path extended to the next gate plane, in screen coordinates. */
export class FlightCue {
  readonly drones = Array.from({ length: SQUAD }, () => new THREE.Vector3());
  readonly point = new THREE.Vector3();
  visible = false;
  state: 'neutral' | 'aligned' | 'adjust' = 'neutral';

  update(camera: THREE.PerspectiveCamera, pose: VehiclePose, race: Race) {
    this.visible = false; this.state = 'neutral';
    const combat = race.challenge.combat;
    if (combat) {
      const p = pose.position;
      this.point.set(p.x - Math.sin(pose.heading) * 145, p.y + 0.55 + 145 * pose.pitch * 0.36,
        p.z - Math.cos(pose.heading) * 145).project(camera);
      combat.drones.forEach((d, i) => this.drones[i].set(
        d.x - race.position.x + p.x, d.y - race.position.y + p.y, d.z - race.position.z + p.z).project(camera));
      return;
    }
    if (race.isFree || !race.isFlying || race.spectating || race.phase !== 'racing' || pose.speed < 5) return;
    const index = race.splits.length;
    const gate = flightGates(race.track)[index];
    if (!gate) return;
    const p = pose.position;
    const fx = -Math.sin(pose.heading), fz = -Math.cos(pose.heading);
    const approach = fx * gate.tx + fz * gate.tz;
    const gap = (gate.x - p.x) * gate.tx + (gate.z - p.z) * gate.tz;
    if (approach <= 0.1 || gap < 8) return;
    const distance = gap / approach;
    const time = distance / pose.speed;
    this.point.set(p.x + fx * distance, p.y + race.flight.verticalSpeed * time, p.z + fz * distance);
    const target = race.eventId === 'air-obstacles' ? movingFlightGate(race.track, index, pose.elapsed + time) : gate;
    const radius = race.track.definition.flight!.radius - FLIGHT_CLEARANCE;
    this.state = time > 4 ? 'neutral' : this.point.distanceToSquared(target) <= radius * radius ? 'aligned' : 'adjust';
    this.point.project(camera);
    this.visible = Math.abs(this.point.x) < 0.93 && Math.abs(this.point.y) < 0.85 && Math.abs(this.point.z) < 1;
  }
}
