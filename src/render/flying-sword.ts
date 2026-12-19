import * as THREE from 'three';
import { SWORD } from '../content/magic-rides';
import { mountFlyingRider, plate } from './skyboard';
import { mergeVehicleGeometry, tintGeometry, tube, vehicleSurface } from './vehicle-geometry';

/** The sword keeps pointing along the course when the rider switches feet. */
export function buildFlyingSword(group: THREE.Group, pivot: THREE.Group, color: THREE.ColorRepresentation,
  accent: THREE.ColorRepresentation, ghost?: THREE.Material) {
  const steel = ghost ?? new THREE.MeshStandardMaterial({ color, vertexColors: true, metalness: .48, roughness: .28 });
  const light = ghost ?? new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: .46 });
  const fittings = ghost ?? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .52, roughness: .35 });
  const silk = ghost ?? new THREE.MeshStandardMaterial({ color: '#cb1836', side: THREE.DoubleSide, roughness: .6 });
  function batch(name: string, parts: THREE.BufferGeometry[], material: THREE.Material) {
    const mesh = new THREE.Mesh(mergeVehicleGeometry(parts, ghost ? 'silhouette' : 'solid'), material);
    mesh.name = name; group.add(mesh);
    return mesh;
  }
  const gold = '#ffbe4b', jade = '#084955', ink = '#0a2036';
  const blade: THREE.BufferGeometry[] = [], trim: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [];
  // A shallow flat spine supports both soles. The bevels converge at the cutting edges.
  for (const face of [-1, 1]) for (const side of [-1, 1]) {
    for (const edge of [false, true]) {
      const patch = vehicleSurface(SWORD.blade.length - 1, 1, (u, v) => {
        const [z, w] = SWORD.blade[Math.round(u * (SWORD.blade.length - 1))];
        const x = w * (edge ? .68 + .32 * v : .68 * v);
        const y = w === 0 ? 0 : .06 * (edge ? 1 - v : 1);
        return [side * x, .09 + face * y, z];
      }, side !== face);
      blade.push(tintGeometry(patch, edge ? '#ffffff' : side === 1 ? '#83b0cc' : '#abcfe0'));
    }
  }
  for (const y of [.024, .151]) {
    trim.push(tintGeometry(plate([[0,-2.06],[.055,-1.61],[.07,.81],[-.07,.81],[-.055,-1.61]], y, .005), jade));
    glow.push(plate([[0,-1.98],[.016,-1.55],[.016,.78],[-.016,.78],[-.016,-1.55]], y === .024 ? .021 : .157, .003));
    for (const z of [-1.42, -.99, .57]) {
      trim.push(tintGeometry(plate([[0,z-.16],[.091,z],[0,z+.16],[-.091,z]], y === .024 ? .016 : .16, .005), gold));
      glow.push(plate([[0,z-.105],[.051,z],[0,z+.105],[-.051,z]], y === .024 ? .012 : .165, .004));
    }
  }

  // Swept gilt quillons with inset jade panels and luminous tips.
  for (const s of [-1, 1]) {
    trim.push(tintGeometry(plate([[0,.64],[s*.28,.78],[s*.43,.77],[s*.55,.67],
      [s*.48,.88],[s*.30,.96],[s*.17,.94],[0,1.045]], .018, .144, .017), gold));
    trim.push(tintGeometry(plate([[0,.68],[s*.29,.82],[s*.445,.806],[s*.30,.91],[0,.967]],
      .009, .164, .006), jade));
    glow.push(new THREE.OctahedronGeometry(.061).scale(.74,.88,1.34).translate(s*.515,.108,.754));
  }
  const collar = (z: number, radius: number, depth: number, tint: string) =>
    trim.push(tintGeometry(new THREE.CylinderGeometry(radius, radius, depth, 12)
      .rotateX(Math.PI / 2).translate(0, .09, z), tint));
  collar(1.29, .068, .66, ink);
  for (let i = 0; i < 9; i++) collar(1.073 + i * .055, .072, .027, i % 2 ? jade : '#227f88');
  for (const z of [1.016, 1.56]) collar(z, .087, .067, gold);
  for (const [z, radius] of [[.835,.127],[1.692,.107]]) {
    trim.push(tintGeometry(new THREE.TorusGeometry(radius,.029,6,16).rotateX(Math.PI/2).translate(0,.14,z), gold));
    glow.push(new THREE.OctahedronGeometry(radius).scale(.83,.68,.95).translate(0,.14,z));
  }
  batch('sword-blade', blade, steel);
  batch('sword-guard-grip', trim, fittings);
  batch('sword-inlay', glow, light);

  // Swing the red silk from its knot, leaving the guard and vapor origins fixed.
  const strands: THREE.BufferGeometry[] = [tube([[0,0,0],[.015,-.045,.095],[0,-.056,.16]], .017, 5)];
  for (let i = -3; i <= 3; i++) {
    strands.push(tube([[0,-.056,.14],[i*.009,-.088,.26],[i*.017,-.064,.44],
      [i*.026,-.13+i*.009,.63-.012*i*i]], .014, 8));
  }
  const tassel = batch('sword-tassel', strands, silk);
  tassel.position.set(0,.139,1.79);
  let phase = 0;
  return mountFlyingRider(SWORD, group, pivot, steel, light, ghost, (speed, steering, dt, reduced) => {
    const rush = THREE.MathUtils.smoothstep(speed, 0, 260);
    if (!reduced) phase += dt * (4 + rush * 9);
    const flutter = reduced ? 0 : .06 + .105 * rush;
    tassel.rotation.set(.46 - .61 * rush + flutter * Math.sin(phase), -.53 * steering + flutter * Math.cos(phase * .73), 0, 'YXZ');
    if (light instanceof THREE.MeshStandardMaterial && !ghost) {
      light.emissive.copy(light.color);
      light.emissiveIntensity = .42 + rush * .8;
    }
  });
}
