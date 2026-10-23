interface Point { x: number; z: number }
interface Segment {
  index: number; x: number; z: number; dx: number; dz: number; lengthSquared: number;
  minX: number; maxX: number; minZ: number; maxZ: number;
}
interface Node {
  minX: number; maxX: number; minZ: number; maxZ: number;
  segments?: Segment[]; left?: Node; right?: Node;
}
export interface SegmentHit { index: number; fraction: number; distanceSquared: number }

function boxDistance(x: number, z: number, node: Node) {
  const dx = Math.max(node.minX - x, 0, x - node.maxX);
  const dz = Math.max(node.minZ - z, 0, z - node.maxZ);
  return dx * dx + dz * dz;
}

function build(segments: Segment[]): Node {
  const node: Node = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const segment of segments) {
    node.minX = Math.min(node.minX, segment.minX); node.maxX = Math.max(node.maxX, segment.maxX);
    node.minZ = Math.min(node.minZ, segment.minZ); node.maxZ = Math.max(node.maxZ, segment.maxZ);
  }
  if (segments.length <= 8) node.segments = segments;
  else {
    const horizontal = node.maxX - node.minX >= node.maxZ - node.minZ;
    segments.sort((a, b) => (horizontal ? a.minX + a.maxX - b.minX - b.maxX : a.minZ + a.maxZ - b.minZ - b.maxZ) || a.index - b.index);
    const middle = segments.length >> 1;
    node.left = build(segments.slice(0, middle)); node.right = build(segments.slice(middle));
  }
  return node;
}

/** Exact nearest segment search. Bounds prune distant branches without changing
 * the selected road at hairpins, intersections, runouts or closed-course seams. */
export class SegmentIndex {
  private readonly root: Node;
  private readonly pending: Node[] = [];
  private hint?: Segment;

  constructor(points: readonly Point[]) {
    const segments: Segment[] = [];
    for (let i = 0; i + 1 < points.length; i++) {
      const a = points[i]; const b = points[i + 1];
      const dx = b.x - a.x; const dz = b.z - a.z;
      // A repeated point has no projectable segment, matching the linear scan.
      if (dx === 0 && dz === 0) continue;
      segments.push({ index: i, x: a.x, z: a.z, dx, dz, lengthSquared: dx * dx + dz * dz,
        minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) });
    }
    this.root = build(segments); this.hint = segments[0];
  }

  nearest(x: number, z: number, hit: SegmentHit = { index: 0, fraction: 0, distanceSquared: Infinity }): SegmentHit {
    hit.index = 0; hit.fraction = 0; hit.distanceSquared = Infinity;
    if (this.hint) this.consider(this.hint, x, z, hit);
    const pending = this.pending; pending.length = 0; pending.push(this.root);
    while (pending.length) {
      const node = pending.pop()!;
      if (boxDistance(x, z, node) > hit.distanceSquared + 1e-9) continue;
      if (node.segments) {
        for (const segment of node.segments) this.consider(segment, x, z, hit);
      } else {
        const left = node.left!; const right = node.right!;
        // Visit the nearer child first so its result can prune the other child.
        if (boxDistance(x, z, left) < boxDistance(x, z, right)) pending.push(right, left);
        else pending.push(left, right);
      }
    }
    return hit;
  }

  private consider(segment: Segment, x: number, z: number, hit: SegmentHit) {
    const fraction = Math.max(0, Math.min(1, ((x - segment.x) * segment.dx + (z - segment.z) * segment.dz) / segment.lengthSquared));
    const squared = (x - segment.x - segment.dx * fraction) ** 2 + (z - segment.z - segment.dz * fraction) ** 2;
    if (squared < hit.distanceSquared || (squared === hit.distanceSquared && segment.index < hit.index)) {
      hit.index = segment.index; hit.fraction = fraction; hit.distanceSquared = squared; this.hint = segment;
    }
  }
}
