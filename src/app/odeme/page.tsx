import type { Metadata } from "next";
import CheckoutView from "@/components/checkout/CheckoutView";

export const metadata: Metadata = {
  title: "Ödeme",
  description: "Kartla güvenli ödeme adımı.",
};

export default function CheckoutPage() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-16 pt-24 sm:px-6 sm:pt-36 lg:px-8">
      <header>
        <p className="text-xs font-medium uppercase tracking-[0.35em] text-neutral-500">
          GÜVENLİ ÖDEME
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          ÖDEME
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-400">
          Teslimat bilgilerinizi girin, kartla ödemenizi tamamlayın. Siparişiniz
          ödeme onayının ardından hazırlanmaya başlar.
        </p>
      </header>

      <CheckoutView />
    </main>
  );
}
