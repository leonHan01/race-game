import * as THREE from 'three';
import type { StageDefinition } from '../content/stages';
import { terrainSurface, trailDistance } from '../simulation/free-roam';
import { rockGeometry } from './ecology';
import { commitInstances } from './instance-batch';
import { mapRandom } from './map-details';
import { roadsideCanopy, treeTrunk } from './vegetation';

const span = 64, radius = 4, cells = (2 * radius) ** 2;

// A half-metre shadow texel follows the same 512 m wrap as the foliage.
// Zero lies on the edge between texels. Each stamp is centred in world space.
function groundShade(land: THREE.Material) {
  const data = new Uint8Array(1024 * 1024);
  const texture = new THREE.DataTexture(data, 1024, 1024, THREE.RedFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  land.userData.groveShade = texture;
  land.addEventListener('dispose', () => texture.dispose());
  return {
    clear() { data.fill(0); texture.needsUpdate = true; },
    stamp(x: number, z: number, size: number, strength: number, canopy = false) {
      const r = Math.max(1.2, size * 2);
      const u = x * 2 - .5, v = z * 2 - .5;
      for (let j = Math.ceil(v-r); j <= v+r; j++) for (let i = Math.ceil(u-r); i <= u+r; i++) {
        const d = ((i-u)**2 + (j-v)**2) / (r*r);
        if (d > 1) continue;
        const light = canopy ? .77 + .23 * Math.sin(i * 1.21 + Math.cos(j)) * Math.sin(j * 1.67) : 1;
        const k = (i & 1023) + ((j & 1023) << 10);
        data[k] += (255 - data[k]) * strength * light * (1 - d) ** 2;
      }
    },
  };
}

/** Distant hills leave the playable range open. Only scenery outside both
 * families of gravel tracks gets a close canopy and small erratic groups. */
export function rangeGroves(root: THREE.Object3D, stage: StageDefinition, land: THREE.Material) {
  const kind = stage.scenery?.landscape;
  const arid = kind === 'desert' || kind === 'wasteland';
  const alpine = kind === 'mountains';
  const shade = groundShade(land);
  const stone = new THREE.MeshStandardMaterial({ name: 'bedrock', vertexColors: true, roughness: 1 });
  Object.assign(stone.userData, { rangeScatter: true, landscape: kind });
  const rocks = new THREE.InstancedMesh(rockGeometry('erratic'), stone, cells * 7);
  rocks.name = 'range-erratics';
  root.add(rocks);
  const trees = arid ? undefined : (() => {
    const canopy = roadsideCanopy(stage);
    const pine = canopy.name === 'spruce';
    const leaves = new THREE.MeshStandardMaterial({ name: 'foliage', side: THREE.DoubleSide, roughness: 1, vertexColors: true });
    leaves.userData[pine ? 'conifers' : 'broadleaf'] = true;
    const bark = new THREE.MeshStandardMaterial({ name: 'bark', color: '#655344', vertexColors: true, roughness: 1 });
    bark.userData.rangeScatter = leaves.userData.rangeScatter = true;
    const crowns = new THREE.InstancedMesh(canopy, leaves, cells * 8);
    const trunks = new THREE.InstancedMesh(treeTrunk(pine ? 13 : 9.72, !pine, false), bark, 0);
    trunks.instanceMatrix = crowns.instanceMatrix;
    crowns.name = 'range-crowns'; trunks.name = 'range-trunks';
    root.add(crowns, trunks);
    return { crowns, trunks, pine };
  })();
  const stoneTint = new THREE.Color(stage.theme.rock), leafTint = new THREE.Color(stage.theme.trees);
  const m = new THREE.Object3D(), slope = new THREE.Vector2(), normal = new THREE.Vector3(), tint = new THREE.Color();
  let lastX = NaN, lastZ = NaN;
  return (x: number, z: number) => {
    const cx = Math.round(x / span), cz = Math.round(z / span);
    if (lastX === cx && lastZ === cz) return;
    lastX = cx; lastZ = cz;
    shade.clear();
    let treeCount = 0, rockCount = 0;
    // Absolute cell seeds preserve every surviving cluster when the window
    // moves. Local translations keep the instance matrices small after rebasing.
    for (let i = cx-radius; i < cx+radius; i++) for (let j = cz-radius; j < cz+radius; j++) {
      const random = mapRandom(Math.imul(i, 432713) ^ Math.imul(j, 798593) ^ 751387);
      for (const tree of [false, true]) {
        const chance = tree ? (alpine ? .74 : kind === 'fields' ? .19 : .26) : (arid || alpine ? .84 : .52);
        if (random() > chance || (tree && !trees)) continue;
        const x0 = (i + .24 + .52 * random()) * span, z0 = (j + .24 + .52 * random()) * span;
        const count = 2 + Math.floor(random() * (tree ? 7 : 6));
        for (let k = 0; k < count; k++) {
          const angle = k * 2.4 + .76 * random();
          const dist = Math.sqrt(k) * (tree ? 5.2 : 1.38) * (.74 + .52 * random());
          const wx = x0 + dist * Math.cos(angle), wz = z0 + dist * Math.sin(angle);
          if (trailDistance(wx, wz) < (tree ? 22 : 16)) continue;
          const y = terrainSurface(wx, wz, false, false, slope);
          const yaw = random() * 2 * Math.PI;
          const u = wx - cx * span, v = wz - cz * span;
          if (tree && trees) {
            const size = (.62 + .56 * random()) * (k > 3 ? .72 : 1);
            m.position.set(u, y - .19, v);
            m.rotation.set(.05 * random() - .025, yaw, .06 * random() - .03);
            m.scale.set(size * (.77 + .42 * random()), size, size * (.83 + .29 * random()));
            m.updateMatrix();
            trees.crowns.setMatrixAt(treeCount, m.matrix);
            if (trees.pine) tint.setRGB(.94, 1.12, 1.21);
            else tint.copy(leafTint).offsetHSL(.058 * random() - .029, .03, .044).multiplyScalar(1.48);
            trees.crowns.setColorAt(treeCount++, tint.multiplyScalar(.76 + .49 * random()));
            shade.stamp(wx, wz, 1.65 * size, .62);
            shade.stamp(wx + size * 2.6, wz + size * 5.4, size * 5.1, .56, true);
          } else {
            const size = (arid || alpine ? 1.8 : 1.24) * (.82 + .76 * random()) / (1 + .57 * k);
            normal.set(-slope.x, 1, -slope.y).normalize();
            m.position.set(u, y - .13 * size, v);
            m.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, normal);
            m.rotateY(yaw); m.rotateX(.44 * (random() - .5));
            m.scale.set(size * 1.26, size * (.52 + .59 * random()), size * (.69 + .37 * random()));
            m.updateMatrix();
            rocks.setMatrixAt(rockCount, m.matrix);
            rocks.setColorAt(rockCount++, tint.copy(stoneTint).multiplyScalar(.68 + .6 * random()));
            shade.stamp(wx, wz, size * 1.48, .72);
          }
        }
      }
    }
    rocks.position.set(cx*span, 0, cz*span);
    commitInstances(rocks, rockCount);
    if (trees) {
      trees.crowns.position.copy(rocks.position); trees.trunks.position.copy(rocks.position);
      commitInstances(trees.crowns, treeCount);
      trees.trunks.count = treeCount;
      trees.trunks.computeBoundingSphere();
    }
  };
}
