import { passStone } from './pass-textures';
import { groundCoverFor, growthAt } from './ground-cover';
import * as THREE from 'three';
import type { RidgeShade } from './gunma-forest';
import type { PassSites } from './mountain-pass';
import { buildRetainingWalls } from './mountain-foot';
import banks from './generated/banks.json';
import type { terrainSampler } from './roadside';
import type { StageDefinition } from '../content/stages';
import type { Track } from '../simulation/track';
import { terrainNoise } from '../simulation/ground';
import { buildPassSigns } from './pass-furniture';
import { buildOutcrops } from './pass-outcrops';

const { smoothstep } = THREE.MathUtils;

// Mountain passes run from +Z down towards -Z. Project the uphill direction onto
// the local road normal so the mountainside changes hands through a switchback.
export function uphillSide(rx: number, rz: number) {
  return THREE.MathUtils.clamp((rz + .48 * rx) * 2.3, -1, 1);
}

export function hillsideHeight(x: number, z: number, elevation: number, distance: number, side: number, margin: number) {
  // Cut away the valley immediately beyond the shoulder. Only rising terrain
  // needs a full grid cell of clearance from the asphalt.
  const span = Math.max(0, distance - (side < 0 ? 10 : margin));
  const fold = terrainNoise(x, z);
  const draw = terrainNoise(x * .63 + 37 * fold, z * .68 - 28 * fold);
  // Incise branching drainage lines across the contour, leaving rounded
  // rock spurs between them. Ease out of the fall line on the valley floor.
  const drainage = 1 - smoothstep(Math.abs(draw + .22 * fold), 0, .2);
  const slope = 168 * Math.tanh(span / 163) * (.89 + .18 * Math.sin(z * .023 + x * .006));
  const shelves = smoothstep(span, 0, 69) * (18 * fold - 23 * drainage + 12 * draw);
  const height = elevation - 1.35 + slope * side + shelves * Math.abs(side);
  return Math.max(-18 + 4 * draw, height);
}

