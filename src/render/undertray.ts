import * as THREE from 'three';
import { roadRearAxle, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { mergeVehicleGeometry, vehicleSurface } from './vehicle-geometry';

interface Pan {
  start: number;
  corners: number[];
  mirror?: number;
}

// Find a complete rectangular floor or a matched pair meeting down the
// centre. Leave the wheel tubs, rails and contoured underbodies intact.
function findPan(geometry: THREE.BufferGeometry, floor: number) {
  const {index,attributes:{position:p,normal}} = geometry;
  if (!index) return;
  let pan: Pan | undefined;
  const halves: Pan[] = [];
  for (let i=0; i<index.count-5; i+=3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
    if (p.getY(a)>floor || p.getY(b)>floor || p.getY(c)>floor) continue;
    const front = Math.min(p.getZ(a),p.getZ(b),p.getZ(c)), rear = Math.max(p.getZ(a),p.getZ(b),p.getZ(c));
    if (front>-.6 || rear<.6) continue;
    const left = Math.min(p.getX(a),p.getX(b),p.getX(c)), right = Math.max(p.getX(a),p.getX(b),p.getX(c));
    const split = Math.abs(left)<.002 || Math.abs(right)<.002;
    if (split ? right-left<.34 : right<.34 || left!==-right) continue;
    // The two faces must share a diagonal, even if the exporter duplicated
    // vertices along it. Small tolerances cover mirrored, quantized GLBs.
    const ids: number[] = [];
    let valid = true, diagonal = 0;
    for (let j=i; j<i+6; j++) {
      const v = index.getX(j), z = p.getZ(v), x = p.getX(v);
      const corner = (z===rear ? 2 : 0) + (x>=(left+right)/2 ? 1 : 0);
      if (Math.abs(x-(corner%2 ? right : left))>.002 || (z!==front && z!==rear) || normal.getY(v)>-.85) valid = false;
      if (ids[corner] !== undefined) {
        if (p.getY(v)!==p.getY(ids[corner])) valid = false;
        diagonal |= 1<<corner;
      }
      ids[corner] = v;
    }
    if (!valid || (diagonal!==6 && diagonal!==9) || ids.filter(v => v!==undefined).length!==4) continue;
    if (Math.abs(p.getY(ids[0])-p.getY(ids[1]))>.00001 || Math.abs(p.getY(ids[2])-p.getY(ids[3]))>.00001) continue;
    const low = Math.min(p.getY(ids[0]),p.getY(ids[2]));
    if (Math.abs(p.getY(ids[0])-p.getY(ids[2])) > .055*(rear-front) || low>=floor) continue;
    if (split) {
      const match = halves.find(({corners}) => [0,2].every(k => {
        const inner = left<-.002 ? 1 : 0;
        const u = ids[k+inner], v = corners[k+1-inner];
        return p.getX(u)===p.getX(v) && p.getY(u)===p.getY(v) && p.getZ(u)===p.getZ(v) &&
          Math.abs(p.getX(ids[k+1-inner])+p.getX(corners[k+inner])-2*p.getX(u))<.002;
      }));
      if (!match) { halves.push({start:i,corners:ids}); continue; }
      const [l,r] = left<-.002 ? [ids,match.corners] : [match.corners,ids];
      pan = {start:match.start,mirror:i,corners:[l[0],r[1],l[2],r[3]]};
    } else pan = {start:i,corners:ids};
    floor = low;
  }
  return pan;
}

export function pressUndertray(geometry: THREE.BufferGeometry, vehicle: VehicleDefinition) {
  const { index, attributes } = geometry;
  if (!index) return;
  const road = roadSpec(vehicle), trail = vehicle.suspension;
  const pan = findPan(geometry,road ? 0 : trail ? .14 : .4);
  if (!pan) return;
  const {start,corners,mirror} = pan;
  const p = attributes.position;
  const half = (p.getX(corners[1])-p.getX(corners[0]))/2;
  const front = p.getZ(corners[0]), span = p.getZ(corners[2])-front;
  const floorY = (z: number) => THREE.MathUtils.lerp(p.getY(corners[0]),p.getY(corners[2]),z);
  const compact = !road && !trail, battery = !!vehicle.electric;
  // Coordinates run from nose to tail. The two middle bays meet at a
  // solid crossmember. Each recess has sloping walls and a flat crown.
  const cross = [-1,-.87,-.8,-.63,-.58,-.51,-.29,-.21,-.14,.14,.21,.29,.51,.58,.63,.8,.87,1];
  // Station, centre tunnel, paired pockets, rail channel, transverse seam.
  const bay = trail ? .036 : battery ? .014 : .024;
  const stations = [
    [0,0,0,0,0],[.055,.021,.018,.028,0],[.18,.041,.026,.028,0],
    [.23,0,0,0,.018],[.28,.033,bay,.024,0],[.39,.032,bay,.024,0],
    [.425,.028,0,.024,0],[.53,.022,0,.024,0],[.66,.021,bay,.024,0],
    [.728,0,0,0,.018],[.91,.046,.025,.03,0],[1,0,0,0,0],
  ];
  if (!compact) {
    stations.push([.218,0,0,0,0],[.242,0,0,0,0],[.47,.026,0,.024,0],
      [.55,.022,0,.024,0],[.58,.022,bay,.024,0],[.716,0,0,0,0],[.74,0,0,0,0],
      [.785,.022,.021,.03,0],[.965,.038,.011,.022,0]);
    stations.sort((a,b) => a[0]-b[0]);
  }
  const panel = vehicleSurface(cross.length-1,stations.length-1,(u,v) => {
    const x = cross[Math.round(u*(cross.length-1))], ax = Math.abs(x);
    const [at,centre,pocket,rail,seam] = stations[Math.round(v*(stations.length-1))];
    // Sweep the guard around the sump and open the aft channels into
    // the diffuser. Battery cases instead have square, parallel edges.
    const sweep = at>=.18 && at<=.28 ? .034 : at>=.66 && at<=.785 ? -.032 : 0;
    const z = at + (battery ? 0 : sweep*Math.max(0,1-ax*1.7));
    const flare = battery ? 0 : THREE.MathUtils.smoothstep(at,.74,.965);
    const width = ax<=.21 ? ax*(1+.72*flare) : ax===.29 ? ax+.12*flare : ax;
    const rise = ax===1 ? 0 : seam || (ax===.14 ? centre : ax===.29 || ax===.51 ? pocket :
      ax===.63 || ax===.8 ? rail : 0);
    const edge = (i: number) => THREE.MathUtils.lerp(p.getX(corners[i]),p.getX(corners[i+2]),z);
    return [THREE.MathUtils.lerp(edge(0),edge(1),.5+.5*Math.sign(x)*width),
      floorY(z)+(mirror===undefined ? rise : Math.min(.026,rise)),front+z*span];
  });
  const parts = [panel];
  // Wrap the rocker panels up between the wheel wells. Start exactly on
  // the edge of the pan, leaving existing outboard skins on split floors.
  const axle = road ?? trail;
  const radius = axle ? Math.max(axle.radius,roadRearAxle(vehicle)?.radius ?? 0) : 0;
  const reach = axle ? Math.min(-front,front+span,axle.halfBase-radius-.19) : .61;
  const outer = road ? road.bodyWidth*.415 : trail ? Math.min(.71,trail.halfTrack-.115) : .84;
  if (outer>half && reach>.2 && mirror===undefined && !(trail && vehicle.body==='raid')) {
    const fold = compact ? [[0,0],[.24,.039],[.83,.024],[1,.078]]
      : [[0,0],[.15,.041],[.49,.049],[.58,.015],[.76,.015],[.85,.045],[1,.079]];
    const ribs = compact ? [-1,-.5,0,.5,1] : [-1,-.83,-.76,-.61,-.12,.12,.61,.76,.83,1];
    for (const side of [-1,1]) {
      parts.push(vehicleSurface(fold.length-1,ribs.length-1,(u,v) => {
        const [width,rise] = fold[Math.round(u*(fold.length-1))];
        const t = ribs[Math.round(v*(ribs.length-1))], end = Math.abs(t);
        const z = t*(reach-.14*width*end);
        const relief = end===1 ? .032 : end===.76 || end===.12 ? -.012 : 0;
        return [side*THREE.MathUtils.lerp(half,outer,width),
          floorY((z-front)/span)+rise+(width ? relief : 0),z];
      },side<0));
    }
  }
  const panelCount = parts.reduce((n,part) => n+part.attributes.position.count,0);
  if (!compact) {
    // Folded braces span the tunnel. Their ends disappear into the bevels,
    // leaving the skid rails as the lowest points of the assembly.
    const braces = battery ? [.31,.37,.585,.645] : [.33,.615];
    const lip = trail ? .043 : .026;
    for (const at of braces) {
      parts.push(vehicleSurface(4,3,(u,v) => {
        const x = 2*u-1;
        const z = at+((2*v-1)*lip + (battery ? 0 : (1-Math.abs(x))*(at<.5 ? .045 : -.045)))/span;
        const y = v===0 || v===1 ? .036 : .004;
        return [x*half*.193,floorY(z)+y,front+span*z];
      }));
    }
    // Twin shields follow the flared exit. On trucks they form a wider
    // pair of short skid runners. The battery tray keeps a sealed rear.
    if (!battery) for (const side of [-1,1]) {
      const blade = trail ? .041 : .012;
      parts.push(vehicleSurface(3,4,(u,v) => {
        const z = .763+v*.203;
        const x = side*half*(.06+(trail ? .028 : .086)*v);
        const y = u===0 || u===1 || v===0 || v===1 ? .049 : .005;
        return [x+(u-.5)*blade,floorY(z)+y,front+span*z];
      }));
    }
    // Recessed slats under the nose, or parallel reinforcing beads across
    // each battery module. Ends run into the sloping walls of the pocket.
    const bars = battery ? [.31,.36,.595,.64] : trail ? [.092,.15] : [.083,.118,.153];
    for (const side of [-1,1]) for (const at of bars) {
      parts.push(vehicleSurface(1,3,(u,v) => {
        const z = at+(v-.5)*(trail ? .068 : .044)/span;
        const y = v===0 || v===1 ? .03 : battery ? .003 : .006;
        return [side*half*(.225+.34*u),floorY(z)+y,front+span*z];
      },side<0));
    }
  }
  // The bolts sit four millimetres above the original clearance plane.
  const pitch = -Math.atan2(floorY(1)-floorY(0),span);
  for (const side of [-1,1]) for (const z of [.13,.47,.86]) {
    const x = side*half*.715;
    parts.push(new THREE.CylinderGeometry(.023,.016,.028,6,1,true)
      .translate(0,.018,0).rotateX(pitch).translate(x,floorY(z),front+z*span));
    parts.push(new THREE.CircleGeometry(.016,6,Math.PI/2)
      .rotateX(Math.PI/2).translate(0,.004,0).rotateX(pitch).translate(x,floorY(z),front+z*span));
  }
  const patch = mergeVehicleGeometry(parts,'solid');
  // Preserve the loader's packed attribute formats and the existing draw call.
  const base = p.count;
  for (const [name,attr] of Object.entries(attributes)) {
    const ArrayType = attr.array.constructor as THREE.TypedArrayConstructor;
    const next = new THREE.BufferAttribute(new ArrayType((base+patch.attributes.position.count)*attr.itemSize),
      attr.itemSize,attr.normalized);
    if (attr instanceof THREE.BufferAttribute) next.array.set(attr.array);
    else for (let i=0; i<base; i++) for (let k=0; k<attr.itemSize; k++) {
      next.array[i*attr.itemSize+k] = attr.array[i*attr.data.stride+attr.offset+k];
    }
    const source = patch.attributes[name];
    for (let i=0; i<patch.attributes.position.count; i++) {
      const point = patch.attributes.position;
      const x = THREE.MathUtils.clamp(point.getX(i)/half,-1,1), z = (point.getZ(i)-front)/span;
      const depth = point.getY(i)-floorY(z);
      for (let k=0; k<attr.itemSize; k++) {
        const row = (a: number) => THREE.MathUtils.lerp(attr.getComponent(corners[a],k),attr.getComponent(corners[a+1],k),(x+1)/2);
        let value = name === 'position' || name === 'normal' ? source.getComponent(i,k) : THREE.MathUtils.lerp(row(0),row(2),z);
        if (name === 'color' && k<3) value = i>=panelCount ? 1 : value*THREE.MathUtils.clamp(1-19*depth,.19,1);
        next.setComponent(base+i,k,value);
      }
    }
    geometry.setAttribute(name,next);
  }
  const Index = geometry.attributes.position.count > 65535 ? Uint32Array : Uint16Array;
  const indices = new Index(index.count-(mirror===undefined ? 6 : 12)+patch.index!.count);
  indices.set(index.array.subarray(0,start));
  for (let i=0; i<patch.index!.count; i++) indices[start+i] = base+patch.index!.getX(i);
  let tail = start+patch.index!.count;
  if (mirror!==undefined) {
    indices.set(index.array.subarray(start+6,mirror),tail);
    tail += mirror-start-6;
  }
  indices.set(index.array.subarray((mirror ?? start)+6),tail);
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  geometry.boundingBox = geometry.boundingSphere = null;
  patch.dispose();
}
