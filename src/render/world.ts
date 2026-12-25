import { groundCoverFor } from './ground-cover';
import { planSight } from './stage-sights';
import { rockGeometry } from './ecology';
import { usuiValley } from './usui-scenery';
import { buildFujiLake, fujiCherry, fujiClearing } from './fuji-lake';
import { buildVergeLeaves } from './gunma-verge';
import { buildPassStops } from './gunma-stops';
import { buildGunmaScenery, buildLookout } from './gunma-scenery';
import { roadsideDetails } from './map-details';
import { buildPavement } from './pavement';
import { akagiPasture, fitCrown, gunmaForest, gunmaProfile, gunmaRelief } from './gunma-forest';
import { ridgeShade, roadShade } from './road-shade';
import { buildPass, passShelves, passSites } from './mountain-pass';
import { buildDownhillRoad, hillsideHeight, uphillSide } from './downhill-road';
import { slopeScatter } from './slope-scatter';
import { buildRidgeStone, landform, shadeLandforms, slopeCover, softenTerrain, terrainGeometry } from './landforms';
import { landscapeStage } from '../content/landscapes';
import { buildRoadside, terrainSampler } from './roadside';
import { buildGroundCover } from './mountain-foot';
import { buildHillside } from './hillside';
import { buildVerges } from './verge';
import { isMesa, panoramaFor } from './horizon';
import { buildSlopeScrub, buildTreeline, crownSprays, roadsideCanopy, treeTrunk, usesSpruce } from './vegetation';
import { courseEdge } from './course-edge';
import { buildFreeWorld } from './free-world';
import { freeGrassGround, meadow as buildMeadow } from './meadow';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SECTORS, Track } from '../simulation/track';
import { terrainNoise as noise, terrainOffset as terrainHeight, shoulderBlend } from '../simulation/ground';
import { startingGrid } from '../simulation/opponents';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';
import { bindRoadSurface, surfaceTile, wheelWear } from './road-surface';
import { buildTrailFeatures } from './trail-features';
import { roadProfile } from '../simulation/road-profile';
import { ribbon, ribbonGeometry, ROAD_SURFACE_OFFSET } from './road';
import { buildMiniHome } from './mini-home';
import { buildDesktop } from './desktop';
import { buildIndoorVenue } from './venue';
import { buildGrandstands } from './grandstands';
import { buildCircuitFurniture } from './circuit-furniture';
import { CircuitLighting } from './circuit-lighting';
import { buildTrackBarriers } from './track-barriers';
import { buildCoasterPark } from './coaster-park';
import { SegmentIndex, type SegmentHit } from '../simulation/segment-index';
import { buildCity } from './city';
import { buildVelocityMap, levelClearing } from './velocity-maps';
import { SceneryChunks } from './scenery-chunks';
import { buildFlightWorld } from './flight-world';
import { buildChalets } from './waystations';
import { routeBanks } from './route-effects';
import type { PassSources } from '../ambience';

type Grandstands = NonNullable<ReturnType<typeof buildGrandstands>>;

export interface WorldScenery {
  home?: ReturnType<typeof buildMiniHome>;
  desktopSpan?: THREE.Group;
  lifeGround?: (x: number, z: number) => number;
  sight?: ReturnType<typeof planSight>;
  atmosphereSources?: THREE.Vector3[];
  passSources?: PassSources;
  chaletLights?: { value: number };
  setVenueLightweight?: (low: boolean) => void;
  setVenueWeather?: (night: boolean, rain: boolean) => void;
  grass?: ReturnType<typeof buildMeadow>;
  free?: ReturnType<typeof buildFreeWorld>;
  extend?: (x: number, z: number) => void;
  crowns?: THREE.InstancedMesh;
  trunks?: THREE.InstancedMesh;
  rocks?: THREE.InstancedMesh;
  details?: THREE.InstancedMesh;
  verges?: ReturnType<typeof buildVerges>;
  cover?: ReturnType<typeof buildGroundCover>;
  forest?: ReturnType<typeof buildTreeline>;
  crowd?: Grandstands['crowd'];
  gridLights?: (seconds: number) => void;
  circuitLighting?: CircuitLighting;
  standClock?: { value: number };
  finale?: Grandstands['finale'];
  confetti?: Grandstands['confetti'];
  detailCount?: number;
  treeCount: number;
  chunks?: SceneryChunks;
  flight?: { update(passed: number): void };
}

function randomSource(seed = 48) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

