import { useState } from "react";
import { Menu, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/app/state/cart";

const NAV = [
  { href: "#collection", label: "Collection" },
  { href: "#try-on", label: "How try-on works" },
  { href: "#atelier", label: "Atelier" },
  { href: "#contact", label: "Contact" },
];

export function SiteHeader() {
  const { count, setOpen } = useCart();
  const [menu, setMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-mist/80 bg-porcelain/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8">
        <a href="#top" className="font-display text-2xl font-medium tracking-[0.02em]" aria-label="Clavion, home">
          Clavion
        </a>
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="text-sm text-ink-soft transition-colors hover:text-peacock">
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm hover:bg-white"
            aria-label={`Open bag, ${count} item${count === 1 ? "" : "s"}`}
          >
            <ShoppingBag className="size-5" aria-hidden />
            <span className="hidden sm:inline">Bag</span>
            {count > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-rani px-1.5 text-xs font-medium text-white tabular-nums">
                {count}
              </span>
            )}
          </button>
          <button type="button" className="rounded-full p-2 md:hidden" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Menu">
            {menu ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {menu && (
        <nav className="border-t border-mist px-5 pb-4 md:hidden" aria-label="Mobile">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setMenu(false)} className="block py-3 text-ink-soft">
              {n.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
