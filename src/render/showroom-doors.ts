import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { driverSeat, steeringColumn } from './driver';
import { keepOriginalCockpit } from '../ui/showroom-flags';
import { cabinDeck, paintedDeck, partition, pathPlane, type CutPath, type Plane } from './showroom-cut';
import { bayInterior, showroomBays } from './showroom-bays';
import { cabinTrim, doorTrim } from './showroom-interior';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';
import { projectWrap } from './team-wrap';
import { finishDoors, isDoorInsert, setDoorOpening, type DoorProfile } from './door-finish';
import { doorOutlines, postHalfWidth, windowTransition } from './door-outline';
import { paneCuts } from './window-runs';
import { doorFrame, isGlass } from './door-frame';
export { hasDoors } from './door-frame';

function isGullwing(id: string) {
  return id === 'slsgt3' || id === 'huayra' || id === 'sl300';
}

export function doorLayout(vehicle: VehicleDefinition, meshes: THREE.Mesh[], shape?: DoorProfile) {
  const id = vehicle.edition ?? vehicle.id;
  const { width, inset, front, back, sill, top, side, panes, posts, clearance } = doorFrame(vehicle, meshes, true);
  // Bound the top edge by the sweep of the side windows, including narrow
  // prototype canopies. A horizontal cut alone can take part of the roof.
  const authored = meshes[0]?.parent?.userData;
  const header: Plane[] = [];
  let slope = (width*.76-inset)/(top-sill);
  if (panes.length) {
    for (const point of panes) slope = Math.min(slope, (point.x-inset-.008)/(top-point.y));
    // The imported mirrors stand ahead of the sloping window header.
    // Include the entire stalk and housing in the moving skin.
    if (authored?.sartheGT3 || authored?.ccRoad) {
      const [a,b,h] = authored.mirrorTop;
      panes.push(new THREE.Vector3(width,h,a),new THREE.Vector3(width,h,b));
    }
    for (const rake of [-.3,.3,.65]) {
      const intercept = panes.reduce((h,v) => Math.max(h,v.y-rake*v.z),-Infinity);
      header.push([0,-1,rake,intercept+.012]);
    }
  }
  const doors = [];
  const outlines = shape ? doorOutlines(shape,front,posts?.[1] ?? back) : [];
  for (const sign of [-1,1]) {
    for (const rear of posts ? [false,true] : [false]) {
      const start = rear ? posts[0]+postHalfWidth : front;
      const end = posts ? (rear ? posts[1] : posts[0]-postHalfWidth) : back;
      const shell: Plane[] = [[sign,0,0,-inset], [0,-1,0,top], ...header];
      // Follow the inward slope of the side glass. Leave the seats, floor
      // tunnel and the centre of the roof attached to the fixed chassis.
      if (slope > 0) shell.push([sign,slope,0,-inset-slope*top]);
      const pane: Plane[] = [[0,0,1,-start], [0,0,-1,end], [0,1,0,-sill], ...shell];
      if (rear) pane.push([0,.68,-1,clearance-.68*sill]);
      if (start < -clearance && id !== 'mammoth') pane.push([0,.65,1,clearance-.65*sill]);
      const outline = outlines[Number(rear)];
      // Keep the roof and depth restrictions. The photographed jambs and
      // rising sill replace the straight pane and wheel clearance cuts.
      const planes = outline ? shell : pane;
      const pivot = new THREE.Group(), panel = new THREE.Group();
      pivot.name = 'showroom-door-' + (rear ? 'rear-' : 'front-') + (sign < 0 ? 'left' : 'right');
      const wing = isGullwing(id);
      // The 4400's tapered half-door clears the front tyre by swinging
      // from the vertical hoop behind the driver.
      const hingeZ = id === 'scorpion' ? end : outline ? -outline[0].outer[3] : start;
      const hingeX = wing ? inset : id === 'scorpion' ? width+.007 : width*.94;
      pivot.position.set(sign*hingeX, wing ? top : sill+(top-sill)*.46, hingeZ);
      panel.position.copy(pivot.position).negate();
      pivot.add(panel);
      const opening = { sign, rear, width, sill, belt: side.isEmpty() ? top : side.min.y,
        front: id === 'mammoth' ? start : Math.max(start,-clearance), back: rear ? Math.min(end,clearance) : end };
      const inside: Plane = [-sign,-Math.max(0,slope),0,inset+Math.max(0,slope)*top];
      const glazing = side.isEmpty() ? pane : paneCuts(id,rear,pane,side.min.z,side.max.z);
      // The imported glass has its own B-pillar position.
      if (authored?.ccRoad && authored.glassEnd !== undefined && !rear && !side.isEmpty()) {
        glazing[1] = [0,0,-1,authored.glassEnd];
      }
      doors.push({ pivot, panel, sign, planes, pane: glazing, outline, inside, rear, opening,
        liners: [] as THREE.BufferGeometry[], hinge: pivot.position.clone(), bounds: new THREE.Box3() });
    }
  }
  return doors;
}

