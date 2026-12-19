import * as THREE from 'three';

// Five 36-pixel webbing prints with padding for mipmaps. UV (0,0) is white
// so the buckle and motorcycle paint can use the same material and draw.
const width = 256, height = 512, pitch = 48, margin = 16;
const neon = [0xff369c, 0xff7047, 0xffdc39, 0x41efb8, 0x3acaff, 0xab65ff];
const arrows = [0x0a1533, 0x00d6d9, 0xfff9dc, 0x289dfa, 0x203eab];
const letters = [ // R I D E, five columns per row
  [30,17,17,30,20,18,17], [31,4,4,4,4,4,31],
  [30,17,17,17,17,17,30], [31,16,16,30,16,16,31],
];

function ink(strip: number, x: number, y: number) {
  const edge = Math.abs(x);
  if (y < 23) return y > 15 && y < 19 ? 0xc1cad7 : 0x151924;
  if (edge > 16) return strip === 4 ? 0xd0ff0b : 0x111831;
  if (strip === 0) {
    const along = y % 128;
    if (along < 32) return (Math.floor(x/8) + Math.floor(along/8)) % 2 ? 0xf8f5dc : 0x0a0c12;
    const col = Math.floor((along - 43) / 3), row = Math.floor((x + 14) / 4);
    const letter = letters[Math.floor(col / 6)];
    return letter && (letter[row] & (16 >> (col % 6))) ? 0xffffff : 0x090914;
  }
  if (strip === 1) {
    const dy = y % 40 - 20;
    const angle = Math.atan2(x, dy);
    const star = Math.hypot(x, dy) < 10 + 5.3 * Math.cos(5 * angle);
    return star || edge > 13 ? neon[Math.floor(y / 40) % neon.length] : 0x141329;
  }
  if (strip === 2) {
    const v = (y + .42 * x + 16) % 86;
    if (edge > 12) return 0x579cff;
    if (v < 6 || (v > 10 && v < 13)) return 0xf0ffff;
    if (Math.abs(v - 50) + edge * 1.6 < 14) return 0x77dfff;
    return 0x1542bf;
  }
  if (strip === 3) return arrows[Math.floor((y + edge * .94) / 13) % arrows.length];
  // Staggered hexagons on fluorescent yellow.
  const col = Math.round(x / 12);
  const dx = Math.abs(x - 12 * col), dy = Math.abs((y + (col % 2) * 7) % 14 - 7);
  return Math.max(dy, .866 * dx + .5 * dy) > 5.75 ? 0xf7ff96 : 0xacc900;
}

function weave() {
  const pixels = new Uint8Array(width * height * 4).fill(255);
  for (let y = 0; y < height; y++) for (let i = margin; i < width; i++) {
    const x = (i - margin) % pitch - pitch / 2 + .5;
    const rgb = ink(Math.floor((i - margin) / pitch), x, y);
    const thread = .93 + .07 * ((i + y) % 2);
    const k = 4 * (width*y + i);
    pixels[k] = (rgb >> 16) * thread;
    pixels[k+1] = (rgb >> 8 & 255) * thread;
    pixels[k+2] = (rgb & 255) * thread;
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.name = 'ribbon-webbing';
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  return map;
}

let print: THREE.DataTexture | undefined;

export function ribbonPrint() {
  // Each rider can be disposed independently while sharing the image source.
  return (print ??= weave()).clone();
}

export function ribbonUV(geometry: THREE.BufferGeometry, offset: number, rows: number) {
  const uv = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2);
  for (let strip = 0; strip < 5; strip++) {
    const center = margin + (strip + .5) * pitch;
    for (let i = 0; i < rows; i++) {
      uv.setXY(offset + strip * rows + i, (center + (i % 2 ? 18 : -18)) / width, Math.floor(i/2) / (rows/2 - 1));
    }
  }
  geometry.setAttribute('uv', uv);
}
