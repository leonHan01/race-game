import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { lampBodyId, lampEnd } from './lamp-fit';
import { buildLampChamber, mountLampChambers } from './lamp-chambers';
import { flankReflector, lampShells, reflectors, surroundOptic, wrapLampShell } from './lamp-inserts';

type Patch = {
  position: THREE.Vector3[];
  faces: number[];
  box: THREE.Box3;
  axis: THREE.Vector3;
  area: number;
  end: number;
  housing: boolean;
  authored: boolean;
  sleeve?: THREE.Vector3[];
  round: boolean;
  corner?: number;
};

// Discrete LEDs with no continuous outer sheet. Sections in millimetres
// across the fitted light, measured in the oblique plane of the cluster.
// Each station is [distance across, bottom, top, depth, optional top depth, optional crown].
const arrays: Record<string,{end:number; sweep:number; stations:number[][]}> = {
  p918:{end:-1,sweep:0,stations:[
    [535,155,191,2151,2120],[554,141,265,2162,1989],[585,139,314,2166,1933],
    [620,138,352,2158,1871],[700,159,382,2091,1824],[762,202,387,2005,1804],
    [805,239,373,1945,1791],[843,278,342,1883,1817],[850,298,318,1862,1838],
  ]},
  r35nismo:{end:-1,sweep:.86,stations:[
    [-1709,238,277,1575,1543],[-1670,224,292,1590,1555,12],[-1580,229,337,1641,1533,26],
    [-1500,247,384,1615,1575,29],[-1390,258,430,1654,1595,34],[-1310,274,464,1620,1580,32],
    [-1180,345,493,1619,1574,39],[-1060,413,510,1607,1540,22],[-962,469,499,1558,1545,8],
  ]},
  f488gt3:{end:-1,sweep:.8,stations:[
    [-1466,131,161,1660,1650],[-1395,146,203,1673,1642],[-1310,192,264,1695,1652],
    [-1240,242,325,1710,1693,22],[-1200,268,354,1724,1701,20],[-1130,319,389,1732,1674,14],
    [-1060,370,440,1751,1684,22],[-980,419,489,1763,1664,17],[-932,452,504,1755,1663,14],[-887,477,495,1690,1646],
  ]},
  z06gt3:{end:-1,sweep:.69,stations:[
    [-1376,104,124,2000],[-1300,112,149,2010,1995],[-1230,129,195,2048,1999],
    [-1174,149,225,2084,1995,40],[-1100,188,265,2090,2001,33],[-1020,236,318,2084,2004,23],
    [-935,290,365,2076,2012,17],[-850,344,416,2064,2015,14],[-785,385,450,2056,2016],[-728,427,461,2035,2018],
  ]},
  agera:{end:1,sweep:.37,stations:[
    [-177,393,427,1976],[-145,380,470,1985],[-80,379,479,1994],
    [0,379,479,2002],[80,379,479,2009],[115,387,474,2010],[126,401,461,2008],
  ]},
  zproto:{end:1,sweep:.37,stations:[
    [-361,414,478,2007],[-329,400,492,2020],[-245,400,492,2054],
    [-190,400,492,2070],[-129,400,492,2084],[-88,400,492,2086],
    [-35,400,492,2081],[17,400,492,2069],[56,413,479,2055],
  ]},
  svj:{end:-1,sweep:.76,stations:[
    [-1212,116,214,1875,1743],[-1180,115,225,1877,1748],[-1120,116,238,1875,1752],
    [-1060,136,245,1861,1730],[-1000,171,231,1857,1796],[-950,206,247,1858,1810],
    [-910,230,267,1835,1803],[-872,247,292,1815,1786],[-844,266,296,1808,1788],
  ]},
};

function arrayPane({end,sweep,stations}: typeof arrays[string], side: number): Patch {
  const z = Math.sqrt(1-sweep*sweep);
  const axis = new THREE.Vector3(side*sweep,0,end*z);
  const across = new THREE.Vector3(side*z,0,-end*sweep);
  const position: THREE.Vector3[] = [], faces: number[] = [];
  for (const [x,low,high,depth,top=depth,crown=2] of stations) {
    for (let j=0; j<=4; j++) {
      const t = j/4;
      const p = across.clone().multiplyScalar(x).addScaledVector(axis,THREE.MathUtils.lerp(depth,top,t)+4*crown*t*(1-t)-16);
      p.y = THREE.MathUtils.lerp(low,high,t);
      const i = position.push(p.multiplyScalar(.001))-1;
      if (i>=5 && j>0) {
        if (side===end) faces.push(i-6,i-1,i,i-6,i,i-5);
        else faces.push(i-6,i,i-1,i-6,i-5,i);
      }
    }
  }
  return {position,faces,axis,end,box:new THREE.Box3().setFromPoints(position),
    area:1,housing:false,authored:false,round:false};
}

