// Procedural stand-ins for CAD assets. Same contract a real GLB must satisfy (see docs §2.3):
// units = cm, pivot at the physical hanging point, swinging parts separated as `Drop`s.
import * as THREE from "three";
import type { JewelSpec } from "../types";
import {
  diamondMaterial,
  enamelMaterial,
  metalMaterial,
  pearlMaterial,
  stoneMaterial,
} from "../render/materials";

/** A part that swings: origin = pivot, hangs along -y. `length` = pivot to centre of mass (cm). */
export interface Drop {
  object: THREE.Object3D;
  length: number;
}

export type JewelAsset =
  | { kind: "earring"; stud: THREE.Object3D; drop?: Drop }
  | {
      kind: "necklace";
      chain: THREE.Object3D;
      pendant?: Drop;
      pendantAnchor?: THREE.Vector3;
      /** Chokers sit higher up the neck (cm above the neck base) where the neck is narrower (fit < 1). */
      lift?: number;
      fit?: number;
    }
  | { kind: "ring"; object: THREE.Object3D } // inner radius 1, finger axis +y, top +z
  | { kind: "bangle"; object: THREE.Object3D }; // inner radius 1, arm axis +y, top +z

/** Neck radius the necklace geometry is authored for; the engine rescales to the user. */
export const NECK_R = 6;

const V = (x: number, y: number) => new THREE.Vector2(x, y);
const UP = new THREE.Vector3(0, 1, 0);

/** Faceted gem, table facing +y. */
function gemGeometry(r: number, h: number, facets = 8) {
  return new THREE.LatheGeometry(
    [V(0, -h * 0.62), V(r * 0.98, -h * 0.02), V(r, h * 0.1), V(r * 0.72, h * 0.38), V(0, h * 0.38)],
    facets,
  );
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos?: THREE.Vector3Like, rotX = 0) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos.x, pos.y, pos.z);
  m.rotation.x = rotX;
  return m;
}

/** Instanced copies of one geometry at given positions, each oriented so +y points along `normals[i]`. */
function instances(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  positions: THREE.Vector3[],
  normals?: THREE.Vector3[],
) {
  const im = new THREE.InstancedMesh(geo, mat, positions.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  positions.forEach((p, i) => {
    q.setFromUnitVectors(UP, normals?.[i] ?? UP);
    im.setMatrixAt(i, m.compose(p, q, new THREE.Vector3(1, 1, 1)));
  });
  return im;
}

const ring = (n: number, r: number, y: number, z = 0, a0 = 0, a1 = Math.PI * 2) =>
  Array.from({ length: n }, (_, i) => {
    const a = a0 + ((a1 - a0) * (i + (a1 - a0 >= Math.PI * 2 - 1e-6 ? 0 : 0.5))) / n;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r + z);
  });

// ─── Earrings ────────────────────────────────────────────────────────────────

function studTop(spec: JewelSpec, r = 0.5) {
  const g = new THREE.Group();
  const FRONT = Math.PI / 2; // gem table (+y) -> +z
  g.add(mesh(new THREE.CylinderGeometry(r, r, 0.12, 28), metalMaterial(spec.metal), undefined, FRONT));
  g.add(mesh(gemGeometry(r * 0.42, r * 0.5), stoneMaterial(spec.accent), { x: 0, y: 0, z: 0.08 }, FRONT));
  const petals = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 0.07);
  });
  g.add(
    instances(
      gemGeometry(r * 0.17, r * 0.22, 6),
      i_isDiamond(spec) ? diamondMaterial() : stoneMaterial(spec.accent),
      petals,
      petals.map(() => new THREE.Vector3(0, 0, 1)),
    ),
  );
  return g;
}
const i_isDiamond = (spec: JewelSpec) => spec.metal === "silver" || spec.metal === "rose";

function loop(metal: JewelSpec["metal"]) {
  return mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 20), metalMaterial(metal), { x: 0, y: -0.08, z: 0 });
}

