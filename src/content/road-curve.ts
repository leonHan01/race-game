interface Point { x: number; y: number; z: number }
const STEPS = 70;

function catmull(a: number, b: number, c: number, d: number, t: number) {
  return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
}

// Road distance is measured on the horizontal projection, including the bend arcs.
export function roadCurve(controls: readonly Point[], closed: boolean) {
  const points: Point[] = [], distances = [0];
  const control = (index: number) => controls[closed ? (index + controls.length) % controls.length : Math.max(0, Math.min(index, controls.length - 1))];
  for (let segment = 0; segment < controls.length - (closed ? 0 : 1); segment++) {
    const a = control(segment - 1);
    const b = controls[segment];
    const c = control(segment + 1);
    const d = control(segment + 2);
    for (let i = 0; i < STEPS; i++) {
      const t = i / STEPS;
      points.push({ x: catmull(a.x, b.x, c.x, d.x, t), y: catmull(a.y, b.y, c.y, d.y, t), z: catmull(a.z, b.z, c.z, d.z, t) });
    }
  }
  points.push({ ...controls[closed ? 0 : controls.length - 1] });
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    distances.push(distances[i - 1] + Math.hypot(q.x - p.x, q.z - p.z));
  }
  return { points, distances, length: distances[distances.length - 1] };
}

/** Scale a surveyed plan to the stage mileage, then ease the gradient towards the valley. */
export function mountainRoad(plan: [number, number][], drop: number, length?: number, valley = 45) {
  const controls = plan.map(([x, z]) => ({ x, z, y: 0 }));
  const curve = roadCurve(controls, false);
  const scale = length ? length / curve.length : 1;
  return controls.map(({ x, z }, i) => {
    const t = curve.distances[i * STEPS] / curve.length;
    const y = valley + drop * (1 - t) * (1 - .24 * t);
    return { x: x * scale, y, z: plan[0][1] + (z - plan[0][1]) * scale };
  });
}
