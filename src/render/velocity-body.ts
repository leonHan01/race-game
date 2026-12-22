import { pickupScale } from '../content/velocity';
import * as THREE from 'three';
import { fuelRoadSpec, type VehicleDefinition } from '../content/vehicles';
import { fitting, mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';

// Work on the loader's private scene before the hubs are detached. The same
// parts then appear in the garage, in a race and in a translucent replay.
export function fitVelocityBody(scene: THREE.Group, vehicle: VehicleDefinition) {
  if (!vehicle.velocity) return;
  const spec = fuelRoadSpec(vehicle)!;
  const body = scene.getObjectByName(vehicle.edition + '_body')!;
  const dark = '#171e26', alloy = '#a7afb6';
  const trim: THREE.BufferGeometry[] = [];
  const part = (geometry: THREE.BufferGeometry, tint: string) => trim.push(tintGeometry(geometry, tint));
  // Fittings are measured from the road, while the mesh origin is at axle height.
  function panel(color: string, x: number, y: number, z: number, w: number, h: number, d: number, pitch = 0, yaw = 0) {
    part(fitting([w, h, d], [0, 0, 0], .009).rotateX(pitch).rotateY(yaw).translate(x, y - body.position.y, z), color);
  }
  const id = vehicle.id;
  // Lift the road pickup, including the wheel mounts and the fixed brake hardware.
  if (id === 'f150raptor') {
    const { x, y, z, lift } = pickupScale;
    for (const node of scene.children) {
      node.position.multiply(new THREE.Vector3(x, z, z));
      if (node !== body) node.scale.set(x, z, z);
    }
    for (const node of body.children) {
      if (!(node instanceof THREE.Mesh)) continue;
      // Flatten the race truck's rear airfoil into a tailgate cap before scaling.
      const p = node.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const height = p.getY(i) + body.position.y;
        if (p.getZ(i) > 2 && height > 1) p.setY(i, 1 + (height-1)*.13 - body.position.y);
      }
      node.geometry.scale(x, y, z).translate(0, lift, 0);
      node.geometry.computeBoundingBox();
      node.geometry.computeBoundingSphere();
    }
  }
  scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const m = node.material;
    if (m.name === 'Stock 09') node.visible = false;
    if (m.name === 'Paint_' + vehicle.edition) {
      m.color.set('#' + spec.color);
      if (id === 'laferrari' || id === 'rs992') {
        const { position, color } = node.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          if (position.getY(i) + body.position.y > spec.height - .084 && Math.abs(position.getZ(i)) < .85)
            color.setXYZ(i, .022, .027, .035);
        }
      }
    }
    if (/^(RS blue|Bright rim|Carbon rim)/.test(m.name)) {
      m.color.set(id === 's13drift' ? '#faf7e3' : '#464850');
    }
  });

  for (const s of [-1, 1]) {
    switch (id) {
      case 'f12022':
        panel('#f8ce35', s*.77, .29, -2.25, .28, .024, .084, -.22);
        panel('#f8ce35', s*.545, 1.11, 2.29, .08, .045, .126);
        break;
      case 'laferrari':
        panel(dark, s*.313,.746,-1.65,.16,.052,.42,-.22,s*.22);
        panel(dark, s*.923,.48,.58,.125,.27,.408,-.31,-s*.11);
        for (let i=0;i<5;i++) panel(dark,s*.475,1.036-i*.023,1.1+.145*i,.272,.037,.075,.13);
        break;
      case 'rs992':
        for (let i=0;i<3;i++) panel(dark,s*.73,.855+.008*i,-1.29+.073*i,.171,.034,.042,-.22);
        break;
      case 'f150raptor':
        panel(dark,s*1.074,.385,0,.154,.086,2.17);
        panel(dark,s*.886,1.377,1.045,.082,.539,.079,.54);
        break;
    }
  }
  switch (id) {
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
  if (!trim.length) return;
  const mesh = new THREE.Mesh(mergeVehicleGeometry(trim, 'solid'),
    new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .42, roughness: .38 }));
  mesh.name = 'velocity-trim';
  body.add(mesh);
}
