import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import { locallyApproved } from '../ui/showroom-flags';

// Bounds of the carbon dash (including the two end caps) in body space.
// Anchor its windscreen edge. The last station is the new driver-facing lip.
type Envelope = [halfWidth:number, bottom:number, top:number, front:number, back:number, lip:number];
const racing: Partial<Record<string,Envelope>> = {
  mustanggt3: [.682,.271,.434,-.734,-.295,-.504],
  gt3r: [.697,.312,.498,-.688,-.316,-.568],
  vantagegt3: [.682,.305,.486,-.661,-.220,-.312],
};
const padded = new Set(['centenario','svj','zproto','r35nismo','s13drift','dbs','r8','agera','rx7fc','m570s','nsx90','sl300']);

export function fitDashboard(body: THREE.Object3D, vehicle: VehicleDefinition) {
  const id = vehicle.velocity ? vehicle.id : vehicle.edition ?? vehicle.id;
  let bounds = body.userData.sartheGT3 ? racing[id] : undefined;
  const seat = vehicle.sports?.driver;
  if (padded.has(id) && seat) {
    const y = seat.y-body.position.y;
    bounds = [.592,y-.309,y-.166,seat.z-.55,seat.z-.335,seat.z-.512];
  }
  if (!bounds || locallyApproved(vehicle.id)) return;
  const mesh = body.children.find(m => m instanceof THREE.Mesh && m.material.name === 'Graphite');
  if (!(mesh instanceof THREE.Mesh)) return;
  const {index,attributes:{position:p,normal:n}} = mesh.geometry;
  if (!index || !n) return;
  const [half,low,high,front,back,lip] = bounds;
  // Leave the roof, deck and adjacent trim sharing this batch intact.
  const inside = new Uint8Array(p.count);
  for (let i=0;i<p.count;i++) {
    if (Math.abs(p.getX(i))<=half && p.getY(i)>=low && p.getY(i)<=high &&
        p.getZ(i)>=front && p.getZ(i)<=back) inside[i]=1;
  }
  // Exclude entire connected strips straddling the envelope, regardless
  // of their triangle order (notably the NSX's overlapping parcel shelf).
  let changed: boolean;
  do {
    changed = false;
    for (let i=0;i<index.count;i+=3) {
      const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
      if (inside[a]===inside[b] && inside[b]===inside[c]) continue;
      inside[a]=inside[b]=inside[c]=0;
      changed = true;
    }
  } while (changed);
  const scale = (lip-front)/(back-front);
  const normal = new THREE.Vector3();
  for (let i=0;i<p.count;i++) if (inside[i]) {
    p.setZ(i,front+(p.getZ(i)-front)*scale);
    normal.fromBufferAttribute(n,i);
    normal.z /= scale;
    normal.normalize();
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  p.needsUpdate = n.needsUpdate = true;
}
