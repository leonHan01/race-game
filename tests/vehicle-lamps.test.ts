import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { headlightColors } from '../src/content/headlight-colors.ts';
import { getVehicle } from '../src/content/vehicles.ts';
import { disposeObject } from '../src/render/dispose.ts';
import { DrivingLamps } from '../src/render/driving-lamps.ts';
import { mapLampProfiles } from '../src/render/lamp-profile.ts';
import { showroomLights } from '../src/render/showroom-lights.ts';
import { mergeVehicleGeometry, vehicleSurface } from '../src/render/vehicle-geometry.ts';
import { finishLamp, tailIntensity } from '../src/render/vehicle-lamps.ts';

test('a single indexed batch retains separate projector centres, halo bores and curved guide shoulders', () => {
  const disc = new THREE.CircleGeometry(.065,24).translate(-.61,.77,-2);
  const ring = new THREE.RingGeometry(.06,.08,24).translate(.61,.77,-2);
  const sweep = vehicleSurface(16,4,(u,v) => [.3+u*.45, .6+.16*u*u+.024*v, 2-.23*u*u]);
  const geometry = mergeVehicleGeometry([disc,ring,sweep]);
  const {index,attributes: {position,uv,normal}} = geometry;
  mapLampProfiles(geometry);
  const profile = geometry.getAttribute('lampProfile');
  assert.equal(profile.array.byteLength, position.count * 4);
  assert.ok(profile.normalized);
  assert.deepEqual([profile.getX(0),profile.getY(0),profile.getZ(0),profile.getW(0)],[0,0,1,0]);
  const start = disc.attributes.position.count;
  assert.equal(profile.getZ(start),1);
  assert.ok(Math.abs(profile.getW(start)-.75)<.005);
  for (let i=3; i<14; i++) {
    const row = start + ring.attributes.position.count + i*5;
    assert.ok(Math.abs(profile.getZ(row)-.25)<.005);
    for (let j=0; j<5; j++) assert.ok(Math.abs(profile.getX(row+j)-Math.abs(j-2)/2)<.005);
  }
  mapLampProfiles(geometry);
  assert.equal(geometry.attributes.lampProfile,profile);
  assert.equal(geometry.index,index);
  assert.equal(geometry.attributes.uv,uv);
  assert.equal(geometry.attributes.normal,normal);
  for (const part of [geometry,disc,ring,sweep]) part.dispose();
});

test('reversing optics follow a moving, scaled body without duplicating or tinting the brake lens', () => {
  const root = new THREE.Group(), body = new THREE.Group();
  const brake = new THREE.MeshStandardMaterial({name:'Brake', emissive:'#a60b10'});
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2,.1,.05),brake);
  mesh.position.set(0,.31,2);
  body.scale.set(1.05,.8,1.1);
  body.add(mesh);
  root.add(body);
  const lamps = new DrivingLamps(root);
  finishLamp(brake,mesh.geometry);
  lamps.update(false,true);
  const reverse = root.getObjectByName('reverse-lights')!;
  assert.equal(reverse.children.length,2);
  const lamp = reverse.children[0] as THREE.Mesh;
  assert.ok(lamp.material instanceof THREE.MeshStandardMaterial);
  assert.ok(lamp.geometry.hasAttribute('lampProfile'));
  const before = lamp.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(before.z - 2.025*1.1)<.012);
  body.position.y += .09;
  root.add(new THREE.Group());
  lamps.update(true,true);
  const after = lamp.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(after.y-before.y-.09)<1e-6);
  assert.equal(reverse.children.length,2);
  assert.equal(brake.emissiveIntensity,tailIntensity);
  assert.equal(brake.emissive.getHex(),0xa60b10);
  disposeObject(root);
});

test('braking brightens only the rear pool and stacked headlamps retain their own glare colours', () => {
  const root = new THREE.Group();
  for (const [name,y,z,tint] of [
    ['Beam',.62,-2,'#ecf8ff'], ['Amber DRL',.88,-2,'#ff9500'], ['Brake',.72,2,'#fc1210'],
  ] as const) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(.18,.036,.02).translate(.68,y,z),
      new THREE.MeshStandardMaterial({name,emissive:tint}));
    root.add(lens);
  }
  const update = showroomLights(root,getVehicle('falcon'))!;
  const front = root.getObjectByName('showroom-headlights') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  const rear = root.getObjectByName('showroom-tail') as typeof front;
  const {shape,tint} = front.geometry.attributes;
  const stockTint = tint.array.slice();
  const lenses = root.children.slice(0,3).map(node => (node as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>).material);
  const original = lenses.map(material => material.emissive.clone());
  const blue: number[] = [];
  for (let i=0; i<shape.count; i+=4) if (shape.getY(i)<0) blue.push(tint.getZ(i));
  assert.ok(Math.max(...blue)>.9 && Math.min(...blue)<.08);
  update(true,false,false);
  const idle = rear.material.uniforms.uPower.value;
  update(true,true,true,'mint');
  const mint = new THREE.Color(headlightColors.mint.hex);
  assert.ok(lenses[0].emissive.equals(mint) && lenses[1].emissive.equals(mint));
  assert.ok(lenses[2].emissive.equals(original[2]));
  for (let i = 0; i < tint.count; i++) {
    assert.equal(new THREE.Color().fromBufferAttribute(tint,i).getHex(), mint.getHex());
    assert.equal(tint.getW(i), stockTint[4*i+3]);
  }
  assert.ok(rear.material.uniforms.uPower.value>2*idle);
  assert.equal(front.material.uniforms.uPower.value,1);
  update(false,false,true);
  assert.deepEqual(tint.array, stockTint);
  assert.deepEqual(lenses.map(material => material.emissive), original);
  assert.ok(!front.visible && rear.visible);
  update(false,false,false);
  assert.ok(!rear.visible);
  disposeObject(root);
});

