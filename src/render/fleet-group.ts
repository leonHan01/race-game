import { Group } from 'three';

/** Fleet children are whole vehicles whose poses are refreshed before they
 * become visible. Three normally traverses even hidden skeletons every frame. */
export class FleetGroup extends Group {
  override updateMatrixWorld(_force?: boolean) {
    if (!this.visible) return;
    this.updateWorldMatrix(false, false);
    this.matrixWorldNeedsUpdate = false;
    // A returning vehicle may have missed a parent transform while hidden.
    for (const vehicle of this.children) {
      if (vehicle.visible) vehicle.updateMatrixWorld(true);
    }
  }
}
