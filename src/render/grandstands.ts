import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { BAY_LENGTH as BAY, standLayout } from '../content/stand-layout';
import { SceneryGroup } from './scenery-chunks';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';
import { circuitCrowd } from './circuit-crowd';
import { circuitFinish } from './circuit-finish';
import { addCircuitConfetti } from './circuit-confetti';
import type { CircuitLighting } from './circuit-lighting';

const ROWS = 7;
const rowX = (row: number) => 4.5 - 1.45 * row;
const rowY = (row: number) => 1.85 + .79 * row;

// Local +X faces the track. One reusable bay includes the stepped concrete
// deck, two banks of benches, a central stairway and cantilevered steel roof.
function standBay(accent: string) {
  const parts: THREE.BufferGeometry[] = [];
  const steel = '#344456', concrete = '#88929d', white = '#f3f2e9';
  function box(tint: string, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    parts.push(tintGeometry(new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), tint));
  }
  for (let row = 0; row < ROWS; row++) {
    const x = rowX(row), y = rowY(row);
    box(concrete, x, (y - 5) / 2, 0, 1.45, y + 5, BAY - .16);
    box(white, x - .36, y + .19, 0, .72, .38, 1.65);
    for (const z of [-6.35, 6.35]) {
      const paint = row === 3 ? white : accent;
      box(paint, x, y + .27, z, .68, .54, 10.4);
      box(paint, x - .33, y + .72, z, .12, .42, 10.4);
    }
  }
  box(steel, 5.31, .81, 0, .18, 1.96, BAY - .15);
  box(accent, 5.42, 1.02, 0, .08, 1.12, BAY - .2);
  box(white, 5.42, 1.69, 0, .09, .13, BAY - .2);
  for (const z of [-11.4, 0, 11.4]) {
    box(steel, -5.5, 2.9, z, .42, 15.8, .42);
    box(steel, .35, 10.66, z, 12.6, .32, .26, .075);
    box(steel, -1.75, 9.76, z, 7.8, .23, .22, .22);
    box(steel, 5.18, 2.32, z, .1, 1.08, .1);
  }
  box(steel, 5.18, 2.87, 0, .11, .1, BAY - .16);
  box(white, 0, 11, 0, 13.6, .32, BAY - .05, .075);
  box(accent, 6.78, 11.32, 0, .2, .69, BAY - .05);
  box(white, 6.89, 11.12, 0, .04, .09, BAY - .05);
  box(steel, -4.5, 13, -7, .095, 5.1, .095);
  return mergeVehicleGeometry(parts, 'solid');
}

