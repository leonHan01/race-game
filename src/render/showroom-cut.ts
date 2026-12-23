import * as THREE from 'three';
import { deckPositions } from './side-profile';

// Each plane keeps ax + by + cz + d >= 0, in the original body coordinates.
export type Plane = [number, number, number, number];

// A piecewise linear cut, expressed as a tree of axis-aligned bands. The
// two bounds let large areas of the shell pass through without subdivision.
export interface CutPath {
  inner: Plane;
  outer: Plane;
  plane: Plane;
  below?: CutPath;
  above?: CutPath;
}

export function cutPath(axis: 'y'|'z', sign: 1|-1, knots: [number,number][]) {
  // Constant extensions keep each cut bounded beyond its first and last knot.
  const first = knots[0], last = knots[knots.length-1];
  const points: [number,number][] = [[first[0]-1,first[1]],...knots,[last[0]+1,last[1]]];
  function bound(value: number): Plane {
    return axis==='y' ? [0,0,sign,-sign*value] : [0,sign,0,-sign*value];
  }
  function build(i: number, j: number): CutPath {
    if (j===i+1) {
      const [u,a] = points[i], [v,b] = points[j];
      const slope = (b-a)/(v-u);
      const plane = bound(a-slope*u);
      plane[axis==='y' ? 1 : 2] = -sign*slope;
      const [inner,outer] = sign*a>sign*b ? [bound(a),bound(b)] : [bound(b),bound(a)];
      return {inner,outer,plane};
    }
    const mid = (i+j)>>1;
    const below = build(i,mid), above = build(mid,j);
    const t = points[mid][0];
    const plane: Plane = axis==='y' ? [0,1,0,-t] : [0,0,1,-t];
    const inner = below.inner[3]<above.inner[3] ? below.inner : above.inner;
    const outer = below.outer[3]>above.outer[3] ? below.outer : above.outer;
    return {inner,outer,plane,below,above};
  }
  return build(0,points.length-1);
}

export function pathPlane(path: CutPath, y: number, z: number) {
  while (path.below && path.above) {
    const [,b,c,d] = path.plane;
    path = b*y+c*z+d<0 ? path.below : path.above;
  }
  return path.plane;
}

interface Deck {
  planes: Plane[];
  rear: number;
  span: THREE.Box3;
  rim: THREE.Vector3[];
  contains(a: number,b: number,c: number): boolean;
}

// Blender's cabin_trim assigns graphite to the broad sheet joining the
// bonnet to the rear deck. The seats, wheel housings and dashboard use
// that same material, but are separate islands in the index buffer.
export function cabinDeck(source: THREE.BufferGeometry, head: THREE.Vector3, rear: number,
  sides: Plane[] = [], strips = false): Deck | undefined {
  if (!source.index) return;
  const p = deckPositions(source), indices = source.index.array;
  const parent = new Uint32Array(p.count);
  for (let i=0; i<p.count; i++) parent[i] = i;
  function root(i: number) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i=0; i<indices.length; i+=3) {
    const a = root(indices[i]);
    parent[root(indices[i+1])] = a;
    parent[root(indices[i+2])] = a;
  }
  const bounds = new Map<number,THREE.Box3>();
  const point = new THREE.Vector3();
  for (let i=0; i<p.count; i++) {
    const id = root(i);
    let box = bounds.get(id);
    if (!box) bounds.set(id,box = new THREE.Box3());
    box.expandByPoint(point.fromBufferAttribute(p,i));
  }
  const sheets = new Set<number>();
  const span = new THREE.Box3();
  for (const [id,{min,max}] of bounds) {
    // Some shells are split down the centreline. Each half must reach
    // the centre and span the seat, with clearance ahead and behind it.
    if (strips) {
      if (max.x-min.x < .18 || max.y-min.y > .025) continue;
    } else if (min.x > .001 || max.x < -.001 || max.x-min.x < .34) continue;
    if (min.z > head.z-.24 || max.z < head.z+.24) continue;
    if (min.y < head.y-.53 || max.y > head.y+.08 || max.y-min.y > .26) continue;
    sheets.add(id);
    span.expandByPoint(min).expandByPoint(max);
  }
  if (!sheets.size) return;
  // Split strips can continue outboard of the two centre pieces (NSX),
  // or form narrow seams between stacked sheets on utility bodies.
  for (const [id,{min,max}] of bounds) {
    if (min.z > head.z-.4 || max.z < head.z+.4 || min.x > span.max.x+.01 || max.x < span.min.x-.01) continue;
    if (min.y >= span.min.y-.03 && max.y <= span.max.y+.03 && max.y-min.y < .11) sheets.add(id);
  }
  const planes: Plane[] = [[0,0,1,.53-head.z],[0,0,-1,rear],...sides];
  return { planes, rear, span, rim: [] as THREE.Vector3[], contains: (a: number) => sheets.has(root(a)) };
}

