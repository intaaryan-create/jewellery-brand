import { BRAND } from "@/app/data/brand";

export function SiteFooter() {
  return (
    <footer className="bg-peacock-deep text-white/75">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[2fr_1fr_1fr] md:px-8">
        <div>
          <p className="font-display text-3xl text-white">Clavion</p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed">
            Kundan, Meenakari, Polki and temple jewellery made in Jaipur, with a try-on that runs entirely on your device.
          </p>
        </div>
        <div className="text-sm">
          <p className="mb-3 text-white">Shop</p>
          <ul className="space-y-2">
            <li><a className="hover:text-white" href="#collection">Collection</a></li>
            <li><a className="hover:text-white" href="#try-on">How try-on works</a></li>
            <li><a className="hover:text-white" href="#atelier">Atelier</a></li>
          </ul>
        </div>
        <div className="text-sm">
          <p className="mb-3 text-white">Visit</p>
          <address className="not-italic leading-relaxed">
            {BRAND.address.map((l) => <span key={l} className="block">{l}</span>)}
          </address>
          <a href={BRAND.phoneHref} className="mt-2 block hover:text-white">{BRAND.phone}</a>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-white/50 md:px-8">
          © {new Date().getFullYear()} Clavion, Jaipur. Camera frames used by the try-on never leave your browser.
        </p>
      </div>
    </footer>
  );
}
