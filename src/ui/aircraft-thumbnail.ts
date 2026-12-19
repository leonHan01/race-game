import type { VehicleDefinition } from '../content/vehicles';
import { airframeDuct, getAirframe, airframeSurfaces, airframeSurfacePoint, canopyBows, canopyRise, airframeFinPoint,
  airframeIntakes, airframeWingSweep, airframeWingTransform, transformAirframeWing, type AirframePoint } from '../content/airframes';

/** Side elevation keeps the standing rider and the twin pods legible at card size. */
function skyboardThumbnail(color: string, accent: string) {
  return `<svg class="catalog-preview vehicle-preview" viewBox="0 0 320 100" aria-hidden="true" data-aircraft="skyboard" data-airframe-style="skyboard">
    <g stroke="#83ebff" stroke-linecap="round" fill="none">
      <path d="M211 73h52m-43 13h70" stroke-width="3"/><path d="M239 79h42m-79 14h50m-83-54h47m-19-9h32"/>
    </g>
    <path data-engine="0" d="M125 67h95v9H125z" fill="#57758b" stroke="#182c3b"/>
    <path d="M69 66q12 5 33 5h119l-13 9H95Q78 79 69 66Z" fill="${color}" stroke="#284658" stroke-width="2"/>
    <path d="M95 76h116l-18 8h-68z" fill="${accent}"/>
    <path data-engine="1" d="M133 82l14-5h41l27 4v9h-69z" fill="#3d596c" stroke="#162b3c" stroke-width="2"/>
    <path d="M211 82v7m-61-5h37" stroke="#83ebff" stroke-width="3"/>
    <g data-part="rider" fill="none" stroke="#162b3c" stroke-linecap="round" stroke-linejoin="round">
      <path d="M149 40l-10 13-5 14h-5m23-27 9 14 5 13h-2" stroke-width="8"/>
      <path d="M148 41l-9 12-4 10m18-22 8 13 4 9" stroke="${color}" stroke-width="4"/>
      <path d="M141 51l-3 5m21-5 3 6" stroke="${accent}" stroke-width="4"/>
      <path d="M139 20q10-5 21 0l-3 21h-15z" fill="${color}" stroke-width="2"/>
      <path d="M142 22l-10 10-11 5m36-15 10 10 12 4" stroke-width="7"/>
      <path d="M141 22l-9 10-6 2m31-12 10 10 7 2M143 35h13" stroke="${accent}" stroke-width="3"/>
      <path d="M139 16l-1-6q2-7 11-6 9 1 7 11l-5 4h-7z" fill="${color}" stroke-width="2"/>
      <path d="M138 9h11l-4 5h-7z" fill="#53c9e9" stroke-width="1.5"/>
    </g>
  </svg>`;
}

