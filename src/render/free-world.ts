import { groundCoverFor } from './ground-cover';
import { commitInstances } from './instance-batch';
import { rockDebris } from './rock-debris';
import type { RockBreaks } from '../simulation/rock-breaks';
import { freeDetails, freeUnderstory } from './free-details';
import { rangeGroves } from './range-groves';
import { trailBed } from './trail-bed';
import { marshHeight, marshMud, marshOffset, marshPosts, marshTrailX, MUD_STEP, trialOffset } from '../simulation/mud-flats';
import { climbPosts, climbTrails, inClimbPark, mudDepth } from '../simulation/climb-trails';
import { MudRuts } from './mud-ruts';
import { surfaceTile } from './road-surface';
import { freeGroundSampler, shadeFreeTile, trailDistance } from './free-ground';
import { landmarkMaterial, landmarks } from './landmarks';
import { fillForest, graniteLandmarks, graniteMesh, trailCoordinates } from './granite-pass';
import { mountainScenery } from './mountain-scenery';
import { rootPatch, understoryMaterial, understoryPatch } from './ecology';
import { sapling } from './vegetation';
import { bankDistance, trailX } from '../simulation/mountain';
import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import { marshSurface, terrainHeight, terrainStep, terrainSurface } from '../simulation/free-roam';

const SIDE = 5;
const slot = (coordinate: number) => ((coordinate % SIDE) + SIDE) % SIDE;

