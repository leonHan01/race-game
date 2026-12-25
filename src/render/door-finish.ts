import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { doorCurves } from './door-curves';
import { doorFrame, hasDoors } from './door-frame';
import { liftDoorGuides } from './door-guides';
import { mergeVehicleGeometry, wheelProfile } from './vehicle-geometry';

// Some skins are made up of adjoining paint, carbon or dazzle panels.
const otherSkins: Record<string,string[]> = {
  one1: ['Graphite'], veneno: ['Recess','Graphite'],
  countach: ['Graphite'],
  broncor: ['Baja carbon','Beadlock red','Race white','Dazzle graphite','Dazzle grey','Dazzle silver'],
};
export function isDoorInsert(id: string, material: string) {
  return otherSkins[id]?.includes(material) ?? false;
}

export type DoorProfile = ReturnType<typeof doorProfile>;
const skins = new WeakMap<THREE.Object3D, {contact:{value:number}; shape?:DoorProfile}>();
export function fittedDoorProfile(body: THREE.Object3D) {
  return skins.get(body)?.shape;
}

export function setDoorOpening(body: THREE.Object3D, amount: number) {
  // The exposed hem and actual opening take over from the contact shadow.
  const weight = skins.get(body)?.contact;
  if (weight) weight.value = 1-THREE.MathUtils.smoothstep(amount,0,.08);
}

// Raptor has an open tubular gate. Fit split collars to the two ends
// of the intrusion bar, inside the hinged part of the cage.
function gateCollars(body: THREE.Object3D) {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1,1]) {
    const bar = [
      new THREE.Vector3(s*.694*.936,.656,-.635), new THREE.Vector3(s*.721,.487,-.086),
      new THREE.Vector3(s*.712,.598,.349), new THREE.Vector3(s*.694,.759,.614),
    ];
    for (const i of [0,2]) {
      const centre = bar[i].clone().lerp(bar[i+1],i===0 ? .29 : .28);
      const axis = bar[i+1].clone().sub(bar[i]).normalize();
      const collar = wheelProfile([
        [-.038,.029,'#202327'],[-.038,.038,'#66747e'],[-.034,.041,'#a6b2b8'],
        [-.006,.041,'#596571'],[-.003,.037,'#12171a'],[.003,.037,'#101316'],
        [.006,.041,'#b8995d'],[.034,.041,'#95743c'],[.038,.038,'#524126'],[.038,.029,'#151b22'],
      ],10);
      collar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),axis));
      parts.push(collar.translate(centre.x,centre.y,centre.z));
    }
  }
  const mesh = new THREE.Mesh(mergeVehicleGeometry(parts,'solid'),
    new THREE.MeshStandardMaterial({vertexColors:true,metalness:.65,roughness:.39}));
  mesh.name = 'gate-collars';
  body.add(mesh);
}

// Each jamb stores the longitudinal positions at the sill and belt,
// the bow at half-height, and the height where it meets the window.
function doorProfile(vehicle: VehicleDefinition, body: THREE.Object3D, belt?: number) {
  const id = vehicle.edition ?? vehicle.id;
  const rails = belt === undefined && !body.userData.sartheGT3 && !body.userData.ccRoad && body.userData.source !== 'SartheAtlas M4 LMGT3 Evo' ? liftDoorGuides(body,id) : undefined;
  const frame = doorFrame(vehicle,rails || belt !== undefined ? [] : body.children);
  const trail = vehicle.suspension;
  const cage = trail && vehicle.body==='raid';
  const {width,posts,clearance} = frame;
  // The unused centre joint sits beyond either end of a two-door body.
  const post = posts?.[0] ?? 10;
  let sill = rails?.sill ?? frame.sill;
  const height = belt ?? (frame.side.isEmpty() ? frame.top : frame.side.min.y);
  const front = rails ? rails.front : new THREE.Vector4(frame.front,frame.front,-.024,height);
  const end = posts?.[1] ?? frame.back;
  const back = rails ? rails.back : new THREE.Vector4(Math.min(end,clearance),end,.024,height);
  if (belt !== undefined) {
    const van = vehicle.body==='van', hatch = vehicle.body==='hatch';
    const utility = van || vehicle.body==='suv' || vehicle.body==='truck';
    sill = id==='swift' ? .452 : hatch ? .483 : van ? .489 : .52;
    front.set(-.61,van ? -1.058 : hatch || utility ? -.768 : -.636,-.024,belt-.045);
    back.set(Math.min(end-.04,.57),end,posts ? -.087 : .026,belt-.032);
    if (id==='thunder') front.w -= .049;
  } else if (cage) {
    // Short kick plates and half doors end below the exposed intrusion bars.
    sill = .225;
    front.set(-.416,-.552,0,.62);
    back.set(.442,.46,0,.627);
    if (id==='gecko' || id==='fennec' || id==='viper' || id==='wildcat') {
      sill = frame.sill;
      const [toe,latch,brow] = {
        gecko: [-.547,.204,.579], fennec: [-.489,-.207,.643],
        viper: [-.549,.163,.638], wildcat: [-.73,.108,.927],
      }[id];
      front.set(toe,frame.front,0,brow);
      back.set(latch,frame.back,0,frame.top);
    } else if (id==='cobra') {
      sill = frame.sill;
      front.set(-.69,frame.front,0,frame.top);
      back.set(.407,frame.back,0,frame.top);
    } else if (id==='scorpion') {
      sill = frame.sill;
      front.set(-.845,frame.front,.067,frame.top);
      back.set(-.125,frame.back,0,frame.top);
    } else if (id==='lynx') {
      sill = .319;
      front.set(-.29,-.61,0,.59);
      back.set(.19,.491,0,.627);
    } else if (id==='behemoth') {
      sill = .29;
      front.set(-.42,-.47,0,.539);
      back.set(.36,.438,0,.59);
    } else if (id==='mantis') {
      sill = .31;
      front.set(-.39,-.417,0,.406);
      back.set(.025,.392,0,.441);
    }
  } else if (trail && posts) {
    // On the hardtops the original rear sweep stops at the wheel flare.
    back.x = Math.min(back.x,clearance);
    back.z = Math.min(back.z,-.045);
  } else if (id==='r8') {
    sill += .041;
    front.set(-.81,-.834,-.01,front.w);
    back.set(.164,.387,-.012,back.w);
  } else if (id==='nsx90') {
    // Leave the intake lip on the fixed rear quarter.
    back.x = .438;
  } else if (id==='countach') {
    back.set(.302,.216,0,back.w);
  } else if (id==='veneno') {
    back.set(.085,.225,0,back.w);
  } else if (id==='broncor') {
    sill = .335;
    front.set(-.589,-.72,0,.99);
    back.set(.302,.36,0,.99);
  } else if (['amgone','turbo930','vulcan','zproto'].includes(id)) {
    sill += .075;
  }
  // Width is measured in metres on the finished side, independently of UVs.
  const gap = trail ? .0037 : belt !== undefined ? .0031 : .00265;
  // The waist of these bodies tucks well inside the arch-to-arch width.
  const narrow = id === 'fvision75';
  return { front, back, limits: new THREE.Vector4(sill,post,width*(narrow ? .635 : .71),gap),
    ...doorCurves(vehicle,front,back,sill,post) };
}

