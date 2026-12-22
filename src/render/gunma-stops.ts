import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { PassParts } from './gunma-parts';

type Sample = (x: number, z: number) => number;
type Blocked = (x: number, z: number) => boolean | undefined;
const stops = {
  akina: { name: '榛名湖　みやげ処', second: '伊香保　休憩所', roof: '#873e32', cloth: '#873929', wall: '#cebda6' },
  akagi: { name: '白樺　案内所', second: '姫百合　休憩所', roof: '#394e49', cloth: '#32665d', wall: '#dfd5bb' },
  myogi: { name: '妙義　観光案内', second: 'みょうぎ　物産館', roof: '#444549', cloth: '#66537b', wall: '#c7b692' },
  usui: { name: '峠の茶屋', second: '横川　茶房', roof: '#4b4140', cloth: '#2c4966', wall: '#ac8763' },
};
type Stop = typeof stops[keyof typeof stops];

function storefront(style: Stop) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  rect(0,0,512,1024,'#fff');
  ctx.textAlign = 'center';
  const curtain = style === stops.usui ? '峠　　力餅' : style === stops.akagi ? '赤城　　案内' :
    style === stops.myogi ? '地元　　物産' : '営業中　　お食事';
  const parking = style === stops.akagi ? 'P　姫百合駐車場' : 'P　駐車場';
  for (const [i, text] of [style.name, style.second, curtain, parking].entries()) {
    const top = i * 128;
    rect(0, top, 512, 128, i === 3 ? '#1b5087' : i === 2 ? style.cloth : '#463127');
    if (i < 2) for (let j = 0; j < 65; j++) {
      rect((j * 137) % 351, top + (j * 41) % 127, 90 + j % 12 * 17, 1, '#b48d6130');
    }
    ctx.fillStyle = '#fff3d5';
    ctx.font = 'bold 84px "Hiragino Mincho ProN", serif';
    ctx.fillText(text, 256, top + 94, 472);
  }
  // The reflected tree line sits behind the mullions and paper notices.
  rect(0,512,512,128,'#263436');
  for (let x = 0; x < 512; x += 2) {
    const edge = 37 + 10 * Math.cos(x * .061) + 6 * Math.sin(x * .117) + 5 * Math.sin(x * 11);
    rect(x,512,2,edge,'#758889');
    rect(x,512 + edge,2,19 + 9 * Math.sin(x * .47),'#344740');
  }
  for (let i = 0; i < 6; i++) {
    rect(85 * i,512,6,128,'#132022');
    rect(85 * i + 6,512,2,128,'#97958c');
  }
  rect(0,568,512,4,'#302e29');
  for (let j = 0; j < 3; j++) {
    rect(20 + j * 35,581,28,38, ['#d4d0ae','#cea663','#b5c7ca'][j]);
    for (let i = 0; i < 4; i++) rect(24 + j * 35,586 + i * 6,19,2,'#534636');
  }
  // A roll-up shutter and the illuminated rows of a drinks machine.
  rect(0,640,512,128,'#aaa69c');
  for (let y = 640; y < 768; y += 5) {
    rect(0,y,512,1,'#625f5b');
    rect(0,y+1,512,1,'#dad7ce');
  }
  rect(0,768,512,128,'#c4d5db');
  for (let i = 0; i < 12; i++) {
    rect(7 + 42 * i,784,29,74,['#bc3727','#eab862','#3a637f','#586845','#d9d4c6'][i % 5]);
    rect(12 + 42 * i,787,4,69,'#ffffff7a');
    rect(7 + 42 * i,865,30,11,'#253644');
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function shop(b: PassParts, style: Stop, second: boolean, upper: boolean, footing: number) {
  const timber = '#503a2c', fascia = '#372f29', zinc = '#727678';
  const wall = upper ? 5.85 : 3.32;
  b.box(0,-footing/2,0,8.7,footing,5.95,'#68675e');
  b.box(0,.08,.65,9,.24,7.45,'#a19b8d');
  b.box(0,wall/2,0,8.5,wall,5.6,style.wall);
  b.box(0,wall+1.225,0,9.83,.12,.25,fascia);
  b.box(0,2.56,2.845,8.43,.48,.13,'#74614a');
  for (const x of [-4.18,-1.38,1.38,4.18]) b.box(x,1.47,2.95,.12,2.62,.16,timber);
  // Shadow gap, return boards and pressed-metal seams on both roof pitches.
  for (const side of [-1,1]) {
    const angle = side * .34;
    b.box(0,wall+.47,side*1.77,9.65,.19,3.86,fascia,angle);
    b.box(0,wall+.59,side*1.77,9.77,.09,3.86,style.roof,angle);
    for (let i = -10; i <= 10; i++) b.box(i*.46,wall+.65,side*1.77,.036,.044,3.85,style.roof,angle);
    for (let i = 0; i < 9; i++) {
      b.box(side*4.18,wall+.068+i*.133,0,.15,.139,5.65-i*.62,timber);
    }
    b.box(0,wall-.13,side*3.57,9.82,.13,.15,zinc);
    b.cylinder(side*4.32,wall*.5,2.8,.068,wall,zinc);
    b.box(side*4.32,wall-.16,3.18,.13,.12,.81,zinc);
    b.box(side*4.27,1.58,0,.1,1.66,3.7,timber);
    b.print(side*4.334,1.58,0,3.55,1.49,4,side*Math.PI/2);
    b.box(side*4.05,1.44,4,.16,2.6,.16,timber);
    b.box(side*4.05,.39,4,.29,.55,.29,'#868177');
    if (upper) {
      b.box(side*2,4.48,2.83,3.6,1.54,.14,timber);
      b.print(side*2,4.48,2.915,3.42,1.39,4);
      b.box(side*2,3.68,2.98,3.75,.11,.45,fascia);
    }
  }
  b.box(0,2.68,3.55,9.4,.14,2,style.roof,.16);
  b.box(0,2.39,4.49,9.41,.22,.14,fascia);
  b.box(0,3.08,3.05,4.3,.89,.52,fascia);
  b.print(0,3.08,3.326,4.16,.83,second ? 1 : 0);
  for (const bay of [-1,0,1]) {
    b.box(bay*2.66,1.28,2.84,2.65,2.18,.13,timber);
    b.print(bay*2.66,1.29,2.916,2.49,2.04,bay === -1 && upper ? 5 : 4);
  }
  b.print(0,2.05,3.24,2.4,.58,2);
  for (let i = -1; i <= 1; i++) b.box(i*.61,2.05,3.25,.027,.58,.02,fascia);
  b.box(0,2.36,3.24,2.66,.05,.06,timber);
  // Recessed outdoor condenser with a louvred grille.
  b.box(-3.6,.66,3.24,1,.85,.58,'#b2b0a1');
  for (let i = 0; i < 8; i++) b.box(-3.61,.37+i*.082,3.54,.84,.04,.04,'#535954');
  b.box(3.48,1.13,3.38,1.1,1.89,.82,second ? '#a13429' : '#ded9ce');
  for (let j = 0; j < 3; j++) b.print(3.48,1.9-j*.24,3.81,1,.23,6);
  b.box(3.48,.51,3.8,.72,.18,.06,'#292f32');
  b.box(3.79,1.03,3.81,.26,.36,.05,'#535651');
  if (style === stops.usui) {
    for (const x of [-1.63,1.63]) {
      b.cylinder(x,2.31,3.94,.024,.44,fascia);
      b.cylinder(x,1.98,3.94,.17,.4,'#f3cf92');
      for (const dy of [-.2,.2]) b.cylinder(x,1.98+dy,3.94,.166,.044,fascia);
    }
    b.box(-1.63,.53,4,.13,.61,.36,timber);
    b.box(-2.72,.53,4,.13,.61,.36,timber);
    b.box(-2.18,.82,4,1.69,.094,.42,'#955539');
    for (let i = 0; i < 9; i++) b.box(-3.82+i*.23,1.54,3.04,.059,1.76,.055,timber);
  } else if (style === stops.akina) {
    b.box(0,3.65,3.18,8.35,.16,.86,'#625d58');
    for (const y of [3.87,4.46]) b.box(0,y,3.57,8.28,.052,.064,zinc);
    for (let i = -14; i <= 14; i++) b.box(i*.29,4.07,3.56,.036,.79,.051,fascia);
  } else if (style === stops.myogi) {
    for (let i = 0; i < 3; i++) {
      const x = -3.39 + .82*i;
      b.box(x,.5,4.03,.74,.62,.51,'#785338');
      for (let j = 0; j < 3; j++) b.box(x,.35+.18*j,4.3,.77,.137,.056,'#b88254');
      b.box(x,.85,4.01,.69,.12,.43,i === 1 ? '#819047' : '#b55b2d');
    }
  } else {
    // White directional blades under the taller blue parking board.
    b.cylinder(-4.33,1.67,4.24,.061,3.21,zinc);
    b.box(-4.33,3.45,4.24,2.12,.62,.12,zinc);
    b.print(-4.33,3.45,4.32,2.09,.6,3);
    for (const y of [2.65,2.94]) {
      b.box(-4.33,y,4.24,1.76,.228,.13,'#ebe8da');
      b.box(-4.33,y,4.32,1.46,.059,.02,'#375576');
    }
  }
  if (second && style !== stops.akagi) {
    b.box(-3.46,3.05,3.16,1.69,.55,.16,'#e0dfd4');
    b.print(-3.46,3.05,3.26,1.61,.51,3);
  }
}

function distributionPole(parts: PassParts, transformer: boolean) {
  const steel = '#525956', porcelain = '#b6c8c3';
  parts.cylinder(0,4.91,0,.202,11.32,'#a09e95',true);
  parts.cylinder(0,.3,0,.207,1.15,'#494b46');
  for (let j = 0; j < 3; j++) parts.cylinder(0,.33+j*.21,0,.209,.103,'#d7a027');
  for (const y of [1.85, 6.83, 8.83, 9.77]) parts.cylinder(0,y,0,.194-y*.004,.086,steel);
  parts.box(0,9.77,0,2.81,.12,.12,steel);
  parts.box(0,7.15,0,1.16,.095,.11,steel);
  for (const side of [-1,1]) {
    parts.wire(new THREE.Vector3(0,8.83,0), new THREE.Vector3(side,9.77,0), .045, steel);
    parts.box(0,1.57,side*.184,.21,.3,.036,'#d3d4c6');
    parts.box(0,1.63,side*.205,.18,.064,.012,'#274b62');
  }
  for (const x of [-1.18,0,1.18]) {
    const y = x ? 9.96 : 10.61;
    parts.cylinder(x,y,0,.063,.35,porcelain);
    for (const dy of [-.04,.074]) parts.cylinder(x,y+dy,0,.112,.053,porcelain);
  }
  if (transformer) {
    parts.box(.41,7.59,0,.96,.14,.5,steel);
    parts.cylinder(.51,8.13,0,.334,.98,'#838c8b');
    for (const y of [7.71,8.59,8.65]) parts.cylinder(.51,y,0,.36,.048,steel);
    for (const x of [.36,.66]) parts.cylinder(x,8.76,0,.076,.22,porcelain);
    parts.wire(new THREE.Vector3(.66,8.87,0), new THREE.Vector3(1.18,10.12,0), .024,steel);
    parts.wire(new THREE.Vector3(.36,8.87,0), new THREE.Vector3(0,10.75,0), .024,steel);
  }
}

function utilityRuns(root: THREE.Object3D, track: Track, height: Sample, blocked: Blocked) {
  const poles = new PassParts(), lines = new PassParts();
  const bases: THREE.Vector3[] = [];
  const frame = new THREE.Matrix4();
  const point = new THREE.Vector3(), last = new THREE.Vector3();
  const edge = track.shoulderEdge;
  const intervals = [46, track.length * .36, track.length - 190];
  // Short separate runs leave the valley, bridge and tunnel approaches open.
  for (const [group, start] of intervals.entries()) {
    const side = group === 1 ? -1 : 1;
    let previous: THREE.Matrix4 | undefined;
    for (let i = 0; i < 6; i++) {
      const d = start + i * 32;
      const p = track.position(d, side * (edge + 3.82));
      const road = track.project(p.x,p.z), y = height(p.x,p.z);
      if (!Number.isFinite(y) || Math.abs(y - p.y) > 3 || Math.abs(road.lane) < edge + 3 ||
          blocked(p.x,p.z) || (side < 0 && track.definition.mountainPass!.signs.some(([s]) => Math.abs(d-s) < 5))) {
        previous = undefined;
        continue;
      }
      frame.makeRotationY(track.headingBetween(d-12,d+12)).setPosition(p.x,y,p.z);
      poles.frame.copy(frame);
      distributionPole(poles, i === 1 && group !== 1);
      bases.push(new THREE.Vector3(p.x,y,p.z));
      if (previous) {
        // Reject a chord across a hairpin or through rising ground.
        let safe = true;
        const a = new THREE.Vector3().setFromMatrixPosition(previous);
        const b = bases.at(-1)!;
        const span = a.distanceTo(b);
        for (let j = 1; j < 8; j++) {
          point.lerpVectors(a,b,j/8);
          const road = track.project(point.x,point.z);
          if (Math.abs(road.lane) < edge + 1.6 || blocked(point.x,point.z) ||
              !(height(point.x,point.z) < point.y + 4)) { safe = false; break; }
        }
        if (safe && span > 12 && span < 45) {
          for (const [x,h] of [[-1.18,10.135],[0,10.785],[1.18,10.135],[-.46,7.14]]) {
            const from = new THREE.Vector3(x,h,0).applyMatrix4(previous);
            const to = new THREE.Vector3(x,h,0).applyMatrix4(frame);
            last.copy(from);
            const sag = (h < 8 ? 1.18 : .73) * (span/32) ** 2;
            for (let j = 1; j <= 8; j++) {
              const t = j/8;
              point.lerpVectors(from,to,t);
              point.y -= 4 * sag * t * (1-t);
              lines.wire(last,point,h < 8 ? .033 : .021,'#262832');
              last.copy(point);
            }
          }
        }
      }
      previous = frame.clone();
    }
  }
  for (const [name, parts] of [['poles', poles], ['wires', lines]] as const) {
    const geometry = parts.geometry();
    if (!geometry.index!.count) { geometry.dispose(); continue; }
    const material = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (name === 'wires') material.userData.drawDistance = 235;
    else material.name = 'gunma-built';
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'gunma-' + name;
    root.add(mesh);
  }
  return bases;
}

// Test the complete footprint in the local road frame. A stepped foundation
// spans moderate slopes. Reject steep cuts instead of burying a storefront.
export function buildPassStops(root: THREE.Object3D, track: Track, height: Sample, clearance: Sample,
  occupied: Blocked, shade: (x: number, z: number, radius: number, strength: number) => void) {
  const id = track.definition.id;
  if (id !== 'akina' && id !== 'akagi' && id !== 'myogi' && id !== 'usui') return;
  const lights = { value: 0 };
  const buildings = new PassParts(true);
  const sites: THREE.Vector3[] = [];
  const reserved = (x: number, z: number) => sites.some(p => (p.x-x)**2 + (p.z-z)**2 < 8.6**2);
  const test = new THREE.Vector3();
  // The right bank eases off beyond the first 200 m at Akagi. Leave the
  // opposite hillside clear for the azaleas and the view over the meadow.
  for (const [index, target] of [id === 'akagi' ? 224 : 94, track.length - 118].entries()) {
    let best = Infinity, low = 0;
    const pose = new THREE.Matrix4();
    for (let i = 0; i < 15; i++) {
      const d = target + (i % 2 ? -1 : 1) * Math.ceil(i/2) * 10;
      if (Math.abs(track.curvature(d)) > .009) continue;
      for (const side of [-1,1]) {
        const p = track.position(d,side*(track.shoulderEdge+8.9));
        if (occupied(p.x,p.z) || reserved(p.x,p.z)) continue;
        const f = track.sample(d);
        const m = new THREE.Matrix4().makeRotationY(Math.atan2(-side*f.rx,-side*f.rz)).setPosition(p.x,0,p.z);
        let min = Infinity, max = -Infinity;
        for (const x of [-5,0,5]) for (const z of [-3,0,4.5]) {
          test.set(x,0,z).applyMatrix4(m);
          const h = height(test.x,test.z);
          if (occupied(test.x,test.z) || clearance(test.x,test.z) < track.shoulderEdge + 3.2 ||
              !Number.isFinite(h)) { max = Infinity; continue; }
          max = Math.max(max,h); min = Math.min(min,h);
        }
        if (max-min > 4.2 || max > p.y+2.85 || max < p.y-2.6) continue;
        const score = max-min + .017 * Math.abs(d-target) + .51*Math.abs(max-p.y);
        if (score >= best) continue;
        pose.copy(m).setPosition(p.x,max+.04,p.z);
        best = score;
        low = min;
      }
    }
    if (!Number.isFinite(best)) continue;
    const site = new THREE.Vector3().setFromMatrixPosition(pose);
    sites.push(site);
    buildings.frame.copy(pose);
    if (!index && id !== 'akina') buildings.frame.scale(new THREE.Vector3(.83,1,1));
    shop(buildings,stops[id],!!index,id === 'akina' || (id === 'myogi' && !!index),site.y-low+.65);
    // Bring the entry steps down the bank. Keep a gap for the verge
    // between the bottom tread and the existing guardrail.
    test.set(0,0,6.65).applyMatrix4(pose);
    const rise = site.y + .2 - height(test.x,test.z);
    const steps = Math.min(14, Math.max(1, Math.ceil(rise/.19)));
    if (Number.isFinite(rise) && rise > 0 && clearance(test.x,test.z) > track.shoulderEdge + 1.6) {
      for (let i = 0; i < steps; i++) {
        const h = rise * (1-(i+.5)/steps);
        buildings.box(0,.2-rise + h/2,4.37 + (i+.5)*2.28/steps,1.96,h,2.3/steps,'#978e80');
      }
    }
    shade(site.x,site.z,8,.48);
  }
  if (sites.length) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: storefront(stops[id]) });
    material.name = 'gunma-built';
    material.userData.windowLight = lights;
    const shopfronts = new THREE.Mesh(buildings.geometry(),material);
    shopfronts.name = 'gunma-stops';
    root.add(shopfronts);
  }
  const poles = utilityRuns(root,track,height,(x,z) => occupied(x,z) ||
    sites.some(p => (p.x-x)**2+(p.z-z)**2 < 6.85**2));
  return { lights, sites, poles, reserved: (x: number,z: number) => reserved(x,z) ||
    poles.some(p => (p.x-x)**2+(p.z-z)**2 < 1.6**2) };
}
