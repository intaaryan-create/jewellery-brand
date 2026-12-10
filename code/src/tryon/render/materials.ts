import * as THREE from "three";
import type { Metal } from "../types";

const METALS: Record<Metal, { color: string; roughness: number; metalness: number }> = {
  gold: { color: "#ffc35a", roughness: 0.16, metalness: 1 },
  antique: { color: "#c99a45", roughness: 0.36, metalness: 1 },
  silver: { color: "#eceef2", roughness: 0.14, metalness: 1 },
  rose: { color: "#f3b39b", roughness: 0.18, metalness: 1 },
  oxidized: { color: "#7a746c", roughness: 0.48, metalness: 0.9 },
};

const cache = new Map<string, THREE.Material>();
const cached = <T extends THREE.Material>(key: string, make: () => T): T =>
  (cache.get(key) as T) ?? (cache.set(key, make()), cache.get(key) as T);

export const metalMaterial = (metal: Metal) =>
  cached(`metal:${metal}`, () => {
    const m = METALS[metal];
    return new THREE.MeshPhysicalMaterial({
      color: m.color,
      metalness: m.metalness,
      roughness: m.roughness,
      clearcoat: metal === "oxidized" ? 0 : 0.35,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
    });
  });

/** Kundan / CZ stone: glossy coloured glass over foil. */
export const stoneMaterial = (color: string) =>
  cached(`stone:${color}`, () =>
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.25,
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      specularIntensity: 1,
      emissive: new THREE.Color(color).multiplyScalar(0.12),
      flatShading: true,
    }),
  );

/** Clear "diamond" (CZ) with iridescent fire. */
export const diamondMaterial = () =>
  cached("diamond", () =>
    new THREE.MeshPhysicalMaterial({
      color: "#e4ebf3",
      metalness: 0.85,
      roughness: 0.02,
      clearcoat: 1,
      iridescence: 1,
      iridescenceIOR: 2.0,
      iridescenceThicknessRange: [200, 900],
      emissive: new THREE.Color("#9fb4ff").multiplyScalar(0.06),
      flatShading: true,
    }),
  );

export const pearlMaterial = () =>
  cached("pearl", () =>
    new THREE.MeshPhysicalMaterial({
      color: "#f3ece2",
      roughness: 0.28,
      metalness: 0,
      sheen: 1,
      sheenColor: new THREE.Color("#fff6ee"),
      sheenRoughness: 0.4,
      iridescence: 0.55,
      iridescenceIOR: 1.35,
      clearcoat: 0.7,
      clearcoatRoughness: 0.15,
    }),
  );

/** Meenakari enamel. */
export const enamelMaterial = (color: string) =>
  cached(`enamel:${color}`, () =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.22,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
    }),
  );

/** Depth-only material for anatomical occluders (writes depth, no colour). */
export const occluderMaterial = new THREE.MeshBasicMaterial({ colorWrite: false });
export const occluderDebugMaterial = new THREE.MeshBasicMaterial({
  color: "#38e1c4",
  transparent: true,
  opacity: 0.28,
  depthWrite: true,
});
