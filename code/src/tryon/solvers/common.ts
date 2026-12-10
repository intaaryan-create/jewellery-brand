import * as THREE from "three";
import { OneEuro, OneEuro3, adaptiveSlerpFactor } from "../math/oneEuro";

/** Smooths a rigid pose: One Euro on position (and scale), adaptive slerp on rotation. */
export class PoseFilter {
  private pos: OneEuro3;
  private scl: OneEuro;
  private q: THREE.Quaternion | null = null;

  constructor(minCutoff = 1.0, beta = 0.015) {
    this.pos = new OneEuro3(minCutoff, beta);
    this.scl = new OneEuro(0.6, 0);
  }

  filter(position: THREE.Vector3, quaternion: THREE.Quaternion, scale: number, dt: number) {
    this.pos.filter(position, dt);
    if (!this.q) this.q = quaternion.clone();
    else this.q.slerp(quaternion, adaptiveSlerpFactor(this.q.angleTo(quaternion)));
    quaternion.copy(this.q);
    return this.scl.filter(scale, dt);
  }

  reset() {
    this.pos.reset();
    this.scl.reset();
    this.q = null;
  }
}

export const v3 = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y, p.z);

/** Orthonormal frame from an exact axis `y` and a hint for `z`. */
export function frameYZ(y: THREE.Vector3, zHint: THREE.Vector3) {
  const yn = y.clone().normalize();
  const z = zHint.clone().sub(yn.clone().multiplyScalar(zHint.dot(yn))).normalize();
  const x = new THREE.Vector3().crossVectors(yn, z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, yn, z));
}
