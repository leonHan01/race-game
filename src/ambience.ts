import { MathUtils, Vector3, type Camera } from 'three';
import type { Track } from './simulation/track';
import type { StageDefinition } from './content/stages';
import type { Weather } from './settings';

export interface PassSources {
  tunnel: number;
  entrance: { x: number; z: number };
  falls: { x: number; y: number; z: number };
}

// Share the camera's position relative to the pass with the weather and sound
// systems, including reversing and independent cameras in free exploration.
export class Ambience {
  rain = false;
  birds = false;
  tunnel = 0;
  water = 0;
  pan = 0;
  private readonly right = new Vector3();

  configure(stage: StageDefinition, weather: Weather) {
    this.rain = weather.rain;
    this.birds = !weather.rain && !weather.night && !stage.city && !stage.venue && !stage.flight
      && stage.theme.density > .06 && stage.surfaceCode !== 'SNOW' && !stage.grandstands;
    this.tunnel = this.water = this.pan = 0;
  }

  listen(camera: Camera, track: Track, sources: PassSources | undefined, offsetX: number, offsetZ: number) {
    if (!sources) return;
    const { entrance, tunnel, falls } = sources;
    const x = camera.position.x - offsetX, y = camera.position.y, z = camera.position.z - offsetZ;
    const { smoothstep } = MathUtils;
    this.tunnel = 0;
    if (Math.abs(x - entrance.x) < 55 && Math.abs(z - entrance.z) < 55) {
      const road = track.project(x, z);
      this.tunnel = (1 - smoothstep(Math.abs(road.distance - tunnel), 27, 40))
        * (1 - smoothstep(Math.abs(road.lane) / track.shoulderEdge, .94, 1.2))
        * (1 - smoothstep(Math.abs(road.y - y), 6, 10));
    }
    const dx = falls.x - x, dz = falls.z - z;
    const distance = Math.hypot(dx, falls.y - y, dz);
    this.water = (1 - smoothstep(distance, 20, 106)) * (1 - this.tunnel);
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.pan = .84 * (dx * this.right.x + dz * this.right.z) / Math.max(1, distance);
  }
}