// Evaluate the pressed sheet in body space. Both the fixed chassis and
// hinged paint retain the original positions even as the door swings out.
const declarations = /* glsl */ `
  varying vec4 vDoorSkin;
  uniform vec4 doorFront, doorBack, doorLimits;
  uniform vec4 doorCurve[12], doorCorners;
  uniform float doorClosed;
  // Signed distance across the jamb, corrected for its local rake.
  float jambDistance(int base, float top, float rise) {
    float h = max(.05,top-doorLimits.x-rise);
    float t = clamp((top-vDoorSkin.y)/h,0.,1.);
    int band = t<.2 ? 0 : t<.5 ? 1 : t<.8 ? 2 : 3;
    float start = band==0 ? 0. : band==1 ? .2 : band==2 ? .5 : .8;
    float rate = band==0 || band==3 ? 5. : 1./.3;
    float u = (t-start)*rate;
    vec4 c = doorCurve[base+band];
    float z = c.x+u*(c.y+u*(c.z+u*c.w));
    float slope = (c.y+u*(2.*c.z+3.*u*c.w))*rate/h;
    return (vDoorSkin.z-z)*inversesqrt(1.+slope*slope);
  }
`;

const profile = /* glsl */ `
  float dyDoor = vDoorSkin.y-doorLimits.x-doorCorners.x*smoothstep(doorFront.x,doorBack.x,vDoorSkin.z);
  float hingeDoor = jambDistance(0,doorFront.w,0.);
  float latchDoor = -jambDistance(4,doorBack.w,doorCorners.x);
  float spanDoor = clamp((vDoorSkin.z-doorFront.y)/max(.05,doorBack.y-doorFront.y),0.,1.);
  float beltDoor = mix(doorFront.w,doorBack.w,spanDoor);
  float onDoor = smoothstep(doorLimits.z-.045,doorLimits.z,abs(vDoorSkin.x))
    * smoothstep(.26,.68,vDoorSkin.w) * (1.-smoothstep(beltDoor-.009,beltDoor+.006,vDoorSkin.y));

  float edgeDoor = min(hingeDoor,latchDoor);
  float filletDoor = hingeDoor<latchDoor ? doorCorners.y : doorCorners.z;
  float cornerDoor = max(filletDoor-abs(edgeDoor-dyDoor),0.);
  float outerDoor = min(edgeDoor,dyDoor)-cornerDoor*cornerDoor/(4.*filletDoor);
  float centreDoor = doorLimits.y>5. ? 10. : jambDistance(8,doorCorners.w,
    doorCorners.x*smoothstep(doorFront.y,doorBack.y,doorLimits.y));
  bool usePost = dyDoor>0. && abs(centreDoor)<abs(outerDoor);
  float sdDoor = usePost ? centreDoor : outerDoor;
  vec2 outerSlope = vec2(dFdx(outerDoor),dFdy(outerDoor));
  vec2 postSlope = vec2(dFdx(centreDoor),dFdy(centreDoor));
  vec2 jointSlope = usePost ? postSlope : outerSlope;
  float distDoor = abs(sdDoor);
  float gapDoor = doorLimits.w;
  float pixelDoor = max(.00015,.5*dot(abs(jointSlope),vec2(1.)));
  onDoor *= doorClosed;
  float sealDoor = onDoor * (1.-smoothstep(gapDoor-pixelDoor,gapDoor+pixelDoor,distDoor))
    * min(1.,gapDoor/pixelDoor);
  float occlusionDoor = onDoor * (1.-smoothstep(gapDoor,gapDoor+.006,distDoor));
  diffuseColor.rgb *= 1.-.38*occlusionDoor;
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.006,.008,.011),sealDoor);
  roughnessFactor = mix(roughnessFactor,.86,sealDoor);
  metalnessFactor *= 1.-sealDoor;
`;

