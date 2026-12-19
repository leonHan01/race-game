import * as THREE from 'three';
import { CARPET, cloudLobes, type MagicRide } from '../content/magic-rides';
import { mountFlyingRider } from './skyboard';
import { buildFlyingSword } from './flying-sword';
import { mergeVehicleGeometry, vehicleSurface } from './vehicle-geometry';

/** Embroidery and fringe use the same wave as the cloth. The central foot patch stays still. */
function wovenCarpet(deck: THREE.Group, paint: THREE.Material, gold: THREE.Material, ghost?: THREE.Material) {
  const { halfWidth: w, halfLength: l } = CARPET;
  const silk = ghost ?? new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .68 });
  const navy = new THREE.Color('#28184f'), jade = new THREE.Color('#02b8bb'), ivory = new THREE.Color('#fff1c7');
  const parts = [paint, gold, silk].map(material => ({
    material, points: [] as number[], indices: [] as number[], colors: [] as number[],
  }));
  function patch(layer: number, x: number, z: number, width: number, length: number, height: number,
    tint?: THREE.Color, twist = 0) {
    const { points, indices, colors } = parts[layer];
    const nx = Math.ceil(width / .14), nz = Math.ceil(length / .105);
    const co = Math.cos(twist), si = Math.sin(twist);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = width * (i / nx - .5), v = length * (j / nz - .5);
      const n = points.length / 3;
      points.push(x + u * co - v * si, height, z + v * co + u * si);
      if (tint) colors.push(tint.r, tint.g, tint.b);
      if (i < nx && j < nz) {
        const b = n + nx + 1;
        indices.push(n, b, n + 1, n + 1, b, b + 1);
      }
    }
  }
  patch(0, 0, 0, w * 2, l * 2, 0);
  // Double gold piping around a dark diamond border.
  for (const s of [-1, 1]) {
    for (const inset of [.022, .16]) {
      patch(1, s * (w - inset), 0, .026, 2 * (l - inset), .006);
      patch(1, 0, s * (l - inset), 2 * (w - inset) + .025, .026, .006);
    }
    patch(2, s * (w - .09), 0, .106, 2 * (l - .04), .005, navy);
    patch(2, 0, s * (l - .09), 2 * (w - .14), .106, .005, navy);
    for (let j = -8; j <= 8; j++) patch(2, s * (w - .09), j * .14, .069, .069, .013, j % 2 ? jade : ivory, Math.PI / 4);
    for (let j = -3; j <= 3; j++) patch(2, j * .145, s * (l - .09), .07, .07, .013, j % 2 ? ivory : jade, Math.PI / 4);
    for (let j = -14; j <= 14; j++) {
      const length = Math.abs(j) === 14 ? .25 : .105 + .026 * Math.cos(j * 1.6);
      patch(1, j * .046, s * (l + length / 2 - .008), .024, length, 0);
    }
    for (const side of [-1, 1]) {
      patch(0, side * .644, s * (l + .197), .068, .15, .002);
      patch(1, side * .644, s * (l + .148), .078, .04, .01);
    }
  }
  // Eight-point medallions at each end stay visible from the chase camera.
  for (const z of [-.73, 0, .73]) {
    const size = z === 0 ? .59 : .39;
    for (const twist of [0, Math.PI / 4]) {
      patch(1, 0, z, size, size, .006, undefined, twist);
      patch(2, 0, z, size * .8, size * .8, .013, navy, twist);
    }
    patch(2, 0, z, size * .5, size * .5, .02, jade, Math.PI / 4);
    patch(2, 0, z, size * .24, size * .24, .027, ivory, Math.PI / 4);
  }

  const meshes = parts.map(({ points, indices, colors, material }, index) => {
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.Float32BufferAttribute(points, 3);
    const waves = [position.clone(), position.clone()];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      const edge = THREE.MathUtils.smoothstep(Math.abs(z), .47, l);
      const fringe = Math.max(0, Math.abs(z) - l);
      const curl = edge * (.073 + .115 * (x / w) ** 2) - fringe * .86;
      const phase = z * 4.2 + x * .75;
      const amplitude = .092 * edge + fringe * .35;
      position.setY(i, .149 + curl + position.getY(i));
      waves[0].setXYZ(i, fringe * .18, amplitude * Math.sin(phase), 0);
      waves[1].setXYZ(i, 0, amplitude * Math.cos(phase), 0);
    }
    geometry.setAttribute('position', position);
    if (colors.length) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = waves;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = ['carpet-weave', 'carpet-gold-fringe', 'carpet-inlay'][index];
    deck.add(mesh);
    return mesh;
  });
  let phase = 0;
  return (speed: number, _steer: number, dt: number, reduced: boolean) => {
    const rush = THREE.MathUtils.smoothstep(speed, 0, 230);
    if (!reduced) phase += dt * (2.5 + 7 * rush);
    const amplitude = reduced ? 0 : .4 + .6 * rush;
    for (const mesh of meshes) {
      mesh.morphTargetInfluences![0] = Math.cos(phase) * amplitude;
      mesh.morphTargetInfluences![1] = -Math.sin(phase) * amplitude;
    }
  };
}

