import type { TryOnMetrics } from "./types";

const percentile = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};

/** Rolling performance + quality instrumentation (docs §6.1). */
export class Metrics {
  private frameTimes: number[] = [];
  private inference: number[] = [];
  private latencies: number[] = [];
  private anchor: Array<{ x: number; y: number }> = [];
  private tracked = 0;
  private lost = 0;
  frames = 0;
  resolution = "–";
  delegate = "–";
  gpu = "–";

  frame(now: number, inferenceMs: number, latencyMs: number | null, anchorPx: { x: number; y: number } | null) {
    this.frames++;
    this.frameTimes.push(now);
    while (this.frameTimes.length && now - this.frameTimes[0] > 1000) this.frameTimes.shift();
    this.push(this.inference, inferenceMs, 120);
    if (latencyMs != null && latencyMs >= 0 && latencyMs < 1000) this.push(this.latencies, latencyMs, 120);
    if (anchorPx) {
      this.tracked++;
      this.push(this.anchor, anchorPx, 30);
    } else {
      this.lost++;
      this.anchor = [];
    }
  }

  private push<T>(arr: T[], v: T, max: number) {
    arr.push(v);
    if (arr.length > max) arr.shift();
  }

  /**
   * Motion-insensitive jitter: the second difference of white noise has variance 6σ²,
   * while smooth (constant-velocity) motion contributes ~0. So σ ≈ RMS(Δ²x) / √6.
   */
  jitter(): number {
    const a = this.anchor;
    if (a.length < 5) return 0;
    let s = 0;
    for (let i = 2; i < a.length; i++) {
      const dx = a[i].x - 2 * a[i - 1].x + a[i - 2].x;
      const dy = a[i].y - 2 * a[i - 1].y + a[i - 2].y;
      s += dx * dx + dy * dy;
    }
    return Math.sqrt(s / (a.length - 2) / 6);
  }

  snapshot(): TryOnMetrics {
    const total = this.tracked + this.lost;
    return {
      fps: this.frameTimes.length,
      inferenceP50: percentile(this.inference, 0.5),
      inferenceP95: percentile(this.inference, 0.95),
      latency: this.latencies.length ? percentile(this.latencies, 0.5) : null,
      jitterPx: this.jitter(),
      trackLossRate: total ? this.lost / total : 0,
      frames: this.frames,
      resolution: this.resolution,
      delegate: this.delegate,
      gpu: this.gpu,
    };
  }

  reset() {
    this.tracked = this.lost = this.frames = 0;
    this.anchor = [];
    this.inference = [];
    this.latencies = [];
  }
}
