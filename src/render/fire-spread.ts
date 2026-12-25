import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { PRESSURE_RANGE, pressureRadius } from '../simulation/blast';
import { SPREAD_SECONDS, type EngineDamage } from '../simulation/engine-damage';
import { railBounds } from '../simulation/track-collision';
import { vehicleBody } from '../simulation/vehicle-collision';

export function fireFront(vehicle: VehicleDefinition, damage: EngineDamage) {
  const {nose,tail,halfWidth} = railBounds(vehicle);
  const height = vehicleBody(vehicle).height;
  const sites = damage.sites.filter(s => s.level === 3);
  const end = Math.sign(sites[0].z);
  const near = end < 0 ? -nose : tail, far = end < 0 ? tail : -nose;
  const front: {x:number;y:number;z:number;start:number;size:number;detail:boolean}[] = [];
  // Stagger arrival by distance from each breach. Normalise longitudinal
  // travel so the fire can traverse a long van as well as a small coupe.
  function add(x: number, y: number, z: number, size: number, zone?: 'bay' | 'detail') {
    let start = Infinity;
    for (const s of sites) {
      const distance = Math.hypot((x-s.x)/halfWidth*.3,(z-s.z)/(nose+tail));
      const ignition = zone === 'bay' || !damage.critical ? s.hit.time : Math.max(s.hit.time,damage.critical.at-SPREAD_SECONDS);
      start = Math.min(start,ignition + .32 + distance*SPREAD_SECONDS);
    }
    front.push({x,y,z,start,size,detail:zone === 'detail'});
  }
  for (const sign of [-1,1]) {
    add(sign*halfWidth*.78,sites[0].y*.94,near*.61,.83,'bay');
    if (!damage.critical) continue;
    add(sign*halfWidth*.82,height*.67,near*.24,1.03);
    add(sign*halfWidth*.85,height*.63,far*.33,.94,'detail');
    add(sign*halfWidth*.6,height*.54,far*.73,.82);
  }
  if (damage.critical) add(0,height*.93,0,1.3);
  return front;
}