function jhumka(spec: JewelSpec): JewelAsset {
  const metal = metalMaterial(spec.metal);
  const drop = new THREE.Group();
  drop.add(loop(spec.metal));
  const profile = [
    V(0.02, -0.2), V(0.3, -0.27), V(0.55, -0.42), V(0.74, -0.66), V(0.87, -0.96),
    V(0.96, -1.3), V(1.01, -1.68), V(1.04, -2.0), V(1.0, -2.06),
  ];
  drop.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 56), metal));
  // Meenakari band with stones.
  drop.add(mesh(new THREE.TorusGeometry(0.975, 0.05, 10, 64), enamelMaterial(spec.accent), { x: 0, y: -1.36, z: 0 }, Math.PI / 2));
  drop.add(mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 48), metal, { x: 0, y: -0.5, z: 0 }, Math.PI / 2));
  const band = ring(16, 0.99, -1.36);
  drop.add(instances(gemGeometry(0.075, 0.1, 6), stoneMaterial(spec.accent), band, band.map((p) => p.clone().setY(0).normalize())));
  drop.add(mesh(new THREE.TorusGeometry(1.01, 0.06, 10, 56), metal, { x: 0, y: -2.03, z: 0 }, Math.PI / 2));
  // Fringe of pearls (or gold beads).
  const fringe = ring(18, 1.0, -2.26);
  drop.add(
    instances(
      new THREE.SphereGeometry(spec.pearls ? 0.11 : 0.075, 14, 10),
      spec.pearls ? pearlMaterial() : metal,
      fringe,
    ),
  );
  drop.add(mesh(new THREE.SphereGeometry(0.17, 20, 14), spec.pearls ? pearlMaterial() : stoneMaterial(spec.accent), { x: 0, y: -2.15, z: 0 }));
  // Lac jhumkas are big: author at 1x, present at 1.3x. Wrap so the engine can own the outer transform.
  const k = 1.3;
  const stud = new THREE.Group().add(studTop(spec, 0.5));
  stud.scale.setScalar(k);
  drop.scale.setScalar(k);
  const swingPart = new THREE.Group().add(drop);
  swingPart.position.y = -0.5 * k;
  return { kind: "earring", stud: new THREE.Group().add(stud), drop: { object: swingPart, length: 1.55 * k } };
}

function stud(spec: JewelSpec): JewelAsset {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 28), metalMaterial(spec.metal), undefined, Math.PI / 2));
  const petals = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.08);
  });
  const petalGeo = gemGeometry(0.16, 0.2, 6).scale(1, 1, 1);
  g.add(instances(petalGeo, stoneMaterial(spec.accent), petals, petals.map(() => new THREE.Vector3(0, 0, 1))));
  g.add(mesh(gemGeometry(0.17, 0.24), diamondMaterial(), { x: 0, y: 0, z: 0.1 }, Math.PI / 2));
  return { kind: "earring", stud: g };
}

function chandbali(spec: JewelSpec): JewelAsset {
  const metal = metalMaterial(spec.metal);
  const drop = new THREE.Group();
  drop.add(loop(spec.metal));
  const shape = new THREE.Shape().absarc(0, 0, 1.45, 0, Math.PI * 2, false);
  shape.holes.push(new THREE.Path().absarc(0, 0.7, 1.05, 0, Math.PI * 2, true));
  const moon = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 48 }),
    metal,
  );
  moon.position.set(0, -1.6, -0.05);
  drop.add(moon);
  // Chains from the hook to the crescent tips.
  for (const sx of [-1, 1]) {
    const tip = new THREE.Vector3(sx * 0.99, -1.6 + 1.06, 0);
    const len = tip.length();
    const c = mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 6), metal, tip.clone().multiplyScalar(0.5));
    c.quaternion.setFromUnitVectors(UP, tip.clone().normalize());
    drop.add(c);
  }
  const stones = ring(9, 1.25, 0, 0, Math.PI * 1.12, Math.PI * 1.88).map((p) => new THREE.Vector3(p.x, p.z - 1.6, 0.12));
  drop.add(instances(gemGeometry(0.13, 0.16, 6), stoneMaterial(spec.accent), stones, stones.map(() => new THREE.Vector3(0, 0, 1))));
  const beads = ring(11, 1.58, 0, 0, Math.PI * 1.15, Math.PI * 1.85).map((p) => new THREE.Vector3(p.x, p.z - 1.6, 0.03));
  drop.add(instances(new THREE.SphereGeometry(0.11, 14, 10), spec.pearls === false ? metal : pearlMaterial(), beads));
  drop.add(mesh(gemGeometry(0.16, 0.2), stoneMaterial(spec.accent), { x: 0, y: -0.3, z: 0.02 }, Math.PI / 2));
  drop.position.y = -0.35;
  return { kind: "earring", stud: studTop(spec, 0.34), drop: { object: drop, length: 1.7 } };
}

