// TryOnEngine — framework-agnostic runtime: source (camera / photo) → trackers → solvers →
// filters → physics → occluders → render → metrics. See docs §3.2.
import * as THREE from "three";
import type {
  FaceLandmarkerResult,
  HandLandmarkerResult,
  PoseLandmarkerResult,
} from "@mediapipe/tasks-vision";
import { buildAsset, NECK_R, type Drop, type JewelAsset } from "./assets/procedural";
import { project } from "./math/geometry";
import { Metrics } from "./metrics";
import { Pendulum } from "./physics/pendulum";
import { Stage, type Box } from "./render/stage";
import { FaceSolver, type FaceState } from "./solvers/face";
import { HandSolver } from "./solvers/hand";
import { NecklaceSolver } from "./solvers/necklace";
import { DEFAULT_URLS, Vision, type VisionUrls } from "./tracking/vision";
import {
  TRACKERS_FOR,
  type JewelSpec,
  type TryOnMetrics,
  type TryOnStatus,
} from "./types";

export interface TryOnOptions {
  urls?: Partial<VisionUrls>;
  onStatus?: (s: TryOnStatus) => void;
  onMetrics?: (m: TryOnMetrics) => void;
  /** Cap on the processing resolution's long side. */
  maxResolution?: number;
}

type Swing = { drop: Drop; pivotLocal: THREE.Vector3; pendulum: Pendulum };
type Placed =
  | { kind: "earring"; sides: Array<{ stud: THREE.Object3D; swing?: Swing }> }
  | { kind: "necklace"; chain: THREE.Object3D; swing?: Swing; lift: number; fit: number }
  | { kind: "ring" | "bangle"; object: THREE.Object3D };

type VideoFrameMeta = { captureTime?: number; presentationTime?: number; expectedDisplayTime?: number };

const OUTWARD_YAW = THREE.MathUtils.degToRad(35);
const UP = new THREE.Vector3(0, 1, 0);

export class TryOnEngine {
  readonly video = document.createElement("video");
  readonly photo = document.createElement("img");
  readonly canvas = document.createElement("canvas");
  readonly stage: Stage;
  readonly metrics = new Metrics();
  private vision: Vision;
  private face = new FaceSolver();
  private necklace = new NecklaceSolver();
  private hand = new HandSolver();

  private spec: JewelSpec | null = null;
  private placed: Placed | null = null;
  private source: "camera" | "photo" | null = null;
  private stream: MediaStream | null = null;
  private running = false;
  private last = 0;
  private lastTs = 0;
  private frameIndex = 0;
  private lastLight = 0;
  private lastEmit = 0;
  private photoDirty = false;
  private results: {
    face?: FaceLandmarkerResult | null;
    pose?: PoseLandmarkerResult | null;
    hand?: HandLandmarkerResult | null;
  } = {};
  private status: TryOnStatus = { phase: "idle", tracking: false, calibration: 0 };
  private wasTracking = false;
  private specToken = 0;

  constructor(
    readonly container: HTMLElement,
    private opts: TryOnOptions = {},
  ) {
    this.vision = new Vision({ ...DEFAULT_URLS, ...opts.urls });
    for (const el of [this.video, this.photo, this.canvas]) {
      Object.assign(el.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
      container.appendChild(el);
    }
    this.photo.style.display = "none";
    this.photo.alt = "";
    this.video.playsInline = true;
    this.video.muted = true;
    this.stage = new Stage(this.canvas);
    const gl = this.stage.renderer.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    this.metrics.gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "WebGL";
  }

  // ─── Sources ────────────────────────────────────────────────────────────────

  async startCamera() {
    this.setStatus({ phase: "loading", message: "Starting your camera" });
    this.stopStream();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    } catch (err) {
      const denied = err instanceof DOMException && err.name === "NotAllowedError";
      this.setStatus({
        phase: "error",
        message: denied
          ? "Camera access is blocked. Allow it in your browser's site settings, or upload a photo instead."
          : "No camera was found. Upload a photo instead.",
      });
      throw err;
    }
    this.video.srcObject = this.stream;
    await this.video.play();
    this.source = "camera";
    this.setMirrored(true, "cover");
    this.video.style.display = "";
    this.photo.style.display = "none";
    this.resetTracking(true);
    this.begin();
  }

