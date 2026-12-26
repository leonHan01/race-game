import * as THREE from 'three';

const CELL_SIZE = 512;
const RIDGE_CELL_SIZE = CELL_SIZE * 2;
const BLOCK_INDICES = 128 * 3;
// Only fixed surfaces with spatially ordered triangles. Animated vertex
// shaders and instanced props keep their existing whole-cell bounds.
const stripLayers = new Set(['rally-terrain', 'rally-road', 'rally-shoulders', 'track-guardrails', 'mountain-cut']);
type StaticMesh = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
type InstanceIds = number[] | Uint16Array | Uint32Array;
interface InstanceChunk { mesh: THREE.InstancedMesh; indices: InstanceIds }
type Partitions = Map<THREE.InstancedBufferAttribute, { count: number; chunks: InstanceChunk[] }>;
interface Entry { mesh: StaticMesh; sphere: THREE.Sphere; range: number; fogScale: number; bounds?: THREE.Box3 }
interface Region { bounds: THREE.Box3; fogScale: number; entries: Entry[]; hidden: boolean }

// Fog uses view depth, so use the nearest corner rather than radial distance.
function closestDepth(view: THREE.Matrix4['elements'], bounds: THREE.Box3) {
  return -(view[2] * (view[2] > 0 ? bounds.max.x : bounds.min.x)
    + view[6] * (view[6] > 0 ? bounds.max.y : bounds.min.y)
    + view[10] * (view[10] > 0 ? bounds.max.z : bounds.min.z) + view[14]);
}

// A densely ordered static layer can keep views of the original storage.
// Scatter other layers into exact-size buffers without identity/tint prefills.
function partitionAttribute(source: THREE.InstancedBufferAttribute, indices: InstanceIds, dense: boolean) {
  const stride = source.itemSize, data = source.array;
  if (dense) {
    const first = indices[0] * stride;
    return new THREE.InstancedBufferAttribute(data.subarray(first, first + indices.length * stride), stride, source.normalized);
  }
  const values = new Float32Array(indices.length * stride);
  for (let i = 0, dest = 0; i < indices.length; i++) {
    const start = indices[i] * stride;
    for (let j = 0; j < stride; j++) values[dest++] = data[start + j];
  }
  return new THREE.InstancedBufferAttribute(values, stride);
}

/** Keep related static batches together while culling each by its own cells. */
export class SceneryGroup extends THREE.Group {}

// Only generated, frozen leaf meshes go here. Their world matrices are
// initialized with the culling bounds and never change during a race.
class StaticChunks extends THREE.Group {
  override updateMatrixWorld(_force?: boolean) {
    this.updateWorldMatrix(false, false);
    this.matrixWorldNeedsUpdate = false;
  }
}

// Keep one contiguous draw and the original index order. A winding road can
// enter the view twice, so retain everything between the first and last hits.
function trimDraw(geometry: THREE.BufferGeometry, blocks: THREE.Box3[], frustum: THREE.Frustum) {
  let first = 0, last = blocks.length - 1;
  while (first <= last && !frustum.intersectsBox(blocks[first])) first++;
  if (first > last) {
    geometry.setDrawRange(0, 0);
    return;
  }
  while (last > first && !frustum.intersectsBox(blocks[last])) last--;
  const start = first * BLOCK_INDICES;
  geometry.setDrawRange(start, Math.min((last + 1) * BLOCK_INDICES, geometry.index!.count) - start);
}

// Static instance transforms are affine. The signs in each matrix row select
// the two extreme corners on that axis, including mirrored and tilted props.
function extreme(e: THREE.Matrix4['elements'], i: number, corner: THREE.Vector3, opposite: THREE.Vector3) {
  const x = e[i], y = e[i + 4], z = e[i + 8];
  return x * (x < 0 ? opposite.x : corner.x) + y * (y < 0 ? opposite.y : corner.y)
    + z * (z < 0 ? opposite.z : corner.z) + e[i + 12];
}

