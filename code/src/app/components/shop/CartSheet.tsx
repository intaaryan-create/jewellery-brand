import { useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/app/components/ui/sheet";
import { inr } from "@/app/data/brand";
import { useCart } from "@/app/state/cart";
import { ProductImage } from "./ProductCard";
import { CheckoutDialog } from "./CheckoutDialog";

export function CartSheet() {
  const { lines, subtotal, setQuantity, open, setOpen, count } = useCart();
  const [checkout, setCheckout] = useState(false);

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col gap-0 bg-porcelain p-0 sm:max-w-md">
          <SheetHeader className="border-b px-6 py-5">
            <SheetTitle className="font-display text-2xl font-medium">Your bag</SheetTitle>
            <SheetDescription>{count ? `${count} piece${count > 1 ? "s" : ""}` : "Nothing here yet"}</SheetDescription>
          </SheetHeader>

          {lines.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
              <ShoppingBag className="size-10 text-kundan" aria-hidden />
              <p className="text-ink-soft">Pieces you add from the collection or the try-on appear here.</p>
              <button type="button" className="rounded-full bg-rani px-5 py-2.5 text-sm font-medium text-white hover:bg-rani-deep" onClick={() => { setOpen(false); document.getElementById("collection")?.scrollIntoView(); }}>
                Browse the collection
              </button>
            </div>
          ) : (
            <>
              <ul className="flex-1 divide-y overflow-y-auto px-6">
                {lines.map((l) => (
                  <li key={l.key} className="flex gap-4 py-4">
                    <ProductImage product={l.product} color={l.color} className="h-24 w-20 shrink-0" />
                    <div className="flex flex-1 flex-col">
                      <p className="font-medium leading-snug">{l.product.name}</p>
                      <p className="text-sm text-ink-soft">{l.color}</p>
                      <div className="mt-auto flex items-center justify-between">
                        <div className="flex items-center rounded-full border bg-white">
                          <button type="button" aria-label={`One fewer ${l.product.name}`} className="p-2" onClick={() => setQuantity(l.key, l.quantity - 1)}>
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm tabular-nums">{l.quantity}</span>
                          <button type="button" aria-label={`One more ${l.product.name}`} className="p-2" onClick={() => setQuantity(l.key, l.quantity + 1)}>
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <p className="tabular-nums">{inr(l.product.price * l.quantity)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="border-t bg-white px-6 py-5">
                <div className="flex justify-between text-sm text-ink-soft">
                  <span>Shipping</span>
                  <span>Free</span>
                </div>
                <div className="mt-2 flex justify-between text-lg">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{inr(subtotal)}</span>
                </div>
                <button type="button" className="mt-4 w-full rounded-full bg-rani py-3 font-medium text-white hover:bg-rani-deep" onClick={() => { setOpen(false); setCheckout(true); }}>
                  Check out
                </button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
      <CheckoutDialog open={checkout} onOpenChange={setCheckout} />
    </>
  );
}
