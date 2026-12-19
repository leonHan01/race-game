/** Apparent wind from riding speed in m/s. Presentation only, including during a slide. */
export function windLoad(speed: number) {
  const v = Math.max(0, speed - 1);
  // Pick up the breeze early, but keep 40% of the response for the full
  // downhill speed range (roughly 100 m/s with nitro).
  return .6 * v / Math.hypot(v, 14) + .4 * Math.min(1, v / 100);
}
