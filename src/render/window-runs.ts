import type { Plane } from './showroom-cut';

// Centre lines through the opaque posts, in the GLB's axle coordinates.
// z = slope * y + offset. Only the glass follows these lines. Door skins
// still use their photographed contours below the waist.
type Run = [slope: number, offset: number];
const windowRuns: Record<string, { post: Run; quarter?: Run; leading?: Run }> = {
  nomad: { post: [-.046,.164] }, relay: { post: [0,.163], leading: [.114,-.868] },
  r35nismo: { post: [.32,.44] }, gallardo: { post: [-.355,.475] },
  f40: { post: [.19,.373] }, aventador: { post: [-.076,.429] },
  jesko: { post: [.35,-.0024] }, jeskoabsolut: { post: [.35,-.016] },
  senna: { post: [.195,.223] },
  nismogt3: { post: [.2,.505] },
  aero: { post: [-.108,.303], quarter: [-1.18,2.214] },
  huayra: { post: [-.13,.311] }, m570s: { post: [.137,.16] },
  m4: { post: [0,.633] }, m4clubsport: { post: [0,.633] },
  model3: { post: [.34,.08], quarter: [.15,1.083] },
  g6: { post: [.193,.059], quarter: [.058,1.086] },
  p7: { post: [.15,.178], quarter: [-.23,1.266] },
  mega: { post: [.098,-.163], quarter: [-.042,1.01], leading: [.43,-1.385] },
  morgangt3: { post: [.35,.67] },
  su7: { post: [.24,.148], quarter: [-.24,1.325] },
  su7ultra: { post: [.2,.082], quarter: [-.49,1.505] },
  a6l: { post: [.17,.107], quarter: [-.51,1.59] },
  a7: { post: [.25,.098], quarter: [-.82,1.77] },
  a3sport: { post: [.18,.166], quarter: [-.44,1.47] },
  tlxgt: { post: [.14,.173], quarter: [-.57,1.41] },
  amggtcc: { post: [0,.847] }, amggt: { post: [.18,.606] }, p911: { post: [.25,.382] },
  f458: { post: [.04,.273] }, p1: { post: [.19,.231] },
  gt3rs: { post: [.26,.376] }, gt3r: { post: [.26,.374] },
  z4gt3: { post: [.41,.577] }, mustanggt3: { post: [.28,.514] },
  huracan: { post: [-.26,.343] }, hevo2: { post: [-.4,.488] },
  rcfgt3: { post: [.24,.411] },
  z06gt3: { post: [-.2,.515] }, bentleygt3: { post: [.28,.526] },
  vantagegt3: { post: [.2,.517] },
  xkrgt3: { post: [.19,.507] }, c7gt3r: { post: [-.16,.714] },
  b6gt3: { post: [.26,.473] }, s13drift: { post: [.06,.563] },
  sl300: { post: [.19,.73] }, amgone: { post: [.29,.194] },
  cayman: { post: [.36,.314] },
  turbo930: { post: [.35,.372] }, dbs: { post: [-.27,.689] },
  centenario: { post: [.15,.092] }, veneno: { post: [.14,.089] },
  svj: { post: [.1,.111] },
};

// On these bodies the side pane extends above a wheel arch. Applying
// the door skin's wheel-clearance limit leaves a sliver on the chassis.
const extendedFront = new Set([
  'g6','f458','quartz','spire','huracan','f296','senna','hevo2',
  'jaguarsv','m720gt3',
  'scg003c','f488gt3',
]);

// No separate quarter light. Follow the outer edge of the side glass,
// including on the imported M4s whose panes overhang the door by 48 mm.
const singleLight = new Set([
  'pulse','m4gt3','m4gaha','r8','r8lms','anvil','clipper',
  'f296','fvision75','jaguarsv','fvision',
]);

export function paneCuts(id: string, rear: boolean, planes: Plane[], minZ: number, maxZ: number) {
  const runs = windowRuns[id];
  const start = rear ? runs?.post : runs?.leading;
  const end = rear ? runs?.quarter : runs?.post;
  const cut = planes.slice();
  if (start) cut[0] = [0,-start[0],1,-start[1]];
  else if (!rear && extendedFront.has(id)) cut[0] = [0,0,1,-minZ+.02];
  if (end) cut[1] = [0,end[0],-1,end[1]];
  else if (!rear && singleLight.has(id)) cut[1] = [0,0,-1,maxZ+.02];
  // The X6-style rear run steepens where the roof rolls into the hatch.
  if (id==='aero' && rear) cut.push([0,-1.58,-1,2.688]);
  return cut;
}