/** A toroidal pool of tile buffers. Only rows/columns beyond the fog are rewritten. */
export function buildFreeWorld(root: THREE.Object3D, stage: StageDefinition) {
  const flying = Boolean(stage.flight);
  const mountain = stage.offroad === 'granite', marsh = stage.offroad === 'mud';
  if (mountain) graniteLandmarks(root);
  if (stage.offroad) buildClimbMarkers(root, marsh);
  const cells = stage.offroad ? 64 : flying ? 48 : 52;
  const step = marsh ? MUD_STEP : terrainStep(flying, mountain), size = cells * step;
  const debris = stage.offroad ? rockDebris(root,marsh) : null;
  const mountainDetails = mountain ? mountainScenery(root, size, cells, SIDE, stage) : null;
  const updateDetails = freeDetails(root, stage);
  const updateCover = flying ? undefined : freeUnderstory(root, stage);
  const theme = stage.theme;
  const landscape = stage.scenery?.landscape;
  const sites = landscape ? new THREE.InstancedMesh(landmarks[landscape].large(),
    landmarkMaterial(landscape, true), SIDE * SIDE * 2) : undefined;
  if (sites) {
    sites.material.userData.freeLandmark = 44;
    sites.name = 'free-landmarks';
    root.add(sites);
  }
  const sampleGround = freeGroundSampler(stage);
  const heightAt = marsh ? marshHeight : (x: number, z: number) => terrainHeight(x, z, flying, mountain);
  const grass = new THREE.Color(theme.ground), sand = new THREE.Color(theme.shoulder);
  const foliage = new THREE.Color(theme.trees);
  const tileMap = flying ? null : surfaceTile();
  const land = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: tileMap?.map ?? null });
  if (tileMap) land.userData.surfaceReady = tileMap.ready;
  const offsets = new THREE.Vector2();
  if (mountain) land.userData.granite = true;
  const ruts = marsh ? new MudRuts() : undefined;
  if (ruts) {
    land.userData.marsh = true;
    land.userData.ruts = ruts;
    land.addEventListener('dispose', () => ruts.texture.dispose());
  }
  land.userData.landscape = landscape;
  land.name = 'landscape';
  land.userData.bedding = groundCoverFor(stage);
  const groves = stage.id === 'open-range' ? rangeGroves(root, stage, land) : undefined;
  const cover = !landscape && !mountain && !flying;
  const leaves = landscape ? landmarkMaterial(landscape, false) : cover ? understoryMaterial(160) : new THREE.MeshLambertMaterial({ name: 'foliage', vertexColors: true });
  const slope = new THREE.Vector2();
  if (landscape) leaves.userData.freeLandmark = 10;
  if (stage.offroad || flying) leaves.side = THREE.DoubleSide;
  if (mountain || (flying && !landscape)) leaves.userData.conifers = true;
  const plant = landscape ? landmarks[landscape].small() : marsh ? understoryPatch(2).scale(1.13,1.83,1.13) : cover ? understoryPatch(3) : sapling();
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  // A single grid defines every tile. Heights, normals and tints change
  // independently, while UVs and uncut triangles stay identical.
  const grid = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2);
  const tiles = Array.from({ length: SIDE * SIDE }, () => {
    const geometry = Object.assign(new THREE.BufferGeometry(), { parameters: grid.parameters });
    geometry.setIndex(grid.index);
    geometry.setAttribute('position', grid.attributes.position.clone());
    geometry.setAttribute('normal', grid.attributes.normal.clone());
    geometry.setAttribute('uv', grid.attributes.uv);
    const colors = new THREE.BufferAttribute(new Float32Array((cells + 1) ** 2 * 3), 3);
    geometry.setAttribute('color', colors);
    const ground = new THREE.Mesh(geometry, land);
    const plants = new THREE.InstancedMesh(plant, leaves, landscape ? (landscape === 'prairie' ? 72 : 24) : mountain ? 900 : flying ? 475 : 240);
    ground.name = 'free-terrain'; plants.name = 'free-vegetation';
    root.add(ground, plants);
    // Only the mountain and marsh also need surface masks in z/w.
    const trail = flying ? null : trailCoordinates(geometry, mountain || marsh ? 4 : 2);
    return { ground, plants, colors, road: mountain ? trailBed(ground) : null, trail, locations: [] as THREE.Matrix4[], details: mountainDetails?.tile(colors, geometry), ix: NaN, iz: NaN, count: 0 };
  });
  const water = flying ? new THREE.Mesh(new THREE.PlaneGeometry(size * SIDE, size * SIDE).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: theme.road, roughness: 0.35, metalness: 0.15 })) : null;
  if (water) { water.material.name = 'water'; water.material.userData.aerial = true; root.add(water); }

  function fill(tile: typeof tiles[number], ix: number, iz: number) {
    const { ground, plants, colors } = tile;
    tile.ix = ix; tile.iz = iz;
    const x0 = ix * size, z0 = iz * size;
    ground.position.set(x0 + size / 2, 0, z0 + size / 2);
    plants.position.set(x0, 0, z0);
    const positions = ground.geometry.getAttribute('position');
    for (let j = 0, n = 0; j <= cells; j++) {
      const z = z0 + j * step, center = mountain ? trailX(z) : marsh ? marshTrailX(z) : 0;
      for (let i = 0; i <= cells; i++, n++) {
        const x = x0 + i * step;
        const mud = marsh ? marshMud(x, z, center) : 0;
        const y = marsh ? marshHeight(x, z, mud) : terrainHeight(x, z, flying, mountain);
        positions.setY(n, y);
        sampleGround(x, y, z, tint, true, mud, offsets);
        if (marsh) {
          tile.trail!.setXYZW(n, x - center, mud, trialOffset(x), z <= 3 && z >= -72 ? 1 : 0);
        } else if (mountain) {
          const wall = z <= 0 && z >= -72 ? 1 - THREE.MathUtils.smoothstep(Math.abs(x - climbTrails[2].x), 3, 9) : 0;
          tile.trail!.setXYZW(n, x - center, bankDistance(x, z), mudDepth(x, z), wall);
          // Compensate for the ochre gravel map on vegetation and snow.
          const snow = THREE.MathUtils.smoothstep(y, 134, 162);
          tint.r *= .86 + .25 * snow;
          tint.g *= 1.03 + .35 * snow;
          tint.b *= 1.26 + .76 * snow;
        } else if (tile.trail) tile.trail.setXY(n, offsets.x, offsets.y);
        colors.setXYZ(n, tint.r, tint.g, tint.b);
      }
    }
    shadeFreeTile(ground.geometry, x0, z0, heightAt, mountain);
    if (tile.trail) tile.trail.needsUpdate = true;
    positions.needsUpdate = colors.needsUpdate = true;
    ground.geometry.computeBoundingSphere();

    // Seed each tile independently so a return trip restores the same clusters.
    let seed = Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663);
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    if (sites) {
      let count = 0;
      for (let i = 0; i < 14 && count < 2; i++) {
        const x = x0 + (count * .5 + .12 + .26 * random()) * size, z = z0 + (.12 + .76 * random()) * size;
        if (trailDistance(x, z) < 62) continue;
        transform.position.set(x, terrainSurface(x, z, false), z);
        transform.rotation.y = random() * Math.PI * 2;
        transform.scale.setScalar(.72 + random() * .45);
        transform.updateMatrix();
        (tile.locations[count++] ??= new THREE.Matrix4()).copy(transform.matrix);
      }
      tile.locations.length = count;
    }
    tile.count = mountain ? fillForest(plants, ground.geometry, random) : 0;
    for (let i = 0; !mountain && i < plants.instanceMatrix.count; i++) {
      const x = random() * size, z = random() * size;
      if (marsh) {
        const wx = x0 + x, wz = z0 + z;
        if (inClimbPark(wx, wz) || Math.abs(marshOffset(wx, wz)) < 7 || marshMud(wx, wz) > .8) continue;
        const age = .55 + random() * .85;
        transform.position.set(x, marshSurface(wx, wz, slope) - .04, z);
        transform.rotation.y = random() * Math.PI * 2;
        transform.scale.set(age, age, age);
        transform.updateMatrix();
        plants.setMatrixAt(tile.count, rootPatch(transform.matrix, slope));
        tint.copy(foliage).lerp(grass, random()).multiplyScalar(.72 + random() * .6);
        plants.setColorAt(tile.count++, tint);
        continue;
      }
      const y = terrainSurface(x0 + x, z0 + z, flying, false, slope);
      if (flying ? y < 7 || y > 135 : trailDistance(x0 + x, z0 + z) < 17) continue;
      const r = random();
      if (landscape) {
        transform.position.set(x, y, z);
        transform.rotation.y = random() * Math.PI * 2;
        transform.scale.setScalar(.6 + .8 * r);
        transform.updateMatrix();
        plants.setMatrixAt(tile.count++, landscape === 'prairie' ? rootPatch(transform.matrix, slope) : transform.matrix);
        continue;
      }
      const width = flying ? .68 + r*.74 : 0.25 + r * 0.85;
      const height = flying ? .78 + r*.59 : width * (.56 + .18 * Math.sin(.16*x + .19*z));
      transform.position.set(x, y - (flying ? height*.5 : .025), z);
      transform.rotation.y = random() * Math.PI * 2;
      transform.scale.set(width, height, width); transform.updateMatrix();
      plants.setMatrixAt(tile.count, flying ? transform.matrix : rootPatch(transform.matrix, slope));
      tint.copy(foliage).lerp(grass, random() * 0.55).multiplyScalar(0.7 + random() * 0.5);
      if (flying) tint.setRGB(.97,1.19,1.07).multiplyScalar(.79+.46*random());
      if (cover) tint.multiplyScalar(1.52);
      if (!flying && r < 0.21) tint.lerp(sand, 0.76);
      plants.setColorAt(tile.count++, tint);
    }
    commitInstances(plants, tile.count);
    tile.details?.fill(ix, iz);
    tile.road?.(x0, z0);
  }

  let lastX = NaN, lastZ = NaN, low = false;
  return {
    sampleGround, ruts,
    update(x: number, z: number, lightweight: boolean, field?: RockBreaks) {
      updateDetails(x,z,lightweight);
      updateCover?.(x,z,lightweight);
      groves?.(x,z);
      const cx = Math.floor(x / size), cz = Math.floor(z / size);
      const changed = debris?.(x,z,lightweight,field);
      if (changed) mountainDetails?.sync?.(field);
      if (cx === lastX && cz === lastZ && low === lightweight) {
        if (changed && mountainDetails) for (const tile of tiles) tile.details?.sync(field);
        return;
      }
      lastX = cx; lastZ = cz; low = lightweight;
      mountainDetails?.stream(cz, low);
      water?.position.set((cx + 0.5) * size, 0, (cz + 0.5) * size);
      const radius = Math.floor(SIDE / 2);
      for (let iz = cz - radius; iz <= cz + radius; iz++) for (let ix = cx - radius; ix <= cx + radius; ix++) {
        const tile = tiles[slot(iz) * SIDE + slot(ix)];
        const recycled = tile.ix !== ix || tile.iz !== iz;
        if (recycled) fill(tile, ix, iz);
        if (recycled || changed) tile.details?.sync(field);
        tile.details?.detail(Math.abs(ix - cx) <= 1 && Math.abs(iz - cz) <= 1, low);
        tile.plants.count = low ? Math.floor(tile.count / 2) : tile.count;
      }
      if (sites) {
        // One batch for the entire pool, with small local float32 coordinates.
        sites.position.set(cx * size, 0, cz * size);
        sites.count = 0;
        for (const tile of tiles) for (const matrix of tile.locations) {
          transform.matrix.copy(matrix);
          transform.matrix.elements[12] -= sites.position.x;
          transform.matrix.elements[14] -= sites.position.z;
          sites.setMatrixAt(sites.count++, transform.matrix);
        }
        commitInstances(sites, sites.count);
      }
    },
  };
}

