import * as THREE from 'three';
import { marshSurface } from '../simulation/free-roam';
import { BLOCK_COUNT, marshBoulders, type Boulder, type RockBreaks, type RockPile } from '../simulation/rock-breaks';
import { graniteMesh } from './granite-pass';
import { commitInstances } from './instance-batch';

// Keep the original order for restores. Never leave a zero-scale instance
// in the shader's normal transform. Tile recycling creates a new mask.
export function destructible(mesh: THREE.InstancedMesh, sources: Pick<Boulder, 'x' | 'z'>[]) {
  let original: THREE.TypedArray | undefined, tints: THREE.TypedArray | undefined;
  return (field?: RockBreaks) => {
    if (!original && !sources.some(o => field?.broken(o))) return;
    const matrices = mesh.instanceMatrix.array;
    const colors = mesh.instanceColor?.array;
    original ??= matrices.slice(0, sources.length * 16);
    if (colors) tints ??= colors.slice(0, sources.length * 3);
    let n = 0;
    for (let i = 0; i < sources.length; i++) {
      if (field?.broken(sources[i])) continue;
      matrices.set(original.subarray(i*16, i*16+16), n*16);
      if (colors && tints) colors.set(tints.subarray(i*3, i*3+3), n*3);
      n++;
    }
    commitInstances(mesh, n);
  };
}

function fracturedStone() {
  // Cut an uneven rim and a chipped bevel around the load-bearing crown.
  // Each ring follows the tyre profile, leaving material below the slope.
  const xyz = [0,1,0], rgb = [.95,.93,.88], triangles: number[] = [];
  const rim = [[-1,.16],[-.73,-.57],[-.13,-.94],[.79,-.71],[.97,-.35],[.87,.63],[.18,.96],[-.79,.61]];
  const sides = rim.length;
  for (const [j,r] of [.53,.81,1,.91].entries()) {
    rim.forEach(([x,z],i) => {
      const chip = Math.sin(i*7.94 + j*.56);
      const y = [.83 + .09*x, .58 + .13*z, .07, -.86][j] + .09*chip;
      xyz.push(x*r+.085*y,y,z*r-.07*y);
      const light = .61 + .34*y + .08*chip;
      rgb.push(light,light*.97,light*.91);
      const a = 1 + j*sides + i, b = 1 + j*sides + (i+1)%sides;
      if (j === 0) triangles.push(0,b,a);
      else triangles.push(a-sides,b-sides,a, a,b-sides,b);
    });
  }
  // Flying chips tumble far enough to expose the underside.
  const first = 1 + 3*sides;
  for (let i = 1; i < sides-1; i++) triangles.push(first,first+i,first+i+1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb,3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

export function rockDebris(root: THREE.Object3D, marsh: boolean) {
  const stone = new THREE.MeshLambertMaterial({ name:'bedrock', vertexColors:true });
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  let mask: ReturnType<typeof destructible> | undefined;
  if (marsh) {
    const outcrops = new THREE.InstancedMesh(graniteMesh('tor'), stone, marshBoulders.length);
    outcrops.name = 'marsh-boulders';
    marshBoulders.forEach(({x,z,radius,height},i) => {
      matrix.makeScale(radius,height,radius).setPosition(x,marshSurface(x,z),z);
      outcrops.setMatrixAt(i,matrix);
      outcrops.setColorAt(i,tint.set(i%2 ? '#847766' : '#776f64'));
    });
    root.add(outcrops);
    mask = destructible(outcrops, marshBoulders);
  }
  // A 96 m square spans at most 9x9 wilderness cells plus the pass course.
  const g = fracturedStone();
  const settled = new THREE.InstancedMesh(g,stone,128*BLOCK_COUNT);
  const airborne = new THREE.InstancedMesh(g,stone,64);
  settled.name = 'rock-rubble';
  airborne.name = 'rock-splinters';
  settled.count = airborne.count = 0;
  settled.visible = airborne.visible = false;
  airborne.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(settled,airborne);
  const recent: RockPile[] = [], pose = new THREE.Object3D();
  const palette = ['#726b63','#938573','#665d52','#a39c8c','#7e715f'];
  for (let i = 0; i < airborne.instanceMatrix.count; i++) airborne.setColorAt(i,tint.set(palette[i%palette.length]));
  let last: RockBreaks | undefined, version = -1, cx = NaN, cz = NaN;
  return (x: number, z: number, low: boolean, field?: RockBreaks) => {
    const changed = field !== last || (field?.version ?? -1) !== version;
    if (changed) {
      last = field;
      version = field?.version ?? -1;
      mask?.(field);
    }
    const u = Math.round(x/16)*16, v = Math.round(z/16)*16;
    if (changed || u !== cx || v !== cz) {
      cx = u; cz = v;
      recent.length = 0;
      settled.position.set(cx,0,cz);
      airborne.position.copy(settled.position);
      let n = 0;
      if (field) for (const pile of field.piles.values()) {
        if (Math.abs(pile.x-cx)>48 || Math.abs(pile.z-cz)>48) continue;
        if (field.time-pile.time < .74) recent.push(pile);
        for (const o of pile.blocks) {
          matrix.set(o.c*o.half,0,-o.s*o.width,o.x-cx,
            o.grade*o.half,o.height,0,o.base, o.s*o.half,0,o.c*o.width,o.z-cz, 0,0,0,1);
          settled.setMatrixAt(n,matrix);
          settled.setColorAt(n,tint.set(palette[n%palette.length]));
          n++;
        }
      }
      settled.visible = n > 0;
      commitInstances(settled, n);
    }
    // Small chips arc out from the impact and fall into the fixed load-bearing pieces.
    let n = 0;
    for (let j = recent.length-1; j >= 0; j--) {
      const pile = recent[j], age = field!.time - pile.time;
      if (age >= .74) { recent.splice(j,1); continue; }
      for (let i = 0; i < (low ? 6 : 16) && n < 64; i++) {
        const t = age/(.44 + .06*(i%6));
        if (t >= 1) continue;
        const target = pile.blocks[1 + i*7%16];
        const arc = 4*t*(1-t), kick = arc*Math.min(.81,pile.impact*.06);
        const side = arc*Math.sin(i*4.76)*(.38+kick);
        pose.position.set(THREE.MathUtils.lerp(pile.x,target.x,t)-cx-kick*Math.sin(pile.direction)+side*Math.cos(pile.direction),
          THREE.MathUtils.lerp(pile.blocks[0].base + .47*pile.height,target.base,t) + arc*(.12+.134*(i%5)) + kick*(.55+.23*(i%4)),
          THREE.MathUtils.lerp(pile.z,target.z,t)-cz-kick*Math.cos(pile.direction)-side*Math.sin(pile.direction));
        pose.rotation.set(i+7*t,13*t,i-8*t);
        const size = (.07+.026*(i%5))*Math.min(1,4*(1-t));
        pose.scale.set(size,size*.68,size*1.22);
        pose.updateMatrix();
        airborne.setMatrixAt(n++,pose.matrix);
      }
    }
    airborne.visible = n > 0;
    commitInstances(airborne, n, false);
    return changed;
  };
}