const instanceMatrix = new THREE.Matrix4(), instanceSphere = new THREE.Sphere();
function measureInstances(mesh: THREE.InstancedMesh) {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const box = geometry.boundingBox!;
  const bounds = (mesh.boundingBox ??= new THREE.Box3()).makeEmpty();
  const sphere = (mesh.boundingSphere ??= new THREE.Sphere()).makeEmpty();
  if (box.isEmpty()) return;
  // Read each placement once for both the spatial index and Three's sphere.
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, instanceMatrix);
    sphere.union(instanceSphere.copy(geometry.boundingSphere!).applyMatrix4(instanceMatrix));
    const e = instanceMatrix.elements, { min, max } = bounds;
    min.x = Math.min(min.x, extreme(e, 0, box.min, box.max));
    min.y = Math.min(min.y, extreme(e, 1, box.min, box.max));
    min.z = Math.min(min.z, extreme(e, 2, box.min, box.max));
    max.x = Math.max(max.x, extreme(e, 0, box.max, box.min));
    max.y = Math.max(max.y, extreme(e, 1, box.max, box.min));
    max.z = Math.max(max.z, extreme(e, 2, box.max, box.min));
  }
}

/** Split static scenery spatially while sharing materials and vertex buffers.
 * Only indices change, so road seams, terrain normals and texture UVs stay exact. */
export class SceneryChunks {
  private readonly singles: Entry[] = [];
  private readonly regions: Region[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly viewProjection = new THREE.Matrix4();
  private readonly lastView = new THREE.Matrix4();
  private readonly lastProjection = new THREE.Matrix4();
  private lastFogFar = NaN;
  private readonly lastShadow = new THREE.Frustum();
  private hadShadow = false;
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
        const group = new StaticChunks(); group.name = source.name;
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
    const regions = new Map<string, Region>();
    for (const mesh of meshes) {
      if (mesh instanceof THREE.InstancedMesh) measureInstances(mesh);
      else if (mesh.parent instanceof StaticChunks) this.measureCell(mesh);
      else if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      const sphere = (mesh instanceof THREE.InstancedMesh ? mesh.boundingSphere! : mesh.geometry.boundingSphere!).clone().applyMatrix4(mesh.matrixWorld);
      // These chunks and their world-space culling bounds are static together.
      mesh.matrixAutoUpdate = false;
      mesh.matrixWorldAutoUpdate = false;
      const data = mesh.material instanceof THREE.Material ? mesh.material.userData : undefined;
      const range = data?.drawDistance;
      // A long, thin verge can fill the diameter of a cell's sphere. Test
      // the actual instance bounds for short-range details at switchbacks.
      let bounds: THREE.Box3 | undefined;
      if (mesh instanceof THREE.InstancedMesh) {
        bounds = mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
      } else if (mesh.name === 'scenery-cell' || range !== undefined) {
        // Split cells already have bounds. Small effects like spray need
        // a box too so their distance limit works without spatial splitting.
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
      }
      const entry = { mesh, sphere, range: range ?? Infinity, fogScale: data?.passRange ?? 1, bounds };
      if (!bounds || bounds.isEmpty()) {
        this.singles.push(entry);
        continue;
      }
      // Index nearby layers together without reparenting them. Use their
      // actual union, since a long road segment can cross the cell boundary.
      const x = Math.floor((bounds.min.x + bounds.max.x) / (2 * RIDGE_CELL_SIZE));
      const z = Math.floor((bounds.min.z + bounds.max.z) / (2 * RIDGE_CELL_SIZE));
      const key = `${x},${z}`;
      let region = regions.get(key);
      if (!region) {
        region = { bounds: new THREE.Box3(), fogScale: 0, entries: [], hidden: false };
        regions.set(key, region);
      }
      region.bounds.union(bounds);
      region.fogScale = Math.max(region.fogScale, entry.fogScale);
      region.entries.push(entry);
    }
    for (const region of regions.values()) {
      if (region.entries.length < 4) this.singles.push(...region.entries);
      else this.regions.push(region);
    }
  }

