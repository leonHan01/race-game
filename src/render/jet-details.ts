import * as THREE from 'three';
import { airframeBodyRings, airframeFinPoint, airframeIntakes, airframeSurfacePoint, wingStations, finHalfWidth,
  type AirframeDefinition, type AirframeSurface } from '../content/airframes';
import { cockpitPart, jetPart } from './blender-parts';
import { tintGeometry, vehicleSurface } from './vehicle-geometry';

type Geometry = THREE.BufferGeometry;
const lerp = THREE.MathUtils.lerp;

/** Blender splits the nose and throat finishes after smoothing the shared shell. */
export function sculptedBody(frame: AirframeDefinition, parts: Geometry[], fittings: Geometry[], metals: Geometry[]) {
  const rings = airframeBodyRings(frame);
  const count = rings[0].length;
  const darkNose = frame.faceted || frame.id === 'falcon' || frame.id === 'swift' || frame.id === 'lancer';
  parts.push(jetPart(frame.id, 'body'), tintGeometry(jetPart(frame.id, 'nose'), darkNose ? '#a7afb6' : '#ecedeb'));
  for (const { x } of airframeIntakes(frame)) {
    parts.push(jetPart(frame.id, 'duct', x < 0));
    fittings.push(jetPart(frame.id, 'throat', x < 0));
  }

  // Place panel breaks on matching cross sections, including the sloping shoulder.
  for (const row of [2, 6, 8]) {
    fittings.push(vehicleSurface(count, 1, (u, v) => {
      const i = Math.round(u * count) % count;
      const [x, y, z] = rings[row][i];
      const a = i / count * 2 * Math.PI;
      return [x + Math.sin(a) * 0.004, y - Math.cos(a) * 0.004, z + (v - 0.5) * 0.017];
    }));
  }
  for (const side of [-1, 1]) {
    const deck = (row: number, t: number, offset: number, strip = 0): [number, number, number] => {
      const i = count / 2 - strip * side;
      const a = rings[row][i], b = rings[row][i - side];
      return [lerp(a[0], b[0], t), lerp(a[1], b[1], t) + offset, a[2]];
    };
    const panel = (start: number, length: number, t: number, width: number, strip = 0) =>
      vehicleSurface(length, 1, (u, v) => deck(start + Math.round(u * length), t + width * v, 0.006, strip), side < 0);
    if (frame.id === 'f35a' || frame.id === 'rafale') {
      const angular = frame.faceted;
      // Separate the spine from the shoulder and pick out the access covers in the paint.
      parts.push(tintGeometry(panel(5, 4, 0.04, 0.93, 1), angular ? '#cdd4dd' : '#e1e5ea'));
      fittings.push(panel(5, 4, 0.95, 0.022, 1));
      parts.push(tintGeometry(panel(6, 1, 0.16, 0.46), '#d8dce2'));
      for (const start of [5, 7]) {
        fittings.push(vehicleSurface(1, 1, (u, v) => {
          const a = deck(start, 0.04 + v * 0.92, 0.011, 1);
          const b = deck(start + 1, 0.04 + v * 0.92, 0.011, 1);
          const t = 0.16 + u * 0.014 + v * (angular ? 0.35 : 0.07);
          return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
        }, side < 0));
      }
    }
    // Matte anti-glare panel under the windscreen, tapered at the nose.
    fittings.push(vehicleSurface(2, 1, (u, v) => {
      const row = 2 + Math.round(u * 2);
      return deck(row, v * (row === 2 ? 0.21 : 0.98), 0.006);
    }, side < 0));
    fittings.push(panel(5, 5, 0.81, 0.035));
    metals.push(tintGeometry(panel(7, 2, 0.22, 0.48), '#abb2b4'));
    for (let i = 0; i < 5; i++) {
      fittings.push(vehicleSurface(1, 1, (u, v) => {
        const t = 0.25 + v * 0.4, a = deck(7, t, 0.011), b = deck(8, t, 0.011);
        const s = 0.25 + i * 0.13 + u * 0.052 + v * 0.08;
        return [lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s)];
      }, side < 0));
    }
  }
}

/** The instrument hood and the seat backs fit within each canopy, including the tandem frame. */
export function cockpit(frame: AirframeDefinition, fittings: Geometry[], metals: Geometry[]) {
  const c = frame.canopy;
  const inset = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
  fittings.push(inset.scale(c.width * 0.88, 1, c.length * 0.8).translate(0, 0.94 + c.height * 0.21, c.z));
  for (const offset of c.seats === 2 ? [-0.36, 0.31] : [-0.04]) {
    const size = c.seats === 2 ? 0.88 : 1;
    const place = (g: Geometry) => g.scale(c.width * size, c.height * size, c.width * size)
      .translate(0, 0.94, c.z + c.length * offset);
    fittings.push(place(cockpitPart('seat')), place(cockpitPart('coaming')), place(cockpitPart('helmet-accent')));
    metals.push(tintGeometry(place(cockpitPart('helmet')), '#f6f3e7'));
  }
}

