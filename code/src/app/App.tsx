import { Toaster } from "sonner";
import { SiteHeader } from "@/app/components/layout/SiteHeader";
import { SiteFooter } from "@/app/components/layout/SiteFooter";
import { Hero } from "@/app/components/home/Hero";
import { Collection } from "@/app/components/home/Collection";
import { HowTryOnWorks } from "@/app/components/home/HowTryOnWorks";
import { Atelier } from "@/app/components/home/Atelier";
import { Contact } from "@/app/components/home/Contact";
import { CartSheet } from "@/app/components/shop/CartSheet";
import { CartProvider } from "@/app/state/cart";
import { TryOnProvider } from "@/app/state/tryon";

export default function App() {
  return (
    <CartProvider>
      <TryOnProvider>
        <SiteHeader />
        <main>
          <Hero />
          <Collection />
          <HowTryOnWorks />
          <Atelier />
          <Contact />
        </main>
        <SiteFooter />
        <CartSheet />
        <Toaster position="bottom-center" toastOptions={{ className: "font-sans" }} />
      </TryOnProvider>
    </CartProvider>
  );
}
