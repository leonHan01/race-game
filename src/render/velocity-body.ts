import { pickupScale } from '../content/velocity';
import * as THREE from 'three';
import { fuelRoadSpec, type VehicleDefinition } from '../content/vehicles';
import { fitting, mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';

// Keep the wheel arches fixed when changing the silhouette. Apply the same
// displacement to glass, seams and paint so panel boundaries stay closed.
function shapePanels(body: THREE.Object3D, id: VehicleDefinition['id']) {
  const ramp = THREE.MathUtils.smoothstep;
  for (const node of body.children) {
    if (!(node instanceof THREE.Mesh)) continue;
    const geometry = node.geometry;
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) + body.position.y, z = p.getZ(i);
      if (id === 'f150raptor') {
        // Flatten the race truck's rear airfoil into a tailgate cap.
        if (z > 2 && y > 1) p.setY(i, 1 + (y-1)*.13 - body.position.y);
      } else if (id === 's13drift') {
        // Longer, flatter nose and upright rear glass over the notchback deck.
        p.setZ(i, z - .13*ramp(-z,1.63,2.12) - .29*ramp(z,.64,1.53)*ramp(y,.88,1.02));
        const nose = p.getY(i) + .104*ramp(-z,1.55,2.05)*ramp(y,.25,.53);
        p.setY(i, nose);
        if (node.material.name === 'Daylight' && z < -1.65) {
          // Retain the functional lamp material on the shallower, rectangular lenses.
          const u = .35 + (Math.abs(x)-.35)*.77;
          p.setX(i, Math.sign(x)*u);
          p.setY(i, .56 + (y-.515)*.55 - body.position.y);
          p.setZ(i, -2.254 + .57*u**4 + .071*u + (z+2)*.016);
        }
      } else if (id === 'countach') {
        if (z > 1.64 && y > .94) {
          p.setX(i, x*(1-.24*ramp(y,.94,1.06)));
          p.setY(i, .94 + (y-.94)*.11 - body.position.y);
        }
        p.setZ(i, z - .108*ramp(-z,1.71,2.28));
      } else if (id === 'wrxsti') {
        // Give the four-door a higher roof and a narrower rally wing.
        if (z > 1.96 && y > 1) p.setX(i, x*(1-.15*ramp(y,1,1.28)));
        else p.setY(i, p.getY(i)+.09*ramp(y,.95,1.34));
      }
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
  }
}