export function poseDoor(vehicle: VehicleDefinition, door: ReturnType<typeof doorLayout>[number], amount: number) {
  const id = vehicle.edition ?? vehicle.id;
  const { pivot, sign, rear, hinge } = door;
  const scissor = id === 'aventador' || id === 'svj' || id === 'centenario' || id === 'countach' ||
    ['veneno','one1','amgone','m570s'].includes(id);
  const butterfly = id === 'p1' || id === 'senna' || id === 'm720gt3' || vehicle.id === 'laferrari';
  if (rear && id === 'relay') {
    pivot.position.x = hinge.x + sign*.17*Math.min(1,amount*4);
    pivot.position.z = hinge.z + .84*amount;
  } else if (id === 'jesko' || id === 'jeskoabsolut' || id === 'agera') {
    pivot.position.x = hinge.x + sign*.19*Math.min(1,amount*3);
    pivot.rotation.set(-amount*1.39,sign*amount*.14,0,'XYZ');
  } else if (isGullwing(id)) pivot.rotation.z = sign*amount*1.14;
  else if (scissor || butterfly) {
    pivot.rotation.set(-amount*1.04,sign*amount*(scissor ? .22 : .64),0,'XYZ');
  } else pivot.rotation.y = sign * amount * (rear ? .87 : id === 'scorpion' ? -1.04 : 1.04);
}

// Across the 45 mm return, roll the outer hem inward, then let the
// rubber bulb stand proud of its channel. Tones share the lining batch.
const hem = [
  [.003, .002, '#535b61'], [.009, .003, '#383e44'], [.012, .006, '#161b20'],
  [.023, .006, '#242b31'], [.026, .001, '#101316'], [.032, -.001, '#303438'],
  [.036, .001, '#1e2226'], [.039, .005, '#101316'], [.045, 0, '#242931'],
] as const;
const hemColors = hem.map(([, , color]) => new THREE.Color(color));

function lining(indices: number[], point: (i: number) => THREE.Vector3, planes: Plane[],
  inset: THREE.Vector3, jamb: number[], options: {
    floor?: number; outline?: CutPath[]; insert?: boolean; postTop?: number; rear?: boolean;
  }) {
  const {floor,outline,insert,postTop,rear} = options;
  const vertices: number[] = [], folds: number[] = [];
  const inner = (p: THREE.Vector3) => p.clone().add(inset);
  // At a corner both edges need the same offset or the seal opens up.
  const turn = (p: THREE.Vector3) => {
    const inward = new THREE.Vector3();
    const faces = outline ? planes.concat(outline.map(path=>pathPlane(path,p.y,p.z))) : planes;
    for (const [x,y,z,d] of faces) {
      if (x!==0 || Math.abs(y*p.y+z*p.z+d)>=.0001) continue;
      const length = Math.hypot(y,z);
      inward.y += y/length;
      inward.z += z/length;
    }
    return inward.normalize();
  };
  const edge = (a: THREE.Vector3, b: THREE.Vector3) => {
    if (a.distanceToSquared(b)<1e-12) return;
    const onEdge = ([x,y,z,d]: Plane) => Math.abs(x*a.x+y*a.y+z*a.z+d) < 1e-6 &&
      Math.abs(x*b.x+y*b.y+z*b.z+d) < 1e-6;
    let plane = insert ? undefined : planes.find(onEdge);
    let post = false;
    if (!plane && outline) {
      for (const path of outline) {
        const segment = pathPlane(path,(a.y+b.y)/2,(a.z+b.z)/2);
        if (onEdge(segment)) {
          plane = segment;
          post = path===outline[rear ? 0 : 1];
          break;
        }
      }
    }
    if (!plane) return;
    let start = a, end = b;
    function strip(dest: number[], u: THREE.Vector3, v: THREE.Vector3) {
      dest.push(start.x,start.y,start.z,end.x,end.y,end.z,u.x,u.y,u.z,
        end.x,end.y,end.z,v.x,v.y,v.z,u.x,u.y,u.z);
      start = u; end = v;
    }
    if (floor !== undefined) {
      strip(vertices,inner(a),inner(b));
      strip(jamb,new THREE.Vector3(a.x,floor,a.z),new THREE.Vector3(b.x,floor,b.z));
      return;
    }
    // Only profile the exposed perimeter. Cuts at the inboard roof limit
    // are parallel to the return and stay inside the headliner.
    if (plane[0]===0) {
      const first = turn(a), last = turn(b);
      for (const [depth,step] of hem) {
        const dx = Math.sign(inset.x)*depth;
        strip(folds,a.clone().addScaledVector(first,step).setX(a.x+dx),
          b.clone().addScaledVector(last,step).setX(b.x+dx));
      }
    } else strip(vertices,inner(a),inner(b));
    // The two outer skins meet along a single seam. Recess the solid
    // B-pillar behind it, tapering into the fixed strip between the panes.
    if (post && postTop!==undefined) {
      const shoulder = (p: THREE.Vector3) => {
        const t = THREE.MathUtils.clamp((p.y-postTop)/windowTransition,0,1);
        return p.clone().setZ(p.z+(rear ? 1 : -1)*postHalfWidth*(1-t));
      };
      strip(jamb,shoulder(start),shoulder(end));
    }
    strip(jamb,inner(start),inner(end));
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = point(indices[i]), b = point(indices[i+1]), c = point(indices[i+2]);
    if (!insert) for (const p of [a,b,c]) vertices.push(p.x+inset.x,p.y+inset.y,p.z+inset.z);
    edge(a,b); edge(b,c); edge(c,a);
  }
  if (floor !== undefined) return trimGeometry(vertices);
  const geometry = tintGeometry(trimGeometry(vertices.concat(folds)),'#232830');
  const color = geometry.attributes.color;
  for (let i=0; i<folds.length/3; i++) {
    const tone = hemColors[Math.floor(i/6)%hem.length];
    color.setXYZ(vertices.length/3+i,tone.r,tone.g,tone.b);
  }
  return geometry;
}

