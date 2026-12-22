import { MathUtils, Vector3, type BufferGeometry } from 'three';
import { AXLES, archFlare } from '../content/wheel-layout';
import type { VehicleDefinition } from '../content/vehicles';

type Point = [number, number, number];
type Classic = VehicleDefinition & { body: 'muscle' | 'retro' | 'roadster' };
export const classicBody = (v: VehicleDefinition): v is Classic =>
  v.body === 'muscle' || v.body === 'retro' || v.body === 'roadster';

const { smoothstep, lerp } = MathUtils;

/** In plan view the arches swell out of a straight centre panel. The
 * height of the shoulder is independent of both wheel openings. */
export function classicWidth(z: number, car: Classic) {
  const axle = AXLES[z < 0 ? 0 : 1];
  const end = smoothstep(Math.abs(z),1.6,2.16);
  const flare = 1-smoothstep(Math.abs(z-axle),.035,car.body === 'retro' ? .74 : .93);
  const waist = car.body === 'roadster' ? .047 : car.body === 'muscle' ? .012 : 0;
  return 1.005-waist + flare*(archFlare(car,z>0)+waist) - (.075-waist)*end;
}

export function classicSection(z: number, car: Classic, bottom: number, tuck: number): Point[] {
  const muscle = car.body === 'muscle', wedge = car.body === 'retro';
  const w = classicWidth(z,car);
  const nose = smoothstep(-z,1.44,2.16), tail = smoothstep(z,1.55,2.12);
  // One continuous crease from lamp to lamp. Ease the last few inches
  // into the bumpers, without carrying either arch over the bonnet.
  const shoulder = muscle ? 1.106+.017*z+.047*smoothstep(z,.28,1.09)-.119*tail-.042*nose
    : wedge ? 1.045+.026*z-.044*tail
    : 1.031+.018*z+.041*smoothstep(z,.19,1.1)-.074*tail-.02*nose;
  const hood = smoothstep(-z,.51,1.27)*(1-nose);
  const crown = muscle ? 1.201+.009*z-.064*nose-.056*tail
    : wedge ? 1.122+.025*z-.038*tail
    : 1.117+.009*z-.038*nose-.035*hood+.065*smoothstep(z,.22,1.22)-.071*tail;
  const door = 1-smoothstep(Math.abs(z),.55,.988);
  const press = (muscle ? .036 : wedge ? .012 : .021)*door;
  const rail = w-(muscle ? .041 : wedge ? .023 : .044);
  const deck = (x: number) => crown-.047*(x/w)**2;
  const points: Point[] = [
    [-w+.088*tuck,bottom,z],
    [-w+(.046+press)*tuck,lerp(bottom,shoulder,.197),z],
    [-w+press,lerp(bottom,shoulder,.727),z],
    [-w,shoulder,z],
    [-rail,shoulder+(wedge ? .031 : .044),z],
    [-w*.861,deck(w*.861)+hood*(muscle ? .026 : wedge ? .012 : .054),z],
    [-w*.706,deck(w*.706)-hood*(muscle ? .019 : .005),z],
    [-w*.535,deck(w*.535),z],
    [0,crown,z],
  ];
  if (car.body === 'roadster') {
    // The front arch peaks above the centre of the bonnet. Keep the
    // curvature through the rear haunch as it rolls back into the deck.
    const arch = 1-smoothstep(Math.abs(z-AXLES[z<0 ? 0 : 1]),.065,.724);
    // Keep the shoulder crease continuous below the raised fender lip.
    points[4][1] += .069*arch;
    points[5][1] += .075*arch;
    points[6][1] += .029*arch;
    points[7][1] -= .027*hood;
    points[8][1] -= .047*hood;
    // Fold the inner edge into the open tub. The lip stays level along
    // each door and the deck rises behind the two roll hoops.
    const opening = 1-smoothstep(Math.abs(z+.032),.497,.645);
    points[6][0] = lerp(points[6][0],-.723,opening);
    points[6][1] = lerp(points[6][1],1.143,opening);
    points[7][1] -= .476*opening;
    points[8][1] -= .49*opening;
  }
  return [...points,...points.slice(0,-1).reverse().map(([x,y,z]): Point => [-x,y,z])];
}

/** Alternating narrow arch rows and long door panels must share a clean
 * highlight. Derive normals from the panel tangents instead of weighting
 * each adjacent triangle by its area. Keep the inner arch lip independent. */
export function smoothPanelTangents(shell: BufferGeometry, rows: Point[][]) {
  const normals = shell.getAttribute('normal');
  const centre = new Vector3(), fore = new Vector3(), aft = new Vector3(), left = new Vector3(), right = new Vector3();
  for (let i=1; i<rows.length-1; i++) {
    const row = rows[i];
    for (let j=2; j<row.length-2; j++) {
      centre.fromArray(row[j]);
      fore.fromArray(rows[i-1][j]).sub(centre).normalize();
      aft.fromArray(rows[i+1][j]).sub(centre).normalize();
      left.fromArray(row[j-1]).sub(centre).normalize();
      right.fromArray(row[j+1]).sub(centre).normalize();
      const n = aft.sub(fore).cross(right.sub(left)).normalize();
      normals.setXYZ(i*row.length+j,n.x,n.y,n.z);
    }
  }
}
