import * as THREE from 'three';
import { tintGeometry, vehicleSurface as surface } from './vehicle-geometry';
import type { VehicleMaterials } from './vehicle-model';

type XY = [number, number];
type Add = (key: keyof VehicleMaterials, part: THREE.BufferGeometry) => void;
type Panel = (points: XY[], z: number, front: boolean) => THREE.BufferGeometry;

interface Fascia {
  /** Height and half-width of the opening, measured upwards from the chin. */
  grille: XY[];
  duct: XY[];
  lamp: XY[];
  guide: XY[];
  projector: XY;
}

const profiles: Record<'swift' | 'falcon' | 'coast' | 'solar', Fascia> = {
  swift: {
    grille: [[.421,.391],[.433,.461],[.468,.513],[.551,.557],[.603,.556],[.808,.445],[.821,.423]],
    duct: [[.618,.469],[.669,.638],[.854,.686],[.899,.664],[.89,.474],[.843,.437],[.689,.439]],
    lamp: [[.477,.855],[.553,.946],[.696,1.029],[.791,1.03],[.86,.979],[.861,.845],[.718,.815],[.546,.827]],
    guide: [[.536,.867],[.623,.961],[.733,.978],[.813,.974],[.821,.948],[.722,.953],[.635,.938],[.568,.852]],
    projector: [.725,.894],
  },
  falcon: {
    grille: [[.354,.434],[.394,.493],[.662,.546],[.685,.632],[.719,.632],[.796,.563],[.811,.497]],
    duct: [[.553,.406],[.59,.637],[.863,.658],[.913,.439],[.871,.394]],
    lamp: [[.373,.88],[.552,.948],[.843,1.027],[.88,.992],[.845,.872],[.701,.833],[.48,.855]],
    guide: [[.468,.883],[.593,.928],[.842,1.004],[.825,.971],[.604,.906],[.503,.87]],
    projector: [.706,.903],
  },
  coast: {
    grille: [[.402,.418],[.424,.479],[.742,.662],[.774,.662],[.862,.506],[.872,.446]],
    duct: [[.531,.423],[.692,.691],[.832,.743],[.902,.709],[.919,.444],[.857,.411]],
    lamp: [[.403,.999],[.68,1.009],[.883,1.026],[.863,.882],[.626,.846],[.524,.945]],
    guide: [[.491,.991],[.868,.988],[.863,.958],[.659,.954],[.604,.961],[.542,.973]],
    projector: [.696,.914],
  },
  solar: {
    grille: [[.413,.275],[.419,.354],[.442,.427],[.51,.498],[.617,.565],[.707,.592],[.729,.568],[.752,.415]],
    duct: [[.709,.637],[.777,.609],[.878,.472],[.784,.505]],
    lamp: [[.41,.875],[.571,.938],[.73,.997],[.858,.994],[.82,.896],[.751,.864],[.597,.869]],
    guide: [[.483,.892],[.718,.984],[.821,.979],[.804,.953],[.727,.958],[.568,.904]],
    projector: [.706,.921],
  },
};

export type RoadFascia = keyof typeof profiles;

/** Fit the inserts in the same panel coordinates as the bumper. The body
 * builder wraps the complete assembly around the two front corners. */
