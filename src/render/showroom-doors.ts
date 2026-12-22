import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { driverSeat } from './driver';
import { cabinDeck, paintedDeck, partition, type Plane } from './showroom-cut';
import { bayInterior, showroomBays } from './showroom-bays';
import { cabinTrim, doorTrim } from './showroom-interior';
import { tintGeometry } from './vehicle-geometry';
import { projectWrap } from './team-wrap';

export const hasDoors = (v: VehicleDefinition) => v.mode === 'car' && (v.edition ?? v.id) !== 'kite';

// B and C pillars, in the same longitudinal frame as the body generators.
// The rear opening narrows at the bottom to clear the wheel arch.
const fourDoor: Record<string, [number,number]> = {
  swift: [.236,1.21], coast: [.316,1.063], summit: [.3,1.096], relay: [.163,1.21],
  a6l: [.222,1.28], a7: [.267,1.27], a3sport: [.22,1.04], model3: [.131,1.172],
  su7: [.305,1.27], su7ultra: [.194,1.172], g6: [.174,1.172], mega: [-.081,1.093],
  p7: [.248,1.172], avatr12: [.228,1.172], g63: [.268,1.193], defender: [.302,1.272],
  landcruiser: [.291,1.275], wrangler: [.244,1.136], atlas: [.39,1.41], strata: [.405,1.39],
  aero: [.206,1.091], ridge: [.117,.93], tlxgt: [.27,1.13],
};
const rearEdge: Record<string,number> = {
  falcon: .549, comet: .67, nomad: .388, vortex: .3, dune: .483, pulse: .29,
  bronco: .566, jimny: .448, ibex: .586, bison: .487, titan: .54, oryx: .36,
  anvil: .473, chisel: .36, spire: .36, quartz: .38, clipper: .26,
  jesko: .413, jeskoabsolut: .413, chiron: .543, huayra: .441, p918: .448, f40: .478, rx7fd: .53,
  gallardo: .496, sesto: .5, agera: .393, nsx90: .508, sl300: .795, zproto: .724, rx7fc: .716,
  m4: .59, p911: .53, gtr: .6, amggt: .71, f458: .34, aventador: .38, svj: .327, countach: .432, s13drift: .675, centenario: .437, zonda: .41,
  gemera: .82, amgone: .38, miura: .42, one1: .4, rimac: .44, cayman: .48, turbo930: .46, vulcan: .46,
  veneno: .38, r8: .48, fordgt: .37, m570s: .42, dbs: .56, mx5: .55, r35nismo: .61, wrxsti: .214, p1: .35,
};

function isGullwing(id: string) {
  return id === 'slsgt3' || id === 'huayra' || id === 'sl300';
}

function isGlass(mesh: THREE.Mesh) {
  return mesh.name === 'vehicle-glass' || (!Array.isArray(mesh.material) && mesh.material.name === 'Tinted glass');
}

