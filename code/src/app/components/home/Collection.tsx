import { useMemo, useState } from "react";
import { CATEGORIES, PRODUCTS, type Category } from "@/app/data/catalog";
import { inr } from "@/app/data/brand";
import { ProductCard } from "@/app/components/shop/ProductCard";

const SORTS = {
  featured: { label: "Featured", fn: () => 0 },
  "price-asc": { label: "Price, low to high", fn: (a: number, b: number) => a - b },
  "price-desc": { label: "Price, high to low", fn: (a: number, b: number) => b - a },
} as const;
type Sort = keyof typeof SORTS;

const PRICE_STEPS = [1000, 2000, 4000, Infinity];

export function Collection() {
  const [category, setCategory] = useState<Category | "All">("All");
  const [maxPrice, setMaxPrice] = useState(Infinity);
  const [sort, setSort] = useState<Sort>("featured");

  const items = useMemo(() => {
    const list = PRODUCTS.filter((p) => (category === "All" || p.category === category) && p.price <= maxPrice);
    return sort === "featured" ? list : [...list].sort((a, b) => SORTS[sort].fn(a.price, b.price));
  }, [category, maxPrice, sort]);

  const tab = (value: Category | "All", label: string) => (
    <button
      key={value}
      type="button"
      role="tab"
      aria-selected={category === value}
      onClick={() => setCategory(value)}
      className={`rounded-full px-4 py-2 text-sm transition-colors ${category === value ? "bg-peacock text-white" : "text-ink-soft hover:bg-white hover:text-peacock"}`}
    >
      {label}
    </button>
  );

  return (
    <section id="collection" className="border-t border-mist bg-white/40">
      <div className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="text-4xl md:text-5xl">The collection</h2>
            <p className="mt-3 max-w-xl text-ink-soft">
              Every piece is modelled in 3D, so the photo you see is the same model you try on.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-full border bg-white px-3 py-2 text-peacock">
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-mist py-3">
          <div role="tablist" aria-label="Category" className="flex flex-wrap gap-1">
            {tab("All", "All")}
            {CATEGORIES.map((c) => tab(c, c))}
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sm" role="group" aria-label="Price">
            {PRICE_STEPS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={maxPrice === p}
                onClick={() => setMaxPrice(p)}
                className={`rounded-full px-3 py-1.5 ${maxPrice === p ? "bg-mist text-peacock" : "text-ink-soft hover:text-peacock"}`}
              >
                {p === Infinity ? "Any price" : `Under ${inr(p)}`}
              </button>
            ))}
          </div>
        </div>

        {items.length ? (
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <div className="mt-16 text-center">
            <p className="text-ink-soft">Nothing in {category === "All" ? "the collection" : category.toLowerCase()} at this price.</p>
            <button type="button" onClick={() => setMaxPrice(Infinity)} className="mt-4 rounded-full bg-peacock px-5 py-2.5 text-sm text-white">
              Show every price
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
