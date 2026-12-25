import * as THREE from 'three';

// One mipmapped mask shared by every damaged car. R/G are gouges and exposed
// metal, B is the fracture network, A is the shade of individual lens shards.
function makeMask() {
  const size = 256, pixels = new Uint8Array(size * size * 4);
  let seed = 7531;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  type Point = [number, number];

  function stroke([x, y]: Point, [u, v]: Point, width: number, channel: number, opacity = 1) {
    const count = Math.ceil(Math.hypot(u-x, v-y)) || 1;
    for (let i = 0; i <= count; i++) {
      const cx = x + (u-x)*i/count, cy = y + (v-y)*i/count;
      for (let j = Math.max(0, Math.floor(cy-width)); j <= Math.min(255, cy+width+1); j++) {
        for (let k = Math.max(0, Math.floor(cx-width)); k <= Math.min(255, cx+width+1); k++) {
          const index = (j*size+k)*4 + channel;
          const coverage = Math.min(1, width + .55 - Math.hypot(k-cx, j-cy));
          pixels[index] = Math.max(pixels[index], 255 * coverage * opacity);
        }
      }
    }
  }

  // Raked parallel cuts. Vary the pressure along each track and leave small
  // discontinuities where the finish didn't chip down to bare metal.
  for (let i = 0; i < 32; i++) {
    const y = 128 + (random()-random())*106, drift = random()*18 - 9;
    const width = .6 + random()**3 * 5;
    let p: Point = [6 + random()*81, y];
    const end = 168 + random()*83;
    while (p[0] < end) {
      const x = p[0] + 3 + random()*15;
      const q: Point = [x, y + drift*x/256 + random()*2];
      const r = width * (.35 + .65*random()) * Math.sin(Math.PI*x/270);
      stroke(p, q, r + .75, 0, .55 + random()*.45);
      if (random() > .23) stroke([p[0], p[1]+.8], [q[0], q[1]+.8], r*.72, 1, .5 + random()*.5);
      p = q;
    }
  }

  const center: Point = [128,128];
  const polar = (a: number, r: number): Point => [128+Math.cos(a)*r,128+Math.sin(a)*r];
  const rays = Array.from({length: 17}, (_, i) => (i + random()*.65) * Math.PI*2/17);
  let inner = rays.map(() => center);
  for (const radius of [8, 21, 38, 61, 90, 128]) {
    const outer = rays.map(a => polar(a + (random()-.5)*.17, radius * (.8 + random()*.3)));
    for (let i = 0; i < rays.length; i++) {
      const p = inner[i], q = outer[i], j = (i+1)%rays.length;
      stroke(p, q, 1.6 - radius*.009, 2);
      if (random() > radius/132) stroke(q, outer[j], .45 + random()*.6, 2, .84);
      if (random() < .48) stroke(p, polar(rays[i]+.23, radius*.96), .48, 2, .75);

      // Triangulate the rings so neighbouring pieces reflect different amounts.
      for (const [a,b,c] of [[p, q, outer[j]], [p, outer[j], inner[j]]]) {
        const shade = radius <= 21 ? 0 : Math.floor(random()**3 * 255);
        const edge = (s: Point, t: Point, x: number, y: number) => (x-s[0])*(t[1]-s[1]) - (y-s[1])*(t[0]-s[0]);
        for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(255, Math.max(a[1], b[1], c[1])); y++) {
          for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(255, Math.max(a[0], b[0], c[0])); x++) {
            if (edge(a,b,x,y) <= 0 && edge(b,c,x,y) <= 0 && edge(c,a,x,y) <= 0) pixels[4*(y*size+x)+3] = shade;
          }
        }
      }
    }
    inner = outer;
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

let mask: THREE.DataTexture | undefined;
let users = 0;

// Overlay only, leaving the car's livery, mud, lamp controls and glass material
// intact. Mark coordinates are in the original sheet, even as the panel folds.
export function damageFinish() {
  const material = new THREE.MeshBasicMaterial({
    name: 'Impact marks', transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  users++;
  material.addEventListener('dispose', function release() {
    material.removeEventListener('dispose', release);
    if (--users === 0) mask?.dispose();
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.damageMask = { value: mask ??= makeMask() };
    shader.vertexShader = 'attribute vec4 mark; varying vec4 vMark;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark = mark;');
    shader.fragmentShader = 'uniform sampler2D damageMask; varying vec4 vMark;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        vec4 pattern = texture2D(damageMask, vMark.xy * 0.5 + 0.5);
        float reach = length(vMark.xy);
        float coverage = (1.0 - smoothstep(0.72, 1.0, reach)) * (1.0 - smoothstep(0.62, 1.0, abs(vMark.z)));
        if (vMark.w < 0.5) {
          diffuseColor = vec4(mix(vec3(0.013,0.009,0.007), vec3(0.78,0.80,0.82), pattern.g), pattern.r);
        } else if (vMark.w < 1.5) {
          float frost = 1.0 - smoothstep(0.02, 0.14, reach);
          diffuseColor = vec4(vec3(0.70,0.86,0.93), min(0.96, pattern.b * 1.32 + frost * 0.64));
        } else {
          vec3 shards = vec3(0.006,0.008,0.012) + vec3(0.20,0.24,0.27) * pattern.a;
          float glint = pattern.b * smoothstep(0.06, 0.2, reach);
          diffuseColor = vec4(mix(shards, vec3(0.8,0.92,1.0), glint), 1.0 - pattern.a * 0.55);
        }
        diffuseColor.a *= coverage;
        if (diffuseColor.a < 0.01) discard;
      `);
  };
  return material;
}
