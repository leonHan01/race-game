import { isSprayPattern, type SprayPattern } from './spray-patterns';
import { teamWraps, type TeamWrap } from './team-wraps';
import { EDITION_VEHICLES, FORMULA_VEHICLES, getVehicle, type VehicleId, type VehicleDefinition } from './vehicles';

type SharedId = `edition:${VehicleId}` | `team:${VehicleId}`;
export type PaintChoice = SprayPattern | SharedId;

export interface SharedWrap {
  id: SharedId;
  source: VehicleDefinition;
  label: string;
  team?: TeamWrap;
}

// Keep the donor separate from the selected chassis. Some car IDs (e.g.
// "ember") also name a spray, so a bare vehicle ID is never a saved wrap.
export const sharedWraps: SharedWrap[] = [
  ...[...EDITION_VEHICLES,...FORMULA_VEHICLES].map((source): SharedWrap => ({
    id: `edition:${source.id}`, source, label: source.name.split(' · ').slice(1).join(' · '),
  })),
  ...Object.entries(teamWraps).map(([key,team]): SharedWrap => {
    const source = getVehicle(key);
    return { id: `team:${source.id}`, source, label: team.name, team };
  }),
];

export const sharedById = new Map<string,SharedWrap>(sharedWraps.map(wrap => [wrap.id,wrap]));

export function isPaintChoice(value: unknown): value is PaintChoice {
  return isSprayPattern(value) || typeof value === 'string' && sharedById.has(value);
}
