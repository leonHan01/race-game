import { MathUtils, Vector4 } from 'three';
import traces from '../content/door-traces.json';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';

type Trace = keyof typeof traces;
const stations = [0,.2,.5,.8,1];
const relatives: Record<string,Trace> = {
  amggtcc:'amggt', m4clubsport:'m4', m4gt3:'m4', m4gaha:'m4', gt3r:'gt3rs', turbo930:'p911',
  r35zero:'gtr', r35nismo:'gtr', nismogt3:'gtr', grsupra:'comet',
  quartz:'falcon', landcruiser:'summit', atlas:'defender', ridge:'nomad', ibex:'wrangler',
  broncor:'bronco', chisel:'vortex', r8:'vortex', hevo2:'huracan', svj:'aventador',
  rx7fc:'neon', f488gt3:'f458', chiron:'veyron',
};
const similar: Record<string,Trace> = {
  m570s:'p1', senna:'p1', m720gt3:'p1', sl300:'amggt', z4gt3:'amggt3',
  slsgt3:'amggt3', vipergt3r:'amggt3', mustanggt3:'thunder', rx7fd:'brz', cayman:'p911', b6gt3:'m4',
  gallardo:'huracan', sesto:'huracan', veneno:'aventador',
  centenario:'aventador', nsx90:'vortex',
  tlxgt:'a6l', relay:'mega', countach:'vortex', anvil:'nomad',
};
const bodyTypes: Record<string,Trace> = {
  hatch:'falcon', truck:'nomad', suv:'bronco', supercar:'f458', prototype:'huracan',
  retro:'neon', muscle:'thunder',
};

// The painted panel ends before the tyre on cars with large overfenders.
// Maximum |z| on the side skin at each station below the belt, in metres.
const rearFlare: Record<string,number[]> = {
  swift:       [1.155,.906,.75,.694],
  summit:      [1.12,.962,.784,.696],
  g63:         [1.2,1.048,.931,.904],
  defender:    [1.282,1.035,.938,.911],
  landcruiser: [1.275,1.064,.922,.884],
  atlas:       [1.32,1.022,.906,.893],
  strata:      [1.31,1.008,.893,.87],
};
const frontFlare: Record<string,number[]> = {
  strata: [1.138,1.034,.899,.877],
  bison: [1.02,1.002,.957,.939],
};

// Monotone cubic Hermite segments. Zero tangent at a turn keeps a rounded
// shoulder from overshooting the measured extremum or curling into an arch.
function segments(z: number[]) {
  const slope = z.slice(1).map((v,i)=>(v-z[i])/(stations[i+1]-stations[i]));
  const tangent = z.map((_,i)=>{
    if (i===0) return slope[0];
    if (i===slope.length) return slope[i-1];
    const a = slope[i-1], b = slope[i];
    return a*b<=0 ? 0 : 2*a*b/(a+b);
  });
  return slope.map((_,i)=>{
    const dt = stations[i+1]-stations[i], d = z[i+1]-z[i];
    const u = tangent[i]*dt, v = tangent[i+1]*dt;
    return new Vector4(z[i],u,3*d-2*u-v,u+v-2*d);
  });
}

export function doorCurves(vehicle: VehicleDefinition, front: Vector4, back: Vector4, sill: number, post: number) {
  const id = vehicle.edition ?? vehicle.id;
  const direct = vehicle.id in traces ? vehicle.id : id in traces ? id : undefined;
  const key = direct ? direct as Trace : relatives[id] ?? similar[id] ?? bodyTypes[vehicle.body] ?? 'm4';
  const [wheels,hinge,latch,centre] = traces[key];
  const direction = Math.sign(wheels[1]-wheels[0]);
  const spec = roadSpec(vehicle) ?? vehicle.suspension;
  const divided = post!==10;
  const plate = (!!vehicle.suspension && vehicle.body==='raid') || id==='wrangler318';
  const weight = plate ? 0 : direct ? 1 : relatives[id] ? .84 : .52;
  const square = ['wrangler','g63','bronco','jimny','mega','nomad','f150raptor','ae86'].includes(key);
  const rise = plate || square ? 0 : ['brz','comet','huracan','vortex','amggt3','a3sport'].includes(key) ? .034 : .016;
  const corners = new Vector4(rise,plate || square ? .044 : .084,
    plate || square ? .058 : ['brz','laurel','comet','p911','gt3rs'].includes(key) ? .185 : .115,0);

  // Use each shell's window attachment and available panel height. Transfer
  // the photographic rake only within the travel allowed by the existing sill.
  function fit(edge: Vector4, trace: number[], lift: number, side: number) {
    const [top,bottom,...x] = trace;
    const h = edge.w-sill-lift;
    const scale = direction*h/(bottom-top);
    // The Veyron and Huracán have long diagonal returns. At an Aventador's
    // intake the lower corner, in contrast, is constrained by the vent.
    const travel = !side ? .09 : !direct ? .035 : key==='aventador' ? .024
      : key==='veyron' || key==='huracan' || key==='p1' ? .36 : .145;
    const shift = MathUtils.clamp(edge.y+(x[4]-x[0])*scale-edge.x,-travel,travel);
    const end = edge.x+weight*shift;
    const points = stations.map((t,i)=>{
      const bend = scale*(x[i]-MathUtils.lerp(x[0],x[4],t));
      const bow = MathUtils.lerp(4*edge.z*t*(1-t),bend,weight);
      let z = MathUtils.lerp(edge.y,end,t)+bow;
      // Pull the lower return inboard of the wheel opening. The truck cab
      // ahead of the front axle and the short cage plates have bespoke cuts.
      if (side && t>0 && !plate && id!=='mammoth') {
        const flare = (side<0 ? frontFlare : rearFlare)[id];
        if (flare) return side*Math.min(side*z,flare[i-1]);
        if (!spec) return z;
        const y = Math.max(0,edge.w-t*h);
        const radius = spec.radius+(vehicle.suspension ? .106 : .069);
        const limit = spec.halfBase-Math.sqrt(Math.max(0,radius*radius-y*y));
        z = side*Math.min(side*z,limit);
      }
      return z;
    });
    edge.x = points[4];
    edge.z = points[2]-(edge.x+edge.y)*.5;
    return segments(points);
  }

  // Single cab pickups end at the donor's B-pillar. Four-door cars get
  // a separate centre trace aligned with their own window divider.
  const leading = fit(front,hinge,0,-1);
  const trailing = fit(back,!divided && centre ? centre : latch,rise,1);
  const fraction = MathUtils.clamp((post-front.y)/(back.y-front.y),0,1);
  corners.w = MathUtils.lerp(front.w,back.w,fraction);
  const middle = new Vector4(post-.038,post,0,corners.w);
  const joint = divided ? fit(middle,centre ?? traces.a6l[3],rise*MathUtils.smoothstep(fraction,0,1),0)
    : segments(stations.map(()=>post));
  return {curves:[...leading,...trailing,...joint],corners};
}