function buildClimbMarkers(root: THREE.Object3D, marsh: boolean) {
  const anchors = marsh ? marshPosts : climbPosts;
  const m = new THREE.Matrix4();
  // Colour-coded pairs mark the boundaries and carry the recovery eyes.
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.079,.123,1,9),
    new THREE.MeshStandardMaterial({ color: '#383632' }), anchors.length);
  const markers = new THREE.InstancedMesh(graniteMesh('gate'),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), anchors.length);
  markers.name = 'climb-pennants';
  const eyes = new THREE.InstancedMesh(new THREE.TorusGeometry(.155,.04,6,14),
    new THREE.MeshStandardMaterial({ color: '#ff9923' }), anchors.length);
  posts.name = 'climb-posts';
  eyes.name = 'winch-eyes';
  anchors.forEach(({x,z,side,color},i) => {
    const y = marsh ? marshSurface(x, z) : terrainSurface(x,z,false,true);
    const height = z === -66 ? 4.3 : 2.39;
    posts.setMatrixAt(i,m.makeScale(1,height+.24,1).setPosition(x,y+height/2-.12,z));
    markers.setMatrixAt(i,m.makeRotationY(side < 0 ? Math.PI : 0).setPosition(x, y + height - 2.64, z));
    markers.setColorAt(i,new THREE.Color(color));
    eyes.setMatrixAt(i,m.makeTranslation(x,y+1.12,z));
  });
  root.add(posts,markers,eyes);
}