// A subdivided cloth panel stays pinned to the pole. A single time uniform
// drives the travelling folds and the fans without rewriting instance buffers.
function roofFlags(count: number, clock: { value: number }) {
  const cloth = new THREE.PlaneGeometry(3.1, 1.55, 12, 3).translate(1.55, 0, 0);
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.standTime = clock;
    shader.vertexShader = 'uniform float standTime; varying float vFlagHeight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vFlagHeight = uv.y;
      float phase = 4. * uv.x - 5.4 * standTime + dot(instanceMatrix[3].xz, vec2(.026,.042));
      transformed.z += uv.x * (.46 * sin(phase) + .14 * sin(phase * 2.8 + uv.y));
      transformed.y += uv.x * (.14 * cos(phase) - .16);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      if (abs(vFlagHeight - .5) < .11) diffuseColor.rgb = vec3(.021, .037, .062);
    `);
    shader.fragmentShader = 'varying float vFlagHeight;\n' + shader.fragmentShader;
  };
  const flags = new THREE.InstancedMesh(cloth, material, count);
  flags.name = 'grandstand-flags';
  return flags;
}

export function buildGrandstands(scene: THREE.Object3D, track: Track, lighting?: CircuitLighting) {
  const layout = track.definition.grandstands;
  if (!layout) return;
  const root = new SceneryGroup();
  root.name = 'circuit-grandstands';
  const stands = new THREE.InstancedMesh(standBay(layout.accent),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    layout.sections.reduce((total, [, , bays]) => total + bays, 0));
  stands.name = 'covered-bays';
  const night = lighting?.night ?? { value: 0 };
  const lamps = lighting?.fixtures;
  stands.material.onBeforeCompile = shader => {
    shader.uniforms.stadiumNight = night;
    shader.vertexShader = 'varying float seatWash;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      seatWash = smoothstep(.35, 2.2, position.y) * (1. - smoothstep(7.4, 10., position.y))
        * (.48 + .15 * cos(position.z * .7854));
    `);
    shader.fragmentShader = 'uniform float stadiumNight; varying float seatWash;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(.78,.9,1.) * seatWash * stadiumNight;
      `);
  };
  const seats: THREE.Matrix4[] = [];
  const matrix = new THREE.Matrix4();
  let index = 0;
  const clock = { value: 0 };
  const flags = roofFlags(stands.count, clock);
  const ivory = new THREE.Color('#f6f2dd'), team = new THREE.Color(layout.accent);
  const flagPose = new THREE.Matrix4();
  const sections = standLayout(track);
  for (const { frame, centre, side, bays } of sections) {
    // Keep adjacent roofs aligned even when the road curves past a stand.
    const yaw = frame.heading + (side > 0 ? Math.PI : 0);
    for (let i = 0; i < bays; i++) {
      const offset = BAY * (i - (bays - 1) / 2);
      matrix.makeRotationY(yaw)
        .setPosition(centre.x + offset * frame.tx, centre.y, centre.z + offset * frame.tz);
      if (lamps) {
        lamps.at(matrix.elements[12], centre.y, matrix.elements[14], yaw);
        lamps.add('light', '#c5eaff', 6.93, 11.12, 0, .06, .14, BAY - .16);
        for (const z of [-9,-3,3,9]) {
          lamps.add('light', '#fff3d8', 5.2, 10.99, z, .48, .13, 3.8, .43);
          lamps.add('light', '#d5ebff', -2, 10.6, z, .42, .12, 3.8);
        }
        for (let row = 0; row < ROWS; row++) {
          lamps.add('light', '#ffda91', rowX(row) + .02, rowY(row) + .29, 0, .055, .075, 1.52);
        }
      }
      // The opposing stands share a single world-space wind direction.
      flagPose.makeRotationY(-1.36 - yaw).setPosition(-4.5, 14.58, -7).premultiply(matrix);
      flags.setMatrixAt(index, flagPose);
      flags.setColorAt(index, index % 3 === 1 ? ivory : team);
      stands.setMatrixAt(index++, matrix);
      for (let row = 0; row < ROWS; row++) for (const bank of [-1, 1]) {
        for (let j = 0; j < 8; j++) {
          seats.push(new THREE.Matrix4().makeTranslation(rowX(row), rowY(row) + .54,
            bank * (1.8 + 1.28 * j)).premultiply(matrix));
        }
      }
    }
  }
  root.add(stands, flags);
  const finale = circuitFinish(root, track, clock, night);
  const crowd = circuitCrowd(seats, layout.accent, clock, night, finale.time);
  root.add(crowd.mesh);
  for (const prop of crowd.props) lighting?.addNightMesh(prop.mesh);
  const confetti = addCircuitConfetti(root, track, clock, night);
  scene.add(root);

  // Clear trees and boulders from the decks and the sightline to the road.
  function reserved(x: number, z: number) {
    for (const { centre, frame, halfLength } of sections) {
      const dx = x - centre.x, dz = z - centre.z;
      if (Math.abs(dx * frame.rx + dz * frame.rz) < 16 &&
          Math.abs(dx * frame.tx + dz * frame.tz) < halfLength + 7) return true;
    }
    return false;
  }
  return { clock, reserved, confetti, finale, crowd };
}
