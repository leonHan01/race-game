import * as THREE from 'three';
import { headlightColors, type HeadlightColor } from '../content/headlight-colors';
import { roadSpec, type VehicleDefinition } from '../content/vehicles';
import { auxiliaryLens, mapLampProfiles } from './lamp-profile';
import { applyDiffuser, emitters, stopIntensity } from './vehicle-lamps';
import { LampGlow } from './showroom-glow';

type Lens = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
const amber = new THREE.Color('#ff780a');
const red = new THREE.Color('#ff2032');
const white = new THREE.Color('#d2e9ff');

function bicycleLights(root: THREE.Group) {
  const housing = new THREE.MeshStandardMaterial({ color: '#19232b' });
  const indicator = new THREE.MeshStandardMaterial({ color: '#4b2006', emissive: amber, roughness: .19 });
  const lens = new THREE.SphereGeometry(1,12,8);
  mapLampProfiles(lens);
  applyDiffuser(indicator, 'amber');
  const mounts = [-1,1].map(end => {
    const front = end < 0;
    const parent = root.getObjectByName(front ? 'Fork' : 'Frame')!;
    const unit = new THREE.Mesh(new THREE.BoxGeometry(.185,.046,.052),housing);
    if (front) unit.position.set(0,.067,-.058);
    else unit.position.set(0,.841,.322);
    parent.add(unit);
    const color = front ? white : red;
    const bulb = new THREE.Mesh(lens,
      new THREE.MeshStandardMaterial({ color: front ? '#36404c' : '#72121b', emissive: color, roughness: .19 }));
    applyDiffuser(bulb.material, front ? 'head' : 'brake');
    bulb.scale.set(.047,.018,.012);
    bulb.position.z = end*.026;
    const signals = new THREE.Group();
    signals.name = 'showroom-indicators';
    const light = new LampGlow(), blink = new LampGlow();
    light.add(bulb.position,color,end,.22,-.155,.56);
    light.add(bulb.position,color,end,.66,front ? 1.12 : .67,.29);
    for (const side of [-1,1]) {
      const lamp = new THREE.Mesh(lens,indicator);
      lamp.scale.set(.018,.016,.012);
      lamp.position.set(side*.072,0,end*.026);
      signals.add(lamp);
      blink.add(lamp.position,amber,end,.16,-.12,.72);
      blink.add(lamp.position,amber,end,.34,.62,.24);
    }
    unit.add(bulb,signals);
    return {bulb, glow: light.mount(unit,'cycle-glow'), pulse: blink.mount(unit,'cycle-flash')};
  });
  return (on: boolean, flash: boolean) => {
    indicator.emissiveIntensity = flash ? 2.8 : 0;
    for (const {bulb,glow,pulse} of mounts) {
      bulb.material.emissiveIntensity = on ? 3.5 : 0;
      glow.visible = on;
      pulse.visible = flash;
    }
  };
}

