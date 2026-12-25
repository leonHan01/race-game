import * as THREE from 'three';
import type { VehicleDefinition } from '../content/vehicles';
import type { EngineSite } from '../simulation/engine-damage';
import type { BodyStrike, Dent } from '../simulation/body-damage';
import { railBounds } from '../simulation/track-collision';
import { isLampPart, Piece, type BodySurface } from './breakaway';
import type { DamageMarks } from './damage-marks';
import { fittedDoorProfile } from './door-finish';
import { hasDoors, isGlass } from './door-frame';
import type { ImpactDebris } from './impact-debris';
import { bayInterior, showroomBays } from './showroom-bays';
import { partition, pathPlane } from './showroom-cut';
import { doorLayout, poseDoor } from './showroom-doors';

type Door = ReturnType<typeof doorLayout>[number];
type Bay = ReturnType<typeof showroomBays>[number];
type Panel = Door | Bay;
interface Hinge {
  hit: BodyStrike;
  tear?: BodyStrike;
  released?: boolean;
  settled?: boolean;
}

const releaseDelay = .19;
const identity = new THREE.Matrix4();

function skin(node: THREE.Object3D): node is BodySurface['mesh'] {
  return node instanceof THREE.Mesh && !(node instanceof THREE.InstancedMesh) &&
    (node.material instanceof THREE.MeshStandardMaterial || node.material instanceof THREE.MeshBasicMaterial) &&
    !isLampPart(node) && node.matrix.equals(identity);
}

/** Keep the original indexed shells available for subsequent dents and broken
 * lights. Cut only the struck panels, sharing each expanded buffer between its
 * stationary and hinged triangles. No geometry work on animation frames. */
export class ImpactPanels {
  private doors?: Door[];
  private bays?: Bay[];
  private readonly shell = new THREE.Group();
  private readonly hinges = new Map<Panel,Hinge>();
  private readonly assembly = new THREE.Group();
  private readonly masks = new Map<THREE.Mesh,number>();
  private readonly liner = new THREE.MeshStandardMaterial({color: 0x26282c, side: THREE.BackSide, roughness: .74});
  private readonly scorched = new WeakSet<EngineSite>();
  private readonly cavities = new Map<Bay,ReturnType<typeof bayInterior>>();
  private readonly inverse: THREE.Matrix4;

  constructor(private readonly body: THREE.Object3D, private readonly vehicle: VehicleDefinition,
    private readonly frame: THREE.Matrix4, originals: Map<THREE.Mesh,THREE.BufferGeometry>) {
    this.inverse = frame.clone().invert();
    // Measure hinges once per affected area, always on undamaged geometry.
    // These shallow views borrow the buffers and never enter the scene.
    this.shell.userData = body.userData;
    for (const mesh of body.children.filter(skin)) {
      if (mesh.name === 'impact-marks') continue;
      const rest = new THREE.Mesh(originals.get(mesh) ?? mesh.geometry,mesh.material);
      rest.name = mesh.name;
      this.shell.add(rest);
    }
    this.assembly.name = 'impact-panels';
  }

  private projectOutlet(point: THREE.Vector3) {
    const bay = this.lids().find(b => b.key === 'hood');
    if (!bay) return;
    point.applyMatrix4(this.inverse);
    point.x = THREE.MathUtils.clamp(point.x,-bay.half*.86,bay.half*.86);
    point.y = bay.top-.04;
    point.z = THREE.MathUtils.clamp(point.z,bay.z-bay.depth*.38,bay.z+bay.depth*.38);
    return bay;
  }

  // Debris uses the same fitted origin as the flames, in road coordinates.
  launchOrigin(hit: BodyStrike) {
    if (!hit.blast) return hit;
    const p = new THREE.Vector3(hit.x,hit.y,hit.z);
    if (!this.projectOutlet(p)) return hit;
    p.applyMatrix4(this.frame);
    return {...hit,x:p.x,y:p.y,z:p.z};
  }

  // Stay on the fixed engine, even after the lid has hinged or flown away.
  engineOutlet(point: THREE.Vector3, site: EngineSite) {
    const bay = this.projectOutlet(point);
    if (!bay) return false;
    // Each opened bay owns its engine mesh. Crush the struck fittings and
    // darken the metal once per breach, independently of the moving lid.
    const inside = this.cavities.get(bay);
    if (inside && !this.scorched.has(site)) {
      this.scorched.add(site);
      const { position, color } = inside.geometry.attributes;
      const radius = .24 + .11*site.level;
      for (let i=0;i<position.count;i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        const d = (x-point.x)**2 + (z-point.z)**2 + .45*(y-point.y)**2;
        if (d >= radius*radius) continue;
        const weight = (1-d/(radius*radius))**2;
        const crush = weight*.029*site.level;
        position.setXYZ(i,x-crush*site.hit.nx,y-crush*.32,z-crush*site.hit.nz);
        const soot = 1-weight*(site.level === 3 ? .98 : .46);
        color.setXYZ(i,color.getX(i)*soot,color.getY(i)*soot,color.getZ(i)*soot);
      }
      position.needsUpdate = color.needsUpdate = true;
      inside.geometry.boundingSphere = inside.geometry.boundingBox = null;
    }
    this.body.localToWorld(point);
    return true;
  }

