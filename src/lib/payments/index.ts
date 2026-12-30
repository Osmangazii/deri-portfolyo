import { iyzicoProvider } from "@/lib/payments/iyzico";
import type { PaymentProvider } from "@/lib/payments/types";

/**
 * Kayıtlı ödeme sağlayıcıları. Yeni sağlayıcı eklemek için aynı
 * `PaymentProvider` arayüzünü uygulayan bir modül yazıp buraya ekleyin
 * (örn. `stripe`, `paytr`). Aktif sağlayıcı `PAYMENT_PROVIDER` env değişkeni
 * ile seçilir; tanımlı değilse iyzico kullanılır.
 */
const PROVIDERS: Record<string, PaymentProvider> = {
  iyzico: iyzicoProvider,
};

export function getPaymentProvider(): PaymentProvider {
  const requested =
    (process.env.PAYMENT_PROVIDER ?? "iyzico").trim().toLowerCase() || "iyzico";
  const provider = PROVIDERS[requested];
  if (!provider) {
    throw new Error(
      `Desteklenmeyen ödeme sağlayıcısı: ${requested}. Desteklenenler: ${Object.keys(PROVIDERS).join(", ")}`,
    );
  }
  return provider;
}

export type {
  CheckoutBasketItem,
  CheckoutBuyer,
  CreateCheckoutParams,
  CreateCheckoutResult,
  PaymentProvider,
  VerifyPaymentParams,
  VerifyPaymentResult,
} from "@/lib/payments/types";
