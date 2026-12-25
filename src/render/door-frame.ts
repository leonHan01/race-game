import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';

export const hasDoors = (v: VehicleDefinition) => v.mode === 'car' && (v.edition ?? v.id) !== 'kite';

// B and C pillars, in the same longitudinal frame as the body generators.
// The rear opening narrows at the bottom to clear the wheel arch.
const fourDoor: Record<string, [number,number]> = {
  tt02delta: [.184,1.081],
  kyoshowrc: [.234,1.12],
  mjx14303: [.293,1.12], mjx14304: [.293,1.12],
  swift: [.236,1.21], coast: [.316,1.063], summit: [.3,1.096], relay: [.163,1.21],
  a6l: [.222,1.28], a7: [.267,1.27], a3sport: [.308,1.06], model3: [.276,1.178],
  su7: [.305,1.27], su7ultra: [.194,1.172], g6: [.174,1.172], mega: [-.081,1.093],
  p7: [.248,1.172], g63: [.268,1.193], defender: [.302,1.272],
  landcruiser: [.291,1.275], wrangler: [.244,1.136], atlas: [.39,1.41], strata: [.405,1.39],
  aero: [.206,1.091], ridge: [.117,.93], tlxgt: [.27,.968],
};
const rearEdge: Record<string,number> = {
  rxvision: 0.77,
  tz3: 0.86,
  z8coupe: 0.74,
  f12cilindri: 0.78,
  bristolfighter: 0.8,
  supraa90: 0.76,
  f12berlinetta: 0.84,
  vipergts: 0.8,
  peugeot907: 0.88,
  sagaris: 0.77,
  ferrariroma: 0.77,
  db7zagato: 0.77,
  devongtx: 0.77,
  one77: 0.77,
  z4e86: 0.82,
  alfa8c: 0.86,
  slrmclaren: 0.82,
  corvettec7: 0.79,
  miniz787: .415, mf01bug: .311, wpld14: -.488,
  infraction: .29, fmsfj45: .212,
  mjx10306: .54, falcon: .549, comet: .67, nomad: .388, vortex: .3, pulse: .29,
  bronco: .566, jimny: .448, ibex: .586, bison: .487, titan: .54, oryx: .36,
  anvil: .473, chisel: .36, spire: .36, quartz: .38, clipper: .26,
  jesko: .413, jeskoabsolut: .413, chiron: .543, huayra: .441, p918: .448, f40: .478, rx7fd: .53,
  gallardo: .496, sesto: .5, agera: .393, nsx90: .508, sl300: .795, zproto: .724, rx7fc: .716,
  m4: .59, p911: .53, gtr: .6, amggt: .725, amggtcc: .725, f458: .34, aventador: .38, svj: .327, countach: .432, centenario: .437,
  amgone: .38, one1: .4, cayman: .48, turbo930: .46, vulcan: .46,
  veneno: .38, r8: .48, m570s: .42, r35nismo: .61, p1: .35,
  // Centre the showroom cut on the post at mid-height. Keep the fixed
  // quarter windows and their ventilation fittings on the chassis.
  veyron: .56, senna: .314, nismogt3: .632, z06gt3: .39, rcfgt3: .626, bentleygt3: .73,
  vantagegt3: .648,
  kz1r: .357, exigegt3: .3, xkrgt3: .639, c7gt3r: .617, scg003c: .45,
  b6gt3: .665, mcgt3: .62, slsgt3: .84, vipergt3r: .88, rs01: .406,
  f488gt3: .309, morgangt3: .885,
  r35zero: .614, venturigt3: .351, grgt3: .659,
  missionx: .45, thunder: .587,
};

export function isGlass(mesh: THREE.Mesh) {
  return mesh.name === 'vehicle-glass' || (!Array.isArray(mesh.material) && mesh.material.name === 'Tinted glass');
}

