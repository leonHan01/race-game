import { Group, Sphere, type Frustum } from 'three';
import type { TrackPoint } from '../simulation/track';

const bounds = new Sphere();

/** Cover the body, open wheels, exhaust and the ground contact shadow below a jump.
 * Fleet positions are world coordinates even on the enlarged miniature tracks. */
export function groundVehicleInView(position: TrackPoint, scale: number, airHeight: number,
  camera: Frustum, shadow?: Frustum) {
  const drop = Math.max(0, airHeight) * .5;
  bounds.center.set(position.x, position.y - drop, position.z);
  bounds.radius = 8 * scale + drop;
  return camera.intersectsSphere(bounds) || !!shadow?.intersectsSphere(bounds);
}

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
