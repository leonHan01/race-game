import * as THREE from 'three';

// The Blender exports batch each dark sweep with unrelated vents, badges
// and arch trim. Identify the original sweeps by sweep vertex count and
// position. Keep the batch intact if either side of a set is missing.
const sweeps = new Map<string, number[]>();
function register(models: string, ...sizes: number[]) {
  for (const id of models.split(' ')) sweeps.set(id,sizes);
}
register('a6l',245,246);
register('a7 su7',390,392);
register('model3 g6 mega p7 su7ultra',165);
register('amggt amggt3 aventador f40 jesko jeskoabsolut p1 veyron m4gt3 m4gaha nismogt3',52,56,72);
register('a3sport bentleygt3 f296 hevo2 huracan m720gt3 mustanggt3 rcfgt3 senna vantagegt3 z06gt3 z4gt3',52);
register('b6gt3 c7gt3r exigegt3 f488gt3 grgt3 kz1r mcgt3 morgangt3 rs01 scg003c slsgt3 tlxgt venturigt3 vipergt3r xkrgt3',68,100);
register('r8lms',55,80);
register('anvil chisel clipper quartz spire',76);
register('aero oryx ridge',105);
register('atlas strata titan ibex bison',20,22);
register('bronco g63 wrangler defender landcruiser',96,54);
register('jimny',90);
// Continuous U-shaped sweeps or two halves meeting at the sill.
register('grsupra',240);
register('p911 gt3rs gt3r',256);
register('gtr r35zero',124);
register('m4',206);
register('m4clubsport',173);
register('f458',355);

export function liftDoorGuides(body: THREE.Object3D, id: string) {
  const sizes = sweeps.get(id);
  if (!sizes) return;
  const name = id === 'a7' || id === 'su7' ? 'Satin trim' : id === 'r8lms' ? 'Graphite' : 'Recess';
  const mesh = body.children.find(node => node instanceof THREE.Mesh && node.material.name === name);
  if (!(mesh instanceof THREE.Mesh)) return;
  const g: THREE.BufferGeometry = mesh.geometry;
  const index = g.index?.array, p = g.attributes.position;
  if (!index) return;
  const parent = new Uint32Array(p.count);
  for (let i=0; i<p.count; i++) parent[i] = i;
  function root(i: number) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i=0; i<index.length; i+=3) {
    const a = root(index[i]);
    parent[root(index[i+1])] = parent[root(index[i+2])] = a;
  }
  const islands = new Map<number,number[]>();
  for (let i=0; i<p.count; i++) {
    const key = root(i);
    let part = islands.get(key);
    if (!part) islands.set(key,part = []);
    part.push(i);
  }
  const remove = new Set<number>();
  const right: THREE.Vector2[] = [];
  const box = new THREE.Box3(), point = new THREE.Vector3();
  const left: THREE.Box3[] = [], rightBounds: THREE.Box3[] = [];
  for (const [key,part] of islands) {
    if (!sizes.includes(part.length)) continue;
    box.makeEmpty();
    for (const i of part) box.expandByPoint(point.fromBufferAttribute(p,i));
    const { min, max } = box;
    if (Math.max(min.x,-max.x)<.65 || min.z < (id==='mega' ? -1.9 : -1.18) || max.z>1.45) continue;
    const h = max.y-min.y, length = max.z-min.z;
    const sill = h<.065 && length>.65 && min.y<.03;
    const upright = h>.38 && min.y<.25 && max.y>.24;
    const arch = min.z>1 && length<.09 && min.y>.55 && h>.13;
    if (!sill && !upright && !arch) continue;
    remove.add(key);
    (min.x>0 ? rightBounds : left).push(box.clone());
    if (min.x>0) for (const i of part) right.push(new THREE.Vector2(p.getZ(i),p.getY(i)));
  }
  // Index counts alone cannot distinguish every inlet from a jamb.
  if (!right.length || left.length !== rightBounds.length) return;
  for (const {min,max} of rightBounds) {
    const match = left.findIndex(b => Math.abs(b.min.z-min.z)<.01 && Math.abs(b.max.z-max.z)<.01 &&
      Math.abs(b.min.y-min.y)<.01 && Math.abs(b.max.y-max.y)<.01);
    if (match<0) return;
    left.splice(match,1);
  }
  const bounds = new THREE.Box2().setFromPoints(right);
  const {min,max} = bounds;
  if (min.x>=0 || max.x<=0 || max.x-min.x<.66) return;
  const middle = (min.x+max.x)/2;
  const ends = right.filter(v => v.y > min.y+.055 && Math.abs(v.x-middle)>(max.x-min.x)*.12);
  // Fit the outer front and rear branches independently. A rear cut can
  // turn far forward below the handle to avoid a scoop or wheel opening.
  function branch(front: boolean) {
    const points = ends.filter(v => (v.x<middle)===front &&
      (front || (id!=='a3sport' && id!=='tlxgt') || v.x>.78));
    const top = new THREE.Box2().setFromPoints(points).max.y;
    if (!Number.isFinite(top)) return;
    function at(t: number) {
      const y = THREE.MathUtils.lerp(min.y,top,t);
      let sum = 0, count = 0, nearest = Infinity;
      for (const v of points) nearest = Math.min(nearest,Math.abs(v.y-y));
      for (const v of points) if (Math.abs(v.y-y)<nearest+.012) { sum+=v.x; count++; }
      return sum/count;
    }
    const a = at(0), b = at(1);
    return new THREE.Vector4(a,b,THREE.MathUtils.clamp(at(.5)-(a+b)*.5,-.085,.085),top);
  }
  const front = branch(true), back = branch(false);
  if (!front || !back) return;
  g.setIndex(new THREE.BufferAttribute(index.filter(i => !remove.has(root(i))),1));
  return { front, back, sill: min.y+.004 };
}