  private measureCell(mesh: StaticMesh) {
    // Shared attributes span the whole stage. Measure only this cell's indices,
    // collecting smaller bounds in the same pass for large ribbons and slopes.
    const geometry = mesh.geometry, indices = geometry.index!.array;
    const positions = geometry.getAttribute('position'), point = new THREE.Vector3();
    const bounds = geometry.boundingBox = new THREE.Box3();
    const blocks: THREE.Box3[] = [];
    const split = indices.length >= 4 * BLOCK_INDICES && stripLayers.has(mesh.parent!.name);
    const stride = split ? BLOCK_INDICES : indices.length;
    for (let start = 0; start < indices.length; start += stride) {
      const box = split ? new THREE.Box3() : bounds;
      const end = Math.min(start + stride, indices.length);
      for (let i = start; i < end; i++) box.expandByPoint(point.fromBufferAttribute(positions, indices[i]));
      if (split) {
        bounds.union(box);
        blocks.push(box.applyMatrix4(mesh.matrixWorld).expandByScalar(.05));
      }
    }
    geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
    if (!split) return;
    // The light sees different sections from the camera. Restore the complete
    // cell after each pass for raycasts, inspection and subsequent frames.
    mesh.onBeforeRender = () => trimDraw(geometry, blocks, this.frustum);
    mesh.onBeforeShadow = () => trimDraw(geometry, blocks, this.lastShadow);
    mesh.onAfterRender = mesh.onAfterShadow = () => geometry.setDrawRange(0, Infinity);
  }

  private splitGeometry(source: StaticMesh): StaticMesh[] {
    const geometry = source.geometry; const index = geometry.index;
    if (!index || index.count < 3000 || Array.isArray(source.material)) return [source];
    const cellSize = source.material.userData.passRange ? RIDGE_CELL_SIZE : CELL_SIZE;
    const positions = geometry.getAttribute('position');
    // One cell ID per triangle replaces three growable JS index entries.
    // Count first, then write straight into each cell's final GPU buffer.
    const cells = index.count / 3 <= 65536 ? new Uint16Array(index.count / 3) : new Uint32Array(index.count / 3);
    const buckets: { size: number; max: number; cursor: number }[] = [];
    const byCell = new Map<string, number>();
    let lastX = NaN, lastZ = NaN, cell = -1;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i); const b = index.getX(i + 1); const c = index.getX(i + 2);
      const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
      const z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
      const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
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
    return buffers.map(indices => {
      const chunk = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) chunk.setAttribute(name, attribute);
      chunk.setIndex(new THREE.BufferAttribute(indices, 1));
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
    // Only retain the original allocation when all of it is in use. Sparse
    // batches can then release rejected placements along with the source.
    const dense = groups.every(ids => ids[ids.length - 1] - ids[0] + 1 === ids.length)
      && groups.reduce((total, ids) => total + ids.length, 0) === source.instanceMatrix.count;
    const chunks = groups.map((indices, cell) => {
      const mesh = new THREE.InstancedMesh(source.geometry, source.material, 0);
      mesh.name = 'scenery-instances'; mesh.renderOrder = source.renderOrder;
      mesh.count = indices.length;
      mesh.instanceMatrix = shared ? shared[cell].mesh.instanceMatrix : partitionAttribute(source.instanceMatrix, indices, dense);
      if (source.instanceColor) mesh.instanceColor = partitionAttribute(source.instanceColor, indices, dense);
      return { mesh, indices };
    });
    partitions.set(source.instanceMatrix, { count: source.count, chunks });
    this.instances.set(source, chunks);
    return chunks.map(chunk => chunk.mesh);
  }

