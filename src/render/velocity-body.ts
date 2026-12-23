import { pickupScale } from '../content/velocity';
import * as THREE from 'three';
import { fuelRoadSpec, type VehicleDefinition } from '../content/vehicles';
import { fitting, mergeVehicleGeometry, tintGeometry, vehicleSurface } from './vehicle-geometry';

// ANVIL's cab is a separate pressing. Insert a parallel section through
// its straight roof and belt, keeping the backlight and rear pillar rigid.
function superCab(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>) {
  const geo = mesh.geometry, p = geo.attributes.position, material = mesh.material.name;
  const indices = geo.index!;
  const kept: number[] = [];
  for (let i=0; i<indices.count; i+=3) {
    const a = indices.getX(i), b = indices.getX(i+1), c = indices.getX(i+2);
    const z = (p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
    const y = Math.max(p.getY(a),p.getY(b),p.getY(c));
    // Discard the separate racing stays and blower, never the bed skin.
    if ((material === 'Graphite' || material === 'Bright rim') && z>.725 && z<2.13 && y>.639) continue;
    if (material !== 'Paint_anvil' && z < -.93 && z > -1.43 && y > .58 &&
        Math.max(Math.abs(p.getX(a)), Math.abs(p.getX(b)), Math.abs(p.getX(c))) < .61) continue;
    kept.push(a,b,c);
  }
  if (kept.length !== indices.count) geo.setIndex(kept);
  if (!['Paint_anvil','Tinted glass','Graphite'].includes(material)) return;
  for (let i=0; i<p.count; i++) {
    const z = p.getZ(i), y = p.getY(i);
    if (z<.08 || z>.717 || y<.57) continue;
    const shift = .29 * THREE.MathUtils.clamp((z-.08)/.27,0,1);
    if (material === 'Paint_anvil' && y<=.637 && Math.abs(p.getX(i))>.844) continue;
    p.setZ(i,z+shift);
  }
}

// Press only the door sheet inward between the two lips of the duct.
// The wheel arches, glass and longitudinal dimensions remain fixed.
function sculptDoor(geometry: THREE.BufferGeometry, datum: number) {
  const {position:p, normal:n} = geometry.attributes;
  function depth(y: number,z: number) {
    const upper = .738-.39*Math.max(0,z-.16);
    const lower = .342+.102*Math.abs(z+.17);
    return .058 * THREE.MathUtils.smoothstep(z,-.866,-.162) *
      (1-THREE.MathUtils.smoothstep(z,.42,.767)) *
      THREE.MathUtils.smoothstep(y,lower,lower+.102) *
      (1-THREE.MathUtils.smoothstep(y,upper-.094,upper));
  }
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i)+datum, z=p.getZ(i);
    if (Math.abs(x)<.81 || z<-.88 || z>.78 || y<.33 || y>.75) continue;
    const sign = Math.sign(x);
    p.setX(i,x-sign*depth(y,z));
    const dy = (depth(y+.001,z)-depth(y-.001,z))*500;
    const dz = (depth(y,z+.001)-depth(y,z-.001))*500;
    const nx = n.getX(i), ny=n.getY(i)+sign*nx*dy, nz=n.getZ(i)+sign*nx*dz;
    const length = Math.hypot(nx,ny,nz) || 1;
    n.setXYZ(i,nx/length,ny/length,nz/length);
  }
}

// Build the mouth on the return of the sculpted door. Section coordinates
// are [z, bottom, top, half-width] in the unscaled 458 axle frame.
function sideDuct(side: number, datum: number) {
  const rows = [[.344,.527,.542,.909],[.394,.482,.577,.914],[.45,.433,.596,.926],
    [.537,.422,.572,.943],[.637,.425,.523,.957],[.732,.456,.479,.969]];
  return vehicleSurface(rows.length-1,3,(u,v) => {
    const [z,lo,hi,w] = rows[Math.round(u*(rows.length-1))];
    return [side*(w+.009*Math.abs(2*v-1)),THREE.MathUtils.lerp(lo,hi,v)-datum,z];
  },side>0);
}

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
      superCab(node);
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
    // Lift the LaFerrari sill into the black rear post on all adjacent
    // surfaces together. Leave the shared 458 asset and roof arc intact.
    if (id==='laferrari' && ['Paint_f458','Graphite','Tinted glass'].includes(m.name)) {
      const p = node.geometry.attributes.position;
      for (let i=0; i<p.count; i++) {
        const y = p.getY(i)+body.position.y, z = p.getZ(i);
        if (z<=.28 || z>=.86 || y<=.81 || y>=1.085) continue;
        const rise = THREE.MathUtils.smoothstep(z,.33,.663)*(1-THREE.MathUtils.smoothstep(z,.705,.86))
          * THREE.MathUtils.smoothstep(Math.abs(p.getX(i)),.582,.709)
          * THREE.MathUtils.smoothstep(y,.81,.949)*(1-THREE.MathUtils.smoothstep(y,.949,1.085));
        p.setY(i,p.getY(i)+.027*rise);
        p.setZ(i,z-.071*rise);
      }
    }
    if (m.name === 'Stock 09') node.visible = false;
    if (m.name === 'Paint_' + vehicle.edition) {
      m.color.set('#' + spec.color);
      if (id === 'laferrari') sculptDoor(node.geometry,body.position.y);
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
        part(sideDuct(s,body.position.y),dark);
        for (let i=0;i<5;i++) panel(dark,s*.475,1.036-i*.023,1.1+.145*i,.272,.037,.075,.13);
        break;
      case 'rs992':
        for (let i=0;i<3;i++) panel(dark,s*.73,.855+.008*i,-1.29+.073*i,.171,.034,.042,-.22);
        break;
      case 'f150raptor':
        panel(dark,s*1.074,.385,0,.154,.086,2.17);
        part(vehicleSurface(1,4,(u,v) => [s*(.915-.096*v),1.373+.42*v-body.position.y,
          .323+.133*u-.01*v],s>0),dark);
        panel(dark,s*.966,.976,.453,.01,.738,.015);
        break;
    }
  }
  switch (id) {
    case 'f150raptor':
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