// A painted shoulder can continue the sheet all the way to the side glass.
// Its vertices are welded to the exterior, so select only shallow triangles
// at the height of the sheet and stop at the same planes as the moving skin.
export function paintedDeck(source: THREE.BufferGeometry, sides: Plane[], sheet?: Deck, underlay?: Deck): Deck | undefined {
  const deck = underlay ?? sheet;
  if (!deck) return;
  const { span, rear } = deck;
  // Skip full-width decks. A curved edge may taper by a few centimetres
  // where it passes the front seats.
  const [,slope,,intercept] = sides[0];
  if (span.max.x >= intercept+slope*span.min.y+.06) return underlay;
  const p = deckPositions(source);
  const v0 = new THREE.Vector3(), v1 = v0.clone(), v2 = v0.clone(), normal = v0.clone();
  const low = span.min.y-.015, high = span.max.y+.015;
  function contains(a: number,b: number,c: number) {
    if (underlay?.contains(a,b,c)) return true;
    if (p.getY(a)<low || p.getY(a)>high || p.getY(b)<low || p.getY(b)>high || p.getY(c)<low || p.getY(c)>high) return false;
    v0.fromBufferAttribute(p,a);
    v1.fromBufferAttribute(p,b);
    v2.fromBufferAttribute(p,c);
    return Math.abs(THREE.Triangle.getNormal(v0,v1,v2,normal).y) > .9;
  }
  return { planes: [...deck.planes.slice(0,2),...sides], rear, span, rim: [] as THREE.Vector3[], contains };
}

/** Split a material batch by panel boundaries. Keep whole triangles indexed and
 * interpolate UVs, packed normals and paint only along the new panel edges. */
export function partition(source: THREE.BufferGeometry, volumes: Plane[][], sideGlass = 0,
  deck?: Deck, lids: Plane[][] = [], outlines: CutPath[][] = []) {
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
  function split(polygon: number[], plane: Plane) {
    const inside: number[] = [], outside: number[] = [];
    let prev = polygon[polygon.length-1], from = distance(plane,prev);
    for (const v of polygon) {
      const to = distance(plane,v);
      if (from*to<0) {
        const t = from/(from-to);
        const index = pos.count+cuts.length;
        points.push(point(prev).lerp(point(v),t));
        cuts.push({a:prev,b:v,t});
        inside.push(index);
        outside.push(index);
      }
      if (to>=0) inside.push(v);
      if (to<=0) outside.push(v);
      prev = v;
      from = to;
    }
    return {inside,outside};
  }

  // A single face can cross a concave door return several times, even
  // when all three vertices are outside. Split only the bands it crosses.
  function clip(polygon: number[], paths: CutPath[], index: number, path: CutPath | undefined,
    fixed: number[], moving: number[]): void {
    if (polygon.length<3) return;
    if (!path) return fan(moving,polygon);
    let keep = true, reject = true;
    for (const v of polygon) {
      if (distance(path.inner,v)<0) keep = false;
      if (distance(path.outer,v)>=0) reject = false;
    }
    if (reject) return fan(fixed,polygon);
    if (!keep) {
      if (path.below && path.above) {
        if (polygon.every(v=>distance(path.plane,v)>=0)) return clip(polygon,paths,index,path.above,fixed,moving);
        if (polygon.every(v=>distance(path.plane,v)<=0)) return clip(polygon,paths,index,path.below,fixed,moving);
        const {inside,outside} = split(polygon,path.plane);
        clip(outside,paths,index,path.below,fixed,moving);
        clip(inside,paths,index,path.above,fixed,moving);
        return;
      }
      if (polygon.every(v=>distance(path.plane,v)>=0)) return clip(polygon,paths,index+1,paths[index+1],fixed,moving);
      const {inside,outside} = split(polygon,path.plane);
      fan(fixed,outside);
      polygon = inside;
    }
    clip(polygon,paths,index+1,paths[index+1],fixed,moving);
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
      (lateral > sideGlass ? remaining : fixedGlass).push(a,b,c);
    }
  }
  // Clear the seating area before splitting either door. Otherwise the
  // outboard strips of the sheet would swing away with the windows.
  const panels = deck ? [deck.planes,...volumes,...lids] : [...volumes,...lids];
  for (const planes of panels) {
    // Rear glass may lift with a hatch, but never with a side door.
    if (planes === lids[0] && fixedGlass.length) remaining = remaining.concat(fixedGlass);
    const fixed: number[] = [], moving: number[] = [];
    const cuttingDeck = planes === deck?.planes;
    const paths = !cuttingDeck && outlines[parts.length];
    if (!cuttingDeck) parts.push(moving);
    triangles: for (let i = 0; i < remaining.length; i += 3) {
      const a = remaining[i], b = remaining[i+1], c = remaining[i+2];
      if (cuttingDeck && !deck.contains(a,b,c)) {
        fixed.push(a,b,c);
        continue;
      }
      let whole = true;
      for (const plane of planes) {
        const x = distance(plane,a), y = distance(plane,b), z = distance(plane,c);
        if (x < 0 && y < 0 && z < 0) {
          fixed.push(a,b,c);
          continue triangles;
        }
        if (x < 0 || y < 0 || z < 0) whole = false;
      }
      if (paths) {
        for (const {inner,outer} of paths) {
          if (distance(outer,a)<0 && distance(outer,b)<0 && distance(outer,c)<0) {
            fixed.push(a,b,c);
            continue triangles;
          }
          if (distance(inner,a)<0 || distance(inner,b)<0 || distance(inner,c)<0) whole = false;
        }
      }
      if (whole) {
        if (!cuttingDeck) moving.push(a,b,c);
        continue;
      }
      let polygon = [a,b,c];
      for (const plane of planes) {
        if (polygon.every(v=>distance(plane,v)>=0)) continue;
        const {inside,outside} = split(polygon,plane);
        fan(fixed,outside);
        polygon = inside;
        if (polygon.length < 3) break;
      }
      if (cuttingDeck) {
        for (const v of polygon) {
          const p = point(v);
          if (Math.abs(p.z-deck.rear)<1e-5) deck.rim.push(p);
        }
      } else if (paths) clip(polygon,paths,0,paths[0],fixed,moving);
      else fan(moving,polygon);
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
  return { original, fixed: sideGlass && !lids.length ? remaining.concat(fixedGlass) : remaining, parts, expand, point };
}