// Some models have the reflector floor and the external bezel in separate
// materials. Select just the floor by its centre in body space (mm). The
// second Audi panel is the independently swept turn onto the front wing.
const reflectorSeats: Record<string, [material:string, ...centres:[number,number,number][]]> = {
  veyron:['Bright rim',[587,157,-2053]],
  chiron:['Recess',[681,235,-1939]],
  a7:['Graphite',[614,225,-2197],[895,274,-2028]],
  a6l:['Graphite',[622,304,-2300],[871,345,-2125]],
  s13drift:['Amber',[767,275,-1834]],
  vantagegt3:['Recess',[632,280,-2108]],
  m720gt3:['Recess',[614,125,-2308]],
};

// Recover connected sheets, keeping the original UV/normal islands intact.
// The same Smoked material also contains windows, grilles and roof panels.
function connected(index: ArrayLike<number>, count: number) {
  const parent = new Uint32Array(count);
  for (let i=0; i<count; i++) parent[i] = i;
  function root(i:number) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i=0; i<index.length; i+=3) {
    const a = root(index[i]);
    parent[root(index[i+1])] = a;
    parent[root(index[i+2])] = a;
  }
  const groups = new Map<number,number[]>();
  for (let i=0; i<index.length; i+=3) {
    const key = root(index[i]);
    let list = groups.get(key);
    if (!list) groups.set(key,list=[]);
    list.push(index[i],index[i+1],index[i+2]);
  }
  return groups.values();
}

function sheets(geometry: THREE.BufferGeometry, emitter: number, result: Patch[],
  id:string, parts:THREE.BufferGeometry[],
  centres?: [number,number,number][]) {
  const optic = emitter<0 && reflectors[id];
  const {position:p,lampProfile:q} = geometry.attributes;
  const index = geometry.index?.array;
  if (!index) return;
  const seats: number[][] | undefined = geometry.userData.lampSeats;
  const groups = seats ?? connected(index,p.count);
  const a = new THREE.Vector3(), b = a.clone(), centre = a.clone(), size = a.clone();
  for (const indices of groups) {
    if (indices.length<6 || indices.length>4800) continue;
    const vertices = new Map<number,number>();
    const position: THREE.Vector3[] = [], faces: number[] = [];
    const box = new THREE.Box3();
    for (const i of indices) {
      if (!vertices.has(i)) {
        vertices.set(i,position.length);
        const pt = new THREE.Vector3().fromBufferAttribute(p,i);
        box.expandByPoint(pt);
        position.push(pt);
      }
      faces.push(vertices.get(i)!);
    }
    box.getCenter(centre);
    box.getSize(size);
    const end = Math.sign(centre.z);
    if (centres && !centres.some(([x,y,z])=>Math.abs(Math.abs(centre.x)*1000-x)<24 &&
        Math.abs(centre.y*1000-y)<24 && Math.abs(centre.z*1000-z)<24)) continue;
    if (Math.abs(centre.z)<1.1 || (emitter && end!==emitter) || size.z>(centres ? .75 : .68) ||
        size.y>.53 || (!optic && Math.max(size.x,size.y,size.z)<.046)) continue;
    const axis = new THREE.Vector3();
    let area = 0;
    for (let i=0; i<faces.length; i+=3) {
      const origin = position[faces[i]];
      a.subVectors(position[faces[i+1]],origin).cross(b.subVectors(position[faces[i+2]],origin));
      axis.add(a);
      area += a.length();
    }
    if (optic && axis.length()>.85*area && position.length>=12 && position.length<=51) {
      surroundOptic(optic,position,faces,axis.clone().normalize(),box,parts);
    }
    if (area < .0011 || Math.max(size.x,size.y,size.z)<.046) continue;
    // On a narrow, closed-section guide the area vectors cancel. Follow
    // the radial normals all the way around, returning at the two ends.
    const profile = q?.getZ(indices[0]);
    const straight = position.length===16 && size.x>.1 && Math.max(size.y,size.z)<.04;
    if (emitter && axis.length()<.1*area && position.length<=720 &&
        (straight || (position.length>=32 && (Math.abs(profile-.25)<.01 || Math.abs(profile+.5)<.01))) &&
        (profile<0 || Math.min(size.x,size.y,size.z)<.09) && Math.max(size.x,size.y)>.1) {
      const sleeve = Array.from(vertices.keys(),i=>new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal,i).normalize());
      result.push({position,faces,box,axis,area,end,housing:false,authored:false,round:false,sleeve});
      continue;
    }
    if (axis.length()<.66*area) continue;
    // A narrow flat strip alongside the aperture is usually its mounting
    // flange. Do not extrude it into a second pane outside the lamp.
    if (!emitter && !seats && indices.length<=12 && Math.min(size.x,size.y)<.026) continue;
    axis.normalize();
    if (axis.z*end + axis.x*Math.sign(centre.x)*.67 + axis.y*.35 < .52) continue;
    const round = profile>.5 && Math.min(size.x,size.y)>.032;
    // A narrow outer ring can enclose a larger lens than the solid insert.
    if (round) area = Math.max(area,size.x*size.y*Math.PI/2);
    if (seats) axis.set(0,0,end);
    result.push({position,faces,box,axis,area,end,housing:!emitter,authored:!!seats,round});
  }
}

