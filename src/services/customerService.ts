import { randomUUID } from "node:crypto";
import { db, ensureSchema } from "@/lib/db";
import { getProductsByIds } from "@/services/productService";
import type {
  CartVariant,
  Customer,
  PersistCartItem,
  PersistedCartItem,
} from "@/types/customer";
import type { Product } from "@/types/product";

export interface CustomerRow {
  id: string;
  email: string;
  password_hash: string | null;
  full_name: string | null;
  google_id: string | null;
  avatar_url: string | null;
  created_at: string;
}

interface FavoriteRow {
  product_id: string;
}

interface CartRow {
  product_id: string;
  variant_id: string;
  quantity: number;
}

function toPublic(row: CustomerRow): Customer {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name ?? null,
    avatar_url: row.avatar_url ?? null,
    created_at: row.created_at,
  };
}

// ------------------------------------------------------------
// Müşteri kayıtları
// ------------------------------------------------------------

export async function createCustomer(input: {
  email: string;
  passwordHash?: string | null;
  fullName?: string | null;
  googleId?: string | null;
  avatarUrl?: string | null;
}): Promise<CustomerRow> {
  await ensureSchema();
  const id = randomUUID();
  await db.execute({
    sql: "insert into customers (id, email, password_hash, full_name, google_id, avatar_url) values (?, ?, ?, ?, ?, ?)",
    args: [
      id,
      input.email.toLowerCase(),
      input.passwordHash ?? null,
      input.fullName ?? null,
      input.googleId ?? null,
      input.avatarUrl ?? null,
    ],
  });
  const row = await getCustomerRowById(id);
  if (!row) {
    throw new Error("Müşteri oluşturulamadı.");
  }
  return row;
}

export async function getCustomerRowById(id: string): Promise<CustomerRow | null> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select * from customers where id = ? limit 1",
    args: [id],
  });
  return (result.rows[0] as unknown as CustomerRow | undefined) ?? null;
}

export async function getCustomerRowByEmail(
  email: string,
): Promise<CustomerRow | null> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select * from customers where email = ? limit 1",
    args: [email.toLowerCase()],
  });
  return (result.rows[0] as unknown as CustomerRow | undefined) ?? null;
}

export async function getCustomerRowByGoogleId(
  googleId: string,
): Promise<CustomerRow | null> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select * from customers where google_id = ? limit 1",
    args: [googleId],
  });
  return (result.rows[0] as unknown as CustomerRow | undefined) ?? null;
}

export async function getCustomerById(id: string): Promise<Customer | null> {
  const row = await getCustomerRowById(id);
  return row ? toPublic(row) : null;
}

export async function linkGoogleAccount(
  customerId: string,
  googleId: string,
  avatarUrl: string | null,
): Promise<void> {
  await ensureSchema();
  await db.execute({
    sql: "update customers set google_id = ?, avatar_url = coalesce(?, avatar_url) where id = ?",
    args: [googleId, avatarUrl, customerId],
  });
}

// ------------------------------------------------------------
// Favoriler
// ------------------------------------------------------------

export async function getFavoriteIds(customerId: string): Promise<string[]> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select product_id from customer_favorites where customer_id = ? order by created_at desc",
    args: [customerId],
  });
  return (result.rows as unknown as FavoriteRow[]).map((row) => row.product_id);
}

export async function addFavorite(
  customerId: string,
  productId: string,
): Promise<void> {
  await ensureSchema();
  await db.execute({
    sql: `insert into customer_favorites (id, customer_id, product_id)
          values (?, ?, ?)
          on conflict (customer_id, product_id) do nothing`,
    args: [randomUUID(), customerId, productId],
  });
}

export async function removeFavorite(
  customerId: string,
  productId: string,
): Promise<void> {
  await ensureSchema();
  await db.execute({
    sql: "delete from customer_favorites where customer_id = ? and product_id = ?",
    args: [customerId, productId],
  });
}

