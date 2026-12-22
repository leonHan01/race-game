import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { Track } from '../src/simulation/track.ts';
import { buildDownhillRoad, hillsideHeight, uphillSide } from '../src/render/downhill-road.ts';
import { passSites, buildPass } from '../src/render/mountain-pass.ts';
import { buildPassStops } from '../src/render/gunma-stops.ts';
import { akagiPasture } from '../src/render/gunma-forest.ts';
import { usuiValley } from '../src/render/usui-scenery.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { disposeObject } from '../src/render/dispose.ts';

// Geometry fixtures only. No world, renderer, image loads or animation loop.
function shaderFor(material: THREE.Material) {
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

for (const id of ['akina','akagi','myogi','usui'] as const) {
  test(id + ' fittings clear the shoulder and the overhead lines sag between terminals', () => {
    const track = new Track(getStage(id)), sites = passSites(track);
    const root = new THREE.Group(), sky = new ScenicSky();
    const original = globalThis.document;
    const text: string[] = [];
    const ctx = new Proxy({ fillText: (s: string) => text.push(s) }, {
      get: (target,key) => key === 'fillText' ? target.fillText : () => {},
    });
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) } as unknown as Document;
    const mesh = (name: string) => root.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    try {
      const clearance = (x: number,z: number) => Math.abs(track.project(x,z).lane);
      const ground = (x: number,z: number) => {
        const f = track.project(x,z);
        return hillsideHeight(x,z,f.y,Math.abs(f.lane),Math.sign(f.lane)*uphillSide(f.rx,f.rz),25);
      };
      const bank = buildDownhillRoad(root,track,track.definition,ground,sites);
      const meadow = id === 'akagi' ? akagiPasture(track) : undefined;
      const valley = id === 'usui' ? usuiValley(track) : undefined;
      const occupied = (x: number,z: number) => sites.reserved(x,z) || valley?.reserved(x,z) || (meadow?.(x,z) ?? 0) > .52;
      const assets = buildPassStops(root,track,bank.height,clearance,occupied,()=>{})!;
      assert.equal(assets.sites.length,2);
      assert.ok(assets.poles.length >= 8 && assets.poles.length <= 18);
      for (const p of [...assets.sites,...assets.poles]) {
        assert.ok(assets.reserved(p.x,p.z) && !occupied(p.x,p.z));
        assert.ok(p.y >= bank.height(p.x,p.z));
      }
      buildPass(root,track,sites);
      for (const name of ['stops','poles','wires','viaduct-hardware','vault-hardware']) {
        const g = mesh('gunma-'+name).geometry;
        assert.ok(g.index!.count / 3 < 10000, name);
        const { position } = g.attributes;
        for (let i = 0; i < position.count; i++) {
          const p = track.project(position.getX(i),position.getZ(i));
          assert.ok(Number.isFinite(position.getY(i)) && Math.abs(p.lane) > track.shoulderEdge, name);
          if (name === 'wires') assert.ok(position.getY(i)-p.y > 5);
        }
      }
      const wires = mesh('gunma-wires').geometry.attributes.position;
      // Four-sided open tube, five vertices per ring and eight pieces per span.
      const y = (i: number) => .5 * (wires.getY(i)+wires.getY(i+2));
      for (let i=0; i<wires.count; i+=80) {
        const middle = .5*(y(i+30)+y(i+45));
        assert.ok(middle < .5*(y(i+5)+y(i+70)) - .09);
      }
      const shop = mesh('gunma-stops').material;
      sky.bindSurface(shop);
      assert.equal(shaderFor(shop).uniforms.windowLight, assets.lights);
      assert.ok(text.includes(id === 'usui' ? '国道' : '県道'));
      assert.ok(text.includes(track.definition.mountainPass!.route));
      assert.ok(text.includes(id === 'akagi' ? 'P　姫百合駐車場' : 'P　駐車場'));
      assert.match(shaderFor(mesh(id+'-route-signs').material).fragmentShader,/float retro/);
      for (const name of ['vault','viaduct']) {
        const m = mesh('pass-'+name);
        assert.equal(m.geometry.attributes.sectionMetres.count,m.geometry.attributes.position.count);
        sky.bindSurface(m.material);
        const shader = shaderFor(m.material);
        assert.match(shader.vertexShader,/civil = sectionMetres/);
        assert.equal(shader.fragmentShader.includes('float firing'),id === 'usui' && name === 'vault');
        assert.equal(shader.fragmentShader.includes('float wallLight'),name === 'vault');
      }
    } finally { globalThis.document = original; disposeObject(root); disposeObject(sky); }
  });
}

test('fully reserved terrain omits shops and poles and a landscape override uses the original pass', () => {
  const track = new Track(getStage('akina')), root = new THREE.Group();
  try {
    const assets = buildPassStops(root,track,()=>0,()=>30,()=>true,()=>{})!;
    assert.equal(assets.sites.length + assets.poles.length,0);
    assert.equal(root.children.length,0);
    buildPass(root,track,passSites(track),false);
    assert.ok(root.getObjectByName('pass-vault'));
    assert.ok(!root.getObjectByName('gunma-vault-hardware'));
  } finally { disposeObject(root); }
});
