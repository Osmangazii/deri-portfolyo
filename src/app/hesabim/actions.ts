"use server";

import { redirect } from "next/navigation";
import {
  clearCustomerSession,
  getCurrentCustomer,
  hashPassword,
  setCustomerSession,
  verifyPassword,
} from "@/lib/customer-auth";
import {
  addFavorite,
  createCustomer,
  getCustomerRowByEmail,
  getFavoriteIds,
  getPersistentCart,
  mergePersistentCart,
  removeFavorite,
  replacePersistentCart,
} from "@/services/customerService";
import type { CustomerRow } from "@/services/customerService";
import type {
  AuthResult,
  Customer,
  PersistCartItem,
  PersistedCartItem,
} from "@/types/customer";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

function toCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name ?? null,
    avatar_url: row.avatar_url ?? null,
    created_at: row.created_at,
  };
}

// ------------------------------------------------------------
// E-posta / şifre
// ------------------------------------------------------------

export async function registerAction(input: {
  email: string;
  password: string;
  fullName: string;
}): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const password = input.password;

  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "Geçerli bir e-posta girin." };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Şifre en az ${MIN_PASSWORD_LENGTH} karakter olmalı.`,
    };
  }

  try {
    const existing = await getCustomerRowByEmail(email);
    if (existing) {
      return { ok: false, error: "Bu e-posta ile bir hesap zaten var." };
    }

    const row = await createCustomer({
      email,
      passwordHash: hashPassword(password),
      fullName: fullName || null,
    });
    await setCustomerSession(row.id);
    return { ok: true, customer: toCustomer(row) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Kayıt başarısız oldu.",
    };
  }
}

export async function loginAction(input: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();

  try {
    const row = await getCustomerRowByEmail(email);
    if (!row || !verifyPassword(input.password, row.password_hash)) {
      return { ok: false, error: "Hatalı e-posta veya şifre." };
    }
    await setCustomerSession(row.id);
    return { ok: true, customer: toCustomer(row) };
  } catch {
    return { ok: false, error: "Giriş sırasında bir hata oluştu." };
  }
}

export async function logoutCustomerAction(): Promise<void> {
  await clearCustomerSession();
  redirect("/hesabim");
}

// ------------------------------------------------------------
// Favoriler
// ------------------------------------------------------------

export async function getFavoriteIdsAction(): Promise<string[]> {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return [];
  }
  return getFavoriteIds(customer.id);
}

export async function toggleFavoriteAction(
  productId: string,
): Promise<{ favorited: boolean }> {
  const customer = await getCurrentCustomer();
  if (!customer) {
    throw new Error("Favoriler için giriş yapmalısınız.");
  }
  const current = await getFavoriteIds(customer.id);
  if (current.includes(productId)) {
    await removeFavorite(customer.id, productId);
    return { favorited: false };
  }
  await addFavorite(customer.id, productId);
  return { favorited: true };
}

/** Misafirken işaretlenen favorileri girişte DB'ye taşır ve birleşik listeyi döner. */
export async function mergeFavoritesAction(
  productIds: string[],
): Promise<string[]> {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return [];
  }
  for (const productId of productIds) {
    await addFavorite(customer.id, productId);
  }
  return getFavoriteIds(customer.id);
}

// ------------------------------------------------------------
// Sepet kalıcılığı
// ------------------------------------------------------------

/** Misafir sepetini mevcut kalıcı sepetle birleştirir ve birleşik sepeti döner. */
export async function mergeCartAction(
  items: PersistCartItem[],
): Promise<PersistedCartItem[]> {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return [];
  }
  return mergePersistentCart(customer.id, items);
}

/** Kalıcı sepeti verilen kalemlerle birebir değiştirir. */
export async function replaceCartAction(
  items: PersistCartItem[],
): Promise<void> {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return;
  }
  await replacePersistentCart(customer.id, items);
}

export async function getCartAction(): Promise<PersistedCartItem[]> {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return [];
  }
  return getPersistentCart(customer.id);
}
