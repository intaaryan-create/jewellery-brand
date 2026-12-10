// One Euro filter (Casiez, Roussel, Vogel — CHI 2012): speed-adaptive low-pass.
// Slow movement -> low cut-off (kills jitter); fast movement -> high cut-off (kills lag).

const alpha = (cutoff: number, dt: number) => {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
};

export class OneEuro {
  private x: number | null = null;
  private dx = 0;
  constructor(
    public minCutoff = 1.2,
    public beta = 0.02,
    public dCutoff = 1.0,
  ) {}

  filter(value: number, dt: number): number {
    if (this.x === null || !(dt > 0)) {
      this.x = value;
      return value;
    }
    const rawDx = (value - this.x) / dt;
    this.dx += alpha(this.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset() {
    this.x = null;
    this.dx = 0;
  }
}

/** Three independent One Euro channels for a 3D point. */
export class OneEuro3 {
  private f: [OneEuro, OneEuro, OneEuro];
  constructor(minCutoff = 1.2, beta = 0.02) {
    this.f = [new OneEuro(minCutoff, beta), new OneEuro(minCutoff, beta), new OneEuro(minCutoff, beta)];
  }
  filter(v: { x: number; y: number; z: number }, dt: number) {
    v.x = this.f[0].filter(v.x, dt);
    v.y = this.f[1].filter(v.y, dt);
    v.z = this.f[2].filter(v.z, dt);
    return v;
  }
  reset() {
    this.f.forEach((f) => f.reset());
  }
}

/**
 * Adaptive slerp factor for rotations: small angular changes (noise) get a small factor,
 * large ones (real head turns) pass almost unfiltered.
 */
export function adaptiveSlerpFactor(angleRad: number, k = 9, min = 0.12): number {
  return Math.min(1, Math.max(min, k * angleRad));
}