// The road and both banks use the same first station, pitch and road normals.
// Sculpted values are centimetres, followed by rock and light percentages.
export function buildDownhillRoad(root: THREE.Object3D, track: Track, stage: StageDefinition,
  ground: ReturnType<typeof terrainSampler>, sites: PassSites, ridgeShadow?: RidgeShade) {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [], coverage: number[] = [];
  const tint = new THREE.Color(), stone = new THREE.Color(stage.theme.rock);
  const soil = new THREE.Color(stage.theme.shoulder), turf = new THREE.Color(stage.theme.ground);
  const kind = stage.scenery?.landscape;
  const soft = kind === 'fields' || kind === 'prairie' || kind === 'desert';
  const span = track.length + 230;
  // Match ribbonGeometry even if the measured length is a few ulps over a full span.
  const sections = Math.ceil(span / banks.pitch - 1e-9);
  const stride = banks.cut[0].length;
  const rowOffsets = [0];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= sections; i++) {
      const d = -130 + span * i / sections;
      const frame = track.sample(d);
      const rise = side * uphillSide(frame.rx, frame.rz);
      const uphill = smoothstep(rise, 0, .94), valley = smoothstep(-rise, 0, .94);
      const row = (i + (side < 0 ? 17 : 0)) % banks.cut.length;
      const cut = banks.cut[row], fill = banks.fill[row];
      // Leave windows onto the valley where the road crosses a saddle.
      const saddle = smoothstep(Math.sin(d * .021) + .46 * Math.sin(d * .049), -1, .15);
      const scale = (.2 + .8 * saddle) * (1 - .74 * smoothstep(d / track.length, .79, 1));
      const face = uphill * scale * (soft ? .81 : 1.14);
      // Limit the inside offset before neighbouring road normals intersect.
      const bend = Math.max(0, -side * track.curvature(d));
      const width = THREE.MathUtils.clamp(.8 / Math.max(.001, bend) - track.shoulderEdge, 10, 32);
      const bank = soft ? uphill * .45 : uphill;
      const contour = terrainNoise(frame.x * 1.8 + side * 23, frame.z * 1.4);
      const cleft = terrainNoise(frame.x * 3.3, frame.z * 3.7 + 9 * contour);
      const gully = 1 - smoothstep(Math.abs(cleft - .2 * contour), .025, .26);
      const fan = smoothstep(contour + .24 * cleft, -.67, .62);
      // Fade shelves into one another at the heads of side gullies.
      const fault = terrainNoise(frame.x * .86 - 32 * cleft, frame.z * 1.24 + 19 * contour);
      const shoulder = uphill * smoothstep(fault + .24 * contour, -.64, .54);
      // Shift the two rock shelves together at a spur and let them pinch
      // apart in a gully. Keep the apron, drainage and terrain seam fixed.
      const spur = face * (.52 * Math.sin(.31 * d + 2 * contour) + .43 * cleft);
      for (let j = 0; j < stride; j++) {
        const [reach, height, rock, light] = cut[j];
        const [run, drop, gravel, shade] = fill[j];
        const u = THREE.MathUtils.lerp(run, reach, bank) / 100;
        // Let the rock face advance and recede along the road. This warp is
        // monotone across the bank and fixed at both ends of the shoulder.
        const lateral = (u - 3.4) / 28.6;
        const sweep = (uphill * (.73 * fan - .23) + valley * (.9 * fan - .52)) * smoothstep(u, 4, 13);
        const lip = smoothstep(u, 3.4, 6) * (1 - smoothstep(u, 10, 16));
        const ridge = spur * lip + .26 * face * lip * Math.sin(1.2 * u - .22 * d);
        const setback = u <= 3.4 ? u : 3.4 + (lateral * (1 + sweep * (1 - lateral)) + ridge / 28.6) * (width - 3.4);
        const lane = side * (track.shoulderEdge + setback);
        const x = frame.x + frame.rx * lane, z = frame.z + frame.rz * lane;
        let y = frame.y + height / 100;
        if (j > 3) {
          const toe = smoothstep(u, 13, 32);
          // Run consecutive fractures down the same face. Independent
          // displacement on adjacent rows produces saw-toothed summits.
          const fracture = Math.sin(d * .147 + u * .14) * Math.sin(d * .081 - u * .2);
          const rib = shoulder * smoothstep(u, 6, 11) * (1 - smoothstep(u, 11, 22));
          const erosion = 1 + (.16 * contour - .33 * gully) * smoothstep(u, 5, 11) + .061 * fracture + rib * (.08 + .13 * cleft);
          const slump = (3.8 * gully + 1.6 * cleft - 1.4 * fan) * smoothstep(u, 3.4, 11);
          const bankHeight = -.41 + face * erosion * (height + 41) * .01
            + valley * ((drop + 41) * .01 * (1.15 - .42 * fan) - slump);
          y = THREE.MathUtils.lerp(frame.y + bankHeight - .68 * ridge, ground(x, z) - .82, toe);
        }
        if (j) y = sites.carve(x, z, y, 0);
        const n = vertices.length / 3;
        vertices.push(x, y, z);
        const fractureTint = terrainNoise(x * 4.7, z * 5.3);
        const bare = THREE.MathUtils.lerp(gravel * (.31 + .44 * gully), rock, bank) * (soft ? .004 : .01);
        const ledge = smoothstep(u, 5, 8) * (1 - smoothstep(u, 8, 15));
        const exposure = smoothstep(bare + .54 * fractureTint + .32 * cleft - .29 * ledge * gully, .06, .98);
        const edgeBlend = smoothstep(u, 10 + 3 * shoulder, 21 + 2 * shoulder);
        coverage.push(exposure * (1 - edgeBlend), edgeBlend);
        const margin = u < 6 ? u + 1.85 * (growthAt(x, z) - .5) * smoothstep(u, 0, 1.35) : u;
        tint.copy(turf).offsetHSL(.023 * cleft, 0, .055 * contour)
          .lerp(stone, exposure).lerp(soil, 1 - smoothstep(margin, .15, 3.6 + 1.25 * cleft));
        if (!soft) {
          const shade = gully * smoothstep(u, 3, 9) * (1 - exposure);
          tint.offsetHSL(.042 * shade, -.049 * shade, -.094 * shade);
        }
        const sun = .93 + .36 * terrainNoise(x * 2, z * 2) + .18 * fractureTint - .2 * gully;
        tint.multiplyScalar(THREE.MathUtils.lerp(shade, light, bank) * .01 * (1 + (sun - .8) * smoothstep(u, 1, 6)));
        if (ridgeShadow) {
          const shelter = ridgeShadow(x, y, z);
          tint.r *= 1 - .43 * shelter;
          tint.g *= 1 - .34 * shelter;
          tint.b *= 1 - .18 * shelter;
        }
        colors.push(tint.r, tint.g, tint.b);
        if (i && j) {
          const a = n - stride;
          // The viaduct replaces the vertical strip beside the apron.
          if (j === 1 && Math.abs(d - sites.bridge) < 20) continue;
          else if (side > 0) indices.push(a - 1, a, n, a - 1, n, n - 1);
          else indices.push(a - 1, n, a, a - 1, n - 1, n);
        }
      }
      if (i) rowOffsets.push(indices.length);
    }
  }
  // Soften single-station notches along the slope, leaving the surveyed
  // shoulder, bridge cut and the join to the underlying terrain untouched.
  for (const first of [0, sections + 1]) {
    for (let j = 4; j < stride - 1; j++) {
      let previous = vertices[3 * (first * stride + j) + 1];
      for (let i = 1; i < sections; i++) {
        const n = (first + i) * stride + j;
        const k = 3 * n + 1, y = vertices[k];
        if (!sites.reserved(vertices[k - 1], vertices[k + 1])) {
          const bend = previous + vertices[k + 3 * stride] - 2 * y;
          vertices[k] += THREE.MathUtils.clamp(.21 * bend, -1.3, 1.3) * (1 - coverage[2 * n + 1]);
        }
        previous = y;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coverage, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const cut = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    name: 'road-cut', vertexColors: true, side: THREE.DoubleSide,
  }));
  cut.material.userData.landscape = kind;
  passStone(cut.material, stage);
  cut.material.userData.bedding = groundCoverFor(stage);
  cut.name = 'mountain-cut';
  root.add(cut);
  buildPassSigns(root, track, sites);

  // Sample only the local triangles when placing a shrub or a rock. The
  // underlying heightfield is still visible where a bank runs into a hillside.
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const point = new THREE.Vector3(), weights = new THREE.Vector3(), direction = new THREE.Vector3();
  const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
  buildRetainingWalls(root, stage, positions, sections + 1, stride, sites);
  // Finish after the tree and landmark shading has been baked. Match the
  // actual triangle normal and tint before the last row dives underground.
  function blendEdges() {
    const { normal, color } = geometry.attributes;
    const original = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      const blend = coverage[2 * i + 1];
      if (!blend) continue;
      ground(positions.getX(i), positions.getZ(i), tint, direction);
      a.fromBufferAttribute(normal, i).lerp(direction, blend).normalize();
      normal.setXYZ(i, a.x, a.y, a.z);
      tint.lerp(original.fromBufferAttribute(color, i), 1 - blend);
      color.setXYZ(i, tint.r, tint.g, tint.b);
    }
  }

  function height(x: number, z: number, slope?: THREE.Vector2) {
    const base = ground(x, z, undefined, undefined, slope);
    const road = track.project(x, z);
    if (Math.abs(road.lane) > track.shoulderEdge + 34) return base;
    const station = Math.floor((road.distance + 130) * sections / span);
    const start = road.lane < 0 ? 0 : sections;
    point.set(x, 0, z);
    for (let i = Math.max(0, station - 1); i <= Math.min(sections - 1, station + 1); i++) {
      for (let k = rowOffsets[start + i]; k < rowOffsets[start + i + 1]; k += 3) {
        a.fromBufferAttribute(positions, indices[k]);
        b.fromBufferAttribute(positions, indices[k + 1]);
        c.fromBufferAttribute(positions, indices[k + 2]);
        const ay = a.y, by = b.y, cy = c.y;
        a.y = b.y = c.y = 0;
        if (THREE.Triangle.getBarycoord(point, a, b, c, weights) && Math.min(weights.x, weights.y, weights.z) >= -1e-6) {
          const bank = weights.x * ay + weights.y * by + weights.z * cy;
          if (slope && bank > base) {
            a.y = ay; b.y = by; c.y = cy;
            THREE.Triangle.getNormal(a, b, c, direction);
            if (Math.abs(direction.y) > 1e-5) slope.set(-direction.x / direction.y, -direction.z / direction.y);
          }
          return Math.max(base, bank);
        }
      }
    }
    return base;
  }
  function shade(x: number, z: number, radius: number, amount: number, mineral?: THREE.Color) {
    const road = track.project(x, z);
    if (Math.abs(road.lane) > track.shoulderEdge + 32 + radius) return;
    const station = Math.round((road.distance + 130) * sections / span);
    const start = road.lane < 0 ? 0 : sections + 1;
    const color = geometry.getAttribute('color');
    for (let i = Math.max(0, station - 3); i <= Math.min(sections, station + 3); i++) {
      for (let j = 1; j < stride; j++) {
        const k = (start + i) * stride + j;
        const r2 = (positions.getX(k) - x) ** 2 + (positions.getZ(k) - z) ** 2;
        if (r2 >= radius * radius) continue;
        const weight = 1 - r2 / (radius * radius);
        tint.fromBufferAttribute(color, k);
        if (mineral && j >= 3) {
          // Extend the parent rock into the apron under the actual ledge.
          // Use the existing exposure channel to carry the broken edge.
          const uv = geometry.attributes.uv;
          const chips = weight * (.49 + .27 * terrainNoise(positions.getX(k) * 9, positions.getZ(k) * 9));
          const deposit = chips * (1 - uv.getX(k)) * (1 - uv.getY(k));
          uv.setX(k, uv.getX(k) + deposit);
          tint.lerp(mineral, deposit);
        }
        tint.multiplyScalar(1 - amount * weight);
        color.setXYZ(k, tint.r, tint.g, tint.b);
      }
    }
  }
  const outcrops = buildOutcrops(root, track, stage, sites, positions, sections, height, shade);
  return { height, blendEdges, shade, outcrops };
}
