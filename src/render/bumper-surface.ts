import type * as THREE from 'three';

// Axle frame, in millimetres. Each support moves both corners in the local
// outward direction. Keep the vertical component on a sloped bumper return.
export type ReturnPatch = readonly [x: number, y: number, z: number,
  radius: number, dx: number, dy: number, dz: number];

export function blendReturns(g: THREE.BufferGeometry, origin: number, patches: readonly ReturnPatch[],
  blend?: Float32Array, scale: readonly number[] = [1,1,1]) {
  const {position:p, normal:n} = g.attributes;
  const [sx,sy,sz] = scale;
  let moved = false;
  for (const [cx,cy,cz,r,ux,uy,uz] of patches) {
    const rr = r*r;
    for (let i=0; i<p.count; i++) {
      const z = p.getZ(i)*sz*1000-cz;
      if (Math.abs(z)>=r) continue;
      const y = (p.getY(i)+origin)*sy*1000-cy;
      const x = Math.abs(p.getX(i))*sx*1000-cx;
      const t = 1-(x*x+y*y+z*z)/rr;
      if (t<=0) continue;
      // The value, gradient and curvature all vanish on the support boundary.
      const side = Math.sign(p.getX(i));
      const w = t*t*t/1000;
      if (blend) blend[i] = Math.max(blend[i],.4*t*t);
      p.setXYZ(i,p.getX(i)+w*side*ux/sx,p.getY(i)+w*uy/sy,p.getZ(i)+w*uz/sz);
      // Transform the existing normal by the inverse transpose of this bend.
      // This keeps split normals on material and texture boundaries intact.
      const slope = -6*t*t/rr;
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      const k = slope*(nx*side*ux/sx+ny*uy/sy+nz*uz/sz)/(1+slope*(ux*x+uy*y+uz*z));
      const a = nx-k*x*sx*side, b = ny-k*y*sy, c = nz-k*z*sz;
      const len = Math.hypot(a,b,c) || 1;
      n.setXYZ(i,a/len,b/len,c/len);
      moved = true;
    }
  }
  if (moved) {
    p.needsUpdate = n.needsUpdate = true;
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
}