function signTexture(text: string, subtext: string, background = '#e5b644') {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background; ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#232922'; ctx.font = 'italic 900 125px Arial'; ctx.textAlign = 'center'; ctx.fillText(text, 512, 149);
  ctx.font = 'bold 34px Arial'; ctx.fillText(subtext, 512, 215);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildWorld(scene: THREE.Object3D, track: Track, stage = landscapeStage(track.definition, 'auto')): WorldScenery {
  const landscape = stage.scenery?.landscape;
  const downhill = track.mountainPass;
  const trail = stage.bikeTrail;
  const meadow = downhill && (landscape === 'prairie' || landscape === 'fields');
  // Only extend the ground and its low-cost silhouettes. Roads, props and
  // near trees keep the normal scene fog and visibility budget.
  const passRange = downhill ? (stage.id === 'mist-descent' && !landscape ? 1.55 : 2.2) : 1;
  const background = panoramaFor(stage);
  const terrainKind = landscape ?? (background === 'desert' ? 'desert' : isMesa(stage) ? 'wasteland' : downhill || stage.surfaceCode === 'SNOW' ? 'mountains' : undefined);
  if (stage.city) {
    buildCity(scene, stage.city);
    return { treeCount: 0, chunks: new SceneryChunks(scene), sight: planSight(track, stage) };
  }
  if (stage.freeRoam && !stage.freeCourse) {
    return { treeCount: 0, free: buildFreeWorld(scene, stage), grass: buildMeadow(scene, stage, freeGrassGround(stage)),
      sight: planSight(track, stage) };
  }
  if (track.definition.flight) return { ...buildFlightWorld(scene, track), sight: planSight(track, stage) };
  if (stage.venue?.kind === 'desk') {
    if (stage.id === 'mini-home') return { treeCount: 0, home: buildMiniHome(scene, track) };
    return { treeCount: 0, ...buildDesktop(scene, track) };
  }
  if (stage.venue) {
    const hall = buildIndoorVenue(scene, track);
    if (!stage.freeCourse) buildCourseFurniture(scene, track);
    const floor = hall.getObjectByName('venue-floor')!;
    return { treeCount: 0, sight: planSight(track, stage), standClock: hall.standClock,
      setVenueWeather: hall.setWeather, setVenueLightweight: hall.setLightweight, extend: stage.freeCourse ? (x, z) => {
      // Move in whole texture tiles so the concrete stays still under the wheels.
      floor.position.x = 5000 * Math.round(x / 5000);
      floor.position.z = 5000 * Math.round(z / 5000);
    } : undefined };
  }
  const random = randomSource(734);
  const theme = stage.theme;
  const sites = downhill ? passSites(track) : undefined;
  const usui = stage.id === 'usui' && !landscape ? usuiValley(track) : undefined;
  const fujiLake = stage.id === 'fuji-lake' && !landscape;
  const circuitLighting = stage.grandstands ? new CircuitLighting(scene, track) : undefined;
  const stands = buildGrandstands(scene, track, circuitLighting);
  const occupied = stands && circuitLighting ? (x: number, z: number) =>
    stands.reserved(x, z) || circuitLighting.reserved(x, z) : sites?.reserved;
  const profile = gunmaProfile(stage);
  // Look across the descending S curves from the highest bend on Pine Ridge.
  const crest = stage.id === 'pine' && landscape === 'mountains' ? track.project(-180, -3280) : undefined;
  const vista = (x: number, z: number) => {
    if (!crest) return 0;
    const dx = x - crest.x, dz = z - crest.z;
    const along = dx * crest.tx + dz * crest.tz;
    if (along < -40 || along > 410) return 0;
    const width = 53 + .47 * along;
    const { smoothstep } = THREE.MathUtils;
    return smoothstep(along, -40, 15) * (1 - smoothstep(along, 265, 410))
      * (1 - smoothstep(Math.abs(dx * crest.rx + dz * crest.rz), .6 * width, width));
  };
  const clearing = profile && stage.id === 'akagi' ? akagiPasture(track) : undefined;
  const edge = track.shoulderEdge;
  buildTrackBarriers(scene, track, stage);
  track.courseGround = undefined;

  // A single heightfield avoids overlapping terrain ribbons covering winding roads.
  const spacing = trail ? 4 : 18;
  const guide = Array.from({ length: Math.ceil((track.length + 320) / spacing) + 1 }, (_, i) => track.sample(i * spacing - 160));
  const guideIndex = new SegmentIndex(guide);
  const groundHit: SegmentHit = { index: 0, fraction: 0, distanceSquared: Infinity };
  const groundSample = { height: 0, elevation: 0, distance: 0, side: 0 };
  const groundAt = (x: number, z: number) => {
    const hit = guideIndex.nearest(x, z, groundHit);
    const a = guide[hit.index]; const b = guide[hit.index + 1];
    let elevation = a.y + (b.y - a.y) * hit.fraction;
    const distance = Math.sqrt(hit.distanceSquared);
    groundSample.distance = distance;
    if (downhill) {
      const rx = a.rx + (b.rx - a.rx) * hit.fraction, rz = a.rz + (b.rz - a.rz) * hit.fraction;
      const side = Math.sign((x - a.x) * rx + (z - a.z) * rz) * uphillSide(rx, rz);
      groundSample.side = side;
      groundSample.elevation = elevation;
      groundSample.height = hillsideHeight(x, z, elevation, distance, side, terrainMargin);
    } else {
      if (track.hasJumps) elevation = track.elevation((hit.index + hit.fraction) * spacing - 160);
      groundSample.height = elevation + terrainHeight(x, z, distance);
    }
    return groundSample;
  };
  // Cover the full route and its scenery without increasing the terrain vertex budget.
  const extent = downhill ? 470 : 260;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const point of guide) {
    minX = Math.min(minX, point.x - extent); maxX = Math.max(maxX, point.x + extent);
    minZ = Math.min(minZ, point.z - extent); maxZ = Math.max(maxZ, point.z + extent);
  }
  const terrainWidth = maxX - minX; const terrainDepth = maxZ - minZ;
  const cell = Math.max(12, Math.sqrt(terrainWidth * terrainDepth / (140 * 282)));
  const columns = Math.max(1, Math.floor(terrainWidth / cell));
  const rows = Math.max(1, Math.floor(terrainDepth / cell));
  const color = new THREE.Color();
  const terrainMargin = edge + Math.hypot(terrainWidth / columns, terrainDepth / rows) + 5;
  const stone = new THREE.Color(theme.rock), soil = new THREE.Color(theme.shoulder);
  const groundTint = new THREE.Color(theme.ground);
  const grassTint = new THREE.Color('#9eaf52');
  const roadDistance = (x: number, z: number) => Math.sqrt(guideIndex.nearest(x, z, groundHit).distanceSquared);
  const slopeMask = new Float32Array((columns + 1) * (rows + 1));
  // Preserve double precision until shading and height adjustments are complete.
  const positions = new Float64Array(slopeMask.length * 3);
  const colors = new Float64Array(positions.length);
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) {
      const x = minX + j / columns * terrainWidth; const z = maxZ - i / rows * terrainDepth;
      const ground = groundAt(x, z);
      // Sculpt only beyond the barrier and an entire cell diagonal. No triangle
      // touching the road or its apron can inherit the extra height.
      const fade = THREE.MathUtils.smoothstep(ground.distance - terrainMargin, 0, downhill ? 78 : 51);
      const wave = x * .034 + z * .018 + 1.7 * Math.sin(z * .027 - x * .011);
      const n = i * (columns + 1) + j;
      slopeMask[n] = THREE.MathUtils.smoothstep(ground.distance - terrainMargin, 0, 38);
      const amplitude = downhill ? (meadow ? 1.08 : .57) + .24 * ground.side : 1;
      const base = amplitude * landform(terrainKind, x, z, wave);
      const relief = fade * (profile ? gunmaRelief(profile, x, z, ground.side, base) : base * (1 - .9 * vista(x, z)));
      positions[n * 3] = x;
      const field = clearing && ground.side < 0 ? clearing(x, z) * slopeMask[n] : 0;
      let y = ground.height + relief;
      if (field) y = THREE.MathUtils.lerp(y, ground.elevation - 7 - .14 * ground.distance + 2 * Math.sin(wave), field);
      positions[n * 3 + 1] = Math.max(-24, y);
      positions[n * 3 + 2] = z;
      const patch = noise(x + 45, z - 73);
      color.copy(groundTint).offsetHSL(patch * .019, patch * .045, noise(x, z) * .053 + .025);
      if (field) color.lerp(grassTint, .76 * field);
      color.lerp(soil, 1 - THREE.MathUtils.smoothstep(ground.distance, edge, edge + 6));
      if (downhill) color.multiplyScalar(1 + .16 * fade * ground.side);
      if (ground.distance > edge) {
        if (landscape === 'fields') {
          const parcel = Math.floor((x + z * .34) / 85) + 2 * Math.floor((z - x * .34) / 137);
          color.offsetHSL(.035 * Math.sin(parcel * 2), .025, .07 * Math.cos(parcel * 5));
        }
        if (background === 'desert') color.multiplyScalar(1 + .16 * Math.cos(wave));
        if (landscape === 'prairie') color.offsetHSL(.023 * Math.sin(wave), 0, .045 * Math.sin(x * .02 - z * .045));
      }
      color.toArray(colors, n * 3);
    }
  }
  softenTerrain(positions, slopeMask, columns, rows, !!downhill);
  if (stage.velocity) levelClearing(stage, positions);
  if (fujiLake) buildFujiLake(scene, positions, roadDistance);
  if (sites) {
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], z = positions[i + 2];
      const y = sites.carve(x, z, positions[i + 1], cell * .91);
      positions[i + 1] = usui ? usui.sculpt(x, z, y, roadDistance) : y;
    }
    buildPass(scene, track, sites, !!profile);
  }
  const ridgeStone = meadow ? stone.clone().lerp(new THREE.Color('#686760'), .72) : stone;
  const crests = shadeLandforms(positions, colors, columns, rows, cell, ridgeStone, terrainKind, downhill ? slopeMask : undefined);
  const ridge = profile ? ridgeShade(positions, colors, columns, rows) : undefined;
  const woods = profile && ridge ? gunmaForest(profile, ridge, clearing) : undefined;
  const shadows = sites ? roadShade(track, sites, ridge) : undefined;
  if (sites && shadows) buildPavement(scene, track, sites, shadows, stage);
  const terrain = terrainGeometry(positions, colors, columns, rows, slopeMask);
  const groundMesh = new THREE.Mesh(terrain, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
  groundMesh.material.userData.landscape = terrainKind;
  groundMesh.material.userData.terrainDetail = true;
  if (downhill) Object.assign(groundMesh.material.userData, { passRange, ridgeStone });
  groundMesh.material.userData.bedding = groundCoverFor(stage);
  groundMesh.material.name = 'landscape'; groundMesh.name = 'rally-terrain'; scene.add(groundMesh);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(16000, terrainWidth + 4000), Math.max(16000, terrainDepth + 4000)), new THREE.MeshBasicMaterial({ color: theme.ground }));
  floor.rotation.x = -Math.PI / 2; floor.position.set((minX + maxX) / 2, -28, (minZ + maxZ) / 2); scene.add(floor);

  const baseHeight = terrainSampler(terrain, columns, rows, minX, maxZ, terrainWidth, terrainDepth);
  const banks = sites ? buildDownhillRoad(scene, track, stage, baseHeight, sites, ridge) : undefined;
  const sampleTerrain = banks?.height ?? ((x: number, z: number, slope?: THREE.Vector2) =>
    baseHeight(x, z, undefined, undefined, slope));
  usui?.build(scene, sampleTerrain);
  const landmark = fujiLake ? fujiClearing :
    !landscape && stage.id === 'akagi' ? buildLookout(scene, track, sampleTerrain) : usui?.reserved;
  const atmosphereSources = routeBanks(track, stage, sampleTerrain);
  const obstacles = stage.velocity || stands ? buildVelocityMap(scene, track, sampleTerrain, occupied, circuitLighting, atmosphereSources) : occupied;
  // Bake contact shading into the terrain once, including treeless stages.
  const groundColor = terrain.getAttribute('color');
  const shade = new Float32Array(groundColor.count);
  const existingSite = crest ? (x: number, z: number) => vista(x, z) > .22 || obstacles?.(x, z) :
    landmark ? (x: number, z: number) => landmark(x, z) || obstacles?.(x, z) : obstacles;
  const sight = planSight(track, stage, sampleTerrain, existingSite);
  const occupiedSite = sight ? (x: number, z: number) => sight.reserved(x,z) || existingSite?.(x,z) : existingSite;
  if (sight) shadeGround(sight.x, sight.z, sight.radius, .29);
  const stops = profile ? buildPassStops(scene, track, sampleTerrain, roadDistance,
    (x,z) => occupiedSite?.(x,z) || woods?.pasture(x,z), shadeGround) : undefined;
  const hamlet = !downhill && !stage.velocity && !stands && !stage.coaster && !trail &&
    (landscape === 'mountains' || landscape === 'prairie' || landscape === 'fields' || (!landscape && stage.id === 'alpine'))
    ? buildChalets(scene, track, (x, z) => occupiedSite?.(x, z) ? NaN : sampleTerrain(x, z), roadDistance, shadeGround)
    : stops;
  const reserved = hamlet ? (x: number, z: number) => hamlet.reserved(x, z) || occupiedSite?.(x, z) : occupiedSite;
  circuitLighting?.finish();
  const plantHeight = (x: number, z: number, slope?: THREE.Vector2) =>
    reserved?.(x, z) ? NaN : sampleTerrain(x, z, slope);
  let gridLights: WorldScenery['gridLights'];
  if (stage.freeCourse) {
    // The surrounding mesh continues the nearest edge without a drop.
    track.courseGround = (x, z) => sampleTerrain(
      THREE.MathUtils.clamp(x, minX, maxX - .0001), THREE.MathUtils.clamp(z, minZ + .0001, maxZ));
  } else if (stands) gridLights = buildCircuitFurniture(scene, track);
  else buildCourseFurniture(scene, track);
  buildCoasterPark(scene, track);
  const woodland = downhill && usesSpruce(stage);
  const treeCount = Math.round((woodland ? 2920 : 2400) * theme.density);
  function shadeGround(x: number, z: number, radius: number, strength: number) {
    const gx = (x - minX) / terrainWidth * columns, gz = (maxZ - z) / terrainDepth * rows;
    const r = Math.max(1, radius / cell);
    for (let j = Math.ceil(gz - r); j <= gz + r; j++) for (let k = Math.ceil(gx - r); k <= gx + r; k++) {
      if (k < 0 || k > columns || j < 0 || j > rows) continue;
      const weight = (1 - Math.abs(k - gx) / r) * (1 - Math.abs(j - gz) / r);
      const n = j * (columns + 1) + k;
      shade[n] += weight * strength;
      const factor = 1 - Math.min(.52, shade[n]);
      groundColor.setXYZ(n, colors[n * 3] * factor, colors[n * 3 + 1] * factor, colors[n * 3 + 2] * factor);
    }
  }
  const flowers = stage.mountainPass && !landscape
    ? buildGunmaScenery(scene, track, plantHeight, roadDistance, randomSource(196), banks?.shade) : undefined;
  const shelves = sites ? passShelves(track, sites) : [];
  const verges = buildVerges(scene, track, stage, plantHeight, roadDistance, randomSource(829));
  const rockClearance = (x: number, z: number) =>
    stops?.reserved(x,z) || usui?.reserved(x, z) || woods?.pasture(x, z) || sight?.reserved(x, z) ? 0 : roadDistance(x, z);
  const ledges = downhill ? buildRidgeStone(scene, track, ridgeStone, passRange, baseHeight, rockClearance, shadeGround, randomSource(1061)) : undefined;
  const leaves = buildVergeLeaves(scene, stage, track, plantHeight, roadDistance, randomSource(347), banks?.shade);
  if (leaves) verges.push(leaves);
  if (flowers) verges.push(flowers);
  if (ledges) verges.push(ledges);
  if (banks) verges.push(banks.outcrops.layer);
  verges.push(...buildHillside(scene, track, stage, plantHeight, roadDistance, randomSource(754), banks?.shade, shelves, banks?.outcrops.shrubs));
  verges.push(...roadsideDetails(scene, track, stage, plantHeight, roadDistance, shadeGround));
  const cover = buildGroundCover(scene, stage, track, plantHeight, randomSource(993), roadDistance, banks?.outcrops.shrubs);
  const details = landscape ? buildRoadside(scene, track, landscape, plantHeight, roadDistance, randomSource(828), shadeGround) : undefined;
  const wooded = usesSpruce(stage) || (!landscape && theme.density >= .42);
  const forest = wooded || meadow ? buildTreeline(scene, track, stage, plantHeight, roadDistance, shadeGround, randomSource(438), ledges?.mesh, crests, woods) : undefined;
  if (downhill && forest) forest.mesh.material.userData.passRange = passRange;
  if (ledges) {
    const scrub = forest ? buildSlopeScrub(scene, track, stage, plantHeight, roadDistance, ledges.mesh, forest.mesh, randomSource(819)) : undefined;
    if (scrub) verges.push(scrub);
    const contacts = slopeCover(minX, maxZ, terrainWidth, terrainDepth, forest?.mesh, ledges.mesh, scrub?.mesh);
    const scatter = slopeScatter(randomSource(491));
    Object.assign(groundMesh.material.userData, { contacts, scatter });
    groundMesh.material.addEventListener('dispose', () => { contacts.map.dispose(); scatter.dispose(); });
  }
  const grass = buildMeadow(scene, stage, (x, z, slope) =>
    roadDistance(x, z) < edge + 1.1 ? NaN : plantHeight(x, z, slope));
  const scenery = { treeCount, sight, lifeGround: plantHeight, cover, forest, atmosphereSources, crowd: stands?.crowd, standClock: stands?.clock,
    chaletLights: hamlet?.lights,
    passSources: sites && { tunnel: sites.tunnel, entrance: track.position(sites.tunnel), falls: track.position(sites.bridge, 20 * sites.uphill) },
    confetti: stands?.confetti, finale: stands?.finale, gridLights, circuitLighting,
    verges, details, detailCount: details?.count, grass,
    extend: stage.freeCourse ? courseEdge(scene, terrain, columns, rows, passRange) : undefined };
  // Sample the final undergrowth and rock shadows, including on treeless stages.
  function finishGround() {
    if (banks) banks.blendEdges();
    else buildRallySurface(scene, track, stage, baseHeight, circuitLighting);
    return new SceneryChunks(scene);
  }
  if (!treeCount) return { ...scenery, chunks: finishGround() };

  const crownGeometry = roadsideCanopy(stage);
  const treeTint = new THREE.Color(theme.trees);
  const placement = { x: 0, y: 0, z: 0 };
  const spruce = crownGeometry.name === 'spruce';
  const leafy = crownGeometry.name === 'broadleaf';
  const autumn = background === 'autumn';
  const dry = isMesa(stage);
  const bamboo = !landscape && stage.id === 'bamboo-descent';
  const leafTint = new THREE.Color(autumn ? '#af6b33' : '#637f3e');
  const birch = !landscape && stage.id === 'akagi';
  const maple = !landscape && stage.id === 'akina';
  const closeCanopy = maple || !!usui || birch;
  const sprays = woods && leafy ? crownSprays(crownGeometry) : undefined;
  const bark = birch ? '#e6e2ce' : bamboo ? '#737e45' : '#655344';
  const crowns = new THREE.InstancedMesh(crownGeometry, new THREE.MeshStandardMaterial({
    name: 'foliage', vertexColors: true, roughness: 1, side: THREE.DoubleSide,
  }), treeCount);
  crowns.material.userData.conifers = spruce;
  crowns.material.userData.broadleaf = leafy;
  const trunkHeight = spruce ? 13 : bamboo ? 13.5 : dry ? 7.3 : 9.72;
  const trunks = new THREE.InstancedMesh(treeTrunk(trunkHeight, leafy, bamboo),
    new THREE.MeshStandardMaterial({ name: bamboo ? '' : 'bark', color: bark, roughness: 1, vertexColors: true }), 0);
  trunks.material.userData.birch = birch;
  if (woods) crowns.material.userData.gunmaTree = trunks.material.userData.gunmaTree = true;
  trunks.instanceMatrix = crowns.instanceMatrix;
  trunks.count = treeCount;
  if (downhill && forest) {
    // The low-poly forest continues beyond the detailed roadside crowns.
    crowns.material.userData.drawDistance = trunks.material.userData.drawDistance = 380;
  }
  const pockets = banks?.outcrops.trees;
  const transform = new THREE.Object3D();
  // Reuse the unused instance slots left by trees rejected near the
  // pavement. Keep the original placements and their baked shade in sync.
  const lip = sites ? track.sample(sites.bridge).y + 10 : Infinity;
  const ledgeTrees = woodland ? shelves.filter(p => p.y > lip) : [];
  let grove = 0, lane = 0, d = 0;
  for (let i = 0; i < treeCount; i++) {
    if (grove === 0) {
      grove = 1 + Math.floor(random() * (dry ? 2 : 7));
      d = -100 + random() * (track.length + 180);
      const sign = random() < .5 ? -1 : 1;
      const nearTrees = maple ? d < 260 || d > track.length - 340 || i % 3 === 0
        : birch ? (d < 325 || d > track.length - 350 || i % 4 === 0) && sign > 0
        : usui && i % 2 === 0;
      if (nearTrees) {
        lane = sign * (edge + (birch ? 10 : 5.4) + random() * 7);
      } else if (woodland) {
        // Most stands follow the contour above a cut or below the valley
        // shoulder. Leave clearings on the exposed shoulders of ridges.
        const f = track.sample(d);
        const bench = sign * uphillSide(f.rx, f.rz) > 0 ? 12 : 6;
        const clearing = THREE.MathUtils.smoothstep(noise(f.x + sign * 130, f.z), .18, .64);
        lane = sign * (edge + bench + random() ** 3.1 * 57 + clearing * 32);
      } else lane = sign * (downhill ? 25 + random() ** 2 * 161 : edge + 8 + random() ** 2.85 * 158);
    } else {
      d += (woodland ? 3.5 : 5) + random() * 6;
      lane += (random() - .5) * (woodland ? 9 : 12);
    }
    grove--;
    if (crest && i < 48) {
      d = crest.distance - 214 + Math.floor(i / 2) * 7.35 + 2 * Math.sin(i);
      lane = (i % 2 ? 1 : -1) * (edge + 8.5 + 1.7 * Math.cos(i));
    }
    const young = wooded && pockets?.length && i % 4 === 1 ? pockets.pop() : undefined;
    const cherry = fujiLake ? fujiCherry(i) : undefined;
    if (cherry) track.positionInto(placement, cherry.d, cherry.lane);
    else if (!young) track.positionInto(placement, d, lane);
    const p = young ?? placement;
    const ground = groundAt(p.x, p.z);
    const floorHeight = sampleTerrain(p.x, p.z);
    transform.position.set(p.x, (Number.isFinite(floorHeight) ? floorHeight : ground.height) - .25, p.z);
    const setback = woodland ? (ground.side > 0 ? 9 : 5.4) : downhill ? 15 : 6;
    const clearance = edge + (young ? 5 : closeCanopy ? 5.4 : setback);
    const blocked = ground.distance < clearance || reserved?.(p.x, p.z) || woods?.pasture(p.x, p.z);
    const growth = blocked ? 0 : woodland ? .54 + random() ** 1.35 * 1.13 : .7 + random() * 1.35;
    let size = young ? growth * .42 : woodland ? growth * (.52 + .48 * THREE.MathUtils.smoothstep(ground.distance - edge, 6, 16)) : growth;
    if (woods && size) size = Math.min(size, (ground.distance - edge) / (young ? 7.4 : 4.1));
    transform.scale.set(size * (0.7 + random() * 0.4), size, size * (0.7 + random() * 0.4));
    if (young) {
      // Broader, shorter juveniles occupy the openings below mature crowns.
      transform.scale.x *= 1.28;
      transform.scale.z *= 1.28;
    }
    if (dry) transform.scale.y *= 0.68;
    if (cherry && size) {
      size = cherry.size;
      transform.scale.set(1.36 * size, .88 * size, 1.21 * size);
    }
    transform.rotation.set((random() - 0.5) * 0.05, random() * 6.28, (random() - 0.5) * 0.06);
    if (woods && !young && size) {
      transform.scale.multiplyScalar(woods.spread);
      transform.scale.y = size * woods.height;
      if (ground.distance < edge + 21) {
        const frame = track.sample(d);
        const light = 1 - THREE.MathUtils.smoothstep(ground.distance - edge, 6, 21);
        const lean = woods.lean * light * Math.sign(lane) * (.75 + .25 * Math.sin(i * 1.37));
        transform.rotation.x -= lean * frame.rz;
        transform.rotation.z += lean * frame.rx;
        fitCrown(transform, ground.distance - edge, ground.elevation);
        size = transform.scale.y / woods.height;
      }
    }
    transform.updateMatrix();
    shadeGround(p.x, p.z, 12, size * (dry ? .15 : .29));
    if (ground.distance < edge + 48 && size) {
      if (sprays) shadows?.branches(transform.matrix, sprays);
      else shadows?.tree(p.x, transform.position.y, p.z, size);
      banks?.shade(p.x, p.z, 2.8 + size * 2, .43);
    }
    if (!size && ledgeTrees.length) {
      const point = ledgeTrees.pop()!;
      const height = .33 + .49 * Math.sin(i * 1.97) ** 2;
      transform.position.set(point.x, point.y - .38, point.z);
      transform.rotation.set(.05 * Math.sin(i), i * 2.4, .046);
      transform.scale.set(height, height * 1.17, height);
      transform.updateMatrix();
    }
    crowns.setMatrixAt(i, transform.matrix);
    const hue = autumn ? random() * 0.14 - 0.067 : random() * 0.062 - 0.031;
    color.copy(treeTint).offsetHSL(hue, random() * 0.09, -0.074 + random() * 0.13);
    if (spruce) {
      const sun = noise(p.x, p.z);
      color.setRGB(1.11 + .31 * sun, 1.19 + .13 * sun, 1.23 - .19 * sun).multiplyScalar(.98 + 6 * hue);
    }
    if (leafy) color.lerp(leafTint,.32).multiplyScalar(1.42 + .29*noise(p.x,p.z));
    if (cherry) color.set(i % 5 ? '#ffa3bb' : '#ffdae0').offsetHSL(hue * .47, 0, .043 * Math.sin(i)).multiplyScalar(1.65);
    if (woods) {
      woods.tint(color, p.x, transform.position.y + 7 * transform.scale.y, p.z, hue / (autumn ? .073 : .031));
    }
    if (young) color.multiplyScalar(1.24);
    crowns.setColorAt(i, color);
  }
  scene.add(crowns, trunks);
  if (details) return { ...scenery, crowns, trunks, chunks: finishGround() };

  const rocks = new THREE.InstancedMesh(rockGeometry('erratic'), new THREE.MeshStandardMaterial({ name: 'bedrock', vertexColors: true, roughness: 1 }), 650);
  rocks.material.userData.landscape = terrainKind;
  const slope = new THREE.Vector2(), normal = new THREE.Vector3();
  for (let i = 0; i < rocks.count; i++) {
    const lane = (random() < 0.5 ? -1 : 1) * (edge + 1 + random() * 48);
    const p = placement;
    track.positionInto(p, random() * track.length, lane);
    const ground = groundAt(p.x, p.z);
    const size = ((trail || downhill || stands) && ground.distance < edge + 5) || reserved?.(p.x, p.z) ? 0 : 0.35 + random() ** 2 * 3;
    const y = sampleTerrain(p.x, p.z, slope);
    if (!Number.isFinite(y)) { rocks.setMatrixAt(i, transform.matrix.makeScale(0, 0, 0)); continue; }
    // Keep the weathered crown facing up and the broad axis near the slope.
    normal.set(-slope.x, 1, -slope.y).normalize().lerp(THREE.Object3D.DEFAULT_UP, .22).normalize();
    transform.position.set(p.x, y - size * .16, p.z);
    transform.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, normal);
    transform.rotateY(random() * Math.PI * 2);
    transform.rotateX((random() - .5) * .34);
    transform.scale.set(size * 1.36, size * (.56 + .39 * random()), size);
    transform.updateMatrix();
    rocks.setMatrixAt(i, transform.matrix);
    color.copy(stone).lerp(groundTint, .23 * normal.y).offsetHSL(0, 0, -.07 + random() * .13);
    rocks.setColorAt(i, color);
    if (size > .9) {
      shadeGround(p.x, p.z, size * 1.9, .24);
      banks?.shade(p.x, p.z, size * 1.54, .32);
    }
  }
  scene.add(rocks);
  return { ...scenery, crowns, trunks, rocks, chunks: finishGround() };
}