export function doorFrame(vehicle: VehicleDefinition, meshes: readonly THREE.Object3D[], keepPanes = false) {
  const id = vehicle.edition ?? vehicle.id;
  const road = roadSpec(vehicle), trail = vehicle.suspension;
  const cage = trail && vehicle.body === 'raid';
  const side = new THREE.Box3();
  const p = new THREE.Vector3();
  const panes: THREE.Vector3[] = [];
  // The imported Jesko has steeply raked side panes.
  const authored = meshes[0]?.parent?.userData;
  const sideNormal = authored?.ccRoad==='jesko' ? .59 : .72;
  for (const mesh of meshes) {
    if (!(mesh instanceof THREE.Mesh) || !isGlass(mesh) || vehicle.body === 'roadster') continue;
    const {position, normal} = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (normal.getX(i) * position.getX(i) <= 0 || Math.abs(normal.getX(i)) < sideNormal) continue;
      p.fromBufferAttribute(position,i);
      if (p.x > .28) {
        side.expandByPoint(p);
        if (keepPanes) panes.push(p.clone());
      }
    }
  }

  // The GLBs use axle height as zero. Procedural shells use road level.
  const spec = road ?? trail;
  const clearance = spec ? spec.halfBase - spec.radius - (trail ? .16 : .105) : .636;
  let width = road ? road.bodyWidth/2 : trail ? Math.min(1.04,trail.halfTrack+.06) : 1;
  let sill = road ? .245-road.radius : trail ? .15 : .485;
  let top = side.isEmpty() ? (road ? .46 : 1.15) : side.max.y+.009;
  let inset = side.isEmpty() ? width*.7 : side.min.x-.018;
  let front = side.isEmpty() ? -.61 : Math.max(-clearance,side.min.z-.036);
  let back = rearEdge[id] ?? (road && !side.isEmpty()
    ? THREE.MathUtils.clamp(side.min.z + 1.24,.32,Math.min(.78,side.max.z)) : .6);
  if (!spec) front = -.795;
  if (id === 'ae86') { front = -.63; back = .58; }
  // The LMGT3 rocker rises at the rear intake. Keep the moving skin above
  // the carbon sill and leave the fuel filler on the fixed quarter.
  if (id === 'm4' || id === 'm4clubsport' || id === 'm4gt3' || id === 'm4gaha') {
    front = -.455; back = .565; sill = .302 - road!.radius;
  }
  if (id === 'mustanggt3') { front = -.695; back = .692; }
  if (authored?.sartheGT3 || authored?.ccRoad || authored?.profileCoupe) front = authored.doorFront;
  if (id === 'relay') front = -1.08;
  if (id === 'mammoth') { front = -2.16; back = -1.054; sill = .615; }
  if (vehicle.body === 'roadster') { front = -.61; top = road ? .54 : 1.16; inset = width*.73; }
  if (id === 'wpld14') {
    width = .752; inset = .61; front = -1.341; back = -.489; sill = .386; top = 1.339;
  }
  if (id === 'broncor') {
    // The window is open. Only the skin below the bar swings out.
    width = .929; inset = .83; front = -.72; back = .36; sill = .236; top = 1.052;
  }
  if (id === 'wrangler318' && trail) {
    // The hinge and latch stay fixed relative to their respective axles.
    width = .814; inset = .725; sill = .226; top = 1.126;
    front = .796 - trail.halfBase;
    back = trail.halfBase - 1.014;
  }
  if (cage) {
    width = id === 'gecko' ? .48 : .76;
    inset = width-.104;
    front = -.55; back = .49; top = .79;
    // Keep the hoop, shock pockets and sail panels on the chassis.
    if (id === 'gecko') {
      inset = .437; front = -.579; back = .206; sill = .068; top = .579;
    } else if (id === 'fennec') {
      width = .78; inset = .704; front = -.827; back = .536; sill = .24; top = .933;
    } else if (id === 'viper') {
      width = .775; inset = .71; front = -.789; back = .518; sill = .226; top = .917;
    } else if (id === 'wildcat') {
      width = .775; inset = .692; front = -.899; back = .527; sill = .182; top = .983;
    }
    if (id === 'traxxasudr') {
      width = 1.02; inset = .843; front = -.88; back = .49; sill = .01; top = .79;
    }
    if (id === 'mjxh12y') {
      width = .789; inset = .733; front = -.66; back = .55; sill = .206; top = .776;
    }
    if (id === 'cobra') {
      // Only the outside skin moves. The window net and side bars stay fixed.
      inset = .73; front = -.823; back = .792; sill = .21; top = .708;
    }
    if (id === 'scorpion') {
      width = .762; inset = .731; front = -1.096; back = -.052; sill = .111; top = .691;
    }
  }
  const posts = fourDoor[id];
  return { width, inset, front, back, sill, top, side, panes, posts, clearance };
}
