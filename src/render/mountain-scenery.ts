import { destructible } from './rock-debris';
import { commitInstances } from './instance-batch';
import type { Boulder, RockBreaks } from '../simulation/rock-breaks';
import { rootPatch, understoryMaterial, understoryPatch } from './ecology';
import { trailGravel } from './trail-bed';
import { inClimbPark } from '../simulation/climb-trails';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { terrainSurface } from '../simulation/free-roam';
import { bankDistance, waterLevel, creekWidth, creekX, mountainRock, ROCK_CELL, trailOffset, trailX } from '../simulation/mountain';
import { passObstacles } from '../simulation/pass-obstacles';
import type { StageDefinition } from '../content/stages';
import { fillScarps, graniteMesh, graniteSites, nearBuilding } from './granite-pass';
import { roadsideCanopy, sapling } from './vegetation';
import { tintGeometry } from './vehicle-geometry';

const terrain = (x: number, z: number) => terrainSurface(x, z, false, true);
const { smoothstep } = THREE.MathUtils;

function granite(detail: boolean) {
  const g = detail ? new THREE.SphereGeometry(1, 18, 12) : new THREE.IcosahedronGeometry(1);
  const p = g.getAttribute('position');
  // Duplicated corners on the coarse icosahedron share radial normals.
  if (!detail) g.setAttribute('normal', p.clone());
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const chip = Math.sin(13 * x + 3 * y) * Math.cos(5 * z - 7 * y);
    const wear = 1 + chip * (detail ? .035 : .068);
    p.setXYZ(i, x * wear, y * wear, z * wear);
    const value = .46 + .56 * smoothstep(-.26, .76, y) + chip * .13;
    colors.set([value, value * .99, value * (.9 + y * .1)], 3 * i);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (detail) g.computeVertexNormals();
  return g;
}

function fallenTrunk() {
  // Unit trunk runs along X. The ringed end grain and bark share a draw.
  const bark = new THREE.CylinderGeometry(1, 1, 2, 36, 10, true).rotateZ(-Math.PI / 2);
  const p = bark.getAttribute('position');
  const colors = new Float32Array(p.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getZ(i), p.getY(i));
    const x = p.getX(i);
    const grain = .63 * Math.sin(15 * angle + x * .77) + .37 * Math.cos(9 * angle + x * 3.3);
    const scar = Math.cos(x * 17 + angle * 8) * Math.sin(x * 9 - angle * 4);
    const r = 1 + .058 * grain + .036 * scar;
    p.setXYZ(i, p.getX(i), p.getY(i) * r, p.getZ(i) * r);
    tint.set(scar > .72 ? '#bb874b' : '#623d26').multiplyScalar(1 + grain * .68 + scar * .29 + p.getY(i) * .19).toArray(colors, i * 3);
  }
  bark.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const parts: THREE.BufferGeometry[] = [bark];
  const rings = [0, .19, .36, .4, .65, .7, .84, 1.02];
  for (const side of [-1, 1]) {
    for (let i = 0; i < rings.length - 1; i++) {
      const end = new THREE.RingGeometry(rings[i], rings[i + 1], 24).rotateY(side * Math.PI / 2).translate(side, 0, 0);
      parts.push(tintGeometry(end, ['#8a4f2d','#c68951','#995732','#d5a268','#aa7040','#dfbb80','#4b3122'][i]));
    }
  }
  for (const side of [-1, 1]) {
    const stub = new THREE.CylinderGeometry(.105, .24, 1.24, 7).scale(.13, 1, 1)
      .rotateX(side * 1.19).rotateZ(-side * .096).translate(side * .71, .44, side * 1.19);
    parts.push(tintGeometry(stub, '#563923'));
  }
  const geometry = mergeGeometries(parts)!;
  parts.forEach(part => part.dispose());
  return geometry;
}