function buildRallySurface(scene: THREE.Object3D, track: Track, stage: Track['definition'],
  sample: ReturnType<typeof terrainSampler>, lighting?: CircuitLighting) {
  const theme = stage.theme;
  const edge = track.shoulderEdge;
  const width = track.roadWidth;
  const tile = surfaceTile();
  const surface = new THREE.MeshStandardMaterial({ name: 'road', color: theme.road, side: THREE.DoubleSide });
  const shoulderMaterial = new THREE.MeshStandardMaterial({ name: 'shoulder', color: theme.shoulder, side: THREE.DoubleSide });
  bindRoadSurface(track, surface, tile, 'road');
  shoulderMaterial.userData.bedding = groundCoverFor(stage);
  bindRoadSurface(track, shoulderMaterial, tile, 'shoulder');
  lighting?.pavement(surface);
  lighting?.pavement(shoulderMaterial);
  // Meet the road at its exact edge instead of shading a second surface under it.
  const apronParts = [];
  const edgeHeight = (offset: number) => Math.abs(offset) <= width / 2 ? ROAD_SURFACE_OFFSET : -.07 - 1.03 * shoulderBlend(offset, edge);
  const profile = [width / 2, edge, edge + 1, edge + 2, edge + 3, edge + 4];
  for (const side of [-1, 1]) {
    apronParts.push(ribbonGeometry(track, profile.map(lane => side * lane), edgeHeight));
  }
  const apronGeometry = mergeGeometries(apronParts)!;
  apronParts.forEach(geometry => geometry.dispose());
  // Keep actual linear ground colour, not a ratio against the dry shoulder.
  // Rain can then darken the gravel independently of the hillside.
  const { position, uv, normal } = apronGeometry.attributes;
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const tint = new THREE.Color(), axis = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const offset = Math.abs(uv.getX(i) * 5) - edge;
    const height = sample(position.getX(i), position.getZ(i), tint, axis);
    if (Number.isFinite(height)) {
      n.fromBufferAttribute(normal, i).lerp(axis, THREE.MathUtils.smoothstep(offset, 1.3, 4)).normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    } else tint.set(theme.ground);
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  apronGeometry.setAttribute('color', colors);
  shoulderMaterial.vertexColors = true;
  const shoulders = new THREE.Mesh(apronGeometry, shoulderMaterial);
  shoulders.name = 'rally-shoulders';
  const road = new THREE.Mesh(ribbonGeometry(track, [-width / 2, width / 2], ROAD_SURFACE_OFFSET), surface);
  road.name = 'rally-road';
  wheelWear(track, road.geometry);
  const features = roadProfile(track).features;
  if (features?.sections.length) scene.add(buildTrailFeatures(road, features, theme.rock));
  scene.add(road, shoulders);
}

