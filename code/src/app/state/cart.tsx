import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Product } from "@/app/data/catalog";

export interface CartLine {
  key: string;
  product: Product;
  color: string;
  quantity: number;
}

interface CartApi {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (product: Product, color: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  clear: () => void;
  open: boolean;
  setOpen: (open: boolean) => void;
}

const CartContext = createContext<CartApi | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);

  const api = useMemo<CartApi>(() => {
    const add = (product: Product, color: string) => {
      const key = `${product.id}:${color}`;
      setLines((prev) =>
        prev.some((l) => l.key === key)
          ? prev.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l))
          : [...prev, { key, product, color, quantity: 1 }],
      );
    };
    const setQuantity = (key: string, quantity: number) =>
      setLines((prev) =>
        quantity <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity } : l)),
      );
    return {
      lines,
      count: lines.reduce((s, l) => s + l.quantity, 0),
      subtotal: lines.reduce((s, l) => s + l.quantity * l.product.price, 0),
      add,
      setQuantity,
      clear: () => setLines([]),
      open,
      setOpen,
    };
  }, [lines, open]);

  return <CartContext.Provider value={api}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
