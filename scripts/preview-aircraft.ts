/** Export the actual fleet for CPU-only model inspection. No game, browser or WebGL. */
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { AIRCRAFT } from '../src/content/aircraft.ts';
import type { VehicleDefinition } from '../src/content/vehicles.ts';
import { getAirframe, airframeWingSweep } from '../src/content/airframes.ts';
import { buildFighterJet, airframeLivery } from '../src/render/fighter-jet.ts';
import { disposeObject } from '../src/render/dispose.ts';

function previewAircraft(aircraft: VehicleDefinition, speed: number) {
  const frame = getAirframe(aircraft.id);
  const livery = airframeLivery(frame, 0);
  const { group, setSpeed } = buildFighterJet(frame, livery.color, livery.accent); setSpeed(speed);
  group.updateMatrixWorld(true);
  const triangles: number[][] = []; let meshes = 0;
  group.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !node.visible) return;
    meshes++;
    const material = node.material as THREE.MeshStandardMaterial;
    const geometry = node.geometry;
    const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal'), colors = geometry.getAttribute('color');
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(node.matrixWorld);
    for (let start = 0; start < (geometry.index?.count ?? positions.count); start += 3) {
      const triangle: number[] = [];
      for (let corner = 0; corner < 3; corner++) {
        const index = geometry.index ? geometry.index.getX(start + corner) : start + corner;
        const point = new THREE.Vector3().fromBufferAttribute(positions, index).applyMatrix4(node.matrixWorld);
        const normal = new THREE.Vector3().fromBufferAttribute(normals, index).applyMatrix3(normalMatrix).normalize();
        const color = material.color.clone();
        if (material.vertexColors && colors) color.multiply(new THREE.Color().fromBufferAttribute(colors, index));
        triangle.push(...point.toArray(), ...normal.toArray(), ...color.toArray());
      }
      triangle.push(material.roughness ?? 0.5, material.metalness ?? 0, material.emissiveIntensity ?? 0);
      triangles.push(triangle);
    }
  });
  disposeObject(group);
  const label = frame.sweep ? ` / ${Math.round(airframeWingSweep(frame, speed) * 180 / Math.PI)} DEG` : '';
  return { name: aircraft.name.split(' · ')[0] + label, mode: 'fighter', meshes, triangles };
}
const fleet = process.argv[3] ? AIRCRAFT.filter(aircraft => aircraft.id === process.argv[3]) : AIRCRAFT;
if (!fleet.length) throw new Error('Unknown aircraft ID');
const views = fleet.flatMap(aircraft => {
  const frame = getAirframe(aircraft.id);
  return (frame.sweep ? [0, frame.sweep.endSpeed] : [0]).map(speed => previewAircraft(aircraft, speed));
});
writeFileSync(process.argv[2] ?? '/tmp/aircraft-preview.json', JSON.stringify(views));
console.log(views.map(view => `${view.name}: ${view.triangles.length} triangles / ${view.meshes} batches`).join('\n'));
