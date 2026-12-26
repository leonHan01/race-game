import { rootPatch, understoryMaterial, understoryPatch } from './ecology';
import { growthAt } from './ground-cover';
import { commitInstances } from './instance-batch';
import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import { inClimbPark } from '../simulation/climb-trails';
import { marshSurface, terrainHeight, terrainSurface, trailDistance } from '../simulation/free-roam';
import { marshMud, marshOffset, marshTrailX } from '../simulation/mud-flats';
import { nearBuilding } from './granite-pass';
import { bankDistance, trailOffset, trailX } from '../simulation/mountain';
import { detailBatch, mapRandom, specimens } from './map-details';

type Place = (batch: THREE.InstancedMesh, matrix: THREE.Matrix4, color: THREE.Color) => void;

// Reuse overlapping cells of the 3x3 window. Keep world positions in double
// precision until the new batch origin has been subtracted, even on long trips.
function detailWindow(span: number, batches: THREE.InstancedMesh[],
  generate: (i: number, j: number, low: boolean, place: Place) => void) {
  const capacity = batches[0].instanceMatrix.count / 9;
  const cells = Array.from({ length: 9 }, () => {
    const cell = {
      i: NaN, j: NaN, low: false, count: 0,
      targets: new Array<THREE.InstancedMesh>(capacity),
      matrices: new Float64Array(capacity * 16), colors: new Float32Array(capacity * 3),
      place(batch: THREE.InstancedMesh, matrix: THREE.Matrix4, color: THREE.Color) {
        cell.targets[cell.count] = batch;
        matrix.toArray(cell.matrices, cell.count * 16);
        color.toArray(cell.colors, cell.count * 3);
        cell.count++;
      },
    };
    return cell;
  });
  const slot = (n: number) => (n % 3 + 3) % 3;
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  let lastX = NaN, lastZ = NaN, lastLow = false;
  return (x: number, z: number, low: boolean) => {
    const cx = Math.floor(x/span), cz = Math.floor(z/span);
    if (cx === lastX && cz === lastZ && lastLow === low) return;
    lastX = cx; lastZ = cz; lastLow = low;
    for (const batch of batches) {
      batch.position.set(cx*span, 0, cz*span);
      batch.count = 0;
    }
    for (let i = cx-1; i <= cx+1; i++) for (let j = cz-1; j <= cz+1; j++) {
      const cell = cells[slot(i) + 3 * slot(j)];
      if (cell.i !== i || cell.j !== j || cell.low !== low) {
        cell.i = i; cell.j = j; cell.low = low; cell.count = 0;
        generate(i, j, low, cell.place);
      }
      for (let k = 0; k < cell.count; k++) {
        const batch = cell.targets[k];
        matrix.fromArray(cell.matrices, k * 16);
        matrix.elements[12] -= batch.position.x;
        matrix.elements[14] -= batch.position.z;
        batch.setMatrixAt(batch.count, matrix);
        batch.setColorAt(batch.count++, tint.fromArray(cell.colors, k * 3));
      }
    }
    for (const batch of batches) {
      batch.visible = batch.count > 0;
      commitInstances(batch, batch.count);
    }
  };
}

// The terrain tiles are very large in free flight. Keep only a moving window
// of small details, seeded by world cell so the return trip is identical.
export function freeDetails(root: THREE.Object3D, stage: StageDefinition) {
  const sky = !!stage.flight, marsh = stage.offroad === 'mud', pass = stage.offroad === 'granite';
  const span = sky ? 384 : stage.offroad ? 84 : 128;
  const [wildflower] = specimens(stage);
  const primary = detailBatch(sky ? 'sandbar' : marsh ? 'cattails' : pass ? 'saxifrage' : wildflower, 432, span*2);
  const accent = wildflower === 'agave' || wildflower === 'strata' ? 'scoria' : wildflower === 'poppies' ? 'wheat' : 'poppies';
  const secondary = detailBatch(sky ? 'shelf' : marsh ? 'ferns' : pass ? 'frost' : accent, 432, span*2);
  root.add(primary, secondary);
  const point = new THREE.Object3D(), color = new THREE.Color();
  const slope = new THREE.Vector2();
  return detailWindow(span, [primary, secondary], (i, j, low, place) => {
    const random = mapRandom(Math.imul(i,7423987) ^ Math.imul(j,19349663) ^ 7259);
    let used = 0;
    for (let k = 0; k < (low ? 48 : 96) && used < (low ? 24 : 48); k++) {
      const wx = (i+random())*span, wz = (j+random())*span;
      let y: number, width: number, height: number;
      let batch = primary;
      if (sky) {
        // An exposed shoal on the seaward side of the beach. Stay below
        // the minimum flight clearance even on a low pass over the water.
        const bed = terrainHeight(wx,wz,true);
        if (bed > -1 || bed < -12) continue;
        y = 0;
        width = 5 + random()*14;
        height = 1 + random()*3.8;
        if (bed < -6) batch = secondary;
      } else {
        if (stage.offroad && inClimbPark(wx,wz)) continue;
        if (marsh) {
          if (Math.abs(marshOffset(wx,wz)) < 7.4) continue;
          if (marshMud(wx,wz) < .28) batch = secondary;
        } else if (pass) {
          if (trailOffset(wx,wz) < 6.4 || bankDistance(wx,wz) < 1.3) continue;
        } else if (trailDistance(wx,wz) < 13) continue;
        y = marsh ? marshSurface(wx,wz,slope) : terrainSurface(wx,wz,false,pass,slope);
        if (pass && y > 143) batch = secondary;
        if (!stage.offroad && Math.sin(wx/19+wz/34) + .51*Math.cos(wz/12) > .52) batch = secondary;
        width = .68 + random() * .86;
        height = width * (.71 + random()*.59);
      }
      point.position.set(wx,y,wz);
      point.rotation.y = random()*Math.PI*2;
      point.scale.set(width,height,sky ? width*1.85 : width);
      point.updateMatrix();
      place(batch, sky ? point.matrix : rootPatch(point.matrix, slope), color.setScalar(.7+random()*.53));
      used++;
    }
  });
}

