"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { WHATSAPP_DISPLAY, whatsappUrl } from "@/lib/contact";
import { getUnitPrice, useCart } from "@/context/CartContext";
import { useStore } from "@/context/StoreContext";
import type { CardBrand } from "@/types/order";

const INPUT_CLASS =
  "w-full border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-neutral-500";

const LABEL_CLASS =
  "mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500";

const CARD_BRANDS: { id: CardBrand; label: string }[] = [
  { id: "visa", label: "VISA" },
  { id: "mastercard", label: "MASTERCARD" },
  { id: "troy", label: "TROY" },
];

const CHECKOUT_ENDPOINT = "/api/payments/iyzico/initialize";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CheckoutView() {
  const { items, subtotal } = useCart();
  const { formatPrice } = useStore();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    address: "",
    city: "",
  });
  const [cardBrand, setCardBrand] = useState<CardBrand>("visa");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const customer = {
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
    };
    const formValid =
      customer.fullName.length >= 2 &&
      EMAIL_RE.test(customer.email) &&
      customer.phone.replace(/\D/g, "").length >= 10 &&
      customer.address.length >= 10 &&
      customer.city.length >= 2;

    // Geçici teşhis logu — sorun çözülünce kaldırılabilir
    console.log("[checkout-click]", {
      disabled: isSubmitting,
      isSubmitting,
      cartCount: items.length,
      formValid,
      cardBrand,
      endpoint: CHECKOUT_ENDPOINT,
    });

    setError(null);
    if (isSubmitting) {
      return;
    }
    if (items.length === 0) {
      setError("Sepetiniz boş.");
      return;
    }
    if (!formValid) {
      setError(
        "Lütfen teslimat bilgilerini eksiksiz doldurun (geçerli e-posta ve en az 10 haneli telefon).",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(CHECKOUT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((item) => ({
            product_id: item.product.id,
            variant_id: item.variant?.id ?? "",
            quantity: item.quantity,
          })),
          customer,
          cardBrand,
        }),
      });

      const rawText = await response.text();
      console.log("[checkout-response]", {
        url: CHECKOUT_ENDPOINT,
        status: response.status,
      });

      let data: {
        ok?: boolean;
        error?: string;
        paymentPageUrl?: string;
      } = {};
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        data = {};
      }

      if (!response.ok || !data.ok || !data.paymentPageUrl) {
        const message =
          data.error ||
          (response.ok
            ? "Ödeme başlatılamadı."
            : `Ödeme başlatılamadı (HTTP ${response.status}).`);
        console.error("[checkout-error]", {
          url: CHECKOUT_ENDPOINT,
          status: response.status,
          message,
        });
        setError(message);
        setIsSubmitting(false);
        return;
      }

      window.location.assign(data.paymentPageUrl);
    } catch (err) {
      console.error("[checkout-error]", err);
      setError(
        err instanceof Error ? err.message : "Ödeme başlatılırken hata oluştu.",
      );
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-5 border border-neutral-900 px-6 py-20 text-center">
        <p className="text-sm text-neutral-400">
          Sepetiniz boş. Ödeme adımına geçmek için önce ürün ekleyin.
        </p>
        <Link
          href="/kategori/yeni-gelenler"
          className="bg-white px-8 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200"
        >
          TÜM ÜRÜNLER
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
      {/* Sol: teslimat / iletişim bilgileri */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="border border-neutral-900 p-5 sm:p-6"
      >
        <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-white">
          Teslimat Bilgileri
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS} htmlFor="checkout-fullname">
              Ad Soyad
            </label>
            <input
              id="checkout-fullname"
              type="text"
              autoComplete="name"
              required
              value={form.fullName}
              onChange={(e) => setField("fullName", e.target.value)}
              className={INPUT_CLASS}
              placeholder="Adınız ve soyadınız"
            />
          </div>
          <div>
            <label className={LABEL_CLASS} htmlFor="checkout-email">
              E-posta
            </label>
            <input
              id="checkout-email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              className={INPUT_CLASS}
              placeholder="ornek@eposta.com"
            />
          </div>
          <div>
            <label className={LABEL_CLASS} htmlFor="checkout-phone">
              Telefon
            </label>
            <input
              id="checkout-phone"
              type="tel"
              autoComplete="tel"
              required
              value={form.phone}
              onChange={(e) => setField("phone", e.target.value)}
              className={INPUT_CLASS}
              placeholder="05xx xxx xx xx"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS} htmlFor="checkout-address">
              Teslimat Adresi
            </label>
            <textarea
              id="checkout-address"
              rows={3}
              autoComplete="street-address"
              required
              value={form.address}
              onChange={(e) => setField("address", e.target.value)}
              className={`${INPUT_CLASS} resize-none`}
              placeholder="Mahalle, sokak, bina ve daire bilgileri"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS} htmlFor="checkout-city">
              Şehir
            </label>
            <input
              id="checkout-city"
              type="text"
              autoComplete="address-level2"
              required
              value={form.city}
              onChange={(e) => setField("city", e.target.value)}
              className={INPUT_CLASS}
              placeholder="Şehir"
            />
          </div>
        </div>

        {/* Ödeme yöntemi */}
        <div className="mt-8 border-t border-neutral-900 pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-white">
            Ödeme Yöntemi
          </h2>
          <div className="mt-4 border border-white/10 bg-white/[0.03] p-4">
            <p className="text-sm font-medium text-white">
              Kredi / Banka Kartı
            </p>
            <div
              role="radiogroup"
              aria-label="Kart türü"
              className="mt-3 flex flex-wrap items-center gap-2"
            >
              {CARD_BRANDS.map((brand) => {
                const active = cardBrand === brand.id;
                return (
                  <button
                    key={brand.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setCardBrand(brand.id)}
                    className={`cursor-pointer border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest transition-colors ${
                      active
                        ? "border-white bg-white text-black"
                        : "border-white/10 text-neutral-400 hover:border-white/40 hover:text-white"
                    }`}
                  >
                    {brand.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-neutral-400">
              Kart türünüzü seçin; ödemeniz iyzico güvenli ödeme ekranında 3D
              Secure doğrulamasıyla alınır. Kart bilgileriniz sitemizde
              saklanmaz.
            </p>
          </div>
        </div>

        {error && (
          <p className="mt-6 border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-8 w-full cursor-pointer bg-white py-4 text-sm font-semibold uppercase tracking-[0.25em] text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "ÖDEME SAYFASINA YÖNLENDİRİLİYOR…" : "ÖDEMEYE GEÇ"}
        </button>
        <p className="mt-3 text-center text-[0.65rem] uppercase tracking-[0.15em] text-neutral-600">
          Sipariş toplamı ödeme öncesinde sunucu tarafında yeniden doğrulanır.
        </p>
      </form>

      {/* Sağ: sipariş özeti */}
      <aside className="border border-neutral-900 p-5 sm:p-6 lg:sticky lg:top-32">
        <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-white">
          Sipariş Özeti
        </h2>
        <ul className="mt-5 divide-y divide-neutral-900 border-y border-neutral-900">
          {items.map((item) => (
            <li key={item.key} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  {item.product.title}
                </p>
                {(item.variant?.color_name || item.variant?.size) && (
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {[item.variant?.color_name, item.variant?.size]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-neutral-500">
                  {item.quantity} × {formatPrice(getUnitPrice(item))}
                </p>
              </div>
              <span className="shrink-0 text-sm font-medium text-white">
                {formatPrice(getUnitPrice(item) * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs uppercase tracking-[0.2em] text-neutral-400">
            Ara Toplam
          </span>
          <span className="text-base font-semibold text-white">
            {formatPrice(subtotal)}
          </span>
        </div>

        <div className="mt-6 border-t border-neutral-900 pt-5 text-xs leading-relaxed text-neutral-500">
          <p>
            Kart bilgilerinizi bu sayfada girmiyorsunuz; ödeme iyzico&apos;nun
            güvenli 3D Secure ekranında tamamlanır.
          </p>
        </div>

        <Link
          href={whatsappUrl("Merhaba, ödeme adımında yardıma ihtiyacım var.")}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 flex items-center justify-between border border-white/10 px-4 py-3 text-xs text-neutral-300 transition-colors hover:border-white/40 hover:text-white"
        >
          <span>Destek: WhatsApp</span>
          <span className="font-medium text-white">{WHATSAPP_DISPLAY}</span>
        </Link>
      </aside>
    </div>
  );
}
