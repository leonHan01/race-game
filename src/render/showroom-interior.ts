import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { keepOriginalCockpit } from '../ui/showroom-flags';
import { pathPlane, type CutPath } from './showroom-cut';
import { fitting, mergeVehicleGeometry, tintGeometry, tube, vehicleSurface } from './vehicle-geometry';

type Point = [number,number,number];
interface Opening {
  sign: number;
  rear: boolean;
  front: number;
  back: number;
  sill: number;
  belt: number;
  width: number;
}

const shadow = '#14181e', leather = '#30363e', suede = '#464e58', satin = '#adb5bb';
const { clamp } = THREE.MathUtils;

// Each moving door and the stationary cabin reuse the existing lining and
// jamb draw calls. Only the small fittings need bevels.
export function trimBatch(base?: THREE.BufferGeometry) {
  const parts = base ? [base.hasAttribute('color') ? base : tintGeometry(base,'#232830')] : [];
  function add(geometry: THREE.BufferGeometry, color: string) {
    parts.push(tintGeometry(geometry,color));
  }
  function pad(color: string, size: Point, center: Point, radius = .018, pitch = 0) {
    const geometry = radius ? fitting(size,[0,0,0],radius) : new THREE.BoxGeometry(...size);
    add(geometry.rotateX(pitch).translate(...center),color);
  }
  return { add, pad, finish: () => mergeVehicleGeometry(parts,'solid') };
}

// The wheel bone turns with the driver's hands. Keep the instrument hood
// in the driver's local frame so it stays still through the steering demo.
export function showroomInstruments(driver: THREE.Object3D, body: THREE.Object3D, vehicle: VehicleDefinition) {
  const wheel = driver.getObjectByName('steering-wheel');
  if (!wheel) return;
  const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.19});
  const hub = trimBatch(), dash = trimBatch();
  const amber = '#ffb646', white = '#d4ebf5', red = '#f45339';
  hub.add(new THREE.CylinderGeometry(.034,.039,.014,20).rotateX(Math.PI/2).translate(0,0,.028),satin);
  hub.add(new THREE.CircleGeometry(.029,20).translate(0,0,.0355),shadow);
  for (const s of [-1,1]) {
    hub.add(new THREE.PlaneGeometry(.007,.025).rotateZ(-.43).translate(s*.006,0,.036),amber);
    hub.pad(shadow,[.049,.038,.018],[s*.077,0,.011],.006);
    for (const y of [-.008,.008]) {
      hub.pad(y>0 ? satin : suede,[.024,.009,.005],[s*.077,y,.021],.0015);
    }
    hub.add(tube([[s*.031,-.032,.018],[s*.018,-.066,.011],[s*.01,-.136,.009]],.004,5),satin);
  }
  const controls = new THREE.Mesh(hub.finish(),material);
  controls.name = 'showroom-wheel-controls';
  wheel.add(controls);

  dash.pad(leather,[.329,.144,.092],[0,0,-.046],.027);
  dash.pad(shadow,[.19,.081,.074],[0,-.086,-.048],.012);
  dash.pad('#0c121b',[.306,.12,.012],[0,0,.002],.004);
  dash.pad(shadow,[.336,.022,.115],[0,.065,-.025],.007);
  for (const s of [-1,1]) {
    const x = s*.083;
    dash.add(new THREE.RingGeometry(.051,.055,28).translate(x,0,.009),satin);
    for (let i=0; i<=12; i++) {
      const angle = (1.25-i/8)*Math.PI;
      dash.add(new THREE.PlaneGeometry(i%3 ? .002 : .004,i%3 ? .006 : .011)
        .translate(0,.043,0).rotateZ(angle-Math.PI/2).translate(x,0,.01),i>=10 ? red : white);
    }
    dash.add(new THREE.PlaneGeometry(.043,.0035).translate(.016,0,0)
      .rotateZ(Math.PI*(s<0 ? 1.14 : 1.25)).translate(x,0,.011),red);
    dash.add(new THREE.CircleGeometry(.006,10).translate(x,0,.012),satin);
  }
  for (let i=-2; i<=2; i++) {
    dash.pad(i<1 ? '#80ced4' : amber,[.007,.007,.002],[i*.01,.022,.009],0);
  }
  const gauges = new THREE.Mesh(dash.finish(),material);
  gauges.name = 'showroom-instruments';
  // Measure the dashboard and the low corner of the windscreen once.
  // Working in driver space accounts for axle offsets and scaled racers.
  const meshes = body.children.filter((m): m is THREE.Mesh<THREE.BufferGeometry,THREE.Material> =>
    m instanceof THREE.Mesh && !Array.isArray(m.material));
  function heightAt(x: number, y: number, z: number, glass: boolean) {
    const origin = driver.localToWorld(new THREE.Vector3(x,y,z));
    const ray = new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0));
    const targets = meshes.filter(m => glass ? m.name === 'vehicle-glass' || m.material.name === 'Tinted glass'
      : m.name === 'vehicle-trim' || m.material.name === 'Graphite' || m.material.name === 'Recess');
    const hit = ray.intersectObjects(targets,false)[0];
    return hit ? driver.worldToLocal(hit.point).y : glass ? 0 : -.24;
  }
  // At full lock the upper glove sweeps behind the top of the tilted rim.
  // Reserve the glove depth before measuring headroom at the new station.
  const axis = new THREE.Vector3(0,0,1).applyQuaternion(wheel.quaternion);
  const reach = keepOriginalCockpit(vehicle.id) ? .084 : Math.max(.084,.072 + .158*axis.y);
  const z = wheel.position.z-reach;
  const base = clamp(Math.max(heightAt(0,0,z,false),heightAt(0,0,z+.07,false)),-.222,-.035);
  function screen(size: number) {
    const depth = z-.036*size;
    return Math.min(.019,heightAt(-.166*size,.6,depth,true),heightAt(.166*size,.6,depth,true));
  }
  const fullHeight = screen(1);
  const size = clamp((fullHeight-base-.014)/.135,.42,1);
  const ceiling = size === 1 ? fullHeight : screen(size);
  gauges.scale.set(size,size,.28*size);
  gauges.position.set(0,Math.min(base+.024*size+.037,ceiling-.005-.078*size),z);
  gauges.rotation.x = -.16;
  driver.add(gauges);
}

