import { randomUUID } from "node:crypto";
import { db, ensureSchema } from "@/lib/db";
import { getDiscountedPrice } from "@/lib/pricing";
import { getProductsByIds } from "@/services/productService";
import type {
  CheckoutCustomerInfo,
  CheckoutItemInput,
  OrderItemRecord,
  OrderRecord,
  OrderStatus,
  PricedOrderItem,
} from "@/types/order";

const MAX_QUANTITY = 99;

interface OrderRow {
  id: string;
  customer_id: string | null;
  customer_info: string;
  total_amount: number;
  currency: string;
  status: OrderStatus;
  provider: string;
  provider_payment_id: string | null;
  provider_token: string | null;
  card_brand: string | null;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  variant_id: string;
  title: string;
  category: string;
  unit_price: number;
  quantity: number;
  created_at: string;
}

function parseCustomerInfo(raw: string): CheckoutCustomerInfo | null {
  try {
    const parsed = JSON.parse(raw) as Partial<CheckoutCustomerInfo>;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    return {
      fullName: String(parsed.fullName ?? ""),
      email: String(parsed.email ?? ""),
      phone: String(parsed.phone ?? ""),
      address: String(parsed.address ?? ""),
      city: String(parsed.city ?? ""),
    };
  } catch {
    return null;
  }
}

function mapOrderItem(row: OrderItemRow): OrderItemRecord {
  return {
    id: row.id,
    order_id: row.order_id,
    product_id: row.product_id,
    variant_id: row.variant_id ?? "",
    title: row.title ?? "",
    category: row.category ?? "",
    unit_price: Number(row.unit_price ?? 0),
    quantity: Number(row.quantity ?? 1),
    created_at: row.created_at ?? "",
  };
}

/**
 * Sepet kalemlerini Turso'daki güncel ürün/varyant fiyatlarıyla yeniden hesaplar.
 * İstemciden gelen fiyat/toplam asla kullanılmaz; adet, varyant ve stok doğrulanır.
 */
export async function priceCheckoutItems(
  inputs: CheckoutItemInput[],
): Promise<{ items: PricedOrderItem[]; total: number }> {
  if (!Array.isArray(inputs) || inputs.length === 0) {
    throw new Error("Sepetiniz boş.");
  }

  // Aynı ürün+varyant birden fazla satırda gelirse birleştir
  const aggregated = new Map<
    string,
    { product_id: string; variant_id: string; quantity: number }
  >();

  for (const raw of inputs) {
    if (!raw || typeof raw.product_id !== "string") {
      throw new Error("Geçersiz sepet kalemi.");
    }
    const productId = raw.product_id.trim();
    if (!productId) {
      throw new Error("Geçersiz sepet kalemi.");
    }
    const variantId =
      typeof raw.variant_id === "string" ? raw.variant_id.trim() : "";
    const quantity = Number(raw.quantity);
    if (!Number.isFinite(quantity) || quantity < 1) {
      throw new Error("Geçersiz ürün adedi.");
    }
    const safeQuantity = Math.min(MAX_QUANTITY, Math.round(quantity));
    const key = `${productId}:${variantId}`;
    const existing = aggregated.get(key);
    if (existing) {
      existing.quantity = Math.min(
        MAX_QUANTITY,
        existing.quantity + safeQuantity,
      );
    } else {
      aggregated.set(key, {
        product_id: productId,
        variant_id: variantId,
        quantity: safeQuantity,
      });
    }
  }

  const productIds = [
    ...new Set([...aggregated.values()].map((item) => item.product_id)),
  ];
  const products = await getProductsByIds(productIds);
  const byId = new Map(products.map((product) => [product.id, product]));

  const items: PricedOrderItem[] = [];
  for (const entry of aggregated.values()) {
    const product = byId.get(entry.product_id);
    if (!product) {
      throw new Error("Sepetteki bir ürün artık mevcut değil.");
    }

    let adjustment = 0;
    if (entry.variant_id) {
      const variant = product.variants?.find(
        (item) => item.id === entry.variant_id,
      );
      if (!variant) {
        throw new Error(
          `"${product.title}" için seçili varyant bulunamadı.`,
        );
      }
      if (variant.stock < entry.quantity) {
        throw new Error(
          `"${product.title}" için yeterli stok yok (kalan: ${variant.stock}).`,
        );
      }
      adjustment = variant.price_adjustment;
    }

    const unitPrice =
      Math.round((getDiscountedPrice(product) + adjustment) * 100) / 100;
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new Error(`"${product.title}" için fiyat hesaplanamadı.`);
    }

    items.push({
      product_id: product.id,
      variant_id: entry.variant_id,
      title: product.title,
      category: product.category,
      unit_price: unitPrice,
      quantity: entry.quantity,
    });
  }

  const total =
    Math.round(
      items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0) *
        100,
    ) / 100;
  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("Sipariş toplamı geçersiz.");
  }

  return { items, total };
}

