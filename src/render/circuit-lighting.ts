import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { MapProps } from './map-props';
import { SceneryGroup } from './scenery-chunks';
import { mergeVehicleGeometry, tintGeometry } from './vehicle-geometry';

const HEIGHT = 18;
const cool = '#d9edff';

// Local +X points across the track. The light bank tilts down toward the apex.
function towerGeometry() {
  const parts = [
    tintGeometry(new THREE.CylinderGeometry(.115, .235, HEIGHT + 2, 7).translate(0, HEIGHT / 2 - 1, 0), '#8090a2'),
    tintGeometry(new THREE.BoxGeometry(.86, 2.6, .86).translate(0, -.44, 0), '#acb2b4'),
    tintGeometry(new THREE.BoxGeometry(.76, .22, 3.8).translate(.31, HEIGHT, 0), '#798b97'),
    tintGeometry(new THREE.BoxGeometry(.38, 2.24, 5.45).rotateZ(-.68).translate(.86, HEIGHT, 0), '#36475a'),
  ];
  for (const side of [-1, 1]) {
    parts.push(tintGeometry(new THREE.BoxGeometry(.14, 2.8, .14).rotateX(side * .78)
      .translate(0, HEIGHT - 1, side), '#75858e'));
  }
  return mergeVehicleGeometry(parts, 'solid');
}

// Reuse the tilted front of the mast housing for the six lamps at sunset.
// They remain readable without halos or point lights on low quality.
function duskPanels(material: THREE.MeshLambertMaterial, level: THREE.IUniform<number>) {
  material.onBeforeCompile = shader => {
    shader.uniforms.bankLevel = level;
    shader.vertexShader = 'varying vec2 panel;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec2 local = mat2(cos(.68), sin(.68), -sin(.68), cos(.68)) * (position.xy - vec2(.86, 18.));
      panel = vec2(position.z, local.y);
      if (local.x < .18 || normal.x < .7 || normal.y > -.54) panel.y = 9.;`);
    shader.fragmentShader = 'uniform float bankLevel; varying vec2 panel;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      vec2 cell = vec2(abs(panel.x - 1.78 * round(panel.x / 1.78)), abs(abs(panel.y) - .5));
      float lamps = (1. - smoothstep(.72, .83, cell.x)) * (1. - smoothstep(.38, .46, cell.y));
      outgoingLight += vec3(2.48, 2.87, 3.25) * lamps * bankLevel;
      #include <opaque_fragment>`);
  };
}

// A small, depth-tested optical halo per bank, with no full-screen bloom pass.
function halos(count: number, level: THREE.IUniform<number>) {
  const material = new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  });
  material.userData.drawDistance = 460;
  material.onBeforeCompile = shader => {
    shader.uniforms.bankLevel = level;
    shader.vertexShader = 'varying vec2 lens; varying float fade;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      lens = uv * 2. - 1.;
      fade = 1. - smoothstep(170., 450., -mvPosition.z);
      mvPosition.xy += position.xy;
      gl_Position = projectionMatrix * mvPosition;
    `);
    shader.fragmentShader = 'uniform float bankLevel; varying vec2 lens; varying float fade;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float r = dot(lens, lens);
      float flare = .29 * exp(-5. * r) + .54 * exp(-36. * r);
      flare += .17 * exp(-abs(lens.y) * 55. - 3. * lens.x * lens.x);
      gl_FragColor = vec4(.62, .82, 1., bankLevel * flare * fade * (1. - smoothstep(.6, 1., r)));
    `);
  };
  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(15, 11), material, count);
  glow.name = 'floodlight-halos';
  return glow;
}

export class CircuitLighting {
  readonly night = { value: 0 };
  readonly fixtures = new MapProps();
  readonly spacing: number;
  private readonly lit = new SceneryGroup();
  private readonly masts: THREE.Vector3[] = [];
  private readonly clearings = new Set<number>();
  private readonly lights = [new THREE.PointLight(cool, 0, 55), new THREE.PointLight(cool, 0, 55)];
  private readonly glow: ReturnType<typeof halos>;
  private readonly bankLevel = { value: 1 };

