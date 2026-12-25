import { rearPowerUnit } from '../content/engine-layout';
import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import type { Plane } from './showroom-cut';
import { trimBatch } from './showroom-interior';
import { tube } from './vehicle-geometry';

const { clamp } = THREE.MathUtils;
export function bayLayout(v: VehicleDefinition) {
  const id = v.edition ?? v.id;
  // Shared shells can have different drivetrains. The display follows the
  // selected car's tune, including the electric concept racers.
  const electric = v.engineSound?.name === '电机';
  const rear = rearPowerUnit(v);
  const hood = v.mode === 'car' && id !== 'kite' && id !== 'mammoth';
  const trunk = hood && id !== 'broncor' && v.body !== 'raid';
  const swing = id === 'wrangler318';
  const gate = v.body === 'truck' || swing;
  const hatch = !rear && !gate && (id === 'ae86' || ['hatch','wagon','suv','van'].includes(v.body));
  const fin = v.body === 'prototype';
  const wing = !rear && !gate && !hatch && (!!v.edition || ['comet','m4','amggt','amggtcc','gtr'].includes(id));
  return { hood, trunk, rear, electric, gate, swing, hatch, wing, fin };
}

export type BayKey = 'hood' | 'trunk';

export function bayView(layout: ReturnType<typeof bayLayout>, key: BayKey) {
  const rear = (key === 'hood') === layout.rear;
  const angle = rear ? (layout.fin ? -.92 : -.33) : Math.PI+.33;
  // Look over fixed wings, but under an upright liftgate.
  let pitch = key === 'hood' ? .83 : 1.02;
  if (rear) {
    if (layout.hatch) pitch = .35;
    else if (layout.gate) pitch = .74;
    else if (layout.wing) pitch = 1.27;
    else if (key === 'hood') pitch = 1.15;
  }
  return { angle, pitch };
}

// Probe the local skin, ignoring wheels, mirrors and high wings. Using
// triangle intersections also works on long panels without interior vertices.
function skinHeight(meshes: THREE.Mesh[], z: number, x: number) {
  const ray = new THREE.Ray(new THREE.Vector3(x,4,z),new THREE.Vector3(0,-1,0));
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), hit = a.clone();
  let high = -Infinity;
  for (const {geometry:g} of meshes) {
    const p = g.attributes.position, index = g.index?.array;
    for (let i=0; i<(index?.length ?? p.count); i+=3) {
      const j = index?.[i] ?? i, k = index?.[i+1] ?? i+1, l = index?.[i+2] ?? i+2;
      if (Math.min(p.getZ(j),p.getZ(k),p.getZ(l)) > z || Math.max(p.getZ(j),p.getZ(k),p.getZ(l)) < z ||
          Math.min(p.getX(j),p.getX(k),p.getX(l)) > x || Math.max(p.getX(j),p.getX(k),p.getX(l)) < x) continue;
      a.fromBufferAttribute(p,j); b.fromBufferAttribute(p,k); c.fromBufferAttribute(p,l);
      if (ray.intersectTriangle(a,b,c,false,hit)) high = Math.max(high,hit.y);
    }
  }
  return high > .05 ? high : undefined;
}