const relief = /* glsl */ `
  // The steep inner return rolls out into a much broader, shallow stamp.
  // Convert its slope to a tangent in view space for moving reflections.
  vec3 doorDx = dFdx(-vViewPosition), doorDy = dFdy(-vViewPosition);
  vec3 doorU = cross(doorDy,normal), doorV = cross(normal,doorDx);
  // A shallow swage rises toward the latch and dies into each jamb.
  float creaseY = dyDoor/max(.1,beltDoor-doorLimits.x)-.105*spanDoor;
  float swage = .0045*smoothstep(.06,.23,creaseY)*(1.-smoothstep(.23,.54,creaseY))
    * smoothstep(.02,.24,outerDoor);
  vec2 swageSlope = vec2(dFdx(swage),dFdy(swage));
  float lipDoor = smoothstep(.0008,gapDoor+.0008,distDoor)
    * (1.-smoothstep(gapDoor+.0008,gapDoor+.006,distDoor));
  float pressDoor = smoothstep(.004,.013,distDoor) * (1.-smoothstep(.013,.042,distDoor));
  float slopeDoor = sign(sdDoor)*onDoor*(.68*lipDoor+.078*pressDoor)
    * (1.-smoothstep(.002,.012,pixelDoor));
  vec2 slopeUV = jointSlope*slopeDoor - onDoor*swageSlope;
  float detDoor = dot(doorDx,doorU);
  vec3 foldDoor = (doorU*slopeUV.x+doorV*slopeUV.y)*(sign(detDoor)/max(abs(detDoor),1.e-10));
  normal = normalize(normal-foldDoor);
  #ifdef USE_CLEARCOAT
    clearcoatNormal = normalize(clearcoatNormal-foldDoor);
  #endif
`;

export function finishDoors(body: THREE.Object3D, vehicle: VehicleDefinition, belt?: number): DoorProfile | undefined {
  if (!hasDoors(vehicle)) return;
  // Opening a door must reuse the measured guides. The original GLB sweeps
  // have already been removed and procedural bodies only supply the belt once.
  const existing = skins.get(body);
  if (existing) return existing.shape;
  const id = vehicle.edition ?? vehicle.id;
  const contact = {value:1};
  if (id==='raptor') {
    skins.set(body,{contact});
    gateCollars(body);
    return;
  }
  const surfaces = new Set<THREE.MeshStandardMaterial>();
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh) || !(mesh.material instanceof THREE.MeshStandardMaterial)) continue;
    if (mesh.name==='vehicle-paint' || mesh.material.name==='Paint_'+id ||
        isDoorInsert(id,mesh.material.name)) surfaces.add(mesh.material);
  }
  if (!surfaces.size) return;
  const shape = doorProfile(vehicle,body,belt);
  skins.set(body,{contact,shape});
  // The imported shells include physical panel gaps. Keep the opening guides
  // without stamping a second door outline over its existing seams.
  if (!body.userData.sartheGT3 && !body.userData.ccRoad && body.userData.source !== 'SartheAtlas M4 LMGT3 Evo') {
    for (const material of surfaces) stamp(material,shape,contact);
  }
  return shape;
}

function stamp(material: THREE.MeshStandardMaterial, {front,back,limits,curves,corners}: ReturnType<typeof doorProfile>,
  contact: {value:number}) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey()+'-pressed-doors-v2';
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = function(shader,renderer) {
    compile.call(this,shader,renderer);
    shader.uniforms.doorClosed = contact;
    shader.uniforms.doorFront = { value: front };
    shader.uniforms.doorBack = { value: back };
    shader.uniforms.doorLimits = { value: limits };
    shader.uniforms.doorCurve = { value: curves };
    shader.uniforms.doorCorners = { value: corners };
    shader.vertexShader = 'varying vec4 vDoorSkin;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vDoorSkin = vec4(position,normal.x*sign(position.x));`);
    shader.fragmentShader = declarations+shader.fragmentShader
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n'+profile)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n'+relief)
      .replace('#include <lights_physical_fragment>', `
        #include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1.-sealDoor;
        #endif`);
  };
}
