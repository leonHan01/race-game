import * as THREE from 'three';

// Models in the showroom own their materials. Reapply only after a finish
// change, when setLivery restores the manufacturer's material parameters.
export function polishShowroomPaint(root: THREE.Group) {
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const paint = node.material;
    if (!(paint instanceof THREE.MeshPhysicalMaterial) || !paint.clearcoat) return;
    if (!paint.name.startsWith('Paint_') && node.name !== 'vehicle-paint' && node.name !== 'motorcycle-paint') return;
    // Keep the broad colour layer and narrow only the clear lacquer above it.
    paint.clearcoatRoughness = Math.min(paint.clearcoatRoughness, .078);
  });
}

export function prepareShowroomGlass(root: THREE.Group) {
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
    const glass = node.material;
    if (node.name !== 'vehicle-glass' && glass.name !== 'Tinted glass') return;
    glass.name = 'Tinted glass';
    glass.color.set('#090d0e');
    glass.metalness = 0;
    glass.roughness = .058;
    // A single dielectric reflection, including on the procedural cars.
    if (glass instanceof THREE.MeshPhysicalMaterial) glass.clearcoat = 0;
    const tint = node.geometry.getAttribute('color');
    if (!tint || tint.itemSize !== 4) return;
    // Keep the baked header and rear-seat gradients. The door cutter will
    // interpolate these same vertices when the doors are first opened.
    for (let i = 0; i < tint.count; i++) tint.setW(i, .48 + .52 * tint.getW(i));
    tint.needsUpdate = true;
  });
  return (closeUp: boolean) => {
    // Opening a door creates a double-sided copy of its window material.
    root.traverse(node => {
      if (node instanceof THREE.Mesh && node.material.name === 'Tinted glass') {
        node.material.opacity = closeUp ? .65 : 1;
      }
    });
  };
}