  async startPhoto(url: string) {
    this.stopStream();
    this.photo.crossOrigin = "anonymous";
    this.photo.src = url;
    await this.photo.decode();
    this.source = "photo";
    this.setMirrored(false, "contain");
    this.photo.style.display = "";
    this.video.style.display = "none";
    this.photoDirty = true;
    this.resetTracking(true);
    this.begin();
  }

  private setMirrored(mirrored: boolean, fit: "cover" | "contain") {
    for (const el of [this.video, this.photo, this.canvas]) {
      el.style.transform = mirrored ? "scaleX(-1)" : "";
      el.style.objectFit = fit;
    }
  }

  private begin() {
    if (this.spec) void this.setJewel(this.spec);
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.schedule();
  }

  // ─── Product ────────────────────────────────────────────────────────────────

  async setJewel(spec: JewelSpec) {
    const token = ++this.specToken;
    const categoryChanged = this.spec?.category !== spec.category;
    this.spec = spec;
    this.mount(buildAsset(spec), spec);
    if (!this.source) return;
    this.setStatus({ phase: "loading", message: "Loading the tracker for this piece" });
    try {
      await this.vision.ensure(TRACKERS_FOR[spec.category], this.source === "camera" ? "VIDEO" : "IMAGE");
    } catch (err) {
      console.error(err);
      this.setStatus({ phase: "error", message: "The tracking model could not load. Check your connection and try again." });
      return;
    }
    if (token !== this.specToken) return;
    this.metrics.delegate = this.vision.delegate;
    if (categoryChanged) this.resetTracking(false);
    this.photoDirty = true;
    this.setStatus({ phase: "running", message: undefined });
  }

  private mount(asset: JewelAsset, spec: JewelSpec) {
    this.clearJewel();
    const g = this.stage.jewel;
    const swing = (drop: Drop | undefined, pivotLocal?: THREE.Vector3, maxFwd?: number): Swing | undefined => {
      if (!drop) return;
      const p = pivotLocal ?? drop.object.position.clone();
      drop.object.position.set(0, 0, 0);
      g.add(drop.object);
      return { drop, pivotLocal: p, pendulum: new Pendulum(drop.length, 4.5, maxFwd) };
    };
    if (asset.kind === "earring") {
      const second = buildAsset(spec);
      if (second.kind !== "earring") return;
      const sides = [asset, second].map((a) => {
        g.add(a.stud);
        return { stud: a.stud, swing: swing(a.drop) };
      });
      this.placed = { kind: "earring", sides };
    } else if (asset.kind === "necklace") {
      g.add(asset.chain);
      this.placed = {
        kind: "necklace",
        chain: asset.chain,
        swing: swing(asset.pendant, asset.pendantAnchor, 0.35),
        lift: asset.lift ?? 0,
        fit: asset.fit ?? 1,
      };
    } else {
      g.add(asset.object);
      this.placed = { kind: asset.kind, object: asset.object };
    }
    g.visible = false;
  }

