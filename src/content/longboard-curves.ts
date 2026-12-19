import curves from './longboard-curves.json';

/** Blender's normalized action tracks. Interpolate the baked samples without a per-frame mixer. */
export function motionCurve(name: keyof typeof curves, weight: number) {
  const values = curves[name];
  const frame = Math.min(1, Math.max(0, weight)) * (values.length - 1);
  const left = Math.min(Math.floor(frame), values.length - 2);
  return values[left] + (values[left + 1] - values[left]) * (frame - left);
}
