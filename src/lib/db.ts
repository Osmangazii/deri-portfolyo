import { createClient } from "@libsql/client";
import type { Client } from "@libsql/client";

/**
 * Turso (cloud SQLite) bağlantısı.
 * - Prodüksiyon/Vercel: `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` env değişkenleri.
 * - Yerel geliştirme: env tanımlı değilse `file:local.db` dosyasına düşer
 *   (token gerekmez). Vercel'de dosya sistemi kalıcı olmadığı için mutlaka
 *   Turso URL/token kullanılmalıdır.
 */
const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
const authToken = process.env.TURSO_AUTH_TOKEN;

export const db: Client = createClient({
  url,
  authToken: authToken || undefined,
});

let initPromise: Promise<void> | null = null;

async function initSchema(): Promise<void> {
  await db.execute(`
    create table if not exists products (
      id text primary key,
      title text not null,
      slug text not null unique,
      description text not null default '',
      price real not null default 0 check (price >= 0),
      category text not null,
      gender text not null default 'unisex' check (gender in ('kadin', 'erkek', 'unisex')),
      image_url text not null default '',
      images text not null default '[]',
      discount_percent real not null default 0 check (discount_percent >= 0 and discount_percent <= 100),
      in_stock integer not null default 1,
      created_at text not null default (datetime('now'))
    )
  `);
  await db.execute(
    "create index if not exists products_slug_idx on products (slug)",
  );
  await db.execute(
    "create index if not exists products_category_idx on products (category)",
  );

  // Ürün varyantları (renk ve/veya beden). products silinince ilişkili satırlar da silinir.
  await db.execute(`
    create table if not exists product_variants (
      id text primary key,
      product_id text not null references products (id) on delete cascade,
      variant_type text not null default 'both' check (variant_type in ('color', 'size', 'both', 'none')),
      color_name text,
      color_hex text,
      size text,
      price_adjustment real not null default 0,
      stock integer not null default 10
    )
  `);
  // Mevcut kurulumlar için idempotent migrasyon: variant_type sütunu yoksa ekle.
  // Not: SQLite "ADD COLUMN IF NOT EXISTS" desteklemez → PRAGMA ile kontrol edilir.
  const columnInfo = await db.execute(
    "select name from pragma_table_info('product_variants')",
  );
  const hasVariantType = columnInfo.rows.some(
    (row) => String(row.name) === "variant_type",
  );
  if (!hasVariantType) {
    await db.execute(
      "alter table product_variants add column variant_type text not null default 'both'",
    );
  }
  await db.execute(
    "create index if not exists product_variants_product_idx on product_variants (product_id)",
  );

  // Müşteriler (email/şifre + Google OAuth)
  await db.execute(`
    create table if not exists customers (
      id text primary key,
      email text not null,
      password_hash text,
      full_name text,
      google_id text,
      avatar_url text,
      created_at text not null default (datetime('now'))
    )
  `);
  await db.execute(
    "create unique index if not exists customers_email_idx on customers (email)",
  );
  await db.execute(
    "create index if not exists customers_google_idx on customers (google_id)",
  );

  // Müşteri sepeti (kalıcı). variant_id yoksa boş string (unique çalışsın diye).
  await db.execute(`
    create table if not exists customer_cart_items (
      id text primary key,
      customer_id text not null references customers (id) on delete cascade,
      product_id text not null,
      variant_id text not null default '',
      quantity integer not null default 1,
      created_at text not null default (datetime('now')),
      unique (customer_id, product_id, variant_id)
    )
  `);
  await db.execute(
    "create index if not exists customer_cart_customer_idx on customer_cart_items (customer_id)",
  );

  // Tek yuvalı karşılama pop-up'ı (tek satır: id = 'default').
  // `version` her admin kaydında artar; istemci "görüldü" durumunu buna göre tutar.
  await db.execute(`
    create table if not exists site_popup (
      id text primary key,
      enabled integer not null default 0,
      image_url text not null default '',
      link_url text,
      alt_text text,
      version integer not null default 1,
      updated_at text not null default (datetime('now'))
    )
  `);
  await db.execute(
    "insert or ignore into site_popup (id, enabled, image_url, link_url, alt_text) values ('default', 0, '', null, null)",
  );

  // Ana sayfa hero arka plan görseli ayarı (tek satır: id = 'default').
  // `image_url` boşsa istemci varsayılan görseli kullanır.
  await db.execute(`
    create table if not exists site_hero (
      id text primary key,
      image_url text not null default '',
      alt_text text,
      updated_at text not null default (datetime('now'))
    )
  `);
  await db.execute(
    "insert or ignore into site_hero (id, image_url, alt_text) values ('default', '', null)",
  );

  // Kategoriler + Footer ortak arka plan görseli ayarı (tek satır: id = 'default').
  await db.execute(`
    create table if not exists site_background (
      id text primary key,
      enabled integer not null default 0,
      image_url text not null default '',
      opacity real not null default 65 check (opacity >= 0 and opacity <= 100),
      updated_at text not null default (datetime('now'))
    )
  `);
  await db.execute(
    "insert or ignore into site_background (id, enabled, image_url, opacity) values ('default', 0, '', 65)",
  );

  // Siparişler (kartlı ödeme / iyzico). Hazırlık: status -> pending | paid | failed | refunded.
  await db.execute(`
    create table if not exists orders (
      id text primary key,
      customer_id text,
      customer_info text not null default '{}',
      total_amount real not null default 0,
      currency text not null default 'TRY',
      status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
      provider text not null default 'iyzico',
      provider_payment_id text,
      provider_token text,
      card_brand text not null default '',
      failure_reason text,
      created_at text not null default (datetime('now')),
      updated_at text not null default (datetime('now'))
    )
  `);
  // Mevcut kurulumlar için idempotent migrasyon: card_brand sütunu yoksa ekle.
  // Not: SQLite "ADD COLUMN IF NOT EXISTS" desteklemez → PRAGMA ile kontrol edilir.
  const orderColumnInfo = await db.execute(
    "select name from pragma_table_info('orders')",
  );
  const hasCardBrand = orderColumnInfo.rows.some(
    (row) => String(row.name) === "card_brand",
  );
  if (!hasCardBrand) {
    await db.execute(
      "alter table orders add column card_brand text not null default ''",
    );
  }
  await db.execute(
    "create index if not exists orders_customer_idx on orders (customer_id)",
  );
  await db.execute(
    "create index if not exists orders_status_idx on orders (status)",
  );
  await db.execute(
    "create index if not exists orders_provider_token_idx on orders (provider_token)",
  );

  // Sipariş kalemleri (fiyatlar ödeme anında sunucu tarafında hesaplanıp dondurulur).
  await db.execute(`
    create table if not exists order_items (
      id text primary key,
      order_id text not null references orders (id) on delete cascade,
      product_id text not null,
      variant_id text not null default '',
      title text not null default '',
      category text not null default '',
      unit_price real not null default 0,
      quantity integer not null default 1,
      created_at text not null default (datetime('now'))
    )
  `);
  await db.execute(
    "create index if not exists order_items_order_idx on order_items (order_id)",
  );
}

/**
 * Tabloların var olduğundan emin olur (cold start'ta ilk sorguda bir kez).
 * Hata durumunda promise sıfırlanır; sonraki çağrı yeniden dener.
 */
export function ensureSchema(): Promise<void> {
  if (!initPromise) {
    initPromise = initSchema().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}
