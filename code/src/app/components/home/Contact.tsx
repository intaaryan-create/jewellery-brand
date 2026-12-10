import type { FormEvent } from "react";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Textarea } from "@/app/components/ui/textarea";
import { BRAND } from "@/app/data/brand";

export function Contact() {
  // No backend yet: hand the message to the visitor's mail app, addressed and filled in.
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = `Enquiry from ${f.get("name")}`;
    const body = `${f.get("message")}\n\n${f.get("name")}\n${f.get("phone") || ""}`;
    window.location.href = `mailto:${BRAND.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <section id="contact" className="border-t border-mist bg-white/40">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:grid-cols-[1fr_1.2fr] md:gap-20 md:px-8 md:py-24">
        <div>
          <h2 className="text-4xl md:text-5xl">Visit or write to us</h2>
          <p className="mt-5 max-w-md leading-relaxed text-ink-soft">
            Questions about a piece, sizing, or a bulk order for your boutique. We reply within a working day.
          </p>
          <dl className="mt-10 space-y-6 text-sm">
            <div>
              <dt className="text-ink-soft">Shop</dt>
              <dd className="mt-1">{BRAND.address.join(", ")}</dd>
            </div>
            <div>
              <dt className="text-ink-soft">Hours</dt>
              <dd className="mt-1">{BRAND.hours.join(". ")}</dd>
            </div>
            <div>
              <dt className="text-ink-soft">Phone and email</dt>
              <dd className="mt-1">
                <a className="underline-offset-4 hover:underline" href={BRAND.phoneHref}>{BRAND.phone}</a>
                <span className="mx-2 text-mist">/</span>
                <a className="underline-offset-4 hover:underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a>
              </dd>
            </div>
          </dl>
        </div>
        <form onSubmit={submit} className="grid gap-4 rounded-lg border border-mist bg-white p-6 md:p-8 sm:grid-cols-2">
          <div>
            <Label htmlFor="c-name" className="mb-1.5 text-sm">Name</Label>
            <Input id="c-name" name="name" autoComplete="name" required />
          </div>
          <div>
            <Label htmlFor="c-phone" className="mb-1.5 text-sm">Phone (optional)</Label>
            <Input id="c-phone" name="phone" type="tel" autoComplete="tel" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="c-message" className="mb-1.5 text-sm">Message</Label>
            <Textarea id="c-message" name="message" rows={5} required placeholder="Which piece, what size, how many…" />
          </div>
          <button type="submit" className="rounded-full bg-peacock py-3 font-medium text-white hover:bg-peacock-deep sm:col-span-2">
            Write the email
          </button>
          <p className="-mt-2 text-xs text-ink-soft sm:col-span-2">Opens your mail app with the message filled in.</p>
        </form>
      </div>
    </section>
  );
}
