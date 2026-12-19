import * as THREE from 'three';

/** Small, static reflection source; Three.js filters it once, never captures the scene per frame. */
export function createVehicleEnvironment(sky: string, horizon: string, ground: string, indoor = false) {
  const texture = new THREE.DataTexture(new Uint8Array(256 * 128 * 4), 256, 128);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.name = 'vehicle-sky-reflections';
  const { data, width, height } = texture.image;
  const skyColor = new THREE.Color(sky); const horizonColor = new THREE.Color(horizon);
  const groundColor = new THREE.Color(ground).multiplyScalar(0.55);
  const highlight = new THREE.Color('#f7faff'), color = new THREE.Color();
  const silhouette = groundColor.clone().lerp(skyColor, .12).multiplyScalar(.44);
  const { smoothstep } = THREE.MathUtils;
  // Draw in azimuth columns. A narrow dark horizon defines the belt line in
  // polished paint. The upper bands stay broad after PMREM filtering.
  for (let x = 0; x < width; x++) {
    const a = x / width * Math.PI * 2;
    const ridge = .076 + .032 * Math.sin(3*a) + .026 * Math.cos(7*a) + .015 * Math.sin(19*a);
    const opening = smoothstep(Math.cos(a*3 + .7), -.45, .83);
    const canopy = Math.cos(2*a + .3) * .11 + .51;
    const window = smoothstep(Math.cos(8*a), -.82, -.33);
    for (let y = 0; y < height; y++) {
      const elevation = Math.sin((y / (height - 1) - .5) * Math.PI);
      if (elevation < 0) {
        color.copy(groundColor).lerp(silhouette, smoothstep(elevation, -.36, 0));
      } else if (indoor) {
        const wall = smoothstep(elevation, .11, .14) * (1 - smoothstep(elevation, .37, .39));
        const strip = smoothstep(elevation, .65, .69) * (1 - smoothstep(elevation, .75, .79));
        color.copy(silhouette).lerp(skyColor, .48*elevation)
          .lerp(highlight, window * wall * .82 + strip * (.55 + .4*opening));
      } else {
        const clouds = Math.exp(-(((elevation-canopy)/.117)**2));
        color.copy(horizonColor).lerp(skyColor, Math.sqrt(elevation))
          .lerp(highlight, .76 * opening * clouds)
          .lerp(silhouette, (1-smoothstep(elevation, ridge, ridge+.025)) * (1-.38*opening));
      }
      color.convertLinearToSRGB();
      const index = (y * width + x) * 4;
      data[index] = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
      data[index + 1] = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
      data[index + 2] = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
      data[index + 3] = 255;
    }
  }
  texture.needsUpdate = true;
  return texture;
}
