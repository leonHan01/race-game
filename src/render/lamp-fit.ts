import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { emitters } from './vehicle-lamps';

// Percentage growth across the assembly and vertically. Select the main
// chamber by height above the road (mm) where fog lamps or a second deck
// of lights would otherwise put the centre of expansion in empty paint.
type Fit = [width: number, height: number, bottom?: number, top?: number];
type Pair = [nose: Fit, tail: Fit];
const paired: Pair = [[12,16,410],[10,12,220,1000]];
const roundTail: Fit = [9,10,540,1050];
const bridge: Fit = [0,26,480,980];
const r35: Pair = [[12,16,430], [8,11,690,960]];
const gt911: Pair = [[13,14,540],bridge];
const m4: Pair = [[12,17],[8,14]];
const profiles: Record<string,Pair> = {
  swift:[[14,20,800],[9,11]], falcon:[[12,18],[6,15]], comet:[[11,22],[9,19]],
  nomad:[[12,11],[13,9]], thunder:[[7,9],[4,14]], vortex:[[11,17],[8,19]],
  summit:[[12,21],[9,16,810,1160]], neon:[[11,15,1110],roundTail],
  coast:[[10,19],[8,16]],
  relay:[[13,20,810],[22,7,1000,1900]], pulse:[[13,10],[18,7]],
  model3:[[11,19],[8,16]], su7:[[8,16],bridge], su7ultra:[[11,17],bridge],
  grsupra:[[12,20,410],[10,15,220,1000]],
  s13drift:[[12,21,410],[10,17,220,1000]],
  landcruiser:[[12,17,950],[7,17,940,1350]],
  g6:[[0,24,670,830],bridge], mega:[[0,25,580,750],bridge],
  p7:[[0,25,550,700],[0,28,690,880]],
  turbo930:[[12,14,520],[0,18,340,690]], sl300:[[12,12],[14,13]],
  morgangt3:[[10,11],[15,15]],
  a6l:[[9,14],[9,15]], a7:[[10,17],bridge],
  m4, m4gt3:m4, m4clubsport:m4, m4gaha:m4, m4pixel:m4, m4lmgt3:m4,
  gtr:r35, r35zero:r35, nismogt3:r35, r35nismo:[[14,16],r35[1]],
  p911:[[15,15,510],bridge], gt3rs:gt911, gt3r:gt911, rs992:gt911,
  f458:[[14,16],[15,15,630,900]], laferrari:[[14,16],[12,12,600,900]],
  f488gt3:[[15,15],roundTail], veyron:[[11,26],[12,14,540,1050]], f40:[[17,24],roundTail],
  aventador:[[12,17],[9,20]], p1:[[10,15],[6,14,280,800]],
  amggt:[[20,19],[7,22]], amggt3:[[14,15],[7,19]], chiron:[[13,29],[8,19]],
  gallardo:[[21,21],[10,13]], p918:[[26,27],[11,18]], agera:[[18,23],[12,18]],
  one1:[[13,24],[13,24]], dbs:[[12,24],[11,23]], m570s:[[12,24],[11,23]],
  f296:[[11,17],[7,26]], ae86:[[16,18],[14,24]], laurel:[[10,10],[20,16]],
  vantagegt3:[[16,18],[0,19]], z4gt3:[[16,21],[11,16]],
  z06gt3:[[15,18,410],[10,15]], exigegt3:[[16,18],[12,16]], xkrgt3:[[15,19],[11,16]],
  huayra:[[18,19],[14,16]], nsx90:[[15,18,480],[11,14]], rx7fc:[[15,19,410],[11,16]],
  rs01:[[12,17,390],[0,19]],
  missionx:[[14,18,380],bridge], m720gt3:[[12,18,360],[9,14]],
  anvil:[[24,24],[21,17]], f150raptor:[[25,25],[24,17]],
  g63:[[9,9],[10,19]], bronco:[[9,9,890],[13,9,820,1300]],
  wrangler:[[10,10,920],[13,10,840,1240]], wrangler318:[[26,26],[14,12]],
  defender:[[11,14,930],[14,10]], jimny:[[12,12,770],[24,24]],
  ibex:[[11,11],[19,10]], bison:[[15,15],[21,10]], titan:[[26,26],[12,10]],
  gecko:[[15,15],[12,18,820,1100]], cobra:[[25,25],[14,13]],
  mammoth:[[14,14,600,1300],[20,19]], broncor:[[10,10],[13,16,1150,1550]],
};

// Disjoint lower modules have their own optical axes. Expanding a single
// box around both decks would stretch the empty space between them.
const lowerFront: Record<string,Fit> = {
  g6:[13,16,350,590], mega:[13,17,350,510], p7:[15,18,280,460],
  p911:[9,17,310,420], gt3rs:[9,17,270,405],
  rs992:[9,17,270,405], gtr:[9,16,290,395], r35zero:[9,16,290,395],
  jimny:[10,15,440,650], bronco:[10,12,530,760], wrangler:[10,12,550,770],
  rs01:[10,14,180,335], missionx:[10,14,130,285], m720gt3:[9,14,120,300],
  nsx90:[12,20,330,450], z06gt3:[10,13,150,290],
  landcruiser:[12,14,450,780],
};

export function lampEnd(node: THREE.Mesh) {
  const name = Array.isArray(node.material) ? '' : node.material.name;
  return emitters.has(name) || node.name === 'vehicle-light' ? -1 :
    name === 'Brake' || node.name === 'vehicle-brake' ? 1 : 0;
}

export function lampBodyId(vehicle: VehicleDefinition) {
  return vehicle.velocity ? vehicle.id : vehicle.bodyAsset ?? vehicle.edition ?? vehicle.id;
}

