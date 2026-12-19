import fragments from './generated/rock-fragments.json';
import type { LooseStone } from '../simulation/loose-stone';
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
  // Each shape gets one instanced draw. Even a full 96 m window can
  // contain only 9x9 wilderness cells plus the pass obstacles.
  const palette = ['#71685c','#928370','#5e584e','#a19788','#837565','#645c52'];
  const batches = fragments.map(model => {
    const g = new THREE.BufferGeometry();
    g.name = 'granite-' + model.name;
    g.setAttribute('position',new THREE.Float32BufferAttribute(model.p.map(v => v*.001),3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(model.c.map(v => v*.01),3));
    g.setIndex(model.i);
    g.computeVertexNormals();
    const mesh = new THREE.InstancedMesh(g,stone,128*Math.ceil(BLOCK_COUNT/fragments.length));
    mesh.name = 'rock-rubble';
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
    return {mesh, blocks:[] as LooseStone[], revisions:[] as number[]};
  });
  const airborne = new THREE.InstancedMesh(batches[3].mesh.geometry,stone,64);
  airborne.name = 'rock-splinters';
  airborne.count = 0;
  airborne.visible = false;
  airborne.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(airborne);
  const recent: RockPile[] = [], pose = new THREE.Object3D();
  for (let i = 0; i < airborne.instanceMatrix.count; i++) airborne.setColorAt(i,tint.set(palette[i%palette.length]));
  let last: RockBreaks | undefined, version = -1, motion = -1, cx = NaN, cz = NaN;
  return (x: number, z: number, low: boolean, field?: RockBreaks) => {
    const changed = field !== last || (field?.version ?? -1) !== version;
    if (changed) {
      last = field;
      version = field?.version ?? -1;
      mask?.(field);
    }
    const u = Math.round(x/16)*16, v = Math.round(z/16)*16;
    const rebuild = changed || u !== cx || v !== cz;
    if (rebuild) {
      cx = u; cz = v;
      recent.length = 0;
      airborne.position.set(cx,0,cz);
      for (const {mesh,blocks} of batches) {
        mesh.position.copy(airborne.position);
        blocks.length = 0;
      }
      if (field) for (const pile of field.piles.values()) {
        const nearby = Math.abs(pile.x-cx)<=48 && Math.abs(pile.z-cz)<=48;
        if (nearby && field.time-pile.time < .74) recent.push(pile);
        for (const o of pile.blocks) {
          // A tyre can push a chip into a different streaming window.
          if (!nearby && (Math.abs(o.x-cx)>48 || Math.abs(o.z-cz)>48)) continue;
          const {mesh,blocks} = batches[o.shape];
          mesh.setColorAt(blocks.length,tint.set(palette[Math.floor(o.tone*palette.length)]));
          blocks.push(o);
        }
      }
    }
    // Motion never invalidates the intact boulders or the terrain tiles.
    if (rebuild || motion !== (field?.motion ?? -1)) {
      motion = field?.motion ?? -1;
      for (const {mesh,blocks,revisions} of batches) {
        let dirty = rebuild;
        for (let i = 0; i < blocks.length; i++) {
          const o = blocks[i];
          if (!rebuild && revisions[i] === o.revision) continue;
          const m = o.axes;
          matrix.set(m[0],m[3],m[6],o.x-cx, m[1],m[4],m[7],o.centreY,
            m[2],m[5],m[8],o.z-cz, 0,0,0,1);
          mesh.setMatrixAt(i,matrix);
          revisions[i] = o.revision;
          dirty = true;
        }
        mesh.visible = blocks.length > 0;
        if (dirty) commitInstances(mesh,blocks.length,rebuild);
      }
    }
    // Small chips arc out from the impact and fall into the larger broken pieces.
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
