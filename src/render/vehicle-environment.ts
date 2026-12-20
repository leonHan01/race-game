import * as THREE from 'three';

/** Linear HDR panorama, filtered once per lighting change by Three's PMREM.
 * Keep the strip lights and sun above white for smooth clearcoat highlights. */
export function createVehicleEnvironment(sky: string, horizon: string, ground: string, indoor = false,
  sun?: THREE.DirectionalLight) {
  const width = 1024, height = width / 2;
  const data = new Uint16Array(width * height * 4);
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.name = 'vehicle-sky-reflections';
  const light = sun?.position.clone().sub(sun.target.position).normalize();
  const key = sun ? sun.color.clone().multiplyScalar(sun.intensity) : new THREE.Color(0);
  const { toHalfFloat } = THREE.DataUtils;
  const skyColor = new THREE.Color(sky); const horizonColor = new THREE.Color(horizon);
  const groundColor = new THREE.Color(ground).multiplyScalar(0.55);
  const highlight = new THREE.Color('#f7faff'), color = new THREE.Color();
  const silhouette = groundColor.clone().lerp(skyColor, .12).multiplyScalar(.44);
  const { smoothstep } = THREE.MathUtils;
  const one = toHalfFloat(1);
  function write(pixel: number) {
    const index = pixel * 4;
    data[index] = toHalfFloat(color.r);
    data[index + 1] = toHalfFloat(color.g);
    data[index + 2] = toHalfFloat(color.b);
    data[index + 3] = one;
  }
  const azimuth = new Float64Array(width);
  const opening = new Float64Array(width), profile = new Float64Array(width);
  const ridge = indoor ? null : new Float64Array(width);
  for (let x = 0; x < width; x++) {
    const a = (x + .5) / width * Math.PI * 2;
    if (light) azimuth[x] = -Math.cos(a) * light.x - Math.sin(a) * light.z;
    opening[x] = smoothstep(Math.cos(a*3 + .7), -.45, .83);
    profile[x] = indoor ? smoothstep(Math.cos(8*a), -.82, -.33) : Math.cos(2*a + .3) * .11 + .51;
    if (ridge) ridge[x] = .076 + .032 * Math.sin(3*a) + .026 * Math.cos(7*a) + .015 * Math.sin(19*a)
      + .009 * Math.sin(47*a) + .007 * Math.sin(113*a);
  }
  const base = new THREE.Color(), glow = new THREE.Color();
  const cloudBrightness = light ? Math.min(1, key.g) : 1;
  for (let y = 0; y < height; y++) {
    const row = y * width, latitude = ((y + .5) / height - .5) * Math.PI;
    const elevation = Math.sin(latitude), horizontal = Math.cos(latitude);
    if (elevation < 0) {
      color.copy(groundColor).lerp(silhouette, smoothstep(elevation, -.36, 0));
    } else if (!ridge) {
      const wall = smoothstep(elevation, .11, .14) * (1 - smoothstep(elevation, .37, .39));
      const strip = smoothstep(elevation, .65, .69) * (1 - smoothstep(elevation, .75, .79));
      base.copy(silhouette).lerp(skyColor, .48*elevation);
      if (wall || strip) {
        for (let x = 0; x < width; x++) {
          color.copy(base).lerp(highlight, profile[x] * wall * .82);
          color.add(glow.copy(highlight).multiplyScalar(strip * (1.1 + 1.7 * opening[x])));
          write(row + x);
        }
        continue;
      }
      color.copy(base);
    } else {
      base.copy(horizonColor).lerp(skyColor, Math.sqrt(elevation));
      for (let x = 0; x < width; x++) {
        const clouds = Math.exp(-(((elevation-profile[x])/.117)**2));
        const cosine = light ? horizontal * azimuth[x] + elevation * light.y : 0;
        const halo = cosine > .85 ? .32 * cosine ** 48 + 4.5 * cosine ** 980 : 0;
        color.copy(base).lerp(highlight, .76 * opening[x] * clouds * cloudBrightness)
          .add(glow.copy(key).multiplyScalar(halo))
          .lerp(silhouette, (1-smoothstep(elevation, ridge[x], ridge[x]+.025)) * (1-.38*opening[x]));
        write(row + x);
      }
      continue;
    }
    // Ground and unlit wall rows have one identical RGBA value at every angle.
    write(row);
    for (let x = 1; x < width; x *= 2) data.copyWithin((row + x) * 4, row * 4, (row + x) * 4);
  }
  texture.needsUpdate = true;
  return texture;
}
