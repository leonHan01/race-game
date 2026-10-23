import * as THREE from 'three';

/** Reusable wings and four hover jets; allocate only for cars entering flight mode. */
export function updateFlightRig(car: THREE.Group, enabled: boolean, boosting: boolean, material?: THREE.Material) {
  let rig = car.getObjectByName('flight-rig');
  if (!rig && enabled) {
    rig = new THREE.Group(); rig.name = 'flight-rig'; car.add(rig);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.1, 0.9), material ?? new THREE.MeshStandardMaterial({ color: '#c6d6dc', metalness: 0.45, roughness: 0.4 }));
    wing.position.set(0, 0.75, 0.3); rig.add(wing);
    const pods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.24, 0.32, 10), material ?? new THREE.MeshStandardMaterial({ color: '#293b4a', metalness: 0.55, roughness: 0.45 }), 4);
    const jets = new THREE.InstancedMesh(new THREE.ConeGeometry(0.18, 0.9, 8).rotateX(Math.PI), material ?? new THREE.MeshBasicMaterial({ color: '#75e2ff' }), 4);
    jets.name = 'hover-jets';
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 1.45 : -1.45; const z = i < 2 ? -1.1 : 1.1;
      pods.setMatrixAt(i, matrix.makeTranslation(x, 0.55, z));
      jets.setMatrixAt(i, matrix.makeTranslation(x, -0.05, z));
    }
    rig.add(pods, jets);
  }
  if (rig) {
    rig.visible = enabled;
    const jets = rig.getObjectByName('hover-jets')!;
    jets.scale.y = boosting ? 1.7 : 1;
  }
}
