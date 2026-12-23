import * as THREE from 'three';
import { addProjector, lampSeat } from './lamp-geometry';
import { tintGeometry, vehicleSurface as surface } from './vehicle-geometry';
import type { VehicleMaterials } from './vehicle-model';

type XY = [number,number];
type Add = (key: keyof VehicleMaterials, geometry: THREE.BufferGeometry) => void;
type Panel = (points: XY[], z: number, front: boolean) => THREE.BufferGeometry;

// One half of the front and rear assemblies. The caller rolls the corner
// around the bumper after each layer is seated in the painted panel.
export function addUtilityLighting(body: 'truck' | 'suv' | 'raid' | 'van', side: number,
  front: number, rear: number, detailed: boolean, add: Add, panel: Panel) {
  const face = (p: XY[], depth: number, back=false) =>
    panel(p.map(([x,y]) => [side*x,y]),back ? rear+depth : front-depth,!back);
  const alloy = (part: THREE.BufferGeometry, tint: string) => add('alloy',tintGeometry(part,tint));
  const optic = (x: number, y: number, radius: number) =>
    addProjector(add,side*x,y,radius,front-.029);
  const lens = (x: number,y: number,xx: number,yy: number,width: number,depth=.046) => {
    const dx = xx-x, dy = yy-y;
    const length = Math.hypot(dx,dy);
    add('brake',surface(detailed ? 10 : 2,detailed ? 4 : 1,(u,v) => {
      // The deep sides of the stop lens meet the housing. Preserve the
      // installed height of the centre and taper into both end caps.
      const t = 2*v-1, tip = (2*u-1)**10;
      const offset = .5*t*width*Math.sqrt(1-.906*tip);
      const seat = body === 'truck' ? .054 : body === 'raid' ? .031 : .035;
      const z = detailed ? THREE.MathUtils.lerp(depth+.0054,seat,Math.max(t**4,tip)) : depth;
      return [side*(x+u*dx-offset*dy/length),y+u*dy+offset*dx/length,rear+z];
    },side<0));
  };
  if (body==='truck') {
    // Paired projector wells inside a broad C-shaped light guide.
    add('trim',lampSeat(face([[.571,.953],[.783,1.03],[.889,1.024],[.91,.982],[.908,.715],
      [.867,.681],[.596,.675],[.583,.773]],.023)));
    add('light',face([[.604,.934],[.781,1.012],[.876,1.001],[.887,.719],
      [.666,.696],[.666,.722],[.863,.746],[.856,.978],[.783,.981],[.615,.911]],.043));
    if (detailed) {
      optic(.798,.919,.053);
      optic(.798,.798,.045);
      add('trim',face([[.59,.601],[.886,.657],[.904,.585],[.85,.523],[.613,.523]],.027));
      alloy(face([[.672,.596],[.86,.627],[.84,.586],[.696,.565]],.035),'#4a555b');
    }
    // Raised vertical housing with a notch at the tailgate fold.
    const wrap: XY[] = [[.716,.719],[.89,.728],[.9,1.101],[.876,1.147],[.724,1.144],[.7,1.071],[.7,.992],[.763,.917],[.71,.859]];
    add('trim',lampSeat(face(wrap,.055,true)));
    lens(.864,.757,.864,1.102,.038,.069);
    lens(.724,1.102,.862,1.102,.058,.069);
    lens(.732,.758,.862,.758,.069,.069);
    lens(.73,.768,.813,.848,.047,.07);
    lens(.721,1.081,.803,.975,.041,.07);
    if (detailed) alloy(face([[.791,.866],[.837,.866],[.837,.96],[.791,.96]],.073,true),'#d8e2e3');
    return;
  }
  if (body==='suv') {
    // The broad lamps sit above an outboard continuation of the grille.
    add('trim',lampSeat(face([[.549,1.024],[.903,1.039],[.913,.876],[.591,.869]],.021)));
    add('light',face([[.584,.976],[.888,1.016],[.891,.986],[.601,.949]],.039));
    add('trim',face([[.547,.909],[.817,.888],[.758,.557],[.532,.543]],.017));
    if (detailed) {
      for (const x of [.645,.738,.825]) optic(x,.924,.036);
      for (const y of [.601,.681,.761,.839]) {
        const x = .718+(y-.6)*.204;
        alloy(face([[.58,y],[x,y+.014],[x,y+.04],[.58,y+.023]],.032),'#9aa7ae');
      }
      add('trim',face([[.68,.497],[.832,.535],[.866,.493],[.835,.432],[.717,.431]],.101));
      alloy(face([[.711,.494],[.82,.507],[.813,.469],[.729,.469]],.112),'#93a8b5');
    }
    const outline: XY[] = [[.37,1.048],[.79,1.06],[.881,1.031],[.917,.887],[.478,.872]];
    add('trim',lampSeat(face(outline,.028,true)));
    if (detailed) alloy(face([[.415,1.034],[.814,1.038],[.868,1.01],[.885,.933],[.47,.918]],.036,true),'#721827');
    lens(.419,1.011,.842,1.014,.033);
    lens(.461,.936,.855,.949,.032);
    lens(.414,1.013,.465,.936,.044);
    if (detailed) alloy(face([[.488,.892],[.881,.903],[.873,.925],[.473,.912]],.042,true),'#d4dade');
    return;
  }
  if (body==='raid') {
    add('trim',lampSeat(face([[.456,.969],[.903,1.049],[.935,1.007],[.768,.922],[.543,.914]],.023)));
    add('light',face([[.509,.968],[.89,1.029],[.874,.998],[.692,.946],[.578,.944]],.041));
    add('trim',face([[.447,.844],[.754,.87],[.69,.657],[.524,.636]],.022));
    if (detailed) {
      optic(.607,.759,.069);
      add('accent',face([[.478,.646],[.68,.665],[.746,.859],[.769,.862],[.705,.639],[.472,.606]],.032));
      for (let i=0;i<4;i++) {
        const x=.61+.045*i;
        add('light',face([[x,.929],[x+.022,.93],[x+.035,.954],[x+.009,.951]],.035));
      }
    }
    add('trim',lampSeat(face([[0,.905],[.874,.886],[.919,.938],[.885,1.031],[0,1.05]],.032,true)));
    lens(.065,.957,.428,.959,.034);
    for (const x of [.476,.607,.737]) lens(x,.958,x+.096,.957,.028);
    add('trim',face([[.533,.836],[.863,.861],[.893,.652],[.659,.633]],.028,true));
    if (detailed) for (let i=0;i<5;i++) {
      const y=.67+.035*i,x=.65-.019*i;
      alloy(face([[x,y],[.864,y+.017],[.861,y+.031],[x,y+.015]],.037,true),'#515d63');
    }
    return;
  }
  // The van's tall stop lamps are already fitted to the two door pillars
  // by addVan. Keep the lower door skins and their centre seam clear.
  add('trim',lampSeat(face([[.354,.966],[.863,1.049],[.909,1.017],[.881,.861],[.673,.876],[.515,.909]],.019)));
  add('light',face([[.449,.972],[.859,1.014],[.87,.883],[.693,.903],
    [.835,.913],[.838,.973],[.455,.934]],.038));
  add('trim',face([[0,.422],[0,.545],[.668,.56],[.909,.646],[.91,.425]],.024));
  add('trim',face([[.588,.477],[.624,.684],[.857,.695],[.912,.612],[.881,.452]],.028));
  if (detailed) {
    optic(.763,.933,.039);
    optic(.773,.564,.052);
    alloy(face([[.554,.934],[.652,.942],[.627,.914],[.563,.919]],.029),'#c4ccd3');
    add('trim',face([[0,.86],[.008,.86],[.008,1.134],[0,1.134]],.012,true));
    add('trim',face([[0,.655],[.008,.655],[.008,.683],[0,.683]],.012,true));
    alloy(face([[.521,.538],[.768,.536],[.75,.561],[.532,.568]],.101,true),'#a8191a');
  }
}
