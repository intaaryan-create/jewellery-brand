import { describe, expect, it } from "vitest";
import { OneEuro } from "./math/oneEuro";
import { Pendulum, G_CM } from "./physics/pendulum";
import { pinholeDepth, project, unproject } from "./math/geometry";

describe("OneEuro", () => {
  it("removes jitter on a still signal", () => {
    const f = new OneEuro(1.2, 0.02);
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31) - 0.5;
    let rawSq = 0, outSq = 0, n = 0;
    for (let i = 0; i < 300; i++) {
      const noise = rand() * 2; // ±1 px uniform noise
      const out = f.filter(10 + noise, 1 / 30);
      if (i > 60) { rawSq += noise ** 2; outSq += (out - 10) ** 2; n++; }
    }
    // RMS jitter must drop by at least 2.5x.
    expect(Math.sqrt(outSq / n)).toBeLessThan(Math.sqrt(rawSq / n) / 2.5);
  });

  it("follows fast motion with little lag", () => {
    const f = new OneEuro(1.2, 0.05);
    let out = 0;
    for (let i = 0; i <= 30; i++) out = f.filter(i * 20, 1 / 30); // 600 px/s
    expect(600 - out).toBeLessThan(60);
  });
});

describe("Pendulum", () => {
  it("swings with the physical period 2π√(L/g)", () => {
    const L = 5;
    const p = new Pendulum(L, 0);
    p.r = { x: Math.sin(0.1) * L, y: -Math.cos(0.1) * L, z: 0 }; // small angle release
    const pivot = { x: 0, y: 0, z: -40 };
    const dt = 1 / 1000;
    const crossings: number[] = [];
    let prev = p.r.x;
    for (let t = 0; t < 3; t += dt) {
      p.step(pivot, dt);
      if (prev > 0 && p.r.x <= 0) crossings.push(t);
      prev = p.r.x;
    }
    const measured = crossings[2] - crossings[1];
    const expected = 2 * Math.PI * Math.sqrt(L / G_CM);
    expect(Math.abs(measured - expected) / expected).toBeLessThan(0.03);
  });

  it("is damped back to rest and keeps its length", () => {
    const p = new Pendulum(4, 5);
    p.nudge(80);
    for (let i = 0; i < 300; i++) p.step({ x: 0, y: 0, z: -40 }, 1 / 60);
    expect(p.angle()).toBeLessThan(0.01);
    expect(Math.hypot(p.r.x, p.r.y, p.r.z)).toBeCloseTo(4, 5);
  });

  it("swings opposite to a sideways head jerk", () => {
    const p = new Pendulum(5, 4);
    p.step({ x: 0, y: 0, z: -40 }, 1 / 60);
    p.step({ x: 0, y: 0, z: -40 }, 1 / 60);
    for (let i = 1; i <= 6; i++) p.step({ x: i * 1.5, y: 0, z: -40 }, 1 / 60); // accelerate right
    expect(p.r.x).toBeLessThan(0); // bob lags behind (to the left)
  });
});

describe("geometry", () => {
  it("unproject and project round-trip", () => {
    const p = unproject(0.3, 0.7, 45, 16 / 9);
    const back = project(p, 16 / 9);
    expect(back.u).toBeCloseTo(0.3, 9);
    expect(back.v).toBeCloseTo(0.7, 9);
  });

  it("recovers hand depth from foreshortened segments", () => {
    const W = 1280, H = 720, aspect = W / H, depth = 38;
    // Synthetic hand: metric points (cm) tilted 50° away from the camera around x.
    const tilt = (50 * Math.PI) / 180;
    const metric = [
      { x: 0, y: 0 }, { x: 3, y: 8 }, { x: -3, y: 7.5 }, { x: 0.5, y: 9 },
    ].map(({ x, y }) => ({ x, y: y * Math.cos(tilt), z: -y * Math.sin(tilt) }));
    const image = metric.map((m) => project({ x: m.x, y: m.y, z: -(depth - m.z) }, aspect));
    const world = metric.map((m) => ({ x: m.x / 100, y: -m.y / 100 })); // metres, y down
    const d = pinholeDepth([[0, 1], [0, 2], [1, 2], [0, 3]], image.map(({ u, v }) => ({ x: u, y: v })), world, W, H);
    // The estimate is the depth of the hand's centroid (world landmarks are centred on the hand).
    const centroid = depth - metric.reduce((s, m) => s + m.z, 0) / metric.length;
    expect(Math.abs(d - centroid) / centroid).toBeLessThan(0.06);
  });
});

