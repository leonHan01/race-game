export const GRAVITY = 9.81;
export interface GroundMotion {
  height: number;
  /** Vertical component of the current horizontal velocity along the old surface. */
  launchVelocity: number;
  groundVelocity: number;
  pitch: number;
  speed: number;
}

/** Road contact and ballistic flight shared by player and opponents; no render state. */
export class VerticalMotion {
  height = 0;
  velocity = 0;
  pitch = 0;
  airborne = false;
  clearance = 0;
  airTime = 0;
  lastAirTime = 0;
  /** Closing speed relative to the landing slope, for the touchdown tick. */
  landingSpeed = 0;
  jumpCount = 0;
  private gravity = GRAVITY;
  private groundHeight = 0;
  private groundVelocity = 0;
  private unsupportedTime = 0;

  /** Ballistic time to intercept the local slope, assuming its grade holds. */
  get remainingAirTime() {
    if (!this.airborne) return 0;
    const v = this.velocity - this.groundVelocity;
    return (v + Math.sqrt(v * v + 2 * this.gravity * this.clearance)) / this.gravity;
  }

  reset(height: number, pitch = 0) {
    this.gravity = GRAVITY;
    this.height = this.groundHeight = height;
    this.groundVelocity = 0;
    this.pitch = pitch; this.velocity = 0; this.airborne = false;
    this.clearance = 0; this.airTime = 0; this.lastAirTime = 0; this.landingSpeed = 0; this.jumpCount = 0;
    this.unsupportedTime = 0;
  }

  launch(velocity: number) {
    if (this.airborne) return false;
    this.velocity = velocity;
    this.airborne = true;
    this.airTime = this.landingSpeed = this.unsupportedTime = 0;
    this.jumpCount++;
    return true;
  }

  /** Horizontal contact can move the tyres to a different part of the surface. */
  rebaseGround(height: number) {
    this.groundHeight = height;
    if (!this.airborne || this.height <= height) {
      if (this.airborne) this.lastAirTime = this.airTime;
      this.height = height; this.airborne = false; this.airTime = 0;
    }
    this.clearance = Math.max(0, this.height - height);
  }

  update(dt: number, ground: GroundMotion, gravity = GRAVITY) {
    if (dt <= 0) return;
    this.landingSpeed = 0;
    const wasAirborne = this.airborne;
    if (!wasAirborne) this.gravity = gravity;
    const velocity = wasAirborne ? this.velocity : ground.launchVelocity;
    const nextHeight = this.height + velocity * dt - this.gravity * dt * dt / 2;
    // Contact can push a car upward, but cannot pull it down faster than gravity.
    // A tiny tolerance rejects sampling noise without a scripted jump speed.
    const separating = nextHeight > ground.height + 0.0002;
    this.unsupportedTime = separating ? this.unsupportedTime + dt : 0;
    // A centimetre of tyre compliance absorbs isolated spline-sampling gaps.
    // Sustained loss of support still releases the car at a rounded crest.
    const detached = wasAirborne || nextHeight > ground.height + 0.012 || this.unsupportedTime >= 0.045;
    if (separating && detached && (wasAirborne || Math.abs(ground.speed) > 1)) {
      this.height = nextHeight; this.velocity = velocity - this.gravity * dt;
      this.airborne = true; this.airTime += dt;
      if (!wasAirborne) this.jumpCount++;
    } else {
      if (wasAirborne) {
        const previousGap = Math.max(0, this.height - this.groundHeight);
        const fraction = Math.min(1, previousGap / Math.max(1e-9, previousGap + ground.height - nextHeight));
        this.lastAirTime = this.airTime + dt * fraction;
        this.landingSpeed = Math.max(0, ground.groundVelocity - velocity + this.gravity * dt * fraction);
      }
      this.height = ground.height; this.velocity = ground.groundVelocity;
      this.airborne = false; this.airTime = 0;
    }
    this.groundHeight = ground.height;
    this.groundVelocity = ground.groundVelocity;
    this.clearance = Math.max(0, this.height - ground.height);
    const desiredPitch = this.airborne ? Math.atan2(this.velocity * (ground.speed < 0 ? -1 : 1), Math.max(8, Math.abs(ground.speed))) : ground.pitch;
    const target = Math.max(-0.48, Math.min(0.48, desiredPitch));
    const change = (target - this.pitch) * (1 - Math.exp(-dt * 9));
    this.pitch += Math.max(-dt * 0.9, Math.min(dt * 0.9, change));
  }
}
