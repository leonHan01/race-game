import type { Track } from '../simulation/track';
import { drawIllustrations, illustrations } from './desktop-art';
import * as THREE from 'three';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';
import { ROAD_SURFACE_OFFSET } from './road';

export const paper = '#fff4db', ink = '#263649', gold = '#f2b445', red = '#d5533b', teal = '#388d82';
export const pencils = [gold, teal, red, '#3663a6', '#de797d', '#756290', '#899d49'];
export const covers = [ink, '#327674', '#a34032', '#485a80', '#bc7833'];
export const horizontal = -Math.PI / 2;

// Fit two rows of checkers symmetrically even when the road width is fractional.
export function startLineTiles(width: number, place: (lane: number, z: number, size: number, color: string) => void) {
  const columns = Math.round(width), size = width / columns;
  for (let i = 0; i < columns; i++) for (let j = 0; j < 2; j++) {
    place((i + .5) * size - width / 2, (j - .5) * size, size, (i + j) % 2 ? ink : paper);
  }
}

function texture(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Small printed elements share one atlas, including the spines of the books.
export const labels = ['DESKTOP GP', 'PHYSICS', 'SKETCHBOOK', 'GEOMETRY', 'DESIGN', 'COLOUR',
  '01', '02', '03', '04', 'HB  2', 'ERASER', 'MINI', 'A5', '› › ›', '‹ ‹ ‹'];
export function printAtlas(track: Track) {
  return texture(1024, 2048, c => {
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    labels.forEach((label, i) => {
      c.font = (i >= 14 ? '900 136px' : 'italic 900 88px') + ' Arial';
      c.fillText(label, 256 + 512 * (i % 2), 64 + 128 * Math.floor(i / 2), 478);
    });
    c.font = 'bold 48px Arial';
    for (let i = 0; i < 58; i++) {
      const text = i < 32 ? String(i) : String.fromCharCode(65 + i - 32);
      c.fillText(text, 32 + 64 * (i % 16), 1056 + 64 * Math.floor(i / 16), 58);
    }
    drawIllustrations(c, track);
  });
}

export type XYZ = [number, number, number];
export class Batch {
  parts: THREE.BufferGeometry[] = [];
  print: THREE.BufferGeometry[] = [];

  add(g: THREE.BufferGeometry, color: string, [x, y, z]: XYZ) {
    this.parts.push(tintGeometry(g.translate(x, y, z), color));
  }
  box(size: XYZ, position: XYZ, color: string) {
    this.add(new THREE.BoxGeometry(...size), color, position);
  }
  cylinder(top: number, bottom: number, h: number, pos: XYZ, color: string, sides = 12) {
    this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, pos);
  }
  label(text: string | number, w: number, h: number, [x, y, z]: XYZ, color = paper, tilt = 0) {
    const g = new THREE.PlaneGeometry(w, h).rotateX(tilt).translate(x, y, z);
    const small = typeof text === 'number' || text.length === 1;
    const i = typeof text === 'number' ? text : small ? text.charCodeAt(0) - 65 + 32 : labels.indexOf(text);
    const columns = small ? 16 : 2, rows = small ? 32 : 16;
    const row = (small ? 16 : 0) + Math.floor(i / columns);
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (uv.getX(j) + i % columns) / columns, (uv.getY(j) + rows - row - 1) / rows);
    }
    this.print.push(tintGeometry(g, color));
  }
  illustration(key: keyof typeof illustrations, w: number, h: number, [x, y, z]: XYZ, tilt = 0) {
    const g = new THREE.PlaneGeometry(w, h).rotateX(tilt).translate(x, y, z);
    const [u, v, width, height] = illustrations[key], uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (u + 3 + uv.getX(i) * (width - 6)) / 1024, 1 - (v + 3 + (1 - uv.getY(i)) * (height - 6)) / 2048);
    }
    const brightness = key === 'window' ? 2.6 : 1;
    this.print.push(tintGeometry(g, new THREE.Color(brightness, brightness, brightness)));
  }
  // Bake nested object transforms once. Each batch has at most two draws.
  place(child: Batch, [x, y, z]: XYZ, yaw = 0, roll = 0) {
    const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, roll, 'YXZ')).setPosition(x, y, z);
    for (const g of child.parts) this.parts.push(g.applyMatrix4(matrix));
    for (const g of child.print) this.print.push(g.applyMatrix4(matrix));
  }
  build(parent: THREE.Object3D, name: string, atlas: THREE.Texture) {
    const group = new THREE.Group(); group.name = name;
    parent.add(group);
    const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .64 });
    group.add(new THREE.Mesh(mergeVehicleGeometry(this.parts, 'solid'), solid));
    if (this.print.length) group.add(new THREE.Mesh(mergeVehicleGeometry(this.print),
      new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: .35 })));
    return group;
  }
}

// Feathered footprints also anchor the props when dynamic shadows are off.
export class DeskShade {
  private vertices: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];

  patch(x: number, z: number, yaw: number, w: number, d: number, fade: number, opacity: number) {
    const base = this.vertices.length / 3;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const outer of [0, 1]) for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      const u = a * (w / 2 + outer * fade), v = b * (d / 2 + outer * fade);
      this.vertices.push(x + c * u + s * v, ROAD_SURFACE_OFFSET + .012, z - s * u + c * v);
      this.colors.push(.045, .018, .037, outer ? 0 : opacity);
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    for (let i = 0; i < 4; i++) {
      const a = base + i, b = base + (i + 1) % 4;
      this.indices.push(a, a + 4, b, b, a + 4, b + 4);
    }
  }

  // Round bases leave soft ellipses. Offset the outer ring away from the window.
  round(x: number, z: number, radius: number) {
    const n = 32, base = this.vertices.length / 3;
    this.vertices.push(x, ROAD_SURFACE_OFFSET + .012, z);
    this.colors.push(.05, .023, .014, .54);
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n;
      const u = radius * Math.cos(a), v = radius * Math.sin(a);
      this.vertices.push(x + u * .94, ROAD_SURFACE_OFFSET + .012, z + v * .94,
        x + u * 1.34 - radius * .21, ROAD_SURFACE_OFFSET + .012, z + v * 1.34 + radius * .065);
      this.colors.push(.05, .023, .014, .42, .05, .023, .014, 0);
      const j = base + 1 + 2 * i, k = base + 1 + 2 * ((i + 1) % n);
      this.indices.push(base, k, j, j, k, k + 1, j, k + 1, j + 1);
    }
  }

  build(root: THREE.Object3D) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 4));
    g.setIndex(this.indices);
    root.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    })));
  }
}
