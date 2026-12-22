import * as THREE from 'three';
import { pickupScale } from '../content/velocity';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';

// Number plates in blender_coachwork.py are solid geometry batched with the
// trim. Split only their indices so that full wraps can supply their own
// numbers. The showroom already hinges vehicle-number with the door.
const plateY: Record<string,number> = { chisel:.404, quartz:.49, anvil:.49, spire:.404, clipper:.384 };

export function separateCoachNumbers(body: THREE.Object3D, vehicle: VehicleDefinition) {
  const id = vehicle.edition ?? vehicle.id;
  if (!Object.hasOwn(plateY,id)) return;
  const scale = vehicle.id === 'f150raptor' ? pickupScale : { x:1, y:1, z:1, lift:0 };
  const axle = roadSpec(vehicle)!.radius / scale.z;
  const numbers = new THREE.Group();
  for (const mesh of body.children) {
    if (!(mesh instanceof THREE.Mesh) || !['Graphite','Ivory'].includes(mesh.material.name)) continue;
    const geometry: THREE.BufferGeometry = mesh.geometry;
    const { index, attributes: { position } } = geometry;
    if (!index) continue;
    const white = mesh.material.name === 'Ivory';
    const radius = id !== 'clipper' ? .14 : white ? .225 : .15;
    function plate(i: number) {
      const x = Math.abs(position.getX(i))/scale.x;
      const y = (position.getY(i)-scale.lift)/scale.y + axle;
      const z = position.getZ(i)/scale.z;
      if (x > .78 && Math.abs(z+.223) < radius && Math.abs(y-plateY[id]) < radius) return true;
      if (id === 'clipper') {
        // The longtail repeats its roundel on both lids.
        return x < .27 && y > .38 && (Math.abs(z+1.942) < .27 || Math.abs(z-2.032) < .25);
      }
      return white && (id === 'chisel' || id === 'spire') && x > .975 && z > 1.95;
    }
    // Keep connected trim (e.g. stripes crossing the bonnet roundel)
    // intact if any of its vertices lies outside the number region.
    const parent = new Uint32Array(position.count);
    for (let i=0; i<parent.length; i++) parent[i]=i;
    function find(i: number) {
      while (i !== parent[i]) {
        parent[i] = parent[parent[i]];
        i = parent[i];
      }
      return i;
    }
    for (let i=0; i<index.count; i+=3) {
      const a = find(index.getX(i));
      parent[find(index.getX(i+1))] = parent[find(index.getX(i+2))] = a;
    }
    const keep = new Set<number>();
    for (let i=0; i<position.count; i++) if (!plate(i)) keep.add(find(i));
    const trim: number[] = [], digits: number[] = [];
    for (let i=0; i<index.count; i+=3) {
      const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
      (keep.has(find(a)) ? trim : digits).push(a,b,c);
    }
    if (!digits.length) continue;
    const part = new THREE.BufferGeometry();
    for (const [name,attr] of Object.entries(geometry.attributes)) part.setAttribute(name,attr);
    part.setIndex(digits);
    geometry.setIndex(trim);
    const plateMesh = new THREE.Mesh(part,mesh.material);
    plateMesh.name = 'vehicle-number';
    numbers.add(plateMesh);
  }
  body.add(numbers);
}