function buildCourseFurniture(scene: THREE.Object3D, track: Track) {
  const width = track.roadWidth; const edge = track.shoulderEdge; const transform = new THREE.Object3D();
  // Mountain roads have reflectors attached to the steel posts.
  const trail = track.definition.bikeTrail;
  if (!track.mountainPass && !trail) {
    const markerCount = Math.floor(track.length / 18) * 2;
    const marker = mergeVehicleGeometry([
      tintGeometry(new THREE.BoxGeometry(.1, .9, .13), '#e4dfcd'),
      tintGeometry(new THREE.BoxGeometry(.115, .16, .145).translate(0, .2, 0), '#af4b32'),
    ]);
    const posts = new THREE.InstancedMesh(marker, new THREE.MeshStandardMaterial({ vertexColors: true }), markerCount);
    for (let i = 0; i < markerCount; i++) {
      const frame = track.sample(Math.floor(i / 2) * 18);
      const side = i % 2 ? -1 : 1;
      transform.position.set(frame.x + frame.rx * side * (width / 2 + 1), frame.y + 0.55, frame.z + frame.rz * side * (width / 2 + 1));
      transform.rotation.set(0, frame.heading, 0); transform.scale.setScalar(1); transform.updateMatrix(); posts.setMatrixAt(i, transform.matrix);
    }
    scene.add(posts);
  }

  const crests = track.definition.jumps ?? [];
  if (crests.length) {
    const signs = new THREE.InstancedMesh(new THREE.PlaneGeometry(trail ? 1.25 : 2.5, trail ? .62 : 1.1), new THREE.MeshBasicMaterial({
      map: signTexture('JUMP', 'CREST AHEAD', '#dcba68'), side: THREE.DoubleSide,
    }), crests.length * 2);
    const supports = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), new THREE.MeshStandardMaterial({ color: '#655d45', roughness: 1 }), crests.length * 2);
    signs.name = 'jump-warning-boards'; supports.name = 'jump-warning-posts';
    crests.forEach((crest, i) => {
      const frame = track.sample(crest.distance - crest.approach - 24);
      for (let side = 0; side < 2; side++) {
        const lane = (side ? 1 : -1) * (width / 2 + 1.6);
        transform.position.set(frame.x + frame.rx * lane, frame.y + 0.9, frame.z + frame.rz * lane);
        transform.rotation.set(0, frame.heading, 0); transform.scale.setScalar(1); transform.updateMatrix();
        supports.setMatrixAt(i * 2 + side, transform.matrix);
        transform.position.y += 0.9; transform.updateMatrix(); signs.setMatrixAt(i * 2 + side, transform.matrix);
      }
    });
    scene.add(supports, signs);
  }

  const archMaterial = new THREE.MeshStandardMaterial({ color: track.definition.coaster?.rail ?? '#242a25', roughness: 0.8 });
  function arch(distance: number, text: string, subtext: string) {
    const group = new THREE.Group(); const p = track.sample(distance);
    group.position.set(p.x, p.y, p.z); group.rotation.y = p.heading;
    for (const x of [-width / 2 - 0.9, width / 2 + 0.9]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.3, 0.35), archMaterial); post.position.set(x, 2.65, 0); group.add(post);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.45, 1), archMaterial); base.position.set(x, 0.2, 0); group.add(base);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(width + 2.1, 1.45, 0.23), new THREE.MeshStandardMaterial({ map: signTexture(text, subtext, track.definition.coaster?.accent), roughness: 1 }));
    banner.position.y = 4.9; group.add(banner); scene.add(group);
    return group;
  }
  if (trail) {
    // Mark the actual timing planes. Leave the centre of each split open.
    for (let i = 0; i <= SECTORS; i++) {
      const d = i * track.sectorLength;
      if (!i || i === SECTORS) arch(d, i ? 'FINISH' : 'START', `${track.definition.english} / DOWNHILL MTB`);
      else {
        const panel = new THREE.PlaneGeometry(1.25, .6);
        const material = new THREE.MeshBasicMaterial({ map: signTexture('0' + i, 'SPLIT', '#ff9356'), side: THREE.DoubleSide });
        for (const side of [-1, 1]) {
          const board = new THREE.Mesh(panel, material);
          const p = track.position(d, side * edge);
          board.position.set(p.x, p.y + 1.28, p.z);
          board.rotation.y = track.headingAt(d);
          scene.add(board);
        }
      }
      scene.add(ribbon(track, -width / 2, width / 2, .075,
        new THREE.MeshBasicMaterial({ color: i === SECTORS ? '#ffe790' : '#fff3d6' }), .2, d - .14, d + .14));
    }
    return;
  }
  if (track.closed) arch(0, 'START / FINISH', track.definition.english).name = 'start-finish-arch';
  else {
    arch(18, 'DUSTLINE', `${track.definition.english}  /  START`);
    const pass = track.definition.mountainPass;
    const destination = pass?.signs.at(-1)?.[2];
    const club = track.definition.downhill ? 'LONGBOARD DOWNHILL CLUB' : 'DUSTLINE RALLY CLUB';
    arch(track.length - 4, 'FINISH', pass && destination ? `R${pass.route}  /  ${destination.toUpperCase()}` : club);
  }
  const gridMaterial = new THREE.LineBasicMaterial({ color: '#e7dcb4', transparent: true, opacity: 0.75 });
  const gridPlane = new THREE.PlaneGeometry(2.9, 5.4);
  const gridGeometry = new THREE.EdgesGeometry(gridPlane); gridPlane.dispose();
  for (const slot of startingGrid(track)) {
    const p = track.position(slot.distance, slot.lane); const frame = track.sample(slot.distance);
    const outline = new THREE.LineSegments(gridGeometry, gridMaterial);
    // The rear row straddles the flat run-up and the start of the descent.
    const front = track.mountainPass ? track.elevation(slot.distance + 2.7) : p.y;
    const rear = track.mountainPass ? track.elevation(slot.distance - 2.7) : p.y;
    outline.rotation.set(-Math.PI / 2 + Math.atan2(front - rear, 5.4), frame.heading, 0, 'YXZ');
    outline.position.set(p.x, Math.max(p.y, (front + rear) / 2) + .09, p.z);
    scene.add(outline);
  }

  const stripeMaterial = new THREE.MeshBasicMaterial({ color: '#e8dfc7', side: THREE.DoubleSide });
  for (const d of (track.closed ? [0] : [18, track.length - 4])) {
    const p = track.sample(d); const stripe = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.4), stripeMaterial);
    if (track.closed) stripe.name = 'start-finish-line';
    stripe.rotation.set(-Math.PI / 2, 0, -p.heading); stripe.position.set(p.x, p.y + 0.07, p.z); scene.add(stripe);
  }

  if (!track.mountainPass) {
    const panel = new THREE.PlaneGeometry(1.7, 1.7);
    for (let i = 1; i < SECTORS; i++) {
      const p = track.sample(track.length * i / SECTORS);
      const boards = new THREE.InstancedMesh(panel, new THREE.MeshBasicMaterial({
        map: signTexture(`0${i}`, 'SPLIT'), side: THREE.DoubleSide,
      }), 2);
      transform.rotation.set(0, p.heading, 0);
      for (let j = 0; j < 2; j++) {
        const lane = (j ? 1 : -1) * (width / 2 + 1.5);
        transform.position.set(p.x + p.rx * lane, p.y + 1.65, p.z + p.rz * lane);
        transform.updateMatrix();
        boards.setMatrixAt(j, transform.matrix);
      }
      scene.add(boards);
    }
  }
  // All starting flags share the same full-resolution canvas and two batches.
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.065, 5, 5), archMaterial, 8);
  const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.2, 3.1),
    new THREE.MeshStandardMaterial({ map: signTexture('D /', 'RALLY CLUB'), side: THREE.DoubleSide, roughness: 1 }), poles.count);
  for (let i = 0; i < poles.count; i++) {
    const p = track.position(35 + i * 14, i % 2 ? -edge : edge);
    poles.setMatrixAt(i, transform.matrix.makeTranslation(p.x, p.y + 2.5, p.z));
    flags.setMatrixAt(i, transform.matrix.makeRotationY(-0.2).setPosition(p.x + 0.58, p.y + 3.3, p.z));
  }
  scene.add(poles, flags);
}