function trimGeometry(vertices: number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}

// These shells retain a static steering assembly, a deep fascia or a
// footwell return in the same batch as the body. Only recess the stationary
// triangles in the driver's reach, after separating the doors and lids.
const steeringTrim: Partial<Record<string,string[]>> = {
  aventador:['Graphite','Forged','Bright rim'], countach:['Bright rim','Forged'],
  cayman:['Graphite'], amggtcc:['Graphite','Recess'], sl300:['Recess'],
  slsgt3:['Graphite','Recess'], vulcan:['Graphite'], a7:['Graphite','Paint_a7'],
  grgt3:['Recess'], one1:['Graphite'],
  wrangler318:['Graphite','Forged'], huayra:['Bright rim','Graphite','Recess','Polished chrome','Forged'],
  jetv8:['Graphite'], strata:['jamb'],
  bentleygt3:['Graphite','Forged'], hevo2:['jamb'], atlas:['jamb'], bison:['jamb'], ibex:['jamb'],
};
for (const id of ['g63','landcruiser','bronco','wrangler','jimny','defender']) {
  steeringTrim[id] = ['Paint_'+id,'Graphite'];
}

function wheelOpening(vehicle: VehicleDefinition, head: THREE.Vector3) {
  const materials = steeringTrim[vehicle.velocity ? vehicle.id : vehicle.edition ?? vehicle.id];
  if (!materials || keepOriginalCockpit(vehicle.id)) return;
  const {y,z,tilt} = steeringColumn(vehicle);
  const scale = vehicle.racer?.driver?.scale ?? 1;
  const cx = head.x, cy = head.y+y*scale, cz = head.z+z*scale;
  // The hands sweep past the hub on both sides. Bevel the four corners
  // so the recess stays inside the A-pillar and above the knee bolster.
  const slope = -Math.tan(tilt);
  const planes: Plane[] = [
    [0,slope,1,.068*scale-cz-slope*cy], [0,0,-1,head.z-.16*scale],
  ];
  for (let i=0;i<8;i++) {
    const a = Math.cos(i*Math.PI/4), b = Math.sin(i*Math.PI/4);
    planes.push([a,b,0,.216*scale-a*cx-b*cy]);
  }
  // Turn the exposed edges back to the sloping face behind the column.
  // Only the octagonal perimeter gets a lining. Leave the driver's side open.
  const sides = planes.slice(2);
  function line(indices: number[], point: (i:number)=>THREE.Vector3, dest: number[]) {
    function edge(a: THREE.Vector3,b: THREE.Vector3) {
      if (!sides.some(([x,y,,d]) => Math.abs(x*a.x+y*a.y+d)<1e-6 && Math.abs(x*b.x+y*b.y+d)<1e-6)) return;
      const za = -planes[0][3]-slope*a.y, zb = -planes[0][3]-slope*b.y;
      dest.push(a.x,a.y,a.z,b.x,b.y,b.z,a.x,a.y,za, b.x,b.y,b.z,b.x,b.y,zb,a.x,a.y,za);
    }
    for (let i=0;i<indices.length;i+=3) {
      const a=point(indices[i]), b=point(indices[i+1]), c=point(indices[i+2]);
      edge(a,b); edge(b,c); edge(c,a);
    }
  }
  return {materials,planes,line};
}