// The optical face, polished bevel and darker return to the seat share a
// single transparent draw. The luminous guide remains behind the cover.
class Covers {
  private positions: number[] = [];
  private indices: number[] = [];
  private colors: number[] = [];

  private vertex(p: THREE.Vector3, rear: boolean, alpha: number, silver = false) {
    this.positions.push(p.x,p.y,p.z);
    if (silver) this.colors.push(138,154,163,alpha);
    else if (rear) this.colors.push(78,3,5,alpha);
    else this.colors.push(25,39,49,alpha);
    return this.positions.length/3-1;
  }

  // A circular emitter is often an annulus. Span its bore with one pane,
  // oriented in the plane of the seat, including on a swept rear quarter.
  private dome({axis,position,end,corner}: Patch, clearance: number) {
    const right = new THREE.Vector3(axis.z,0,-axis.x).normalize();
    const up = new THREE.Vector3().crossVectors(axis,right);
    const bounds = new THREE.Box3(), point = new THREE.Vector3();
    for (const p of position) bounds.expandByPoint(point.set(p.dot(right),p.dot(up),p.dot(axis)));
    const {x,y,z} = bounds.getSize(point);
    const diameter = Math.min(x,y);
    if (diameter<.032 || (!corner && Math.max(x,y)>diameter*1.35) || z>diameter*.24) return false;
    const centre = right.clone().multiplyScalar((bounds.max.x+bounds.min.x)/2)
      .addScaledVector(up,(bounds.max.y+bounds.min.y)/2).addScaledVector(axis,bounds.max.z);
    const rear = end>0, alpha = rear ? 26 : 15;
    const rise = Math.min(.0045,diameter*.038);
    const segments = corner ? 32 : diameter>.1 ? 32 : 20;
    // A flat four-vertex cap has neither a moving highlight nor a visible
    // edge at the flank. Form a radiused rectangle around its actual seat.
    const outline = Array.from({length:segments},(_,i)=>{
      const quadrant = Math.floor(i/8);
      const theta = corner ? (quadrant+i%8/7)*Math.PI/2 : 2*Math.PI*i/segments;
      const rx = corner ? Math.min(corner,diameter*.47) : .5*x;
      const ry = corner ? rx : .5*y;
      const u = rx*Math.cos(theta)+(quadrant===0 || quadrant===3 ? 1 : -1)*(.5*x-rx);
      const v = ry*Math.sin(theta)+(quadrant<2 ? 1 : -1)*(.5*y-ry);
      return right.clone().multiplyScalar(u).addScaledVector(up,v);
    });
    const pole = this.vertex(point.copy(centre).addScaledVector(axis,clearance+rise),rear,alpha);
    let inner = pole;
    const ring = (r:number,h:number,opacity:number,silver=false) => {
      const outer = this.positions.length/3;
      for (let i=0; i<segments; i++) {
        point.copy(centre).addScaledVector(outline[i],r).addScaledVector(axis,h);
        this.vertex(point,rear,opacity,silver);
        const next = (i+1)%segments;
        if (inner===pole) this.indices.push(pole,outer+i,outer+next);
        else if (inner>=0) this.indices.push(inner+i,outer+i,outer+next,inner+i,outer+next,inner+next);
      }
      inner = outer;
    };
    // Draw the recessed retaining ring first. Its inner wall and rolled
    // lip are seen through the separately curved clear face at an angle.
    if (diameter>.062) {
      inner = -1;
      ring(.93,-z-.002,184);
      ring(.95,clearance*.52,146);
      ring(.961,clearance*.55,rear ? 43 : 103,true);
      ring(.977,clearance*.35,185);
      inner = pole;
    }
    ring(.54,clearance+rise*.74,alpha);
    ring(.86,clearance+rise*.32,alpha);
    ring(.98,clearance,42);
    ring(1.007,Math.max(clearance*.57,clearance-.005),98);
    ring(1.007,-z-.002,218);
    return true;
  }