function dangler(spec: JewelSpec): JewelAsset {
  const metal = metalMaterial(spec.metal);
  const drop = new THREE.Group();
  drop.add(loop(spec.metal));
  drop.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), metal, { x: 0, y: -0.75, z: 0 }));
  for (const y of [-0.35, -0.75, -1.15]) drop.add(mesh(new THREE.SphereGeometry(0.09, 12, 10), metal, { x: 0, y, z: 0 }));
  const tear = new THREE.LatheGeometry([V(0, 0.5), V(0.16, 0.25), V(0.3, -0.15), V(0.22, -0.45), V(0, -0.55)], 10);
  drop.add(mesh(tear, stoneMaterial(spec.accent), { x: 0, y: -1.85, z: 0 }));
  drop.add(mesh(new THREE.TorusGeometry(0.31, 0.035, 8, 30), metal, { x: 0, y: -1.95, z: 0 }));
  if (spec.pearls !== false) drop.add(mesh(new THREE.SphereGeometry(0.13, 16, 12), pearlMaterial(), { x: 0, y: -2.55, z: 0 }));
  drop.position.y = -0.3;
  return { kind: "earring", stud: studTop(spec, 0.3), drop: { object: drop, length: 1.6 } };
}

// ─── Necklaces (neck frame: origin = neck base centre, +y up, +z front) ─────────

/** Point on a strand around the neck. θ = 0 is the front centre. */
export function strandPoint(theta: number, drop: number, r = NECK_R) {
  const w = Math.pow((1 + Math.cos(theta)) / 2, 2.2);
  return new THREE.Vector3(
    1.35 * r * Math.sin(theta),
    -drop * w + 1.6 * ((1 - Math.cos(theta)) / 2),
    r * Math.cos(theta) + 0.4,
  );
}

function strand(drop: number, radius: number, metal: THREE.Material) {
  const pts = Array.from({ length: 73 }, (_, i) => strandPoint(-Math.PI + (i / 72) * Math.PI * 2, drop));
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 220, radius, 6, true), metal);
}

const outward = (theta: number) => new THREE.Vector3(1.35 * Math.sin(theta), 0, Math.cos(theta)).normalize();

function choker(spec: JewelSpec): JewelAsset {
  const metal = metalMaterial(spec.metal);
  const g = new THREE.Group();
  g.add(strand(1.2, 0.08, metal));
  const thetas = Array.from({ length: 15 }, (_, i) => -1.15 + (i / 14) * 2.3);
  const at = thetas.map((t) => strandPoint(t, 1.2).add(outward(t).multiplyScalar(0.18)));
  g.add(instances(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 6), metal, at, thetas.map(outward)));
  g.add(instances(gemGeometry(0.34, 0.36, 6), stoneMaterial(spec.accent), at.map((p, i) => p.clone().add(outward(thetas[i]).multiplyScalar(0.08))), thetas.map(outward)));
  const hang = at.map((p) => p.clone().add(new THREE.Vector3(0, -0.72, 0)));
  g.add(instances(new THREE.SphereGeometry(0.15, 14, 10), spec.pearls === false ? metal : pearlMaterial(), hang));
  const centre = strandPoint(0, 1.2).add(new THREE.Vector3(0, -0.6, 0.35));
  g.add(mesh(gemGeometry(0.62, 0.6, 8), stoneMaterial(spec.accent), centre, Math.PI / 2));
  g.add(mesh(new THREE.TorusGeometry(0.66, 0.08, 10, 40), metal, centre));
  return { kind: "necklace", chain: g, lift: 3.2, fit: 0.86 };
}

