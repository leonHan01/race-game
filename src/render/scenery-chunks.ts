import * as THREE from 'three';

const CELL_SIZE = 512;
type StaticMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
interface InstanceChunk { mesh: THREE.InstancedMesh; indices: number[] }
type Partitions = Map<THREE.InstancedBufferAttribute, { count: number; chunks: InstanceChunk[] }>;

/** Keep related static batches together while culling each by its own cells. */
export class SceneryGroup extends THREE.Group {}

/** Split static scenery spatially while sharing materials and vertex buffers.
 * Only indices change, so road seams, terrain normals and texture UVs stay exact. */
export class SceneryChunks {
  private readonly entries: { mesh: StaticMesh; sphere: THREE.Sphere; range: number; bounds?: THREE.Box3 }[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly viewProjection = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();
  // Only sources retained by quality controls need their instance remapping.
  private readonly instances = new WeakMap<THREE.InstancedMesh, InstanceChunk[]>();

  constructor(root: THREE.Object3D) {
    const meshes: StaticMesh[] = [];
    const partitions: Partitions = new Map();
    const sources = root.children.flatMap(child => child instanceof SceneryGroup ? child.children : [child]);
    for (const source of sources) {
      if (!(source instanceof THREE.Mesh)) continue;
      const parts = source instanceof THREE.InstancedMesh ? this.splitInstances(source, partitions) : this.splitGeometry(source);
      if (parts.length === 1 && parts[0] === source) meshes.push(source);
      else {
        const group = new THREE.Group(); group.name = source.name;
        group.position.copy(source.position); group.quaternion.copy(source.quaternion); group.scale.copy(source.scale);
        group.visible = source.visible; group.add(...parts);
        const parent = source.parent!;
        parent.remove(source); parent.add(group); meshes.push(...parts);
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
      // These chunks and their world-space culling bounds are static together.
      mesh.matrixAutoUpdate = false;
      mesh.matrixWorldAutoUpdate = false;
      const range = mesh.material instanceof THREE.Material ? mesh.material.userData.drawDistance : undefined;
      // A long, thin verge can fill the diameter of a cell's sphere. Test
      // the actual instance bounds for short-range details at switchbacks.
      let bounds: THREE.Box3 | undefined;
      if (mesh instanceof THREE.InstancedMesh) {
        mesh.computeBoundingBox();
        bounds = mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
      } else if (mesh.name === 'scenery-cell' || range !== undefined) {
        // Split cells already have bounds. Small effects like spray need
        // a box too so their distance limit works without spatial splitting.
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
      }
      this.entries.push({ mesh, sphere, range: range ?? Infinity, bounds });
    }
  }

  private splitGeometry(source: StaticMesh): StaticMesh[] {
    const geometry = source.geometry; const index = geometry.index;
    if (!index || index.count < 3000 || Array.isArray(source.material)) return [source];
    const positions = geometry.getAttribute('position');
    // One cell ID per triangle replaces three growable JS index entries.
    // Count first, then write straight into each cell's final GPU buffer.
    const cells = new Uint32Array(index.count / 3);
    const buckets: { size: number; max: number; cursor: number }[] = [];
    const byCell = new Map<string, number>();
    let lastX = NaN, lastZ = NaN, cell = -1;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i); const b = index.getX(i + 1); const c = index.getX(i + 2);
      const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
      const z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
      const cx = Math.floor(x / CELL_SIZE), cz = Math.floor(z / CELL_SIZE);
      if (cx !== lastX || cz !== lastZ) {
        lastX = cx; lastZ = cz;
        const key = `${cx},${cz}`;
        cell = byCell.get(key) ?? buckets.length;
        if (cell === buckets.length) {
          byCell.set(key, cell);
          buckets.push({ size: 0, max: 0, cursor: 0 });
        }
      }
      cells[i / 3] = cell;
      const bucket = buckets[cell];
      bucket.size += 3;
      bucket.max = Math.max(bucket.max, a, b, c);
    }
    if (buckets.length <= 1) return [source];
    const buffers = buckets.map(({ size, max }) => max >= 65535 ? new Uint32Array(size) : new Uint16Array(size));
    for (let i = 0; i < cells.length; i++) {
      const id = cells[i], bucket = buckets[id], buffer = buffers[id];
      buffer[bucket.cursor++] = index.getX(i * 3);
      buffer[bucket.cursor++] = index.getX(i * 3 + 1);
      buffer[bucket.cursor++] = index.getX(i * 3 + 2);
    }
    const point = new THREE.Vector3();
    return buffers.map(indices => {
      const chunk = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) chunk.setAttribute(name, attribute);
      chunk.setIndex(new THREE.BufferAttribute(indices, 1));
      // Shared attributes contain the whole stage; bounds must use this chunk's indices.
      chunk.boundingBox = new THREE.Box3();
      for (const vertex of indices) chunk.boundingBox.expandByPoint(point.fromBufferAttribute(positions, vertex));
      chunk.boundingSphere = chunk.boundingBox.getBoundingSphere(new THREE.Sphere());
      const mesh = new THREE.Mesh(chunk, source.material);
      mesh.renderOrder = source.renderOrder; mesh.name = 'scenery-cell';
      return mesh;
    });
  }

  private splitInstances(source: THREE.InstancedMesh, partitions: Partitions): THREE.InstancedMesh[] {
    if (source.count < 64 && !(source.parent instanceof SceneryGroup)) {
      this.instances.set(source, [{ mesh: source, indices: Array.from({ length: source.count }, (_, i) => i) }]);
      return [source];
    }
    // Trunks and crowns share placement but retain independent bounds,
    // materials, colours and draw counts. Reuse only identical source spans.
    const previous = partitions.get(source.instanceMatrix);
    const shared = previous?.count === source.count ? previous.chunks : undefined;
    const groups = shared ? shared.map(chunk => chunk.indices) : this.groupInstances(source);
    if (!groups.length) {
      // Keep the empty mesh in the scene so its resources are still disposed.
      source.count = 0;
      return [source];
    }
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    const chunks = groups.map((indices, cell) => {
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, shared ? 0 : indices.length);
      mesh.name = 'scenery-instances'; mesh.renderOrder = source.renderOrder;
      if (shared) {
        mesh.instanceMatrix = shared[cell].mesh.instanceMatrix;
        mesh.count = indices.length;
      } else {
        indices.forEach((original, i) => {
          source.getMatrixAt(original, matrix); mesh.setMatrixAt(i, matrix);
        });
      }
      if (source.instanceColor) indices.forEach((original, i) => {
        source.getColorAt(original, color); mesh.setColorAt(i, color);
      });
      return { mesh, indices };
    });
    partitions.set(source.instanceMatrix, { count: source.count, chunks });
    this.instances.set(source, chunks);
    return chunks.map(chunk => chunk.mesh);
  }

  private groupInstances(source: THREE.InstancedMesh) {
    const buckets = new Map<string, number[]>();
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix);
      const e = matrix.elements;
      // Rejected tree and rock sites have zero scale. Keep original indices
      // for quality selection, but never submit collapsed geometry.
      if (e[0] === 0 && e[1] === 0 && e[2] === 0 &&
          e[4] === 0 && e[5] === 0 && e[6] === 0 &&
          e[8] === 0 && e[9] === 0 && e[10] === 0) continue;
      const key = `${Math.floor(e[12] / CELL_SIZE)},${Math.floor(e[14] / CELL_SIZE)}`;
      let bucket = buckets.get(key);
      if (!bucket) { bucket = []; buckets.set(key, bucket); }
      bucket.push(i);
    }
    return [...buckets.values()];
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
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const { mesh, sphere, range, bounds } of this.entries) {
      const p = sphere.center;
      // Fog is based on view depth, not radial distance: wide views must retain
      // side scenery, and free cameras must cull relative to their own position.
      const depth = -(view[2] * p.x + view[6] * p.y + view[10] * p.z + view[14]);
      if (depth - sphere.radius > fogFar || depth + sphere.radius < 0 ||
        (mesh instanceof THREE.InstancedMesh && mesh.count === 0)) {
        mesh.visible = false;
        continue;
      }
      if (!bounds) { mesh.visible = true; continue; }
      // The nearest corner along the view axis gives the exact fog test
      // for a box, including long cells running across the field of view.
      const closest = -(view[2] * (view[2] > 0 ? bounds.max.x : bounds.min.x)
        + view[6] * (view[6] > 0 ? bounds.max.y : bounds.min.y)
        + view[10] * (view[10] > 0 ? bounds.max.z : bounds.min.z) + view[14]);
      mesh.visible = closest <= fogFar && (range === Infinity || bounds.distanceToPoint(this.eye) <= range)
        && this.frustum.intersectsBox(bounds);
    }
    return this.frustum;
  }
}