/** Split at each corner, so the strips never bridge a notch in a broken trailing edge. */
export function wingPanels(frame: AirframeDefinition, surface: AirframeSurface, side: number,
  parts: Geometry[], fittings: Geometry[], stripes: Geometry[]) {
  const stations = wingStations(surface);
  const span = stations.at(-1)!.x - stations[0].x;
  const breaks = stations.map(s => s.span);
  const main = surface.kind === 'wing';
  function attach(target: Geometry[], geometry: Geometry) {
    if (main && frame.sweep) geometry.userData.wingSide = side;
    target.push(geometry);
  }
  function patch(target: Geometry[], start: number, end: number, a: number, b: number, c: number, d: number,
    offset: number, tint?: string) {
    const positions = [start, ...breaks.filter(x => x > start && x < end), end];
    const geometry = vehicleSurface(positions.length - 1, 1, (u, v) => {
      const s = positions[Math.round(u * (positions.length - 1))], t = (s - start) / (end - start);
      const [x, y, z] = airframeSurfacePoint(surface, s, lerp(lerp(a, b, t), lerp(c, d, t), v), offset);
      return [side * x, y, z];
    }, side > 0);
    attach(target, tint ? tintGeometry(geometry, tint) : geometry);
  }

  patch(fittings, 0.16, 0.91, 0.774, 0.774, 0.786, 0.786, 0.005);
  patch(parts, 0.16, 0.54, 0.79, 0.79, 0.96, 0.96, 0.003, '#d4dce0');
  patch(parts, 0.55, 0.91, 0.79, 0.79, 0.96, 0.96, 0.003, '#c1cbd1');
  if (!main) return;
  patch(parts, 0.13, 0.91, 0.04, 0.04, 0.11, 0.11, 0.003, '#c9d1d6');
  patch(fittings, 0.13, 0.91, 0.11, 0.11, 0.117, 0.117, 0.005);
  for (const station of [0.16, 0.54, 0.91]) {
    patch(fittings, station, station + 0.005, 0.78, 0.78, 0.96, 0.96, 0.006);
  }
  if (frame.id === 'f35a') {
    // Narrow, low-contrast sawtooth paint breaks inset from the wing edges.
    patch(parts, 0.19, 0.91, 0.13, 0.13, 0.18, 0.18, 0.003, '#c4cace');
    for (let i = 0; i < 5; i++) {
      const s = 0.27 + i * 0.12;
      patch(parts, s, s + 0.06, 0.71, 0.61, 0.744, 0.644, 0.004, '#b1b8bf');
      patch(parts, s + 0.06, s + 0.12, 0.61, 0.71, 0.644, 0.744, 0.004, '#b1b8bf');
    }
  } else if (frame.id === 'rafale') {
    patch(parts, 0.2, 0.32, 0.21, 0.19, 0.71, 0.65, 0.003, '#b2bdc7');
    patch(parts, 0.34, 0.83, 0.69, 0.54, 0.735, 0.6, 0.003, '#d5dce0');
    patch(stripes, 0.8, 0.816, 0.17, 0.17, 0.74, 0.74, 0.007);
  } else if (frame.sweep || frame.id === 'lancer' || frame.id === 'swift' || frame.id === 'summit') {
    // Narrow walkway and two inspection panels on the uncamouflaged skins.
    patch(parts, 0.18, 0.27, 0.16, 0.16, 0.72, 0.72, 0.003, '#a4aeb5');
    patch(parts, 0.28, 0.51, 0.21, 0.25, 0.54, 0.55, 0.003, '#e2e8ea');
    patch(parts, 0.56, 0.84, 0.59, 0.57, 0.74, 0.74, 0.003, '#dae1e6');
  } else {
    patch(parts, 0.12, 0.43, 0.18, 0.12, 0.61, 0.38, 0.003, '#a4b2bf');
    patch(parts, 0.43, 0.68, 0.12, 0.23, 0.38, 0.52, 0.003, '#a4b2bf');
    patch(parts, 0.29, 0.57, 0.51, 0.57, 0.77, 0.77, 0.003, '#c1cbd1');
    patch(parts, 0.57, 0.86, 0.57, 0.36, 0.77, 0.65, 0.003, '#c1cbd1');
  }
  patch(stripes, 0.865, 0.902, 0.17, 0.17, 0.74, 0.74, 0.007);
  // The silver display finish carries matching roundels on both wings.
  if (side < 0 || frame.id === 'rafale') {
    const [x, y, z] = airframeSurfacePoint(surface, 0.65, 0.46, 0.009);
    const slope = (y - airframeSurfacePoint(surface, 0.66, 0.46, 0.009)[1]) / (0.01 * span);
    const radius = Math.min(0.16, span * 0.06);
    const place = (g: Geometry) => g.rotateX(-Math.PI / 2).rotateZ(-side * Math.atan(slope)).translate(side * x, y, z);
    attach(fittings, place(new THREE.RingGeometry(radius * 0.77, radius, 16)));
    attach(stripes, place(new THREE.CircleGeometry(radius * 0.51, 12)));
  }
}

// Small stencil digits on the outer faces of the fins, no font atlas or additional material.
const strokes = [[0, 2, 1, 2], [1, 2, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0], [0, 0, 0, 1], [0, 1, 0, 2], [0, 1, 1, 1]];
const digits = ['012345', '12', '01643', '01623', '5612', '05623', '056432', '012', '0123456', '012356'];
export function finNumber(frame: AirframeDefinition, x: number, number: string, stripes: Geometry[]) {
  const sides = x === 0 ? [-1, 1] : [Math.sign(x)];
  const [a, b, c, d] = frame.fin;
  const center = lerp(lerp(a[0], b[0], 0.55), lerp(d[0], c[0], 0.55), 0.44);
  for (const side of sides) for (const [i, digit] of [...number].entries()) for (const stroke of digits[Number(digit)]) {
    const [x0, y0, x1, y1] = strokes[Number(stroke)];
    stripes.push(vehicleSurface(1, 1, (u, v) => {
      const h = (v - 0.5) * 0.035;
      const z = center - side * ((i * 1.48 + lerp(x0, x1, u) - 1.24) * 0.16 - h * (y1 - y0));
      const y = b[1] * 0.55 + (lerp(y0, y1, u) - 1) * 0.155 + h * (x1 - x0);
      return [...airframeFinPoint(frame, x, z, y, side * (finHalfWidth(y / b[1]) + 0.004))] as [number, number, number];
    }));
  }
}
