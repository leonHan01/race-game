import * as THREE from 'three';
import type { VehicleMaterials } from './vehicle-model';
import { bikePart, blenderPart } from './blender-parts';
import { fitting, tube, tintGeometry, treadBlock, vehicleSurface as surface } from './vehicle-geometry';
import { van as vanCab } from '../content/utility-cabs.json';

type Point = [number, number, number];
type Add = (finish: keyof VehicleMaterials, shape: THREE.BufferGeometry, rigid?: boolean) => void;

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

/** Exposed headlamp buckets with folded lids and ribbed rectangular glass. */
export function addRetroBody(add: Add, detailed: boolean) {
  for (const side of [-1, 1]) {
    const x = side * 0.631;
    // Lower the hinge into the wedge-shaped nose, keeping the lens upright.
    for (const finish of ['popup-shell','popup-lid'] as const) {
      const part = blenderPart(finish,side<0);
      const pos = part.getAttribute('position');
      for (let i=0; i<pos.count; i++) {
        const hinge = THREE.MathUtils.clamp((pos.getZ(i)+1.914)/.43,0,1);
        const skirt = 1-THREE.MathUtils.smoothstep(pos.getY(i),1.095,1.216);
        pos.setY(i,pos.getY(i)-.113*hinge-.072*skirt);
      }
      part.computeVertexNormals();
      add(finish === 'popup-shell' ? 'trim' : 'paint',part,true);
    }
    if (detailed) {
      add('alloy', tintGeometry(fitting([0.337, 0.153, 0.024], [x, 1.242, -1.917], 0.008), '#798388'), true);
      add('light', fitting([0.294, 0.115, 0.018], [x, 1.245, -1.931], 0.006), true);
      for (let n = -2; n <= 2; n++) add('alloy', box(0.004, 0.112, 0.004, x + 0.049 * n, 1.245, -1.941), true);
      add('alloy', tintGeometry(box(0.046, 0.046, 0.01, side * 0.827, 0.966, -2.189), '#ff9b2b'));
    } else add('light', box(0.295, 0.115, 0.015, x, 1.245, -1.919), true);
  }
  add('trim', fitting([1.75, 0.089, 0.18], [0, 1.159, 1.964], 0.029));
  add('accent', box(1.67, 0.019, 0.012, 0, 1.173, 2.054));
}

/** Long glasshouse and a fin-up surfboard strapped to padded crossbars. */
export function addWagonBody(add: Add, detailed: boolean) {
  // The roof starts behind the windshield header. Both short stanchions
  // meet the rolled gutters, just outside the long centre crown.
  if (detailed) for (const side of [-1, 1]) {
    add('alloy', tintGeometry(tube([[side*.65,1.612,-.129],[side*.65,1.727,-.082],
      [side*.65,1.758,.55],[side*.65,1.724,1.382],[side*.65,1.604,1.517]],.023,10), '#96a3ab'));
  }
  const y = 1.883, center = 0.38;
  add('accent', blenderPart('surfboard').translate(0, y, center));
  add('trim', blenderPart('skeg').translate(0, y, center));
  for (const z of [-.04,1.095]) {
    for (const side of [-1,1]) add('trim',box(.073,.149,.093,side*.65,1.709,z));
    add('trim', box(1.446, 0.05, 0.08, 0, 1.798, z));
    if (detailed) {
      add('trim', fitting([0.51, 0.031, 0.099], [0, 1.831, z], 0.009));
      add('trim', surface(12, 1, (u, v) => {
        const angle = Math.PI * u;
        return [0.316 * Math.cos(angle), y + 0.046 * Math.sin(angle), z + 0.044 * (v - 0.5)];
      }));
      for (const side of [-1, 1]) {
        add('trim', box(0.024, 0.077, 0.044, side * 0.306, 1.854, z));
        add('alloy', box(0.035, 0.025, 0.055, side * 0.31, 1.86, z));
      }
    }
  }
}

