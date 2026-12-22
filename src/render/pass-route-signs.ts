import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { USUI_CURVES } from '../content/usui';
import type { Track } from '../simulation/track';
import type { PassSites } from './mountain-pass';
import { tintGeometry } from './vehicle-geometry';

// Pair each numbered board with the existing warning on the opposite verge.
// The other, wider bends keep the standard black and yellow chevrons.
export function passRouteSigns(track: Track, sites: PassSites) {
  const road = track.definition.mountainPass;
  if (!road) return [];
  const hairpins = sites.warnings.filter(bend => bend.peak > .02);
  return [
    ...road.signs.map(([distance, title, subtitle]) => ({ distance, title, subtitle, badge: road.route, route: true })),
    ...hairpins.map(({ start, side }, i) => ({
      distance: start - 80, badge: String(i + 1).padStart(2, '0'), route: false,
      title: side > 0 ? '左急カーブ' : '右急カーブ', subtitle: `HAIRPIN   ${i + 1} / ${hairpins.length}`,
    })),
  ].sort((a, b) => a.distance - b.distance);
}

// One atlas and a single face mesh. The galvanized backs and supports join
// the existing pass hardware batch so each sign costs no extra draw call.
export function buildPassRouteSigns(root: THREE.Object3D, track: Track, sites: PassSites, hardware: THREE.BufferGeometry[]) {
  const signs = passRouteSigns(track, sites);
  if (!signs.length) return;
  const canvas = document.createElement('canvas');
  const curves = track.definition.id === 'usui' ? USUI_CURVES : [];
  const rows = signs.length + Math.ceil(curves.length / 4);
  canvas.width = 512; canvas.height = 128 * rows;
  const ctx = canvas.getContext('2d')!;
  const faces: THREE.BufferGeometry[] = [];
  const pose = new THREE.Object3D();
  for (const [i, { distance, badge, title, subtitle, route }] of signs.entries()) {
    ctx.setTransform(1, 0, 0, 1, 0, i * 128);
    ctx.fillStyle = '#124187';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.textAlign = 'center';
    if (route) {
      ctx.beginPath();
      if (curves.length) {
        // Japan's national route shield has rounded corners and points down.
        ctx.moveTo(72, 112);
        ctx.bezierCurveTo(52, 112, 4, 25, 30, 21);
        ctx.quadraticCurveTo(72, 13, 114, 21);
        ctx.bezierCurveTo(140, 25, 92, 112, 72, 112);
      } else {
        ctx.moveTo(72, 16); ctx.lineTo(117, 39); ctx.lineTo(117, 89);
        ctx.lineTo(72, 112); ctx.lineTo(27, 89); ctx.lineTo(27, 39);
      }
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 52px Arial';
    } else {
      ctx.fillStyle = '#ffc53a'; ctx.fillRect(18, 16, 108, 96);
      ctx.fillStyle = '#142438'; ctx.font = 'bold 76px Arial';
    }
    if (route && curves.length) ctx.fillText(badge, 72, 70, 56);
    else ctx.fillText(badge, 72, route ? 83 : 91, route ? 78 : 102);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 54px sans-serif';
    ctx.fillText(title, 317, 66, 344);
    ctx.font = 'bold 30px Arial'; ctx.fillText(subtitle, 317, 104, 344);
    mount(distance, i, 0, false);
  }
  for (const [i, [distance, number]] of curves.entries()) {
    const row = signs.length + Math.floor(i / 4), column = i % 4;
    ctx.setTransform(1, 0, 0, 1, column * 128, row * 128);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#155495'; ctx.fillRect(3, 54, 122, 71);
    ctx.font = 'bold 37px sans-serif'; ctx.fillText('カーブ', 64, 42);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 65px Arial'; ctx.fillText(String(number), 64, 113, 116);
    mount(distance, row, column, true);
  }
  function mount(distance: number, row: number, column: number, small: boolean) {
    const width = small ? 1 : 3.6, y = small ? 1.75 : 2.45;
    const p = track.position(distance, -track.boundaryEdge - 1.95);
    const eye = track.sample(distance - (small ? 26 : 45));
    pose.position.set(p.x, p.y, p.z);
    pose.rotation.y = Math.atan2(eye.x - p.x, eye.z - p.z);
    pose.updateMatrix();
    for (const part of [new THREE.BoxGeometry(width, 1, .08).translate(0, y, 0),
      new THREE.CylinderGeometry(.075, .09, y + .85, 6).translate(0, y / 2 - .125, -.12)]) {
      part.deleteAttribute('uv');
      hardware.push(tintGeometry(part.applyMatrix4(pose.matrix), '#aab6bd'));
    }
    const face = new THREE.PlaneGeometry(width, 1).translate(0, y, .05);
    const uv = face.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (column + uv.getX(j)) / (small ? 4 : 1), 1 - (row + 1 - uv.getY(j)) / rows);
    }
    faces.push(face.applyMatrix4(pose.matrix));
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const boards = new THREE.Mesh(mergeGeometries(faces)!, new THREE.MeshBasicMaterial({ map }));
  boards.name = track.definition.id + '-route-signs';
  faces.forEach(face => face.dispose());
  root.add(boards);
}
