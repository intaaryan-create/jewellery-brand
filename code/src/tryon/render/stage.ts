// three.js stage: camera matched to the tracking model, studio environment for metals,
// depth-only anatomical occluders and lightweight light estimation (docs §4.7–4.9).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CAMERA_VFOV_DEG } from "../math/geometry";
import { occluderDebugMaterial, occluderMaterial } from "./materials";

export type Box = { x0: number; y0: number; x1: number; y1: number };

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(CAMERA_VFOV_DEG, 16 / 9, 0.5, 2000);
  readonly jewel = new THREE.Group();
  readonly occluders = {
    head: new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), occluderMaterial),
    neck: new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), occluderMaterial),
    finger: new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20), occluderMaterial),
    wrist: new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32), occluderMaterial),
  };
  private key = new THREE.DirectionalLight("#ffffff", 1.6);
  private hemi = new THREE.HemisphereLight("#ffffff", "#5a4a40", 0.6);
  private probe = document.createElement("canvas");
  private probeCtx: CanvasRenderingContext2D | null;
  private light = { env: 1, keyX: 0.4, tint: new THREE.Color("#ffffff") };

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    this.key.position.set(2, 4, 5);
    this.scene.add(this.key, this.hemi, this.jewel);
    for (const o of Object.values(this.occluders)) {
      o.renderOrder = -1; // depth first, then jewellery is depth-tested against it
      o.visible = false;
      this.scene.add(o);
    }
    this.probe.width = 32;
    this.probe.height = 18;
    this.probeCtx = this.probe.getContext("2d", { willReadFrequently: true });
  }

  setSize(width: number, height: number) {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setOccluderDebug(on: boolean) {
    for (const o of Object.values(this.occluders)) o.material = on ? occluderDebugMaterial : occluderMaterial;
  }

  /** Place a cylinder occluder between two points. */
  placeCylinder(mesh: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3, radius: number) {
    const dir = to.clone().sub(from);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    mesh.scale.set(radius, dir.length(), radius);
    mesh.visible = true;
  }

  /**
   * Estimate scene lighting from the camera image (5 Hz is plenty): region brightness drives
   * environment intensity, the left/right gradient moves the key light, the frame's chroma tints it.
   */
  estimateLight(source: CanvasImageSource, box: Box | null) {
    const ctx = this.probeCtx;
    if (!ctx) return;
    try {
      ctx.drawImage(source, 0, 0, 32, 18);
    } catch {
      return; // source not ready
    }
    const { data } = ctx.getImageData(0, 0, 32, 18);
    const b = box ?? { x0: 0.25, y0: 0.2, x1: 0.75, y1: 0.8 };
    let l = 0, ln = 0, r = 0, rn = 0, cr = 0, cg = 0, cb = 0;
    for (let y = 0; y < 18; y++)
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4;
        const R = data[i] / 255, G = data[i + 1] / 255, B = data[i + 2] / 255;
        cr += R; cg += G; cb += B;
        const u = (x + 0.5) / 32, v = (y + 0.5) / 18;
        if (u < b.x0 || u > b.x1 || v < b.y0 || v > b.y1) continue;
        const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
        if (u < (b.x0 + b.x1) / 2) { l += Y; ln++; } else { r += Y; rn++; }
      }
    const left = ln ? l / ln : 0.5, right = rn ? r / rn : 0.5;
    const mean = (left + right) / 2;
    const k = 0.25; // exponential smoothing — no flicker
    this.light.env += (THREE.MathUtils.clamp(0.55 + mean * 1.3, 0.55, 1.6) - this.light.env) * k;
    const grad = THREE.MathUtils.clamp((right - left) / Math.max(mean, 0.05), -1, 1);
    this.light.keyX += (grad * 5 - this.light.keyX) * k;
    const n = 32 * 18, m = Math.max(cr, cg, cb) / n || 1;
    const tint = new THREE.Color(cr / n / m, cg / n / m, cb / n / m).lerp(new THREE.Color("#ffffff"), 0.6);
    this.light.tint.lerp(tint, k);

    this.scene.environmentIntensity = this.light.env;
    this.key.position.set(this.light.keyX, 4, 5);
    this.key.intensity = 0.9 + this.light.env;
    this.key.color.copy(this.light.tint);
    this.hemi.color.copy(this.light.tint);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  hideOccluders() {
    for (const o of Object.values(this.occluders)) o.visible = false;
  }

  dispose() {
    this.renderer.dispose();
  }
}