/** Triangulated rear cage around a sloped radiator, with four driving lamps above the cab. */
export function addRaidBody(add: Add, detailed: boolean) {
  add('alloy', blenderPart('bash-plate'), true);
  // Give each straight tube its own two endpoints. A spline through
  // several welded corners used to bow away from the frame at the roof.
  const high: Point = [.738,1.806,.612], low: Point = [.738,1.139,1.929];
  add('accent',tube([[-high[0],high[1],high[2]],high],.048,1));
  const crossbar: Point = [0,1.243,1.722];
  add('trim',tube([[-high[0],crossbar[1],crossbar[2]],[high[0],crossbar[1],crossbar[2]]],.036,1));
  for (const side of [-1,1]) {
    const x = side*high[0];
    const joint: Point = [x,high[1],high[2]];
    add('accent',tube([[x,1.206,high[2]],joint],.046,1));
    add('accent',tube([joint,[side*low[0],low[1],low[2]]],.049,1));
    add('trim',tube([[x,high[1],.389],joint],.031,1));
    add('trim',tube([joint,crossbar],.027,1));
    if (detailed) {
      add('accent',new THREE.SphereGeometry(.052,8,5).translate(...joint));
      add('trim', tube([[side * 0.59, 0.468, -2.239], [side * 0.432, 0.806, -2.272],
        [side * 0.366, 0.856, -2.264], [0, 0.856, -2.264]], 0.038, 7), true);
      add('accent', new THREE.TorusGeometry(0.052, 0.016, 4, 10).translate(side * 0.39, 0.422, -2.285), true);
    }
    add('trim', box(0.08, 0.127, 0.095, side * 0.491, 1.842, -0.392));
  }
  // Faceted clamshell outside the stays. Each flank shares its top edge
  // with the deck, leaving a central cooling channel beneath the louvers.
  const deck = (z: number) => 1.86 - .506 * (z-.612);
  for (const side of [-1,1]) {
    add('paint',surface(2,2,(u,v) => {
      const z = [.443,.612,1.935][2*u];
      const top = u===0 ? 1.792 : deck(z)-.021;
      const edge = u===0 ? .787 : .814-.044*(z-.443)/1.492;
      return [side*(edge+.088*(1-v)),1.11+(top-1.11)*v,z];
    },side>0),true);
    add('paint',surface(1,6,(u,v) => {
      const z = .443+.169*u;
      return [side*v*(.787+.022*u),1.847+.013*u-(.055-.034*u)*v*v,z];
    },side<0),true);
    add('paint',surface(1,4,(u,v) => {
      const z = .612+1.323*u;
      return [side*(.814-.044*(z-.443)/1.492)*v,deck(z)-.021*v**2,z];
    },side<0),true);
    for (const at of [.667,.803,.939]) add('trim',surface(1,1,(u,v) => {
      const z = at+.091*u+.085*(1-v);
      const t = .43+.386*v;
      return [side*(.908-.088*t-.044*(z-.443)/1.492),1.11+(deck(z)-1.131)*t,z];
    },side>0),true);
  }
  for (let i=0; i<6; i++) {
    const z = .781+i*.149;
    add('trim', box(1.195,.024,.098,0,0,0).rotateX(.316).translate(0,deck(z)+.006,z),true);
  }
  // The sloped cooler sits on the inner returns of the two bed rails.
  add('trim',box(1.262,.143,1.104,0,0,0).rotateX(.249).translate(0,1.221,1.222));
  if (detailed) for (let i=-4;i<=4;i++) {
    add('alloy',tintGeometry(box(1.122,.023,.051,0,.076,i*.104)
      .rotateX(.249).translate(0,1.221,1.222),'#69777b'));
  }
  add('trim', box(1.116, 0.071, 0.128, 0, 1.876, -0.424));
  for (const x of [-0.398, -0.133, 0.133, 0.398]) {
    const sides = detailed ? 12 : 8;
    add('trim', new THREE.CylinderGeometry(0.123, 0.095, 0.152, sides, 1, !detailed)
      .rotateX(-Math.PI / 2).translate(x, 1.991, -0.426));
    add('light', new THREE.CircleGeometry(0.091, sides).rotateY(Math.PI).translate(x, 1.991, -0.506));
    if (detailed) {
      add('alloy', new THREE.RingGeometry(0.091, 0.114, sides).rotateY(Math.PI).translate(x, 1.991, -0.505));
      add('trim', box(0.012, 0.19, 0.009, x, 1.991, -0.512));
    }
  }
}