const MAX_BURSTS = 6;
export class Fireballs {
  private readonly ages = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BURSTS),1);
  private readonly bursts: {time:number;point:THREE.Vector3}[] = [];
  private readonly pose = new THREE.Object3D();
  private readonly seen = new WeakSet<object>();
  readonly mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute float age;
      varying vec2 st;
      varying float t;
      void main() {
        st = uv*2.-1.;
        t = age;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float t;
      void main() {
        vec2 p = st;
        float r = length(p);
        float folds = sin(p.x*18.+t*9.)*cos(p.y*16.-t*12.)
                    + .48*sin(39.*p.y+12.*p.x-t*14.)*sin(31.*p.x);
        float edge = r + .125*folds + t*.24;
        float heat = 1.-smoothstep(.0,.78,edge + t*.32);
        vec3 color = mix(vec3(.82,.044,.002),vec3(1.,.51,.02),heat);
        color = mix(color,vec3(1.,.98,.74),smoothstep(.52,.93,heat+max(0.,.45-2.*t)));
        float alpha = 1.-smoothstep(.45,.77,edge);
        gl_FragColor = vec4(color,alpha*(1.-smoothstep(.34,1.,t)));
        #include <colorspace_fragment>
      }`,
  }),MAX_BURSTS);

  // A translucent rim in world space intersects the road and nearby cars
  // at the same radius used for damage. Only the hot core rises.
  private readonly strengths = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BURSTS),1);
  readonly wave = new THREE.InstancedMesh(new THREE.SphereGeometry(1,32,16),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute float strength;
      varying float fade;
      varying vec3 eye, n;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.);
        eye = -p.xyz;
        n = normalMatrix * normal;
        fade = strength;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader:`
      varying float fade;
      varying vec3 eye, n;
      void main() {
        float rim = 1.-smoothstep(0.,.36,abs(dot(normalize(n),normalize(eye))));
        gl_FragColor = vec4(1.,.79,.5,fade*rim*rim*.48);
        #include <colorspace_fragment>
      }`,
  }),MAX_BURSTS);

  constructor() {
    this.wave.name = 'blast-pressure';
    this.wave.geometry.setAttribute('strength',this.strengths);
    this.wave.renderOrder = 2;
    this.mesh.name = 'engine-explosion';
    this.mesh.geometry.setAttribute('age',this.ages);
    this.mesh.renderOrder = 3;
  }

  reset() {
    this.bursts.length = this.mesh.count = this.wave.count = 0;
  }

  ignite(blast: NonNullable<EngineDamage['blast']>, point: THREE.Vector3, time: number, reduced: boolean) {
    if (this.seen.has(blast)) return false;
    this.seen.add(blast);
    if (reduced || time-blast.time > .3) return false;
    if (this.bursts.length >= MAX_BURSTS) this.bursts.shift();
    this.bursts.push({time:blast.time,point:point.clone()});
    return true;
  }

  draw(time: number, scale: number, facing: THREE.Quaternion) {
    this.mesh.count = this.wave.count = 0;
    for (let i=this.bursts.length-1;i>=0;i--) {
      const burst = this.bursts[i], t = (time-burst.time)/.82;
      if (t >= 1) { this.bursts.splice(i,1); continue; }
      this.pose.position.copy(burst.point);
      const radius = pressureRadius(time-burst.time);
      if (radius < PRESSURE_RANGE) {
        this.pose.quaternion.identity();
        this.pose.scale.setScalar(radius*scale);
        this.pose.updateMatrix();
        this.strengths.setX(this.wave.count,1-radius/PRESSURE_RANGE);
        this.wave.setMatrixAt(this.wave.count++,this.pose.matrix);
      }
      this.pose.position.y += t*t*1.9*scale;
      this.pose.quaternion.copy(facing);
      this.pose.scale.setScalar((1.25+6.8*(1-(1-t)**4))*scale);
      this.pose.updateMatrix();
      this.ages.setX(this.mesh.count,t);
      this.mesh.setMatrixAt(this.mesh.count++,this.pose.matrix);
    }
    if (this.mesh.count) this.ages.needsUpdate = true;
    if (this.wave.count) this.strengths.needsUpdate = true;
  }
}

/** Use only during scene drawing. Rims, paints and lenses can be shared
 * across cars, and panel cutting needs the original materials next frame. */
export class BurnFinish {
  private readonly ash = new THREE.MeshStandardMaterial({
    name:'burnt-metal', color:0x272423,roughness:.96,metalness:.18,side:THREE.DoubleSide,
  });
  private readonly original = new Map<THREE.Mesh,THREE.Mesh['material']>();
  private readonly hidden: THREE.Object3D[] = [];

  constructor() {
    this.ash.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 sootPosition;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nsootPosition = position;');
      shader.fragmentShader = 'varying vec3 sootPosition;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>',`
          vec3 p = sootPosition;
          float ash = sin(p.x*21.+p.z*17.)*cos(p.y*31.-p.z*13.);
          ash += .47*sin(dot(p,vec3(65.,92.,37.)))*sin(p.z*125.+p.x*73.);
          diffuseColor.rgb *= .42 + 2.7*smoothstep(.22,1.4,ash);
        `);
    };
  }

  apply(root: THREE.Object3D) {
    root.traverseVisible(node => {
      if (node.name === 'driver' || node.name.startsWith('driver-') || node.name === 'impact-marks'
          || node.name === 'vehicle-number' || node.name === 'nitro-exhaust-flames'
          || (node instanceof THREE.Mesh && node.geometry.hasAttribute('mark'))
          || node instanceof THREE.Sprite || node instanceof THREE.Light) {
        node.visible = false;
        this.hidden.push(node);
      } else if (node instanceof THREE.Mesh && node.layers.mask && !node.name.endsWith('-shadow')
          && node.material !== this.ash) {
        this.original.set(node,node.material);
        node.material = this.ash;
      }
    });
  }

  restore() {
    for (const [mesh,material] of this.original) mesh.material = material;
    this.original.clear();
    for (const node of this.hidden) node.visible = true;
    this.hidden.length = 0;
  }

  dispose() {
    this.restore();
    this.ash.dispose();
  }
}