// Switch the light behind the original lens. Both colours pass through the
// same flutes and specular highlights, including while the doors are moving.
function wireLens(material: THREE.MeshStandardMaterial, flash: THREE.Uniform<number>, brake: boolean) {
  applyDiffuser(material, brake ? 'brake' : material.name === 'Amber' ? 'amber' : 'head');
  const diffuse = material.onBeforeCompile;
  material.onBeforeCompile = function(shader,renderer) {
    diffuse.call(this,shader,renderer);
    shader.uniforms.uFlash = flash;
    shader.vertexShader = 'attribute float indicatorWeight; varying float vIndicator;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIndicator = indicatorWeight;');
    shader.fragmentShader = 'uniform float uFlash; varying float vIndicator;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float turn = uFlash * smoothstep(0.16,0.85,abs(vIndicator));
        totalEmissiveRadiance = mix(totalEmissiveRadiance,vec3(2.9,0.39,0.006),turn);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.34,0.065,0.002),turn);
      `);
  };
  material.needsUpdate = true;
}

function isStop(lens: Lens) {
  return lens.material.name === 'Brake' || lens.name.endsWith('-brake');
}

// Use the outermost visible point of each short section of the lens. This
// follows rings and curved light bars without weighting densely meshed trims.
function optics(lenses: Lens[], vehicle: VehicleDefinition, flash: THREE.Uniform<number>) {
  const spec = roadSpec(vehicle) ?? vehicle.suspension;
  const bike = vehicle.mode === 'motorcycle';
  const signals = new LampGlow(), headlights = new LampGlow(), tail = new LampGlow();
  for (const {geometry} of lenses) {
    mapLampProfiles(geometry);
    const count = geometry.getAttribute('position').count;
    // Opposite signs leave a dark gap even on single triangles spanning both sides.
    geometry.setAttribute('indicatorWeight',new THREE.Int8BufferAttribute(new Int8Array(count),1,true));
  }
  for (const end of [-1,1]) {
    const front = end < 0;
    const depth = bike ? .72 : .62 * (front ? spec?.nose ?? 2.16 : spec?.tail ?? 2.12);
    const main = lenses.filter(lens => lens.material.name !== 'Amber' && isStop(lens) !== front);
    const markers = lenses.filter(lens => lens.material.name === 'Amber');
    // The dipped beam, coloured running light and auxiliary lamps need
    // separate haloes even when their guides share the same housing.
    const colors = new Map(main.map(lens => [lens, front ?
      white.clone().lerp(lens.material.emissive,.94) : red]));
    let width = 0, inner = Infinity;
    for (const {geometry} of main) {
      const pos = geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        if (pos.getZ(i)*end < depth) continue;
        width = Math.max(width,Math.abs(pos.getX(i)));
        inner = Math.min(inner,Math.abs(pos.getX(i)));
      }
    }
    const span = Math.min(width*.68, Math.max(.065,(width-inner)*.64),.285);
    // A real amber chamber that faces the viewer takes priority. A narrow
    // side marker alone still needs a forward-facing companion.
    const dedicated = markers.some(({geometry}) => {
      const {position,normal} = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        if (position.getZ(i)*end > depth && position.getX(i) > width*.56 && end*normal.getZ(i) > .65) return true;
      }
      return false;
    });
    for (const sign of [-1,1]) {
      const guide = new Map<number,THREE.Vector3>(), turn = new Map<number,THREE.Vector3>();
      const tints = new Map<number,THREE.Color>();
      const sample = (points: Map<number,THREE.Vector3>, p: THREE.Vector3, tint?: THREE.Color) => {
        // Quantise in both directions to cover tall pillar lights and roof pods.
        const cell = bike ? .065 : .105;
        const key = Math.floor(Math.abs(p.x)/cell) + 64*Math.floor(p.y/cell);
        const last = points.get(key);
        if (last && end*(p.z-last.z) <= 0) return;
        if (last) last.copy(p);
        else points.set(key,p.clone());
        if (tint) tints.set(key,tint);
      };
      const p = new THREE.Vector3();
      for (const lens of [...main,...markers]) {
        const marker = lens.material.name === 'Amber';
        const {position,indicatorWeight} = lens.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          p.fromBufferAttribute(position,i);
          const x = p.x*sign;
          if (x <= 0) continue;
          if (p.z*end < depth) {
            // Mirror repeaters are in the body light batch, outside the wings.
            if (front && p.z < 0 && x > .89 && (marker || vehicle.audi)) indicatorWeight.setX(i,sign);
            continue;
          }
          const weight = marker ? Number(x > width*.48) : dedicated ? 0 :
            THREE.MathUtils.smoothstep(x,width-span,width-span*.36);
          indicatorWeight.setX(i,sign*weight);
          if (!marker && x > width*.22) sample(guide,p,colors.get(lens));
          if (weight > .55) sample(turn,p);
        }
      }
      const normal = front ? headlights : tail;
      const scale = bike ? .65 : 1;
      const reflected = new THREE.Color(0);
      for (const [key,v] of guide) {
        // Suppress only the glare that would wash out a nearby amber emitter.
        let dim = 0;
        for (const t of turn.values()) {
          dim = Math.max(dim,1-THREE.MathUtils.smoothstep(v.distanceTo(t)/scale,.04,.205));
        }
        const color = tints.get(key)!;
        reflected.add(color);
        normal.add(v,color,end,.32*scale,-.21*scale,(front ? .58 : .41)/Math.sqrt(guide.size),dim);
      }
      for (const v of turn.values()) signals.add(v,amber,end,.29*scale,-.22*scale,.83/Math.sqrt(turn.size));
      const pool = (points: Map<number,THREE.Vector3>, layer: LampGlow, tint: THREE.Color, beam: boolean) => {
        if (!points.size) return;
        const source = new THREE.Vector3();
        for (const v of points.values()) source.add(v);
        source.divideScalar(points.size);
        layer.add(source,tint,end,(beam ? 1.08 : .77)*scale,beam ? 1.32 : .68,
          beam ? .26 : layer === signals ? .32 : .16);
      };
      pool(guide,normal,reflected.multiplyScalar(1/Math.max(1,guide.size)),front);
      pool(turn,signals,amber,false);
    }
  }
  const body = lenses[0].parent!;
  const effects = new THREE.Group();
  body.add(effects);
  return {
    front: headlights.mount(effects,'showroom-headlights',flash),
    rear: tail.mount(effects,'showroom-tail',flash),
    signals: signals.mount(effects,'showroom-indicators'),
  };
}

export function showroomLights(root: THREE.Group, vehicle: VehicleDefinition) {
  if (vehicle.mode === 'bicycle') return bicycleLights(root);
  const lenses: Lens[] = [];
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
    const role = node.material.name;
    if (emitters.has(role) || role === 'Brake' || role === 'Amber' ||
      /^(vehicle|motorcycle)-(light|brake)$/.test(node.name)) lenses.push(node);
  });
  if (!lenses.length) return;
  if ((vehicle.edition ?? vehicle.id) === 'kite') {
    const light = new THREE.MeshStandardMaterial({color: '#d1edff', emissive: '#badfff'});
    for (const side of [-1,1]) {
      const part = new THREE.Mesh(auxiliaryLens(.18,.026,.035).translate(side*.77,-.239,-2.54),light);
      lenses[0].parent!.add(part);
      lenses.push(part);
    }
  }

  const pulse = new THREE.Uniform(0);
  const glow = optics(lenses,vehicle,pulse);
  const bulbs = Array.from(new Set(lenses.map(lens => lens.material)),material => {
    const brake = lenses.some(lens => lens.material === material && isStop(lens));
    const marker = material.name === 'Amber';
    wireLens(material,pulse,brake);
    const color = material.color.clone();
    // Keep the original colour of endurance lamps and edition-specific DRLs.
    const peak = Math.max(material.emissive.r,material.emissive.g,material.emissive.b,.01);
    if (!marker) material.emissive.multiplyScalar((brake ? .98 : 1)/peak);
    const intensity = brake || marker ? material.emissiveIntensity :
      material.name === 'Beam' ? 3.2 : material.name === 'Amber DRL' ? 1.75 : 2.25;
    const original = brake || marker ? undefined : material.emissive.clone();
    return {material,color,intensity,brake,original};
  });
  const frontTint = glow.front.geometry.getAttribute('tint');
  let originalTint: typeof frontTint | undefined;
  let applied: HeadlightColor | undefined;
  return (on: boolean, flash: boolean, braking: boolean, choice?: HeadlightColor) => {
    if (choice !== applied) {
      const tint = choice && new THREE.Color(headlightColors[choice].hex);
      for (const {material,original} of bulbs) {
        if (original) material.emissive.copy(tint ?? original);
      }
      // The glare and floor reflection share this buffer. Preserve its flash weights in W.
      originalTint ??= frontTint.clone();
      if (tint) {
        for (let i = 0; i < frontTint.count; i++) frontTint.setXYZ(i,tint.r,tint.g,tint.b);
      } else frontTint.array.set(originalTint.array);
      frontTint.needsUpdate = true;
      applied = choice;
    }
    pulse.value = flash ? 1 : 0;
    for (const {material,color,intensity,brake} of bulbs) {
      const stop = brake && braking;
      material.color.copy(color).multiplyScalar(stop || on ? .62 : brake ? .44 : .22);
      material.emissiveIntensity = stop ? stopIntensity : on ? intensity : 0;
    }
    glow.front.visible = on;
    glow.rear.visible = on || braking;
    glow.rear.material.uniforms.uPower.value = braking ? 1.45 : .52;
    glow.signals.visible = flash;
  };
}
