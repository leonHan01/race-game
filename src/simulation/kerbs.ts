import type { Track } from './track';

export const hasKerbs = (track: Pick<Track, 'definition'>) => !!track.definition.grandstands || track.definition.id === 'monaco';

// The two coloured blocks per shader cycle share a 68 mm bevelled crest.
export function kerbHeight(offset: number, edge: number, phase: number) {
  const inset = edge - Math.abs(offset);
  if (inset <= 0 || inset >= .94) return 0;
  const bevel = Math.min(1, inset / .17, (.94 - inset) / .24);
  return bevel * (.056 + .012 * Math.cos(2 * Math.PI * phase));
}

// Both suspension models read the same strip and emit one pulse per block.
// A sample without speed is a height query only, including solver substeps.
export class Kerbs {
  readonly strikes = [0, 0];
  left = 0;
  right = 0;
  private readonly blocksPerMetre: number;
  private readonly edge: number;
  private readonly previous = Array<number>(6).fill(NaN);

  constructor(track: Pick<Track, 'roadWidth' | 'length' | 'closed'>) {
    this.blocksPerMetre = track.closed ? 2 * Math.round(track.length / 5) / track.length : .4;
    this.edge = track.roadWidth / 2;
  }

  reset() {
    this.previous.fill(NaN);
    this.left = this.right = 0;
  }

  decay(dt: number) {
    const fade = Math.exp(-dt * 24);
    this.left *= fade;
    this.right *= fade;
  }

  sample(i: number, arm: number, lane: number, distance: number, speed?: number) {
    const phase = distance * this.blocksPerMetre;
    const height = kerbHeight(lane, this.edge, phase);
    if (speed === undefined) return height;
    const block = Math.floor(phase + .5);
    if (height && block !== this.previous[i]) {
      const side = (arm || lane) < 0 ? 0 : 1;
      const power = Math.min(1, Math.abs(speed) / 32) * height / .068;
      if (power > .06) {
        this.strikes[side]++;
        if (side) this.right = Math.max(this.right, power);
        else this.left = Math.max(this.left, power);
      }
    }
    this.previous[i] = height ? block : NaN;
    return height;
  }
}
