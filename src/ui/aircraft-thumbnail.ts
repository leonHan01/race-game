import type { VehicleDefinition } from '../content/vehicles';

/** Top-view fighter silhouette for the hangar; no bitmap downloads. */
export function aircraftThumbnail(vehicle: VehicleDefinition) {
  const id = `jet-${vehicle.id}`;
  return `<svg class="catalog-preview vehicle-preview" viewBox="0 0 320 100" aria-hidden="true" data-aircraft="${vehicle.id}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e1ebef"/><stop offset=".48" stop-color="#98afbb"/><stop offset="1" stop-color="#596f7d"/></linearGradient></defs>
    <g transform="translate(155 50) rotate(-15)">
      <path d="M-15-9 50-43 62-43 42-9 83-7 106-25 116-22 104-4 104 4 116 22 106 25 83 7 42 9 62 43 50 43-15 9Z" fill="url(#${id})" stroke="#3b5260" stroke-width="1"/>
      <path d="M-119 0-84-5-30-11 67-12 100-7 104 0 100 7 67 12-30 11-84 5Z" fill="url(#${id})" stroke="#405969" stroke-width="1"/>
      <path d="M-64 0Q-40-9-17-6L-6 0-17 6Q-40 9-64 0Z" fill="#224558" stroke="#a8d5e5" stroke-width="1"/>
      <path d="M63-7 89-17 98-15 92-7M63 7 89 17 98 15 92 7" fill="#d3dfe5" stroke="#405969" stroke-width="1"/>
      <path d="M46-35 53-39 58-39 55-32M46 35 53 39 58 39 55 32" fill="#e3aa64"/>
      <path d="M98-6h9m-9 12h9" stroke="#283c49" stroke-width="5"/>
    </g>
  </svg>`;
}