const fitted = new WeakSet<THREE.Object3D>();
/** Stretch the seat, bezel and optics together, in axle coordinates. A
 * compact, continuously differentiable falloff leaves the adjacent wheel
 * and cabin alone. Never scale a whole batch around the vehicle origin. */
export function fitLampAssemblies(body: THREE.Object3D, vehicle: VehicleDefinition) {
  if (vehicle.mode !== 'car' || (vehicle.edition ?? vehicle.id) === 'kite' || fitted.has(body)) return;
  fitted.add(body);
  const id = lampBodyId(vehicle);
  const pair: Pair = profiles[id] ?? (vehicle.suspension ? [[12,14],[12,14]] : paired);
  type Attribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  const mounts: ((p:Attribute, n:Attribute, i:number)=>boolean)[] = [];
  function mount(end: number, [growX,growY,low=0,high=3000]: Fit, tier=0) {
    const box = new THREE.Box3(), point = new THREE.Vector3();
    for (const mesh of body.children) {
      if (!(mesh instanceof THREE.Mesh) || mesh.position.lengthSq()>0 || lampEnd(mesh)!==end) continue;
      const p = mesh.geometry.attributes.position;
      for (let i=0; i<p.count; i++) {
        point.fromBufferAttribute(p,i);
        point.x = Math.abs(point.x);
        point.z *= end;
        const y = (point.y+body.position.y)*1000;
        if (point.z>1.1 && point.x>.25 && y>=low && y<=high) box.expandByPoint(point);
      }
    }
    if (box.isEmpty()) return;
    if (box.min.x<.27 || growX===0) box.min.x = 0;
    const centre = box.getCenter(point), size = box.getSize(new THREE.Vector3());
    // Do not pull apart a bridge or the split at a tailgate. Preserve
    // the outer shoulder on lamps already flush with the quarter panel.
    const width = Math.max(.055,size.x*.5), height = Math.max(.045,size.y*.5);
    const sx = box.min.x<.27 ? 0 : Math.min(growX/100,.024/width);
    const sy = Math.min(growY/100,.018/height);
    const extension = Math.min(.023,size.z*.105);
    const inner = box.min.z, outer = box.max.z;
    const start = outer-Math.max(.04,size.z);
    const normal = new THREE.Vector3();
    const fade = (t:number) => t<=0 ? 1 : t>=1 ? 0 : 1-t*t*(3-2*t);
    const slope = (t:number) => t<=0 || t>=1 ? 0 : 6*t*(t-1);
    // Keep the shared fade wider than the maximum displacement.
    mounts.push((p,n,i) => {
      const z = end*p.getZ(i);
      if (z<=inner-.15 || z>=outer+.15) return false;
      const sign = p.getX(i)<0 ? -1 : 1;
      const x = Math.abs(p.getX(i))-centre.x, y = p.getY(i)-centre.y;
      // Shorten the falloff facing the neighbouring tier. A broad blend
      // here would compress the other light as it expands this one.
      const blend = tier*y<0 ? .074 : .14;
      const u = (Math.abs(x)-width)/.175, v = (Math.abs(y)-height)/blend;
      if (u>=1 || v>=1) return false;
      normal.fromBufferAttribute(n,i);
      normal.x *= sign;
      normal.z *= end;
      const wx = fade(u), wy = fade(v);
      const dx = slope(u)*Math.sign(x)/.175, dy = slope(v)*Math.sign(y)/blend;
      const d = (Math.abs(z-centre.z)-size.z*.5)/.15;
      const wz = fade(d), dz = slope(d)*Math.sign(z-centre.z)/.15;
      const t = THREE.MathUtils.clamp((outer-z)/(outer-start),0,1);
      const back = -extension*t*t*(3-2*t);
      const shift = sx*x, rise = sy*y, weight = wx*wy*wz;
      // The Jacobian is a diagonal scale plus displacement times the
      // gradient of the common mask. Apply its inverse transpose once.
      const ax = 1+sx*weight, ay = 1+sy*weight;
      const az = 1+extension*6*t*(1-t)*weight/(outer-start);
      const gx = dx*wy*wz/ax, gy = wx*dy*wz/ay, gz = wx*wy*dz/az;
      normal.set(normal.x/ax,normal.y/ay,normal.z/az);
      const k = (normal.x*shift+normal.y*rise+normal.z*back)/(1+gx*shift+gy*rise+gz*back);
      normal.set((normal.x-k*gx)*sign,normal.y-k*gy,(normal.z-k*gz)*end).normalize();
      p.setXYZ(i,p.getX(i)+sign*shift*weight,p.getY(i)+rise*weight,end*(z+back*weight));
      n.setXYZ(i,normal.x,normal.y,normal.z);
      return true;
    });
  }
  mount(-1,pair[0],lowerFront[id] ? 1 : 0);
  if (lowerFront[id]) mount(-1,lowerFront[id],-1);
  mount(1,pair[1]);
  const visited = new Set<THREE.BufferGeometry>();
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const g: THREE.BufferGeometry = mesh.geometry;
    const {position,normal} = g.attributes;
    if (!normal || mesh.position.lengthSq()>0 || visited.has(g)) continue;
    visited.add(g);
    let changed = false;
    for (const fit of mounts) for (let i=0; i<position.count; i++) {
      if (fit(position,normal,i)) changed = true;
    }
    if (!changed) continue;
    position.needsUpdate = normal.needsUpdate = true;
    if (g.boundingBox) g.computeBoundingBox();
    if (g.boundingSphere) g.computeBoundingSphere();
  }
}
