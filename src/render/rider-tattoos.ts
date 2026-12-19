import * as THREE from 'three';
import type { RiderOutfit } from '../settings';

// A row wraps one limb. White preserves the underlying skin, including the
// negative space in the artwork. The bottom margin is also the swatch for gear.
const width = 256, height = 768, pitch = 112;
const rows = { tide: 0, dagger: 1, ridge: 2, eclipse: 3, rose: 4, bolt: 5, band: 6 };
export type Tattoo = keyof typeof rows;

export function calfTattoo(outfit: RiderOutfit, right: boolean): Tattoo {
  switch (outfit) {
    case 'bloom': case 'red': return right ? 'eclipse' : 'rose';
    case 'voltage': case 'checkers': case 'yellow': return right ? 'bolt' : 'ridge';
    case 'breaker': case 'green': return right ? 'rose' : 'ridge';
    case 'varsity': case 'black': return right ? 'eclipse' : 'bolt';
    default: return right ? 'eclipse' : 'ridge';
  }
}

function drawFlash(ctx: CanvasRenderingContext2D) {
  const ink = '#000', bare = '#fff';
  const fill = (d: string, color = ink) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
  };
  const dot = (x: number, y: number, r: number, color = ink) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
  };
  const row = (id: Tattoo) => ctx.setTransform(1, 0, 0, 1, 0, rows[id] * pitch);
  const star = (x: number, y: number, size: number) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
    fill('M0 -1 L.22 -.23 1 0 .22 .23 0 1 -.22 .23 -1 0 -.22 -.23Z');
    ctx.restore();
  };
  ctx.fillStyle = bare;
  ctx.fillRect(0, 0, width, height);

  row('tide');
  dot(152, 37, 24); dot(152, 37, 18, bare);
  fill('M0 67 Q24 48 49 58 C89 74 72 14 121 18 Q148 19 144 45 Q135 31 124 40 C110 60 151 70 175 50 Q191 38 213 44 Q174 51 178 75 Q205 53 224 61 Q243 70 256 67 L256 81 Q239 88 215 77 C178 66 170 108 113 78 Q88 65 58 81 Q26 91 0 81Z');
  fill('M51 68 C101 71 74 24 125 24 Q100 30 99 50 Q99 70 146 74 C114 81 101 52 82 67 Q62 75 51 68Z M157 72 Q163 61 187 51 L167 71Z', bare);
  fill('M6 88 C66 103 68 59 123 88 Q142 99 190 86 Q154 106 116 94 C73 73 63 113 6 88Z');
  for (const x of [34, 86, 197, 226]) { dot(x, 34, 4); dot(x + 6, 26, 2); }

  row('dagger');
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(128, 0); ctx.scale(side, 1);
    fill('M12 40 C46 42 47 20 100 14 Q92 25 65 32 L85 30 Q72 45 46 46 L68 47 Q50 62 24 55 L43 62 Q28 70 12 56Z');
    fill('M17 46 Q37 48 64 31 Q41 53 17 51Z', bare);
    ctx.restore();
  }
  dot(128, 33, 22); dot(128, 33, 17, bare);
  fill('M121 14 L128 9 135 14 132 35 151 33 154 42 140 44 137 77 128 104 119 77 116 44 102 42 105 33 124 35Z');
  fill('M128 46 L135 46 133 76 128 92Z', bare);
  for (const x of [42, 214]) { star(x, 67, 14); dot(x, 89, 3); }
  star(0, 46, 10); star(256, 46, 10);

  row('ridge');
  dot(115, 43, 31); dot(115, 43, 25, bare);
  fill('M6 75 L55 45 73 57 94 31 106 43 135 20 165 53 187 38 246 75 184 68 143 95 110 87 80 70Z');
  fill('M71 67 L94 39 98 48 84 53 87 55Z M94 70 L135 29 152 50 136 43 129 60 126 47Z M163 64 L187 45 200 55 186 52 181 61 179 55Z', bare);
  for (const x of [23, 48, 65, 181, 200, 223]) {
    ctx.save(); ctx.translate(x, 91); ctx.scale(1, x === 48 || x === 200 ? 1.4 : 1);
    fill('M0 -44 L-9 -27 -5 -28 -13 -15 -8 -17 -17 -5 -2 -8 -2 0 2 0 2 -8 17 -5 8 -17 13 -15 5 -28 9 -27Z');
    ctx.restore();
  }

  row('eclipse');
  for (let i = 0; i < 16; i++) {
    ctx.save(); ctx.translate(128, 56); ctx.rotate(i * Math.PI / 8);
    fill(i % 2 ? 'M-4 -30 L0 -39 4 -30Z' : 'M-5 -30 L0 -49 5 -30Z');
    ctx.restore();
  }
  dot(128, 56, 28); dot(136, 50, 21, bare); dot(136, 50, 17);
  for (const x of [38, 218]) { star(x, 56, 24); dot(x, 21, 4); dot(x, 91, 4); }
  for (const x of [0, 69, 187, 256]) star(x, 56, 9);

  row('rose');
  fill('M131 84 Q88 106 78 72 Q43 87 22 51 Q52 40 70 54 Q44 44 46 18 Q82 21 89 44 L172 38 Q199 14 227 28 L203 48 243 43 Q216 79 179 73 Q176 101 131 84Z');
  fill('M47 59 L93 65 63 66Z M176 58 L223 49 200 58Z', bare);
  fill('M98 30 Q103 5 137 16 Q173 3 176 40 Q200 70 162 84 Q138 110 110 86 Q71 87 79 54 Q73 26 98 30Z');
  fill('M88 45 Q96 24 121 43 Q101 38 115 60Z M107 29 Q132 9 150 31 Q132 25 123 37Z M131 41 Q171 20 169 48 L143 63 Q162 29 131 41Z M91 54 Q126 79 158 65 Q127 100 91 54Z M134 88 Q153 83 177 54 Q177 82 134 88Z M119 48 Q145 33 139 53 Q135 65 119 48Z', bare);

  row('bolt');
  for (const x of [0, 128, 256]) {
    ctx.save(); ctx.translate(x, 0);
    fill('M-62 77 L-32 42 -41 41 -16 14 -24 33 -14 34Z M62 32 L35 73 45 74 16 97 24 80 13 79Z');
    fill('M-8 11 H32 L7 44 H28 L-29 103 -10 61 H-32Z');
    fill('M-4 17 H10 L-19 52Z', bare);
    ctx.restore();
  }

  row('band');
  ctx.fillStyle = ink;
  ctx.fillRect(0, 8, width, 5); ctx.fillRect(0, 40, width, 3);
  for (let x = 0; x < width; x += 32) {
    ctx.save(); ctx.translate(x, 0);
    fill('M0 17 L16 29 32 17 32 25 16 37 0 25Z');
    dot(16, 19, 3);
    ctx.restore();
  }
}

