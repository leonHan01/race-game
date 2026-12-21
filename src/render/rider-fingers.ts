import * as THREE from 'three';

/** Two shapes carry a delayed curl from thumb to little finger.
 * The detailed glove points down -Z with its palm facing -Y. */
export function bakeFingerCurl(glove: THREE.Mesh, right: boolean) {
  const g = glove.geometry;
  const { position, normal } = g.attributes;
  // Absolute targets keep the glove bounds on the fixed palm contact plane.
  const shapes = [position.clone(), position.clone()];
  const normals = [normal.clone(), normal.clone()];
  // Flexion in radians. The shorter outer fingers bend a little more.
  const flex = [.065, .095, .11, .125, .145];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * (right ? -1 : 1), reach = -position.getZ(i);
    // Beyond the puck the four fingers are separate. The thumb branches
    // earlier, outside the palm's 44 mm half-width.
    const thumb = x > .045 && reach < .063;
    const length = reach - (thumb ? .025 : .055);
    if (length <= 0) continue;
    const digit = thumb ? 0 : x > .022 ? 1 : x > 0 ? 2 : x > -.022 ? 3 : 4;
    const y = position.getY(i) - (thumb ? -.011 : .004);
    const angle = flex[digit] * THREE.MathUtils.smoothstep(length, 0, .024);
    // Small rotations about the knuckle, including the normal on each
    // side of a material seam. Only two weights need updating per frame.
    const delay = digit * .34;
    for (let k = 0; k < 2; k++) {
      const turn = angle * (k ? -Math.sin(delay) : Math.cos(delay));
      shapes[k].setY(i, position.getY(i) - turn * length);
      shapes[k].setZ(i, position.getZ(i) - turn * y);
      normals[k].setY(i, normal.getY(i) + turn * normal.getZ(i));
      normals[k].setZ(i, normal.getZ(i) - turn * normal.getY(i));
    }
  }
  g.morphTargetsRelative = false;
  g.morphAttributes.position = shapes;
  g.morphAttributes.normal = normals;
  glove.updateMorphTargets();
}

export function flutterFingers(glove: THREE.Mesh, strength: number, beat: number, ripple: number) {
  const weights = glove.morphTargetInfluences;
  if (!weights) return;
  if (!strength) {
    weights[0] = weights[1] = 0;
    return;
  }
  // Follow the wrist a fraction late, with a smaller ripple on the fingertips.
  weights[0] = strength * (.76 * Math.sin(beat - .32) + .24 * Math.sin(ripple));
  weights[1] = strength * (.76 * Math.cos(beat - .32) + .24 * Math.cos(ripple));
}
