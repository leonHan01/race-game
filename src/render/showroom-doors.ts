import * as THREE from 'three';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { partition, type Plane } from './showroom-cut';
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
  m4: .59, p911: .53, gtr: .6, amggt: .71, f458: .46, aventador: .38, p1: .35,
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
  for (const mesh of meshes) {
    if (!isGlass(mesh) || vehicle.body === 'roadster') continue;
    const {position, normal} = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (normal.getX(i) * position.getX(i) <= 0 || Math.abs(normal.getX(i)) < .72) continue;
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
  if (id === 'relay') front = -1.08;
  if (vehicle.id === 'f150raptor') { back = .54; sill = .05; }
  if (id === 'mammoth') { front = -2.16; back = -1.054; sill = .615; }
  if (vehicle.body === 'roadster') { front = -.61; top = road ? .54 : 1.16; inset = width*.73; }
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
  const posts = fourDoor[id];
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
      doors.push({ pivot, panel, sign, planes, rear, hinge: pivot.position.clone(), bounds: new THREE.Box3() });
    }
  }
  return doors;
}

// Line the inside of the original pressed skin and fold its cut edges back
// into the seal, so the open door has thickness from either viewing angle.
function lining(indices: number[], point: (i: number) => THREE.Vector3, planes: Plane[], sign: number, jamb: number[]) {
  const vertices: number[] = [];
  const depth = sign*.045;
  const edge = (a: THREE.Vector3, b: THREE.Vector3) => {
    if (!planes.some(([x,y,z,d]) => Math.abs(x*a.x+y*a.y+z*a.z+d) < .0001 &&
      Math.abs(x*b.x+y*b.y+z*b.z+d) < .0001)) return;
    vertices.push(a.x,a.y,a.z, b.x,b.y,b.z, a.x-depth,a.y,a.z,
      b.x,b.y,b.z, b.x-depth,b.y,b.z, a.x-depth,a.y,a.z);
    jamb.push(a.x,a.y,a.z, b.x,b.y,b.z, a.x-2*depth,a.y,a.z,
      b.x,b.y,b.z, b.x-2*depth,b.y,b.z, a.x-2*depth,a.y,a.z);
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = point(indices[i]), b = point(indices[i+1]), c = point(indices[i+2]);
    vertices.push(a.x-depth,a.y,a.z,b.x-depth,b.y,b.z,c.x-depth,c.y,c.z);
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

/** Only called on the first door request for the current showroom model.
 * The stationary and hinged meshes share vertex buffers and live materials.
 * At rest use the original index order and draw count, including glass. */
export function showroomDoors(root: THREE.Group, vehicle: VehicleDefinition, frame?: THREE.Box3) {
  const id = vehicle.edition ?? vehicle.id;
  const generated = root.getObjectByName('vehicle-paint');
  const body = generated?.parent ?? root.getObjectByName(id+'_body')!;
  const meshes = [...body.children, ...root.getObjectsByProperty('name','vehicle-number')]
    .filter((node): node is THREE.Mesh => node instanceof THREE.Mesh);
  const doors = doorLayout(vehicle,meshes);
  const jamb: number[] = [];
  const liningMaterial = new THREE.MeshStandardMaterial({ color: '#242931', roughness: .84, side: THREE.DoubleSide });
  const ranges: {geometry: THREE.BufferGeometry; original: number; fixed: number}[] = [];
  for (const mesh of meshes) {
    const source = mesh.geometry;
    const paint = mesh === generated || !Array.isArray(mesh.material) && mesh.material.name === 'Paint_'+id;
    if (paint && !source.hasAttribute('uv')) projectWrap(source, vehicle);
    const split = partition(source,doors.map(d => d.planes),isGlass(mesh));
    if (!split.parts.some(indices => indices.length)) continue;
    const geometry = new THREE.BufferGeometry();
    for (const [name,attr] of Object.entries(source.attributes)) geometry.setAttribute(name,split.expand(attr));
    const {original} = split;
    geometry.setIndex(original.concat(split.fixed));
    ranges.push({geometry, original: original.length, fixed: split.fixed.length});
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
      const {panel,sign,planes,bounds} = doors[i];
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
      if (paint) panel.add(new THREE.Mesh(lining(indices,split.point,planes,sign,jamb),liningMaterial));
    });
  }
  const seals = new THREE.Mesh(trimGeometry(jamb),liningMaterial);
  body.add(seals);
  for (const {pivot} of doors) body.add(pivot);
  const roof = frame?.max.y;
  const raised = new THREE.Box3();
  const scissor = id === 'aventador' || vehicle.id === 'countach';
  const butterfly = id === 'p1' || id === 'senna' || id === 'm720gt3' || vehicle.id === 'laferrari';
  return (amount: number) => {
    if (frame && roof !== undefined) frame.max.y = roof;
    seals.visible = amount > 0;
    for (const {geometry,original,fixed} of ranges) {
      if (amount) geometry.setDrawRange(original,fixed);
      else geometry.setDrawRange(0,original);
    }
    for (const {pivot,sign,rear,hinge,panel,bounds} of doors) {
      pivot.visible = amount > 0;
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
  };
}