  add(patch: Patch, clearance: number) {
    const {box,position,faces,end,axis,round,sleeve} = patch;
    if ((round || patch.corner) && this.dome(patch,clearance)) return;
    const centre = box.getCenter(new THREE.Vector3());
    const rear = end>0;
    const edges = new Map<number,[number,number]>();
    const point = new THREE.Vector3();
    // Coincident copies on the UV seam must not create a black radial line.
    const welded = new Map<string,number>();
    const points: THREE.Vector3[] = [];
    const ids = position.map(p => {
      if (sleeve) return points.push(p)-1;
      const key = [p.x,p.y,p.z].map(x=>Math.round(x*1e5)).join(',');
      if (!welded.has(key)) welded.set(key,points.push(p)-1);
      return welded.get(key)!;
    });
    // A bevel can collapse to a single point after welding. Emit only
    // vertices referenced by surviving faces so normals remain defined.
    const front: number[] = [];
    const faceVertex = (i:number) => {
      if (front[i]!==undefined) return front[i];
      const p = points[i];
      if (sleeve) point.copy(p).addScaledVector(sleeve[i],.0028);
      else point.subVectors(p,centre).multiplyScalar(1.006).add(centre).addScaledVector(axis,clearance);
      return front[i] = this.vertex(point,rear,rear ? 26 : 15);
    };
    for (let i=0; i<faces.length; i+=3) {
      const a = ids[faces[i]], b = ids[faces[i+1]], c = ids[faces[i+2]];
      if (a===b || b===c || c===a) continue;
      this.indices.push(faceVertex(a),faceVertex(b),faceVertex(c));
      for (const [u,v] of [[a,b],[b,c],[c,a]]) {
        if (!edges.delete(v*position.length+u)) edges.set(u*position.length+v,[u,v]);
      }
    }
    const rim = new Map<number,number>();
    const lip = (i:number) => {
      const old = rim.get(i);
      if (old!==undefined) return old;
      const p = points[i];
      const j = this.vertex(point.fromArray(this.positions,front[i]*3),rear,54);
      if (sleeve) point.copy(p).addScaledVector(sleeve[i],.0015);
      else point.subVectors(p,centre).multiplyScalar(1.011).add(centre).addScaledVector(axis,clearance*.67);
      this.vertex(point,rear,114);
      this.vertex(point.copy(p).addScaledVector(sleeve?.[i] ?? axis,-.002),rear,221);
      rim.set(i,j);
      return j;
    };
    for (const [a,b] of edges.values()) {
      if (Math.abs(points[a].x)<.0001 && Math.abs(points[b].x)<.0001) continue;
      const u = lip(a), v = lip(b);
      for (let k=0; k<2; k++) this.indices.push(u+k,u+k+1,v+k,v+k,u+k+1,v+k+1);
    }
  }

