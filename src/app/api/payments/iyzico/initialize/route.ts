import { NextResponse } from "next/server";
import { initializeCheckout } from "@/services/checkoutService";
import type {
  CheckoutCustomerInfo,
  CheckoutItemInput,
} from "@/types/order";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * iyzico checkout başlatma endpoint'i.
 * Gövde: `{ items: [{ product_id, variant_id?, quantity }], customer: { fullName, email, phone, address, city }, cardBrand? }`
 * Toplam sunucuda Turso fiyatlarıyla hesaplanır; istemciden fiyat kabul edilmez.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Geçersiz istek gövdesi." },
      { status: 400 },
    );
  }

  const record =
    body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : {};
  const items = Array.isArray(record.items)
    ? (record.items as CheckoutItemInput[])
    : [];
  const customer =
    record.customer && typeof record.customer === "object"
      ? (record.customer as CheckoutCustomerInfo)
      : ({} as CheckoutCustomerInfo);
  const cardBrand =
    typeof record.cardBrand === "string" ? record.cardBrand : undefined;

  let origin: string | undefined;
  try {
    origin = new URL(request.url).origin;
  } catch {
    origin = undefined;
  }

  const result = await initializeCheckout(
    { items, customer, cardBrand },
    { origin },
  );

  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
