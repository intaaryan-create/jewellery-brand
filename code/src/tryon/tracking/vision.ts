// Lazy MediaPipe Tasks loader. Only the trackers the current product needs are downloaded.
// URLs are overridable so a SaaS tenant (or an offline build) can self-host wasm + models.
import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
} from "@mediapipe/tasks-vision";
import type { TrackerKind } from "../types";

export interface VisionUrls {
  wasm: string;
  face: string;
  hand: string;
  pose: string;
}

const MODELS = "https://storage.googleapis.com/mediapipe-models";
export const DEFAULT_URLS: VisionUrls = {
  // Keep in step with the installed @mediapipe/tasks-vision version.
  wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm",
  face: `${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
  hand: `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
  pose: `${MODELS}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
};

export type Mode = "VIDEO" | "IMAGE";
type Landmarker = FaceLandmarker | HandLandmarker | PoseLandmarker;

export class Vision {
  face?: FaceLandmarker;
  hand?: HandLandmarker;
  pose?: PoseLandmarker;
  delegate: "GPU" | "CPU" = "GPU";
  private fileset?: Promise<Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>>;
  private pending = new Map<TrackerKind, Promise<void>>();
  private modes = new Map<TrackerKind, Mode>();

  constructor(private urls: VisionUrls = DEFAULT_URLS) {}

  /** Load (once) every tracker in `kinds` and switch them to `mode`. */
  async ensure(kinds: TrackerKind[], mode: Mode) {
    await Promise.all(kinds.map((k) => this.load(k)));
    await Promise.all(
      kinds.map(async (k) => {
        if (this.modes.get(k) === mode) return;
        await this[k]!.setOptions({ runningMode: mode });
        this.modes.set(k, mode);
      }),
    );
  }

  private load(kind: TrackerKind) {
    if (!this.pending.has(kind)) this.pending.set(kind, this.create(kind));
    return this.pending.get(kind)!;
  }

  private async create(kind: TrackerKind) {
    this.fileset ??= FilesetResolver.forVisionTasks(this.urls.wasm);
    const fileset = await this.fileset;
    const make = (delegate: "GPU" | "CPU"): Promise<Landmarker> => {
      const baseOptions = { modelAssetPath: this.urls[kind], delegate };
      if (kind === "face")
        return FaceLandmarker.createFromOptions(fileset, {
          baseOptions,
          runningMode: "VIDEO",
          numFaces: 1,
          outputFacialTransformationMatrixes: true,
          outputFaceBlendshapes: false,
        });
      if (kind === "hand")
        return HandLandmarker.createFromOptions(fileset, {
          baseOptions,
          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.6,
          minTrackingConfidence: 0.5,
        });
      return PoseLandmarker.createFromOptions(fileset, { baseOptions, runningMode: "VIDEO", numPoses: 1 });
    };
    let lm: Landmarker;
    try {
      lm = await make(this.delegate);
    } catch (err) {
      // Some GPUs / browsers (and headless contexts) can't run the GPU delegate.
      console.warn(`[tryon] ${kind}: GPU delegate failed, using CPU`, err);
      this.delegate = "CPU";
      lm = await make("CPU");
    }
    (this as Record<TrackerKind, Landmarker | undefined>)[kind] = lm;
    this.modes.set(kind, "VIDEO");
  }

  close() {
    this.face?.close();
    this.hand?.close();
    this.pose?.close();
  }
}