  private lids() {
    if (!this.bays) {
      const meshes = this.shell.children.filter(skin);
      this.bays = showroomBays(this.vehicle,meshes,meshes.find(isGlass));
    }
    return this.bays;
  }

  private doorPanels() {
    return this.doors ??= doorLayout(this.vehicle,this.shell.children.filter(skin),fittedDoorProfile(this.body));
  }

  private locate(hit: BodyStrike) {
    const { nose, tail, halfWidth } = railBounds(this.vehicle);
    const end = Math.sign(hit.z);
    if (Math.abs(hit.z) >= .66*(end < 0 ? nose : tail) && hit.nz*end > .35) {
      return this.lids().find(b => b.sign === end);
    }
    if (Math.abs(hit.x) < halfWidth*.6 || hit.nx*Math.sign(hit.x) < .4 || !hasDoors(this.vehicle)) return;
    // Use the door jambs in native body space, even on scaled vans. At a
    // pillar choose just the nearer door, never both or the opposite side.
    const p = new THREE.Vector3(hit.x,hit.y,hit.z).applyMatrix4(this.inverse);
    let best = .16, door: Door | undefined;
    for (const candidate of this.doorPanels()) {
      if (candidate.sign*p.x <= 0) continue;
      const { outline, pane, opening } = candidate;
      // Jambs flare around the wheel arches. A van's sliding door, for
      // example, spans much more of the body above the sill than below it.
      const edges = outline && p.y < opening.belt
        ? outline.map(path => pathPlane(path,p.y,p.z)) : pane;
      const [front,back,sill] = edges;
      if (p.y + sill[2]*p.z + sill[3] < -.24) continue;
      const distance = Math.max(-front[1]*p.y-front[3]-p.z,p.z-back[1]*p.y-back[3]);
      if (distance < best) { best = distance; door = candidate; }
    }
    return door;
  }

  rebuild(dents: readonly Dent[], originals: Map<THREE.Mesh,THREE.BufferGeometry>, marks: ReturnType<DamageMarks['update']>) {
    const strike = (panel: Panel | undefined, hit: BodyStrike, tear: boolean) => {
      if (!panel) return;
      const hinge = this.hinges.get(panel) ?? {hit};
      if (hit.time < hinge.hit.time) hinge.hit = hit;
      if (tear && (!hinge.tear || hit.time < hinge.tear.time)) hinge.tear = hit;
      this.hinges.set(panel,hinge);
    };
    for (const { fracture, tear } of dents) {
      if (fracture?.blast) {
        strike(this.lids().find(b => b.key === 'hood'),fracture,true);
        if (!hasDoors(this.vehicle)) continue;
        // Pressure escapes through the nearest door on the ignition side.
        // A central fire reaches both sides, including on four-door bodies.
        for (const sign of [-1,1]) {
          if (sign*fracture.x < -.1) continue;
          const doors = this.doorPanels().filter(d => d.sign === sign);
          strike(doors.find(d => d.opening.rear === (fracture.z > 0)) ?? doors[0],fracture,true);
        }
      } else {
        if (fracture) strike(this.locate(fracture),fracture,fracture === tear);
        if (tear && tear !== fracture) strike(this.locate(tear),tear,true);
      }
    }
    if (!this.hinges.size) return;
    const doors = (this.doors ?? []).filter(d => this.hinges.has(d));
    const bays = (this.bays ?? []).filter(b => this.hinges.has(b));
    const panels = [...doors,...bays];
    const lids = bays.map(b => b.planes);
    const outlines = doors[0]?.outline ? doors.map(d => d.outline!) : [];
    const meshes = this.body.children.filter(skin);
    for (const number of this.body.getObjectsByProperty('name','vehicle-number')) {
      if (number.parent !== this.body && skin(number)) meshes.push(number);
    }
    const threshold = this.body.userData.ccRoad === 'jesko' ? .59 : .65;
    const cuts = doors.map(d => d.planes), panes = doors.map(d => d.pane);
    for (const mesh of meshes) {
      const source = mesh.geometry;
      const overlay = mesh.name === 'impact-marks' && marks;
      // Locate seams on the pristine surface, then interpolate the bent
      // vertices. Cutting in dented space leaves the deepest crease behind.
      const rest = (originals.get(mesh) ?? source).attributes;
      const layout = new THREE.BufferGeometry();
      layout.setAttribute('position', overlay ? overlay.position : rest.position);
      if (overlay || isGlass(mesh)) layout.setAttribute('normal',overlay ? overlay.normal : rest.normal);
      const add = (parent: THREE.Group, indices: number[], attributes = Object.entries(source.attributes)) => {
        if (!indices.length) return;
        const geo = new THREE.BufferGeometry();
        for (const [key,attr] of attributes) geo.setAttribute(key,attr);
        geo.setIndex(indices);
        const surface = new THREE.Mesh(geo,mesh.material);
        surface.visible = mesh.visible;
        surface.layers.mask = mesh.layers.mask;
        surface.renderOrder = mesh.renderOrder;
        surface.castShadow = mesh.castShadow;
        surface.receiveShadow = mesh.receiveShadow;
        if (mesh.name === 'vehicle-number') surface.name = mesh.name;
        parent.add(surface);
        if (parent !== this.assembly && mesh.material.side === THREE.FrontSide &&
            (mesh.name === 'vehicle-paint' || mesh.material.name.startsWith('Paint_'))) {
          parent.add(new THREE.Mesh(geo,this.liner));
        }
      };
      const cut = (glass: boolean) => {
        const split = partition(layout,glass ? panes : cuts,glass && doors.length ? threshold : 0,
          undefined,lids,glass ? [] : outlines);
        if (!overlay && !split.parts.some(faces => faces.length)) return false;
        const attrs = Object.entries(source.attributes);
        for (const entry of attrs) entry[1] = split.expand(entry[1]);
        add(this.assembly,split.fixed,attrs);
        split.parts.forEach((indices,i) => add(panels[i].panel,indices,attrs));
        return true;
      };
      if (overlay) {
        if (overlay.paint.length) { layout.setIndex(overlay.paint); cut(false); }
        if (overlay.glass.length) { layout.setIndex(overlay.glass); cut(true); }
        add(this.assembly,overlay.lamps);
      } else {
        layout.index = source.index;
        layout.drawRange = source.drawRange;
        if (!cut(isGlass(mesh))) continue;
      }
      // Leave live visibility switches (race numbers, wraps) and children alone.
      this.masks.set(mesh,mesh.layers.mask);
      mesh.layers.disableAll();
    }
    for (const panel of panels) {
      if (!panel.panel.children.length) continue;
      panel.pivot.name = panel.pivot.name.replace('showroom-', 'impact-');
      this.assembly.add(panel.pivot);
      if ('key' in panel) {
        const inside = this.cavities.get(panel) ?? bayInterior(panel,this.vehicle);
        this.cavities.set(panel,inside);
        this.assembly.add(inside);
      }
    }
    this.body.add(this.assembly);
  }

