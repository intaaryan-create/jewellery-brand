// Damped spherical pendulum in real units (cm, s), driven by the pivot's acceleration.
// The tracked anchor is metric, so true gravity gives true-to-scale swing periods: T = 2π√(L/g).

export type V3 = { x: number; y: number; z: number };

export const G_CM = 981;
const SUBSTEP = 1 / 240;
const MAX_PIVOT_ACC = 3 * G_CM; // reject tracking spikes

export class Pendulum {
  /** Bob position relative to the pivot (cm). Starts hanging straight down. */
  r: V3;
  private v: V3 = { x: 0, y: 0, z: 0 };
  private lastPivot: V3 | null = null;
  private lastPivotVel: V3 | null = null;

  constructor(
    public length: number,
    public damping = 5,
    /** Optional limit on forward/back swing (radians); pendants rest on the chest. */
    public maxForwardAngle = Math.PI,
  ) {
    this.r = { x: 0, y: -length, z: 0 };
  }

  reset() {
    this.r = { x: 0, y: -this.length, z: 0 };
    this.v = { x: 0, y: 0, z: 0 };
    this.lastPivot = null;
    this.lastPivotVel = null;
  }

  /**
   * Advance by dt seconds. `pivot` is the anchor position in camera space (cm).
   * `gravity` is the unit "down" direction in camera space (default: camera -y).
   */
  step(pivot: V3, dt: number, gravity: V3 = { x: 0, y: -1, z: 0 }): V3 {
    dt = Math.min(Math.max(dt, 0), 0.1);
    let acc: V3 = { x: 0, y: 0, z: 0 };
    if (this.lastPivot && dt > 0) {
      const vel = {
        x: (pivot.x - this.lastPivot.x) / dt,
        y: (pivot.y - this.lastPivot.y) / dt,
        z: (pivot.z - this.lastPivot.z) / dt,
      };
      if (this.lastPivotVel) {
        acc = {
          x: (vel.x - this.lastPivotVel.x) / dt,
          y: (vel.y - this.lastPivotVel.y) / dt,
          z: (vel.z - this.lastPivotVel.z) / dt,
        };
        const m = Math.hypot(acc.x, acc.y, acc.z);
        if (m > MAX_PIVOT_ACC) {
          const s = MAX_PIVOT_ACC / m;
          acc = { x: acc.x * s, y: acc.y * s, z: acc.z * s };
        }
      }
      this.lastPivotVel = vel;
    }
    this.lastPivot = { ...pivot };

    // Effective acceleration in the pivot frame: g - a_pivot.
    const ex = gravity.x * G_CM - acc.x;
    const ey = gravity.y * G_CM - acc.y;
    const ez = gravity.z * G_CM - acc.z;

    let remaining = dt;
    while (remaining > 1e-6) {
      const h = Math.min(SUBSTEP, remaining);
      remaining -= h;
      // Semi-implicit Euler, then project back onto the sphere |r| = L.
      this.v.x += (ex - this.damping * this.v.x) * h;
      this.v.y += (ey - this.damping * this.v.y) * h;
      this.v.z += (ez - this.damping * this.v.z) * h;
      this.r.x += this.v.x * h;
      this.r.y += this.v.y * h;
      this.r.z += this.v.z * h;
      this.constrain();
    }
    return this.r;
  }

  private constrain() {
    const { length: L } = this;
    let n = Math.hypot(this.r.x, this.r.y, this.r.z) || 1;
    this.r.x *= L / n;
    this.r.y *= L / n;
    this.r.z *= L / n;
    // Limit forward (+z, toward camera / chest-normal) swing.
    const fwd = Math.atan2(this.r.z, -this.r.y);
    if (Math.abs(fwd) > this.maxForwardAngle) {
      const a = Math.sign(fwd) * this.maxForwardAngle;
      const horiz = Math.hypot(this.r.y, this.r.z);
      this.r.z = Math.sin(a) * horiz;
      this.r.y = -Math.cos(a) * horiz;
      this.v.z *= -0.2;
    }
    // Remove the radial velocity component.
    n = L;
    const radial = (this.v.x * this.r.x + this.v.y * this.r.y + this.v.z * this.r.z) / (n * n);
    this.v.x -= radial * this.r.x;
    this.v.y -= radial * this.r.y;
    this.v.z -= radial * this.r.z;
  }

  /** Angle from straight down, radians. */
  angle(): number {
    return Math.acos(Math.min(1, Math.max(-1, -this.r.y / this.length)));
  }

  /** Inject an impulse (cm/s) — used by the storefront hero for pointer "flicks". */
  nudge(vx: number, vz = 0) {
    this.v.x += vx;
    this.v.z += vz;
  }
}