function haar(spec: JewelSpec): JewelAsset {
  const metal = metalMaterial(spec.metal);
  const g = new THREE.Group();
  for (const [drop, n] of [[7.5, 46], [10.5, 58]] as const) {
    g.add(strand(drop, 0.05, metal));
    const beads = Array.from({ length: n }, (_, i) => -1.7 + (i / (n - 1)) * 3.4).map((t) => strandPoint(t, drop));
    g.add(instances(new THREE.SphereGeometry(0.2, 14, 10), spec.pearls === false ? metal : pearlMaterial(), beads));
  }
  const pendant = medallion(spec, 1.1);
  return { kind: "necklace", chain: g, pendant: { object: pendant, length: 1.6 }, pendantAnchor: strandPoint(0, 10.5) };
}

function pendantNecklace(spec: JewelSpec): JewelAsset {
  const metal = metalMaterial(spec.metal);
  const g = new THREE.Group();
  g.add(strand(6.5, 0.045, metal));
  const p = new THREE.Group();
  p.add(loop(spec.metal));
  const tear = new THREE.LatheGeometry([V(0, 0.55), V(0.2, 0.3), V(0.42, -0.2), V(0.3, -0.6), V(0, -0.72)], 10);
  const stone = mesh(tear, stoneMaterial(spec.accent), { x: 0, y: -0.95, z: 0 });
  stone.scale.z = 0.55;
  p.add(stone);
  p.add(mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 36), metal, { x: 0, y: -1.0, z: 0 }));
  return { kind: "necklace", chain: g, pendant: { object: p, length: 1.0 }, pendantAnchor: strandPoint(0, 6.5) };
}

function medallion(spec: JewelSpec, r: number) {
  const metal = metalMaterial(spec.metal);
  const p = new THREE.Group();
  p.add(loop(spec.metal));
  const c = new THREE.Vector3(0, -r - 0.2, 0);
  p.add(mesh(new THREE.CylinderGeometry(r, r, 0.14, 40), metal, c, Math.PI / 2));
  p.add(mesh(gemGeometry(r * 0.5, r * 0.5, 8), stoneMaterial(spec.accent), c.clone().setZ(0.1), Math.PI / 2));
  const petals = ring(10, r * 0.78, 0).map((q) => new THREE.Vector3(q.x, q.z + c.y, 0.1));
  p.add(instances(gemGeometry(r * 0.13, r * 0.16, 6), diamondMaterial(), petals, petals.map(() => new THREE.Vector3(0, 0, 1))));
  const fringe = ring(9, r + 0.15, 0, 0, Math.PI * 1.1, Math.PI * 1.9).map((q) => new THREE.Vector3(q.x, q.z + c.y - 0.1, 0));
  p.add(instances(new THREE.SphereGeometry(0.12, 12, 10), pearlMaterial(), fringe));
  return p;
}

// ─── Rings (inner radius 1, finger along +y, top +z) ─────────────────────────────

function band(spec: JewelSpec, t: number, widthScale = 1) {
  const m = mesh(new THREE.TorusGeometry(1 + t, t, 18, 72), metalMaterial(spec.metal), undefined, Math.PI / 2);
  m.scale.z = widthScale; // after rotation, torus local z == finger axis
  return m;
}

