import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getStage } from '../src/content/stages.ts';
import { getFreeMap } from '../src/content/free-maps.ts';
import { landscapeStage, parseLandscape, type Landscape } from '../src/content/landscapes.ts';
import { Track } from '../src/simulation/track.ts';
import { passSites } from '../src/render/mountain-pass.ts';
import { buildWorld } from '../src/render/world.ts';
import { buildFreeWorld } from '../src/render/free-world.ts';
import { ScenicSky } from '../src/render/scenic-sky.ts';
import { disposeObject } from '../src/render/dispose.ts';

const examples = { quarry: 'wasteland', valley: 'prairie', pine: 'mountains', meadow: 'fields', 'crescent-dunes': 'desert' } as const;

function surfaceShader(sky: ScenicSky, object: THREE.Object3D) {
  const mesh = object.getObjectByProperty('isMesh', true) as THREE.Mesh;
  const material = mesh.material as THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
  if (material.name) sky.bindSurface(material);
  const base = material instanceof THREE.MeshLambertMaterial ? THREE.ShaderLib.lambert : THREE.ShaderLib.standard;
  const shader = { ...base, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

const fadesIntoSky = /rise > 0\.[\s\S]*if \(vFogDepth >= fogFar\) discard;/;

test('automatic landscapes and saved overrides preserve the route, weather and road surface', () => {
  for (const [id, landscape] of Object.entries(examples)) {
    const stage = getStage(id);
    const visual = landscapeStage(stage, 'auto');
    assert.equal(visual.scenery?.landscape, landscape);
    assert.equal(visual.points, stage.points);
    assert.equal(visual.theme.road, stage.theme.road);
    assert.equal(visual.theme.shoulder, stage.theme.shoulder);
    assert.equal(visual.weather, stage.weather);
    assert.equal(visual.grip, stage.grip);
    assert.equal(stage.scenery?.landscape, undefined);
    assert.equal(landscapeStage(stage, 'original'), stage);
    assert.equal(parseLandscape(landscape), landscape);
  }
  for (const value of [undefined, null, 1, 'missing', '__proto__']) assert.equal(parseLandscape(value), 'auto');
  for (const id of ['hangar', 'canyon-wings', 'open-sky', 'granite-pass']) {
    const stage = getStage(id);
    assert.equal(landscapeStage(stage, 'desert'), stage);
  }
  assert.equal(landscapeStage(getStage('bamboo-descent'), 'fields').scenery?.landscape, 'fields');
});

test('each theme has distinct ridges and instanced landmarks clear of both arms of a hairpin', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  const track = new Track(getStage('canyon'));
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const profiles = new Set<number>();
  try {
    for (const kind of Object.values(examples)) {
      const stage = landscapeStage(track.definition, kind);
      sky.configure(stage, sun, ambient);
      assert.equal(sky.material.uniforms.dust.value, kind === 'wasteland');
      const ridge = (sky.children[0] as THREE.Mesh).geometry.getAttribute('position');
      profiles.add(ridge.getY(3));
      sky.configure(stage, sun, ambient, { night: false, rain: true });
      assert.equal(sky.material.uniforms.dust.value, false);
      const root = new THREE.Group();
      try {
        const scenery = buildWorld(root, track, stage);
        assert.match(surfaceShader(sky, root.getObjectByName('rally-terrain')!).fragmentShader, fadesIntoSky, kind);
        const detailCount = scenery.detailCount!;
        assert.ok(detailCount > 0 && detailCount <= 820);
        for (const type of ['landmarks', 'details']) {
          const group = root.getObjectByName(kind + '-' + type)!;
          let count = 0;
          group.traverse(object => {
            if (!(object instanceof THREE.InstancedMesh)) return;
            const vertices = object.geometry.attributes.position;
            assert.equal(vertices.count, object.geometry.attributes.color.count);
            let radius = 0;
            for (let i = 0; i < vertices.count; i++) radius = Math.max(radius, Math.hypot(vertices.getX(i), vertices.getZ(i)));
            const m = new THREE.Matrix4();
            for (let i = 0; i < object.count; i++) {
              object.getMatrixAt(i, m);
              assert.ok(m.elements.every(Number.isFinite));
              const { x, z } = new THREE.Vector3().setFromMatrixPosition(m);
              const road = track.project(x, z);
              const width = new THREE.Vector3().setFromMatrixScale(m).x;
              assert.ok(Math.hypot(x - road.x, z - road.z) > track.shoulderEdge + radius * width, kind);
              count++;
            }
          });
          assert.ok(count > 0);
        }
        for (const n of [Math.ceil(detailCount / 2), detailCount]) {
          scenery.chunks!.setInstanceCount(scenery.details!, n);
          let visible = 0;
          root.getObjectByName(kind + '-details')!.traverse(o => { if (o instanceof THREE.InstancedMesh) visible += o.count; });
          assert.equal(visible, n);
        }
      } finally { disposeObject(root); }
    }
    assert.equal(profiles.size, 5);
  } finally { disposeObject(sky); globalThis.document = original; }
});

test('free-roam landmarks share a bounded pool and restore their placements after origin shifts', () => {
  for (const kind of ['prairie', 'wasteland', 'desert', 'mountains'] as Landscape[]) {
    const root = new THREE.Group();
    const sky = new ScenicSky();
    try {
      const world = buildFreeWorld(root, landscapeStage(getStage('open-range'), kind));
      world.update(0, 0, false);
      const sites = root.getObjectByName('free-landmarks') as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
      const buffer = sites.instanceMatrix;
      const initial = buffer.array.slice(0, sites.count * 16);
      assert.ok(sites.count > 0 && sites.count <= 50);
      world.update(-10000000, 10000000, true);
      assert.equal(sites.instanceMatrix, buffer);
      assert.ok(sites.boundingSphere!.radius < 2000);
      world.update(0, 0, false);
      assert.deepEqual(buffer.array.slice(0, sites.count * 16), initial);
      sky.bindSurface(sites.material);
      const shader = { ...THREE.ShaderLib.lambert, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      sites.material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      assert.match(shader.fragmentShader, /clearance <= fract/);
      assert.equal(fadesIntoSky.test(shader.fragmentShader), kind === 'mountains' || kind === 'desert');
      if (kind === 'prairie') {
        assert.ok(sites.geometry.hasAttribute('rotor'));
        assert.equal(shader.uniforms.clockTime, sky.material.uniforms.clockTime);
        assert.match(shader.vertexShader, /rotor > .5/);
      }
    } finally { disposeObject(root); disposeObject(sky); }
  }
});

test('Blender verges stay on both sides under reduced detail and clear every switchback', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  try {
    for (const kind of Object.values(examples)) {
      const root = new THREE.Group();
      try {
        const track = new Track(getStage('ridge-descent'));
        const scenery = buildWorld(root, track, landscapeStage(track.definition, kind));
        const matrix = new THREE.Matrix4();
        const signs = new Set<number>();
        const hills = new Set<string>();
        for (const { mesh, count } of scenery.verges!) {
          if (mesh.name.startsWith('hillside-')) {
            hills.add(mesh.name);
            assert.ok(count > 0 && count <= mesh.instanceMatrix.count);
            assert.ok(mesh.material.userData.drawDistance <= 330);
          }
          const pts = mesh.geometry.getAttribute('position');
          assert.equal(pts.count, mesh.geometry.getAttribute('color').count);
          let radius = 0;
          for (let i = 0; i < pts.count; i++) radius = Math.max(radius, Math.hypot(pts.getX(i), pts.getZ(i)));
          for (let i = 0; i < count; i++) {
            mesh.getMatrixAt(i, matrix);
            assert.ok(matrix.elements.every(Number.isFinite));
            const { x, z } = new THREE.Vector3().setFromMatrixPosition(matrix);
            const projection = track.project(x, z);
            const scale = new THREE.Vector3().setFromMatrixScale(matrix);
            const width = mesh.name.startsWith('hillside-') ? Math.max(scale.x, scale.z) : scale.x;
            assert.ok(Math.hypot(x - projection.x, z - projection.z) > track.shoulderEdge + radius * width, mesh.name);
            if (i < Math.ceil(count / 2)) signs.add(Math.sign(projection.lane));
          }
          scenery.chunks!.setInstanceCount(mesh, Math.ceil(count / 2));
          let visible = 0;
          root.getObjectByName(mesh.name)!.traverse(o => { if (o instanceof THREE.InstancedMesh) visible += o.count; });
          assert.equal(visible, Math.ceil(count / 2));
        }
        assert.equal(signs.size, 2);
        assert.ok(hills.has('hillside-talus'));
        assert.equal(hills.has('hillside-juniper'), kind !== 'desert' && kind !== 'wasteland');
        assert.equal(hills.has('hillside-scarp'), kind !== 'fields' && kind !== 'prairie');
        if (kind === 'mountains') assert.ok((root.getObjectByName('verge-lodge') as THREE.InstancedMesh).count > 0);
      } finally { disposeObject(root); }
    }
  } finally { globalThis.document = original; }
});

test('streamed terrain and flight hills fade into the sky without cutting the river', () => {
  const sky = new ScenicSky();
  try {
    for (const id of ['open-range', 'granite-pass', 'open-sky', 'mud-flats', 'cloud-gates', 'canyon-wings', 'sunset-skyway']) {
      const stage = getFreeMap(id), root = new THREE.Group();
      try {
        buildWorld(root, new Track(stage));
        const hills = root.getObjectByName(stage.freeCourse ? 'flight-hills' : 'free-terrain')!;
        assert.match(surfaceShader(sky, hills).fragmentShader, fadesIntoSky, id);
        if (stage.freeCourse) assert.doesNotMatch(surfaceShader(sky, root.getObjectByName('flight-water')!).fragmentShader, fadesIntoSky);
      } finally { disposeObject(root); }
    }
  } finally { disposeObject(sky); }
});

test('Pine Ridge fades both the distant hillside and the free course edge into the skyline', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  const root = new THREE.Group(), sky = new ScenicSky();
  try {
    const track = new Track(getFreeMap('pine'));
    const world = buildWorld(root, track);
    const p = track.position(490), camera = new THREE.PerspectiveCamera(62, 1.8, .12, 6500);
    camera.position.set(p.x, p.y + 3, p.z);
    const forward = new THREE.Vector3(.174, 0, -.985).normalize();
    camera.lookAt(camera.position.clone().add(forward));
    camera.updateMatrixWorld();
    world.chunks!.update(camera, 800);
    const terrain = root.getObjectByName('rally-terrain')!, edge = root.getObjectByName('free-course-surroundings')!;
    // At the 500 m marker, looking 10 degrees east of north, the raised
    // terrain and level perimeter both extend past the opaque fog plane.
    for (const [right, up, perimeter] of [[.36, .065, false], [.32, .085, true]] as const) {
      const direction = forward.clone().addScaledVector(new THREE.Vector3(.985, 0, .174), right);
      direction.y = up;
      const hit = new THREE.Raycaster(camera.position, direction.normalize())
        .intersectObjects([terrain, edge]).find(h => h.object.visible)!;
      assert.ok(hit && hit.point.y > camera.position.y);
      assert.equal(hit.object === edge, perimeter);
      assert.ok(hit.point.clone().sub(camera.position).dot(forward) > 800);
      const shader = surfaceShader(sky, hit.object);
      assert.match(shader.fragmentShader, fadesIntoSky,
        'fully fogged slopes must leave depth clear for the sky');
      assert.match(shader.fragmentShader, /mix\(gl_FragColor.rgb, slopeColor,/);
    }
  } finally { disposeObject(root); disposeObject(sky); globalThis.document = original; }
});

test('the terrace bridge approach retains both meadow slopes beyond the close scenery range', () => {
  const original = globalThis.document;
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) } as unknown as Document;
  const root = new THREE.Group(), sky = new ScenicSky();
  let releases = 0;
  try {
    const track = new Track(getFreeMap('terrace-descent'));
    const stage = landscapeStage(track.definition, 'prairie');
    const world = buildWorld(root, track, stage);
    sky.configure(stage, new THREE.DirectionalLight(), new THREE.HemisphereLight());
    const trees = world.forest!, rocks = world.verges!.find(layer => layer.mesh.name === 'pass-ridge-stone')!;
    const scrub = world.verges!.find(layer => layer.mesh.name === 'pass-scrub')!;
    assert.ok(scrub.count > 1000 && scrub.count <= 3800);
    assert.equal(scrub.mesh.geometry.index!.count / 3, 4);
    assert.equal(scrub.mesh.material.userData.passRange, trees.mesh.material.userData.passRange);
    const slots = new Set<number>(), matrix = new THREE.Matrix4();
    for (let i = 0; i < Math.ceil(scrub.count / 2); i += 5) {
      scrub.mesh.getMatrixAt(i, matrix);
      const p = track.project(matrix.elements[12], matrix.elements[14]);
      assert.ok(Math.abs(p.lane) > track.shoulderEdge + 20);
      // Ignore the scenery extending past the start and finish.
      if (p.distance >= 0 && p.distance < track.length) slots.add(Math.floor(8 * p.distance / track.length));
    }
    assert.equal(slots.size, 8, 'low-detail shrubs should reach the whole descent');
    assert.ok(trees.count > 0 && trees.count <= 5600);
    assert.ok(rocks.count > 0 && rocks.count <= 960);
    assert.equal(trees.mesh.geometry.index!.count / 3, 4);
    assert.equal(rocks.mesh.geometry.attributes.position.count / 3, 20);
    let chips = 0, boulders = 0;
    const scale = new THREE.Vector3();
    for (let i = 0; i < rocks.count / 2; i++) {
      rocks.mesh.getMatrixAt(i, matrix);
      scale.setFromMatrixScale(matrix);
      if (scale.x < 2) chips++;
      if (scale.x > 8) boulders++;
    }
    assert.ok(chips > 0 && boulders > 0, 'both loose stones and outcrops survive reduced detail');
    const camera = new THREE.PerspectiveCamera(67, 1.76, .12, 6500);
    const d = passSites(track).bridge - 105, p = track.sample(d);
    camera.position.set(p.x - 4.15 * p.tx, p.y + 2.04, p.z - 4.15 * p.tz);
    camera.lookAt(p.x + 20 * p.tx, track.elevation(d + 25) + .8, p.z + 20 * p.tz);
    root.updateMatrixWorld(true);
    world.chunks!.update(camera, 800);
    const ray = new THREE.Raycaster(), terrain = root.getObjectByName('rally-terrain')!;
    for (const [x, y, minDepth] of [[-.76, .06, 250], [-.12, .23, 800]]) {
      ray.setFromCamera(new THREE.Vector2(x, y), camera);
      const hit = ray.intersectObject(terrain)[0];
      assert.ok(hit?.object.visible, 'the nearest slope must survive chunk culling');
      const depth = -hit.point.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const material = (hit.object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material;
      const range = material.userData.passRange;
      assert.ok(depth > minDepth && THREE.MathUtils.smoothstep(depth / range, 140, 800) < .65);
      assert.equal(trees.mesh.material.userData.passRange, range);
      assert.equal(rocks.mesh.material.userData.passRange, range);
    }
    assert.ok(sky.material.uniforms.valleyMist.value < .35);
    const crowns = world.crowns!.material as THREE.MeshStandardMaterial;
    const ground = (terrain.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const edge = surfaceShader(sky, root.getObjectByName('free-course-surroundings')!);
    assert.match(edge.fragmentShader, fadesIntoSky);
    assert.ok(edge.vertexShader.includes(`vFogDepth /= ${ground.userData.passRange.toFixed(2)};`));
    const contacts = ground.userData.contacts.map as THREE.DataTexture;
    assert.equal(contacts.format, THREE.RGFormat);
    assert.ok(contacts.image.data.byteLength <= 1024 * 1024);
    contacts.addEventListener('dispose', () => releases++);
    const scatter = ground.userData.scatter as THREE.DataTexture;
    assert.equal(scatter.image.data.byteLength, 256 * 256 * 4);
    assert.ok(scatter.generateMipmaps);
    scatter.addEventListener('dispose', () => releases++);
    assert.equal(crowns.userData.passRange, undefined);
    for (const material of [ground, rocks.mesh.material, trees.mesh.material, scrub.mesh.material, crowns]) {
      sky.bindSurface(material);
      const base = material instanceof THREE.MeshLambertMaterial ? THREE.ShaderLib.lambert : THREE.ShaderLib.standard;
      const shader = { ...base, uniforms: {} } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      assert.equal(shader.vertexShader.includes('vFogDepth /='), material !== crowns);
      if (material !== crowns) assert.match(shader.fragmentShader, fadesIntoSky);
      if (material === ground) {
        assert.ok(shader.uniforms.ridgeStone.value instanceof THREE.Color);
        assert.equal(shader.uniforms.slopeMap.value, contacts);
        assert.equal(shader.uniforms.scatterMap.value, scatter);
        assert.equal(shader.fragmentShader.match(/texture2D\(slopeMap,/g)?.length, 1);
      } else assert.equal(shader.uniforms.slopeMap, undefined);
    }
    assert.notEqual(trees.mesh.material.customProgramCacheKey(), crowns.customProgramCacheKey());
  } finally {
    disposeObject(root); disposeObject(sky);
    globalThis.document = original;
  }
  assert.equal(releases, 2);
});

test('panorama switches ignore stale loads and restore the mesh after a missing asset', () => {
  const original = globalThis.Image;
  const loader = THREE.TextureLoader.prototype.load;
  const queue: { finish: () => void; fail: () => void; texture: THREE.Texture }[] = [];
  const sky = new ScenicSky(), sun = new THREE.DirectionalLight(), ambient = new THREE.HemisphereLight();
  const uniforms = sky.material.uniforms;
  const select = (kind: Landscape) => sky.configure(landscapeStage(getStage('pine'), kind), sun, ambient);
  try {
    globalThis.Image = class {} as typeof Image;
    THREE.TextureLoader.prototype.load = (url, done, _progress, error) => {
      const texture = new THREE.Texture();
      queue.push({ finish: () => done?.(texture), fail: () => error?.(new Error(url)), texture });
      return texture;
    };
    select('mountains');
    select('desert');
    queue[0].finish();
    assert.equal(uniforms.hasPanorama.value, false);
    assert.ok(sky.children[0].visible);
    queue[1].finish();
    assert.equal(uniforms.panorama.value, queue[1].texture);
    assert.equal(sky.children[0].visible, false);
    assert.ok(sky.needsPaint);
    select('desert');
    assert.equal(queue.length, 2);
    select('fields');
    let releases = 0;
    queue[2].texture.addEventListener('dispose', () => releases++);
    queue[2].fail();
    assert.equal(releases, 1);
    assert.ok(sky.children[0].visible);
    assert.equal(uniforms.panorama.value, null);
    select('fields');
    assert.equal(queue.length, 4);
  } finally {
    THREE.TextureLoader.prototype.load = loader;
    globalThis.Image = original;
    disposeObject(sky);
  }
});
