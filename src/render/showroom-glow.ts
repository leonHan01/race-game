import * as THREE from 'three';

// Batch the local lens bloom and its reflection on the turntable. The body
// depth buffer hides the far side. No full-screen pass or shadow maps.
const vertexShader = `
  attribute vec2 corner;
  attribute vec4 tint;
  uniform float uFlash;
  uniform float uPower;
  attribute vec4 shape;
  varying vec2 local;
  varying vec3 lightColor;
  varying float brightness;
  varying float ground;

  void main() {
    vec4 source = modelMatrix * vec4(position,1.0);
    vec3 axis = normalize(modelMatrix[2].xyz) * shape.z;
    vec3 eye = normalize(cameraPosition - source.xyz);
    ground = step(0.0,shape.y);
    local = corner;
    lightColor = tint.rgb;
    brightness = uPower * shape.w * (1.0 - tint.a * uFlash);
    if (ground > 0.5) {
      // The floor stays horizontal even if the steering rig is turned.
      vec3 across = normalize(modelMatrix[0].xyz);
      source.xyz += axis * ((corner.y + 0.76) * shape.y) + across * (corner.x * shape.x);
      source.y = -0.005;
      gl_Position = projectionMatrix * viewMatrix * source;
    } else {
      float facing = dot(axis,eye);
      // Keep individual emitters readable when the camera approaches the lens.
      float nearFade = smoothstep(0.35, 2.3, distance(cameraPosition,source.xyz));
      brightness *= mix(0.28, 1.0, nearFade) * smoothstep(-0.14,0.76,facing)
        * (0.46 + 0.54 * pow(max(0.0,facing),6.0));
      vec4 center = viewMatrix * source;
      center.z += 0.036;
      center.xy += corner * vec2(shape.x,-shape.y);
      gl_Position = projectionMatrix * center;
    }
  }
`;

const fragmentShader = `
  varying vec2 local;
  varying vec3 lightColor;
  varying float brightness;
  varying float ground;
  void main() {
    float strength;
    if (ground > 0.5) {
      // A short bright reflection under the lens, then a wider, softer pool.
      float d = (local.y + 0.76) * 0.5;
      float x = local.x / (0.32 + 0.65 * max(0.0,d));
      float spread = exp(-2.9*x*x - 4.4*(d-0.22)*(d-0.22));
      float glint = exp(-23.0*local.x*local.x - 18.0*d*d);
      strength = (spread + 0.46*glint) * smoothstep(-0.12,0.04,d) * (1.0-smoothstep(0.53,0.88,d));
    } else {
      float r2 = dot(local,local);
      float shoulder = 0.58*exp(-34.0*r2) + 0.26*exp(-5.8*r2);
      strength = shoulder * (1.0 - 0.62*exp(-125.0*r2)) * (1.0-smoothstep(0.67,1.0,r2));
    }
    gl_FragColor = vec4(lightColor,brightness*strength);
    #include <colorspace_fragment>
  }
`;

export class LampGlow {
  private positions: number[] = [];
  private corners: number[] = [];
  private colors: number[] = [];
  private shapes: number[] = [];
  private indices: number[] = [];

  add(p: THREE.Vector3, color: THREE.Color, end: number, width: number, height: number, power: number, dimOnFlash = 0) {
    const first = this.positions.length/3;
    for (let i = 0; i < 4; i++) {
      this.positions.push(p.x,p.y,p.z);
      this.corners.push(i%2 ? 1 : -1, i<2 ? -1 : 1);
      this.colors.push(color.r,color.g,color.b,dimOnFlash);
      this.shapes.push(width,height,end,power);
    }
    this.indices.push(first,first+1,first+2,first+2,first+1,first+3);
  }

  mount(parent: THREE.Object3D, name: string, flash = new THREE.Uniform(0)) {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(this.indices);
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('corner',new THREE.Float32BufferAttribute(this.corners,2));
    geometry.setAttribute('tint',new THREE.Float32BufferAttribute(this.colors,4));
    geometry.setAttribute('shape',new THREE.Float32BufferAttribute(this.shapes,4));
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, uniforms: { uFlash: flash, uPower: new THREE.Uniform(1) },
      transparent: true, depthWrite: false, toneMapped: false,
      side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending,
    });
    const effect = new THREE.Mesh(geometry,material);
    effect.name = name;
    effect.visible = false;
    effect.frustumCulled = false; // Shader expands the emitter points into quads.
    effect.renderOrder = 2;
    parent.add(effect);
    return effect;
  }
}