export function addRoadFascia(id: RoadFascia, front: number, detailed: boolean, add: Add, panel: Panel) {
  const { grille, duct, lamp, guide, projector } = profiles[id];
  const [low] = grille[0], [high] = grille[grille.length-1];
  const span = (y: number) => {
    const i = grille.findIndex(([level]) => level >= y);
    if (i < 0) return grille[grille.length-1][1];
    if (!i) return grille[0][1];
    const [a,w] = grille[i-1], [b,r] = grille[i];
    return THREE.MathUtils.lerp(w,r,(y-a)/(b-a));
  };
  const alloy = (part: THREE.BufferGeometry, tint: string) => add('alloy', tintGeometry(part,tint));
  const opening = grille.map(([y,x]): XY => [x,y]);
  const outline: XY[] = [...opening, ...opening.slice().reverse().map(([x,y]): XY => [-x,y])];
  add('trim', surface(grille.length-1,1,(u,v) => {
    const [y,x] = grille[Math.round(u*(grille.length-1))];
    return [(2*v-1)*x,y,front-.012];
  }));
  if (detailed) {
    // Return the outer edge into the bumper. A separate inner bevel keeps
    // a narrow specular line all the way around the intake.
    const edge = (scale: number, depth: number, i: number): [number,number,number] => {
      const [x,y] = outline[i%outline.length];
      return [scale*x,(low+high)/2+(y-(low+high)/2)*scale,front-depth];
    };
    add(id === 'solar' ? 'paint' : 'trim',surface(outline.length,2,(u,v) => {
      const [k,d] = [[.977,.024],[1.024,.036],[1.048,-.012]][2*v];
      return edge(k,d,Math.round(u*outline.length));
    }));
    alloy(surface(outline.length,1,(u,v) =>
      edge(.963+.026*v,.017+.012*v,Math.round(u*outline.length))), id === 'solar' ? '#313940' : '#65717a');
    if (id === 'solar') {
      for (const y of [.493,.578,.665]) {
        alloy(surface(1,2,(u,v) => [(2*u-1)*span(y)*.962,y+.013*v,front-.016-.006*Math.sin(v*Math.PI)],true),'#58616a');
      }
    } else if (id === 'falcon') {
      for (let j=0; j<7; j++) {
        const y=.404+j*.023;
        alloy(surface(1,2,(u,v) => [(2*u-1)*.395,y+.015*v,front-.018-.006*Math.sin(v*Math.PI)],true),'#97a5ae');
      }
      for (let j=0; j<4; j++) {
        const y=.611+j*.047;
        const width = span(y)-.046;
        alloy(surface(1,2,(u,v) => [(2*u-1)*width,y+.011*v,front-.019-.007*Math.sin(v*Math.PI)],true),'#3b4550');
      }
      for (const x of [-.394,-.172,.172,.394]) add('trim',new THREE.BoxGeometry(.014,.186,.017).translate(x,.476,front-.022));
    } else {
      // Stagger adjacent rows of the expanded metal grille.
      const rows = id === 'swift' ? 8 : 9;
      const pitch = (high-low-.065)/(rows-1);
      for (let row=0; row<rows; row++) {
        const y = low+.029+row*pitch;
        const n = 2*Math.floor((Math.min(span(y-.024),span(y+.024))-.027)/.028);
        alloy(surface(n,1,(u,v) => {
          const i = Math.round(n*u)-n/2;
          const phase = (Math.abs(i)+2*row)%4;
          const dy = phase === 0 ? .5 : phase === 2 ? -.5 : 0;
          return [i*.028,y+dy*pitch+.008*v,front-.018-.004*v];
        },true),'#56606a');
      }
    }
  }

  for (const side of [-1,1]) {
    const face = (p: XY[], depth: number) => panel(p.map(([x,y]) => [side*x,y]),front-depth,true);
    add('trim',face(duct,.017));
    add('trim',face(lamp,.021));
    add('light',face(guide,.042));
    if (!detailed) continue;
    const ring = (x: number,y: number,r0: number,r1: number,depth: number) =>
      surface(16,1,(u,v) => {
        const a=2*Math.PI*u, r=r0+(r1-r0)*v;
        return [side*(x+r*Math.cos(a)),y+r*Math.sin(a),front-depth+.004*v];
      },side<0);
    const [x,y] = projector;
    const radius = id==='swift' ? .059 : id==='solar' ? .049 : .041;
    alloy(ring(x,y,.001,radius,.031),'#324657');
    alloy(ring(x,y,radius*.72,radius,.038),'#b0bcc2');
    add('light',ring(x,y,.001,radius*.43,.041));
    if (id==='swift') {
      alloy(ring(.765,.542,.047,.077,.029),'#495157');
      alloy(ring(.765,.542,.028,.046,.036),'#a3b2be');
      add('light',ring(.765,.542,.001,.026,.037));
      add('light',face([[.789,.85],[.825,.862],[.838,.944],[.816,.958]],.036));
    } else if (id==='falcon') {
      add('trim',face([[0,.854],[.444,.852],[.561,.895],[.354,.888],[0,.883]],.016));
      add('light',face([[.592,.875],[.805,.876],[.837,.967],[.851,.968],[.825,.858],[.647,.853]],.033));
      for (const h of [.446,.506,.566]) alloy(face([[.662,h],[.867,h],[.863,h+.014],[.669,h+.014]],.027),'#53606b');
    } else if (id==='coast') {
      for (let i=0; i<5; i++) {
        const u = .731+.024*i;
        add('light',face([[u,.902],[u+.012,.902],[u+.026,.944],[u+.014,.944]],.034));
      }
      alloy(face([[.627,.423],[.836,.678],[.846,.678],[.882,.423],[.857,.426],[.828,.632],[.657,.426]],.029),'#4a545e');
    } else {
      alloy(face([[.739,.594],[.845,.495],[.822,.531],[.779,.586]],.024),'#63717c');
    }
  }
}
