import { PRODUCTS } from "@/app/data/catalog";
import { useTryOn } from "@/app/state/tryon";

// A real sequence (the per-frame pipeline), so numbering carries meaning here.
const STEPS = [
  {
    title: "Find you",
    body: "On-device models locate 478 points on your face, 21 on your hand, or your shoulders, about 30 times a second.",
  },
  {
    title: "Measure you",
    body: "Those points become real centimetres: where your ear lobes sit, how wide your neck is, the size of your ring finger.",
  },
  {
    title: "Hang the piece",
    body: "Drops swing on a simulated pendulum with real gravity. Your head, neck and fingers hide what they should.",
  },
  {
    title: "Light it like your room",
    body: "The camera image sets the brightness and direction of the light, so gold catches highlights where your lamp is.",
  },
];

const PICKS = [4, 1, 16, 19].map((id) => PRODUCTS.find((p) => p.id === id)!);

export function HowTryOnWorks() {
  const tryOn = useTryOn();
  return (
    <section id="try-on" className="bg-peacock text-white">
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <div>
            <h2 className="text-4xl md:text-5xl">How the try‑on works</h2>
            <p className="mt-5 max-w-md leading-relaxed text-white/75">
              Built in-house for jewellery, not borrowed from eyewear. Earrings dangle, necklaces sit on a neck that
              no standard model tracks, and rings need millimetres. Everything runs in your browser; no frame is ever
              uploaded.
            </p>
            <div className="mt-8 flex flex-wrap gap-2">
              {PICKS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => tryOn(p)}
                  className="rounded-full border border-white/25 px-4 py-2 text-sm transition-colors hover:border-white hover:bg-white/10"
                >
                  Try {p.category.toLowerCase()}
                </button>
              ))}
            </div>
          </div>
          <ol className="grid gap-px overflow-hidden rounded-lg bg-white/10 sm:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="bg-peacock p-6 md:p-8">
                <span className="font-display text-3xl text-kundan">{i + 1}</span>
                <h3 className="mt-3 font-sans text-lg font-medium">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/70">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