// Probe the pressed skin from inside, away from mirror caps and handles.
// A second sheet on some doors sits well inboard of the visible paint.
function skinDepth(skin: THREE.BufferGeometry, sign: number, y: number, z: number) {
  const p = skin.attributes.position, index = skin.index!;
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), hit = a.clone();
  const ray = new THREE.Ray(new THREE.Vector3(0,y,z),new THREE.Vector3(sign,0,0));
  let face = Infinity;
  for (let i=0; i<index.count; i+=3) {
    a.fromBufferAttribute(p,index.getX(i));
    b.fromBufferAttribute(p,index.getX(i+1));
    c.fromBufferAttribute(p,index.getX(i+2));
    if (ray.intersectTriangle(a,b,c,false,hit)) face = Math.min(face,Math.abs(hit.x));
  }
  return face;
}

export function doorTrim(base: THREE.BufferGeometry, skin: THREE.BufferGeometry, opening: Opening, accent: string,
  outline?: CutPath[]) {
  const { sign } = opening;
  const sill = outline ? -outline[2].outer[3] : opening.sill;
  const belt = Math.min(opening.belt,skin.boundingBox!.max.y-.026);
  const batch = trimBatch(base);
  const height = belt-sill;
  let {front,back} = opening;
  if (outline) {
    // Fit the rectangular pad inside the curved skin over its full height.
    // This keeps the speaker and lower corners off the arch return.
    front = skin.boundingBox!.min.z;
    back = skin.boundingBox!.max.z;
    for (let i=0;i<=10;i++) {
      const y = sill+height*(.18+.067*i);
      const [,a,,b] = pathPlane(outline[0],y,0);
      const [,c,,d] = pathPlane(outline[1],y,0);
      front = Math.max(front,-a*y-b);
      back = Math.min(back,c*y+d);
    }
  }
  const length = back-front;
  opening.width = Math.min(opening.width,skinDepth(skin,sign,sill+.012,(front+back)/2));
  if (height < .24 || length < .32) return batch.finish();
  const z = (u: number) => front + u*length;
  const y = (v: number) => sill + v*height;
  const depths = [.2,.50,.8].flatMap(v => [.12,.5,.88].map(u => skinDepth(skin,sign,y(v),z(u))));
  const face = Math.min(opening.width+.09,...depths) - .045;
  const x = (depth: number) => sign*(face-depth);
  const { add, pad } = batch;
  // Close the gap behind the pad along the bowed inner door skin.
  const backing = new THREE.BoxGeometry(1,1,1,1,2,2);
  const p = backing.attributes.position;
  for (let i=0; i<p.count; i++) {
    const u = p.getZ(i), v = p.getY(i);
    const depth = depths[(2*v+1)*3+2*u+1];
    const outer = p.getX(i)*sign > 0 && Number.isFinite(depth);
    p.setXYZ(i,outer ? sign*(depth-.032) : x(.006),y(.5+v*.6),z(.5+u*.76));
  }
  backing.computeVertexNormals();
  add(backing,shadow);
  // Padded insert with a rising waistline, recessed release and grab rail.
  pad(leather,[.048,height*.64,length*.82],[x(.01),y(.51),z(.5)],.016);
  pad(suede,[.02,height*.29,length*.76],[x(.036),y(.65),z(.51)],.006,-.058);
  pad(accent,[.009,.009,length*.73],[x(.047),y(.77),z(.51)],.002,-.058);
  pad(shadow,[.014,.065,length*.22],[x(.048),y(.645),z(.275)],.004);
  pad(satin,[.019,.021,length*.145],[x(.061),y(.65),z(.28)],.006,.08);
  pad(shadow,[.081,.058,length*.55],[x(.065),y(.44),z(.56)],.017);
  pad(leather,[.09,.036,length*.56],[x(.071),y(.44)+.024,z(.56)],.012);
  add(tube([[x(.044),y(.61),z(.45)],[x(.101),y(.59),z(.48)],
    [x(.103),y(.44)+.033,z(.6)]],.017,7),satin);
  // Small speaker and horizontal grille bars, below the armrest.
  const r = Math.min(.076,height*.106,length*.11);
  for (const [radius,depth,color] of [[r,.039,'#68717b'],[r*.89,.044,shadow]] as const) {
    add(new THREE.CylinderGeometry(radius,radius,.012,16).rotateZ(Math.PI/2).translate(x(depth),y(.304),z(.211)),color);
  }
  for (let i=-2; i<=2; i++) {
    pad(suede,[.004,.004,r*(1.46-.11*i*i)],[x(.051),y(.304)+i*r*.26,z(.211)],0);
  }
  return batch.finish();
}

