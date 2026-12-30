import Link from "next/link";
import type { Metadata } from "next";
import OrderResultCleanup from "@/components/checkout/OrderResultCleanup";
import { WHATSAPP_DISPLAY, whatsappUrl } from "@/lib/contact";
import { getOrderById } from "@/services/orderService";
import type { OrderRecord, OrderStatus } from "@/types/order";

export const metadata: Metadata = {
  title: "Ödeme Sonucu",
};

export const dynamic = "force-dynamic";

type OrderResultPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function formatTRY(value: number): string {
  return `${value.toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} TL`;
}

const STATUS_VIEW: Record<
  OrderStatus,
  { title: string; tone: string; message: string }
> = {
  paid: {
    title: "ÖDEMENİZ ALINDI",
    tone: "border-emerald-900/70 bg-emerald-950/30 text-emerald-300",
    message:
      "Siparişiniz onaylandı. Özenle paketlenip en kısa sürede kargoya verilecek.",
  },
  failed: {
    title: "ÖDEME TAMAMLANAMADI",
    tone: "border-red-900 bg-red-950/40 text-red-300",
    message:
      "Ödeme doğrulanamadı; kartınızdan çekim yapılmadıysa tekrar deneyebilirsiniz.",
  },
  pending: {
    title: "ÖDEME DOĞRULANIYOR",
    tone: "border-amber-900/70 bg-amber-950/30 text-amber-300",
    message:
      "Ödemeniz henüz onaylanmadı. Birkaç dakika içinde güncellenecektir; sayfayı yenileyebilirsiniz.",
  },
  refunded: {
    title: "SİPARİŞ İADE EDİLDİ",
    tone: "border-neutral-800 bg-neutral-900/60 text-neutral-300",
    message: "Bu sipariş için iade işlemi tamamlanmıştır.",
  },
};

export default async function OrderResultPage({
  searchParams,
}: OrderResultPageProps) {
  const sp = await searchParams;
  const orderId = typeof sp.siparis === "string" ? sp.siparis : undefined;

  let order: OrderRecord | null = null;
  if (orderId) {
    try {
      order = await getOrderById(orderId);
    } catch {
      order = null;
    }
  }

  if (!order) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-16 pt-24 sm:px-6 sm:pt-36 lg:px-8">
        <div className="border border-red-900 bg-red-950/30 p-6 text-center sm:p-10">
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            SİPARİŞ BULUNAMADI
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-neutral-400">
            Ödeme sonucunu görüntüleyemiyoruz. Ödemenizden emin değilseniz
            bizimle WhatsApp üzerinden iletişime geçin.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={whatsappUrl("Merhaba, ödeme sonucumu kontrol ettirmek istiyorum.")}
              target="_blank"
              rel="noopener noreferrer"
              className="border border-white/15 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-200 transition-colors hover:border-white hover:text-white"
            >
              WhatsApp Destek · {WHATSAPP_DISPLAY}
            </Link>
            <Link
              href="/"
              className="bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200"
            >
              ANA SAYFA
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const statusView = STATUS_VIEW[order.status];
  const orderRef = order.id.slice(0, 8).toUpperCase();
  const supportMessage = `Merhaba, #${orderRef} numaralı siparişim hakkında yardım almak istiyorum.`;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-16 pt-24 sm:px-6 sm:pt-36 lg:px-8">
      {order.status === "paid" && <OrderResultCleanup />}

      <div className={`border p-6 sm:p-10 ${statusView.tone}`}>
        <p className="text-xs font-medium uppercase tracking-[0.35em] opacity-80">
          SİPARİŞ #{orderRef}
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {statusView.title}
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-300">
          {statusView.message}
        </p>
        {order.status === "failed" && order.failure_reason && (
          <p className="mt-3 text-xs text-red-400">
            {order.failure_reason}
          </p>
        )}
      </div>

      {/* Sipariş özeti */}
      <section className="mt-8 border border-neutral-900 p-5 sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-white">
          Sipariş Özeti
        </h2>
        <ul className="mt-5 divide-y divide-neutral-900 border-y border-neutral-900">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {item.quantity} × {formatTRY(item.unit_price)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-medium text-white">
                {formatTRY(item.unit_price * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs uppercase tracking-[0.2em] text-neutral-400">
            Toplam
          </span>
          <span className="text-lg font-semibold text-white">
            {formatTRY(order.total_amount)}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
          {order.card_brand && (
            <span>
              Kart:{" "}
              <span className="text-neutral-300">
                {order.card_brand.toLocaleUpperCase("tr-TR")}
              </span>
            </span>
          )}
          {order.customer_info?.email && (
            <span>
              Sipariş bilgilendirmesi:{" "}
              <span className="text-neutral-300">
                {order.customer_info.email}
              </span>
            </span>
          )}
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {order.status === "failed" && (
          <Link
            href="/odeme"
            className="bg-white px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200"
          >
            TEKRAR DENE
          </Link>
        )}
        <Link
          href="/"
          className="border border-neutral-800 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white"
        >
          ALIŞVERİŞE DEVAM ET
        </Link>
        <Link
          href={whatsappUrl(supportMessage)}
          target="_blank"
          rel="noopener noreferrer"
          className="border border-neutral-800 px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white"
        >
          WhatsApp Destek · {WHATSAPP_DISPLAY}
        </Link>
      </div>
    </main>
  );
}
