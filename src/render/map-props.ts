import * as THREE from 'three';

type Shape = 'box' | 'light' | 'column' | 'roof' | 'crown' | 'street';
interface Instance { matrix: THREE.Matrix4; color: string }

// Bake local landmark coordinates into static batches. SceneryChunks partitions them by visibility cell.
export class MapProps {
  private batches = new Map<Shape, Instance[]>();
  private anchor = new THREE.Object3D();
  private part = new THREE.Object3D();

  at(x: number, y: number, z: number, heading = 0) {
    this.anchor.position.set(x, y, z);
    this.anchor.rotation.y = heading;
    this.anchor.updateMatrix();
  }

  point(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.anchor.matrix);
  }

  add(shape: Shape, color: string, x: number, y: number, z: number, width: number, height: number, depth: number, roll = 0) {
    const batch = this.batches.get(shape) ?? [];
    this.part.position.set(x, y, z);
    this.part.scale.set(width, height, depth);
    this.part.rotation.z = roll;
    this.part.updateMatrix();
    batch.push({ matrix: new THREE.Matrix4().multiplyMatrices(this.anchor.matrix, this.part.matrix), color });
    this.batches.set(shape, batch);
  }

  tree(x: number, z: number, leaves: string, size = 1) {
    this.add('column', '#695344', x, 2 * size, z, .55 * size, 5 * size, .55 * size);
    this.add('crown', leaves, x, 5 * size, z, 7 * size, 5 * size, 6 * size);
    this.add('crown', leaves, x + 1.7 * size, 4 * size, z - size, 4 * size, 3 * size, 4 * size);
  }

  build(scene: THREE.Object3D, name: string) {
    const tint = new THREE.Color();
    for (const [shape, batch] of this.batches) {
      const geometry = shape === 'column' ? new THREE.CylinderGeometry(.5, .5, 1, 12)
        : shape === 'roof' ? new THREE.CylinderGeometry(.12, .5, 1, 8)
        : shape === 'crown' ? new THREE.DodecahedronGeometry(.5) : new THREE.BoxGeometry();
      const material = shape === 'street' ? new THREE.MeshStandardMaterial({ name: 'city-asphalt' })
        : shape === 'light' ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial({ flatShading: true });
      const mesh = new THREE.InstancedMesh(geometry, material, batch.length);
      mesh.name = name + '-' + shape;
      batch.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, tint.set(color));
      });
      mesh.receiveShadow = shape !== 'light';
      scene.add(mesh);
    }
    this.batches.clear();
  }
}