/** Stagger chunky shoulder blocks between sides without exceeding the contact radius. */
export function raidTread(side: number) {
  return Array.from({ length: 14 }, (_, i) => {
    const angle = (i + (side > 0 ? 0 : 0.5)) * Math.PI / 7;
    return treadBlock(0.086, 0.032, 0.12).rotateZ(-side * 0.58)
      .translate(side * 0.145, 0.418, 0).rotateX(angle);
  });
}

/** Raised soft top for the SOLAR roadster. */
function addSoftTop(add: Add, detailed: boolean) {
  // Fabric bows and a glazed rear curtain. Start exactly at the existing
  // windscreen header. The last bow clears both fixed rollover hoops.
  const bows: Point[] = [[.762,1.625,-.273],[.762,1.664,-.098],[.763,1.677,.223],
    [.767,1.665,.434],[.775,1.625,.602],[.792,1.54,.772],[.825,1.309,1.13],[.852,1.148,1.394]];
  const cloth = (i: number,x: number): Point => {
    const [w,y,z] = bows[i];
    return [x*w,y-.039*x*x-.027*x**8,z];
  };
  const span = detailed ? 12 : 6;
  add('trim',surface(5,span,(u,v) => cloth(Math.round(5*u),2*v-1)),true);
  add('glass',surface(1,span,(u,v) => cloth(5+u,.68*(2*v-1))),true);
  add('trim',surface(1,span,(u,v) => cloth(6+u,2*v-1)),true);
  for (const side of [-1,1]) {
    // The side pane shares the curved A-pillar of blender-classics.py
    // and the leading seam of the sail panel. Keep the sill level.
    add('glass',surface(2,detailed ? 8 : 4,(u,v) => {
      const [x,y] = cloth(Math.round(2*u),side);
      const t = .225+.775*v;
      const front = -.788+.515*t-.288*t*(1-t);
      return [x+side*((.137*(1-t)+.084*t*(1-t))*(1-u)+.048*(1-v)*u),
        1.128+(y-1.128)*v,front*(1-u)+u*(.223+.209*(1-v))];
    },side>0),true);
    add('trim',surface(1,3,(u,v) => cloth(5+u,side*(.68+.32*v)),side<0),true);
    add('trim',surface(5,2,(u,v) => {
      const [x,y,z] = cloth(2+Math.round(5*u),side);
      return [x+side*.048*(1-v),1.113+(y-1.113)*v,z+(1-v)*(.209-.22*u)];
    },side>0),true);
    add('trim',tube(bows.slice(0,4).map((_,i) => cloth(i,side)),.021,5),true);
  }
}