/** Only called on the first opening request for the current showroom model.
 * The stationary and hinged meshes share vertex buffers and live materials.
 * At rest use the original index order and draw count, including glass. */
export function showroomDoors(root: THREE.Group, vehicle: VehicleDefinition, frame?: THREE.Box3) {
  const id = vehicle.edition ?? vehicle.id;
  const generated = root.getObjectByName('vehicle-paint');
  const body = generated?.parent ?? root.getObjectByName(id+'_body')!;
  const shape = finishDoors(body,vehicle);
  const meshes = [...body.children, ...root.getObjectsByProperty('name','vehicle-number')]
    .filter((node): node is THREE.Mesh => node instanceof THREE.Mesh);
  const doors = doorLayout(vehicle,meshes,shape);
  const bays = showroomBays(vehicle,meshes,meshes.find(isGlass));
  const lidPlanes = bays.map(b => b.planes);
  const doorPlanes = doors.map(d => d.planes);
  const outlines = shape ? doors.map(d => d.outline) : [];
  const panePlanes = doors.map(d => d.pane);
  const panels = [...doors,...bays];
  const head = driverSeat(vehicle);
  head.y += (vehicle.suspension?.radius ?? 0) - body.position.y;
  const opening = wheelOpening(vehicle,head);
  const rear = doors.find(d => d.rear);
  const bulkhead = rear ? rear.opening.back+.24 : Math.max(head.z+.32,doors[0].opening.back+.04);
  const rim: THREE.Vector3[] = [];
  const jamb: number[] = [];
  const returns: number[] = [];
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
    const glazing = isGlass(mesh);
    const recess = opening?.materials.includes(finish) ? opening.planes : undefined;
    const split = partition(source,glazing ? panePlanes : doorPlanes,glazing ? (body.userData.ccRoad==='jesko' ? .59 : .65) : 0,
      deck,recess ? [...lidPlanes,recess] : lidPlanes,glazing ? [] : outlines);
    const cut = recess && split.parts.pop();
    if (cut?.length) opening?.line(cut,split.point,returns);
    if (deck) rim.push(...deck.rim);
    if (!deck && !cut?.length && !split.parts.some(indices => indices.length)) continue;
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
        const base = lining(indices,split.point,planes,inset,lip,{floor:bay.sill});
        const liner = new THREE.Mesh(tintGeometry(base,'#282e35'),liningMaterial);
        liner.name = 'showroom-lid-trim';
        panel.add(liner);
        const seal = new THREE.Mesh(tintGeometry(trimGeometry(lip),'#20262d'),liningMaterial);
        seal.name = 'showroom-'+bay.key+'-seal';
        body.add(seal);
      } else if (i<doors.length && (paint || isDoorInsert(id,finish))) {
        const {opening,outline,liners} = doors[i];
        const base = lining(indices,split.point,planes,new THREE.Vector3(-sign*.045,0,0),jamb,{
          outline, insert:!paint, rear:opening.rear, postTop:rear ? shape?.corners.w : undefined,
        });
        if (base.attributes.position.count) {
          liners.push(paint && !cage ? doorTrim(base,part,opening,accent,outline) : base);
        }
      }
    });
  }
  // A camouflage or carbon insert can carry part of the same hem. Keep
  // its return in the one lining batch attached to this hinge.
  for (const {liners,panel} of doors) {
    if (!liners.length) continue;
    const card = new THREE.Mesh(liners.length===1 ? liners[0] : mergeVehicleGeometry(liners,'solid'),liningMaterial);
    liners.length = 0;
    card.name = 'showroom-door-trim';
    panel.add(card);
  }
  let base = trimGeometry(returns.length ? jamb.concat(returns) : jamb);
  if (opening?.materials.includes('jamb')) {
    const split = partition(base,[opening.planes]);
    const kept: number[] = [];
    for (const i of split.fixed) split.point(i).toArray(kept,kept.length);
    opening.line(split.parts[0],split.point,kept);
    base.dispose();
    base = trimGeometry(kept);
  }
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
  body.updateWorldMatrix(true,false);
  for (const bay of bays) bay.focus.applyMatrix4(body.matrixWorld);
  function move(amount: number, hood = 0, trunk = 0) {
    if (frame && roof !== undefined) frame.max.y = roof;
    setDoorOpening(body,amount);
    const split = amount > 0 || hood > 0 || trunk > 0;
    seals.visible = split;
    for (const {geometry,original,fixed,hood:hoodCount,trunk:trunkCount} of ranges) {
      if (split) geometry.setDrawRange(original+(hood ? hoodCount : 0),
        fixed+(hood ? 0 : hoodCount)+(trunk ? 0 : trunkCount));
      else geometry.setDrawRange(0,original);
    }
    for (const door of doors) {
      const {pivot,panel,bounds} = door;
      pivot.visible = split;
      poseDoor(vehicle,door,amount);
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
