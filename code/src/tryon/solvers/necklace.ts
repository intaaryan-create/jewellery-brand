// Neck-base frame from face + pose fusion (docs §4.4). No off-the-shelf model tracks the neck.
import * as THREE from "three";
import type { PoseLandmarkerResult } from "@mediapipe/tasks-vision";
import { unproject } from "../math/geometry";
import type { FaceState } from "./face";
import { PoseFilter, frameYZ, v3 } from "./common";

const L_SHOULDER = 11;
const R_SHOULDER = 12;

export interface NeckState {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  /** Neck radius, cm. */
  radius: number;
  fromPose: boolean;
}

export class NecklaceSolver {
  private filter = new PoseFilter(0.9, 0.01);

  reset() {
    this.filter.reset();
  }

  update(face: FaceState, pose: PoseLandmarkerResult | null, aspect: number, dt: number): NeckState {
    const lm = pose?.landmarks?.[0];
    const wl = pose?.worldLandmarks?.[0];
    const visible = (i: number) => (lm?.[i]?.visibility ?? 0) > 0.5;

    let position: THREE.Vector3;
    let quaternion: THREE.Quaternion;
    let radius: number;
    let fromPose = false;

    if (lm && wl && visible(L_SHOULDER) && visible(R_SHOULDER)) {
      // Shoulders sit about as deep as the head centre; torso yaw comes from the metric world
      // landmarks (origin at the hips, z smaller = closer), so only their difference is used.
      const d = face.depth + 1;
      const half = ((wl[L_SHOULDER].z - wl[R_SHOULDER].z) * 100) / 2;
      const sl = v3(unproject(lm[L_SHOULDER].x, lm[L_SHOULDER].y, d + half, aspect));
      const sr = v3(unproject(lm[R_SHOULDER].x, lm[R_SHOULDER].y, d - half, aspect));
      const mid = sl.clone().add(sr).multiplyScalar(0.5);
      const width = sl.distanceTo(sr);
      position = mid.clone().lerp(face.chin, 0.12);
      const xAxis = sl.clone().sub(sr);
      const yHint = face.chin.clone().sub(position);
      // Build z from x and y, then the frame with y exact-ish.
      const zHint = new THREE.Vector3().crossVectors(xAxis, yHint);
      quaternion = frameYZ(yHint, zHint);
      radius = THREE.MathUtils.clamp(width * 0.16, 4.2, 7.5);
      fromPose = true;
    } else {
      // Fallback: hang the neck frame below the chin using head orientation only.
      const down = new THREE.Vector3(0, -1, 0).applyQuaternion(face.quaternion);
      position = face.chin.clone().addScaledVector(down, 8.5).add(new THREE.Vector3(0, 0, -3));
      const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), face.yaw * 0.5);
      quaternion = yaw;
      const earSpan = face.ears[0].distanceTo(face.ears[1]);
      radius = THREE.MathUtils.clamp(earSpan * 0.38, 4.2, 7.5);
    }

    radius = this.filter.filter(position, quaternion, radius, dt);
    return { position, quaternion, radius, fromPose };
  }
}
