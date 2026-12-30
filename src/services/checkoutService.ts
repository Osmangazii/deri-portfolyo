import { headers } from "next/headers";
import { WHATSAPP_DISPLAY } from "@/lib/contact";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { getPaymentProvider } from "@/lib/payments";
import {
  createOrder,
  markOrderFailed,
  priceCheckoutItems,
  setOrderPaymentToken,
} from "@/services/orderService";
import type {
  CardBrand,
  CheckoutCustomerInfo,
  CheckoutItemInput,
  CheckoutResult,
} from "@/types/order";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CARD_BRANDS: readonly CardBrand[] = ["visa", "mastercard", "troy"] as const;

export type CheckoutRequestInput = {
  items: CheckoutItemInput[];
  customer: CheckoutCustomerInfo;
  /** Kullanıcının seçtiği kart markası (bilgi amaçlı kaydedilir). */
  cardBrand?: string;
};

function normalizeCardBrand(value: unknown): CardBrand {
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
  return (CARD_BRANDS as readonly string[]).includes(normalized)
    ? (normalized as CardBrand)
    : "visa";
}

function normalizeCustomer(raw: CheckoutCustomerInfo): CheckoutCustomerInfo {
  const fullName = String(raw?.fullName ?? "").trim();
  const email = String(raw?.email ?? "").trim().toLowerCase();
  const phone = String(raw?.phone ?? "").trim();
  const address = String(raw?.address ?? "").trim();
  const city = String(raw?.city ?? "").trim();

  if (fullName.length < 2) {
    throw new Error("Lütfen ad ve soyadınızı girin.");
  }
  if (!EMAIL_RE.test(email)) {
    throw new Error("Geçerli bir e-posta adresi girin.");
  }
  if (phone.replace(/\D/g, "").length < 10) {
    throw new Error("Geçerli bir telefon numarası girin.");
  }
  if (address.length < 10) {
    throw new Error("Lütfen teslimat adresinizi girin.");
  }
  if (city.length < 2) {
    throw new Error("Lütfen şehir girin.");
  }

  return { fullName, email, phone, address, city };
}

function splitName(fullName: string): { name: string; surname: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { name: "Müşteri", surname: "Arternative" };
  }
  if (parts.length === 1) {
    return { name: parts[0], surname: parts[0] };
  }
  const surname = parts.pop() as string;
  return { name: parts.join(" "), surname };
}

/**
 * Callback URL'i için origin belirler:
 * 1) `NEXT_PUBLIC_SITE_URL` (tanımlıysa)
 * 2) API route'tan verilen istek origin'i
 * 3) Server action bağlamında istek header'ları (host + proto)
 */
async function resolveOrigin(providedOrigin?: string): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (providedOrigin?.trim()) {
    return providedOrigin.trim().replace(/\/+$/, "");
  }
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const proto =
    requestHeaders.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.")
      ? "http"
      : "https");
  return `${proto}://${host}`;
}

/**
 * Kartlı ödeme başlatır: sepet kalemlerini Turso fiyatlarıyla sunucuda
 * yeniden hesaplar, pending sipariş oluşturur ve seçili ödeme sağlayıcısından
 * (varsayılan iyzico Checkout Form / 3D Secure) ödeme sayfası URL'i döner.
 * Hem server action hem de `/api/payments/iyzico/initialize` endpoint'i bunu kullanır.
 */
export async function initializeCheckout(
  input: CheckoutRequestInput,
  options?: { origin?: string },
): Promise<CheckoutResult> {
  try {
    if (!input || !Array.isArray(input.items)) {
      return { ok: false, error: "Sepetiniz boş." };
    }

    const customerInfo = normalizeCustomer(input.customer);
    const cardBrand = normalizeCardBrand(input.cardBrand);

    const provider = getPaymentProvider();
    if (!provider.isConfigured()) {
      return {
        ok: false,
        error: `Kredi kartı ödeme altyapısı henüz yapılandırılmamış. Siparişiniz için WhatsApp'tan bize ulaşabilirsiniz: ${WHATSAPP_DISPLAY}`,
      };
    }

    // Sunucu tarafı fiyat doğrulaması — istemciden gelen tutarlara güvenilmez
    const { items, total } = await priceCheckoutItems(input.items);

    let customerId: string | null = null;
    try {
      const customer = await getCurrentCustomer();
      customerId = customer?.id ?? null;
    } catch {
      customerId = null;
    }

    const orderId = await createOrder({
      customerId,
      customerInfo,
      items,
      total,
      provider: provider.id,
      cardBrand,
    });

    const origin = await resolveOrigin(options?.origin);
    const { name, surname } = splitName(customerInfo.fullName);

    try {
      const result = await provider.createCheckout({
        orderId,
        conversationId: orderId,
        totalPrice: total,
        buyer: {
          id: customerId ?? undefined,
          name,
          surname,
          email: customerInfo.email,
          phone: customerInfo.phone,
          address: customerInfo.address,
          city: customerInfo.city,
        },
        items: items.map((item) => ({
          id: item.variant_id
            ? `${item.product_id}:${item.variant_id}`
            : item.product_id,
          name: item.title,
          category: item.category,
          price: item.unit_price,
          quantity: item.quantity,
        })),
        callbackUrl: `${origin}/api/payments/iyzico/callback`,
      });

      if (result.token) {
        await setOrderPaymentToken(orderId, result.token);
      }

      return {
        ok: true,
        orderId,
        paymentPageUrl: result.paymentPageUrl,
      };
    } catch (providerError) {
      const message =
        providerError instanceof Error
          ? providerError.message
          : "Ödeme başlatılamadı.";
      await markOrderFailed(orderId, message).catch(() => undefined);
      return { ok: false, error: message };
    }
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Ödeme başlatılırken hata oluştu.",
    };
  }
}
