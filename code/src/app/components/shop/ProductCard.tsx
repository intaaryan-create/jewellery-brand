import { useState } from "react";
import { toast } from "sonner";
import { Camera, Star } from "lucide-react";
import { inr } from "@/app/data/brand";
import { SWATCH, specFor, variantKey, type Product } from "@/app/data/catalog";
import { useThumbnail } from "@/app/lib/thumbs";
import { useCart } from "@/app/state/cart";
import { useTryOn } from "@/app/state/tryon";

export function ProductImage({ product, color, className = "" }: { product: Product; color?: string; className?: string }) {
  const src = useThumbnail(variantKey(product, color), specFor(product, color));
  return (
    <div className={`arch bg-[radial-gradient(ellipse_at_50%_35%,#ffffff_0%,#f3e7ec_70%)] ${className}`}>
      {src ? (
        <img src={src} alt={`${product.name}, rendered in 3D`} className="h-full w-full object-contain p-4" />
      ) : (
        <div className="h-full w-full animate-pulse bg-mist/40" aria-hidden />
      )}
    </div>
  );
}

export function ColorChips({
  colors,
  value,
  onChange,
  size = "md",
}: {
  colors: string[];
  value: string;
  onChange: (c: string) => void;
  size?: "sm" | "md";
}) {
  const d = size === "sm" ? "size-5" : "size-6";
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          title={c}
          onClick={() => onChange(c)}
          className={`${d} rounded-full border border-black/10 transition-shadow ${c === value ? "ring-2 ring-peacock ring-offset-2 ring-offset-white" : ""}`}
          style={{ background: SWATCH[c] }}
        >
          <span className="sr-only">{c}</span>
        </button>
      ))}
    </div>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const [color, setColor] = useState(product.colors[0]);
  const { add } = useCart();
  const tryOn = useTryOn();

  return (
    <article className="group flex flex-col">
      <div className="relative">
        <ProductImage product={product} color={color} className="aspect-[4/5]" />
        <button
          type="button"
          onClick={() => tryOn(product, color)}
          className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-peacock px-3 py-1.5 text-xs font-medium sm:gap-2 sm:px-4 sm:py-2 sm:text-sm text-white shadow-[0_6px_20px_-8px_rgba(14,59,60,.6)] transition-colors hover:bg-peacock-deep"
        >
          <Camera className="size-4" aria-hidden />
          Try it on
        </button>
      </div>
      <div className="mt-4 flex flex-col items-start justify-between gap-1 sm:flex-row sm:gap-3">
        <div>
          <h3 className="font-display text-lg leading-tight sm:text-xl">{product.name}</h3>
          <p className="mt-1 text-sm text-ink-soft">{product.style}</p>
        </div>
        <p className="shrink-0 font-medium tabular-nums">{inr(product.price)}</p>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <ColorChips colors={product.colors} value={color} onChange={setColor} size="sm" />
        <span className="inline-flex items-center gap-1 text-sm text-ink-soft">
          <Star className="size-3.5 fill-kundan text-kundan" aria-hidden />
          {product.rating}
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          add(product, color);
          toast.success(`Added ${product.name} (${color}) to your bag`);
        }}
        className="mt-4 rounded-full border border-peacock/25 py-2.5 text-sm font-medium transition-colors hover:border-peacock hover:bg-white"
      >
        Add to bag
      </button>
    </article>
  );
}
