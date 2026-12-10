# Clavion Virtual Try-On — research study and technical architecture

Status: v1 (December 2026). Author: Clavion engineering.
Scope: how Lenskart's eyewear try-on works (from public evidence only), what that teaches us, and the
architecture of Clavion's own real-time jewellery try-on engine (`src/tryon/`).

> Ground rule for this document. Every statement about Lenskart is tagged:
> **[V] verified** — stated in a primary or reputable public source (linked);
> **[R] reported** — stated by a secondary source, not independently confirmed;
> **[I] inferred** — our engineering inference from observable behaviour, patents or first principles.
> We have no access to Lenskart's code, models or internal documents and claim none.

---

## 1. Lenskart's virtual try-on — what is publicly known

### 1.1 Provenance of the technology

| Claim | Tag | Source |
|---|---|---|
| Lenskart's 3D try-on was supplied by **Ditto Technologies** (US) and was live on Lenskart's web and app by 2016. | V | [Business Standard / PTI, 2017](https://www.business-standard.com/article/pti-stories/lenskart-invests-1-mn-in-us-start-up-ditto-117092600874_1.html), [Inc42](https://inc42.com/buzz/lenskart-ditto-3d-face-modelling) |
| In Sept 2017 Lenskart invested **US$1M for a minority stake** in Ditto (not an acquisition). | V | same as above, [Entrackr](https://entrackr.com/2017/09/lenskart-invests-rs-6-5-crore-in-ditto/) |
| The founder described it as patented 3D try-on letting customers view frames at **180° angles**, built by recording the face from multiple angles. | V | [Entrackr](https://entrackr.com/2017/09/lenskart-invests-rs-6-5-crore-in-ditto/) |
| Ditto was **acquired by Fittingbox** (France) in Oct 2023. | R | [Wikipedia — DITTO](https://en.wikipedia.org/wiki/DITTO) |
| Lenskart's try-on later evolved into an in-house AI capability. | R | [MarkHub24](https://www.markhub24.com/post/lenskart-s-3d-virtual-try-on-technology-as-a-market-making-strategy-in-indian-eyewear-retail) |
| Lenskart's tool scans the face to identify **face shape and face width** and recommends frame sizes. | V | [Lenskart blog](https://blog.lenskart.com/lenskart-virtual-ar-experience-buying-eyewear-online-just-got-easier-a6ff42a65596), [Spectacular by Lenskart](https://spectacular-blog.lenskart.com/spectacular-blog-lenskart-com-basic-guide-to-use-lenskart-virtual-ar-tool/) |
| ~38.6M virtual try-ons and ~37.9M face/size measurements in India in FY25 (attributed to the DRHP). | R | [MarkHub24](https://www.markhub24.com/post/lenskart-s-ai-based-face-measurement-turning-fit-uncertainty-into-a-proprietary-data-asset) |
| "99% fit accuracy", "10,000+ facial points". | R, marketing — conflicting, not used | [BrewMyApp](https://www.brewmyapp.io/blog/case-study-lenskart), [Upraised](https://www.upraised.co/blog/lenskart-ai-ar-powered-try-on/) |

### 1.2 Patent trail (Ditto Technologies, the original supplier)

Patents describe *claimed* methods; they do not prove what runs in production today.

| Patent | What it claims (paraphrased) | Tag |
|---|---|---|
| [US9286715B2](https://www.google.ca/patents/US9286715) — *Adjusting a virtual try-on* | Adjusting a rendered product on a user model after placement (position/fit corrections). | V |
| [US9311746B2](https://patents.google.com/patent/US9311746B2/de) — *Generating a 3-D model of a virtual try-on product* | Building the 3D product model used in try-on. | V |
| [US10147233B2](https://patents.google.com/patent/US10147233) — *Generating a 3-D model of a user for a virtual try-on product* | Reconstructing a 3D head/face model of the user from captured images, then interfacing it with a 3D glasses model. | V |
| [CA3171478](https://brevets-patents.ic.gc.ca/opic-cipo/cpd/eng/patent/3171478/summary.html) | Generate a face model, render the frame from it, overlay on new camera frames; dependent claims scale the face model by **unprojecting 3D feature points from a depth image** onto a head model. | V |
| US application 18/311,678 — *Scaling using estimated facial features* (2023) | Metric scale from statistically estimated facial features rather than a reference object. | R (title/filing only seen) |

### 1.3 Observable behaviour (anyone can verify on lenskart.com / the app)

1. **Two experiences.** A *live camera* mode where frames follow the head in real time, and a
   *3D try-on* mode that first asks for a short guided capture (face straight, then turn left/right),
   after which the user swipes through many frames on a *scrubbable* rotating view of their own head. [V by use; UX audit: [UX Planet](https://uxplanet.org/ux-audit-of-lenskart-3d-try-on-and-ditto-e20511dd27e8)]
2. **Face analysis output**: face shape label + frame width recommendation. [V]
3. **Occlusion**: temples disappear behind the head/ears when the head turns. [V by use]
4. **No noticeable sway**: frames are rigid — one 6-DoF head pose is sufficient. [V by use]

### 1.4 Inferred architecture of Lenskart's try-on [I]

```
 Capture (guided head-turn video, ~3–5 s)
   │
   ├─ per-frame face detection + dense landmarks (≈400–500 pts class models)
   ├─ head pose per frame: PnP between 2D landmarks and a 3D head template
   ├─ metric scale: estimated facial features (iris ≈ 11.7 mm, inter-pupil, face width) or depth
   └─ user head model (template morphed to the user) ──┐
                                                       ▼
 Catalogue (thousands of frames as lightweight 3D models, pre-authored materials)
                                                       ▼
 Render frames into each captured video frame (with head-proxy depth occlusion and a soft contact shadow)
   → the "180° view" is a scrub through captured frames, so lighting is the real lighting of the video
 Live mode: lighter on-device face mesh + pose, render each camera frame
 Analytics: face width (cm) → size bucket; face shape classifier on landmark ratios
```

Why we believe this:
- The "record your face from several angles, then browse at 180°" flow matches the patents' *build a user
  model, then render products onto captured frames* claims, and explains why switching frames is instant
  after capture (no new capture needed, only re-rendering).
- Frame-width recommendations require metric scale; the scaling patent titles and the depth/unprojection
  claims indicate scale from facial features/depth, not from a credit-card reference.
- Temple occlusion requires a head depth proxy — a template head rendered to depth only is the standard
  technique (an "occluder").

### 1.5 What this means for jewellery (the key insight)

Eyewear is the *easiest* try-on category: a rigid object on a rigid head, one pose. Jewellery breaks every one of those assumptions:

| Problem | Eyewear | Jewellery |
|---|---|---|
| Anchor landmarks | Nose bridge/eyes — dense, well tracked | Ear lobes are **outside** most face meshes and often hidden by hair; neck/clavicle has **no dense landmark model**; fingers are small, fast, self-occluding |
| Dynamics | Rigid | Jhumkas, chandbalis and pendants **swing**; bangles **slide and hang** under gravity |
| Occlusion | Head hides temples | Head/jaw/neck hide earrings; hair covers lobes; neck hides back of chain; finger hides back of ring band; wrist hides back of bangle |
| Scale | Face width | Ring size (±0.4 mm matters), bangle diameter, necklace length on the body |
| Materials | Acetate, matte metal | Polished gold (high-frequency specular), kundan glass, pearls, enamel — needs an environment map and correct tone mapping or it looks like plastic |

So we do **not** copy the eyewear pipeline. We re-use the general idea (landmarks → metric pose → occluders → PBR render) and add what jewellery needs.

---

## 2. Technology evaluation

### 2.1 Tracking

| Option | Verdict | Notes |
|---|---|---|
| **MediaPipe Tasks Vision (web)** — Face Landmarker (478 pts + facial transformation matrix in cm), Hand Landmarker (21 pts image + metric world), Pose Landmarker (33 pts) | **Chosen** | On-device (privacy: frames never leave the browser), WASM + GPU delegate, Apache-2.0, maintained by Google. The face matrix is metric (canonical model in cm) under a virtual perspective camera with 63° vertical FOV ([MediaPipe 3D Face Transform](https://developers.googleblog.com/en/mediapipe-3d-face-transform/), [face_mesh d.ts](https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/index.d.ts)). Hand Landmarker lists ring/watch try-on as a use case ([docs](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)). |
| TensorFlow.js face-landmarks-detection | Fallback only | Same model family, heavier runtime. |
| OpenCV.js `solvePnP` on a custom template | Not needed | MediaPipe already outputs the pose matrix; PnP would duplicate it. Kept as a technique for non-face anchors (see §4.3, we use a closed-form pinhole equivalent for hands). |
| Commercial SDKs (Perfect Corp, Banuba, 8th Wall, Camweara, Mirrar) | Rejected for core | Per-call licensing, black box, conflicts with the goal of a Clavion-owned SaaS. Useful as *benchmarks* for our metrics. |
| Native ARKit/ARCore | Later (Phase 5) | Better depth + lighting, but app-store only. The engine's solver layer is platform-agnostic so it can be ported. |

### 2.2 Rendering

| Option | Verdict | Notes |
|---|---|---|
| **three.js (WebGL2)** | **Chosen** | Mature PBR (`MeshPhysicalMaterial`: clearcoat, sheen, iridescence, transmission), PMREM environment maps, glTF/Draco/KTX2 loaders, small enough to lazy-load. |
| Babylon.js | Viable | Heavier bundle; no clear win for our case. |
| react-three-fiber | Not in core | Nice for app UI, but the engine must be framework-agnostic so that it ships as an embeddable SDK. |
| WebGPU | Later | three.js WebGPU renderer is maturing; we keep the renderer behind one module (`render/stage.ts`) so we can switch. |

### 2.3 Content pipeline (CAD → try-on asset)

Jewellery is designed in **Rhino + MatrixGold / RhinoGold / JewelCAD** (NURBS, `.3dm`) or ZBrush (sculpt) and
exported as STL for casting. STL has no materials and is often 1–5M triangles — unusable on a phone.

Pipeline we adopt (Blender as the open, scriptable hub):

1. **Import**: `.3dm` (Rhino importer / rhino3dm) or STL/OBJ. Keep NURBS → mesh at a controlled tolerance (0.01 mm chordal).
2. **Split by material layer**: metal, each stone type, enamel, pearls. CAD layers usually already separate these.
3. **Stones are not geometry**: replace faceted stone meshes with an instanced low-poly gem (≈ 60–200 tris) and a gem material; cuts the triangle count by 80–90%.
4. **Decimate metal** (planar + collapse) to a budget: earring ≤ 15k tris, ring ≤ 20k, necklace ≤ 60k (instanced links/elements), bangle ≤ 25k. Bake the high-poly normal map onto the low-poly.
5. **Origin & units**: metres → our engine uses **centimetres**; place the pivot at the physical hanging point (ear hook / chain loop) — the physics module swings around it.
6. **Materials**: glTF PBR metal/rough + `KHR_materials_clearcoat`, `KHR_materials_sheen` (pearls), `KHR_materials_iridescence`, `KHR_materials_transmission` + `KHR_materials_ior` / `dispersion` (gems, desktop tier only).
7. **Compression**: `gltf-transform` → Draco or Meshopt geometry, KTX2/Basis textures; target **≤ 1.5 MB per SKU**.
8. **Metadata** (`clavion.tryon.json` alongside each GLB): category, anchor type, drop length, hinge axes, physical size (inner ring diameter, bangle diameter), material variants per colour SKU.

Today's prototype ships **procedural** stand-ins (`src/tryon/assets/procedural.ts`) built from the same rules
(pivot at the hook, sizes in cm, instanced stones) so the engine is exercised end-to-end before CAD assets exist.
Real GLBs drop in through the same `JewelAsset` interface.

---

## 3. Clavion architecture

### 3.1 Module map (implemented in `src/tryon/`)

```
src/tryon/                       ← framework-agnostic engine (no React), future "@clavion/tryon" SDK
├── index.ts                     public API: createTryOn(), types
├── engine.ts                    TryOnEngine: camera/photo source, frame loop, scheduling, metrics
├── types.ts                     JewelSpec, Anchor, metrics types
├── tracking/vision.ts           lazy MediaPipe loader (face / hand / pose), GPU→CPU fallback, self-hostable URLs
├── solvers/
│   ├── face.ts                  head pose, self-calibrating ear-lobe anchors, head/neck occluder pose
│   ├── necklace.ts              neck-base frame from face + pose fusion, torso yaw, neck radius
│   └── hand.ts                  pinhole metric depth, ring frame on the ring finger, wrist frame for bangles
├── physics/pendulum.ts          damped spherical pendulum driven by the anchor's acceleration (cm, s)
├── math/oneEuro.ts              One Euro filter (scalar / vec3) + adaptive quaternion smoothing
├── math/geometry.ts             unprojection, frames, orthonormalisation
├── render/stage.ts              renderer, 63° camera, PMREM env, occluders, light estimation, snapshot
├── render/materials.ts          gold / antique / silver / rose / oxidised, kundan, pearl, enamel
├── assets/procedural.ts         procedural jhumka, stud, chandbali, dangler, choker, pendant, rings, bangles
└── metrics.ts                   FPS, inference p50/p95, motion-to-photon estimate, jitter, track-loss
src/app/components/tryon/        React shell (studio UI) — thin, replaceable per client
```

### 3.2 Runtime data flow (one video frame)

```
video frame (rVFC timestamp t)
  → scheduler: which trackers does the active product need? (earring: face; necklace: face + pose@½ rate;
               ring/bangle: hand)
  → MediaPipe detectForVideo (GPU delegate)            ── inference_ms
  → solver: landmarks → metric anchor frame (cm) in camera space
  → One Euro filter on position, adaptive slerp on rotation
  → physics: pendulum(s) stepped at 240 Hz sub-steps with the anchor's acceleration
  → stage: place asset + occluders, update light estimate (5 Hz), render
  → metrics: frame time, jitter, track state                ── motion-to-photon estimate
```

### 3.3 SaaS boundary

- **Engine** (`src/tryon`) has zero dependency on the storefront: input is a `<video>`/image + a
  `JewelSpec`/GLB; output is a canvas, events and metrics. It can be published as an npm package and as a
  `<clavion-tryon>` web component for Shopify/WooCommerce merchants.
- **Asset service** (later): CAD upload → Blender/gltf-transform worker → GLB + metadata → CDN. Per-tenant
  catalogues, signed URLs.
- **Privacy**: all vision runs on-device; no frames are uploaded. Only anonymous metrics (fps, device class)
  are reported. This is a selling point for merchants under India's DPDP Act 2023.

---

## 4. Algorithms and mathematics

Conventions: right-handed camera space, +x right, +y up, camera looks down −z (OpenGL/three.js).
All lengths in **centimetres**, time in seconds. Virtual camera vertical FOV φ = 63° (matches the face
matrix). Image aspect a = W/H. Let t = tan(φ/2).

### 4.1 Unprojection (pixel → camera space)

For a normalised landmark (u, v) ∈ [0,1]² (origin top-left) and depth D (distance along −z):

```
x_ndc = 2u − 1,  y_ndc = 1 − 2v
P = D · ( x_ndc · t · a ,  y_ndc · t ,  −1 )
```

Face landmark z is relative depth in units of image width, centred on the head. The image width at depth
D spans `2·D·t·a` cm, so a landmark's depth is `D_i = D_head + z_i · 2·D_head·t·a`, where
`D_head = −M[14]` from the facial transformation matrix M.

### 4.2 Head pose and self-calibrating ear-lobe anchors (earrings)

The face matrix M maps canonical face space (cm) to camera space. Ear lobes are not in the mesh, and an
average-face constant offset is wrong for many users (ear position varies by ±1 cm). We estimate each lobe
**in the user's own face-local frame**:

1. Each frame with |yaw| < 20° and |pitch| < 20° (ears visible, landmarks reliable), unproject the tragus-side
   contour landmarks (234 right / 454 left) to camera space P (§4.1).
2. Map to face-local space: `L = M⁻¹ · P`, then apply the anatomical lobe offset `δ = (±0.25, −2.1, −0.9) cm`.
3. Running mean over N = 45 accepted frames; then freeze (continue with α = 0.01 for slow drift).
4. Every frame the anchor is simply `A = M · L̂`: rigid with the head, so it stays correct at large yaw when
   the ear contour landmarks themselves become unreliable.

This turns an unobservable point into a calibrated rigid offset — the same principle as hand-eye calibration.

### 4.3 Metric hand pose without a depth sensor (rings, bangles)

Hand Landmarker gives image landmarks pᵢ (normalised) and world landmarks wᵢ (metres, camera-aligned axes,
origin at the hand centre). Under a pinhole model with focal length in pixels `f = (H/2)/t`, a segment of
metric length ℓ parallel to the image plane at depth D projects to `f·ℓ/D` pixels. Using the **in-plane
component** of the world segment removes foreshortening:

```
D = f · Σ_k ‖(w_b − w_a)_xy‖ / Σ_k ‖(p_b − p_a) ⊙ (W, H)‖      over bones k ∈ {0–5, 0–17, 5–17, 0–9}
```

Each landmark is then unprojected at `D + 100·wᵢ.z`. Ring frame: centre `c = lerp(P13, P14, 0.35)`,
axis `n = normalise(P14 − P13)`, dorsal direction from the palm normal `(P5−P0)×(P17−P0)` with the sign
chosen by handedness. Ring inner radius from the user's Indian ring size when given
(`d = (40 + size)/π mm`) else `0.21·‖P14 − P13‖`, clamped to 0.75–1.1 cm.

Bangle frame: centre `P0 + 0.18·(P0 − P9)`, axis `normalise(P0 − P9)`; the bangle is larger than the wrist,
so it **hangs**: offset by `(R_bangle − R_wrist)` along gravity projected onto the bangle plane.

### 4.4 Necklace frame (face + pose fusion)

Pose Landmarker shoulders (11, 12) are unprojected at `D_head + 2 cm`; the chin (face landmark 152) at its
own depth. Neck base `B = S_mid + 0.12·(chin − S_mid)`. Frame: x = shoulder axis (z component from the
metric pose world landmarks, giving torso yaw), y = orthonormalised (chin − B), z = x × y. Neck radius
`r = 0.16 · ‖shoulder width‖`. The chain is a 3D curve in this frame: a circle of radius r around the neck
blended into a catenary-like front drop; its back half is hidden by a neck-cylinder occluder.

### 4.5 Filtering: One Euro + adaptive rotation smoothing

Jitter and lag are opposing errors. The One Euro filter (Casiez, Roussel, Vogel, CHI 2012) adapts its cut-off
to speed:

```
α(fc) = 1 / (1 + τ/Te),  τ = 1/(2π fc)
dx̂ₜ = lowpass(ẋₜ, α(fc_d)),   fc = fc_min + β·|dx̂ₜ|,   x̂ₜ = lowpass(xₜ, α(fc))
```

Slow motion → low cut-off (no jitter); fast motion → high cut-off (no lag). Rotations use slerp with
`α = clamp(k·angle(q̂ₜ₋₁, qₜ), α_min, 1)`: tiny angular noise is heavily smoothed, real turns pass through.

### 4.6 Secondary motion: physically based earring/pendant sway (novel vs. eyewear try-on)

A drop earring is a spherical pendulum of length L hanging from the tracked pivot. Because our pivot is in
**real centimetres**, real gravity (g = 981 cm/s²) produces true-to-scale swing periods `T = 2π√(L/g)`
(≈ 0.45 s for a 5 cm jhumka). In the pivot's accelerating frame the bob feels `g − a_pivot`:

```
r̈ = (g − a_pivot) − c·ṙ          (c: damping, 4–6 s⁻¹ for metal on a hook)
constraint ‖r‖ = L  (projected after each semi-implicit Euler sub-step, 240 Hz)
```

`a_pivot` is the second difference of the filtered anchor, clamped to 3g to reject tracking spikes. The bob
direction orients the asset (quaternion from −y to r̂). Effect: shake your head and the jhumka swings and settles
like the real piece — a cue static overlays and rigid eyewear try-ons cannot give.

### 4.7 Occlusion

Depth-only proxies (`colorWrite = false`, rendered first): head ellipsoid + neck cylinder (earrings,
necklace back), finger capsule (back of the ring band), wrist cylinder (back of the bangle). Proxy sizes come
from the calibrated anatomy (ear distance, shoulder width, finger length). Debug view renders them visibly.
Phase 3 adds a **hair mask** (MediaPipe hair segmenter) composited over the earring layer.

### 4.8 Lighting estimation (lightweight, on-device)

At 5 Hz the video frame is drawn into a 32×18 canvas. From the face/hand region we compute mean luminance
Y and chroma, and the left-right luminance gradient. Y scales environment intensity, chroma tints a hemisphere
light, and the gradient rotates a key directional light toward the brighter side, so gold highlights sit on
the same side as the real light. All values are One-Euro smoothed to avoid flicker.

### 4.9 Rendering

Neutral tone mapping (keeps gold hue), sRGB output, PMREM room environment for metals, `MeshPhysicalMaterial`
with clearcoat for enamel, sheen + iridescence for pearls, high-IOR clearcoated glass for kundan. Pixel ratio
capped at 2. Video is a DOM `<video>`; the WebGL canvas is transparent and uses the same `object-fit: cover`,
so both crop identically; mirroring is a CSS transform on both.

---

## 5. Biggest technical challenges and our answers

| Challenge | Answer in this design |
|---|---|
| Ear lobes not tracked, hidden by hair | Self-calibrating lobe anchor (§4.2); head proxy occlusion; hair mask in Phase 3; UI coaching ("tuck hair behind your ear") |
| Earrings look pasted on | Metric pendulum physics (§4.6), env-mapped PBR, light estimation (§4.8) |
| Necklace on a non-tracked neck | Face + pose fusion frame (§4.4), neck occluder, drape curve |
| Ring size accuracy | Pinhole metric depth (§4.3) + user-entered ring size override; Phase 4: reference-card calibration |
| Jitter vs. lag | One Euro + adaptive slerp (§4.5); jitter is measured, not guessed (§6) |
| Low-end Android phones | Per-category tracker scheduling (only run what is needed), pose at ½ rate, GPU→CPU fallback, pixel-ratio cap, lazy-loaded engine (storefront stays light) |
| CAD meshes too heavy | Blender/gltf-transform pipeline, instanced gems, per-category budgets (§2.3) |
| Privacy | On-device only; no frames leave the browser |
| Browser support | Camera via `getUserMedia` (HTTPS), photo-upload fallback for no-camera devices |

---

## 6. Testing methodology and benchmarks

### 6.1 Built-in instrumentation (implemented: `src/tryon/metrics.ts`, toggle "Stats" in the studio)

| Metric | Definition | Target (Phase 1) |
|---|---|---|
| Render FPS | frames rendered per second (rolling 1 s) | ≥ 30 on M-series Mac & 2022+ mid-range Android; ≥ 24 on low-end |
| Inference time | per-frame MediaPipe time, p50 / p95 | p50 ≤ 12 ms, p95 ≤ 25 ms (desktop GPU delegate) |
| Motion-to-photon (est.) | `render time − video frame capture time` from `requestVideoFrameCallback` metadata | ≤ 60 ms |
| Anchor jitter | RMS deviation (px) of the projected anchor over 30 frames while the head is still | ≤ 1.0 px at 720p |
| Track-loss rate | frames without a valid anchor / frames with a person in view | ≤ 2 % |
| Time to first try-on | click → first rendered jewel (cold, cached) | ≤ 4 s / ≤ 1.5 s |

### 6.2 Accuracy tests

- **Placement accuracy**: 40-image annotated set (Clavion team + consenting volunteers, varied skin tones,
  hair, glasses, lighting); annotators mark lobe / ring-finger / wrist points; report mean pixel error
  normalised by inter-ocular distance (NME). Target lobe NME ≤ 0.08.
- **Ring size**: 20 people with known ring sizes; predicted vs. measured diameter; target MAE ≤ 0.6 mm
  (≈ 1 Indian size) with card calibration, ≤ 1.2 mm without.
- **Physics plausibility**: record a real jhumka on a tracked head shake (240 fps phone video); compare swing
  period and decay; target period error ≤ 15 %.
- **Unit tests** (`vitest`): One Euro convergence/latency, pendulum period vs. `2π√(L/g)` and energy decay,
  unprojection round-trip, pinhole depth recovery on synthetic hands.

### 6.3 Device matrix

MacBook Pro M4 Pro (Chrome, Safari), iPhone 13+ (Safari), Pixel 7 / Galaxy A-series (Chrome),
a ₹10–15k Android (Redmi/Realme) as the low-end gate. Lighting: daylight window, warm indoor 2700 K,
mixed, back-lit. Each run exports the metrics JSON from the stats panel.

---

## 7. Phased roadmap

| Phase | Scope | Exit criteria |
|---|---|---|
| **0 — Foundation (done)** | Storefront restructure, engine module layout, metrics, procedural assets | builds, tests pass |
| **1 — Earrings (done, prototype)** | Face tracking, calibrated lobe anchors, pendulum sway, head occluder, light estimation, snapshot | §6.1 targets on M4 Pro + one mid Android |
| **2 — Necklaces (prototype included)** | Pose fusion, neck occluder, drape, pendant sway | collar placement NME ≤ 0.1 on test set |
| **3 — Rings & bangles (prototype included)** | Pinhole metric hand pose, finger/wrist occluders, ring-size override, bangle hang | ring size MAE target |
| **4 — Realism** | Real CAD → GLB pipeline, hair segmentation mask, contact shadows, gem dispersion on desktop tier, card calibration | blind A/B: ≥ 60 % prefer over competitor screenshot |
| **5 — SaaS** | `@clavion/tryon` npm + `<clavion-tryon>` web component, asset service, tenant dashboards, analytics | first external merchant live |
| **6 — Native** | ARKit/ARCore ports of the solver layer | parity with web metrics |

---

## 8. What is original in Clavion's approach (summary)

1. **Self-calibrating ear-lobe anchors** in the user's own face-local frame (unobservable point → calibrated rigid offset).
2. **Metric secondary-motion physics** for dangling jewellery, using real g because the tracking is in cm.
3. **Foreshortening-free pinhole depth for hands** from in-plane world-landmark lengths, enabling ring sizing.
4. **Face + pose fusion** to create a neck frame that no single off-the-shelf model provides.
5. **Lightweight light estimation** that orients the key light from the camera image.
6. **Measured, not claimed**: built-in jitter / latency / FPS instrumentation that exports a report.

## Sources

- [Business Standard — Lenskart invests $1 mn in Ditto (2017)](https://www.business-standard.com/article/pti-stories/lenskart-invests-1-mn-in-us-start-up-ditto-117092600874_1.html)
- [Inc42 — Lenskart picks up minority stake in Ditto](https://inc42.com/buzz/lenskart-ditto-3d-face-modelling)
- [Entrackr — Lenskart invests in Ditto](https://entrackr.com/2017/09/lenskart-invests-rs-6-5-crore-in-ditto/)
- [Wikipedia — DITTO](https://en.wikipedia.org/wiki/DITTO)
- [Lenskart blog — Virtual AR experience](https://blog.lenskart.com/lenskart-virtual-ar-experience-buying-eyewear-online-just-got-easier-a6ff42a65596)
- [Spectacular by Lenskart — AR tool guide](https://spectacular-blog.lenskart.com/spectacular-blog-lenskart-com-basic-guide-to-use-lenskart-virtual-ar-tool/)
- [UX Planet — UX audit of Lenskart 3D Try On and DITTO](https://uxplanet.org/ux-audit-of-lenskart-3d-try-on-and-ditto-e20511dd27e8)
- [MarkHub24 — Lenskart 3D try-on strategy](https://www.markhub24.com/post/lenskart-s-3d-virtual-try-on-technology-as-a-market-making-strategy-in-indian-eyewear-retail) · [face measurement](https://www.markhub24.com/post/lenskart-s-ai-based-face-measurement-turning-fit-uncertainty-into-a-proprietary-data-asset)
- [Analytics India Magazine — how virtual try-ons work](https://analyticsindiamag.com/virtual-try-ons-are-in-vogue-how-do-they-work/)
- Patents: [US9286715](https://www.google.ca/patents/US9286715), [US9311746](https://patents.google.com/patent/US9311746B2/de), [US10147233](https://patents.google.com/patent/US10147233), [CA3171478](https://brevets-patents.ic.gc.ca/opic-cipo/cpd/eng/patent/3171478/summary.html), [US12561928 (assignee not confirmed)](https://patents.justia.com/patent/12561928)
- [Google — MediaPipe 3D Face Transform](https://developers.googleblog.com/en/mediapipe-3d-face-transform/) · [Face Landmarker web guide](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js) · [Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)
- [Fittingbox — how 3D glasses try-on works](https://fittingbox.com/en/resources/blog/how-3d-glasses-simulators-work-the-technology-behind-virtual-try-on)
- [arXiv 2109.01723 — real-time 3D hand-mesh reconstruction for AR occlusion](https://arxiv.org/pdf/2109.01723) · [arXiv 2408.12340 — VTON-HandFit](https://arxiv.org/pdf/2408.12340)
- [McNeel forum — Rhino to glTF / three.js](https://discourse.mcneel.com/t/rhino-export-to-three-js/150417)
- Casiez, Roussel, Vogel — *1€ Filter*, CHI 2012.
