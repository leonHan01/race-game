import * as THREE from 'three';
import type { Track } from '../simulation/track';
import { PassParts } from './gunma-parts';

type Crossing = 'vault' | 'viaduct';
const steel = '#575a58', rim = '#91948f';

// The original Blender sections measure 7.5 m to the shoulder. Fit each
// end of a pipe or joint to its own road station, including vertical grade.
export function crossingDetails(track: Track, centre: number, kind: Crossing) {
  const b = new PassParts();
  for (const side of [-1,1]) {
    const x = (n: number) => n * side;
    if (kind === 'vault') {
      for (let d = -36; d < 36; d += 6) {
        b.box(x(8.53),.12,d+3,.69,.36,5.96,'#716f68');
        b.box(x(8.27),.31,d+3,.12,.035,5.94,'#a8a39a');
        b.box(x(8.55),2.76,d+3,.18,.15,6,steel);
        for (const h of [2.95,3.09]) {
          b.wire(new THREE.Vector3(x(8.53),h,d),new THREE.Vector3(x(8.53),h,d+6),.061,rim);
        }
        for (const dz of [1.5,4.5]) {
          b.box(x(8.66),2.91,d+dz,.48,.54,.075,steel);
          b.box(x(8.42),2.97,d+dz,.06,.4,.082,rim);
        }
        if ((d + 36) % 24 === 0) {
          b.box(x(8.62),1.38,d+2.7,.52,1.3,.96,'#343635');
          b.box(x(8.334),1.38,d+2.7,.089,1.18,.86,'#a12e22');
          b.box(x(8.28),1.59,d+2.7,.032,.34,.45,'#d7d5c3');
          b.box(x(8.255),1.6,d+2.7,.04,.22,.14,'#96372c');
          b.box(x(8.27),1.21,d+2.44,.05,.17,.04,steel);
        }
      }
      for (const end of [-1,1]) {
        b.box(x(10.46),3.19,end*38.08,.23,5.7,.22,steel);
        for (const h of [.65,2.59,4.71]) b.box(x(10.46),h,end*38.12,.32,.12,.27,rim);
        b.box(x(9.87),4.57,end*38.005,1.03,.96,.09,'#383d3e');
        b.cylinder(x(9.87),4.62,end*38.15,.21,.46,'#bd532b');
      }
    } else {
      for (let d = -21; d <= 21; d += 7) {
        // Recessed reflector panel and bolted base on every bridge post.
        b.box(x(7.548),.93,d,.041,.51,.51,'#535451');
        b.box(x(7.525),.93,d,.012,.38,.36,'#ded8c8');
        b.box(x(7.516),.93,d,.009,.19,.27,side > 0 ? '#dd8023' : '#ffedbf');
        b.box(x(7.9),.44,d,.72,.13,.92,steel);
        if (d < 21) {
          b.box(x(8.25),-.5,d+3.5,.2,.29,7,'#6a655d');
          b.box(x(8.19),-.96,d+3.5,.16,.11,7,steel);
        }
        if (Math.abs(d) === 21) {
          const end = Math.sign(d);
          b.box(x(7.88),.91,d+end*.407,.53,.68,.075,'#493927');
          for (const dx of [-.19,.19]) for (const h of [.66,1.16]) {
            b.box(x(7.88+dx),h,d+end*.454,.051,.051,.036,'#b6a67e');
          }
        } else {
          b.cylinder(x(8.25),-1.12,d,.113,1.69,steel);
          b.cylinder(x(8.25),-1.84,d,.143,.083,rim);
        }
      }
    }
  }
  const g = b.geometry(), { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const p = track.position(centre + position.getZ(i), position.getX(i) * track.shoulderEdge / 7.5);
    position.setXYZ(i,p.x,p.y+position.getY(i),p.z);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g,new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'gunma-' + kind + '-hardware';
  return mesh;
}

// Use the undeformed transverse, longitudinal and height coordinates for
// joints, mineral runoff and the light pools. The liner and road share the
// six-metre spacing of the lamp housings in blender-pass.py.
export function crossingFinish(shader: THREE.WebGLProgramParametersWithUniforms, kind: Crossing, brick: boolean) {
  shader.vertexShader = 'attribute vec3 sectionMetres; varying vec3 civil;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\ncivil = sectionMetres;');
  const tunnel = kind === 'vault';
  shader.fragmentShader = 'varying vec3 civil;\n' + shader.fragmentShader.replace(
    '#include <opaque_fragment>', `
    float across = abs(civil.x), along = abs(civil.y);
    float elevation = civil.z;
    float activeStone = ${tunnel ? 'step(across,11.45) * step(elevation,12.94)' : '1.'};
    float fixture = ${tunnel ? 'step(1.9,vColor.r)' : 'step(.52,vColor.r) * (1. - step(.12,vColor.b))'};
    ${tunnel ? `
    float inside = 1. - smoothstep(30.,37.6,along);
    float lightGap = abs(fract(civil.y / 6. + .5) - .5) * 6.;
    float wallLight = 1. / (1. + .66 * lightGap * lightGap + .39 * pow(abs(elevation-3.63),2.));
    float liner = activeStone * inside * step(7.65,across);
    outgoingLight += liner * vec3(.44,.245,.093) * wallLight * (.52 + diffuseColor.rgb);
    outgoingLight += vec3(1.56,.78,.26) * fixture;
    ` : `
    float towards = abs(dot(normal, normalize(vViewPosition)));
    outgoingLight += fixture * vec3(.49,.21,.026) * pow(towards,4.);
    `}
    if (!lightweight) {
      float face = ${tunnel ? 'smoothstep(35.,37.,along)' : '0.'};
      float run = mix(civil.y, civil.x, face);
      float widthAA = max(.001, fwidth(run));
      float heightAA = max(.001, fwidth(elevation));
      vec2 tile = vec2(run,elevation) / ${brick ? 'vec2(.245,.086)' : 'vec2(1.29,.56)'};
      tile.x += .5 * mod(floor(tile.y),2.);
      vec2 dist = abs(fract(tile+.5)-.5);
      vec2 blur = vec2(widthAA,heightAA) / ${brick ? 'vec2(.245,.086)' : 'vec2(1.29,.56)'};
      vec2 mortar = (1. - smoothstep(vec2(.006), vec2(.029) + blur, dist)) *
                    (1. - smoothstep(vec2(.09),vec2(.42),blur));
      float joint = max(mortar.x,mortar.y);
      float coarse = texture2D(weather, vec2(run*.053,elevation*.007)).r;
      float rainLine = texture2D(weather,vec2(run*.13 + coarse*.02,elevation*.008)).r;
      float stain = smoothstep(.43,.76,.64*rainLine + .36*coarse);
      float damp = 1. - smoothstep(-.68,1.8,elevation - .97*stain);
      float masonry = activeStone * (1. - fixture) * ${tunnel ? '1.' : '(1. - smoothstep(.38,.64,elevation))'};
      vec3 finish = mix(vec3(1.),vec3(.64,.72,.61), .8*damp+.19*stain);
      finish *= (1. - .32*joint) * (1. - .34*stain);
      ${brick ? `
        float firing = mix(fract(dot(floor(tile),vec2(.381,.715))),.5,smoothstep(.12,.59,max(blur.x,blur.y)));
        finish *= mix(vec3(1.),vec3(1.07,.62,.48) * (.78+.37*firing),1. - joint);
      ` : ''}
      outgoingLight *= mix(vec3(1.),finish,masonry);
    }
    #include <opaque_fragment>`);
}
