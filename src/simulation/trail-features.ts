import type { Track } from './track';

export interface Stone {
  x: number; d: number; width: number; length: number; height: number;
}
export interface Root {
  start: number; end: number; offset: number; slope: number; bend: number; height: number;
}
export interface Hollow {
  x: number; width: number; length: number; depth: number;
}
export type TrailFeature = { distance: number } & (
  | { kind: 'rocks'; stones: Stone[] }
  | { kind: 'roots'; roots: Root[] }
  | { kind: 'pit'; pit: Hollow }
);

// One feature fits between two adjacent 2 m road cross-sections. Coordinates
// are lateral metres and metres along the trail from the section midpoint.
export function rootLine(root: Root, t: number) {
  return root.offset + root.slope * t + root.bend * Math.sin(t * Math.PI * 2);
}
export function rootHeight(root: Root, t: number) {
  return root.height * Math.min(1, (1 - t) * 4) * (1 - .48 * t);
}

export function pitHeight(pit: Hollow, radius: number) {
  if (radius >= 1.25) return 0;
  if (radius > .85) return pit.depth * .24 * (1.25 - radius) / .4;
  const t = Math.max(0, (radius - .32) / .53);
  return pit.depth * (1.24 * t * t * (3 - 2 * t) - 1);
}

export class TrailFeatures {
  readonly sections: TrailFeature[] = [];
  private readonly rows: (TrailFeature | undefined)[];

  constructor(track: Track) {
    this.rows = new Array(Math.ceil(track.length / 2));
    const { id, trailRoughness = 1, jumps = [] } = track.definition;
    const half = track.roadWidth / 2;
    let seed = 17;
    for (const ch of id) seed = Math.imul(seed, 31) + ch.charCodeAt(0);
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const sector = track.sectorLength;
    const forest = id === 'fir-trail' || id === 'frost-trail';
    const rocky = id === 'mesa-trail' || id === 'dune-trail';
    const scale = .55 + .45 * trailRoughness;
    for (let distance = 43; distance < track.length - 40; distance += 2 * Math.round((4 + random() * 5) / scale)) {
      if (Math.abs(distance - Math.round(distance / sector) * sector) < 10
        || jumps.some(j => distance > j.distance - j.approach - 20 && distance < j.distance + j.landing + 26)) continue;
      const side = random() < .5 ? -1 : 1;
      const kind = random();
      let section: TrailFeature;
      if (kind < (forest ? .46 : rocky ? .12 : .29)) {
        const main = {
          start: side * half, end: side * half * (.32 - .66 * random()),
          offset: random() * .42 - .21, slope: random() * .58 - .29,
          bend: (random() < .5 ? -1 : 1) * (.06 + random() * .11), height: scale * (.08 + .045 * random()),
        };
        const fork = .2 + .27 * random();
        const branch = {
          start: main.start + (main.end - main.start) * fork, end: main.end + side * .18,
          offset: rootLine(main, fork), slope: main.bend > 0 ? -.42 : .42,
          bend: -main.bend * .45, height: main.height * .63,
        };
        section = { kind: 'roots', distance, roots: [main, branch] };
      } else if (kind < (rocky ? .7 : forest ? .75 : .57)) {
        const x = side * random() * (half - 1.05);
        const stones: Stone[] = [];
        const count = 5 + Math.floor(random() * 5);
        for (let i = 0; i < count; i++) {
          const size = i ? .065 + random() * .14 : .28 + .12 * random();
          stones.push({ x: x + (i ? random() * 1.6 - .8 : 0), d: i ? random() * 1.42 - .71 : 0,
            width: size, length: size * (.76 + random() * .47), height: scale * size * (.29 + random() * .14) });
        }
        section = { kind: 'rocks', distance, stones };
      } else {
        section = { kind: 'pit', distance, pit: {
          x: side * random() * (half - 1.15), width: .46 + random() * .39,
          length: .48 + random() * .26, depth: scale * (.085 + random() * .065),
        } };
      }
      this.sections.push(section);
      this.rows[Math.floor(distance / 2)] = section;
    }
  }

  /** Look up only the rows in the rider's takeoff window. Airborne bikes hold their lane. */
  obstacleBetween(x: number, start: number, end: number) {
    for (let row = Math.floor(start / 2); row <= Math.floor(end / 2); row++) {
      const section = this.rows[row];
      if (!section || section.distance < start || section.distance > end) continue;
      if (section.kind === 'pit') {
        if (Math.abs(x - section.pit.x) < 1.25 * section.pit.width) return section;
      } else if (section.kind === 'rocks') {
        for (const stone of section.stones) if (Math.abs(x - stone.x) < stone.width) return section;
      } else {
        for (const root of section.roots) {
          const t = (x - root.start) / (root.end - root.start);
          if (t >= 0 && t < 1) return section;
        }
      }
    }
  }

  // Direct row lookup for each wheel substep. Overlapping stones and roots
  // support the tyre on the highest point, without adding their heights.
  height(x: number, distance: number) {
    const section = this.rows[Math.floor(distance / 2)];
    if (!section) return 0;
    const d = distance - section.distance;
    let h = 0;
    if (section.kind === 'pit') {
      const p = section.pit;
      return pitHeight(p, Math.sqrt(((x - p.x) / p.width) ** 2 + (d / p.length) ** 2));
    }
    if (section.kind === 'rocks') {
      for (const s of section.stones) {
        const r2 = ((x - s.x) / s.width) ** 2 + ((d - s.d) / s.length) ** 2;
        if (r2 < 1) h = Math.max(h, s.height * Math.min(1, 1.2 * (1 - r2)));
      }
    } else {
      for (const root of section.roots) {
        const t = (x - root.start) / (root.end - root.start);
        if (t < 0 || t >= 1) continue;
        const radius = rootHeight(root, t);
        const dy = (d - rootLine(root, t)) / 1.45;
        if (Math.abs(dy) < radius) h = Math.max(h, Math.sqrt(radius * radius - dy * dy));
      }
    }
    return h;
  }
}
