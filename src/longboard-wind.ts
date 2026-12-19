/** Apparent wind from riding speed in m/s. Presentation only, including during a slide. */
export function windLoad(speed: number) {
  const v = Math.max(0, speed - 1);
  return v / Math.hypot(v, 20);
}
