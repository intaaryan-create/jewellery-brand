# Clavion

Storefront for Clavion, a Jaipur jewellery brand, with an in-house real-time 3D virtual try-on for
earrings, necklaces, rings and bangles. React 18 + Vite + Tailwind v4; try-on on three.js and
MediaPipe Tasks Vision, running entirely in the browser.

## Run

```bash
npx pnpm@10 install
npm run dev        # http://localhost:8443
npm test           # engine unit tests (vitest)
npm run typecheck
npm run build
```

Camera access needs `localhost` or HTTPS. Without a camera, the studio accepts an uploaded photo.

## Layout

```
src/tryon/           try-on engine (framework-agnostic, future @clavion/tryon SDK)
  engine.ts          frame loop: source → trackers → solvers → filters → physics → render → metrics
  tracking/          lazy MediaPipe face / hand / pose loader (GPU, CPU fallback)
  solvers/           face (self-calibrating ear lobes), necklace (face + pose), hand (pinhole metric depth)
  physics/           damped spherical pendulum in real units for swinging drops
  math/              One Euro filter, camera model, unprojection
  render/            three.js stage, materials, occluders, light estimation
  assets/            procedural stand-ins for CAD assets (same contract a GLB must meet)
  showcase.ts        hero turntable + catalogue thumbnail renderer
src/app/             storefront (data, state, components)
docs/virtual-try-on/ research study, architecture, algorithms, benchmarks, roadmap
```

## Try-on studio

Open it from the hero or any product's "Try it on". Tools: take a photo, switch camera/photo,
refit ears, "Show what hides it" (renders the depth occluders), and "Performance" (live FPS, tracking
latency p50/p95, camera-to-screen latency, anchor jitter, tracking loss; copy as JSON for benchmarks).
