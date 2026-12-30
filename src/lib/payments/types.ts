/**
 * Ödeme sağlayıcısı soyutlaması. Varsayılan sağlayıcı iyzico'dur; ileride
 * Stripe / PayTR gibi sağlayıcılar aynı arayüzü uygulayarak eklenebilir.
 */

export type CheckoutBuyer = {
  id?: string;
  name: string;
  surname: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  ip?: string;
};

export type CheckoutBasketItem = {
  id: string;
  name: string;
  category: string;
  /** Birim fiyat (TRY). */
  price: number;
  quantity: number;
};

export type CreateCheckoutParams = {
  orderId: string;
  conversationId: string;
  totalPrice: number;
  buyer: CheckoutBuyer;
  items: CheckoutBasketItem[];
  /** Ödeme sağlayıcısının sonucu bildireceği tam URL. */
  callbackUrl: string;
};

export type CreateCheckoutResult = {
  /** Banka/3D Secure ödeme sayfası URL'i. */
  paymentPageUrl: string;
  /** Sağlayıcının callback eşleşmesi için döndürdüğü token (varsa). */
  token?: string;
};

export type VerifyPaymentParams = {
  token: string;
  conversationId?: string;
  orderId?: string;
};

export type VerifyPaymentResult = {
  status: "paid" | "failed";
  paymentId?: string;
  failureReason?: string;
  raw?: unknown;
};

export interface PaymentProvider {
  /** Benzersiz sağlayıcı kimliği (örn. "iyzico"). */
  readonly id: string;
  /** Kullanıcıya gösterilecek etiket. */
  readonly label: string;
  /** Gerekli ortam değişkenleri tanımlı mı? */
  isConfigured(): boolean;
  createCheckout(params: CreateCheckoutParams): Promise<CreateCheckoutResult>;
  verifyPayment(params: VerifyPaymentParams): Promise<VerifyPaymentResult>;
}
