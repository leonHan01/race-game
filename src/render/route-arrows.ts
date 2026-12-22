import { Color, Vector3, type Vector4 } from 'three';
import type { VehiclePose } from '../presentation';
import type { Race } from '../simulation/race';
import { routeSignal, type RouteSections } from '../simulation/route-signal';

const baseReach = 90;
const lookAheadSeconds = 2.5;
const green = new Color(.012, .95, .12), cyan = new Color(0, .81, .96);
const orange = new Color(1, .27, .005), red = new Color(1, .018, .008);

// Shared colour uniform. Use race time so a pause freezes both the confirmation
// window and the fade, regardless of how frequently the scene is repainted.
export class RouteArrowTint {
  readonly value = cyan.clone();
  private current = 0;
  private pending = 0;
  private since = 0;
  private last = 0;

  reset() {
    this.current = this.pending = this.since = this.last = 0;
    this.value.copy(cyan);
  }

  update(signal: number, time: number) {
    if (time < this.last) this.reset();
    const dt = time - this.last;
    this.last = time;
    if (signal !== this.pending) {
      // Alternating lower levels should not hold a stale red indefinitely.
      if (signal >= this.current || this.pending >= this.current) this.since = time;
      this.pending = signal;
    }
    // Escalate promptly, but require a sustained improvement before clearing a warning.
    const delay = signal === 2 ? 0 : signal === 1 && this.current < 1 ? .1 : this.current > 0 ? .45 : .3;
    if (time - this.since >= delay) this.current = signal;
    const target = this.current === 2 ? red : this.current === 1 ? orange : this.current === -1 ? green : cyan;
    const duration = this.current === 2 ? .06 : this.current === 1 ? .14 : .22;
    this.value.lerp(target, 1 - Math.exp(-dt / duration));
  }
}

// Hold the last affected road section during the colour fade. Only the
// distances uploaded to the shader are relative to the moving vehicle.
export class RouteArrowColors {
  readonly straight = new RouteArrowTint();
  readonly bend = new RouteArrowTint();
  readonly bounds = { value: new Vector3() };
  readonly sections: RouteSections = { start: 0, end: 0, straightEnd: 0, accelerate: false };

  reset() {
    this.straight.reset();
    this.bend.reset();
    this.sections.start = this.sections.end = this.sections.straightEnd = 0;
    this.sections.accelerate = false;
    this.bounds.value.set(0, 0, 0);
  }

  update(signal: number, time: number, distance: number) {
    this.straight.update(this.sections.accelerate ? -1 : 0, time);
    this.bend.update(Math.max(0, signal), time);
    const { start, end, straightEnd } = this.sections;
    this.bounds.value.set(start - distance, end - distance, straightEnd - distance);
  }
}

// One shared uniform for all visible road chunks: progress, signal, scroll in
// arrow intervals and visible distance. A zero range turns the guide off.
export function updateRouteArrows(target: Vector4, race: Race, pose: Pick<VehiclePose, 'distance' | 'elapsed' | 'speed'>,
  reduced: boolean, colors?: RouteArrowColors) {
  if (race.isFree || race.isAircraft || race.spectating || race.phase === 'menu' || race.phase === 'finished') {
    target.w = 0;
    return;
  }
  const { track } = race;
  const distance = pose.distance;
  // Use the same interpolated speed as the car. A fixed lead keeps the next
  // turn visible at launch, then add the distance travelled in 2.5 seconds.
  const reach = baseReach + Math.max(0, pose.speed) * lookAheadSeconds;
  const remaining = Math.min(reach, Math.max(0, track.length - distance));
  const time = race.countdown > 0 ? -race.countdown : pose.elapsed;
  const signal = routeSignal(race, remaining, colors?.sections);
  target.set(distance, signal, reduced ? 0 : (time * .55) % 1, remaining);
  colors?.update(signal, pose.elapsed, distance);
}

// Use the pavement's metre coordinates and pixel footprints. Painting after
// tone mapping keeps the cyan legible under floodlights and on wet asphalt.
export const routeArrowPaint = /* glsl */ `
  if (routeArrows.w > 0.) {
    float ahead = metres.y - routeArrows.x;
    if (ahead > 3. && ahead < routeArrows.w) {
      float scale = clamp(halfRoad * .19, .67, 1.) * (1. + .35 * smoothstep(65., 155., ahead));
      float across = abs(metres.x);
      if (across < 1.2 * scale) {
        // Fold the two wings around a tip pointing towards increasing distance.
        float along = metres.y + 1.55 * across;
        float phaseOffset = (fract(along * arrowRate - routeArrows.z + .5) - .5) / arrowRate;
        float gap = abs(phaseOffset);
        float edge = across - .86 * scale;
        float stroke = 1.44 * (.41 * scale - .16 * across);
        float pixel = span + 1.55 * footprint;
        float ink = clamp(.5 + (stroke - gap) / pixel, 0., min(1., 2. * stroke / pixel))
                  * clamp(.5 - edge / footprint, 0., 1.);
        float halo = 1. - smoothstep(0., .32 * scale, max(edge, gap - stroke));
        float fade = smoothstep(3., 8., ahead)
                   * smoothstep(0., max(4., .275 * routeArrows.w), routeArrows.w - ahead);
        // Both wings use the same tip position even at a colour boundary.
        float tip = ahead + 1.55 * across - phaseOffset;
        float straight = smoothstep(0., 4., routeSections.z - tip);
        float warning = smoothstep(0., 3., min(tip - routeSections.x, routeSections.y - tip));
        vec3 baseArrow = mix(vec3(0., .81, .96), routeTint, straight);
        vec3 arrowColor = mix(baseArrow, bendTint, warning);
        // When a pixel spans several arrows, keep a steady band of colour
        // so the moving gaps don't flicker or disappear on the horizon.
        float distant = smoothstep(.55, 1.3, pixel * arrowRate);
        float band = (.44 + .24 * warning) * clamp(.5 - edge / footprint, 0., 1.);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, arrowColor, fade * mix(.84 * ink + .14 * halo, band, distant));
      }
    }
  }
`;
