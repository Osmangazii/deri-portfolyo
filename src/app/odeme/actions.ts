"use server";

import { initializeCheckout } from "@/services/checkoutService";
import type {
  CardBrand,
  CheckoutCustomerInfo,
  CheckoutItemInput,
  CheckoutResult,
} from "@/types/order";

/**
 * Kartlı ödeme başlatır (server action). Gerçek akış `initializeCheckout`
 * servisindedir; aynı mantık `/api/payments/iyzico/initialize` endpoint'inden
 * de çağrılabilir.
 */
export async function startCheckoutAction(input: {
  items: CheckoutItemInput[];
  customer: CheckoutCustomerInfo;
  cardBrand?: CardBrand | string;
}): Promise<CheckoutResult> {
  return initializeCheckout(input);
}