  constructor(scene: THREE.Object3D, track: Track) {
    // A whole number of left/right pairs keeps pole positions and pool
    // centres continuous at the timing line, including on the short circuit.
    const count = 2 * Math.round(track.length / 80);
    this.spacing = track.length / count;
    const towers = new THREE.InstancedMesh(towerGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), count);
    if (track.definition.id === 'bahrain') duskPanels(towers.material, this.bankLevel);
    towers.name = 'circuit-floodlights';
    this.glow = halos(count, this.bankLevel);
    const pose = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const d = (i + .5) * this.spacing, side = i % 2 ? 1 : -1;
      const p = track.position(d, side * (track.boundaryEdge + 2.35));
      const yaw = track.headingAt(d) + (side > 0 ? Math.PI : 0) + side * .24;
      pose.makeRotationY(yaw).setPosition(p.x, p.y, p.z);
      towers.setMatrixAt(i, pose);
      this.fixtures.at(p.x, p.y, p.z, yaw);
      for (const row of [-.5, .5]) for (const z of [-1.78, 0, 1.78]) {
        this.fixtures.add('light', cool, 1.06 + .63 * row, HEIGHT - .16 + .78 * row, z, .16, .89, 1.62, -.68);
      }
      const lamp = new THREE.Vector3(1.55, HEIGHT - .45, 0).applyMatrix4(pose);
      this.masts.push(lamp);
      this.glow.setMatrixAt(i, pose.makeTranslation(lamp.x, lamp.y, lamp.z));
      for (let x = Math.floor((p.x - 4) / 6); x <= Math.floor((p.x + 4) / 6); x++) {
        for (let z = Math.floor((p.z - 4) / 6); z <= Math.floor((p.z + 4) / 6); z++) this.clearings.add(x * 65536 + z);
      }
    }
    this.lit.name = 'night-race-lighting';
    // At dusk the banks warm up before the full night lighting rig is needed.
    (track.definition.id === 'bahrain' ? scene : this.lit).add(this.glow);
    this.lit.add(...this.lights);
    scene.add(towers, this.lit);
    this.configure(false, false);
  }

  reserved(x: number, z: number) {
    return this.clearings.has(Math.floor(x / 6) * 65536 + Math.floor(z / 6));
  }

  addNightMesh(mesh: THREE.InstancedMesh) {
    this.lit.add(mesh);
  }

  // Spill from each open bay is baked into a feathered patch on the apron.
  pitWash(x: number, y: number, doors: number[]) {
    const patch = new THREE.PlaneGeometry(4.95, 7.9, 6, 8).rotateX(-Math.PI / 2);
    const positions = patch.getAttribute('position');
    const colors: number[] = [];
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getX(i) / 2.475, v = positions.getZ(i) / 3.95;
      colors.push(1, .84, .62, .35 * (1 - u*u) * (1 + .8*u) * (1 - v*v));
    }
    patch.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    const wash = new THREE.InstancedMesh(patch, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }), doors.length);
    wash.name = 'pit-apron-light';
    const pose = new THREE.Matrix4();
    doors.forEach((z, i) => wash.setMatrixAt(i, pose.makeTranslation(x, y, z)));
    this.lit.add(wash);
  }

  // Build once after the pit lane and the spectator roofs have registered
  // their fixtures. The parent remains switchable after spatial batching.
  finish() {
    this.fixtures.build(this.lit, 'stadium');
  }

  configure(night: boolean, low: boolean) {
    this.bankLevel.value = night ? 1 : 0;
    this.night.value = night ? 1 : 0;
    this.lit.visible = night;
    this.glow.material.visible = !low;
    for (const light of this.lights) light.visible = night && !low;
  }

  dusk(seconds: number, reduced: boolean) {
    if (!this.night.value) this.bankLevel.value = reduced ? .88 : .12 + .86 * THREE.MathUtils.smoothstep(seconds, 0, 24);
  }

  // Only two nearby lamps contribute dynamic reflections to moving cars.
  // Each side fades out before its light is recycled at the next mast.
  follow(distance: number) {
    if (!this.lights[0].visible) return;
    const d = distance / this.spacing - .5;
    for (let i = 0; i < 2; i++) {
      const nearest = 2 * Math.round((d - i) / 2) + i;
      const n = this.masts.length;
      const light = this.lights[i];
      light.position.copy(this.masts[((nearest % n) + n) % n]);
      light.intensity = 520 * (1 - THREE.MathUtils.smoothstep(Math.abs(d - nearest), .25, 1));
    }
  }

  // Use the road's unwrapped metre coordinates. Rain stretches the reflected
  // lamps down the wet surface, while the painted kerbs retain their colour.
  pavement(material: THREE.MeshStandardMaterial) {
    const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + '-floodlights';
    material.onBeforeCompile = (shader, renderer) => {
      previous.call(material, shader, renderer);
      shader.uniforms.raceNight = this.night;
      shader.uniforms.lampSpacing = { value: this.spacing };
      shader.fragmentShader = 'uniform float raceNight, lampSpacing;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (raceNight > .5) {
          vec2 across = metres.x / halfRoad + vec2(.47, -.47);
          vec2 along = fract(metres.y / (2. * lampSpacing) + vec2(.25, -.25)) - .5;
          vec2 pools = exp(-along * along * 22. - across * across * .53);
          vec3 ice = vec3(.77,.89,1.);
          totalEmissiveRadiance += diffuseColor.rgb * ice * (.36 + 1.16 * (pools.x + pools.y));
          if (roughness < .4) {
            vec2 streak = abs(metres.x + vec2(.79,-.79) * halfRoad + .66 * drift + .34 * chips);
            vec2 wet = exp(-streak * 1.85 - along * along * 12.);
            totalEmissiveRadiance += ice * (.31 + .25 * aggregate) * (wet.x + wet.y);
          }
        }`);
    };
  }
}
