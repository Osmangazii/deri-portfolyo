import { NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/payments";
import {
  getOrderByPaymentToken,
  markOrderFailed,
  markOrderPaid,
} from "@/services/orderService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function resolveOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

async function readToken(request: Request): Promise<string> {
  try {
    if (request.method === "POST") {
      const form = await request.formData();
      const value = form.get("token");
      if (typeof value === "string" && value) {
        return value;
      }
    }
  } catch {
    // form parse hatası → query fallback
  }
  try {
    return new URL(request.url).searchParams.get("token") ?? "";
  } catch {
    return "";
  }
}

/**
 * iyzico Checkout Form callback'i. Token ile sipariş eşleştirilir, ödeme
 * sağlayıcıdan doğrulanır ve sipariş idempotent (`pending` → `paid`) şekilde
 * onaylanır. Aynı callback birden çok kez çağrılsa bile stok bir kez düşer.
 */
async function handleCallback(request: Request): Promise<Response> {
  const origin = resolveOrigin(request);
  const token = await readToken(request);

  if (!token) {
    return NextResponse.redirect(
      new URL("/odeme/sonuc?durum=hata", origin),
    );
  }

  let order;
  try {
    order = await getOrderByPaymentToken(token);
  } catch {
    order = null;
  }

  if (!order) {
    return NextResponse.redirect(
      new URL("/odeme/sonuc?durum=hata", origin),
    );
  }

  try {
    const provider = getPaymentProvider();
    const result = await provider.verifyPayment({
      token,
      conversationId: order.id,
      orderId: order.id,
    });

    if (result.status === "paid") {
      await markOrderPaid(order.id, result.paymentId ?? token);
    } else {
      await markOrderFailed(
        order.id,
        result.failureReason ?? "Ödeme doğrulanamadı.",
      );
    }
  } catch (err) {
    await markOrderFailed(
      order.id,
      err instanceof Error ? err.message : "Ödeme doğrulama hatası.",
    ).catch(() => undefined);
  }

  return NextResponse.redirect(
    new URL(`/odeme/sonuc?siparis=${encodeURIComponent(order.id)}`, origin),
  );
}

export async function GET(request: Request): Promise<Response> {
  return handleCallback(request);
}

export async function POST(request: Request): Promise<Response> {
  return handleCallback(request);
}