function ringAsset(spec: JewelSpec): JewelAsset {
  const g = new THREE.Group();
  const metal = metalMaterial(spec.metal);
  const top = (dz: number) => new THREE.Vector3(0, 0, 1 + dz);
  if (spec.model === "band") {
    g.add(band(spec, 0.16, 1.9));
    g.add(mesh(new THREE.TorusGeometry(1.33, 0.05, 8, 72), enamelMaterial(spec.accent), undefined, Math.PI / 2));
    const studs = ring(9, 1.36, 0, 0, Math.PI * 0.15, Math.PI * 0.85).map((p) => new THREE.Vector3(p.x, 0.2, p.z));
    g.add(instances(gemGeometry(0.08, 0.1, 6), diamondMaterial(), studs, studs.map((p) => p.clone().setY(0).normalize())));
  } else if (spec.model === "solitaire") {
    g.add(band(spec, 0.12));
    for (const [x, y] of [[0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) {
      g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 6), metal, { x, y, z: 1.45 }, Math.PI / 2));
    }
    g.add(mesh(gemGeometry(0.4, 0.55, 16), spec.accent.toLowerCase() === "#ffffff" ? diamondMaterial() : stoneMaterial(spec.accent), top(0.62), Math.PI / 2));
  } else {
    // cocktail: kundan flower
    g.add(band(spec, 0.13));
    g.add(mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.25, 24), metal, top(0.36), Math.PI / 2));
    g.add(mesh(gemGeometry(0.32, 0.4), stoneMaterial(spec.accent), top(0.52), Math.PI / 2));
    const petals = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 1.5);
    });
    g.add(instances(gemGeometry(0.12, 0.15, 6), diamondMaterial(), petals, petals.map(() => new THREE.Vector3(0, 0, 1))));
  }
  return { kind: "ring", object: g };
}

// ─── Bangles (inner radius 1, arm along +y, top +z) ───────────────────────────

function bangleAsset(spec: JewelSpec): JewelAsset {
  const g = new THREE.Group();
  const metal = metalMaterial(spec.metal);
  const ringPts = (n: number, r: number, y = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    });
  if (spec.model === "kada") {
    const body = mesh(new THREE.TorusGeometry(1.13, 0.13, 20, 96), metal, undefined, Math.PI / 2);
    body.scale.z = 1.7;
    g.add(body);
    const stones = ringPts(20, 1.27);
    g.add(instances(gemGeometry(0.075, 0.09, 6), stoneMaterial(spec.accent), stones, stones.map((p) => p.clone().normalize())));
    const beads = ringPts(20, 1.2).map((p, i) => p.clone().applyAxisAngle(UP, Math.PI / 20).setY(i % 2 ? 0.16 : -0.16));
    g.add(instances(new THREE.SphereGeometry(0.04, 10, 8), metal, beads));
  } else {
    g.add(mesh(new THREE.TorusGeometry(1.07, 0.07, 16, 96), metal, undefined, Math.PI / 2));
    for (const y of [-0.09, 0.09]) {
      const r = mesh(new THREE.TorusGeometry(1.1, 0.025, 8, 96), enamelMaterial(spec.accent), { x: 0, y, z: 0 }, Math.PI / 2);
      g.add(r);
    }
    const stones = ringPts(28, 1.14);
    g.add(instances(gemGeometry(0.04, 0.05, 6), diamondMaterial(), stones, stones.map((p) => p.clone().normalize())));
  }
  return { kind: "bangle", object: g };
}

export function buildAsset(spec: JewelSpec): JewelAsset {
  switch (spec.model) {
    case "jhumka": return jhumka(spec);
    case "stud": return stud(spec);
    case "chandbali": return chandbali(spec);
    case "dangler": return dangler(spec);
    case "choker": return choker(spec);
    case "haar": return haar(spec);
    case "pendant": return pendantNecklace(spec);
    case "solitaire":
    case "cocktail":
    case "band": return ringAsset(spec);
    case "kada":
    case "bangle": return bangleAsset(spec);
  }
}
