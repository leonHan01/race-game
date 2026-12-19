// Coordinates lie on the same three-metre grid as the recycled mountain mesh.
export const climbTrails = [
  { name: '巨石阵', x: 30, color: '#ffb721' },
  { name: '红泥陡坡', x: 48, color: '#ff6035' },
  { name: '花岗岩壁', x: 66, color: '#44ecf3' },
] as const;
export const climbGates = [-6, -18, -30, -42, -54, -66];
export const gateHalfWidth = 4.5;
export const inClimbPark = (x: number, z: number) => x >= 12 && x <= 84 && z >= -108 && z <= 12;
const unit = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => unit(x) ** 2 * (3 - 2 * unit(x));

export function climbGround(x: number, z: number, natural: number) {
  const d = -z;
  const weight = ease((d+12)/12) * ease((108-d)/36) * ease((x-12)/12) * ease((84-x)/12);
  // Blend adjacent shoulders continuously. The steep face and the mud chute
  // reach neighbouring plateaux so neither outer lane needs a vertical seam.
  const stones = 3.5*unit((d-9)/45);
  const mud = 6*unit((d-9)/18) + 14*unit((d-27)/18) + 2*unit((d-45)/12);
  const wall = 3*unit((d-9)/15) + 12.6*unit((d-24)/12) + 6*unit((d-39)/9);
  const ridge = stones + (mud-stones)*ease((x-33)/12) + (wall-mud)*ease((x-51)/12);
  const rut = Math.cos(x*1.03 + z*.28)*Math.sin(z*.59)*.12*ease((d-6)/6);
  return natural + weight * (.32+ridge+rut-natural);
}

export function mudDepth(x: number, z: number) {
  if (Math.abs(x-48)>6 || z > -8 || z < -60) return 0;
  return ease((6-Math.abs(x-48))/2)*ease((-z-8)/10)*ease((60+z)/10);
}

export const climbPosts = climbTrails.flatMap(trail => climbGates.flatMap(z =>
  [-1,1].map(side => ({ x: trail.x + side*gateHalfWidth, z, side, color: trail.color }))));
