import * as THREE from 'three';
import { tintGeometry, vehicleSurface as surface } from './vehicle-geometry';
import type { VehicleMaterials } from './vehicle-model';

type Add = (key: keyof VehicleMaterials, geometry: THREE.BufferGeometry) => void;

/** Rear cooling outlets follow the bumper roll through the body builder.
 * Leave the centre clear for the plate recess and its mounting frame. */
export function addSportsRear(style: 'coupe' | 'supercar' | 'prototype', rear: number, detailed: boolean, add: Add) {
  const prototype = style === 'prototype';
  const tint = (g: THREE.BufferGeometry, color: string) => add('alloy',tintGeometry(g,color));
  if (style === 'coupe') {
    // A deep centre pocket and a recessed rain light.
    add('trim',surface(6,2,(u,v) => {
      const x = 2*u-1;
      return [x*(.122+.115*v),.284+.218*v+.016*x*x,rear+.082-.012*v];
    }));
    if (detailed) {
      for (let row=0; row<3; row++) for (let col=0; col<4+row; col++) {
        const x = (col-(3+row)/2)*.04;
        tint(new THREE.CircleGeometry(.011,6).translate(x,.362+.038*row,rear+.091-.002*row),'#b83427');
      }
    }
    for (const side of [-1,1]) add('trim',surface(detailed ? 6 : 2,1,(u,v) =>
      [side*(.883+.025*u+.025*v),.727+.216*u,rear+.028+.008*v],side>0));
    return;
  }

  // Both mid-engined cars expel heat across the back. The prototype's
  // opening extends down to the diffuser and turns up behind each pod.
  const top = prototype ? 1.008 : .889, bottom = prototype ? .598 : .681;
  const width = prototype ? .879 : .869;
  const grid = detailed ? 12 : 5;
  for (const side of [-1,1]) {
    add('trim',surface(grid,2,(u,v) => {
      const x = THREE.MathUtils.lerp(.261,width-.018*(2*v-1)**6,u);
      return [side*x,THREE.MathUtils.lerp(bottom,top,v),rear+(prototype ? .066-.018*v : .034)];
    },side<0));
    if (prototype) {
      // A slim outer stop light follows the upright edge of the duct.
      add('brake',surface(detailed ? 12 : 3,detailed ? 3 : 1,(u,v) => {
        const radius = .022-.009*(2*u-1)**8;
        return [side*(.842+.011*u+radius*(2*v-1)),.632+.364*u,
          rear+.095-.036*u+.007*Math.sin(v*Math.PI)];
      },side>0));
      if (!detailed) continue;
      tint(surface(3,3,(u,v) =>
        [side*(.756+.036*u),.615+.397*v,rear+.107-.029*v+.018*Math.sin(Math.PI*u)],side<0),'#525c62');
      // Carbon fences taper into the floor and rise under the heat outlet.
      for (const x of [.294,.562]) {
        tint(surface(4,3,(u,v) => {
          const [dx,dz]=[[-.012,-.068],[-.009,0],[.009,0],[.012,-.068]][Math.round(v*3)];
          // Tuck the foot into the ramp and meet the duct just below its lip.
          return [side*(x+dx),.26+.328*u,rear+.051+.029*u*(2-u)+dz];
        },side>0),'#56606b');
      }
    } else if (detailed) {
      for (let j=0; j<5; j++) {
        const y = .702+.039*j;
        tint(surface(24,1,(u,v) => {
          const sign = (Math.round(24*u)+j)%2;
          return [side*(.272+.557*u),y+.033*(sign-.5)+.01*v,rear+.044-.005*v];
        },side<0),'#60717c');
      }
      // Squared exhaust recess with a rolled upper edge.
      add('trim',surface(7,2,(u,v) => {
        const [x,y] = [[.491,.334],[.511,.539],[.533,.57],[.561,.578],
          [.791,.578],[.823,.564],[.849,.536],[.87,.334]][Math.round(u*7)];
        return [side*(.68+(x-.68)*(1+.09*v)),.445+(y-.445)*(1+.14*v),rear+.094-.034*v*v];
      },side<0));
    }
  }
  add('trim',surface(grid,1,(u,v) =>
    [(2*u-1)*.268,.851+v*(top-.851),rear+(prototype ? .049 : .036)]));
  if (!prototype) return;
  add('trim',surface(grid,1,(u,v) =>
    [(2*u-1)*.85,.309+v*.37,rear+.087-.013*v]));
  if (detailed) {
    // Recessed recovery loop above the splitter.
    tint(surface(14,1,(u,v) => {
      const a = u*Math.PI;
      return [(.066+.016*v)*Math.cos(a),.563-(.091+.016*v)*Math.sin(a),rear+.109];
    }),'#e44514');
    for (const x of [-.074,.074]) tint(new THREE.BoxGeometry(.016,.065,.022)
      .translate(x,.595,rear+.099),'#e44514');
  }
}