function doorLayout(vehicle: VehicleDefinition, meshes: THREE.Mesh[]) {
  const id = vehicle.edition ?? vehicle.id;
  const road = roadSpec(vehicle), trail = vehicle.suspension;
  const cage = trail && vehicle.body === 'raid';
  const side = new THREE.Box3();
  const p = new THREE.Vector3();
  const panes: THREE.Vector3[] = [];
  // The Ford GT's side panes slope further inboard than its windscreen.
  const sideNormal = id === 'fordgt' ? .48 : .72;
  for (const mesh of meshes) {
    if (!isGlass(mesh) || vehicle.body === 'roadster') continue;
    const {position, normal} = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (normal.getX(i) * position.getX(i) <= 0 || Math.abs(normal.getX(i)) < sideNormal) continue;
      p.fromBufferAttribute(position,i);
      if (p.x > .28) {
        side.expandByPoint(p);
        panes.push(p.clone());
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
  if (id === 'm4clubsport') { front = -.646; back = .647; }
  if (id === 'mustanggt3') { front = -.695; back = .692; }
  if (id === 'relay') front = -1.08;
  if (vehicle.id === 'f150raptor') sill = .05;
  if (id === 'mammoth') { front = -2.16; back = -1.054; sill = .615; }
  if (vehicle.body === 'roadster') { front = -.61; top = road ? .54 : 1.16; inset = width*.73; }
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
  }
  const posts = vehicle.id === 'f150raptor' ? [.393,.986] : fourDoor[id];
  // Bound the top edge by the sweep of the side windows, including narrow
  // prototype canopies. A horizontal cut alone can take part of the roof.
  const header: Plane[] = [];
  let slope = (width*.76-inset)/(top-sill);
  if (panes.length) {
    for (const point of panes) slope = Math.min(slope, (point.x-inset-.008)/(top-point.y));
    for (const rake of [-.3,.3,.65]) {
      const intercept = panes.reduce((h,v) => Math.max(h,v.y-rake*v.z),-Infinity);
      header.push([0,-1,rake,intercept+.012]);
    }
  }
  const doors = [];
  for (const sign of [-1,1]) {
    for (const rear of posts ? [false,true] : [false]) {
      const start = rear ? posts[0]+.032 : front;
      const end = posts ? (rear ? posts[1] : posts[0]-.032) : back;
      const planes: Plane[] = [
        [0,0,1,-start], [0,0,-1,end], [sign,0,0,-inset], [0,1,0,-sill], [0,-1,0,top], ...header,
      ];
      // Follow the inward slope of the side glass. Leave the seats, floor
      // tunnel and the centre of the roof attached to the fixed chassis.
      if (slope > 0) planes.push([sign,slope,0,-inset-slope*top]);
      if (rear) planes.push([0,.68,-1,clearance-.68*sill]);
      if (start < -clearance && id !== 'mammoth') planes.push([0,.65,1,clearance-.65*sill]);
      const pivot = new THREE.Group(), panel = new THREE.Group();
      pivot.name = 'showroom-door-' + (rear ? 'rear-' : 'front-') + (sign < 0 ? 'left' : 'right');
      const wing = isGullwing(id);
      pivot.position.set(sign*(wing ? inset : width*.94), wing ? top : sill+(top-sill)*.46, start);
      panel.position.copy(pivot.position).negate();
      pivot.add(panel);
      const opening = { sign, rear, width, sill, belt: side.isEmpty() ? top : side.min.y,
        front: id === 'mammoth' ? start : Math.max(start,-clearance), back: rear ? Math.min(end,clearance) : end };
      const inside: Plane = [-sign,-Math.max(0,slope),0,inset+Math.max(0,slope)*top];
      doors.push({ pivot, panel, sign, planes, inside, rear, opening, hinge: pivot.position.clone(), bounds: new THREE.Box3() });
    }
  }
  return doors;
}

// Line the inside of the original pressed skin and fold its cut edges back
// into the seal, so the open door has thickness from either viewing angle.
function lining(indices: number[], point: (i: number) => THREE.Vector3, planes: Plane[],
  inset: THREE.Vector3, jamb: number[], floor?: number) {
  const vertices: number[] = [];
  const inner = (p: THREE.Vector3) => p.clone().add(inset);
  const edge = (a: THREE.Vector3, b: THREE.Vector3) => {
    if (!planes.some(([x,y,z,d]) => Math.abs(x*a.x+y*a.y+z*a.z+d) < .0001 &&
      Math.abs(x*b.x+y*b.y+z*b.z+d) < .0001)) return;
    const u = inner(a), v = inner(b);
    function strip(dest: number[]) {
      dest.push(a.x,a.y,a.z,b.x,b.y,b.z,u.x,u.y,u.z, b.x,b.y,b.z,v.x,v.y,v.z,u.x,u.y,u.z);
    }
    strip(vertices);
    if (floor === undefined) { u.add(inset); v.add(inset); }
    else { u.set(a.x,floor,a.z); v.set(b.x,floor,b.z); }
    strip(jamb);
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = point(indices[i]), b = point(indices[i+1]), c = point(indices[i+2]);
    for (const p of [a,b,c]) vertices.push(p.x+inset.x,p.y+inset.y,p.z+inset.z);
    edge(a,b); edge(b,c); edge(c,a);
  }
  return trimGeometry(vertices);
}

function trimGeometry(vertices: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Only called on the first opening request for the current showroom model.
 * The stationary and hinged meshes share vertex buffers and live materials.
 * At rest use the original index order and draw count, including glass. */
export function showroomDoors(root: THREE.Group, vehicle: VehicleDefinition, frame?: THREE.Box3) {
  const id = vehicle.edition ?? vehicle.id;
  const generated = root.getObjectByName('vehicle-paint');
  const body = generated?.parent ?? root.getObjectByName(id+'_body')!;
  const meshes = [...body.children, ...root.getObjectsByProperty('name','vehicle-number')]
    .filter((node): node is THREE.Mesh => node instanceof THREE.Mesh);
  const doors = doorLayout(vehicle,meshes);
  const bays = showroomBays(vehicle,meshes,meshes.find(isGlass));
  const lidPlanes = bays.map(b => b.planes);
  const doorPlanes = doors.map(d => d.planes);
  const panels = [...doors,...bays];
  const head = driverSeat(vehicle);
  head.y += (vehicle.suspension?.radius ?? 0) - body.position.y;
  const rear = doors.find(d => d.rear);
  const bulkhead = rear ? rear.opening.back+.24 : Math.max(head.z+.32,doors[0].opening.back+.04);
  const rim: THREE.Vector3[] = [];
  const jamb: number[] = [];
  const liningMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .67, side: THREE.DoubleSide });
  const cage = vehicle.suspension && vehicle.body === 'raid';
  const sides = doors.filter(d => !d.rear).map(d => d.inside);
  const graphite = meshes.find(m => !Array.isArray(m.material) && m.material.name === 'Graphite');
  const sheet = graphite && !cage ? cabinDeck(graphite.geometry,head,bulkhead) : undefined;
  const accent = vehicle.suspension ? '#d99b51' : vehicle.electric ? '#85c1cc' : '#ce5943';
  const ranges: {geometry: THREE.BufferGeometry; original: number; hood: number; fixed: number; trunk: number}[] = [];
  for (const mesh of meshes) {
    const source = mesh.geometry;
    const paint = mesh === generated || !Array.isArray(mesh.material) && mesh.material.name === 'Paint_'+id;
    if (paint && !source.hasAttribute('uv')) projectWrap(source, vehicle);
    const finish = Array.isArray(mesh.material) ? '' : mesh.material.name;
    const strips = id === 'sl300' && finish === 'Recess';
    let deck: ReturnType<typeof cabinDeck>;
    if (mesh === graphite) deck = sheet;
    else if (strips || (id === 'countach' && finish === 'Forged')) {
      deck = cabinDeck(source,head,bulkhead,sides,strips);
    } else if (paint && !cage) {
      const underlay = vehicle.suspension ? cabinDeck(source,head,bulkhead,sides) : undefined;
      deck = paintedDeck(source,sides,sheet,underlay);
    }
    const split = partition(source,doorPlanes,isGlass(mesh) ? (id === 'fordgt' ? .48 : .65) : 0,deck,lidPlanes);
    if (deck) rim.push(...deck.rim);
    if (!deck && !split.parts.some(indices => indices.length)) continue;
    const geometry = new THREE.BufferGeometry();
    for (const [name,attr] of Object.entries(source.attributes)) geometry.setAttribute(name,split.expand(attr));
    const {original} = split;
    // Closed lids flank the stationary indices. Each can be omitted by
    // moving one end of the draw range, without copying buffers per frame.
    const [hood = [],trunk = []] = split.parts.slice(doors.length);
    geometry.setIndex(original.concat(hood,split.fixed,trunk));
    ranges.push({geometry, original: original.length, hood: hood.length, fixed: split.fixed.length, trunk: trunk.length});
    mesh.geometry = geometry;
    source.dispose();
    let material = mesh.material;
    if (isGlass(mesh) && !Array.isArray(material)) {
      material = material.clone();
      material.side = THREE.DoubleSide;
      material.forceSinglePass = true;
    }
    split.parts.forEach((indices,i) => {
      if (!indices.length) return;
      const {panel,sign,planes,bounds} = panels[i];
      const part = new THREE.BufferGeometry();
      for (const [name,attr] of Object.entries(geometry.attributes)) part.setAttribute(name,attr);
      part.setIndex(indices);
      // The position buffer covers the whole vehicle. Fit only the indices
      // used by this panel for transparent sorting and raised-door framing.
      const point = new THREE.Vector3();
      part.boundingBox = new THREE.Box3();
      for (const index of indices) part.boundingBox.expandByPoint(point.fromBufferAttribute(part.attributes.position,index));
      part.boundingSphere = part.boundingBox.getBoundingSphere(new THREE.Sphere());
      bounds.union(part.boundingBox);
      const surface = new THREE.Mesh(part,material);
      surface.visible = mesh.visible;
      if (mesh.name === 'vehicle-number') surface.name = mesh.name;
      panel.add(surface);
      if (paint && i >= doors.length) {
        const bay = bays[i-doors.length];
        const lip: number[] = [];
        const inset = new THREE.Vector3(0,bay.gate ? 0 : -.019,bay.hatch || bay.gate ? -.023 : 0);
        const base = lining(indices,split.point,planes,inset,lip,bay.sill);
        const liner = new THREE.Mesh(tintGeometry(base,'#282e35'),liningMaterial);
        liner.name = 'showroom-lid-trim';
        panel.add(liner);
        const seal = new THREE.Mesh(tintGeometry(trimGeometry(lip),'#20262d'),liningMaterial);
        seal.name = 'showroom-'+bay.key+'-seal';
        body.add(seal);
      } else if (paint) {
        const base = lining(indices,split.point,planes,new THREE.Vector3(-sign*.045,0,0),jamb);
        const trim = cage ? tintGeometry(base,'#232830') : doorTrim(base,part,doors[i].opening,accent);
        const card = new THREE.Mesh(trim,liningMaterial);
        card.name = 'showroom-door-trim';
        panel.add(card);
      }
    });
  }
  const base = trimGeometry(jamb);
  const trim = cage ? tintGeometry(base,'#232830') :
    cabinTrim(base,vehicle,head,doors.map(d => d.opening),accent,rim);
  const seals = new THREE.Mesh(trim,liningMaterial);
  seals.name = 'showroom-interior';
  body.add(seals);
  for (const {pivot} of panels) body.add(pivot);
  const compartments = bays.map(bay => {
    const seal = body.getObjectByName('showroom-'+bay.key+'-seal');
    let interior: THREE.Mesh | undefined;
    return (amount: number) => {
      const open = amount > 0;
      if (open && !interior) {
        interior = bayInterior(bay,vehicle);
        body.add(interior);
      }
      if (interior) interior.visible = open;
      if (seal) seal.visible = open;
      bay.pivot.visible = open;
      if (bay.swing) bay.pivot.rotation.y = amount*bay.angle;
      else bay.pivot.rotation.x = amount*bay.angle;
      if (open && frame) {
        bay.panel.updateWorldMatrix(true,false);
        raised.copy(bay.bounds).applyMatrix4(bay.panel.matrixWorld);
        frame.max.y = Math.max(frame.max.y,raised.max.y);
      }
    };
  });
  const roof = frame?.max.y;
  const raised = new THREE.Box3();
  const scissor = id === 'aventador' || id === 'svj' || id === 'centenario' || id === 'countach' ||
    ['veneno','one1','gemera','amgone','fordgt','m570s'].includes(id);
  const butterfly = id === 'p1' || id === 'senna' || id === 'm720gt3' || vehicle.id === 'laferrari';
  body.updateWorldMatrix(true,false);
  for (const bay of bays) bay.focus.applyMatrix4(body.matrixWorld);
  function move(amount: number, hood = 0, trunk = 0) {
    if (frame && roof !== undefined) frame.max.y = roof;
    const split = amount > 0 || hood > 0 || trunk > 0;
    seals.visible = split;
    for (const {geometry,original,fixed,hood:hoodCount,trunk:trunkCount} of ranges) {
      if (split) geometry.setDrawRange(original+(hood ? hoodCount : 0),
        fixed+(hood ? 0 : hoodCount)+(trunk ? 0 : trunkCount));
      else geometry.setDrawRange(0,original);
    }
    for (const {pivot,sign,rear,hinge,panel,bounds} of doors) {
      pivot.visible = split;
      if (rear && (id === 'mega' || id === 'relay')) {
        pivot.position.x = hinge.x + sign*.17*Math.min(1,amount*4);
        pivot.position.z = hinge.z + .84*amount;
      } else if (id === 'jesko' || id === 'jeskoabsolut' || id === 'agera') {
        pivot.position.x = hinge.x + sign*.19*Math.min(1,amount*3);
        pivot.rotation.set(-amount*1.39,sign*amount*.14,0,'XYZ');
      } else if (isGullwing(id)) pivot.rotation.z = sign*amount*1.14;
      else if (scissor || butterfly) {
        pivot.rotation.set(-amount*1.04,sign*amount*(scissor ? .22 : .64),0,'XYZ');
      } else pivot.rotation.y = sign * amount * (rear ? .87 : 1.04);
      if (frame && (pivot.rotation.x || pivot.rotation.z)) {
        panel.updateWorldMatrix(true,false);
        raised.copy(bounds).applyMatrix4(panel.matrixWorld);
        frame.max.y = Math.max(frame.max.y,raised.max.y);
      }
    }
    compartments[0]?.(hood);
    compartments[1]?.(trunk);
  }
  return Object.assign(move,{bays});
}