export function tattooMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .06 });
  if (typeof document === 'undefined') return material;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  drawFlash(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.name = 'rider-tattoos';
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  material.map = map;
  return material;
}

/** The elbow points back (-Z locally), the knee forward. Turn the artwork
 * slightly outboard so the main silhouettes read from the chase camera. */
export function tattooUV(geometry: THREE.BufferGeometry, segments: number, id: Tattoo, right: boolean) {
  const arm = id === 'tide' || id === 'dagger' || id === 'band';
  const [start, end] = id === 'band' ? [.18, .26] : arm ? [.044, .224] : [.064, .236];
  const offset = (arm ? 0 : .5) + (right ? -1 : 1) / 12;
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const uv = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2);
  const seam = new THREE.Vector3(), other = new THREE.Vector3();
  for (let i = 0; i < position.count; i += segments + 1) {
    // Split UVs need two vertices, but lighting should stay smooth across the join.
    seam.fromBufferAttribute(normal, i).add(other.fromBufferAttribute(normal, i + segments)).normalize();
    normal.setXYZ(i, seam.x, seam.y, seam.z);
    normal.setXYZ(i + segments, seam.x, seam.y, seam.z);
    const t = THREE.MathUtils.clamp((position.getY(i) - start) / (end - start), 0, 1);
    const v = 1 - (rows[id] * pitch + t * (id === 'band' ? 64 : pitch)) / height;
    for (let j = 0; j <= segments; j++) uv.setXY(i + j, offset + j / segments, v);
  }
  geometry.setAttribute('uv', uv);
}
