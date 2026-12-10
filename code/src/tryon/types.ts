export type JewelCategory = "earring" | "necklace" | "ring" | "bangle";

export type JewelModel =
  // earrings
  | "jhumka"
  | "stud"
  | "chandbali"
  | "dangler"
  // necklaces
  | "choker"
  | "haar"
  | "pendant"
  // rings
  | "solitaire"
  | "cocktail"
  | "band"
  // bangles
  | "kada"
  | "bangle";

export type Metal = "gold" | "antique" | "silver" | "rose" | "oxidized";

/** Everything the engine needs to know about a product to put it on a person. */
export interface JewelSpec {
  category: JewelCategory;
  model: JewelModel;
  metal: Metal;
  /** Stone / enamel colour (hex). */
  accent: string;
  /** Add pearl drops where the design allows. */
  pearls?: boolean;
}

export type TrackerKind = "face" | "hand" | "pose";

export const TRACKERS_FOR: Record<JewelCategory, TrackerKind[]> = {
  earring: ["face"],
  necklace: ["face", "pose"],
  ring: ["hand"],
  bangle: ["hand"],
};

export interface TryOnStatus {
  phase: "idle" | "loading" | "running" | "error";
  message?: string;
  /** A body part for the current category is being tracked right now. */
  tracking: boolean;
  /** Ear-lobe calibration progress 0..1 (earrings only). */
  calibration: number;
}

export interface TryOnMetrics {
  fps: number;
  inferenceP50: number;
  inferenceP95: number;
  /** Estimated capture-to-render latency (ms); null when the browser doesn't expose it. */
  latency: number | null;
  /** Anchor jitter, RMS pixels at the source resolution. */
  jitterPx: number;
  trackLossRate: number;
  frames: number;
  resolution: string;
  delegate: string;
  gpu: string;
}
