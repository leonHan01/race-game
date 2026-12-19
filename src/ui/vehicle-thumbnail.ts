import { LONGBOARD, roadAssetPath, roadSpec, type VehicleDefinition } from '../content/vehicles';
import { boardOutline } from '../content/board-outline';

/** Use offline renders so opening a garage never needs a live 3D scene per card. */
export function vehicleThumbnail(vehicle: VehicleDefinition) {
  if (vehicle.mode === 'longboard') return longboardThumbnail(vehicle);
  const offroad = vehicle.suspension !== undefined;
  const src = offroad ? `/offroad/${vehicle.id}.png`
    : roadSpec(vehicle) ? `${roadAssetPath(vehicle)}.png`
    : `/vehicles/${vehicle.id}.webp`;
  return `<img class="${offroad ? 'offroad' : 'road'}-preview" loading="lazy" decoding="async" width="528" height="${offroad ? 316 : 254}" src="${src}" alt="${vehicle.name}">`;
}

function longboardThumbnail(vehicle: VehicleDefinition) {
  const board = vehicle.board ?? LONGBOARD.board!;
  const path = boardOutline(board).map(([x, z], i) => `${i ? 'L' : 'M'}${160 + z * 180},${50 + x * 110}`).join(' ') + 'Z';
  const axles = [-board.wheelbase / 2, board.wheelbase / 2].map(z => 160 + z * 180);
  const wheelY = board.width * 0.45 * 110;
  return `<svg class="catalog-preview vehicle-preview" viewBox="0 0 320 100" aria-hidden="true">
    <ellipse cx="160" cy="84" rx="${board.length * 94}" ry="5" fill="#091218" opacity=".12"/>
    ${axles.map(x => `<path d="M${x} ${50 - wheelY}V${50 + wheelY}" stroke="#a5b8c0" stroke-width="5"/>${[-1, 1].map(side => `<rect x="${x - board.wheelRadius * 180}" y="${50 + side * wheelY - 7}" width="${board.wheelRadius * 360}" height="14" rx="4" fill="${board.wheelColor}" stroke="#22353c" stroke-width="1"/>`).join('')}`).join('')}
    <path d="${path}" fill="${board.deckColor}" stroke="#cad8d4" stroke-width="1"/>
    <path d="${path}" fill="#26343b" transform="translate(160 50) scale(.91 .76) translate(-160 -50)"/>
    <path d="M${160 - board.length * 55} 50H${160 + board.length * 55}" stroke="${board.deckColor}" stroke-width="5"/>
    ${axles.map(x => `<path d="M${x - 2} 44V47M${x + 2} 44V47M${x - 2} 53V56M${x + 2} 53V56" stroke="#bacbd0" stroke-width="1.4"/>`).join('')}
  </svg>`;
}
