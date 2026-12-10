// Catalogue images rendered from the same 3D assets the try-on uses, generated lazily in the
// browser and cached for the session. (Production: pre-render at build time / in the asset service.)
import { useEffect, useState } from "react";
import type { JewelSpec } from "@/tryon/types";

const cache = new Map<string, string>();
const queue = new Map<string, JewelSpec>();
const listeners = new Set<() => void>();
let scheduled = false;

function flush() {
  scheduled = false;
  const batch = [...queue].slice(0, 6).map(([key, spec]) => ({ key, spec }));
  batch.forEach(({ key }) => queue.delete(key));
  import("@/tryon/showcase").then(({ renderThumbnails }) => {
    renderThumbnails(batch, 560).forEach((url, key) => cache.set(key, url));
    listeners.forEach((l) => l());
    if (queue.size) schedule();
  });
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 30));
  idle(flush);
}

export function useThumbnail(key: string, spec: JewelSpec): string | undefined {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    if (!cache.has(key) && !queue.has(key)) {
      queue.set(key, spec);
      schedule();
    }
    return () => void listeners.delete(l);
    // spec is derived from key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return cache.get(key);
}
