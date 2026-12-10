import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { inr } from "@/app/data/brand";
import { PRODUCTS, specFor } from "@/app/data/catalog";
import { useTryOn } from "@/app/state/tryon";

const FEATURED = PRODUCTS.find((p) => p.id === 4)!;

/** Live 3D jhumka: the same asset and pendulum physics as the try-on. */
function HeroJewel() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let disposed = false;
    let dispose = () => {};
    import("@/tryon/showcase").then(({ Showcase }) => {
      if (disposed || !ref.current) return;
      const s = new Showcase(ref.current, specFor(FEATURED, "Pink"));
      dispose = () => s.dispose();
      setReady(true);
    });
    return () => {
      disposed = true;
      dispose();
    };
  }, []);
  return (
    <canvas
      ref={ref}
      className={`h-full w-full touch-none transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
      aria-label="3D model of the Rajasthani lac jhumka. Move the pointer across it to make it swing."
      role="img"
    />
  );
}

export function Hero() {
  const tryOn = useTryOn();
  return (
    <section id="top" className="mx-auto grid max-w-7xl items-center gap-10 px-5 pt-10 pb-16 md:grid-cols-[1.1fr_1fr] md:gap-16 md:px-8 md:pt-16 md:pb-24">
      <div>
        <p className="text-sm text-kundan">Handmade in Johari Bazaar, Jaipur</p>
        <h1 className="mt-5 text-[clamp(2.75rem,6.4vw,5.25rem)] leading-[1.02]">
          Try the jhumka on.
          <br />
          Watch it sway.
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink-soft">
          Kundan, Meenakari and Polki pieces with a live 3D try-on that fits each one to your ear, neck, finger or
          wrist, and lets drops swing the way metal really does.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => tryOn(FEATURED, "Pink")}
            className="inline-flex items-center gap-2 rounded-full bg-rani px-6 py-3.5 font-medium text-white transition-colors hover:bg-rani-deep"
          >
            <Camera className="size-5" aria-hidden />
            Try on with your camera
          </button>
          <a href="#collection" className="inline-flex items-center rounded-full border border-peacock/25 px-6 py-3.5 font-medium transition-colors hover:border-peacock hover:bg-white">
            Browse the collection
          </a>
        </div>
        <p className="mt-6 text-sm text-ink-soft">Runs in your browser. No app, no upload.</p>
      </div>

      <figure className="mx-auto w-full max-w-[26rem]">
        <div className="arch-outline">
          <div className="arch aspect-[3/4] bg-[radial-gradient(ellipse_at_50%_30%,#1c5a5a_0%,#0e3b3c_55%,#082a2b_100%)]">
            <HeroJewel />
          </div>
        </div>
        <figcaption className="mt-6 flex items-baseline justify-between text-sm">
          <span>
            <span className="font-display text-lg">{FEATURED.name}</span>
            <span className="block text-ink-soft">Move across it to set it swinging</span>
          </span>
          <span className="tabular-nums">{inr(FEATURED.price)}</span>
        </figcaption>
      </figure>
    </section>
  );
}
