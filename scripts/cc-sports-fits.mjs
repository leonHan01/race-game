import * as T from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

// Source-specific coordinates and primitive selections for the sports cars.
// Indices refer to the files pinned in cc-sports-sources.json.
export const sportsFits = {
  aventador: {
    ids:['aventador'], scale:324.47263866564, x:1.5, front:968.5, rear:-1868, hub:-246, roof:614,
    width:1063, hinge:-.878, glassEnd:.246, paint:[0], glass:[38], skip:[2,4,7,12,15,17,20,32,35],
    finish:{1:'Bright rim',3:'Recess',5:'Forged',6:'Bright rim',8:'Brake',9:'Brake',10:'Brake',
      11:'Brake',13:'Recess',16:'Forged',21:'Bright rim',22:'Bright rim',24:'Forged',25:'Recess',
      26:'Bright rim',28:'Recess',29:'Recess',30:'Daylight',31:'Bright rim',33:'Graphite',39:'Recess'},
    rate:(mat,n)=>mat==='paint'?.96:n>10000?.35:.58,
  },
  p1: {
    ids:['p1'], scale:964.5806121398535, yaw:Math.PI, front:1310.5, rear:-1595.5, hub:352, roof:1285,
    width:1061, hinge:-.898, glassEnd:.32, paint:[13], glass:[19], skip:[1,6,14,16,17,23,28,32,51],
    // Omit the hubs, brake discs and suspension links attached to the source rig.
    omit:i=>i>=214&&i<346 || i>=349&&i<=357 || i>=369&&i<=376 || i>=382&&i<=388 || i>=406,
    finish:{2:'Graphite',3:'Recess',4:'Forged',5:'Recess',7:'Forged',8:'Forged',10:'Recess',
      11:'Graphite',12:'Recess',18:'Recess',20:'Brake',21:'Recess',27:'Bright rim',29:'Daylight',
      30:'Bright rim',31:'Garnet lens',39:'Bright rim'},
    rate:(mat,n)=>mat==='paint'?.84:n>2000?.225:.46,
  },
  jesko: {
    ids:['jesko'], scale:17.99129946573953, yaw:Math.PI, x:-.3, front:1459.5, rear:-1468, hub:379, roof:1296,
    width:1093, hinge:-.758, glassEnd:.418, paint:[20], glass:[10], skip:[4,5,6,18],
    finish:{0:'Graphite',1:'Garnet lens',2:'Bright rim',3:'Recess',7:'Daylight',8:'Forged',
      9:'Bright rim',11:'Recess',12:'Brake',15:'Brake',16:'Garnet lens',17:'Recess',19:'Graphite',21:'Forged'},
    rate:()=>1,
  },
  veyron: {
    ids:['veyron'], scale:307.61023910833586, yaw:-Math.PI/2, front:1486, rear:-1540, hub:0, roof:986,
    width:1088, hinge:-.84, paint:[2,17], glass:[15], skip:[7,8,9,11,12,16,22], last:181,
    omit:i=>i>=4&&i<22 || i>=34&&i<52 || [67,79,85,90,91,102,104,105,118].includes(i),
    grille:i=>i>=69&&i<=74 || i>=95&&i<=99,
    finish:{0:'Recess',1:'Graphite',3:'Recess',4:'Recess',5:'Forged',6:'Bright rim',10:'Bright rim',
      13:'Brake',14:'Daylight',18:'Forged',19:'Recess',20:'Recess',21:'Garnet lens',23:'Recess',
      24:'Graphite',25:'Recess',26:'Recess',27:'Bright rim',28:'Bright rim',29:'Smoked'},
    rate:(mat,n)=>mat==='paint'?.339:mat==='Tinted glass'?.16:n>1000?.059:.25,
  },
};

// The Veyron has hundreds of thousands of individual grille wires.
// Keep the silhouette of each opening, split at the centre line, and
// recess a solid dark insert a few millimetres behind the chrome lip.
export function grilleInserts(groups) {
  const pieces=[];
  for (const [key,points] of groups) {
    const g=new ConvexGeometry(points);
    g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    g.computeBoundingBox();
    pieces.push({g,idx:key,k:3,mat:'Recess',box:g.boundingBox});
  }
  return pieces;
}

export function sportsDetails(key,spec,add) {
  const y=h=>h-spec.radius;
  if(key==='p1') {
    // Retain the raised carbon wing in the project's track configuration.
    for(const sign of [-1,1]) {
      add(new T.BoxGeometry(.033,.353,.083).rotateX(.5)
        .translate(sign*.411,y(.797),1.852),'Graphite');
    }
    const blade=new T.BoxGeometry(1.64,.034,.322,32,1,8);
    const p=blade.attributes.position;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i)/.82,z=p.getZ(i)/.161;
      p.setXYZ(i,x*.82,p.getY(i)*(1-.73*z*z)+.026*z+.014*z*z+.045*x*x,p.getZ(i)-.154*x*x);
    }
    blade.computeVertexNormals();
    add(blade.translate(0,y(.958),1.984),'Graphite');
  }
  if(key==='jesko') {
    // Follow the trailing edge of the bowed wing with the stock pinstripe.
    const edgePoints=[[0,1.048,2.093],[.094,1.048,2.093],[.178,1.049,2.089],
      [.271,1.051,2.073],[.381,1.056,2.037],[.538,1.065,1.969],[.635,1.072,1.924],[.778,1.085,1.855]];
    const points=edgePoints.map(([x,h,z])=>new T.Vector3(x,y(h),z));
    const path=new T.CatmullRomCurve3([...points.slice(1).reverse().map(p=>p.clone().setX(-p.x)),...points]);
    add(new T.TubeGeometry(path,52,.006,6),'Acid green');
    for(const sign of [-1,1]) {
      // The rocker edge follows the inward taper of the carbon skirt.
      const edge=new T.BoxGeometry(.018,.012,1.59,1,1,24);
      const p=edge.attributes.position;
      for(let i=0;i<p.count;i++) {
        const z=p.getZ(i)-.106;
        p.setXYZ(i,p.getX(i)+sign*(.977-.017*z+.016*z*z),p.getY(i)+y(.125),z);
      }
      edge.computeVertexNormals();
      add(edge,'Acid green');
    }
  }
}
