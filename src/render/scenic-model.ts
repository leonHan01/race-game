import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Point = [number, number, number];
const up = new THREE.Vector3(0, 1, 0);

// One indexed mesh per vista. Local coordinates use +Z for the façade and
// Y=0 for the terrain. A small, shared vertex program moves only marked parts.
export class ScenicModel {
  private parts: THREE.BufferGeometry[] = [];
  private motion = new THREE.Vector4();
  private light = 0;

  private add(g: THREE.BufferGeometry, paint: string, x: number, y: number, z: number) {
    g.translate(x, y, z);
    g.deleteAttribute('uv');
    const count = g.attributes.position.count;
    const tint = new THREE.Color(paint);
    const color = new Float32Array(3 * count), motion = new Float32Array(4 * count);
    for (let i = 0; i < count; i++) {
      tint.toArray(color, i * 3);
      this.motion.toArray(motion, i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    g.setAttribute('movement', new THREE.BufferAttribute(motion, 4));
    g.setAttribute('lamp', new THREE.BufferAttribute(new Float32Array(count).fill(this.light), 1));
    this.parts.push(g);
  }

  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0, pitch = 0) {
    this.add(new THREE.BoxGeometry(w, h, d).rotateZ(roll).rotateX(pitch), c, x, y, z);
  }
  drum(c: string, x: number, y: number, z: number, r: number, h: number, top = r, sides = 10, roll = 0) {
    this.add(new THREE.CylinderGeometry(top, r, h, sides).rotateY(Math.PI / sides).rotateZ(roll), c, x, y, z);
  }
  ball(c: string, x: number, y: number, z: number, rx: number, ry: number, rz: number, segments = 10) {
    this.add(new THREE.SphereGeometry(1, segments, segments / 2 + 1).scale(rx, ry, rz), c, x, y, z);
  }
  hoop(c: string, x: number, y: number, z: number, r: number, tube: number) {
    this.add(new THREE.TorusGeometry(r, tube, 5, 32), c, x, y, z);
  }
  beam(c: string, a: Point, b: Point, r: number) {
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const geo = new THREE.CylinderGeometry(r, r, v.length(), 6);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, v.normalize()));
    this.add(geo, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  sail(c: string, a: Point, b: Point, d: Point, thickness = .12) {
    const geo = new THREE.BufferGeometry();
    const back = ([x, y, z]: Point) => [x, y, z - thickness];
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...d, ...back(a), ...back(b), ...back(d)], 3));
    geo.setIndex([0, 1, 2, 5, 4, 3, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0]);
    geo.computeVertexNormals();
    this.add(geo, c, 0, 0, 0);
  }
  glow(amount: number) { this.light = amount; }
  spin(x: number, y: number, speed: number) { this.motion.set(x, y, speed, 0); }
  float(amplitude: number, phase: number) { this.motion.set(phase, 0, 0, amplitude); }
  still() { this.motion.set(0, 0, 0, 0); }

  geometry() {
    const merged = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    merged.computeBoundingSphere();
    merged.boundingSphere!.radius += 6;
    return merged;
  }
}

export function scenicMaterial(sky: Record<string, THREE.IUniform>) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { scenicClock: sky.clockTime, stillScenery: sky.lightweight, afterDark: sky.night });
    shader.vertexShader = `
      uniform float scenicClock;
      uniform bool stillScenery;
      attribute vec4 movement;
      attribute float lamp;
      varying float glowLevel;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      glowLevel = lamp;
      if (!stillScenery) {
        if (movement.z != 0.) {
          float angle = scenicClock * movement.z;
          vec2 pivot = movement.xy;
          transformed.xy = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * (position.xy - pivot) + pivot;
        } else if (movement.w > 0.) {
          transformed.y += movement.w * sin(scenicClock * .58 + movement.x);
        }
      }`);
    shader.fragmentShader = 'varying float glowLevel; uniform bool afterDark;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * glowLevel * (afterDark ? 2.1 : .83);
      #include <opaque_fragment>`);
  };
  return material;
}
