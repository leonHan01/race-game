import * as THREE from 'three';
import { pitHeight, rootHeight, rootLine, type TrailFeatures } from '../simulation/trail-features';

// Build against the existing ribbon vertices so stones sit flush on steep
// grades and the lip of each hollow shares the road's UVs and tyre wear.
export function buildTrailFeatures(road: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>,
  features: TrailFeatures, rockColor: string) {
  const geometry = road.geometry;
  const { position, uv, wheelWear } = geometry.attributes;
  const start = Math.round(uv.getY(0) * 5);
  const width = (uv.getX(1) - uv.getX(0)) * 5;
  const surface = Array.from(position.array), tex = Array.from(uv.array), wear = Array.from(wheelWear.array);
  const shades = new Array<number>(surface.length).fill(1);
  const indices = Array.from(geometry.index!.array);
  const vertices: number[] = [], colors: number[] = [], faces: number[] = [];
  const stone = new THREE.Color(rockColor), bark = new THREE.Color('#824b2a');
  const left = new THREE.Vector3(), right = new THREE.Vector3(), point = new THREE.Vector3();
  let row = 0;
  function place(x: number, d: number, h: number) {
    const u = x / width + .5, v = (d + 1) / 2;
    left.fromBufferAttribute(position, row).lerp(right.fromBufferAttribute(position, row + 1), u);
    point.fromBufferAttribute(position, row + 2).lerp(right.fromBufferAttribute(position, row + 3), u);
    point.lerp(left, 1 - v);
    point.y += h;
  }
  function vertex(x: number, d: number, h: number, tint: THREE.Color, light: number) {
    place(x, d, h);
    vertices.push(point.x, point.y, point.z);
    colors.push(tint.r * light, tint.g * light, tint.b * light);
  }
  function join(ring: number[], outer: number, inner: number, count: number) {
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      ring.push(outer + i, outer + j, inner + i, inner + i, outer + j, inner + j);
    }
  }

  let nextFace = 0;
  const patched: number[] = [];
  for (const section of features.sections) {
    row = section.distance - 1 - start; // two vertices per 2 m
    if (section.kind === 'pit') {
      const pit = section.pit;
      // Replace only this pair of triangles. The four corner fans transition
      // to a raised rim, sloping inner walls and a darker, compacted floor.
      const face = row * 3;
      while (nextFace < face) patched.push(indices[nextFace++]);
      nextFace += 6;
      const corners = [row + 1, row + 3, row + 2, row];
      const first = surface.length / 3;
      for (let q = 0; q < 4; q++) {
        const i = q * 3, a = corners[q], b = corners[(q + 1) % 4];
        patched.push(a, b, first + i);
        for (let j = i; j < i + 3; j++) patched.push(b, first + (j + 1) % 12, first + j);
      }
      function soil(x: number, d: number, radius: number, shade: number) {
        place(x, d, pitHeight(pit, radius));
        surface.push(point.x, point.y, point.z);
        tex.push(x / 5, (start + row + 1 + d) / 5);
        shades.push(shade, shade, shade);
        for (let k = 0; k < 4; k++) {
          const a = wheelWear.array[row * 4 + k], b = wheelWear.array[(row + 2) * 4 + k];
          wear.push(a + (b - a) * (d + 1) / 2);
        }
      }
      for (const radius of [1.25, .85, .58, .32]) {
        const base = surface.length / 3;
        for (let i = 0; i < 12; i++) {
          const angle = i * Math.PI / 6;
          const r = radius * (1 + .055 * Math.sin(5 * angle + section.distance));
          const shade = radius > 1 ? 1 : radius > .8 ? 1.32 : radius > .5 ? .54 : .29;
          soil(pit.x + Math.cos(angle) * pit.width * r, Math.sin(angle) * pit.length * r, radius, shade);
        }
        if (base !== first) join(patched, base - 12, base, 12);
      }
      const center = surface.length / 3;
      soil(pit.x, 0, 0, .23);
      for (let i = 0; i < 12; i++) patched.push(center - 12 + i, center - 12 + (i + 1) % 12, center);
    } else if (section.kind === 'rocks') {
      for (const s of section.stones) {
        const base = vertices.length / 3;
        const seed = section.distance + s.x * 17;
        const tone = .8 + .32 * Math.cos(seed);
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + seed;
          vertex(s.x + Math.cos(a) * s.width, s.d + Math.sin(a) * s.length, -.014, stone, .28);
        }
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + seed + .21, r = .53 + .13 * Math.cos(3 * a);
          vertex(s.x + Math.cos(a) * s.width * r, s.d + Math.sin(a) * s.length * r,
            s.height * (.85 + .12 * Math.sin(a)), stone, tone * (1 + .15 * Math.cos(2 * a)));
        }
        join(faces, base, base + 6, 6);
        vertex(s.x, s.d, s.height, stone, tone * 1.27);
        for (let i = 0; i < 6; i++) faces.push(base + 6 + i, base + 6 + (i + 1) % 6, base + 12);
      }
    } else {
      for (const root of section.roots) {
        // A tapering half-round with longitudinal bark ridges and buried edges.
        const steps = Math.ceil(Math.abs(root.end - root.start) / .22);
        const grain = [.24, .56, 1.2, .91, 1.4, .64, .24];
        for (let n = 0; n < steps; n++) {
          const t = n / steps, x = root.start + (root.end - root.start) * t;
          const d = rootLine(root, t), h = rootHeight(root, t);
          const base = vertices.length / 3;
          for (let k = 0; k <= 6; k++) {
            const a = Math.PI * k / 6;
            const light = grain[k] * (1 + .13 * Math.cos(n * 2 + k));
            vertex(x, d + 1.45 * h * Math.cos(a), h * Math.sin(a) - (k === 0 || k === 6 ? .014 : 0), bark, light);
            if (n && k) {
              const i = base + k;
              if (root.end > root.start) faces.push(i - 8, i - 7, i, i - 8, i, i - 1);
              else faces.push(i - 8, i, i - 7, i - 8, i - 1, i);
            }
          }
        }
        const tip = vertices.length / 3;
        vertex(root.end, rootLine(root, 1), -.01, bark, .35);
        for (let i = tip - 7; i < tip - 1; i++) {
          if (root.end > root.start) faces.push(i, i + 1, tip);
          else faces.push(i, tip, i + 1);
        }
      }
    }
  }
  while (nextFace < indices.length) patched.push(indices[nextFace++]);
  geometry.setIndex(patched);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(surface, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  geometry.setAttribute('wheelWear', new THREE.Float32BufferAttribute(wear, 4));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
  road.material.vertexColors = true;

  const details = new THREE.BufferGeometry();
  details.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  details.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  details.setIndex(faces);
  details.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  material.userData.drawDistance = 145;
  const mesh = new THREE.Mesh(details, material);
  mesh.name = 'mtb-rocks-and-roots';
  return mesh;
}