// Carry the retained parcel shelf down behind the seats. Follow its actual
// cut edge, including the crown and taper across the rear haunches.
function rearLiner(batch: ReturnType<typeof trimBatch>, rim: THREE.Vector3[], floor: number, half: number, race: boolean) {
  const edge = rim.sort((a,b) => a.x-b.x || b.y-a.y).filter((p,i) => !i || p.x-rim[i-1].x>.0001);
  if (edge.length < 2) return;
  const z = edge[0].z, height = Math.max(...edge.map(p => p.y))-floor;
  const folds = [[0,0],[.045,.023],[.12,.026],[.17,.009],[.76,.067],[.86,.113],[1,.124]];
  batch.add(vehicleSurface(edge.length-1,folds.length-1,(u,v) => {
    const p = edge[Math.round(u*(edge.length-1))];
    const [drop,inset] = folds[Math.round(v*(folds.length-1))];
    const x = THREE.MathUtils.lerp(p.x,(2*(p.x-edge[0].x)/(edge[edge.length-1].x-edge[0].x)-1)*half,drop);
    return [x,THREE.MathUtils.lerp(p.y,floor,drop),z-inset];
  }), '#252c34');
  const span = Math.min(half,edge[edge.length-1].x,-edge[0].x)*.78;
  if (race) {
    for (const s of [-1,1]) {
      batch.add(tube([[s*span,floor+.03,z-.142],[-s*span,floor+height*.87,z-.046]],.021,1),'#626b74');
    }
  }
}