  update(root: THREE.Object3D, debris: ImpactDebris | undefined, speed: number) {
    const now = debris?.time ?? Infinity;
    for (const [panel,hinge] of this.hinges) {
      const {pivot} = panel;
      if (hinge.released || (hinge.settled && !hinge.tear) || !pivot.parent) continue;
      const hit = hinge.tear;
      const delay = hit?.blast ? 0 : releaseDelay;
      const release = hit ? hit.time + delay : Infinity;
      const age = Math.max(0,Math.min(release,now) - hinge.hit.time);
      // A sprung latch overshoots, then oscillates briefly against its stop.
      const rest = 'key' in panel ? .58 : .72;
      hinge.settled = age >= 1.5;
      const amount = hinge.settled ? rest : rest*(1 - Math.exp(-5.4*age)*Math.cos(16*age));
      if ('opening' in panel) poseDoor(this.vehicle,panel,amount);
      else if (panel.swing) pivot.rotation.y = amount*panel.angle;
      else pivot.rotation.x = amount*panel.angle;
      if (!hit || now < release) continue;
      pivot.visible = false;
      hinge.released = true;
      if (!debris?.recent(hit,delay)) continue;
      pivot.updateMatrix();
      panel.panel.updateMatrix();
      const frame = this.frame.clone().multiply(pivot.matrix).multiply(panel.panel.matrix);
      const part = new Piece();
      for (const mesh of panel.panel.children) {
        if (!skin(mesh) || !mesh.visible || mesh.material === this.liner || mesh.geometry.hasAttribute('mark')) continue;
        part.append(mesh,frame,mesh.geometry.index!.array);
      }
      const geometry = part.geometry();
      if (geometry.attributes.position.count) {
        debris.launch(root,this.vehicle,this.launchOrigin(hit),new Map([['key' in panel ? panel.key : 'door',geometry]]),speed);
      }
    }
  }

  clear() {
    this.assembly.removeFromParent();
    for (const [mesh,mask] of this.masks) mesh.layers.mask = mask;
    this.masks.clear();
    for (const mesh of this.cavities.values()) mesh.removeFromParent();
    this.assembly.traverse(node => {
      if (node instanceof THREE.Mesh && node.material !== this.liner) node.geometry.dispose();
    });
    for (const panel of this.hinges.keys()) panel.panel.clear();
    this.assembly.clear();
  }

  dispose() {
    this.clear();
    for (const mesh of this.cavities.values()) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.liner.dispose();
  }
}