export function addRoadster(add: Add, detailed: boolean, animatedDriver: boolean, raised: boolean) {
  if (raised) addSoftTop(add,detailed);
  add('trim', box(1.28, 0.112, 1.046, 0, 0.774, 0));
  add('trim', fitting([1.475, 0.236, 0.261], [0, 1.072, -0.496], 0.061));
  add('trim', box(1.376, 0.404, 0.104, 0, 0.973, 0.515));
  add('trim', box(0.166, 0.153, 0.845, 0, 0.899, -0.02));
  for (const side of [-1, 1]) {
    const x = side * 0.348;
    add('trim', box(0.109, 0.298, 0.95, side * 0.633, 1.021, 0.02));
    add('trim', tube([[side*.809,1.123,-.687],[side*.723,1.146,-.47],
      [side*.723,1.146,.45],[side*.65,1.132,.601]],.021,detailed ? 9 : 3));
    if (detailed) {
      add('trim', blenderPart('bucket').translate(x, 0, 0));
      add('alloy', blenderPart('hoop').translate(x, 0, 0));
      add('trim', fitting([0.46, 0.11, 0.472], [x, 0.888, 0.033], 0.035));
      add('accent', fitting([0.19, 0.039, 0.046], [x, 1.416, 0.365], 0.012));
      for (const edge of [-1, 1]) {
        add('accent', tube([[x + edge * 0.13, 0.925, -0.121], [x + edge * 0.114, 0.945, 0.213],
          [x + edge * 0.118, 1.17, 0.274], [x + edge * 0.097, 1.307, 0.323]], 0.014, 6));
      }
      add('alloy', tube([[side * 0.619, 1.102, -0.142], [side * 0.619, 1.078, 0.105]], 0.014, 1));
    } else {
      add('trim', box(0.411, 0.41, 0.127, x, 1.116, 0.309));
      add('trim', box(0.239, 0.2, 0.111, x, 1.407, 0.4));
      add('trim', tube([[x - 0.19, 1.13, 0.58], [x - 0.16, 1.504, 0.58],
        [x + 0.16, 1.504, 0.58], [x + 0.19, 1.13, 0.58]], 0.038, 7));
    }
  }
  if (!animatedDriver) {
    // A helmet and shoulders remain visible over the sill, including on replay cars.
    const head: Point = [-0.348, 1.424, 0.12];
    add('trim', new THREE.SphereGeometry(1, detailed ? 12 : 8, 6)
      .scale(0.222, 0.22, 0.139).translate(-0.348, 1.103, 0.132));
    if (detailed) {
      // The crown stripe forms part of the helmet shell.
      for (const part of ['helmet', 'helmet-accent'] as const) {
        add('accent', bikePart(part).scale(0.76, 0.8, 0.71).translate(...head));
      }
    } else add('accent', new THREE.SphereGeometry(0.151, 8, 5).translate(...head));
    add('glass', new THREE.SphereGeometry(1, detailed ? 14 : 6, detailed ? 4 : 2, Math.PI * 1.025,
      Math.PI * 0.95, 1.057, 0.795).scale(0.158, 0.181, 0.175).translate(...head));
    if (!detailed) return;
    for (const side of [-1, 1]) {
      const hand: Point = [-0.351 + side * 0.144, 1.162, -0.243];
      add('trim', tube([[-0.348 + side * 0.147, 1.207, 0.148],
        [-0.348 + side * 0.226, 1.034, -0.052], hand], 0.058, 6));
      add('trim', new THREE.SphereGeometry(0.055, 7, 4).translate(...hand));
      add('accent', tube([[-0.348 + side * 0.13, 1.269, 0.192], [-0.348 + side * 0.12, 1.243, 0.047],
        [-0.348 + side * 0.072, 1.038, -0.012]], 0.021, 5));
    }
    // A tilted steering wheel, three spokes, instrument binnacle and a short shifter.
    const steering = (g: THREE.BufferGeometry) => g.rotateX(-0.49).translate(-0.351, 1.148, -0.248);
    add('trim', steering(new THREE.TorusGeometry(0.151, 0.019, 5, 20)));
    add('trim', steering(new THREE.CylinderGeometry(0.051, 0.035, 0.25, 12)
      .rotateX(Math.PI / 2).translate(0, 0, -0.111)));
    for (const angle of [0, Math.PI, -Math.PI / 2]) {
      add('alloy', steering(box(0.116, 0.027, 0.016, 0.093, 0, 0).rotateZ(angle)));
    }
  }
  add('trim', fitting([0.384, 0.117, 0.16], [-0.35, 1.18, -0.449], 0.038));
  for (const x of [-0.431, -0.27]) {
    add('alloy', new THREE.RingGeometry(0.049, 0.058, 14).translate(x, 1.167, -0.366));
    add('accent', box(0.042, 0.007, 0.008, 0.021, 0, 0).rotateZ(0.84).translate(x, 1.167, -0.362));
  }
  add('alloy', tube([[0, 0.966, -0.1], [0, 1.071, -0.078]], 0.013, 1));
  add('trim', new THREE.SphereGeometry(0.035, 8, 4).translate(0, 1.077, -0.078));
}