  private groupInstances(source: THREE.InstancedMesh) {
    const buckets = new Map<string, number[]>();
    const data = source.material instanceof THREE.Material ? source.material.userData : undefined;
    // Distant silhouettes share large cells. Short-range blades fade out
    // within 23 m, so a full 512 m batch would submit mostly invisible leaves.
    let cell = CELL_SIZE;
    if (data?.passRange) cell = RIDGE_CELL_SIZE;
    else if (data?.blades && data.drawDistance) cell = CELL_SIZE / 8;
    else if (source.name === 'retaining-stone') cell = CELL_SIZE / 4;
    const e = source.instanceMatrix.array;
    for (let i = 0; i < source.count; i++) {
      const n = i * 16;
      // Rejected tree and rock sites have zero scale. Keep original indices
      // for quality selection, but never submit collapsed geometry.
      if (e[n] === 0 && e[n+1] === 0 && e[n+2] === 0 &&
          e[n+4] === 0 && e[n+5] === 0 && e[n+6] === 0 &&
          e[n+8] === 0 && e[n+9] === 0 && e[n+10] === 0) continue;
      const key = `${Math.floor(e[n+12] / cell)},${Math.floor(e[n+14] / cell)}`;
      let bucket = buckets.get(key);
      if (!bucket) { bucket = []; buckets.set(key, bucket); }
      bucket.push(i);
    }
    const Ids = source.count <= 65536 ? Uint16Array : Uint32Array;
    // Tiny cells cost less without a separate ArrayBuffer.
    return Array.from(buckets.values(), ids => ids.length < 32 ? ids : new Ids(ids));
  }

  /** Preserve the original deterministic quality subset across spatial batches. */
  setInstanceCount(source: THREE.InstancedMesh, count: number) {
    for (const { mesh, indices } of this.instances.get(source) ?? []) {
      let low = 0; let high = indices.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (indices[middle] < count) low = middle + 1; else high = middle;
      }
      if (mesh.count !== low) {
        mesh.count = low;
        this.lastFogFar = NaN;
      }
    }
  }

  update(camera: THREE.Camera, fogFar: number, shadow?: THREE.Frustum) {
    camera.updateWorldMatrix(true, false);
    const sameShadow = !!shadow === this.hadShadow &&
      (!shadow || shadow.planes.every((plane, i) => plane.equals(this.lastShadow.planes[i])));
    if (sameShadow && fogFar === this.lastFogFar && this.lastView.equals(camera.matrixWorldInverse)
      && this.lastProjection.equals(camera.projectionMatrix)) return this.frustum;
    this.hadShadow = !!shadow;
    if (shadow) this.lastShadow.copy(shadow);
    this.lastFogFar = fogFar;
    this.lastView.copy(camera.matrixWorldInverse);
    this.lastProjection.copy(camera.projectionMatrix);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const view = this.lastView.elements;
    this.updateEntries(this.singles, fogFar, shadow);
    for (const region of this.regions) {
      const inLight = shadow?.intersectsBox(region.bounds);
      if (!inLight && (closestDepth(view, region.bounds) > fogFar * region.fogScale || !this.frustum.intersectsBox(region.bounds))) {
        if (!region.hidden) {
          for (const entry of region.entries) entry.mesh.visible = false;
          region.hidden = true;
        }
        continue;
      }
      region.hidden = false;
      this.updateEntries(region.entries, fogFar, inLight ? shadow : undefined);
    }
    return this.frustum;
  }

  private updateEntries(entries: Entry[], fogFar: number, shadow?: THREE.Frustum) {
    const view = this.lastView.elements;
    for (const { mesh, sphere, range, fogScale, bounds } of entries) {
      if ((mesh instanceof THREE.InstancedMesh && mesh.count === 0)
        || (bounds && range !== Infinity && bounds.distanceToPoint(this.eye) > range)) {
        mesh.visible = false;
        continue;
      }
      // Off-camera trees can still shade the road. Three will frustum-cull
      // these independently during the colour and shadow passes.
      if (shadow && mesh.castShadow
        && (bounds ? shadow.intersectsBox(bounds) : shadow.intersectsSphere(sphere))) {
        mesh.visible = true;
        continue;
      }
      const horizon = fogFar * fogScale;
      const p = sphere.center;
      // Fog is based on view depth, not radial distance: wide views must retain
      // side scenery, and free cameras must cull relative to their own position.
      const depth = -(view[2] * p.x + view[6] * p.y + view[10] * p.z + view[14]);
      if (depth - sphere.radius > horizon || depth + sphere.radius < 0) {
        mesh.visible = false;
        continue;
      }
      if (!bounds) { mesh.visible = true; continue; }
      mesh.visible = closestDepth(view, bounds) <= horizon && this.frustum.intersectsBox(bounds);
    }
  }
}
