// Product presentation built on the same assets, materials and physics as the try-on:
// an interactive turntable (storefront hero) and a thumbnail renderer (catalogue images).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildAsset, type JewelAsset } from "./assets/procedural";
import { Pendulum } from "./physics/pendulum";
import type { JewelSpec } from "./types";

function makeRenderer(canvas?: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: !canvas });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;
  return renderer;
}

function studio(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight("#fff4e6", 2.2);
  key.position.set(3, 5, 6);
  scene.add(key, new THREE.HemisphereLight("#ffffff", "#40302a", 0.5));
  return scene;
}

/** Arrange an asset at rest for display; returns the root and an optional swinging part. */
function pose(asset: JewelAsset) {
  const root = new THREE.Group();
  let drop: { object: THREE.Object3D; length: number; pivot: THREE.Vector3 } | undefined;
  if (asset.kind === "earring") {
    root.add(asset.stud);
    if (asset.drop) {
      drop = { ...asset.drop, pivot: asset.drop.object.position.clone() };
      root.add(asset.drop.object);
    }
  } else if (asset.kind === "necklace") {
    root.add(asset.chain);
    if (asset.pendant && asset.pendantAnchor) {
      asset.pendant.object.position.copy(asset.pendantAnchor);
      root.add(asset.pendant.object);
    }
    root.rotation.x = 0.45;
  } else {
    root.add(asset.object);
    root.rotation.set(-1.0, 0.5, 0);
  }
  return { root, drop };
}

function frame(camera: THREE.PerspectiveCamera, object: THREE.Object3D, padding = 1.25) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const fitH = size.y / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const fitW = size.x / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.aspect;
  const dist = Math.max(fitH, fitW) * padding + size.z / 2;
  camera.position.set(center.x, center.y, center.z + dist);
  camera.lookAt(center);
  camera.near = dist / 100;
  camera.far = dist * 10;
  camera.updateProjectionMatrix();
  return center;
}

/** Interactive turntable: the piece follows the pointer and its drop swings with real physics. */
export class Showcase {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  private root = new THREE.Group();
  private drop?: { object: THREE.Object3D; pivot: THREE.Vector3 };
  private pendulum?: Pendulum;
  private target = { yaw: 0, x: 0 };
  private state = { yaw: 0, x: 0 };
  private raf = 0;
  private last = 0;
  private visible = true;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private canvas: HTMLCanvasElement, spec: JewelSpec) {
    this.renderer = makeRenderer(canvas);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene = studio(this.renderer);
    this.scene.add(this.root);
    this.setSpec(spec);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible) this.loop(performance.now());
    });
    this.io.observe(canvas);
    canvas.addEventListener("pointermove", this.onPointer);
    canvas.addEventListener("pointerleave", this.onLeave);
    this.resize();
  }

  setSpec(spec: JewelSpec) {
    this.root.clear();
    const { root, drop } = pose(buildAsset(spec));
    this.root.add(root);
    this.drop = drop;
    this.pendulum = drop ? new Pendulum(drop.length, 2.2) : undefined;
    this.resize();
  }

  private onPointer = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    this.target.yaw = nx * 0.9;
    this.target.x = nx * 0.6;
  };

  private onLeave = () => {
    this.target.yaw = 0;
    this.target.x = 0;
  };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.root.rotation.y = 0;
    frame(this.camera, this.root, 1.45);
    this.render();
  }

  private loop = (now: number) => {
    cancelAnimationFrame(this.raf);
    if (!this.visible) return;
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    const idle = this.reduced ? 0 : Math.sin(now / 2400) * 0.35;
    this.state.yaw += (this.target.yaw + idle - this.state.yaw) * Math.min(1, dt * 4);
    this.state.x += (this.target.x - this.state.x) * Math.min(1, dt * 6);
    this.root.rotation.y = this.state.yaw;
    this.root.position.x = this.state.x;
    this.root.updateMatrixWorld();
    if (this.drop && this.pendulum) {
      // The pivot moves with the piece; the pendulum feels that motion.
      const pivot = this.drop.pivot.clone().applyMatrix4(this.root.matrixWorld);
      const r = this.pendulum.step(pivot, dt);
      this.drop.object.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(r.x, r.y, r.z).normalize());
      // Counter the root's yaw so the swing reads in world space.
      this.drop.object.quaternion.premultiply(this.root.quaternion.clone().invert()).multiply(this.root.quaternion);
    }
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.visible = false;
    this.ro.disconnect();
    this.io.disconnect();
    this.canvas.removeEventListener("pointermove", this.onPointer);
    this.canvas.removeEventListener("pointerleave", this.onLeave);
    this.renderer.dispose();
  }
}

/** Render catalogue thumbnails from the try-on assets (one source of truth for imagery and AR). */
export function renderThumbnails(specs: Array<{ key: string; spec: JewelSpec }>, size = 512) {
  const renderer = makeRenderer();
  renderer.setSize(size, size, false);
  const scene = studio(renderer);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const out = new Map<string, string>();
  for (const { key, spec } of specs) {
    const { root } = pose(buildAsset(spec));
    if (spec.category === "earring") {
      // A pair, slightly turned.
      const pair = new THREE.Group();
      const twin = pose(buildAsset(spec)).root;
      root.position.x = -1.5;
      root.rotation.y = 0.35;
      twin.position.x = 1.5;
      twin.rotation.y = -0.35;
      pair.add(root, twin);
      scene.add(pair);
      frame(camera, pair, 1.3);
      renderer.render(scene, camera);
      scene.remove(pair);
    } else {
      scene.add(root);
      frame(camera, root, 1.3);
      renderer.render(scene, camera);
      scene.remove(root);
    }
    out.set(key, renderer.domElement.toDataURL("image/png"));
    root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