/** Pending siparişi ve kalemlerini tek transaction'da kaydeder. */
export async function createOrder(input: {
  customerId: string | null;
  customerInfo: CheckoutCustomerInfo;
  items: PricedOrderItem[];
  total: number;
  provider: string;
  cardBrand: string;
}): Promise<string> {
  await ensureSchema();
  const orderId = randomUUID();

  const statements = [
    {
      sql: `insert into orders (id, customer_id, customer_info, total_amount, currency, status, provider, card_brand)
            values (?, ?, ?, ?, 'TRY', 'pending', ?, ?)`,
      args: [
        orderId,
        input.customerId,
        JSON.stringify(input.customerInfo),
        input.total,
        input.provider,
        input.cardBrand,
      ],
    },
    ...input.items.map((item) => ({
      sql: `insert into order_items (id, order_id, product_id, variant_id, title, category, unit_price, quantity)
            values (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        randomUUID(),
        orderId,
        item.product_id,
        item.variant_id,
        item.title,
        item.category,
        item.unit_price,
        item.quantity,
      ],
    })),
  ];

  await db.batch(statements, "write");
  return orderId;
}

/** Ödeme sağlayıcısının döndürdüğü token'ı siparişe bağlar (callback eşleşmesi için). */
export async function setOrderPaymentToken(
  orderId: string,
  token: string,
): Promise<void> {
  await ensureSchema();
  await db.execute({
    sql: "update orders set provider_token = ?, updated_at = datetime('now') where id = ?",
    args: [token, orderId],
  });
}

async function loadOrderItems(orderId: string): Promise<OrderItemRecord[]> {
  const result = await db.execute({
    sql: "select * from order_items where order_id = ? order by created_at",
    args: [orderId],
  });
  return (result.rows as unknown as OrderItemRow[]).map(mapOrderItem);
}

function mapOrder(row: OrderRow, items: OrderItemRecord[]): OrderRecord {
  return {
    id: row.id,
    customer_id: row.customer_id ?? null,
    customer_info: parseCustomerInfo(row.customer_info ?? ""),
    total_amount: Number(row.total_amount ?? 0),
    currency: row.currency ?? "TRY",
    status: row.status,
    provider: row.provider ?? "iyzico",
    provider_payment_id: row.provider_payment_id ?? null,
    provider_token: row.provider_token ?? null,
    card_brand: row.card_brand ?? "",
    failure_reason: row.failure_reason ?? null,
    created_at: row.created_at ?? "",
    updated_at: row.updated_at ?? "",
    items,
  };
}

export async function getOrderById(
  orderId: string,
): Promise<OrderRecord | null> {
  if (!orderId) {
    return null;
  }
  await ensureSchema();
  const result = await db.execute({
    sql: "select * from orders where id = ? limit 1",
    args: [orderId],
  });
  const row = result.rows[0] as unknown as OrderRow | undefined;
  if (!row) {
    return null;
  }
  const items = await loadOrderItems(orderId);
  return mapOrder(row, items);
}

export async function getOrderByPaymentToken(
  token: string,
): Promise<OrderRecord | null> {
  if (!token) {
    return null;
  }
  await ensureSchema();
  const result = await db.execute({
    sql: "select * from orders where provider_token = ? limit 1",
    args: [token],
  });
  const row = result.rows[0] as unknown as OrderRow | undefined;
  if (!row) {
    return null;
  }
  const items = await loadOrderItems(row.id);
  return mapOrder(row, items);
}

/**
 * İdempotent ödeme onayı: yalnızca `pending` → `paid` geçişini yapan çağrı
 * stok düşümünü ve (girişli müşteride) kalıcı sepet temizliğini uygular.
 * Aynı callback birden çok kez gelse bile stok ikinci kez düşmez.
 */
export async function markOrderPaid(
  orderId: string,
  providerPaymentId: string,
): Promise<{ applied: boolean; order: OrderRecord | null }> {
  await ensureSchema();
  const claim = await db.execute({
    sql: `update orders
             set status = 'paid',
                 provider_payment_id = ?,
                 failure_reason = null,
                 updated_at = datetime('now')
           where id = ? and status = 'pending'`,
    args: [providerPaymentId, orderId],
  });

  if (claim.rowsAffected === 0) {
    return { applied: false, order: await getOrderById(orderId) };
  }

  const order = await getOrderById(orderId);
  if (order) {
    const statements = order.items
      .filter((item) => item.variant_id)
      .map((item) => ({
        sql: `update product_variants
                 set stock = max(stock - ?, 0)
               where id = ? and product_id = ?`,
        args: [item.quantity, item.variant_id, item.product_id],
      }));
    if (order.customer_id) {
      statements.push({
        sql: "delete from customer_cart_items where customer_id = ?",
        args: [order.customer_id],
      });
    }
    if (statements.length > 0) {
      await db.batch(statements, "write");
    }
  }

  return { applied: true, order };
}

/** Siparişi başarısız olarak işaretler (yalnızca hâlâ pending ise). */
export async function markOrderFailed(
  orderId: string,
  reason: string,
): Promise<void> {
  await ensureSchema();
  await db.execute({
    sql: `update orders
             set status = 'failed',
                 failure_reason = ?,
                 updated_at = datetime('now')
           where id = ? and status = 'pending'`,
    args: [reason.slice(0, 500), orderId],
  });
}
