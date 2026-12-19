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
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
  function write(pixel: number) {
    color.convertLinearToSRGB();
    const index = pixel * 4;
    data[index] = Math.round(THREE.MathUtils.clamp(color.r, 0, 1) * 255);
    data[index + 1] = Math.round(THREE.MathUtils.clamp(color.g, 0, 1) * 255);
    data[index + 2] = Math.round(THREE.MathUtils.clamp(color.b, 0, 1) * 255);
    data[index + 3] = 255;
  }
  // Separate the azimuth profile from elevation. Preserve double precision
  // until the final sRGB conversion, including the narrow horizon in the paint.
  const opening = new Float64Array(width), profile = new Float64Array(width);
  const ridge = indoor ? null : new Float64Array(width);
  for (let x = 0; x < width; x++) {
    const a = x / width * Math.PI * 2;
    opening[x] = smoothstep(Math.cos(a*3 + .7), -.45, .83);
    profile[x] = indoor ? smoothstep(Math.cos(8*a), -.82, -.33) : Math.cos(2*a + .3) * .11 + .51;
    if (ridge) ridge[x] = .076 + .032 * Math.sin(3*a) + .026 * Math.cos(7*a) + .015 * Math.sin(19*a);
  }
  const base = new THREE.Color();
  for (let y = 0; y < height; y++) {
    const row = y * width, elevation = Math.sin((y / (height - 1) - .5) * Math.PI);
    if (elevation < 0) {
      color.copy(groundColor).lerp(silhouette, smoothstep(elevation, -.36, 0));
    } else if (!ridge) {
      const wall = smoothstep(elevation, .11, .14) * (1 - smoothstep(elevation, .37, .39));
      const strip = smoothstep(elevation, .65, .69) * (1 - smoothstep(elevation, .75, .79));
      base.copy(silhouette).lerp(skyColor, .48*elevation);
      if (wall || strip) {
        for (let x = 0; x < width; x++) {
          color.copy(base).lerp(highlight, profile[x] * wall * .82 + strip * (.55 + .4*opening[x]));
          write(row + x);
        }
        continue;
      }
      color.copy(base);
    } else {
      base.copy(horizonColor).lerp(skyColor, Math.sqrt(elevation));
      for (let x = 0; x < width; x++) {
        const clouds = Math.exp(-(((elevation-profile[x])/.117)**2));
        color.copy(base).lerp(highlight, .76 * opening[x] * clouds)
          .lerp(silhouette, (1-smoothstep(elevation, ridge[x], ridge[x]+.025)) * (1-.38*opening[x]));
        write(row + x);
      }
      continue;
    }
    // Ground and unlit wall rows have one identical RGBA value at every angle.
    write(row);
    pixels.fill(pixels[row], row + 1, row + width);
  }
  texture.needsUpdate = true;
  return texture;
}
