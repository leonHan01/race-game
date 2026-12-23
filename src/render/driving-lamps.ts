import * as THREE from 'three';
import { headlightColors, type HeadlightColor } from '../content/headlight-colors';
import { auxiliaryLens } from './lamp-profile';
import { applyDiffuser, emitters } from './vehicle-lamps';

// Locate the optics in vehicle coordinates, including imported bodies
// with their own pivots and non-uniform scales.
export class DrivingLamps {
  readonly beamOrigin = new THREE.Vector3(0,1.15,-2.3);
  readonly beamColor = new THREE.Color('#ffedc4');
  private readonly stockBeam = this.beamColor.clone();
  private readonly beams = new Map<THREE.MeshStandardMaterial, THREE.Color>();
  private choice?: HeadlightColor;
  private readonly reverse = new THREE.Group();
  private children = -1;

  constructor(private readonly root: THREE.Group) {
    this.reverse.name = 'reverse-lights';
    this.reverse.visible = false;
    root.add(this.reverse);
  }

  private bind() {
    const root = this.root;
    // A late-loaded body can trigger another pass while a custom tint is active.
    for (const [mat, original] of this.beams) mat.emissive.copy(original);
    this.beams.clear();
    this.choice = undefined;
    this.beamColor.set('#ffedc4');
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert(), transform = new THREE.Matrix4();
    const p = new THREE.Vector3(), anchors = [new THREE.Vector3(), new THREE.Vector3()];
    const scores = [-Infinity, -Infinity];
    const toMount = new THREE.Matrix4();
    const axis = new THREE.Vector3(0,0,1), n = new THREE.Vector3();
    const normals = [axis.clone(), axis.clone()], normalMatrix = new THREE.Matrix3();
    let mount: THREE.Object3D = root;
    let priority = 0;
    const front = new THREE.Box3();
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      const mat = node.material;
      if (emitters.has(mat.name) || node.name === 'vehicle-light' || node.name === 'motorcycle-light') {
        if (!this.beams.has(mat)) this.beams.set(mat, mat.emissive.clone());
        // Aim the shared spotlight from between the main projectors.
        // Demote roof pods and low bumper auxiliaries when a primary pair exists.
        const rank = mat.name === 'Beam' || mat.name === 'Endurance lamps' ? 3 :
          mat.name === 'Amber DRL' || mat.name === 'SV centre light' ? 1 : 2;
        if (rank > priority) {
          transform.multiplyMatrices(inverse, node.matrixWorld);
          const positions = node.geometry.attributes.position;
          front.makeEmpty();
          for (let i = 0; i < positions.count; i++) {
            p.fromBufferAttribute(positions, i).applyMatrix4(transform);
            if (p.z < -.65) front.expandByPoint(p);
          }
          if (front.isEmpty()) return;
          const height = (front.min.y + front.max.y) * .5;
          const score = height < .3 || height > 1.65 ? rank * .5 : rank;
          if (score > priority) {
            priority = score;
            this.beamOrigin.set(0, height, front.min.z - .04);
            // Keep the road legible with saturated special-edition tints.
            this.beamColor.set(0xffffff).lerp(mat.emissive, rank === 3 ? .72 : .36);
          }
        }
      }
      if (this.reverse.children.length || (mat.name !== 'Brake' && !node.name.endsWith('-brake'))) return;
      transform.multiplyMatrices(inverse, node.matrixWorld);
      normalMatrix.getNormalMatrix(transform);
      const {position: positions, normal} = node.geometry.attributes;
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i).applyMatrix4(transform);
        if (p.z < .25 || Math.abs(p.x) < .035) continue;
        const side = Number(p.x > 0);
        if (normal) n.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
        else n.copy(axis);
        if (n.z < 0) n.negate();
        // Prefer the exposed face over the underside of a rolled lens edge.
        const score = p.z - .28 * Math.abs(Math.abs(p.x) - .52) - .08 * p.y + .045 * n.z;
        if (score > scores[side]) {
          mount = node;
          toMount.copy(transform);
          scores[side] = score;
          anchors[side].copy(p);
          normals[side].copy(n).lerp(axis,.38).normalize();
        }
      }
    });
    // The open-wheel chassis has no headlamp meshes. Fit slim auxiliary
    // strips along the swept leading edge of the front wing.
    if (!this.beams.size && root.getObjectByName('kite_body')) {
      const strip = auxiliaryLens(.18, .03, .041);
      const material = new THREE.MeshStandardMaterial({ name: 'Beam', color: '#384046', emissive: '#fff2d8' });
      applyDiffuser(material, 'head');
      for (const side of [-1, 1]) {
        const light = new THREE.Mesh(strip, material);
        light.name = 'wing-low-beam';
        light.position.set(side * .76, .164, -2.47);
        light.rotation.y = -side * .2;
        root.add(light);
      }
      this.beams.set(material, material.emissive.clone());
      this.beamOrigin.set(0,.164,-2.51);
      this.beamColor.copy(material.emissive);
    }
    if (!this.reverse.children.length && anchors.some(p => p.z)) {
      // Keep the module seated on the same body through pitch and suspension
      // travel. Cancel the imported pivot once, without a per-frame world copy.
      mount.add(this.reverse);
      this.reverse.matrixAutoUpdate = false;
      this.reverse.matrix.copy(toMount).invert();
      this.reverse.matrixWorldNeedsUpdate = true;
      const lens = auxiliaryLens(.105, .037, .018);
      const white = new THREE.MeshStandardMaterial({
        color: '#879ba6', emissive: '#e3f2ff', emissiveIntensity: 2.15,
      });
      applyDiffuser(white, 'head');
      for (const [i,anchor] of anchors.entries()) if (anchor.z) {
        const lamp = new THREE.Mesh(lens, white);
        lamp.scale.x = Math.min(1, Math.abs(anchor.x) / .09);
        lamp.position.copy(anchor).addScaledVector(normals[i], .002);
        lamp.quaternion.setFromUnitVectors(axis,normals[i]);
        this.reverse.add(lamp);
      }
    }
    this.stockBeam.copy(this.beamColor);
    this.children = root.children.length;
  }

  update(beam: boolean, reverse: boolean, choice?: HeadlightColor) {
    // GLB vehicles attach the completed body to the root asynchronously.
    if (this.children !== this.root.children.length) this.bind();
    if (choice !== this.choice) {
      const tint = choice && new THREE.Color(headlightColors[choice].hex);
      for (const [mat, original] of this.beams) mat.emissive.copy(tint ?? original);
      if (tint) this.beamColor.set(0xffffff).lerp(tint, .72);
      else this.beamColor.copy(this.stockBeam);
      this.choice = choice;
    }
    for (const mat of this.beams.keys()) {
      // Running lights keep a lower output than the main projector.
      const drl = mat.name === 'Daylight' || mat.name === 'Amber DRL';
      mat.emissiveIntensity = drl ? (beam ? 1.75 : .38) : beam ? 2.4 : .12;
    }
    this.reverse.visible = reverse;
  }
}