// Keep one close batch across tile boundaries. Each cell has a repeatable
// seed so travelling in either direction restores the same verge and colours.
export function freeUnderstory(root: THREE.Object3D, stage: StageDefinition) {
  const pass = stage.offroad === 'granite', marsh = stage.offroad === 'mud';
  const arid = stage.scenery?.landscape === 'desert' || stage.scenery?.landscape === 'wasteland';
  const span = stage.offroad ? 72 : 96;
  const cover = new THREE.InstancedMesh(understoryPatch(marsh ? 2 : arid ? 1 : 0), understoryMaterial(135), 9*168);
  cover.name = 'trail-grass';
  root.add(cover);
  const base = new THREE.Color(marsh ? '#677738' : arid ? '#b68c5c' : '#687e36');
  const sun = new THREE.Color(marsh ? '#c3b467' : arid ? '#ebc984' : '#b5b965');
  const m = new THREE.Object3D(), tint = new THREE.Color();
  const slope = new THREE.Vector2(), soil = new THREE.Color(stage.theme.ground);
  return detailWindow(span, [cover], (i, j, low, place) => {
    const random = mapRandom(Math.imul(i,73499) ^ Math.imul(j,18013) ^ 9401);
    for (let k = 0; k < (low ? 28 : 56); k++) {
      const z0 = (j + random())*span;
      // Sample both trail margins explicitly on the winding off-road maps.
      const side = k%2 ? 1 : -1;
      const x0 = stage.offroad && k%3
        ? (marsh ? marshTrailX(z0) : trailX(z0)) + side*((marsh ? 8.1 : 6.55) + random()**2*8)
        : (i + random())*span;
      if (Math.floor(x0/span) !== i) continue;
      if (!stage.offroad && trailDistance(x0,z0) > 28 && k%3) continue;
      for (let n = 0; n < 3; n++) {
        const wx = x0 + random()*2-1, wz = z0 + n*(1.16 + .37*Math.sin(x0*.48 + z0*.39));
        if (stage.offroad && inClimbPark(wx,wz)) continue;
        if (pass && (trailOffset(wx,wz) < 5.65 || bankDistance(wx,wz) < 1.55 || nearBuilding(wx,wz,1.4))) continue;
        if (marsh && (Math.abs(marshOffset(wx,wz)) < 7.3 || marshMud(wx,wz) > .86)) continue;
        if (!stage.offroad && trailDistance(wx,wz) < 12.5) continue;
        const y = marsh ? marshSurface(wx,wz,slope) : terrainSurface(wx,wz,false,pass,slope);
        if (pass && y > 144) continue;
        const growth = growthAt(wx, wz);
        const size = (.84 + random()*.85) * (.78 + .32*growth);
        const vigour = (.7 + .58*growth) * (1 - .31*Math.min(1, slope.length()));
        m.scale.set(size, (marsh ? 1.72 : arid ? .78 : 1.33) * size * vigour, size);
        m.rotation.y = random()*Math.PI;
        m.position.set(wx, y-.045, wz);
        m.updateMatrix();
        tint.copy(base).lerp(sun, random()*.38 + (1-growth)*.43);
        place(cover, rootPatch(m.matrix, slope), tint.lerp(soil, .12 + .23 * Math.min(1, slope.length())));
      }
    }
  });
}
