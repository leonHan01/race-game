import * as THREE from 'three';

const CELL_SIZE = 512;
type StaticMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
interface InstanceChunk { mesh: THREE.InstancedMesh; indices: number[] }

/** Split static scenery spatially while sharing materials and vertex buffers.
 * Only indices change, so road seams, terrain normals and texture UVs stay exact. */
export class SceneryChunks {
  private readonly entries: { mesh: StaticMesh; sphere: THREE.Sphere }[] = [];
  private readonly instances = new Map<THREE.InstancedMesh, InstanceChunk[]>();

  constructor(root: THREE.Object3D) {
    const meshes: StaticMesh[] = [];
    for (const source of [...root.children]) {
      if (!(source instanceof THREE.Mesh)) continue;
      const parts = source instanceof THREE.InstancedMesh ? this.splitInstances(source) : this.splitGeometry(source);
      if (parts.length === 1 && parts[0] === source) meshes.push(source);
      else {
        const group = new THREE.Group(); group.name = source.name;
        group.position.copy(source.position); group.quaternion.copy(source.quaternion); group.scale.copy(source.scale);
        group.visible = source.visible; group.add(...parts);
        root.remove(source); root.add(group); meshes.push(...parts);
        // The source was never uploaded. Child chunks now own its shared resources.
        if (source instanceof THREE.InstancedMesh) source.dispose();
        else source.geometry.dispose();
      }
    }
    root.updateWorldMatrix(true, true);
    for (const mesh of meshes) {
      if (mesh instanceof THREE.InstancedMesh) mesh.computeBoundingSphere();
      else if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const sphere = (mesh instanceof THREE.InstancedMesh ? mesh.boundingSphere! : mesh.geometry.boundingSphere!).clone().applyMatrix4(mesh.matrixWorld);
      mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      this.entries.push({ mesh, sphere });
    }
  }

  private splitGeometry(source: StaticMesh): StaticMesh[] {
    const geometry = source.geometry; const index = geometry.index;
    if (!index || index.count < 3000 || Array.isArray(source.material)) return [source];
    const positions = geometry.getAttribute('position');
    const buckets = new Map<string, number[]>();
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i); const b = index.getX(i + 1); const c = index.getX(i + 2);
      const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
      const z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
      const key = `${Math.floor(x / CELL_SIZE)},${Math.floor(z / CELL_SIZE)}`;
      let bucket = buckets.get(key);
      if (!bucket) { bucket = []; buckets.set(key, bucket); }
      bucket.push(a, b, c);
    }
    if (buckets.size <= 1) return [source];
    const point = new THREE.Vector3();
    return [...buckets.values()].map(indices => {
      const chunk = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) chunk.setAttribute(name, attribute);
      chunk.setIndex(indices);
      // Shared attributes contain the whole stage; bounds must use this chunk's indices.
      chunk.boundingBox = new THREE.Box3();
      for (const vertex of indices) chunk.boundingBox.expandByPoint(point.fromBufferAttribute(positions, vertex));
      chunk.boundingSphere = chunk.boundingBox.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(chunk, source.material);
      mesh.renderOrder = source.renderOrder; mesh.name = 'scenery-cell';
      return mesh;
    });
  }

  private splitInstances(source: THREE.InstancedMesh): THREE.InstancedMesh[] {
    if (source.count < 64) {
      this.instances.set(source, [{ mesh: source, indices: Array.from({ length: source.count }, (_, i) => i) }]);
      return [source];
    }
    const buckets = new Map<string, number[]>();
    const matrix = new THREE.Matrix4(); const color = new THREE.Color();
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix);
      const key = `${Math.floor(matrix.elements[12] / CELL_SIZE)},${Math.floor(matrix.elements[14] / CELL_SIZE)}`;
      let bucket = buckets.get(key);
      if (!bucket) { bucket = []; buckets.set(key, bucket); }
      bucket.push(i);
    }
    const chunks = [...buckets.values()].map(indices => {
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, indices.length);
      mesh.name = 'scenery-instances'; mesh.renderOrder = source.renderOrder;
      indices.forEach((original, i) => {
        source.getMatrixAt(original, matrix); mesh.setMatrixAt(i, matrix);
        if (source.instanceColor) { source.getColorAt(original, color); mesh.setColorAt(i, color); }
      });
      return { mesh, indices };
    });
    this.instances.set(source, chunks);
    return chunks.map(chunk => chunk.mesh);
  }

  /** Preserve the original deterministic quality subset across spatial batches. */
  setInstanceCount(source: THREE.InstancedMesh, count: number) {
    for (const { mesh, indices } of this.instances.get(source) ?? []) {
      let low = 0; let high = indices.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (indices[middle] < count) low = middle + 1; else high = middle;
      }
      mesh.count = low;
    }
  }

  update(camera: THREE.Camera, fogFar: number) {
    camera.updateWorldMatrix(true, false);
    const view = camera.matrixWorldInverse.elements;
    for (const { mesh, sphere } of this.entries) {
      const p = sphere.center;
      // Fog is based on view depth, not radial distance: wide views must retain
      // side scenery, and free cameras must cull relative to their own position.
      const depth = -(view[2] * p.x + view[6] * p.y + view[10] * p.z + view[14]);
      mesh.visible = depth - sphere.radius <= fogFar && (!(mesh instanceof THREE.InstancedMesh) || mesh.count > 0);
    }
  }
}