export async function getFavoriteProducts(
  customerId: string,
): Promise<Product[]> {
  const ids = await getFavoriteIds(customerId);
  if (ids.length === 0) {
    return [];
  }
  const products = await getProductsByIds(ids);
  const byId = new Map(products.map((product) => [product.id, product]));
  return ids
    .map((id) => byId.get(id))
    .filter((product): product is Product => Boolean(product));
}

// ------------------------------------------------------------
// Kalıcı sepet
// ------------------------------------------------------------

function variantOf(product: Product, variantId: string): CartVariant | undefined {
  if (!variantId) {
    return undefined;
  }
  const variant = product.variants?.find((item) => item.id === variantId);
  if (!variant) {
    return undefined;
  }
  return {
    id: variant.id,
    variant_type: variant.variant_type,
    color_name: variant.color_name,
    color_hex: variant.color_hex,
    size: variant.size,
    price_adjustment: variant.price_adjustment,
  };
}

export async function getPersistentCart(
  customerId: string,
): Promise<PersistedCartItem[]> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select product_id, variant_id, quantity from customer_cart_items where customer_id = ? order by created_at",
    args: [customerId],
  });
  const rows = result.rows as unknown as CartRow[];
  if (rows.length === 0) {
    return [];
  }

  const products = await getProductsByIds([
    ...new Set(rows.map((row) => row.product_id)),
  ]);
  const byId = new Map(products.map((product) => [product.id, product]));

  const items: PersistedCartItem[] = [];
  for (const row of rows) {
    const product = byId.get(row.product_id);
    if (!product) {
      continue;
    }
    const variant = variantOf(product, row.variant_id);
    if (row.variant_id && !variant) {
      continue;
    }
    items.push({
      key: row.variant_id ? `${product.id}:${row.variant_id}` : product.id,
      product,
      variant,
      quantity: Math.max(1, Number(row.quantity)),
    });
  }
  return items;
}

/** Misafir (local) sepet kalemlerini mevcut kalıcı sepetle birleştirir. */
export async function mergePersistentCart(
  customerId: string,
  items: PersistCartItem[],
): Promise<PersistedCartItem[]> {
  await ensureSchema();
  const statements = items
    .filter((item) => item.product_id)
    .map((item) => ({
      sql: `insert into customer_cart_items (id, customer_id, product_id, variant_id, quantity)
            values (?, ?, ?, ?, ?)
            on conflict (customer_id, product_id, variant_id)
            do update set quantity = quantity + excluded.quantity`,
      args: [
        randomUUID(),
        customerId,
        item.product_id,
        item.variant_id ?? "",
        Math.max(1, Math.round(item.quantity)),
      ],
    }));

  if (statements.length > 0) {
    await db.batch(statements, "write");
  }
  return getPersistentCart(customerId);
}

/** Kalıcı sepeti verilen kalemlerle birebir değiştirir. */
export async function replacePersistentCart(
  customerId: string,
  items: PersistCartItem[],
): Promise<void> {
  await ensureSchema();

  // Aynı ürün+varyant birden fazla satırda gelirse miktarları topla
  const aggregated = new Map<string, PersistCartItem>();
  for (const item of items) {
    if (!item.product_id) {
      continue;
    }
    const variantId = item.variant_id ?? "";
    const key = `${item.product_id}:${variantId}`;
    const existing = aggregated.get(key);
    aggregated.set(key, {
      product_id: item.product_id,
      variant_id: variantId,
      quantity: (existing?.quantity ?? 0) + Math.max(1, Math.round(item.quantity)),
    });
  }

  await db.batch(
    [
      {
        sql: "delete from customer_cart_items where customer_id = ?",
        args: [customerId],
      },
      ...[...aggregated.values()].map((item) => ({
        sql: "insert into customer_cart_items (id, customer_id, product_id, variant_id, quantity) values (?, ?, ?, ?, ?)",
        args: [randomUUID(), customerId, item.product_id, item.variant_id, item.quantity],
      })),
    ],
    "write",
  );
}
