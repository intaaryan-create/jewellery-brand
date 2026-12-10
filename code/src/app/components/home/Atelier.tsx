import { PHOTOS } from "@/app/data/catalog";

const CRAFTS = [
  { name: "Kundan", body: "Glass stones set in gold foil, pressed by hand into the metal." },
  { name: "Meenakari", body: "Enamel fired into engraved channels, often on the reverse of a kundan piece." },
  { name: "Polki", body: "The look of uncut diamonds, with faces left flat and soft." },
  { name: "Temple work", body: "Deity and temple motifs in antique-finished brass, from South Indian tradition." },
];

export function Atelier() {
  return (
    <section id="atelier" className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 md:grid-cols-2 md:gap-20 md:px-8 md:py-24">
      <div className="arch-outline mx-auto w-full max-w-md">
        <img src={PHOTOS.workshop} alt="An artisan's bench in a Jaipur jewellery workshop" className="arch aspect-[4/5] w-full object-cover" loading="lazy" />
      </div>
      <div>
        <h2 className="text-4xl md:text-5xl">From Johari Bazaar</h2>
        <p className="mt-5 max-w-xl leading-relaxed text-ink-soft">
          Clavion is made in the lanes around Hawa Mahal, where Jaipur's jewellers have worked for generations. We make
          imitation jewellery in brass and German silver that keeps the old techniques, at prices made for weddings,
          festivals and every day in between. Retailers and boutiques can order in bulk or commission designs.
        </p>
        <dl className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {CRAFTS.map((c) => (
            <div key={c.name} className="border-t border-kundan/40 pt-4">
              <dt className="font-display text-xl">{c.name}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-ink-soft">{c.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