export function cabinTrim(base: THREE.BufferGeometry, vehicle: VehicleDefinition, head: THREE.Vector3,
  openings: Opening[], accent: string, rim: THREE.Vector3[]) {
  const batch = trimBatch(base);
  const { pad, add } = batch;
  const front = openings[0], rear = openings.find(d => d.rear);
  const scale = vehicle.racer?.driver?.scale ?? 1;
  const center = Math.abs(head.x);
  const half = Math.min(...openings.map(d => d.width))-.094;
  const floor = front.sill + .036;
  const cushion = Math.max(floor+.119,head.y-.596*scale);
  const start = front.front, end = (rear ?? front).back;
  rearLiner(batch,rim,floor,half,vehicle.type === 'GT3');
  // The carpet rises at the edges into a scuff plate. Stop at the arch
  // cut, even when the rear door is much wider at window height.
  pad('#20242a',[half*2,.061,end-start],[0,floor-.031,(end+start)/2]);
  if (rear) {
    const depth = Math.min(.35,rear.back-rear.front);
    pad(shadow,[half*1.82,cushion-floor,depth],[0,(floor+cushion)/2,end-depth/2],.024);
  }
  for (const door of openings) {
    const { sign, front:a, back:b } = door;
    const z = (a+b)/2, span = b-a;
    if (span < .15) continue;
    const edge = sign*(door.width-.104);
    pad(shadow,[.16,.077,span],[edge,floor-.008,z]);
    pad('#727b84',[.083,.012,span*.78],[edge,floor+.033,z],.004);
    for (const dx of [-.018,.018]) pad(leather,[.006,.004,span*.68],[edge+dx,floor+.04,z],0);
  }
  // Front seat shells wrap around the existing animated driver. Side
  // bolsters continue down to the runners, leaving the lap belts visible.
  for (const x of center ? [-center,center] : [0]) {
    const z = head.z, h = head.y-cushion;
    const w = Math.min(.223*scale,half-Math.abs(x)-.016);
    const matLength = clamp(z-start-.33,.15,.45);
    const foot = start+matLength/2+.025;
    pad(shadow,[2*w,.017,matLength],[x,floor+.007,foot],.005);
    for (let i=-2; i<=2; i++) pad('#393f46',[w*.064,.009,matLength*.76],[x+i*w*.28,floor+.018,foot],.003);
    // Expose the runners underneath a recessed seat pedestal.
    for (const side of [-1,1]) {
      const rail = x+side*w*.68;
      pad('#69737e',[.036,.023,.44],[rail,floor+.012,z-.09],.006);
      pad(shadow,[.052,.036,.352],[rail,floor+.035,z-.088],.008);
    }
    const baseHeight = cushion-floor-.042;
    pad(shadow,[w*1.5,baseHeight,.345],[x,floor+.042+baseHeight/2,z-.085],.025);
    pad(leather,[2*w,.098,.474],[x,cushion-.035,z-.109],.034,.062);
    pad(suede,[1.32*w,.04,.391],[x,cushion+.007,z-.128],.012,.062);
    pad(suede,[1.33*w,h*.76,.088],[x,cushion+h*.39,z+.062],.028,.185);
    for (const row of [-.18,-.06,.06,.18]) {
      pad(leather,[1.18*w,.007,.006],[x,cushion+h*(.39+row),z+.018+row*h*Math.tan(.185)],0,.185);
    }
    if (center) {
      const buckle = x-Math.sign(x)*w*1.09;
      pad(shadow,[.036,.078,.055],[buckle,cushion+.033,z-.033],.008,.15);
      pad('#d0392b',[.024,.012,.036],[buckle,cushion+.072,z-.027],.003,.15);
    }
    for (const side of [-1,1]) {
      const wing = x+side*w*.855;
      // A bucket wraps the hips, narrows at the waist and flares at the shoulder.
      const contour = [[-.03,.78,.012,.018,-.019],[.045,.83,.18,.087,-.032],
        [.23,.88,.23,.117,-.042],[.47,.84,.19,.097,-.004],[.65,.93,.24,.107,.024],
        [.73,.94,.19,.09,.045],[.81,.66,.13,.068,.079],[.83,.61,.01,.01,.094]];
      function bolster(row: number, angle: number): Point {
        const [lift,offset,width,depth,rake] = contour[row];
        return [x+side*w*(offset+width*Math.cos(angle)),cushion+lift*h,z+rake+depth*Math.sin(angle)];
      }
      add(vehicleSurface(contour.length-1,10,(u,v) => bolster(Math.round(u*(contour.length-1)),v*2*Math.PI),side<0),leather);
      pad(leather,[w*.374,.092,.412],[wing,cushion+.006,z-.13],.026,.081);
      add(tube(contour.slice(1,-1).map((_,i) => bolster(i+1,-.4*Math.PI)),.005,14),accent);
    }
    if (rear) {
      const depth = Math.min(.46,rear.back-rear.front+.12);
      pad(leather,[w*2,.134,depth],[x,cushion-.041,rear.back+.12-depth/2],.039);
      pad(suede,[w*1.87,.35,.134],[x,cushion+.151,rear.back+.088],.04,.16);
    }
  }
  if (center) {
    const top = cushion+.09;
    pad(shadow,[.207,top-floor,head.z-start+.15],[0,(top+floor)/2,(start+head.z+.15)/2],.027);
    pad(leather,[.192,.066,.29],[0,top+.017,head.z-.014],.022);
    pad('#656e78',[.152,.014,.174],[0,top,head.z-.282],.004);
    add(new THREE.CylinderGeometry(.038,.043,.031,12).translate(0,top+.021,head.z-.27),shadow);
  }
  return batch.finish();
}
