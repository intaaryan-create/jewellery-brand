import { createContext, lazy, Suspense, useContext, useState, type ReactNode } from "react";
import type { Product } from "@/app/data/catalog";

// The studio pulls in three.js + MediaPipe, so it is only downloaded when someone opens it.
const TryOnStudio = lazy(() => import("@/app/components/tryon/TryOnStudio"));

interface Selection {
  product: Product;
  color: string;
}

const TryOnContext = createContext<(product: Product, color?: string) => void>(() => {});

export function TryOnProvider({ children }: { children: ReactNode }) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const open = (product: Product, color?: string) => setSelection({ product, color: color ?? product.colors[0] });
  return (
    <TryOnContext.Provider value={open}>
      {children}
      {selection && (
        <Suspense fallback={null}>
          <TryOnStudio initial={selection} onClose={() => setSelection(null)} />
        </Suspense>
      )}
    </TryOnContext.Provider>
  );
}

export const useTryOn = () => useContext(TryOnContext);
