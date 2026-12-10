// Metric hand pose without depth (docs §4.3): pinhole depth from in-plane world-landmark lengths.
import * as THREE from "three";
import type { HandLandmarkerResult } from "@mediapipe/tasks-vision";
import { pinholeDepth, unproject } from "../math/geometry";
import { PoseFilter, frameYZ, v3 } from "./common";

const BONES: Array<[number, number]> = [[0, 5], [0, 17], [5, 17], [0, 9]];

export interface HandState {
  ring: { position: THREE.Vector3; quaternion: THREE.Quaternion; radius: number };
  bangle: { position: THREE.Vector3; quaternion: THREE.Quaternion; radius: number; wristRadius: number };
  finger: { from: THREE.Vector3; to: THREE.Vector3 };
  wrist: { from: THREE.Vector3; to: THREE.Vector3; radius: number };
  depth: number;
  box: { x0: number; y0: number; x1: number; y1: number };
}

export class HandSolver {
  /** Indian ring size (circumference − 40 mm). null = estimate from the hand. */
  ringSize: number | null = null;
  private ringFilter = new PoseFilter(1.4, 0.03);
  private bangleFilter = new PoseFilter(1.2, 0.025);

  reset() {
    this.ringFilter.reset();
    this.bangleFilter.reset();
  }

  update(result: HandLandmarkerResult, width: number, height: number, dt: number): HandState | null {
    const lm = result.landmarks?.[0];
    const wl = result.worldLandmarks?.[0];
    if (!lm || !wl) return null;
    const aspect = width / height;
    const depth = pinholeDepth(BONES, lm, wl, width, height);
    if (!Number.isFinite(depth) || depth < 8 || depth > 200) return null;

    const P = lm.map((p, i) => v3(unproject(p.x, p.y, depth + wl[i].z * 100, aspect)));

    // MediaPipe labels handedness for a mirrored (selfie) image; our input is unmirrored.
    const isRight = result.handedness?.[0]?.[0]?.categoryName === "Left";
    const palm = new THREE.Vector3().crossVectors(P[5].clone().sub(P[0]), P[17].clone().sub(P[0]));
    const dorsal = isRight ? palm.negate() : palm;

    // Ring on the ring finger's proximal phalanx (13 = MCP, 14 = PIP).
    const fingerDir = P[14].clone().sub(P[13]);
    const phalanx = fingerDir.length();
    const ringPos = P[13].clone().lerp(P[14], 0.35);
    const ringQ = frameYZ(fingerDir, dorsal);
    let ringR =
      this.ringSize != null
        ? (40 + this.ringSize) / Math.PI / 20 // mm circumference -> cm radius
        : THREE.MathUtils.clamp(0.21 * phalanx, 0.75, 1.1);
    ringR = this.ringFilter.filter(ringPos, ringQ, ringR, dt);

    // Bangle: around the wrist, hanging under gravity because it is larger than the wrist.
    const palmWidth = P[5].distanceTo(P[17]);
    const armDir = P[0].clone().sub(P[9]);
    const wristR = palmWidth * 0.36;
    let bangleR = palmWidth * 0.46;
    const banglePos = P[0].clone().addScaledVector(armDir, 0.18);
    const axis = armDir.clone().normalize();
    const g = new THREE.Vector3(0, -1, 0);
    const sag = g.sub(axis.clone().multiplyScalar(g.dot(axis)));
    if (sag.lengthSq() > 1e-4) banglePos.addScaledVector(sag.normalize(), Math.max(0, bangleR - wristR) * 0.8);
    const bangleQ = frameYZ(armDir, dorsal);
    bangleR = this.bangleFilter.filter(banglePos, bangleQ, bangleR, dt);

    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const p of lm) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }

    return {
      ring: { position: ringPos, quaternion: ringQ, radius: ringR },
      bangle: { position: banglePos, quaternion: bangleQ, radius: bangleR, wristRadius: wristR },
      wrist: {
        from: P[0].clone().addScaledVector(armDir, -0.15),
        to: P[0].clone().addScaledVector(armDir, 1.6),
        radius: wristR,
      },
      finger: { from: P[13].clone().addScaledVector(fingerDir, -0.3), to: P[14].clone().addScaledVector(fingerDir, 0.25) },
      depth,
      box: { x0, y0, x1, y1 },
    };
  }
}