function buildObstacles(root: THREE.Object3D, material: THREE.Material, graniteMaterial: THREE.Material) {
  const chips = new THREE.InstancedMesh(granite(false), material, passObstacles.length * 22);
  chips.name = 'pass-gravel';
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  let count = 0;
  for (const o of passObstacles) for (let i = 0; i < 22; i++) {
    const a = (i * 2.4 + o.z), scatter = 1.05 + (i % 6) * .14;
    const u = (o.half + .16) * Math.cos(a) * scatter, v = (o.width + .22) * Math.sin(a) * scatter;
    const x = o.x + u * o.c - v * o.s, z = o.z + u * o.s + v * o.c;
    const r = .046 + .13 * Math.sin(a * 7) ** 4;
    pose.position.set(x, terrain(x, z), z);
    pose.rotation.y = a; pose.scale.set(r, r * .47, r * .81); pose.updateMatrix();
    chips.setMatrixAt(count, pose.matrix);
    chips.setColorAt(count++, color.set(i % 3 ? '#837164' : '#bfa588'));
  }
  root.add(chips);
  let sync: ReturnType<typeof destructible> | undefined;
  for (const kind of ['rock', 'log'] as const) {
    const items = passObstacles.filter(o => o.kind === kind);
    const mesh = new THREE.InstancedMesh(kind === 'log' ? fallenTrunk() : granite(true), kind === 'log' ? material : graniteMaterial, items.length);
    mesh.name = 'pass-' + kind;
    const matrix = new THREE.Matrix4();
    items.forEach((o, i) => {
      const r = kind === 'log' ? o.width : o.height;
      matrix.set(o.c * o.half, 0, -o.s * o.width, o.x,
        o.grade * o.half, r, 0, o.base + o.height - r,
        o.s * o.half, 0, o.c * o.width, o.z, 0, 0, 0, 1);
      mesh.setMatrixAt(i, matrix);
      if (kind === 'rock') mesh.setColorAt(i, new THREE.Color(['#918b7d','#71695f','#aa967b'][i % 3]));
    });
    root.add(mesh);
    if (kind === 'rock') sync = destructible(mesh, items);
  }
  return sync;
}

// One continuous channel per north/south row. Extra width runs under the
// banks, so the actual triangle surface clips pools and gravel bars naturally.
function creekStrip(root: THREE.Object3D, material: THREE.Material, size: number, cells: number) {
  const cols = 32;
  cells *= 2;
  const g = new THREE.PlaneGeometry(1, size, cols, cells).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), uv = g.getAttribute('uv');
  const colors = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
  g.setAttribute('color', colors);
  const mesh = new THREE.Mesh(g, material);
  const hydro = new THREE.BufferAttribute(new Float32Array(p.count * 4), 4);
  g.setAttribute('hydro', hydro);
  mesh.name = 'mountain-creek';
  root.add(mesh);
  const deep = new THREE.Color('#17454b'), shallow = new THREE.Color('#829686');
  const color = new THREE.Color();
  let row = NaN;
  return (iz: number) => {
    if (row === iz) return;
    row = iz;
    mesh.position.z = (iz + .5) * size;
    for (let j = 0, n = 0; j <= cells; j++) {
      const z = iz * size + j * size / cells;
      const x = creekX(z), w = creekWidth(z), level = waterLevel(z);
      const tangent = (creekX(z+.5) - creekX(z-.5));
      const period = Math.PI * 301;
      const travel = Math.abs(z - Math.round(z / (2*period)) * 2*period);
      const downstream = waterLevel(z-1) >= waterLevel(z+1) ? 1 : -1;
      const rocks = [];
      const ix = Math.floor(x/ROCK_CELL), izRock = Math.floor(z/ROCK_CELL);
      for (let a = ix-2; a <= ix+2; a++) for (let b = izRock-1; b <= izRock+1; b++) {
        const rock = mountainRock(a,b);
        if (rock && Math.abs(rock.z-z) < 9 && bankDistance(rock.x,rock.z) < rock.radius) rocks.push(rock);
      }
      for (let i = 0; i <= cols; i++, n++) {
        const lateral = (2 * i / cols - 1) * (w + 5);
        const depth = level - terrain(x + lateral, z);
        let wake = 0;
        for (const rock of rocks) {
          const dz = downstream * (z-rock.z), dx = x + lateral - rock.x;
          const lip = Math.abs(Math.hypot(dx,dz) - rock.radius);
          const tail = Math.abs(dx - tangent*dz) / (rock.radius + .23 * Math.max(0,dz));
          wake = Math.max(wake, 1-smoothstep(.13,1.34,lip),
            smoothstep(0,1,dz) * (1-smoothstep(1,8,dz)) * (1-smoothstep(.24,1.2,tail)));
        }
        hydro.setXYZW(n,depth,wake,travel,tangent);
        p.setXYZ(n, x + lateral, level, z - mesh.position.z);
        uv.setXY(n, lateral, level);
        color.copy(shallow).lerp(deep, smoothstep(.015, .34, depth));
        colors.setXYZ(n, color.r, color.g, color.b);
      }
    }
    hydro.needsUpdate = p.needsUpdate = uv.needsUpdate = colors.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
  };
}

