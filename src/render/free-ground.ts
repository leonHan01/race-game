import { trailDistance } from '../simulation/free-roam';
export { trailDistance } from '../simulation/free-roam';
import { marshMud, marshOffset } from '../simulation/mud-flats';
import { inClimbPark, climbTrails } from '../simulation/climb-trails';
import { Color, MathUtils, type PlaneGeometry, type Vector2 } from 'three';
import type { StageDefinition } from '../content/stages';
import { bankDistance, trailOffset } from '../simulation/mountain';

const { smoothstep } = MathUtils;
/** Shared by terrain vertices and tyre contacts. Only the lit mesh needs the exposure boost. */
export function freeGroundSampler(stage: StageDefinition) {
  const { theme } = stage;
  const landscape = stage.scenery?.landscape;
  const grass = new Color(theme.ground), stone = new Color(theme.rock);
  const road = new Color(theme.road), sand = new Color(theme.shoulder);
  const shingle = new Color('#837765'), wet = new Color('#464e47'), snow = new Color('#f1f0e5');
  return (x: number, y: number, z: number, tint: Color, lit = false, saturation?: number, offsets?: Vector2) => {
    const patch = Math.sin(x / 29 + z / 37) * Math.cos(z / 68 - x / 91);
    const light = lit ? 1 + patch * .17 : 1;
    if (stage.flight) {
      tint.copy(sand).lerp(grass, smoothstep(y, 0, 22)).lerp(stone, smoothstep(y, 70, 175));
      if (y > 175) tint.lerp(snow, smoothstep(y, 175, 230));
      tint.multiplyScalar(light);
      return 'AIR';
    }
    if (stage.offroad === 'mud') {
      const mud = saturation ?? marshMud(x, z), distance = Math.abs(marshOffset(x, z));
      tint.copy(grass).lerp(sand, 1 - smoothstep(distance, 7, 13))
        .lerp(road, 1 - smoothstep(distance, 4, 7))
        .lerp(stone, smoothstep(mud, 0, .95)).multiplyScalar(light);
      if (lit) tint.multiplyScalar(1.65);
      return mud > .15 ? 'MUD' : distance < 10 ? 'CLAY' : 'GRASS';
    }
    if (stage.id === 'granite-pass') {
      const distance = trailOffset(x, z);
      const bank = bankDistance(x, z);
      const snowCover = smoothstep(y + 8 * patch, 143, 166);
      tint.copy(grass).lerp(stone, smoothstep(y + 16 * patch, 50, 125))
        .lerp(snow, snowCover)
        .lerp(sand, 1 - smoothstep(distance, 4, 9))
        .lerp(road, 1 - smoothstep(distance, 2, 5))
        .lerp(shingle, 1 - smoothstep(bank, 1, 5 + patch))
        .lerp(wet, 1 - smoothstep(bank, -1, 1.6));
      if (inClimbPark(x,z) && z <= 0 && z >= -72) {
        const lane = climbTrails.findIndex(t => Math.abs(t.x-x) <= 6);
        if (lane >= 0) {
          const grit = Math.sin(x*2+z*.8)*.09;
          tint.set(['#97816a','#783d25','#787877'][lane]).multiplyScalar(1+grit);
          if (lane===1 && Math.abs(x-48)===3) tint.multiplyScalar(.67);
        } else tint.copy(stone);
      }
      if (lit) tint.multiplyScalar(1.65 * light);
      if (bank < 3) return 'GRAVEL';
      if (distance < 6.5) return 'TRAIL';
      if (snowCover > .5) return 'SNOW';
      return y + 16 * patch > 87.5 ? 'GRAVEL' : 'GRASS';
    }
    const distance = trailDistance(x, z, offsets);
    tint.copy(grass).lerp(stone, smoothstep(y + 4 * patch, 2, 16));
    if (lit && landscape) tint.multiplyScalar(1.6);
    tint.lerp(road, 1 - smoothstep(distance, 8, 16)).multiplyScalar(light);
    if (distance < 12) return 'GRAVEL';
    if (landscape === 'desert') return 'SAND';
    if (landscape === 'wasteland') return 'LOOSE DIRT';
    return y + 4 * patch > 9 ? 'GRAVEL' : 'GRASS';
  };
}

// Use the same central differences on both sides of every recycled tile.
// Only the outer ring needs new samples. Round to the resident buffer's
// precision so a neighbour produces bit-identical lighting at the seam.
export function shadeFreeTile(geometry: PlaneGeometry, x0: number, z0: number,
  heightAt: (x: number, z: number) => number, granite: boolean) {
  const { widthSegments: cells, width } = geometry.parameters;
  const { position, normal, color, trail } = geometry.attributes;
  const step = width / cells, stride = cells + 1;
  const stone = new Color(.43, .5, .59);
  const tint = new Color();
  for (let j = 0, n = 0; j <= cells; j++) for (let i = 0; i <= cells; i++, n++) {
    const x = x0 + i * step, z = z0 + j * step, h = position.getY(n);
    const w = i ? position.getY(n - 1) : Math.fround(heightAt(x - step, z));
    const e = i < cells ? position.getY(n + 1) : Math.fround(heightAt(x + step, z));
    const s = j ? position.getY(n - stride) : Math.fround(heightAt(x, z - step));
    const t = j < cells ? position.getY(n + stride) : Math.fround(heightAt(x, z + step));
    const dx = (w - e) / (2 * step), dz = (s - t) / (2 * step);
    const slope = dx * dx + dz * dz;
    const up = 1 / Math.sqrt(1 + slope);
    normal.setXYZ(n, dx * up, up, dz * up);
    if (!granite) continue;
    const bare = MathUtils.smoothstep(slope, .26, 1.65) * (1 - trail.getZ(n));
    const hollow = MathUtils.clamp((w + e + s + t - 4 * h) * .046, -.14, .37);
    tint.fromBufferAttribute(color, n).lerp(stone, bare * .9).multiplyScalar(1 - hollow);
    color.setXYZ(n, tint.r, tint.g, tint.b);
  }
  normal.needsUpdate = true;
}
