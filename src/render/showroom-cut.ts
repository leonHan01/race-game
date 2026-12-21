import * as THREE from 'three';

// Each plane keeps ax + by + cz + d >= 0, in the original body coordinates.
export type Plane = [number, number, number, number];

/** Split a material batch by convex volumes. Keep whole triangles indexed and
 * interpolate UVs, packed normals and paint only along the new panel edges. */
export function partition(source: THREE.BufferGeometry, volumes: Plane[][], sideGlass = false) {
  const pos = source.getAttribute('position');
  const cuts: { a: number; b: number; t: number }[] = [];
  const points: THREE.Vector3[] = [];
  function distance([x,y,z,d]: Plane, i: number) {
    if (i < pos.count) return pos.getX(i)*x + pos.getY(i)*y + pos.getZ(i)*z + d;
    const p = points[i-pos.count];
    return p.x*x + p.y*y + p.z*z + d;
  }
  function point(i: number) {
    return i < pos.count ? new THREE.Vector3().fromBufferAttribute(pos, i) : points[i-pos.count].clone();
  }
  function fan(dest: number[], polygon: number[]) {
    for (let i = 2; i < polygon.length; i++) dest.push(polygon[0], polygon[i-1], polygon[i]);
  }

  const parts: number[][] = [];
  const { start, count } = source.drawRange;
  const original = source.index ? Array.from(source.index.array.subarray(start, start+count)) :
    Array.from({length: Math.min(pos.count-start,count)}, (_, i) => start+i);
  let remaining = original;
  const normal = source.getAttribute('normal');
  const fixedGlass: number[] = [];
  if (sideGlass) {
    // The windscreen and side panes share a batch and can touch at the pillar.
    remaining = [];
    for (let i = 0; i < original.length; i += 3) {
      const a = original[i], b = original[i+1], c = original[i+2];
      const lateral = Math.abs(normal.getX(a)+normal.getX(b)+normal.getX(c))/3;
      (lateral > .65 ? remaining : fixedGlass).push(a,b,c);
    }
  }
  for (const planes of volumes) {
    const fixed: number[] = [], moving: number[] = [];
    parts.push(moving);
    triangles: for (let i = 0; i < remaining.length; i += 3) {
      const a = remaining[i], b = remaining[i+1], c = remaining[i+2];
      let whole = true;
      for (const plane of planes) {
        const x = distance(plane,a), y = distance(plane,b), z = distance(plane,c);
        if (x < 0 && y < 0 && z < 0) {
          fixed.push(a,b,c);
          continue triangles;
        }
        if (x < 0 || y < 0 || z < 0) whole = false;
      }
      if (whole) { moving.push(a,b,c); continue; }
      let polygon = [a,b,c];
      for (const plane of planes) {
        const inside: number[] = [], outside: number[] = [];
        let clipped = false;
        let prev = polygon[polygon.length-1], from = distance(plane,prev);
        for (const v of polygon) {
          const to = distance(plane,v);
          if (from * to < 0) {
            const t = from / (from-to);
            const index = pos.count + cuts.length;
            points.push(point(prev).lerp(point(v), t));
            cuts.push({a: prev, b: v, t});
            inside.push(index);
            outside.push(index);
          }
          if (to >= 0) inside.push(v);
          else clipped = true;
          if (to <= 0) outside.push(v);
          prev = v;
          from = to;
        }
        if (clipped) fan(fixed, outside);
        polygon = inside;
        if (polygon.length < 3) break;
      }
      fan(moving,polygon);
    }
    remaining = fixed;
  }

  function expand(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
    if (!cuts.length) return attribute;
    const { itemSize, count, normalized, array } = attribute;
    const ArrayType = array.constructor as THREE.TypedArrayConstructor;
    const result = new THREE.BufferAttribute(new ArrayType((count + cuts.length)*itemSize), itemSize, normalized);
    if (attribute instanceof THREE.BufferAttribute) result.array.set(array);
    else for (let i = 0; i < count; i++) for (let k = 0; k < itemSize; k++) {
      result.setComponent(i,k,attribute.getComponent(i,k));
    }
    cuts.forEach(({a,b,t}, i) => {
      for (let k = 0; k < itemSize; k++) {
        result.setComponent(count+i,k,THREE.MathUtils.lerp(result.getComponent(a,k),result.getComponent(b,k),t));
      }
    });
    return result;
  }
  return { original, fixed: sideGlass ? remaining.concat(fixedGlass) : remaining, parts, expand, point };
}