/** Draw the selected 3D planform directly from its authored dimensions; no bitmap downloads. */
export function aircraftThumbnail(vehicle: VehicleDefinition, speed = 0) {
  const frame = getAirframe(vehicle.id); const id = `jet-${frame.id}`;
  if ('deck' in frame) return skyboardThumbnail(frame.finish.color, frame.finish.accent);
  const project = ([x, y, z]: AirframePoint) => `${(z * 26).toFixed(2)},${(x * 12 - y * 4).toFixed(2)}`;
  const path = (points: readonly AirframePoint[], close = true) => `M${points.map(project).join('L')}${close ? 'Z' : ''}`;
  const hull = frame.sections.map(([z, x, y]): AirframePoint => [x, y, z]);
  const body = [...hull, ...hull.slice().reverse().map(([x, y, z]): AirframePoint => [-x, y, z])];
  const surfaces = airframeSurfaces(frame).flatMap(surface => [-1, 1].map(side => {
    const pose = (point: AirframePoint) => surface.kind === 'wing' && frame.sweep
      ? transformAirframeWing(point, airframeWingTransform(frame, speed, side)) : point;
    const at = (span: number, chord: number): AirframePoint => {
      const [x, y, z] = airframeSurfacePoint(surface, span, chord); return pose([side * x, y, z]);
    };
    const outline = surface.outline.map(([x, z]): AirframePoint => pose([side * x, surface.height, z]));
    const skin = `<path data-part="${surface.kind}" d="${path(outline)}" fill="url(#${id})" stroke="#405969" stroke-width=".8"/>`;
    if (surface.kind === 'strake') return skin;
    const seam = `<path d="${path([at(0.16, 0.78), at(0.83, 0.78), at(0.87, 0.55)], false)}" fill="none" stroke="#405969" stroke-width=".7"/>`;
    const marking = surface.kind !== 'wing' ? '' : `<path d="${path([at(0.865, 0.17), at(0.902, 0.17), at(0.902, 0.74), at(0.865, 0.74)])}" fill="${frame.finish.accent}"/>`;
    const light = at(0.975, 0.6); const [cx, cy] = project(light).split(',');
    const limit = surface.kind === 'wing' && frame.sweep && speed === 0 ? `<path data-part="wing-sweep-limit" d="${path(surface.outline.map(([x, z]) =>
      transformAirframeWing([side * x, surface.height, z], airframeWingTransform(frame, frame.sweep!.endSpeed, side))))}" fill="none" stroke="${frame.finish.accent}" stroke-width=".7" stroke-dasharray="2 2"/>` : '';
    return skin + seam + marking + limit + (surface.kind === 'wing' ? `<circle cx="${cx}" cy="${cy}" r="1.4" fill="${side < 0 ? '#ff6c5b' : '#80efb5'}"/>` : '');
  })).join('');
  const duct = airframeDuct(frame);
  const engines = frame.engineX.map((x, i) => {
    const width = 0.36 * frame.engineScale; const front = 2.55 * frame.length, rear = 3.45 * frame.length;
    const outline = [[x - width, 0.36, front], [x + width, 0.36, front], [x + width * 0.85, 0.36, rear], [x - width * 0.85, 0.36, rear]] as const;
    const end = [[x - width * 0.7, 0.36, rear], [x + width * 0.7, 0.36, rear]] as const;
    const outlineDuct = [...duct.map(ring => ring[0]), ...duct.map(ring => ring[6]).reverse()]
      .map(([a, y, z]): AirframePoint => [Math.sign(x) * a, y, z]);
    const nacelle = x ? `<path data-part="nacelle" d="${path(outlineDuct)}" fill="url(#${id})" stroke="#405969" stroke-width=".7"/>` : '';
    return nacelle + `<path data-engine="${i}" d="${path(outline)}" fill="#8396a0" stroke="#405969" stroke-width=".7"/><path d="${path(end, false)}" stroke="#243c49" stroke-width="2.5"/>`;
  }).join('');
  const intakes = airframeIntakes(frame).map(intake => `<path d="${path([
    [intake.x - 0.2 * intake.scale, intake.y, intake.z], [intake.x + 0.2 * intake.scale, intake.y, intake.z],
    [intake.x + 0.16 * intake.scale, intake.y, intake.z + 0.7], [intake.x - 0.16 * intake.scale, intake.y, intake.z + 0.7],
  ])}" fill="#2b4554" stroke="#aabfc9" stroke-width=".7"/>`).join('');
  const fins = frame.finX.map(x => {
    const outline = frame.fin.map(([z, y]) => airframeFinPoint(frame, x, z, y));
    const [a, b, c, d] = frame.fin;
    const band = (t: number): AirframePoint[] => [airframeFinPoint(frame, x, a[0] + (b[0] - a[0]) * t, b[1] * t),
      airframeFinPoint(frame, x, d[0] + (c[0] - d[0]) * t, c[1] * t)];
    return `<path data-part="fin" d="${path(outline)}" fill="#cbd9df" stroke="#405969" stroke-width=".8"/><path d="${path([...band(0.92), ...band(1).reverse()])}" fill="#283f4e"/><path d="${path(band(0.84), false)}" stroke="${frame.finish.accent}" stroke-width="1.4"/>`;
  }).join('');
  const c = frame.canopy;
  const glass = Array.from({ length: 25 }, (_, i): AirframePoint => {
    const angle = i / 24 * Math.PI * 2; return [Math.cos(angle) * c.width, 0.94, c.z + Math.sin(angle) * c.length];
  });
  const bows = canopyBows(frame).map(t => `<path d="${path(Array.from({ length: 9 }, (_, i): AirframePoint => {
    const a = i / 8 * Math.PI, r = Math.sqrt(1 - t * t);
    return [Math.cos(a) * c.width * r, 0.94 + Math.sin(a) * c.height * canopyRise(t), c.z + t * c.length];
  }), false)}" fill="none" stroke="#a8d5e5" stroke-width=".75"/>`).join('');
  const nose = hull[2];
  return `<svg class="catalog-preview vehicle-preview" viewBox="0 0 320 100" aria-hidden="true" data-aircraft="${vehicle.id}" data-airframe-style="${frame.id}"${frame.sweep ? ` data-wing-sweep="${Math.round(airframeWingSweep(frame, speed) * 180 / Math.PI)}"` : ''}>
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e1ebef"/><stop offset=".48" stop-color="${frame.finish.color}"/><stop offset="1" stop-color="#596f7d"/></linearGradient></defs>
    <g transform="translate(160 51)">${surfaces}${engines}<path d="${path(body)}" fill="url(#${id})" stroke="#405969" stroke-width=".8"/>
      ${intakes}${fins}<path d="${path(glass)}" fill="${frame.finish.glass}" stroke="#a8d5e5" stroke-width="1"/>${bows}
      <path d="${path([[-nose[0], nose[1], nose[2]], nose], false)}" stroke="#405969" stroke-width=".7"/>
    </g>
  </svg>`;
}
