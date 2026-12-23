import { MathUtils } from 'three';
import type { DoorProfile } from './door-finish';
import { cutPath } from './showroom-cut';

type Point = [number,number];
const stations = [0,.2,.5,.8,1];
export const postHalfWidth = .032;
export const windowTransition = .095;

// The same cubic and slope correction as jambDistance in the paint shader.
// In body space a jamb is a graph of z over y. Its rounded foot turns into
// a graph of y over z, so even a flat sill has a well-conditioned cut.
function jamb(shape: DoorProfile, base: number, top: number, rise: number) {
  const h = Math.max(.05,top-shape.limits.x-rise);
  return (y: number, offset = 0) => {
    const t = MathUtils.clamp((top-y)/h,0,1);
    const i = t<.2 ? 0 : t<.5 ? 1 : t<.8 ? 2 : 3;
    const dt = stations[i+1]-stations[i];
    const u = (t-stations[i])/dt;
    const c = shape.curves[base+i];
    const z = c.x+u*(c.y+u*(c.z+u*c.w));
    const slope = (c.y+u*(2*c.z+3*u*c.w))/(dt*h);
    return z+offset*Math.sqrt(1+slope*slope);
  };
}

// Keep the chord within the dark core of the seam. Check both halves too:
// a cubic inflection can pass exactly through the middle of its chord.
function trace(points: Point[], end: number, value: (at: number)=>number) {
  const [start,a] = points[points.length-1];
  if (end<=start+1e-8) return;
  const b = value(end);
  if (end-start>.002 && [.25,.5,.75].some(t=>
    Math.abs(value(MathUtils.lerp(start,end,t))-MathUtils.lerp(a,b,t))>.00055)) {
    trace(points,(start+end)/2,value);
    trace(points,end,value);
  } else points.push([end,b]);
}

export function doorOutlines(shape: DoorProfile, start: number, end: number) {
  const {front,back,corners,limits} = shape;
  const floor = (z: number) => limits.x+corners.x*MathUtils.smoothstep(z,front.x,back.x);
  function edge(base: 0|4|8) {
    const middle = base===8, leading = base===0;
    const side = leading ? 1 : -1;
    const top = middle ? corners.w : leading ? front.w : back.w;
    const rise = middle ? corners.x*MathUtils.smoothstep(limits.y,front.y,back.y) : leading ? 0 : corners.x;
    const zAt = jamb(shape,base,top,rise);
    const radius = middle ? 0 : leading ? corners.y : corners.z;
    const vertical: Point[] = [], foot: Point[] = [];
    if (middle) {
      vertical.push([limits.x,zAt(limits.x)]);
    } else {
      // On the zero contour of the shader's smooth minimum, distances
      // to the jamb and sill are r*u² and r*(1-u)². Solve the small
      // coupling from the rising sill, then share the turn between cuts.
      for (let i=16;i>=0;i--) {
        const u = i/16;
        let y = limits.x+rise, z = 0;
        for (let n=0;n<5;n++) {
          z = zAt(y,side*radius*u*u);
          y = floor(z)+radius*(1-u)*(1-u);
        }
        if (i<=10) vertical.push([y,z]);
        if (i>=10) foot.push([z,y]);
      }
    }
    for (const t of [...stations].reverse()) trace(vertical,top-t*(top-limits.x-rise),zAt);
    // Join the original glass cuts just above the painted belt. Both
    // sides of a centre post coincide below it, then fork around the post.
    function toWindow(sign: 1|-1, window: number) {
      const path: Point[] = [...vertical,[top+windowTransition,window]];
      return cutPath('y',sign,path);
    }
    return {toWindow,foot};
  }
  const a = edge(0), b = edge(4);
  const bottom = a.foot.reverse();
  trace(bottom,b.foot[0][0],floor);
  bottom.push(...b.foot.slice(1));
  const sill = cutPath('z',1,bottom);
  const first = a.toWindow(1,start), last = b.toWindow(-1,end);
  if (limits.y===10) return [[first,last,sill]];
  const post = edge(8);
  return [
    [first,post.toWindow(-1,limits.y-postHalfWidth),sill],
    [post.toWindow(1,limits.y+postHalfWidth),last,sill],
  ];
}