// Work on the loader's private scene before the hubs are detached. The same
// parts then appear in the garage, in a race and in a translucent replay.
export function fitVelocityBody(scene: THREE.Group, vehicle: VehicleDefinition) {
  if (!vehicle.velocity) return;
  const spec = fuelRoadSpec(vehicle)!;
  const body = scene.getObjectByName(vehicle.edition + '_body')!;
  const dark = '#171e26', alloy = '#a7afb6', red = '#e31329', gold = '#d19736';
  const trim: THREE.BufferGeometry[] = [];
  const part = (geometry: THREE.BufferGeometry, tint: string) => trim.push(tintGeometry(geometry, tint));
  // Fittings are measured from the road, while the mesh origin is at axle height.
  function panel(color: string, x: number, y: number, z: number, w: number, h: number, d: number, pitch = 0, yaw = 0) {
    part(fitting([w, h, d], [0, 0, 0], .009).rotateX(pitch).rotateY(yaw).translate(x, y - body.position.y, z), color);
  }
  function wing(y: number, z: number, width: number, base: number, edge: string) {
    panel(dark, 0, y, z, width, .046, .24, -.14);
    for (const s of [-1, 1]) {
      panel(dark, s * width * .28, (base+y)/2, z-.045, .048, y-base+.03, .115, .27);
      panel(edge, s * width * .5, y, z, .022, .137, .288, -.14);
    }
  }

  const id = vehicle.id;
  if (['f150raptor','s13drift','countach','wrxsti'].includes(id)) shapePanels(body,id);
  // Lift the road pickup, including the wheel mounts and the fixed brake hardware.
  if (id === 'f150raptor') {
    const { x, y, z, lift } = pickupScale;
    for (const node of scene.children) {
      node.position.multiply(new THREE.Vector3(x, z, z));
      if (node !== body) node.scale.set(x, z, z);
    }
    for (const node of body.children) {
      if (node instanceof THREE.Mesh) node.geometry.scale(x, y, z).translate(0, lift, 0);
    }
  }
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const m = node.material;
    if (m.name === 'Stock 09') node.visible = false;
    if (m.name === 'Paint_' + vehicle.edition) {
      m.color.set('#' + spec.color);
      if (id === 'laferrari' || id === 'rs992' || id === 'r35nismo') {
        const { position, color } = node.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          if (position.getY(i) + body.position.y > spec.height - .084 && Math.abs(position.getZ(i)) < .85)
            color.setXYZ(i, .022, .027, .035);
        }
      }
    }
    if (/^(RS blue|Bright rim|Carbon rim)/.test(m.name)) {
      m.color.set(id === 'wrxsti' ? gold : id === 's13drift' ? '#faf7e3' : '#464850');
    }
  });

  for (const s of [-1, 1]) {
    switch (id) {
      case 'f12022':
        panel('#f8ce35', s*.77, .29, -2.25, .28, .024, .084, -.22);
        panel('#f8ce35', s*.545, 1.11, 2.29, .08, .045, .126);
        break;
      case 'r35nismo':
        panel(red, .928*s, .17, 0, .042, .036, 1.98);
        panel(red, .792*s, 1.288, 2.118, .029, .044, .228, -.14);
        for (let i=0; i<3; i++) panel(dark,.718*s,.883+i*.008,-1.372+i*.08,.16,.024,.046,-.23);
        break;
      case 'laferrari':
        panel(dark, s*.313,.746,-1.65,.16,.052,.42,-.22,s*.22);
        panel(dark, s*.923,.48,.58,.125,.27,.408,-.31,-s*.11);
        for (let i=0;i<5;i++) panel(dark,s*.475,1.036-i*.023,1.1+.145*i,.272,.037,.075,.13);
        break;
      case 'countach':
        for (let i=0;i<3;i++) panel(dark,s*.774,1.016-i*.032,.602+i*.119,.075,.221,.059,.43);
        panel(dark,s*.865,.388,.393,.108,.121,.455,-.29,-s*.09);
        break;
      case 'svj':
        panel(dark,s*.951,.184,0,.107,.117,1.92);
        panel('#f5b03c',s*.994,.198,.024,.027,.022,1.79);
        break;
      case 'rs992':
        for (let i=0;i<3;i++) panel(dark,s*.73,.855+.008*i,-1.29+.073*i,.171,.034,.042,-.22);
        break;
      case 's13drift':
        panel(dark,s*.141,.544,-2.218,.285,.081,.042,0,-s*.07);
        panel('#efa245',s*.742,.503,-1.986,.083,.032,.05,0,-s*.72);
        panel(dark,s*.87,.152,0,.09,.1,1.871);
        panel('#f5eddf',s*.909,.178,0,.026,.023,1.82);
        break;
      case 'f150raptor':
        panel(dark,s*1.074,.385,0,.154,.086,2.17);
        panel(dark,s*.886,1.377,1.045,.082,.539,.079,.54);
        break;
    }
  }
  switch (id) {
    case 'svj': wing(1.191, 1.99, 1.82, .88, '#ec611e'); break;
    case 's13drift': wing(1.245, 1.923, 1.755, .904, '#bd98ee'); break;
    case 'countach':
      for (let i=0; i<6; i++) panel(dark,0,1.13-i*.034,1.037+i*.128,1.004,.041,.113,.24);
      break;
    case 'wrxsti':
      panel('#1449b4',0,.927,-1.496,.614,.138,.495,.056);
      panel(dark,0,.941,-1.744,.539,.081,.027);
      break;
    case 'f150raptor':
      panel(dark,0,1.63,.91,1.848,.078,.086);
      for (let i=-2;i<=2;i++) panel('#ffb038',i*.177,1.633,.855,.116,.047,.042);
      panel(dark,0,.634,-2.643,1.32,.115,.139);
      for (let i=-1; i<=1; i++) panel('#ff9e16',i*.154,.948,-2.653,.068,.032,.049);
      break;
    case 'jetv8':
      panel(dark,0,.942,-1.51,.562,.156,.641,-.092);
      panel('#ff853a',0,.941,-1.83,.45,.056,.031);
      // Concentric heat shields, with the outlet on the exhaust effect's axis.
      for (const [radius, depth, color] of [[.242,.22,dark],[.203,.232,alloy],[.185,.24,dark],[.125,.249,'#ff651e']] as const) {
        part(new THREE.CylinderGeometry(radius, radius, depth, 24).rotateX(Math.PI/2)
          .translate(0, spec.exhaustY-body.position.y, spec.tail-spec.exhaustInset-.125), color);
      }
      break;
  }
  // All extra trim is one indexed batch, with no additional texture requests.
  const mesh = new THREE.Mesh(mergeVehicleGeometry(trim, 'solid'),
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .42, roughness: .38 }));
  mesh.name = 'velocity-trim';
  body.add(mesh);
}