describe("HandSolver (synthetic right hand, back to the camera)", async () => {
  const THREE = await import("three");
  const { HandSolver } = await import("./solvers/hand");
  const W = 1280, H = 720, aspect = W / H, DEPTH = 40;
  // Camera-space hand in cm (y up). Back of a right hand faces the camera, so the thumb is image-left.
  const pts: Array<[number, number]> = [[0, -9]];
  const thumb = [[-3, -7], [-4.5, -5], [-5.5, -3], [-6.2, -1.5]];
  const mcps = [[-3, 0], [-1, 0.4], [1, 0.2], [2.8, -0.4]];
  const lens = [[4.2, 2.6, 2.2], [4.6, 2.9, 2.3], [4.4, 2.8, 2.2], [3.4, 2.1, 1.9]];
  thumb.forEach(([x, y]) => pts.push([x, y]));
  mcps.forEach(([x, y], f) => {
    let yy = y;
    pts.push([x, yy]);
    lens[f].forEach((l) => pts.push([x, (yy += l)]));
  });
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const cam = pts.map(([x, y]) => ({ x, y, z: -DEPTH }));
  const landmarks = cam.map((p) => ({ ...project(p, aspect), z: 0, visibility: 1 })).map(({ u, v }) => ({ x: u, y: v, z: 0, visibility: 1 }));
  const worldLandmarks = pts.map(([x, y]) => ({ x: (x - cx) / 100, y: -(y - cy) / 100, z: 0, visibility: 1 }));
  const result = {
    landmarks: [landmarks],
    worldLandmarks: [worldLandmarks],
    handedness: [[{ categoryName: "Left", score: 1, index: 0, displayName: "" }]], // MediaPipe's mirrored label
    handednesses: [],
  };
  const state = new HandSolver().update(result as never, W, H, 1 / 30)!;

  it("recovers metric depth", () => {
    expect(Math.abs(state.depth - DEPTH)).toBeLessThan(1);
  });
  it("puts the ring on the ring finger's proximal phalanx", () => {
    const expected = new THREE.Vector3(1, 0.2 + 0.35 * 4.4, -DEPTH);
    expect(state.ring.position.distanceTo(expected)).toBeLessThan(0.6);
    expect(state.ring.radius).toBeGreaterThan(0.75);
    expect(state.ring.radius).toBeLessThan(1.1);
  });
  it("faces the ring's stone towards the back of the hand (the camera)", () => {
    const top = new THREE.Vector3(0, 0, 1).applyQuaternion(state.ring.quaternion);
    expect(top.z).toBeGreaterThan(0.9);
  });
});

describe("Metrics", async () => {
  const { Metrics } = await import("./metrics");
  it("measures jitter but ignores smooth motion", () => {
    const moving = new Metrics();
    for (let i = 0; i < 30; i++) moving.frame(i * 33, 5, null, { x: i * 12, y: 100 }); // 360 px/s, no noise
    expect(moving.jitter()).toBeLessThan(1e-9);
    const noisy = new Metrics();
    for (let i = 0; i < 30; i++) noisy.frame(i * 33, 5, null, { x: 100 + (i % 2 ? 1 : -1), y: 100 });
    expect(noisy.jitter()).toBeGreaterThan(0.5);
  });
});