export function showroomBays(vehicle: VehicleDefinition, meshes: THREE.Mesh[], glass?: THREE.Mesh) {
  const layout = bayLayout(vehicle);
  const road = roadSpec(vehicle), trail = vehicle.suspension;
  const nose = road?.nose ?? trail?.nose ?? 2.16, tail = road?.tail ?? trail?.tail ?? 2.12;
  const width = road ? road.bodyWidth/2 : trail ? Math.min(1,trail.halfTrack+.055) : 1;
  const skin = meshes.filter(m => m === glass || m.name === 'vehicle-paint' ||
    !Array.isArray(m.material) && (m.material.name.startsWith('Paint_') || m.material.name === 'Smoked' || m.material.name === 'Recess' ||
    (m.material.name === 'Graphite' && (layout.hatch || layout.rear || vehicle.id === 'cobra'))));
  let windshield = 0;
  const p = glass?.geometry.attributes.position;
  if (p) for (let i=0; i<p.count; i++) {
    if (Math.abs(p.getX(i)) < .45) windshield = Math.max(windshield,-p.getZ(i));
  }

  function makeBay(key: BayKey) {
    const engine = key === 'hood', back = engine === layout.rear;
    const sign = back ? 1 : -1;
    const gate = back && layout.gate, hatch = back && layout.hatch;
    const utility = trail && vehicle.body === 'suv';
    const swing = gate && layout.swing;
    const exposed = vehicle.body === 'raid';
    const trueno = vehicle.id === 'ae86';
    const cobra = vehicle.id === 'cobra';
    // Keep the light guides, suspension mounts and fixed brow out of the lid.
    const trailHoods: Record<string, [number,number,number]> = {
      gecko: [.192,.772,1.333], fennec: [.355,.953,1.825],
      viper: [.237,.944,1.535], wildcat: [.335,.969,1.774],
    };
    const trailHood = trailHoods[vehicle.id];
    const half = trailHood ? trailHood[0] : cobra ? .426 : trueno ? (hatch ? .714 : .725) : width * (exposed ? .39 : gate || hatch ? .64 : engine ? .56 : .53);
    // Stop short of bumper lights and the bases of fixed aerofoils.
    let inner: number, outer: number;
    if (trailHood) {
      [,inner,outer] = trailHood;
    } else if (cobra) {
      // Lift the centre of the graphite bonnet behind the fixed grille.
      inner = .881;
      outer = 1.655;
    } else if (vehicle.id === 'scorpion') {
      // Stop at the foot of the windscreen, ahead of the diagonal braces.
      inner = 1.211;
      outer = 1.861;
    } else if (trueno) {
      // The bonnet ends behind the raised headlamp buckets. The entire
      // sloping backlight pivots at the roof, above the fixed tail lamps.
      inner = hatch ? .936 : .674;
      outer = hatch ? tail : 1.683;
    } else if (!back) {
      // MPVs have very little painted deck ahead of the windscreen.
      outer = nose*(vehicle.id === 'broncor' ? .78 : vehicle.body === 'van' ? .946 : road ? .878 : .914);
      inner = clamp(windshield+.018,nose*.4,outer-.24);
    } else if (gate || hatch) {
      inner = gate ? tail-(road ? .29 : .18) : tail*(utility ? .85 : .69);
      outer = tail;
    } else {
      inner = tail*(engine ? .394 : layout.wing ? .49 : .596);
      outer = tail*(engine || layout.wing ? .79 : .91);
    }
    const depth = outer-inner, z = sign*(inner+outer)/2;
    const fallback = road ? road.height*.59-road.radius : trail ? .86 : 1.1;
    const top = skinHeight(skin,z,half*.52) ?? skinHeight(skin,z,.16) ?? fallback;
    const hinge = skinHeight(skin,sign*(inner+.012),half*.42) ?? top;
    const sill = cobra ? .677 : trueno && hatch ? .477 : gate ? (trail ? .48 : road ? top-.32 : .84) :
      hatch ? (trail ? .34 : road ? .32 : .86) : top-(engine ? .29 : .36);
    // Follow the Trueno's taper so the fixed quarter panes stay in place.
    const taper = trueno && hatch ? .303 : 0;
    const edge = taper ? .95 : half;
    const planes: Plane[] = [
      [0,0,sign,-inner], [1,-taper,0,edge], [-1,-taper,0,edge], [0,1,0,-sill],
    ];
    if (!gate && !hatch) planes.push([0,0,-sign,outer]);
    if (swing) planes.push([0,-1,0,1.24]);
    // Keep the main plane of a high wing attached to its supports.
    if (back && !hatch && !gate && !layout.fin) planes.push([0,-1,0,Math.max(hinge,top)+.07]);
    const pivot = new THREE.Group(), panel = new THREE.Group();
    pivot.name = 'showroom-'+key;
    pivot.position.set(swing ? -half : 0,gate ? sill : hinge,swing ? tail : sign*inner);
    panel.position.copy(pivot.position).negate();
    pivot.add(panel);
    // A raked deck starts lower at its latch. Compensate for that slope
    // so the free edge clears the centre of the engine even from above.
    const rake = clamp(Math.atan2(hinge-top,depth*.5),0,.45);
    const angle = swing ? -1.55 : gate ? 1.56 : hatch ? -1.78 : -sign*(1.28+rake);
    const focus = new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(0,hatch ? (hinge+sill)/2 : gate ? sill+.16 : top+.102,z),
      new THREE.Vector3(half*2.8,Math.max(.72,depth*.87),Math.max(1.12,depth*1.36)));
    return { key, pivot, panel, planes, angle, swing, focus, sign, half, depth, top, sill, z, hatch, gate,
      bounds: new THREE.Box3() };
  }
  const bays: ReturnType<typeof makeBay>[] = [];
  if (layout.hood) bays.push(makeBay('hood'));
  if (layout.trunk) bays.push(makeBay('trunk'));
  return bays;
}

type Bay = ReturnType<typeof showroomBays>[number];
const rubber = '#161b21', graphite = '#303944', alloy = '#b8c4cc', steel = '#687686';
type Batch = ReturnType<typeof trimBatch>;