export function mountainScenery(root: THREE.Object3D, size: number, cells: number, side: number, stage: StageDefinition) {
  // The crossed profile supplies the central trunk behind the folded
  // needle sprays. Both meshes use the same two-by-two Blender atlas.
  const crown = roadsideCanopy(stage);
  const distant = sapling().scale(.97, 1.21, .97);
  const core = sapling().scale(.63, 1.21, .63);
  const spruce = mergeGeometries([core, crown])!;
  core.dispose(); crown.dispose();
  const fir = new THREE.MeshLambertMaterial({ name: 'foliage', vertexColors: true, side: THREE.DoubleSide });
  fir.userData.conifers = true;
  const meadow = graniteMesh('meadow').scale(.74, .76, .89), tor = graniteMesh('tor'), talus = graniteMesh('talus');
  const scarp = graniteMesh('scarp');
  const graniteMaterial = new THREE.MeshLambertMaterial({ name: 'bedrock', vertexColors: true });
  const grass = new THREE.MeshLambertMaterial({ name: 'foliage', vertexColors: true, side: THREE.DoubleSide });
  const rock = granite(false), reed = understoryPatch(2).scale(.73, 1.19, .73);
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true });
  const blades = understoryMaterial(130);
  blades.color.set('#a4ab64');
  const slope = new THREE.Vector2();
  const water = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .96,
    roughness: .25, metalness: .08, depthWrite: false });
  water.name = 'water'; water.userData.creek = true;
  const sync = buildObstacles(root, stone, graniteMaterial);
  const gravel = trailGravel(root, size);
  const strips = Array.from({ length: side }, () => creekStrip(root, water, size, cells));
  const matrix = new THREE.Object3D(), tint = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  const frost = new THREE.Color('#dbe0db');
  const palette = ['#96968f', '#675f57', '#aea088', '#787b71', '#887969'];
  const grid = size / ROCK_CELL;
  return {
    sync,
    stream(center: number, low: boolean) {
      gravel(center, low);
      // The first three blocks form the complete core of each fan.
      // Drop the two smallest satellite chips in low quality.
      talus.setDrawRange(0, low ? talus.index!.count * 3 / 5 : Infinity);
      for (let i = 0; i < side; i++) {
        const row = center - Math.floor(side / 2) + i;
        strips[((row % side) + side) % side](row);
      }
    },
    tile(colors: THREE.BufferAttribute, ground: THREE.PlaneGeometry) {
      const cliffs = new THREE.InstancedMesh(scarp, graniteMaterial, 64);
      cliffs.name = 'mountain-scarp';
      const rocks = new THREE.InstancedMesh(tor, graniteMaterial, grid * grid);
      const chips = new THREE.InstancedMesh(rock, stone, 420 * 3);
      const pines = new THREE.InstancedMesh(spruce, fir, 210);
      const fans = new THREE.InstancedMesh(talus, graniteMaterial, 160);
      fans.name = 'mountain-talus';
      const verge = new THREE.InstancedMesh(meadow, grass, 260);
      chips.name = 'mountain-shingle'; pines.name = 'mountain-spruce'; verge.name = 'mountain-meadow';
      const rush = new THREE.InstancedMesh(reed, blades, 180);
      rocks.name = 'mountain-rocks'; rush.name = 'mountain-rushes';
      root.add(rocks, chips, rush, pines, verge, fans, cliffs);
      let mask: ReturnType<typeof destructible>;
      let solid = 0, total = 0, clumps = 0, trees = 0, herbs = 0, piles = 0, ledges = 0;
      return {
        sync(field?: RockBreaks) { mask(field); },
        fill(ix: number, iz: number) {
          const x0 = ix * size, z0 = iz * size;
          for (const batch of [rocks, chips, rush, pines, verge, fans, cliffs]) batch.position.set(x0, 0, z0);
          // Soft baked contact shade. Leave shared boundary vertices untouched.
          function shade(x: number, z: number, radius: number, strength: number) {
            const step = size / cells, u = (x - x0) / step, v = (z - z0) / step;
            for (let j = Math.max(1, Math.ceil(v - radius / step)); j < cells && j <= v + radius / step; j++) {
              for (let i = Math.max(1, Math.ceil(u - radius / step)); i < cells && i <= u + radius / step; i++) {
                const d = ((i - u) ** 2 + (j - v) ** 2) * step * step / (radius * radius);
                if (d >= 1) continue;
                const n = j * (cells + 1) + i, k = 1 - strength * (1 - d) ** 2;
                colors.setXYZ(n, colors.getX(n) * k, colors.getY(n) * k, colors.getZ(n) * k);
              }
            }
          }
          for (const site of graniteSites) shade(site.x, site.z, site.radius + .8, .63);
          let seed = Math.imul(ix, 41333) ^ Math.imul(iz, 943891) ^ 0xccb34;
          const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
          total = clumps = 0;
          const sources: Boulder[] = [];
          let batch = rocks;
          const place = (x: number, z: number, r: number, h: number, yaw: number) => {
            const y = terrainSurface(x, z, false, true, slope);
            matrix.position.set(x - x0, batch === chips ? y - .17 * h : y, z - z0);
            matrix.rotation.set(0, yaw, 0);
            matrix.scale.set(r * 1.08, h, r * (.8 + .32 * random())); matrix.updateMatrix();
            batch.setMatrixAt(total, batch === chips ? rootPatch(matrix.matrix, slope) : matrix.matrix);
            tint.set(palette[Math.floor(random() * palette.length)]);
            if (bankDistance(x, z) < 1.8) tint.multiplyScalar(.56);
            else tint.lerp(frost, smoothstep(139, 174, y) * random());
            batch.setColorAt(total++, tint);
          };
          for (let j = 0; j < grid; j++) for (let i = 0; i < grid; i++) {
            const b = mountainRock(ix * grid + i, iz * grid + j);
            if (b) {
              sources.push(b);
              place(b.x, b.z, b.radius, b.height, b.angle);
              shade(b.x, b.z, b.radius + 2.3, .53);
            }
          }
          solid = total; batch = chips; total = 0;
          // Gravel fans track the shore and shoulders, not a uniform scatter.
          for (let k = 0; k < 420; k++) {
            const z = z0 + random() * size, sign = random() < .5 ? -1 : 1;
            const x = k % 3 === 0 ? x0 + random() * size : k % 3 === 1
              ? creekX(z) + sign * (creekWidth(z) + random() * 6 - 2)
              : trailX(z) + sign * (3 + random() * 6);
            if (x < x0 || x >= x0 + size || inClimbPark(x, z)) continue;
            const bank = bankDistance(x, z);
            if (bank > -.35 && bank < 3 && trailOffset(x, z) > 5 && clumps < rush.instanceMatrix.count && terrain(x,z) < 147) {
              matrix.position.set(x - x0, terrainSurface(x, z, false, true, slope) - .045, z - z0);
              matrix.rotation.set(0, random() * 6, 0);
              matrix.scale.setScalar(.26 + random() * .56); matrix.updateMatrix();
              rush.setMatrixAt(clumps++, rootPatch(matrix.matrix, slope));
            }
            for (let i = 0; i < 3; i++) {
              const px = x + random() * 2 - 1, pz = z + random() * 2 - 1;
              const radius = (.08 + .47 * random() ** 3) * (i ? .57 : 1);
              const h = Math.min(trailOffset(px, pz) < 5 ? .055 : .165, radius * (.43 + random() * .39));
              place(px, pz, radius, h, random() * Math.PI);
            }
          }
          // Scatter in world space, alternating both verges in the low
          // quality prefix. Only the two central tile columns own the trail.
          trees = herbs = 0;
          if (ix === -1 || ix === 0) {
            for (let i = 0; i < pines.instanceMatrix.count; i++) {
              const z = z0 + size * random(), dir = i % 2 ? -1 : 1;
              const x = trailX(z) + dir * (9.25 + random() ** 1.6 * 16.5);
              if (x < x0 || x >= x0 + size || inClimbPark(x, z) || bankDistance(x, z) < 2 || nearBuilding(x, z, 3)) continue;
              const y = terrain(x, z);
              const clearing = Math.sin(z * .08 + x * .12) * Math.cos(z * .12 - x * .05);
              if (y > 144 + random() * 13 || clearing + .67 * random() < -.39) continue;
              const b = mountainRock(Math.floor(x / ROCK_CELL), Math.floor(z / ROCK_CELL));
              if (b && Math.hypot(x - b.x, z - b.z) < b.radius + .45) continue;
              const age = (.42 + .82 * random()) * (1 - .43 * smoothstep(115, 155, y));
              matrix.position.set(x - x0, y - .26 * age, z - z0);
              matrix.rotation.set(0, random() * Math.PI * 2, 0);
              matrix.scale.set(age, age * (.83 + .35 * random()), age);
              matrix.updateMatrix();
              pines.setMatrixAt(trees, matrix.matrix);
              tint.setRGB(.84 + random() * .52, 1 + random() * .28, .92 + random() * .46);
              pines.setColorAt(trees++, tint);
              shade(x, z, 2.6 + 2 * age, .39);
            }
            for (let i = 0; i < 260; i++) {
              const z = z0 + size * random(), dir = i % 2 ? -1 : 1;
              const x = trailX(z) + dir * (4.65 + 7 * random() ** 2);
              if (x < x0 || x >= x0 + size || inClimbPark(x, z) || bankDistance(x, z) < .65 || nearBuilding(x, z, 0)) continue;
              const y = terrainSurface(x, z, false, true, slope);
              if (y > 149 + random() * 9) continue;
              matrix.position.set(x - x0, y, z - z0);
              matrix.rotation.set(0, random() * 1.4 - .7, 0);
              matrix.scale.set(.59 + random(), .44 + random(), .61 + .71 * random());
              matrix.updateMatrix();
              verge.setMatrixAt(herbs, rootPatch(matrix.matrix, slope));
              const dry = smoothstep(47, 137, y) + .35 * Math.sin(z / 9);
              verge.setColorAt(herbs++, tint.setRGB(.93 + dry * .64, .93, .83 + dry * .68));
            }
          }
          // Fallen shards taper away from each scar. A fan is five weathered
          // blocks in one instance. Place the broad axis along the contour,
          // keeping the entire outcrop off the driving line and clear of flags.
          piles = 0;
          if (ix === -1 || ix === 0) {
            for (let k = 0; k < 142; k++) {
              const center = z0 + random() * size;
              const side = k % 2 ? 1 : -1;
              const shore = k % 3 === 0;
              const width = shore ? 1 + random() * 4 : 6.58 + 5.8 * random() ** 2;
              const scale = .63 + random() ** 1.6 * 1.18;
              for (let j = 0; j < 3 && piles < fans.instanceMatrix.count; j++) {
                const z = center + j * (1.2 + random());
                const r = scale * (1 - j * .28);
                const x = (shore ? creekX(z) + side * creekWidth(z) : trailX(z)) + side * (width + random() - .5);
                if (x < x0 || x >= x0 + size || z >= z0 + size || inClimbPark(x, z) || nearBuilding(x, z, r)) continue;
                const distance = trailOffset(x, z);
                if (distance < 5.41 + r || bankDistance(x, z) < -.35) continue;
                const flag = Math.round(z / 27) * 27;
                if (Math.abs(z - flag) < r + .25 && Math.abs(Math.abs(x - trailX(flag)) - 5.8) < r + .2) continue;
                const y = terrain(x, z);
                const dx = (terrain(x + r, z) - terrain(x - r, z)) / (2 * r);
                const dz = (terrain(x, z + r) - terrain(x, z - r)) / (2 * r);
                if (dx * dx + dz * dz > 1.36) continue;
                matrix.position.set(x - x0, y - .023, z - z0);
                matrix.quaternion.setFromUnitVectors(up, normal.set(-dx, 1, -dz).normalize());
                matrix.rotateY(Math.atan2(dx, dz) + random() * 1.22 - .61);
                matrix.scale.set(r, r * (.46 + random() * .66), r * (.67 + random() * .41));
                matrix.updateMatrix();
                fans.setMatrixAt(piles, matrix.matrix);
                tint.set(palette[Math.floor(random() * palette.length)]);
                if (bankDistance(x, z) < 2) tint.multiplyScalar(.61);
                else tint.lerp(frost, smoothstep(141, 173, y) * .58);
                fans.setColorAt(piles++, tint);
                shade(x, z, 1.6 + r, .41);
              }
            }
          }
          ledges = fillScarps(cliffs, ground, random);
          commitInstances(cliffs, ledges);
          commitInstances(fans, piles);
          commitInstances(pines, trees);
          commitInstances(verge, herbs);
          commitInstances(rocks, solid);
          commitInstances(chips, total);
          mask = destructible(rocks, sources);
          commitInstances(rush, clumps);
        },
        detail(near: boolean, low: boolean) {
          rocks.geometry = near ? tor : rock;
          rocks.material = near ? graniteMaterial : stone;
          chips.count = near ? Math.floor(total * (low ? .42 : 1)) : 0;
          fans.count = near ? Math.ceil(piles * (low ? .47 : 1)) : 0;
          fans.visible = fans.count > 0;
          cliffs.count = near ? Math.ceil(ledges * (low ? .48 : 1)) : 0;
          cliffs.visible = cliffs.count > 0;
          pines.geometry = near ? spruce : distant;
          pines.count = low ? Math.ceil(trees * .61) : trees;
          verge.count = near ? Math.floor(herbs * (low ? .28 : 1)) : 0;
          chips.visible = chips.count > 0;
          pines.visible = pines.count > 0;
          verge.visible = verge.count > 0;
          rush.count = near ? Math.floor(clumps * (low ? .4 : 1)) : 0;
          rush.visible = rush.count > 0;
        },
      };
    },
  };
}
