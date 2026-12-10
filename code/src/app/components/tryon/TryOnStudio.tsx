import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Activity, Camera, Download, ImageUp, RotateCcw, ScanEye, X } from "lucide-react";
import { TryOnEngine } from "@/tryon/engine";
import type { JewelCategory, TryOnMetrics, TryOnStatus } from "@/tryon/types";
import { inr } from "@/app/data/brand";
import { CATEGORIES, PRODUCTS, specFor, type Category, type Product } from "@/app/data/catalog";
import { useCart } from "@/app/state/cart";
import { ColorChips, ProductImage } from "@/app/components/shop/ProductCard";

const HINT: Record<JewelCategory, string> = {
  earring: "Face the camera in even light. Tuck your hair behind your ears.",
  necklace: "Sit back a little so your shoulders are in the frame.",
  ring: "Hold up your hand with the back of it towards the camera.",
  bangle: "Hold up your hand and wrist, back of the hand towards the camera.",
};

const RING_SIZES = Array.from({ length: 21 }, (_, i) => i + 6); // Indian sizes 6–26

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={label}
      className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm backdrop-blur-md transition-colors ${active ? "bg-white text-peacock" : "bg-black/35 text-white hover:bg-black/50"}`}
    >
      {children}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

function StatsPanel({ m }: { m: TryOnMetrics | null }) {
  if (!m) return null;
  const rows: Array<[string, string]> = [
    ["Frame rate", `${m.fps} fps`],
    ["Tracking, p50 / p95", `${m.inferenceP50.toFixed(1)} / ${m.inferenceP95.toFixed(1)} ms`],
    ["Camera to screen", m.latency == null ? "n/a" : `${m.latency.toFixed(0)} ms`],
    ["Anchor jitter", `${m.jitterPx.toFixed(2)} px`],
    ["Tracking lost", `${(m.trackLossRate * 100).toFixed(1)} %`],
    ["Resolution", m.resolution],
    ["Model runtime", m.delegate],
  ];
  return (
    <div className="absolute top-16 right-3 w-64 rounded-lg bg-black/55 p-4 text-xs text-white backdrop-blur-md md:right-5">
      <dl className="space-y-1.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-white/65">{k}</dt>
            <dd className="tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 truncate text-white/45" title={m.gpu}>{m.gpu}</p>
      <button
        type="button"
        className="mt-3 w-full rounded-full border border-white/25 py-1.5 hover:bg-white/10"
        onClick={() => {
          void navigator.clipboard?.writeText(JSON.stringify({ ...m, ua: navigator.userAgent, at: new Date().toISOString() }, null, 2));
          toast.success("Benchmark copied as JSON");
        }}
      >
        Copy benchmark JSON
      </button>
    </div>
  );
}

export default function TryOnStudio({ initial, onClose }: { initial: { product: Product; color: string }; onClose: () => void }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<TryOnEngine | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [product, setProduct] = useState(initial.product);
  const [color, setColor] = useState(initial.color);
  const [category, setCategory] = useState<Category>(initial.product.category);
  const [source, setSource] = useState<"camera" | "photo" | null>(null);
  const [status, setStatus] = useState<TryOnStatus>({ phase: "idle", tracking: false, calibration: 0 });
  const [metrics, setMetrics] = useState<TryOnMetrics | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [xray, setXray] = useState(false);
  const [ringSize, setRingSize] = useState<number | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const { add } = useCart();

  // Engine lifecycle.
  useEffect(() => {
    const engine = new TryOnEngine(stageRef.current!, { onStatus: setStatus, onMetrics: setMetrics });
    engineRef.current = engine;
    if (import.meta.env.DEV) (window as unknown as { __tryon: TryOnEngine }).__tryon = engine; // console debugging
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      engine.dispose();
      engineRef.current = null;
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    void engineRef.current?.setJewel(specFor(product, color));
  }, [product, color]);

  useEffect(() => engineRef.current?.setDebugOccluders(xray), [xray]);
  useEffect(() => engineRef.current?.setRingSize(ringSize), [ringSize]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (shot ? setShot(null) : onClose());
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, shot]);

  const startCamera = async () => {
    try {
      await engineRef.current!.startCamera();
      setSource("camera");
    } catch {
      /* status already explains */
    }
  };

  const startPhoto = async (file: File) => {
    await engineRef.current!.startPhoto(URL.createObjectURL(file));
    setSource("photo");
  };

  const pick = (p: Product) => {
    setProduct(p);
    setColor(p.colors[0]);
  };

  const cat = product.tryOn.category;
  const guidance =
    status.phase === "loading" || status.phase === "error"
      ? status.message
      : source && !status.tracking
        ? HINT[cat]
        : cat === "earring" && status.calibration < 1
          ? `Fitting to your ears, keep facing forward (${Math.round(status.calibration * 100)}%)`
          : cat === "earring" && source === "camera"
            ? "Turn your head, or give it a little shake."
            : null;

  const inCategory = PRODUCTS.filter((p) => p.category === category);

  return (
    <div role="dialog" aria-modal="true" aria-label="Virtual try-on" className="fixed inset-0 z-50 flex flex-col bg-peacock-deep text-white md:flex-row">
      {/* Stage */}
      <div className="relative m-2 min-h-[52vh] flex-1 overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_50%_40%,#174b4c_0%,#082a2b_75%)] md:m-4">
        <div ref={stageRef} className="absolute inset-0" />

        {!source && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <p className="font-display text-4xl md:text-5xl">Try on the {product.name}</p>
            <p className="mt-4 max-w-md text-white/70">
              Tracking runs on this device. Your camera feed and photos are never uploaded.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startCamera} className="inline-flex items-center gap-2 rounded-full bg-rani px-6 py-3 font-medium hover:bg-rani-deep">
                <Camera className="size-5" aria-hidden /> Use my camera
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3 font-medium hover:bg-white/10">
                <ImageUp className="size-5" aria-hidden /> Upload a photo
              </button>
            </div>
            {status.phase === "error" && <p className="mt-6 max-w-md text-sm text-[#ffb4c8]">{status.message}</p>}
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && startPhoto(e.target.files[0])} />

        {source && guidance && (
          <p role="status" className="absolute top-3 left-3 max-w-[70%] rounded-full bg-black/45 px-4 py-2 text-sm backdrop-blur-md md:top-5 md:left-5">
            {guidance}
          </p>
        )}

        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close try-on" className="absolute top-3 right-3 rounded-full bg-black/40 p-2.5 backdrop-blur-md hover:bg-black/60 md:top-5 md:right-5">
          <X className="size-5" />
        </button>

        {showStats && <StatsPanel m={metrics} />}

        {source && (
          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-center gap-2 md:bottom-5">
            <Tool label="Take photo" onClick={() => setShot(engineRef.current!.snapshot())}>
              <Camera className="size-4" />
            </Tool>
            <Tool label={source === "camera" ? "Use a photo" : "Use camera"} onClick={() => (source === "camera" ? fileRef.current?.click() : startCamera())}>
              <ImageUp className="size-4" />
            </Tool>
            {cat === "earring" && (
              <Tool label="Refit ears" onClick={() => engineRef.current?.recalibrate()}>
                <RotateCcw className="size-4" />
              </Tool>
            )}
            <Tool label="Show what hides it" active={xray} onClick={() => setXray(!xray)}>
              <ScanEye className="size-4" />
            </Tool>
            <Tool label="Performance" active={showStats} onClick={() => setShowStats(!showStats)}>
              <Activity className="size-4" />
            </Tool>
          </div>
        )}

        {shot && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/70 p-6 backdrop-blur-sm">
            <img src={shot} alt={`You wearing the ${product.name}`} className="max-h-[70%] rounded-lg shadow-2xl" />
            <div className="flex gap-3">
              <a href={shot} download={`clavion-${product.name.replace(/\s+/g, "-").toLowerCase()}.png`} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-peacock">
                <Download className="size-4" /> Save photo
              </a>
              <button type="button" onClick={() => setShot(null)} className="rounded-full border border-white/30 px-5 py-2.5 text-sm">
                Back to try-on
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Panel */}
      <aside className="flex max-h-[46vh] w-full flex-col overflow-y-auto bg-porcelain text-peacock md:max-h-none md:w-[400px]">
        <div role="tablist" aria-label="Category" className="sticky top-0 z-10 flex gap-1 border-b border-mist bg-porcelain px-4 py-3">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={c === category}
              onClick={() => {
                setCategory(c);
                pick(PRODUCTS.find((p) => p.category === c)!);
              }}
              className={`flex-1 rounded-full px-2 py-2 text-sm ${c === category ? "bg-peacock text-white" : "text-ink-soft hover:bg-white"}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex gap-3 overflow-x-auto p-4 md:grid md:grid-cols-3 md:overflow-visible">
          {inCategory.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => pick(p)}
              aria-pressed={p.id === product.id}
              className={`w-24 shrink-0 rounded-lg p-1 text-left transition-shadow md:w-auto ${p.id === product.id ? "ring-2 ring-rani" : "hover:ring-1 hover:ring-mist"}`}
            >
              <ProductImage product={p} className="aspect-[4/5]" />
              <span className="mt-1 block truncate px-0.5 text-xs">{p.name}</span>
            </button>
          ))}
        </div>
        <div className="sticky bottom-0 mt-auto border-t border-mist bg-white p-4 md:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-2xl leading-tight">{product.name}</p>
              <p className="mt-1 text-sm text-ink-soft">{product.material}</p>
            </div>
            <p className="font-medium tabular-nums">{inr(product.price)}</p>
          </div>
          <div className="mt-4">
            <ColorChips colors={product.colors} value={color} onChange={setColor} />
          </div>
          {cat === "ring" && (
            <label className="mt-4 flex items-center justify-between gap-3 text-sm">
              <span>Ring size (Indian)</span>
              <select
                value={ringSize ?? ""}
                onChange={(e) => setRingSize(e.target.value ? Number(e.target.value) : null)}
                className="rounded-full border bg-white px-3 py-1.5"
              >
                <option value="">Estimate from my hand</option>
                {RING_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => {
              add(product, color);
              toast.success(`Added ${product.name} (${color}) to your bag`);
            }}
            className="mt-5 w-full rounded-full bg-rani py-3 font-medium text-white hover:bg-rani-deep"
          >
            Add to bag
          </button>
        </div>
      </aside>
    </div>
  );
}
