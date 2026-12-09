import type { Product, VariantType } from "@/types/product";

/** Oturum açmış müşterinin (şifre içermeyen) genel görünümü. */
export type Customer = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
};

/** Sepette taşınan seçili varyant bilgisi (client + server ortak). */
export type CartVariant = {
  id: string;
  variant_type: VariantType;
  color_name: string;
  color_hex: string;
  size: string;
  price_adjustment: number;
};

/** Veritabanından yeniden kurulan kalıcı sepet satırı. */
export type PersistedCartItem = {
  key: string;
  product: Product;
  variant?: CartVariant;
  quantity: number;
};

/** Sepeti DB'ye yazarken kullanılan minimal payload. */
export type PersistCartItem = {
  product_id: string;
  /** Varyant yoksa boş string. */
  variant_id: string;
  quantity: number;
};

export type AuthResult = {
  ok: boolean;
  error?: string;
  customer?: Customer;
};
