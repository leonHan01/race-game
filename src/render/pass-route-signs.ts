import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { USUI_CURVES } from '../content/usui';
import type { Track } from '../simulation/track';
import type { PassSites } from './mountain-pass';
import { PassParts } from './gunma-parts';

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
  const fittings = new PassParts();

  // Worn folded edges and dome-head fixings, kept clear of the lettering.
  function finish(width: number, seed: number) {
    for (let i = 0; i < 54; i++) {
      const x = (i * 131 + seed * 19) % width;
      ctx.fillStyle = i % 3 ? '#36291936' : '#e3eae433';
      ctx.fillRect(x, i % 2 ? 122 : 1, 1 + i % 4, 2 + i % 3);
    }
    for (const x of [12,width-12]) for (const y of [12,116]) {
      ctx.fillStyle = '#1b273b';
      ctx.fillRect(x-2,y-1,5,5);
      ctx.fillStyle = '#d2d7cf';
      ctx.fillRect(x-2,y-2,4,4);
    }
  }
  for (const [i, { distance, badge, title, subtitle, route }] of signs.entries()) {
    ctx.setTransform(1, 0, 0, 1, 0, i * 128);
    ctx.fillStyle = ['#174882','#134687','#184980'][i % 3];
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#f0f2e9'; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(5,5,502,118,9);
    ctx.stroke();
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
      ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif';
      ctx.fillText(curves.length ? '国道' : '県道',72,curves.length ? 36 : 41);
      ctx.font = 'bold 45px Arial';
    } else {
      ctx.fillStyle = '#ffc53a'; ctx.fillRect(18, 16, 108, 96);
      ctx.fillStyle = '#142438'; ctx.font = 'bold 76px Arial';
    }
    if (route && curves.length) ctx.fillText(badge, 72, 70, 56);
    else ctx.fillText(badge, 72, route ? 83 : 91, route ? 78 : 102);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 54px sans-serif';
    ctx.fillText(title, 317, 66, 344);
    ctx.font = 'bold 30px Arial'; ctx.fillText(subtitle, 317, 104, 344);
    finish(512,i);
    mount(distance, i, 0, false);
  }
  for (const [i, [distance, number]] of curves.entries()) {
    const row = signs.length + Math.floor(i / 4), column = i % 4;
    ctx.setTransform(1, 0, 0, 1, column * 128, row * 128);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#155495'; ctx.fillRect(3, 54, 122, 71);
    ctx.font = 'bold 37px sans-serif'; ctx.fillText('カーブ', 64, 42);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 65px Arial'; ctx.fillText(String(number), 64, 113, 116);
    finish(128,i);
    mount(distance, row, column, true);
  }
  function mount(distance: number, row: number, column: number, small: boolean) {
    const width = small ? 1 : 3.6, y = small ? 1.75 : 2.45;
    const p = track.position(distance, -track.boundaryEdge - 1.95);
    const eye = track.sample(distance - (small ? 26 : 45));
    pose.position.set(p.x, p.y, p.z);
    pose.rotation.y = Math.atan2(eye.x - p.x, eye.z - p.z);
    pose.updateMatrix();
    fittings.frame.copy(pose.matrix);
    fittings.box(0,y,0,width,1,.073,'#929c9c');
    for (const side of [-1,1]) {
      fittings.box(0,y+side*.492,.038,width,.024,.014,'#ced0c8');
      fittings.box(side*(width/2-.011),y,.038,.022,.97,.014,'#b9c0be');
      fittings.box(0,y+side*.31,-.074,width-.12,.092,.091,'#727c7b');
    }
    for (const x of small ? [0] : [-1.07,1.07]) {
      fittings.cylinder(x,y/2-.19,-.188,.068,y+1.21,'#969f9f');
      fittings.cylinder(x,-.12,-.188,.157,.75,'#77766b');
      fittings.cylinder(x,y+.429,-.188,.078,.048,'#555e5c');
      for (const dy of [-.31,.31]) {
        fittings.cylinder(x,y+dy,-.188,.084,.081,'#585f60');
        fittings.box(x,y+dy,-.153,.26,.064,.086,'#818b8f');
      }
    }
    const face = new THREE.PlaneGeometry(width, 1).translate(0, y, .05);
    const uv = face.attributes.uv;
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, (column + uv.getX(j)) / (small ? 4 : 1), 1 - (row + 1 - uv.getY(j)) / rows);
    }
    faces.push(face.applyMatrix4(pose.matrix));
  }
  hardware.push(fittings.geometry());
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  const film = new THREE.MeshLambertMaterial({ map });
  // Bright lettering returns more light to an approaching driver than the
  // blue background. Fade the fine prismatic pattern before it aliases.
  film.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 mm = vMapUv * vec2(3600.,${rows}. * 1000.);
      float facing = max(0.,dot(normal,normalize(vViewPosition)));
      float closeFilm = 1. - smoothstep(1.,5.,length(fwidth(mm)));
      float grain = sin(mm.x*.89 + mm.y*.74) * sin(mm.y*1.13 - mm.x*.61);
      float white = smoothstep(.23,.79,diffuseColor.g);
      float retro = pow(facing, 7.) * (.16 + white * .46);
      outgoingLight = .78 * outgoingLight + diffuseColor.rgb * (.15 + retro + closeFilm * .052 * grain);
      #include <opaque_fragment>`);
  };
  film.customProgramCacheKey = () => 'pass-sign-film-' + rows;
  const boards = new THREE.Mesh(mergeGeometries(faces)!, film);
  boards.name = track.definition.id + '-route-signs';
  faces.forEach(face => face.dispose());
  root.add(boards);
}