/** Fit the cargo-door hardware to the continuous Blender van side. */
export function addVan(add: Add, detailed: boolean) {
  // The centre split follows the rake of the glazed tailgate.
  add('trim',surface(1,1,(u,v) => [u*.013-.0065,1.088+v*1.035,2.118-.067*v]),true);
  add('brake',box(.465,.038,.027,0,2.107,2.052),true);
  for (const side of [-1,1]) {
    // Follow the rolled door jamb in blender-utility.py. The old straight
    // strip sank into the door at the foot of the window.
    const stack = (x: number, y: number, depth: number): Point => {
      const t = (y-1.092)/(vanCab.roofHeight-1.092);
      const w = THREE.MathUtils.lerp(vanCab.baseWidth,vanCab.roofWidth,t)+.024*Math.sin(Math.PI*t);
      const edge = .079+.063*Math.max(0,1-(y-1.092)/.44);
      const z = THREE.MathUtils.lerp(vanCab.rearBase,vanCab.roofRear,t)+.042*(1-x*x)*(1-t);
      return [side*w*x*.979,y,z-edge*(w*x)**6+depth];
    };
    add('trim',surface(3,8,(u,v) => stack(.818+.131*u,1.122+.793*v,.013),side<0),true);
    add('brake',surface(3,detailed ? 14 : 8,(u,v) => {
      const edge = (2*v-1)**8;
      const width = .052-.031*edge;
      return stack(.903+width*(u-.5),1.154+.704*v,.022+.006*Math.sin(Math.PI*u));
    },side<0),true);
    if (detailed) for (const y of [1.162,1.825]) {
      add('brake',surface(4,2,(u,v) => stack(.842+.067*u,y+.022*v,.026),side<0),true);
    }
    for (const y of [1.32,1.56]) {
      add('alloy',tintGeometry(surface(3,1,(u,v) => stack(.841+.093*u,y+.05*v,.026),side<0),
        y<1.5 ? '#d7dfdf' : '#ec803d'),true);
    }
    if (!detailed) continue;
    // Carry the graphics around the rolled shoulder instead of mounting
    // another box on the rear quarter.
    const sidePanel = (y: number,z: number): Point => {
      const t = (y-1.092)/(2.161-1.092);
      return [side*(.985-.068*t+.024*Math.sin(Math.PI*t)+.007),y,z];
    };
    add('accent',surface(1,2,(u,v) => sidePanel(1.288+.091*v,.197+1.433*u),side>0),true);
    for (let i=0;i<3;i++) {
      add('accent',surface(2,6,(u,v) => sidePanel(1.485+.473*v,
        .51+.367*i+.185*u+.24*Math.abs(2*v-1)),side>0),true);
    }
    add('trim',surface(1,6,(u,v) => sidePanel(1.149+.879*v,.159+.012*u),side>0),true);
    add('trim',box(.02,.038,1.45,side*.986,1.414,1.061),true);
    add('trim',fitting([.038,.166,.05],[side*.983,1.25,.292],.009),true);
    for (const y of [1.239,1.921]) {
      add('alloy',fitting([.102,.068,.054],[side*.8,y,y<1.5 ? 2.057 : 2.029],.012),true);
    }
    for (const x of [.229,.498,.72]) {
      add('paint',tube([[side*x,2.242-x*.028,-.657],
        [side*x,2.262-x*.028,.596],[side*x,2.239-x*.028,1.916]],.02,6),true);
    }
  }
  if (detailed) add('trim', fitting([.193,.051,.046],[-.143,1.322,2.097],.014),true);
}

/** Narrow canopy, central air intake and a fin running into a suspended rear wing. */
export function addPrototype(add: Add, detailed: boolean) {
  add('paint', detailed ? blenderPart('ram-air').translate(0, 1.659, 0)
    : new THREE.SphereGeometry(1,8,5).scale(.222,.156,.438).translate(0,1.65,.122));
  add('trim', new THREE.CircleGeometry(1, detailed ? 20 : 10).scale(0.179, 0.073, 1)
    .rotateY(Math.PI).translate(0, 1.683, -0.284));
  add('accent', blenderPart('dorsal'));
  for (const side of [-1, 1]) {
    if (detailed) {
      add('trim', blenderPart('wing-hook', side < 0), true);
      add('accent', blenderPart('wing-tip', side < 0), true);
    } else {
      add('trim', box(0.05, 0.59, 0.16, side * 0.58, 1.433, 1.728), true);
      add('trim', box(0.04, 0.234, 0.41, side * 1.062, 1.715, 1.902), true);
    }
  }
}
