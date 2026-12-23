import * as THREE from 'three';

// Fair the interior of a continuous painted sheet. Work along the original
// normal so the texture and panel lines do not slide across the wing.
export function fairWingSurface(g: THREE.BufferGeometry, influence: Float32Array, travel: readonly [front: number, rear: number]) {
  const index = g.index?.array;
  if (!index) return;
  const {position: p, normal: n} = g.attributes;
  const open = new Uint32Array(p.count);
  const limit = new Float32Array(p.count);
  for (let i=0; i<p.count; i++) {
    if (influence[i]>.001 && travel[p.getZ(i)<0 ? 0 : 1]) limit[i] = .006;
  }
  const mass = new Float32Array(p.count);
  const curvature = new Float32Array(p.count);
  const edges: number[] = [];
  const a = new THREE.Vector3(), u = a.clone(), v = a.clone(), normal = a.clone();
  const cross = a.clone();

  // Mean value weights reproduce a plane even on irregular triangulations.
  // Each radial edge occurs twice inside a closed fan. Leave cut edges,
  // UV splits and the sharp returns around lights and vents in place.
  for (let k=0; k<index.length; k++) {
    const i = index[k];
    if (!limit[i]) continue;
    const start = k-k%3, j = index[start+(k+1)%3], l = index[start+(k+2)%3];
    open[i] ^= j ^ l;
    a.fromBufferAttribute(p,i);
    u.fromBufferAttribute(p,j).sub(a);
    v.fromBufferAttribute(p,l).sub(a);
    normal.fromBufferAttribute(n,i);
    const b = u.length(), c = v.length(), area = cross.crossVectors(u,v).length();
    if (area<1e-9 || Math.abs(cross.dot(normal)) < .82*area || Math.max(b,c)>.155) {
      limit[i] = 0;
      continue;
    }
    // Bound the offset by triangle altitude, including very thin slivers.
    limit[i] = Math.min(limit[i], .18*area/u.distanceTo(v));
    const half = area / Math.max(1e-10,b*c+u.dot(v));
    const w1 = half/b, w2 = half/c;
    curvature[i] += w1*u.dot(normal)+w2*v.dot(normal);
    mass[i] += w1+w2;
    edges.push(i,j,w1,i,l,w2);
  }
  const active: number[] = [];
  for (let i=0; i<p.count; i++) {
    if (open[i] || !limit[i] || !mass[i]) continue;
    active.push(i);
  }
  if (!active.length) return;

  const shift = new Float32Array(p.count), sum = new Float32Array(p.count);
  for (let pass=0; pass<5; pass++) {
    for (let k=0; k<edges.length; k+=3) sum[edges[k]] += shift[edges[k+1]]*edges[k+2];
    for (const i of active) {
      const target = (curvature[i]+sum[i])/mass[i];
      shift[i] += .64*(limit[i]*Math.tanh(target/limit[i])*influence[i]-shift[i]);
      sum[i] = 0;
    }
  }
  for (const i of active) {
    normal.fromBufferAttribute(n,i);
    a.fromBufferAttribute(p,i).addScaledVector(normal,shift[i]*travel[p.getZ(i)<0 ? 0 : 1]/6);
    p.setXYZ(i,a.x,a.y,a.z);
  }
  p.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
}
