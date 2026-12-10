import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/app/components/ui/dialog";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { inr } from "@/app/data/brand";
import { useCart } from "@/app/state/cart";

const METHODS = [
  { id: "upi", label: "UPI", hint: "GPay, PhonePe, Paytm" },
  { id: "card", label: "Card", hint: "Debit or credit" },
  { id: "cod", label: "Cash on delivery", hint: "Pay when it arrives" },
];

const FIELDS: Array<{ id: string; label: string; type?: string; auto: string; span?: boolean; pattern?: string }> = [
  { id: "name", label: "Full name", auto: "name", span: true },
  { id: "phone", label: "Mobile", type: "tel", auto: "tel", pattern: "[0-9+ ]{10,14}" },
  { id: "email", label: "Email", type: "email", auto: "email" },
  { id: "address", label: "Address", auto: "street-address", span: true },
  { id: "city", label: "City", auto: "address-level2" },
  { id: "pincode", label: "PIN code", auto: "postal-code", pattern: "[0-9]{6}" },
];

export function CheckoutDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { lines, subtotal, clear } = useCart();
  const [method, setMethod] = useState("upi");
  const [placed, setPlaced] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setPlaced(`CLV-${Date.now().toString(36).toUpperCase().slice(-6)}`);
    clear();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setPlaced(null); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto bg-porcelain sm:max-w-xl">
        {placed ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <CheckCircle2 className="size-12 text-peacock" aria-hidden />
            <DialogTitle className="font-display text-3xl font-medium">Order placed</DialogTitle>
            <DialogDescription>
              Order {placed}. This is a demo store, so no payment was taken and nothing will ship.
            </DialogDescription>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-6">
            <DialogHeader>
              <DialogTitle className="font-display text-3xl font-medium">Delivery details</DialogTitle>
              <DialogDescription>
                {lines.length} item{lines.length === 1 ? "" : "s"}, {inr(subtotal)}. Free shipping across India.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map((f) => (
                <div key={f.id} className={f.span ? "sm:col-span-2" : ""}>
                  <Label htmlFor={`co-${f.id}`} className="mb-1.5 text-sm">{f.label}</Label>
                  <Input id={`co-${f.id}`} name={f.id} type={f.type ?? "text"} autoComplete={f.auto} pattern={f.pattern} required className="bg-white" />
                </div>
              ))}
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Payment</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {METHODS.map((m) => (
                  <label key={m.id} className={`cursor-pointer rounded-lg border bg-white p-3 text-sm transition-colors ${method === m.id ? "border-peacock ring-1 ring-peacock" : ""}`}>
                    <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="sr-only" />
                    <span className="block font-medium">{m.label}</span>
                    <span className="text-ink-soft">{m.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button type="submit" disabled={!lines.length} className="rounded-full bg-rani py-3 font-medium text-white hover:bg-rani-deep disabled:opacity-50">
              Place order, {inr(subtotal)}
            </button>
            <p className="-mt-3 text-center text-xs text-ink-soft">Demo store: placing an order takes no payment.</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
