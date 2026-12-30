export type OrderStatus = "pending" | "paid" | "failed" | "refunded";

export type CardBrand = "visa" | "mastercard" | "troy";

export type CheckoutCustomerInfo = {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
};

export type CheckoutItemInput = {
  product_id: string;
  variant_id?: string;
  quantity: number;
};

/** Sunucu tarafında Turso fiyatlarıyla hesaplanmış sipariş kalemi. */
export type PricedOrderItem = {
  product_id: string;
  /** Varyant yoksa boş string. */
  variant_id: string;
  title: string;
  category: string;
  unit_price: number;
  quantity: number;
};

export type OrderItemRecord = PricedOrderItem & {
  id: string;
  order_id: string;
  created_at: string;
};

export type OrderRecord = {
  id: string;
  customer_id: string | null;
  customer_info: CheckoutCustomerInfo | null;
  total_amount: number;
  currency: string;
  status: OrderStatus;
  provider: string;
  provider_payment_id: string | null;
  provider_token: string | null;
  card_brand: string;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
  items: OrderItemRecord[];
};

export type CheckoutResult =
  | { ok: true; orderId: string; paymentPageUrl: string }
  | { ok: false; error: string };