// Keep the landing surface steady while the front billow and the trailing plume move.
function whiteCloud(group: THREE.Group, paint: THREE.Material, light: THREE.Material, ghost?: THREE.Material) {
  const shade = new THREE.Color('#91b9e2'), sun = new THREE.Color('#ffffff'), c = new THREE.Color();
  const puff = ([x, y, z, w, h, d]: typeof cloudLobes[number]) => {
    const sphere = new THREE.SphereGeometry(1, w > .5 ? 14 : 12, w > .5 ? 9 : 8);
    const p = sphere.getAttribute('position');
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.smoothstep(p.getY(i), -.94, .16);
      c.lerpColors(shade, sun, t).toArray(colors, i * 3);
    }
    sphere.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return sphere.scale(w, h, d).translate(x, y, z);
  };
  function batch(name: string, parts: THREE.BufferGeometry[], material: THREE.Material) {
    const mesh = new THREE.Mesh(mergeVehicleGeometry(parts, ghost ? 'silhouette' : 'solid'), material);
    mesh.name = name; group.add(mesh);
    return mesh;
  }
  batch('cloud-core', cloudLobes.filter((_, i) => i !== 1).map(puff), paint);
  const crest = batch('cloud-crest', [puff(cloudLobes[1])], paint);
  // Taper a pair of curved highlights over the flanks, following the ellipsoids.
  const curls = [cloudLobes[4], cloudLobes[5]].map(([x, y, z, w, h, d]) =>
    vehicleSurface(30, 2, (t, v) => {
      const a = t * Math.PI * 2.5 - .85;
      const r = .9 - t * .86 + (v - .5) * .185 * Math.sin(t * Math.PI);
      const lift = Math.sin(Math.PI * v) * .035 * Math.sin(t * Math.PI);
      return [x + Math.sign(x) * (w * Math.sqrt(1 - r*r) + lift - .004),
        y + h * r * Math.sin(a), z + d * r * Math.cos(a)];
    }, x < 0));
  batch('cloud-curls', curls, light);
  // One continuous, tapering S-curve. Two displacement waves are baked once.
  const plume = vehicleSurface(32, 9, (t, v) => {
    const angle = v * Math.PI * 2, radius = .222 * (1 - t) ** 1.15 + .002;
    return [radius * Math.cos(angle), radius * Math.sin(angle) + .15 * Math.sin(t * 7) + .28 * t, t * 1.95];
  }, true);
  const p = plume.getAttribute('position');
  const waves = [p.clone(), p.clone()];
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) / 1.95, amplitude = .105 * t;
    const a = Math.sin(7 * t) * amplitude, b = Math.cos(7 * t) * amplitude;
    waves[0].setXYZ(i, a, b, 0); waves[1].setXYZ(i, -b, a, 0);
  }
  plume.morphTargetsRelative = true;
  plume.morphAttributes.position = waves;
  const tail = new THREE.Mesh(plume, light);
  tail.name = 'cloud-tail'; group.add(tail);
  tail.position.set(0, -.148, .77);
  let phase = 0;
  return (speed: number, steer: number, dt: number, reduced: boolean) => {
    const rush = THREE.MathUtils.smoothstep(speed, 0, 240);
    if (!reduced) phase += dt * (2.8 + 2.4 * rush);
    crest.position.y = reduced ? 0 : .032 * Math.sin(phase);
    tail.scale.z = .82 + .96 * rush;
    tail.rotation.y = -.34 * steer;
    tail.morphTargetInfluences![0] = reduced ? 0 : Math.cos(phase);
    tail.morphTargetInfluences![1] = reduced ? 0 : Math.sin(phase);
  };
}

export function buildMagicRide(frame: MagicRide, color: THREE.ColorRepresentation, accent: THREE.ColorRepresentation, ghost?: THREE.Material) {
  const group = new THREE.Group(), pivot = new THREE.Group();
  pivot.name = frame.id + '-pivot'; group.add(pivot);
  if (frame.id === 'sword') return buildFlyingSword(group, pivot, color, accent, ghost);
  const cloud = frame.id === 'cloud';
  const paint = ghost ?? new THREE.MeshStandardMaterial({ color, roughness: .85, vertexColors: cloud,
    side: THREE.DoubleSide, emissive: cloud ? '#dcedff' : '#220511', emissiveIntensity: cloud ? .19 : .38 });
  const marking = ghost ?? new THREE.MeshStandardMaterial({ color: accent, side: THREE.DoubleSide,
    metalness: cloud ? 0 : .3, roughness: .56, emissive: cloud ? '#eafaff' : '#ffb442', emissiveIntensity: cloud ? .29 : .13 });
  const animate = cloud ? whiteCloud(group, paint, marking, ghost) : wovenCarpet(pivot, paint, marking, ghost);
  return mountFlyingRider(frame, group, pivot, paint, marking, ghost, animate);
}