// Local coordinates span one metre across and along the bay. Profiles
// are scaled to the opening after batching, with the block fixed to the car.
function powerUnit(batch: Batch, vehicle: VehicleDefinition) {
  const { pad, add } = batch;
  const name = vehicle.engineSound!.name;
  const electric = name === '电机', rotary = name === '双转子';
  const flat = name.startsWith('水平');
  const paired = flat || /[VW]/.test(name);
  const count = Number(name.match(/\d+/)?.[0] ?? (name.includes('六') ? 6 : name.includes('五') ? 5 :
    name.includes('三') ? 3 : name.includes('双') ? 2 : 4));
  const accent = electric ? '#48b9d3' : vehicle.suspension ? '#cf833a' : '#c93926';
  function cap(x: number, y: number, z: number, r: number, color: string) {
    add(new THREE.CylinderGeometry(r,r,.018,12).translate(x,y,z),color);
  }
  pad(graphite,[.57,.14,.72],[0,.096,0],.035);
  if (electric) {
    add(new THREE.CylinderGeometry(.131,.131,.65,16).rotateZ(Math.PI/2).translate(0,.14,.171),steel);
    pad(alloy,[.47,.099,.386],[0,.197,-.119],.017);
    pad(graphite,[.39,.016,.3],[0,.25,-.119],.006);
    for (let i=-3;i<=3;i++) pad(i ? steel : accent,[.021,.013,.242],[i*.045,.263,-.119],0);
  } else {
    const banks = paired ? [-1,1] : [0];
    const n = count/banks.length;
    for (const side of banks) {
      const x = side*(flat ? .265 : .194);
      pad(steel,[paired ? .168 : .26,.085,.66],[x,.17,0],.018);
      pad(accent,[paired ? .152 : .24,.058,.62],[x,.215,0],.017);
      pad(rubber,[.081,.012,.57],[x,.247,0],.004);
      for (let i=0;i<n;i++) {
        const z = ((i+.5)/n-.5)*.554;
        cap(x,.256,z,.023,alloy);
        const s = side || 1;
        add(tube([[x+s*.057,.19,z],[x+s*.125,.175,z],[s*.32,.11,z*.6]],.018,6),steel);
      }
    }
    if (paired) {
      pad(alloy,[.172,.087,.55],[0,.214,0],.021);
      for (let i=0;i<n;i++) pad(graphite,[.182,.021,.02],[0,.258,((i+.5)/n-.5)*.46],.005);
    } else if (rotary) {
      for (const z of [-.14,.14]) add(new THREE.CylinderGeometry(.09,.09,.16,16)
        .rotateX(Math.PI/2).translate(-.185,.17,z),alloy);
    }
    if (!paired && !rotary) {
      // Separate runners join the long intake plenum on an inline engine.
      pad(steel,[.096,.105,.62],[-.272,.138,0],.021);
      for (let i=0; i<n; i++) {
        const z = ((i+.5)/n-.5)*.535;
        add(tube([[-.27,.175,z],[-.21,.224,z],[-.116,.199,z]],.029,8),alloy);
      }
    }
    const oil = flat ? .265 : paired ? .193 : 0;
    cap(oil,.26,.253,.04,rubber);
    cap(oil,.273,.253,.028,'#ffbe41');
  }
  for (const s of [-1,1]) {
    pad(rubber,[.112,.104,.31],[s*.406,.114,-.195],.012);
    for (let i=0;i<6;i++) pad(steel,[.087,.01,.015],[s*.406,.169,-.31+i*.044],0);
    add(tube([[s*.407,.13,-.043],[s*.412,.182,.186],[s*.324,.204,.356],[s*.125,.18,.302]],
      electric ? .017 : .033,12),electric ? '#ff7422' : rubber);
    add(new THREE.CylinderGeometry(.055,.066,.16,12).translate(s*.39,.098,.336),graphite);
    cap(s*.39,.182,.336,.047,alloy);
    cap(s*.39,.198,.336,.026,graphite);
  }
}

export function bayInterior(bay: Bay, vehicle: VehicleDefinition) {
  const { half, depth, top, sill, z, sign, key, hatch, gate } = bay;
  const batch = trimBatch();
  const { pad } = batch;
  const engine = key === 'hood';
  const height = Math.max(.14,hatch ? bay.pivot.position.y-sill : top-sill);
  pad(rubber,[1,.029,1],[0,-.014,0],0);
  for (const s of [-1,1]) {
    pad(graphite,[.034,height*.77,1],[s*.484,height*.38,0],.009);
    if (s < 0 || !(hatch || gate)) pad(rubber,[.96,height*.78,.04],[0,height*.385,s*.48],.008);
  }
  if (engine) powerUnit(batch,vehicle);
  else {
    pad('#414953',[.927,.018,.914],[0,.008,0],.004);
    for (let i=-4;i<=4;i++) pad(graphite,[.019,.012,.78],[i*.093,.023,0],.004);
    pad(steel,[.83,.032,.041],[0,.019,.461],.005);
    pad(rubber,[.112,.023,.046],[0,.033,.461],.004);
    for (const s of [-1,1]) {
      pad(graphite,[.092,.101,.34],[s*.423,.061,-.132],.021);
      pad('#ffcf81',[.012,.036,.105],[s*.461,height*.56,.204],.003);
      batch.add(new THREE.TorusGeometry(.032,.006,5,12).translate(s*.409,.042,.319),alloy);
    }
  }
  const geometry = batch.finish();
  geometry.scale(half*2,1,gate ? .3 : depth);
  if (sign < 0) geometry.rotateY(Math.PI);
  geometry.translate(0,sill,gate ? z-.08 : z);
  const mesh = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.43, metalness:.32 }));
  mesh.name = engine ? 'showroom-engine' : 'showroom-cargo';
  return mesh;
}
