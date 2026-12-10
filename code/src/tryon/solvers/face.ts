// Head pose + self-calibrating ear-lobe anchors (docs §4.1–4.2).
import * as THREE from "three";
import type { FaceLandmarkerResult, NormalizedLandmark } from "@mediapipe/tasks-vision";
import { TAN_HALF_FOV, unproject } from "../math/geometry";
import { PoseFilter, v3 } from "./common";

/** Contour landmarks closest to each ear (image-left = subject's right ear). */
const EAR_CONTOUR = [234, 454] as const;
const CHIN = 152;
const CALIBRATION_SAMPLES = 45;
const FRONTAL_LIMIT = (20 * Math.PI) / 180;

export interface FaceState {
  /** Filtered face→camera transform (canonical face space, cm). */
  matrix: THREE.Matrix4;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  yaw: number;
  pitch: number;
  depth: number;
  /** Ear-lobe anchors in camera space (cm), [image-left, image-right]. */
  ears: [THREE.Vector3, THREE.Vector3];
  /** Ear-lobe anchors in face-local space. */
  earsLocal: [THREE.Vector3, THREE.Vector3];
  chin: THREE.Vector3;
  calibration: number;
  /** Face bounding box in normalised image coords (for light estimation). */
  box: { x0: number; y0: number; x1: number; y1: number };
}

/** Unproject a face landmark using the head depth from the transform matrix. */
export function unprojectFaceLandmark(lm: NormalizedLandmark, headDepth: number, aspect: number) {
  const widthCm = 2 * headDepth * TAN_HALF_FOV * aspect;
  return v3(unproject(lm.x, lm.y, headDepth + lm.z * widthCm, aspect));
}

export class FaceSolver {
  /** Lobe offset from the ear-contour landmark, face-local cm: (outward, down, back). */
  lobeOffset = new THREE.Vector3(0.2, -3.0, -2.2);

  private filter = new PoseFilter(1.0, 0.012);
  private sums = [new THREE.Vector3(), new THREE.Vector3()];
  private samples = 0;
  private earsLocal: [THREE.Vector3, THREE.Vector3] | null = null;
  /** Last raw pose diagnostics (debug overlay / tests). */
  last = { yaw: 0, pitch: 0, frontal: false, samples: 0 };

  reset(full = false) {
    this.filter.reset();
    if (full) {
      this.samples = 0;
      this.sums.forEach((s) => s.set(0, 0, 0));
      this.earsLocal = null;
    }
  }

  /** `still`: a single photo — one frontal view is all the calibration there will ever be. */
  update(result: FaceLandmarkerResult, aspect: number, dt: number, still = false): FaceState | null {
    const lms = result.faceLandmarks?.[0];
    const mat = result.facialTransformationMatrixes?.[0];
    if (!lms || !mat) return null;

    const raw = new THREE.Matrix4().fromArray(mat.data);
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const s = new THREE.Vector3();
    raw.decompose(position, quaternion, s);
    const euler = new THREE.Euler().setFromQuaternion(quaternion, "YXZ");
    const depth = -position.z;

    // Calibrate the lobes only while the face is near-frontal (contour landmarks reliable).
    const frontal = Math.abs(euler.y) < FRONTAL_LIMIT && Math.abs(euler.x) < FRONTAL_LIMIT;
    if (frontal || !this.earsLocal) {
      const inv = raw.clone().invert();
      const current = EAR_CONTOUR.map((i) => {
        const local = unprojectFaceLandmark(lms[i], depth, aspect).applyMatrix4(inv);
        const sign = Math.sign(local.x) || 1;
        return local.add(new THREE.Vector3(sign * this.lobeOffset.x, this.lobeOffset.y, this.lobeOffset.z));
      }) as [THREE.Vector3, THREE.Vector3];
      if (frontal) {
        if (this.samples < CALIBRATION_SAMPLES) {
          this.samples++;
          current.forEach((c, i) => this.sums[i].add(c));
          this.earsLocal = this.sums.map((sum) => sum.clone().divideScalar(this.samples)) as [THREE.Vector3, THREE.Vector3];
          if (still) this.samples = CALIBRATION_SAMPLES;
        } else {
          this.earsLocal!.forEach((e, i) => e.lerp(current[i], 0.01)); // slow drift tracking
        }
      } else {
        this.earsLocal = current; // provisional until a frontal view arrives
      }
    }

    const scale = this.filter.filter(position, quaternion, s.x, dt);
    const matrix = new THREE.Matrix4().compose(position, quaternion, new THREE.Vector3(scale, scale, scale));
    const ears = this.earsLocal!.map((e) => e.clone().applyMatrix4(matrix)) as [THREE.Vector3, THREE.Vector3];

    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const p of lms) {
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
    }

    this.last = { yaw: euler.y, pitch: euler.x, frontal, samples: this.samples };
    return {
      matrix,
      position,
      quaternion,
      yaw: euler.y,
      pitch: euler.x,
      depth,
      ears,
      earsLocal: this.earsLocal!,
      chin: unprojectFaceLandmark(lms[CHIN], depth, aspect),
      calibration: Math.min(1, this.samples / CALIBRATION_SAMPLES),
      box: { x0, y0, x1, y1 },
    };
  }
}
