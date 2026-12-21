import * as THREE from 'three';

/** Linear roughness and metalness, two bytes per vertex. Disconnected parts
 * can share a draw without giving rubber or enamel a chrome reflection. */
export function wheelSurface(geometry: THREE.BufferGeometry) {
  const surface = new THREE.Uint8BufferAttribute(geometry.attributes.position.count * 2, 2, true);
  geometry.setAttribute('wheelSurface', surface);
  return surface;
}

export function coatPart(part: THREE.BufferGeometry, roughness: number, metalness: number) {
  const surface = wheelSurface(part);
  for (let i = 0; i < surface.count; i++) surface.setXY(i, roughness, metalness);
  return part;
}

export function wheelMaterial(options: THREE.MeshStandardMaterialParameters = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, ...options });
  material.onBeforeCompile = shader => {
    const varying = 'varying vec2 vWheelSurface;\n';
    shader.vertexShader = 'attribute vec2 wheelSurface;\n' + varying + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWheelSurface = wheelSurface;');
    shader.fragmentShader = varying + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vWheelSurface.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vWheelSurface.y;');
  };
  return material;
}

/** Instanced opponents and traffic use the same double-faced casting.
 * The raised lip and the darker returns are symmetric about the axle. */
export function trafficRim(geometry: THREE.BufferGeometry, alloy: THREE.MeshStandardMaterial) {
  if (!geometry.hasAttribute('wheelSurface')) {
    const finish = wheelSurface(geometry), position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const edge = THREE.MathUtils.smoothstep(Math.abs(position.getX(i)), .13, .17);
      finish.setXY(i, .42 - .23 * edge, .55 + .33 * edge);
    }
  }
  return wheelMaterial({ color: alloy.color, roughness: alloy.roughness });
}
