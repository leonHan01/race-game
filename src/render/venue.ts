import { understoryMaterial, understoryPatch } from './ecology';
import { mapGeometry } from './map-details';
import { indoorCrowd } from './circuit-crowd';
import { addInfield, venueFinish, venueGeometry } from './venue-details';
import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { bindRoadSurface, surfaceTile, wheelWear } from './road-surface';
import { ribbon } from './road';

/** Build enclosed venues without outdoor terrain or extra light sources. */
export function buildIndoorVenue(scene: THREE.Object3D, track: Track) {
  const venue = track.definition.venue; const bounds = track.venueBounds;
  if (!venue || !bounds || venue.kind === 'desk') throw new Error('An indoor stage is required');
  const root = new THREE.Group(); root.name = `venue-${venue.kind}`; scene.add(root);
  const details: THREE.InstancedMesh[] = [];
  const standClock = { value: 0 };
  const open = track.definition.freeRoam;
  const { minX, maxX, minZ, maxZ, floor, height } = bounds;
  const width = maxX - minX; const length = maxZ - minZ;
  const centerX = (minX + maxX) / 2; const centerZ = (minZ + maxZ) / 2;
  const rise = venue.kind === 'dome' ? 20 : 0;
  const roofAt = (x: number) => floor + height + Math.sin((x - minX) / width * Math.PI) * rise;
  const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
  const wall = material(venue.wall); const structure = material(venue.structure);
  const accent = material(venue.accent); const concrete = material(track.definition.theme.ground);
  const floorMaterial = concrete.clone();
  const dark = material('#41453f'); const light = new THREE.MeshBasicMaterial({ color: venue.light });
  const roofMaterial = material({ hangar: '#63757d', dome: '#35425a', depot: '#43524f' }[venue.kind]);
  const bounce = new THREE.Color({ hangar: '#ffc179', dome: '#8dcaff', depot: '#acecdd' }[venue.kind]);
  const fixtureTint = bounce.clone();
  let glazing: THREE.MeshBasicMaterial | undefined;
  light.color.multiplyScalar(2.45);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const transform = new THREE.Object3D();
  const batches = new Map<string, { material: THREE.Material; matrices: THREE.Matrix4[] }>();
  const box = (name: string, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0, roll = 0) => {
    let batch = batches.get(name);
    if (!batch) { batch = { material: mat, matrices: [] }; batches.set(name, batch); }
    transform.position.set(x, y, z); transform.scale.set(sx, sy, sz); transform.rotation.set(0, yaw, roll, 'YXZ'); transform.updateMatrix();
    batch.matrices.push(transform.matrix.clone());
  };
  const solid = (name: string, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = new THREE.Mesh(cube, mat); mesh.name = name;
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); root.add(mesh);
  };
  const slab = new THREE.BoxGeometry(open ? 20000 : width + 2, .5, open ? 20000 : length + 2);
  const uv = slab.attributes.uv, position = slab.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 5, position.getZ(i) / 5);
  const baseSlab = new THREE.Mesh(slab, floorMaterial);
  baseSlab.name = 'venue-floor';
  baseSlab.position.set(centerX, floor - .28, centerZ);
  root.add(baseSlab);
  if (!open) {
    solid('wall-west', wall, minX - 0.5, floor + height / 2, centerZ, 1, height, length + 2);
    solid('wall-east', wall, maxX + 0.5, floor + height / 2, centerZ, 1, height, length + 2);
    for (const [name, z] of [['wall-north', minZ - 0.5], ['wall-south', maxZ + 0.5]] as const) {
      solid(name, wall, centerX, floor + (height + rise + 1) / 2, z, width + 2, height + rise + 1, 1);
    }
  }
  // Overlapping panels close the whole roof, including the arched dome profile.
  const roofSegments = rise ? 20 : 1;
  for (let i = 0; i < roofSegments; i++) {
    const x1 = minX + width * i / roofSegments; const x2 = minX + width * (i + 1) / roofSegments;
    const y1 = roofAt(x1); const y2 = roofAt(x2);
    box('venue-roof', roofMaterial, (x1 + x2) / 2, (y1 + y2) / 2 + 0.35, centerZ,
      Math.hypot(x2 - x1, y2 - y1) + 0.3, 0.7, length + 2, 0, Math.atan2(y2 - y1, x2 - x1));
  }

  // Spread fixtures across larger halls while keeping decoration geometry bounded.
  const rows = Math.min(24, Math.ceil(length / 34)); const columns = Math.min(16, Math.ceil(width / 36));
  if (!open) {
    // A single strip of panes inside the solid walls. The dome uses illuminated fascia instead.
    const panes: number[] = [], colors: number[] = [], indices: number[] = [];
    const dome = venue.kind === 'dome';
    const depot = venue.kind === 'depot';
    const base = new THREE.Color(dome ? venue.accent : depot ? '#819694' : '#679bc0');
    const glow = new THREE.Color(venue.light).multiplyScalar(dome ? 1.6 : 2.1);
    const frame = new THREE.Color(venue.structure).multiplyScalar(.55);
    const skyline = new THREE.Color(depot ? '#566267' : '#6c8896');
    const shade = new THREE.Color();
    const paneHeight = dome ? 1.45 : depot ? 1.8 : 5.2;
    const sill = floor + height * (dome ? 0.46 : 0.76) - paneHeight / 2;
    for (const side of [-1, 1]) for (const alongZ of [true, false]) {
      const bays = alongZ ? rows : columns;
      const span = (alongZ ? length : width) / bays;
      const wallOffset = side * ((alongZ ? width : length) / 2 - 0.22);
      const divisions = dome ? 9 : 6;
      const pitch = (span - 3) / divisions;
      // Join adjacent bands at the same edge so the scenery, glazing bars and
      // illuminated strips share the window draw without overlapping polygons.
      const band = (left: number, right: number, low: number, high: number,
        bottom: THREE.Color, top: THREE.Color, lowRise = 0, highRise = 0) => {
        const start = panes.length / 3;
        for (const upper of [false, true]) for (const offset of [left, right]) {
          const rise = offset === left ? 0 : upper ? highRise : lowRise;
          const y = sill + ((upper ? high : low) + rise) * paneHeight;
          panes.push(centerX + (alongZ ? wallOffset : offset), y, centerZ + (alongZ ? offset : wallOffset));
          const color = upper ? top : bottom;
          colors.push(color.r, color.g, color.b);
        }
        indices.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
      };
      for (let bay = 0; bay < bays; bay++) for (let pane = 0; pane < divisions; pane++) {
        const left = (bay - bays / 2) * span + 1.5 + pane * pitch;
        const right = left + pitch - (dome ? .06 : .16);
        const brightness = .88 + .12 * Math.cos(bay * 13 + pane * 7);
        if (dome) {
          shade.copy(base).multiplyScalar(brightness * (pane % 3 ? .85 : .36));
          band(left, right, 0, .09, glow, base);
          band(left, right, .09, .91, shade, frame);
          band(left, right, .91, 1, base, glow);
          continue;
        }
        // A cool mountain silhouette outside the hangar, stepped warehouse
        // roofs outside the depot. Endpoints line up across pane dividers.
        const crest = (n: number) => .19 + .075 * Math.sin(n * .57 + side) + .04 * Math.cos(1.4 * n);
        const n = bay * divisions + pane;
        const low = depot ? crest(2 * Math.floor(n / 2)) : crest(n);
        const delta = depot ? 0 : crest(n + 1) - low;
        shade.copy(base).lerp(glow, .33).multiplyScalar(brightness);
        band(left, right, 0, low, frame, skyline, 0, delta);
        band(left, right, low, .49, glow, shade, delta);
        band(left, right, .49, .52, frame, frame);
        band(left, right, .52, 1, shade, base);
      }
    }
    const glass = new THREE.BufferGeometry();
    glass.setAttribute('position', new THREE.Float32BufferAttribute(panes, 3));
    glass.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); glass.setIndex(indices);
    const windows = new THREE.Mesh(glass, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    glazing = windows.material;
    windows.name = 'venue-windows'; root.add(windows);
  }
  for (let row = 0; row <= rows; row++) {
    const z = minZ + length * row / rows;
    for (const x of [minX + 1.2, maxX - 1.2]) {
      box('columns', structure, x, floor + height / 2, z, 0.8, height, 0.8);
      box('column-footings', accent, x, floor + 0.7, z, 1.15, 1.4, 1.15);
    }
    for (let n = 0; n < columns; n++) {
      const x1 = minX + width * n / columns, x2 = minX + width * (n + 1) / columns;
      const x = (x1+x2)/2, y = (roofAt(x1)+roofAt(x2))/2 - .12;
      const dy = roofAt(x2)-roofAt(x1), angle = Math.atan2(dy, x2-x1);
      const depth = venue.kind === 'depot' ? .64 : 1;
      box('roof-beams', structure, x, y, z, Math.hypot(x2-x1, dy)/40, depth, 1, 0, angle);
      if (row === 0 || row === rows) continue;
      const drop = 2.41*depth;
      box('lamp-housings', structure, x+drop*Math.sin(angle), y-drop*Math.cos(angle), z, 1, 1, 1, 0, angle);
      box('ceiling-lamps', light, x+(drop+.97)*Math.sin(angle), y-(drop+.97)*Math.cos(angle), z, 6.98, 1.04, 1, 0, angle);
    }
  }

  const road = material(track.definition.theme.road);
  // Match the pools of light to the rows of ceiling fixtures, including across the road edge.
  const grid = new THREE.Vector4(minX, minZ, columns / width, rows / length);
  for (const surface of [floorMaterial, road, roofMaterial]) {
    surface.onBeforeCompile = shader => {
      shader.uniforms.lampGrid = { value: grid };
      shader.uniforms.lampBounce = { value: bounce };
      shader.vertexShader = 'uniform vec4 lampGrid; varying vec2 lampCell;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
          vec4 venuePoint = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            venuePoint = instanceMatrix * venuePoint;
          #endif
          lampCell = ((modelMatrix * venuePoint).xz - lampGrid.xy) * lampGrid.zw;`);
      shader.fragmentShader = 'uniform vec3 lampBounce; varying vec2 lampCell;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 delta = fract(lampCell + vec2(0., 0.5)) - 0.5;
        float pool = 1. - smoothstep(0., 0.38, dot(delta, delta));
        ${surface === roofMaterial ? `
          vec2 halo = delta * vec2(3.4, 6.);
          outgoingLight *= .58 + .66 * pool;
          outgoingLight += lampBounce * .48 / (1. + 5. * dot(halo, halo));
        ` : `
          outgoingLight *= vec3(.68, .71, .76) + pool * (.43 + .29 * lampBounce);`}
        #include <opaque_fragment>`);
    };
  }
  const start = track.closed ? 0 : -24; const end = track.length + (track.closed ? 0 : 32);
  const route = ribbon(track, -track.roadWidth / 2, track.roadWidth / 2, 0.04, road, 2, start, end);
  const tile = surfaceTile();
  bindRoadSurface(track, road, tile, 'road');
  bindRoadSurface(track, floorMaterial, tile, 'floor');
  wheelWear(track, route.geometry);
  route.name = 'indoor-road'; root.add(route);
  if (!open) {
    const stripe = venueFinish(), base = venueFinish();
    stripe.color.set({ hangar: '#ffbb32', dome: '#fb5127', depot: '#ffbd26' }[venue.kind]);
    base.color.set({ hangar: '#315260', dome: '#f3efe2', depot: '#283239' }[venue.kind]);
    for (const side of [-1, 1]) {
      const barrierStart = track.closed ? 0 : 28; const barrierEnd = track.length - (track.closed ? 0 : 15);
      const barrierCount = Math.ceil((barrierEnd - barrierStart) / 4);
      for (let i = 0; i < barrierCount; i++) {
        const d = barrierStart + i * (barrierEnd - barrierStart) / barrierCount;
        const p = track.position(d, side * (track.boundaryEdge + 0.4)); const frame = track.sample(d);
        const colored = Math.floor(d / 12) % 2;
        box(colored ? 'course-barriers-accent' : 'course-barriers-light', colored ? stripe : base, p.x, floor + 0.45, p.z, 0.8, 0.9, 3.6, frame.heading);
      }
    }
    // Closed shutter doors, wall bands and service bays make enclosure legible at eye level.
    for (const z of [minZ + 0.15, maxZ - 0.15]) {
      box('wall-bands', accent, centerX, floor + 2.7, z, width, 0.45, 0.15);
      for (const x of [minX + 20, maxX - 20]) {
        box('closed-shutters', structure, x, floor + 4, z, 18, 8, 0.3);
        for (let h = 1; h < 8; h++) box('shutter-ribs', dark, x, floor + h, z + (z < centerZ ? 0.2 : -0.2), 18, 0.08, 0.18);
      }
    }
    for (const x of [minX + 0.1, maxX - 0.1]) box('wall-bands', accent, x, floor + 2.7, centerZ, 0.15, 0.45, length);
  }
  if (venue.kind === 'dome' && !open) {
    const seatCount = Math.min(128, Math.ceil((length - 36) / 4));
    for (const side of [-1, 1]) for (let step = 0; step < 5; step++) {
      const x = side < 0 ? minX + 2 + step * 3.4 : maxX - 2 - step * 3.4;
      const h = (5 - step) * 0.85;
      box('grandstands', concrete, x, floor + h / 2, centerZ, 3.5, h, length - 30);
      for (let seat = 0; seat < seatCount; seat++) {
        const z = minZ + 18 + seat * (length - 36) / seatCount;
        box('grandstand-seats', accent, x, floor + h + 0.3, z, 1.2, 0.6, 1.6, side > 0 ? Math.PI : 0);
      }
    }
  } else if (venue.kind !== 'dome') {
    const crate = material(venue.kind === 'depot' ? '#a2845e' : '#7c8a74');
    for (const side of [-1, 1]) for (let z = minZ + 30; z < maxZ - 30; z += 42) {
      const x = side < 0 ? minX + 5 : maxX - 5;
      if (venue.kind === 'depot') {
        for (const dz of [-6, 6]) box('storage-racks', structure, x, floor + 3.5, z + dz, 5, 7, 0.3);
        for (const y of [0.25, 3.3, 6.5]) box('storage-shelves', accent, x, floor + y, z, 5.5, 0.25, 12.5);
        for (const dy of [1.5, 4.6]) for (const dz of [-3.2, 2.8]) box('cargo', crate, x, floor + dy, z + dz, 4, 2.5, 4.4);
      } else {
        box('service-containers', crate, x, floor + 2, z, 6, 4, 12, side > 0 ? Math.PI : 0);
      }
    }
    for (const x of [minX + 9, maxX - 9]) box('overhead-ducts', structure, x, floor + height - 2, centerZ, 1.2, 0.8, length);
  }

  if (!open) {
    details.push(...addInfield(root, track, venue.kind));
    // Wall-mounted planters flank the shutter bays above vehicle height.
    // Reuse the dark steel batch for the troughs and their raised lips.
    const plants = new THREE.InstancedMesh(understoryPatch(3), understoryMaterial(180), 24);
    plants.name = 'venue-planters';
    let index = 0;
    for (const side of [-1, 1]) for (const sign of [-1, 1]) {
      const z = side < 0 ? minZ + 1 : maxZ - 1;
      const x = sign < 0 ? minX + 36 : maxX - 36;
      box('shutter-ribs', dark, x, floor + 3.36, z, 9.8, .77, 1.77);
      box('shutter-ribs', dark, x, floor + 3.75, z, 10, .12, 1.94);
      for (let j = 0; j < 6; j++) {
        transform.position.set(x + (j-2.5)*1.53, floor+3.72, z);
        transform.rotation.set(0, j%2 ? Math.PI : 0, 0);
        transform.scale.set(.96, .91 + .28*Math.sin(j*2.41), .63);
        transform.updateMatrix();
        plants.setMatrixAt(index, transform.matrix);
        plants.setColorAt(index++, new THREE.Color(j%2 ? '#94ab54' : '#618447'));
      }
    }
    root.add(plants);
  }

  const diffuser = new THREE.PlaneGeometry().rotateX(Math.PI/2);
  const barrier = open ? undefined : venueGeometry('barrier');
  const finish = venueFinish();
  for (const [name, batch] of batches) {
    // Reuse the existing rows and batches. Generator panels and seat backs face the course.
    const model = name === 'service-containers' ? 'generator' : name === 'grandstand-seats' ? 'seat'
      : name === 'cargo' ? 'pallet' : undefined;
    const fixture = name === 'roof-beams' ? 'truss' : name === 'lamp-housings' ? 'pendant' : undefined;
    const geometry = fixture ? venueGeometry(fixture) : model ? mapGeometry(model)
      : name === 'ceiling-lamps' ? diffuser : name.startsWith('course-barriers-') ? barrier : cube;
    const mesh = new THREE.InstancedMesh(geometry, model || fixture ? finish : batch.material, batch.matrices.length);
    mesh.name = name;
    batch.matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix)); root.add(mesh);
    if (model === 'seat') {
      const fans = indoorCrowd(batch.matrices, venue.accent, standClock);
      root.add(fans);
      details.push(fans);
    }
  }
  const fullCounts = details.map(mesh => mesh.count);
  return Object.assign(root, {
    standClock: venue.kind === 'dome' && !open ? standClock : undefined,
    // The dome has illuminated fascia instead of windows. Keep its strips
    // readable at night while the hangar loses daylight through the glass.
    setWeather(night: boolean, rain: boolean) {
      const dome = venue.kind === 'dome';
      const nightGlass = dome ? (rain ? '#82afe3' : '#a4baf8') : (rain ? '#426183' : '#334975');
      glazing?.color.set(night ? nightGlass : rain ? '#b6cde2' : '#ffffff');
      bounce.copy(fixtureTint).multiplyScalar(night ? (dome ? 1.83 : 1.59) : rain ? 1.26 : 1);
      light.color.set(venue.light).lerp(fixtureTint, night ? (rain ? .58 : .45) : rain ? .18 : 0)
        .multiplyScalar(night ? 3.05 : 2.45);
    },
    setLightweight(low: boolean) {
      details.forEach((mesh, i) => {
        mesh.count = low ? Math.ceil(fullCounts[i] / 2) : fullCounts[i];
        mesh.boundingSphere = null;
      });
    },
  });
}