  private clearJewel() {
    const g = this.stage.jewel;
    g.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) o.geometry.dispose(); // materials are shared/cached
    });
    g.clear();
    this.placed = null;
  }

  // ─── Options ────────────────────────────────────────────────────────────────

  setRingSize(size: number | null) {
    this.hand.ringSize = size;
  }

  setDebugOccluders(on: boolean) {
    this.stage.setOccluderDebug(on);
  }

  /** Forget the ear-lobe calibration (e.g. a different person steps in). */
  recalibrate() {
    this.resetTracking(true);
  }

  private resetTracking(full: boolean) {
    this.face.reset(full);
    this.necklace.reset();
    this.hand.reset();
    this.metrics.reset();
    this.results = {};
    this.resetSwings();
  }

  private resetSwings() {
    const p = this.placed;
    if (!p) return;
    if (p.kind === "earring") p.sides.forEach((s) => s.swing?.pendulum.reset());
    if (p.kind === "necklace") p.swing?.pendulum.reset();
  }

  // ─── Frame loop ─────────────────────────────────────────────────────────────

  private schedule() {
    if (!this.running) return;
    if (this.source === "camera" && "requestVideoFrameCallback" in this.video) {
      this.video.requestVideoFrameCallback((now, meta) => this.tick(now, meta as VideoFrameMeta));
    } else {
      requestAnimationFrame((now) => this.tick(now));
    }
  }

  private tick(now: number, meta?: VideoFrameMeta) {
    if (!this.running) return;
    try {
      this.frame(now, meta);
    } catch (err) {
      console.error("[tryon] frame failed", err);
    }
    this.schedule();
  }

  private frame(now: number, meta?: VideoFrameMeta) {
    const dt = Math.min(0.1, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    const camera = this.source === "camera";
    const src = camera ? this.video : this.photo;
    const W = camera ? this.video.videoWidth : this.photo.naturalWidth;
    const H = camera ? this.video.videoHeight : this.photo.naturalHeight;
    if (!W || !H || !this.spec || this.status.phase !== "running") {
      this.stage.render();
      return;
    }
    const max = this.opts.maxResolution ?? 1280;
    const k = Math.min(1, max / Math.max(W, H));
    const w = Math.round(W * k), h = Math.round(H * k);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.stage.setSize(w, h);
      this.metrics.resolution = `${w}×${h}`;
    }
    const aspect = W / H;

    // 1) Trackers — only what the product needs; pose at half rate.
    const kinds = TRACKERS_FOR[this.spec.category];
    let inference = 0;
    if (camera || this.photoDirty) {
      const t0 = performance.now();
      const ts = (this.lastTs = Math.max(this.lastTs + 1, Math.round(now)));
      const v = this.vision;
      if (kinds.includes("face") && v.face)
        this.results.face = camera ? v.face.detectForVideo(src, ts) : v.face.detect(src);
      if (kinds.includes("pose") && v.pose && (!camera || this.frameIndex % 2 === 0 || !this.results.pose))
        this.results.pose = camera ? v.pose.detectForVideo(src, ts) : v.pose.detect(src);
      if (kinds.includes("hand") && v.hand)
        this.results.hand = camera ? v.hand.detectForVideo(src, ts) : v.hand.detect(src);
      inference = performance.now() - t0;
      this.photoDirty = false;
    }
    this.frameIndex++;

    // 2) Solve + place.
    const placement = this.place(aspect, W, H, dt);
    const tracking = placement.anchor != null;
    this.stage.jewel.visible = tracking;
    if (tracking && !this.wasTracking) this.resetSwings();
    this.wasTracking = tracking;

    // 3) Light estimate at 5 Hz.
    if (now - this.lastLight > 200) {
      this.stage.estimateLight(src, placement.box);
      this.lastLight = now;
    }

    this.stage.render();

    // 4) Metrics.
    const captured = meta?.captureTime ?? meta?.presentationTime;
    const latency = camera && captured ? performance.now() - captured : null;
    const anchorPx = placement.anchor
      ? (({ u, v }) => ({ x: u * w, y: v * h }))(project(placement.anchor, aspect))
      : null;
    this.metrics.frame(now, inference, latency, anchorPx);

    if (tracking !== this.status.tracking || Math.abs(placement.calibration - this.status.calibration) > 0.05)
      this.setStatus({ tracking, calibration: placement.calibration });
    if (now - this.lastEmit > 500) {
      this.lastEmit = now;
      this.opts.onMetrics?.(this.metrics.snapshot());
    }
  }

  private place(aspect: number, W: number, H: number, dt: number): {
    anchor: THREE.Vector3 | null;
    box: Box | null;
    calibration: number;
  } {
    const p = this.placed;
    const none = { anchor: null, box: null, calibration: this.status.calibration };
    if (!p) return none;
    this.stage.hideOccluders();

    if (p.kind === "earring" || p.kind === "necklace") {
      const face = this.results.face ? this.face.update(this.results.face, aspect, dt, this.source === "photo") : null;
      if (!face) return none;
      this.placeHeadOccluders(face);
      if (p.kind === "earring") {
        p.sides.forEach((side, i) => {
          const sign = Math.sign(face.earsLocal[i].x) || 1;
          const q = face.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, sign * OUTWARD_YAW));
          side.stud.position.copy(face.ears[i]);
          side.stud.quaternion.copy(q);
          if (side.swing) this.swing(side.swing, face.ears[i], q, 1, dt);
        });
        return { anchor: face.ears[0], box: face.box, calibration: face.calibration };
      }
      const neck = this.necklace.update(face, this.results.pose ?? null, aspect, dt);
      const s = (neck.radius / NECK_R) * p.fit;
      const yAxis = UP.clone().applyQuaternion(neck.quaternion);
      const origin = neck.position.clone().addScaledVector(yAxis, p.lift);
      p.chain.position.copy(origin);
      p.chain.quaternion.copy(neck.quaternion);
      p.chain.scale.setScalar(s);
      // Elliptical neck + trapezius occluder matching the strand's 1.35:1 footprint.
      const occ = this.stage.occluders.neck;
      occ.position.copy(origin).addScaledVector(yAxis, 4);
      occ.quaternion.copy(neck.quaternion);
      occ.scale.set(NECK_R * s * 1.3, 14, NECK_R * s * 0.97);
      occ.visible = true;
      if (p.swing) this.swing(p.swing, origin, neck.quaternion, s, dt);
      return { anchor: origin, box: face.box, calibration: 1 };
    }

    const hand = this.results.hand ? this.hand.update(this.results.hand, W, H, dt) : null;
    if (!hand) return none;
    if (p.kind === "ring") {
      p.object.position.copy(hand.ring.position);
      p.object.quaternion.copy(hand.ring.quaternion);
      p.object.scale.setScalar(hand.ring.radius);
      this.stage.placeCylinder(this.stage.occluders.finger, hand.finger.from, hand.finger.to, hand.ring.radius * 0.97);
      return { anchor: hand.ring.position, box: hand.box, calibration: 1 };
    }
    p.object.position.copy(hand.bangle.position);
    p.object.quaternion.copy(hand.bangle.quaternion);
    p.object.scale.setScalar(hand.bangle.radius);
    this.stage.placeCylinder(this.stage.occluders.wrist, hand.wrist.from, hand.wrist.to, hand.wrist.radius);
    return { anchor: hand.bangle.position, box: hand.box, calibration: 1 };
  }

  /** Head ellipsoid + neck cylinder in the calibrated face frame (hide far-side earrings). */
  private placeHeadOccluders(face: FaceState) {
    const [a, b] = face.earsLocal;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const half = Math.abs(a.x - b.x) / 2;
    const head = this.stage.occluders.head;
    head.position.copy(mid.clone().add(new THREE.Vector3(0, 4.5, 0.6)).applyMatrix4(face.matrix));
    head.quaternion.copy(face.quaternion);
    head.scale.set(half * 0.95, 12, 10.5);
    head.visible = true;
    const top = mid.clone().add(new THREE.Vector3(0, -0.5, -0.5)).applyMatrix4(face.matrix);
    const bottom = mid.clone().add(new THREE.Vector3(0, -22, -1.5)).applyMatrix4(face.matrix);
    this.stage.placeCylinder(this.stage.occluders.neck, top, bottom, half * 0.72);
  }

  /** Drive a swinging part: pivot in world, gravity in camera space, orientation follows the bob. */
  private swing(s: Swing, origin: THREE.Vector3, q: THREE.Quaternion, scale: number, dt: number) {
    const pivot = s.pivotLocal.clone().multiplyScalar(scale).applyQuaternion(q).add(origin);
    const r = s.pendulum.step(pivot, dt);
    const bob = new THREE.Vector3(r.x, r.y, r.z).normalize();
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
    s.drop.object.position.copy(pivot);
    s.drop.object.quaternion.setFromUnitVectors(down, bob).multiply(q);
    s.drop.object.scale.setScalar(scale);
  }

  // ─── Output ─────────────────────────────────────────────────────────────────

  /** PNG of the composed look, as the user sees it (mirrored for the selfie camera). */
  snapshot(): string {
    const w = this.canvas.width, h = this.canvas.height;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const ctx = out.getContext("2d")!;
    if (this.source === "camera") {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this.source === "camera" ? this.video : this.photo, 0, 0, w, h);
    this.stage.render(); // the WebGL buffer is only valid right after a render
    ctx.drawImage(this.canvas, 0, 0, w, h);
    return out.toDataURL("image/png");
  }

  private setStatus(patch: Partial<TryOnStatus>) {
    this.status = { ...this.status, ...patch };
    this.opts.onStatus?.(this.status);
  }

  private stopStream() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  dispose() {
    this.running = false;
    this.stopStream();
    this.clearJewel();
    this.vision.close();
    this.stage.dispose();
    this.video.remove();
    this.photo.remove();
    this.canvas.remove();
  }
}