  mount(body: THREE.Object3D) {
    if (!this.indices.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('color',new THREE.Uint8BufferAttribute(this.colors,4,true));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      name:'Lamp cover', vertexColors:true, transparent:true, depthWrite:false,
      roughness:.085, metalness:0, envMapIntensity:1.1,
    });
    // Restore the reflected energy that conventional alpha blending
    // removes from a clear dielectric. Stronger reflection at grazing
    // angles obscures the far lip without a screen-space transmission pass.
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',`
        float glancing = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
        diffuseColor.a = mix(diffuseColor.a,0.94,glancing*glancing*glancing*glancing*glancing);
        outgoingLight += totalSpecular * (1.0/max(0.05,diffuseColor.a) - 1.0);
        #include <opaque_fragment>
      `);
    };
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = 'lamp-covers';
    mesh.renderOrder = 1;
    body.add(mesh);
  }
}

// Some imported smoked panels are the back of the chamber, others are
// almost flush with the light pipe. Measure along the actual mounting
// direction so a deep projector cannot poke through a fixed-offset pane.
function clearanceFor(patch: Patch, sources: THREE.BufferGeometry[]) {
  const {axis,position,faces,box,end} = patch;
  const ray = new THREE.Ray(new THREE.Vector3(),axis.clone().negate());
  const source = new THREE.Vector3(), hit = source.clone();
  const bounds = box.clone().expandByScalar(.065);
  let depth = .005;
  for (const g of sources) {
    const p = g.attributes.position;
    // A fixed stride can sample the back rail of every rib and miss the
    // front entirely. Check all points for simple panes, stagger the
    // samples on dense covers so the probe crosses every rail.
    const stride = faces.length<=18 ? 1 : Math.max(1,Math.floor(p.count/600));
    for (let j=0; j<p.count; j+=stride) {
      const i = Math.min(p.count-1,j+(j/stride)%stride);
      if (p.getZ(i)*end<1.1 || !bounds.containsPoint(source.fromBufferAttribute(p,i))) continue;
      ray.origin.copy(source).addScaledVector(axis,.075);
      let distance = Infinity;
      for (let j=0; j<faces.length; j+=3) {
        if (ray.intersectTriangle(position[faces[j]],position[faces[j+1]],position[faces[j+2]],true,hit)) {
          distance = Math.min(distance,ray.origin.distanceTo(hit));
        }
      }
      if (distance<.14) depth = Math.max(depth,distance-.075+.005);
    }
  }
  return depth;
}

export function addLampCovers(body: THREE.Object3D, vehicle: VehicleDefinition) {
  if (vehicle.mode!=='car' || (vehicle.edition ?? vehicle.id)==='kite' || body.getObjectByName('lamp-covers')) return;
  const patches: Patch[] = [];
  const emitters: THREE.BufferGeometry[] = [];
  const chambers: THREE.BufferGeometry[] = [];
  const id = lampBodyId(vehicle);
  const [reflector,...centres] = reflectorSeats[id] ?? [];
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    const end = lampEnd(mesh);
    const floor = reflector && mesh.material.name===reflector;
    if (!end && !floor && !mesh.geometry.userData.lampSeats && !['Smoked','Garnet lens'].includes(mesh.material.name)) continue;
    if (end) emitters.push(mesh.geometry);
    sheets(mesh.geometry,end,patches,id,chambers,floor ? centres : undefined);
  }
  const covers = new Covers(), seats: THREE.Box3[] = [];
  const shellBounds: THREE.Box3[] = [];
  for (const shell of lampShells[id] ?? []) for (const side of [-1,1]) {
    const pane = wrapLampShell(shell,side,chambers);
    covers.add(pane,.012);
    shellBounds.push(pane.box.clone().expandByScalar(.035));
  }
  const array = arrays[id];
  if (array) for (const side of [-1,1]) covers.add(arrayPane(array,side),.018);
  const centre = new THREE.Vector3(), point = centre.clone();
  function hasSource(box: THREE.Box3, end: number) {
    const seat = box.clone().expandByScalar(.022);
    for (const g of emitters) {
      const p = g.attributes.position;
      for (let i=0; i<p.count; i++) {
        if (p.getZ(i)*end>1.1 && seat.containsPoint(point.fromBufferAttribute(p,i))) return true;
      }
    }
    return false;
  }
  // Take the full housing ahead of individual chips. Avoid stacking panes
  // on top of one another where multiple materials describe one assembly.
  patches.sort((a,b)=>Number(b.housing)-Number(a.housing) || b.area-a.area);
  for (const patch of patches) {
    const {box,housing,round,end} = patch;
    if (array?.end===end) continue;
    // Keep the bumper reflectors, fog lights and centre stop lamp separate.
    box.getCenter(centre);
    if (shellBounds.some(b=>b.containsPoint(centre))) continue;
    // These trim batches are the surrounding grille, louvres or garnish.
    // Take the individual luminous inserts as the glazing template.
    if (housing && (end<0 ? id==='gallardo' : ['rx7fd','jesko','jeskoabsolut','missionx'].includes(id))) continue;
    // On the Nismo the red centre inserts and the sloping walls behind
    // them are separate discs. Only glaze the full diameter front cap.
    if (id==='r35nismo' && end>0 && round && (housing || box.max.z-box.min.z>.005)) continue;
    // The 911 already has a dished seat. A second dome on its highest
    // point lifts the low edge away from the wing.
    if (id==='p911' && end<0 && housing) patch.round = false;
    const indicator = id==='s13drift' && housing && end<0 && Math.abs(centre.x)>.7;
    if (housing && !indicator && !patch.authored && !hasSource(box,end)) continue;
    // The Model 3's lower hook starts inside the upper light but runs
    // down onto a separate section of the tailgate.
    const hook = id==='model3' && end>0 && !housing && box.min.y<.35 && box.max.y>.45;
    if (!hook && seats.some(b=>b.containsPoint(centre))) continue;
    if (indicator) {
      flankReflector(patch.position,patch.faces,box,end,chambers,true);
      covers.add(patch,.011);
      continue;
    }
    if (housing && id === 'grsupra' &&
        Math.abs(centre.x)>.77 && box.max.z-box.min.z>.3) {
      flankReflector(patch.position,patch.faces,box,end,chambers);
    }
    if (!round && Math.max(box.max.x-box.min.x,box.max.y-box.min.y,box.max.z-box.min.z)<.07) continue;
    if (patch.faces.length===6 && Math.abs(patch.axis.z)>.995 &&
        box.max.x-box.min.x>.06 && box.max.y-box.min.y>.04 &&
        patch.position.every(p=>Math.min(p.x-box.min.x,box.max.x-p.x)<.003 &&
                                Math.min(p.y-box.min.y,box.max.y-p.y)<.003)) {
      // Some tail lamps have a closed U-section light pipe entirely
      // outside their flat backing. Include it when fitting the aperture.
      if (end>0 && (id==='defender' || id==='g63')) {
        for (const p of patch.position) {
          p.x += .016*Math.sign(p.x-centre.x);
          p.y += .016*Math.sign(p.y-centre.y);
        }
        box.setFromPoints(patch.position);
      }
      patch.corner = id==='defender' && end>0 ? .058 : id==='g63' ? .029 : .012;
    }
    const chamber = patch.sleeve && buildLampChamber(id,end,patch.position,chambers);
    if (chamber) {
      const {axis,floor} = chamber;
      const p = floor.attributes.position;
      const position = Array.from({length:p.count},(_,i)=>{
        const t = i%5/2-1;
        return new THREE.Vector3().fromBufferAttribute(p,i).addScaledVector(axis,.0025*(1-t*t));
      });
      covers.add({...patch,position,faces:Array.from(floor.index!.array),axis,sleeve:undefined,
        box:new THREE.Box3().setFromPoints(position)},end>0 ? .025 : .030);
      continue;
    }
    const depth = id==='r35nismo' && end>0 && round ? .008 :
      housing || round || patch.corner ? clearanceFor(patch,emitters) : .004;
    // The backing tapers before the final LED on the 458, and above the
    // inboard lower projector on the SU7. Extend only those cut lines.
    if (housing && end<0 && (id==='f458' || id==='su7') && box.max.z-box.min.z>.35) {
      for (const p of patch.position) {
        const x = Math.abs(p.x);
        if (id==='f458') {
          const tip = THREE.MathUtils.smoothstep(p.z,-1.94,-1.772) *
            (1-THREE.MathUtils.smoothstep(p.z,-1.765,-1.72));
          p.x += Math.sign(p.x)*.033*tip*THREE.MathUtils.smoothstep(x,.76,.823);
        } else {
          const corner = (1-THREE.MathUtils.smoothstep(Math.abs(x-.55),.022,.092)) *
            (1-THREE.MathUtils.smoothstep(p.y,.205,.26));
          p.y -= .014*corner;
          p.z -= .006*corner;
        }
      }
      box.setFromPoints(patch.position);
    }
    covers.add(patch,depth);
    const seat = box.clone().expandByScalar(.012);
    seat.union(box.clone().translate(point.copy(patch.axis).multiplyScalar(depth)));
    seats.push(seat);
  }
  mountLampChambers(body,chambers);
  covers.mount(body);
}