test('the road beam follows the mounted projector before coloured running lights', () => {
  const root = new THREE.Group(), body = new THREE.Group();
  body.position.y = .4;
  const running = new THREE.MeshStandardMaterial({name:'Amber DRL',emissive:'#ff9500'});
  const beam = new THREE.MeshStandardMaterial({name:'Beam',emissive:'#dcf2ff'});
  body.add(new THREE.Mesh(new THREE.BoxGeometry(.2,.1,.02).translate(.75,.61,-2.1),running));
  body.add(new THREE.Mesh(new THREE.BoxGeometry(.1,.08,.04).translate(.57,.34,-2),beam));
  root.add(body);
  const lamps = new DrivingLamps(root);
  lamps.update(true,false);
  assert.ok(lamps.beamOrigin.distanceTo(new THREE.Vector3(0,.74,-2.06))<1e-6);
  assert.ok(lamps.beamColor.b>lamps.beamColor.r);
  assert.ok(beam.emissiveIntensity>running.emissiveIntensity);
  const stock = lamps.beamColor.clone();
  lamps.update(true,false,'violet');
  const violet = new THREE.Color(headlightColors.violet.hex);
  assert.ok(beam.emissive.equals(violet) && running.emissive.equals(violet));
  assert.ok(lamps.beamColor.g > violet.g && lamps.beamColor.b > lamps.beamColor.r);
  const auxiliary = new THREE.MeshStandardMaterial({name:'Endurance lamps',emissive:'#ffcc00'});
  root.add(new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.02).translate(.71,.45,-2),auxiliary));
  lamps.update(true,false,'violet');
  assert.ok(auxiliary.emissive.equals(violet));
  lamps.update(false,false);
  assert.ok(lamps.beamColor.equals(stock));
  assert.equal(auxiliary.emissive.getHex(),0xffcc00);
  assert.equal(beam.emissive.getHex(),0xdcf2ff);
  assert.equal(running.emissive.getHex(),0xff9500);
  disposeObject(root);
});

test('a tubular light guide carries its luminous core around the rear quarter', () => {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(.52,.67,2), new THREE.Vector3(.74,.68,1.98), new THREE.Vector3(.88,.69,1.85),
  ]);
  const tube = new THREE.TubeGeometry(path,24,.012,16,false);
  mapLampProfiles(tube);
  const {lampProfile,normal} = tube.attributes;
  for (let i=0; i<normal.count; i++) {
    assert.ok(Math.abs(lampProfile.getZ(i)-.25)<.005);
    assert.ok(Math.abs(lampProfile.getX(i)-normal.getY(i))<.005);
  }
  tube.dispose();
});

test('thin projector caps, bent light pipes and two-rail ribbons keep distinct optical profiles', () => {
  const cap = vehicleSurface(4,4,(u,v) => [
    .5+.012*Math.cos(u*Math.PI), .63+.004*(2*v-1)*Math.sin(u*Math.PI), -2.1+.009*u,
  ]);
  const arc = new THREE.CatmullRomCurve3([
    new THREE.Vector3(.65,.72,-2),new THREE.Vector3(.69,.54,-2),new THREE.Vector3(.87,.57,-1.91),
  ]);
  const pipe = new THREE.TubeGeometry(arc,24,.008,16);
  const ribbon = vehicleSurface(32,1,(u,v) => [.21+.6*u,.8-.13*u*u+.018*v,2-.27*u*u]);
  const geometry = mergeVehicleGeometry([cap,pipe,ribbon]);
  mapLampProfiles(geometry);
  const q = geometry.attributes.lampProfile;
  assert.equal(q.getZ(12),1);
  assert.ok(Math.hypot(q.getX(12),q.getY(12))<.01);
  for (const i of [0,4,10,14,20,24]) assert.ok(Math.abs(Math.hypot(q.getX(i),q.getY(i))-1)<.01);
  const start = cap.attributes.position.count, end = start+pipe.attributes.position.count;
  for (let i=start; i<end; i++) assert.ok(Math.abs(q.getZ(i)+.5)<.005);
  for (let i=end; i<q.count; i+=2) {
    assert.ok(Math.abs(q.getZ(i)-.25)<.005);
    assert.equal(q.getX(i),-1);
    assert.equal(q.getX(i+1),1);
  }
  geometry.dispose();
});
