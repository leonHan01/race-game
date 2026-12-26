import * as THREE from 'three';
import { markInstances, markPrefix } from './instance-batch';
import type { VehicleDefinition } from '../content/vehicles';
import { BURNOUT_SECONDS, type EngineDamage, type EngineSite } from '../simulation/engine-damage';
import type { Track } from '../simulation/track';
import { BurnFinish, Fireballs, fireFront } from './fire-spread';
import { carGroundOffset } from './road';
import { engineOutlet } from './body-damage';
import { bindDustAtlas, dustAtlas, SMOKE_FLAG } from './dust-atlas';

const PUFFS = 96, SPOTS = 80, OUTLETS = 24, FLAMES = 96;
const up = new THREE.Vector3(0,1,0);
const oil = new THREE.Color(0x201923), coolant = new THREE.Color(0x238c88);

function flames() {
  // A continuous hot core with independently curling tongues and a dim halo.
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, toneMapped:false,
    uniforms:{ time:{value:0} },
    vertexShader: `
      varying vec2 st;
      varying float seed;
      void main() {
        st = uv;
        seed = float(gl_InstanceID) * 3.73;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 st;
      varying float seed;
      void main() {
        float t = time*6. + seed;
        float h = st.y;
        float x = (st.x-.5)*2.;
        float wave = sin(11.*h-t*2.) + .5*sin(23.*h-t*3.3);
        float core = 0.;
        for (int i=0; i<3; i++) {
          float n = float(i)-1.;
          float peak = .84-.24*abs(n)+.1*sin(t*1.4+n*3.);
          float y = h/peak;
          float offset = n*(.32+.1*sin(t+n)) + h*(.16*wave+.11*sin(n+14.*h-t));
          float r = abs(x-offset)/(.32-.09*abs(n));
          core = max(core, 1.-y-r*(.68+.18*sin(t*2.+h*22.+n)));
        }
        float glow = max(0.,1.-length(vec2(x,h*1.25)));
        float alpha = smoothstep(.0,.14,core) + glow*glow*.63;
        vec3 color = mix(vec3(1.,.055,.003),vec3(1.,.56,.019),smoothstep(.08,.56,core));
        color = mix(color,vec3(1.,.96,.54),smoothstep(.49,.83,core));
        gl_FragColor = vec4(color,min(1.,alpha)*smoothstep(0.,.11,h));
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).translate(0,.39,0),material,FLAMES);
}

// A ragged central pool and satellite drops in one planar footprint.
function slicks() {
  const shapes = [[0,0,.47],[.54,.14,.069],[-.23,-.53,.06],[.15,.61,.044],[-.56,.04,.036]]
    .map(([x,y,r]) => {
      const shape = new THREE.Shape();
      for (let i=0;i<24;i++) {
        const a = i*Math.PI/12, d = r*(1 + .13*Math.sin(5*a) + .07*Math.cos(9*a));
        const u = x + d*Math.cos(a), v = y + d*Math.sin(a);
        if (i) shape.lineTo(u,v); else shape.moveTo(u,v);
      }
      shape.closePath();
      return shape;
    });
  return new THREE.InstancedMesh(new THREE.ShapeGeometry(shapes).rotateX(-Math.PI/2),
    new THREE.MeshStandardMaterial({roughness:.22,metalness:.29,polygonOffset:true,
      polygonOffsetFactor:-2,polygonOffsetUnits:-2}),SPOTS);
}

interface Source {
  smoke: number;
  leak: number;
  last?: Spot;
}
interface Spot {
  start: number;
  birth: number;
  point: THREE.Vector3;
  rotation: THREE.Quaternion;
  color: THREE.Color;
  width: number;
  length: number;
}
interface Puff {
  birth: number;
  point: THREE.Vector3;
  velocity: THREE.Vector3;
  level: number;
  angle: number;
}

/** One bounded set of batches for the entire field. Plumes and oil are
 * stored in track coordinates, independent of car motion and camera rebases. */
export class EngineEffects {
  readonly group = new THREE.Group();
  readonly smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1,4,4),
    new THREE.MeshBasicMaterial({map:dustAtlas(),vertexColors:true,transparent:true,depthWrite:false}),PUFFS+OUTLETS);
  readonly fire = flames();
  readonly explosions = new Fireballs();
  readonly finish = new BurnFinish();
  private readonly fronts = new WeakMap<EngineDamage,ReturnType<typeof fireFront>>();
  readonly slick = slicks();
  readonly drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshStandardMaterial({roughness:.21}),OUTLETS);
  private readonly batches = [this.smoke,this.fire,this.slick,this.drops,this.explosions.mesh,this.explosions.wave];
  private readonly colors = new THREE.InstancedBufferAttribute(new Float32Array((PUFFS+OUTLETS)*4),4);
  private readonly cells = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS+OUTLETS),1);
  private readonly ages = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS+OUTLETS),1);
  private readonly pose = new THREE.Object3D();
  private readonly origin = new THREE.Vector3();
  private readonly epicenter = new THREE.Vector3();
  private readonly wind = new THREE.Vector3();
  private readonly direction = new THREE.Quaternion();
  private readonly facing = new THREE.Quaternion();
  private readonly puffs: Puff[] = [];
  private readonly spots: Spot[] = [];
  private sources = new WeakMap<EngineSite,Source>();
  private time = 0;
  private low = false;
  private reduced = false;
  private track!: Track;

  constructor() {
    this.group.name = 'engine-damage';
    this.smoke.name = 'engine-smoke';
    this.fire.name = 'engine-fire';
    this.slick.name = 'engine-spills';
    this.drops.name = 'engine-drops';
    this.smoke.geometry.setAttribute('color',this.colors);
    this.smoke.geometry.setAttribute('dustCell',this.cells);
    this.smoke.geometry.setAttribute('dustAge',this.ages);
    this.smoke.material.onBeforeCompile = bindDustAtlas;
    this.fire.renderOrder = 2;
    for (const batch of this.batches) {
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      batch.frustumCulled = false;
      this.group.add(batch);
    }
    this.reset();
  }

  reset() {
    this.explosions.reset();
    this.finish.restore();
    this.puffs.length = this.spots.length = 0;
    this.sources = new WeakMap();
    this.group.visible = false;
    this.smoke.count = this.fire.count = this.slick.count = this.drops.count = 0;
  }

  dispose() {
    this.reset();
    this.finish.dispose();
    this.group.removeFromParent();
    this.smoke.material.map?.dispose();
    for (const batch of this.batches) {
      batch.geometry.dispose();
      batch.material.dispose();
      batch.dispose();
    }
  }

  begin(track: Track, time: number, camera: THREE.Camera, low: boolean, reduced: boolean, x = 0, z = 0) {
    this.finish.restore();
    if (this.track !== track || time < this.time || this.reduced !== reduced) this.reset();
    this.track = track;
    this.time = time;
    this.low = low;
    this.reduced = reduced;
    this.group.position.set(x,0,z);
    camera.getWorldQuaternion(this.facing);
    this.fire.material.uniforms.time.value = reduced ? 0 : time;
    this.smoke.count = this.fire.count = this.slick.count = this.drops.count = 0;
    for (let i=this.puffs.length-1;i>=0;i--) {
      const puff = this.puffs[i], age = time-puff.birth;
      if (age > 1.55) { this.puffs.splice(i,1); continue; }
      if (age <= 0) continue;
      this.pose.position.copy(puff.point).addScaledVector(puff.velocity,age);
      this.pose.position.y += age*age*.45*track.vehicleScale;
      this.cloud(puff.level,age/1.55,puff.angle);
    }
  }

  private cloud(level: number, t: number, angle: number) {
    const i = this.smoke.count;
    if (i >= PUFFS+OUTLETS) return;
    const size = (.43+.12*level+1.8*t)*this.track.vehicleScale;
    this.pose.quaternion.copy(this.facing);
    this.pose.rotateZ(angle+t*1.8);
    this.pose.scale.set(size,size*1.18,1);
    this.pose.updateMatrix();
    this.smoke.setMatrixAt(i,this.pose.matrix);
    const shade = (level === 1 ? .47 : level === 2 ? .17 : .046) + t*.2;
    this.colors.setXYZW(i,shade,shade,shade*1.04,(.4+.12*level)*(1-t)**2);
    this.cells.setX(i,SMOKE_FLAG + Math.abs(Math.floor(angle))%3);
    this.ages.setX(i,Math.max(.001,t));
    this.smoke.count++;
  }

  emit(root: THREE.Object3D, vehicle: VehicleDefinition, damage: EngineDamage | undefined,
    speed: number, airborne: boolean, distance?: number) {
    if (!damage || !root.visible) return;
    const elapsed = damage.blast ? this.time-damage.blast.time : 0;
    if (damage.blast) {
      this.finish.apply(root);
      if (!damage.burning) return;
    }
    const intensity = Math.min(1,(BURNOUT_SECONDS-elapsed)/4);
    root.getWorldQuaternion(this.direction);
    const scale = this.track.vehicleScale;
    for (const site of damage.sites) {
      let source = this.sources.get(site);
      if (!source) {
        source = {smoke:-Infinity,leak:-Infinity};
        this.sources.set(site,source);
      }
      const p = this.origin.set(site.x,site.y,site.z);
      if (!engineOutlet(root,p,site)) {
        p.y -= vehicle.suspension?.radius ?? 0;
        p.multiplyScalar(scale).applyQuaternion(this.direction).add(this.wind.setFromMatrixPosition(root.matrixWorld));
      }
      p.sub(this.group.position);
      const center = damage.blast?.burst?.center;
      const epicenter = center ? this.epicenter.copy(center) : p;
      if (damage.blast && site === damage.critical?.origin &&
          this.explosions.ignite(damage.blast,epicenter,this.time,this.reduced)) {
        const count = this.low ? 5 : 13;
        for (let i=0;i<count;i++) {
          const angle = i*2.4, speed = 1.5+i%4;
          const velocity = new THREE.Vector3(speed*Math.cos(angle),2+i%5,speed*Math.sin(angle)).multiplyScalar(scale);
          this.puff(epicenter,velocity,3,angle);
        }
      }
      const t = this.reduced ? 0 : this.time;
      const angle = t*2.7 + site.x*7;
      this.pose.position.copy(p);
      const smoke = intensity < .35 ? 1 : site.level;
      this.cloud(smoke,0,site.x*7+Math.sin(angle)*.15);
      const interval = THREE.MathUtils.clamp(1.25*scale/Math.max(1,Math.abs(speed)),
        this.low ? .065 : .028,this.low ? .16 : .095);
      if (!this.reduced && t-source.smoke >= interval) {
        source.smoke = t;
        const velocity = new THREE.Vector3(.34*Math.cos(angle),1.1+.23*site.level,.24*Math.sin(angle)).multiplyScalar(scale);
        velocity.add(this.wind.set(0,0,-speed*.58).applyQuaternion(this.direction));
        this.puff(p,velocity,smoke,angle);
      }
      if (site.level === 3) this.flame(speed,intensity,angle);
      if (!damage.blast && site.level >= 2 && !airborne) this.leak(source,damage.electric,speed,distance);
    }
    if (!damage.burning) return;
    let front = this.fronts.get(damage);
    if (!front) this.fronts.set(damage,front = fireFront(vehicle,damage));
    for (const point of front) {
      const age = this.time-point.start;
      if (age <= 0 || (this.low && point.detail)) continue;
      this.origin.set(point.x,point.y-(vehicle.suspension?.radius ?? 0),point.z)
        .multiplyScalar(scale).applyQuaternion(this.direction)
        .add(this.wind.setFromMatrixPosition(root.matrixWorld)).sub(this.group.position);
      const growth = THREE.MathUtils.smoothstep(age,0,1.15);
      this.flame(speed,point.size*growth*intensity,this.reduced ? 0 : age*2.7+point.x);
    }
  }

  private puff(p: THREE.Vector3, velocity: THREE.Vector3, level: number, angle: number) {
    if (this.puffs.length >= PUFFS) this.puffs.shift();
    this.puffs.push({point:p.clone(),birth:this.time,velocity,level,angle});
  }

  private flame(speed: number, size: number, angle: number) {
    if (this.fire.count >= FLAMES || size < .01) return;
    const scale = this.track.vehicleScale*size;
    this.pose.position.copy(this.origin);
    this.pose.quaternion.copy(this.facing);
    this.pose.scale.set(1.15*scale,(1.52+.15*Math.sin(angle*6))*scale,1);
    this.pose.updateMatrix();
    // Shear the upper edge downwind, leaving the root in the breach.
    const wind = this.wind.set(0,0,THREE.MathUtils.clamp(speed*.027,-.6,1.4)*scale).applyQuaternion(this.direction);
    const m = this.pose.matrix.elements;
    m[4] += wind.x; m[6] += wind.z;
    this.fire.setMatrixAt(this.fire.count++,this.pose.matrix);
  }

  private leak(source: Source, electric: boolean, speed: number, distance?: number) {
    const p = this.origin, scale = this.track.vehicleScale, tint = electric ? coolant : oil;
    const interval = this.low ? .23 : .13;
    if (this.time-source.leak >= interval) {
      source.leak = this.time;
      const last = source.last;
      if (last && Math.hypot(p.x-last.point.x,p.z-last.point.z) < .26*scale && this.spots.includes(last)) {
        last.birth = this.time;
      } else {
        const ground = (x: number, z: number) => this.track.surfaceHeight(x,z,distance);
        const y = ground(p.x,p.z), step = .15*scale;
        const normal = new THREE.Vector3(y-ground(p.x+step,p.z),step,y-ground(p.x,p.z+step)).normalize();
        const rotation = new THREE.Quaternion().setFromUnitVectors(up,normal);
        rotation.multiply(new THREE.Quaternion().setFromAxisAngle(up,this.directionAngle()));
        const stretch = Math.min(.88,Math.abs(speed)*.032);
        const spot = {point:new THREE.Vector3(p.x,y+carGroundOffset(this.track)+.012,p.z),rotation,start:this.time,birth:this.time,
          color:tint,width:(.28-stretch*.14)*scale,length:(.34+stretch)*scale};
        if (this.spots.length >= SPOTS) this.spots.shift();
        this.spots.push(spot);
        source.last = spot;
      }
    }
    if (this.reduced || this.drops.count >= OUTLETS) return;
    const f = (this.time-source.leak)/interval;
    this.pose.position.copy(p);
    this.pose.position.y -= (.37+.43*f*f)*scale;
    this.pose.scale.set(.027,.067,.027).multiplyScalar(scale);
    this.pose.quaternion.identity();
    this.pose.updateMatrix();
    this.drops.setColorAt(this.drops.count,tint);
    this.drops.setMatrixAt(this.drops.count++,this.pose.matrix);
  }

  private directionAngle() {
    this.wind.set(0,0,1).applyQuaternion(this.direction);
    return Math.atan2(this.wind.x,this.wind.z);
  }

  end() {
    this.explosions.draw(this.time,this.track.vehicleScale,this.facing);
    for (let i=this.spots.length-1;i>=0;i--) {
      const spot = this.spots[i], age = this.time-spot.birth;
      if (age >= 12) { this.spots.splice(i,1); continue; }
      const size = (1 + Math.min(1.6,(spot.birth-spot.start)*.55))*Math.min(1,(12-age)/3);
      this.pose.position.copy(spot.point);
      this.pose.quaternion.copy(spot.rotation);
      this.pose.scale.set(spot.width*size,1,spot.length*size);
      this.pose.updateMatrix();
      this.slick.setColorAt(this.slick.count,spot.color);
      this.slick.setMatrixAt(this.slick.count++,this.pose.matrix);
    }
    markPrefix(this.colors, this.smoke.count);
    markPrefix(this.cells, this.smoke.count);
    markPrefix(this.ages, this.smoke.count);
    this.group.visible = false;
    for (const batch of this.batches) {
      batch.visible = batch.count > 0;
      if (!batch.visible) continue;
      this.group.visible = true;
      markInstances(batch);
    }
  }
}
