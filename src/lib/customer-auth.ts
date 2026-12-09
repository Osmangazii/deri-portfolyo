import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";
import { getCustomerById } from "@/services/customerService";
import type { Customer } from "@/types/customer";

const SESSION_COOKIE = "customer_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 gün

function sessionSecret(): string {
  return (
    process.env.CUSTOMER_SESSION_SECRET ??
    process.env.ADMIN_PASSWORD ??
    "dev-customer-secret-change-me"
  );
}

// ------------------------------------------------------------
// Şifre (scrypt + timingSafeEqual)
// ------------------------------------------------------------

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(
  password: string,
  stored: string | null | undefined,
): boolean {
  if (!stored) {
    return false;
  }
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) {
    return false;
  }
  const expected = Buffer.from(expectedHex, "hex");
  const actual = scryptSync(password, salt, 64);
  return (
    expected.length === actual.length && timingSafeEqual(expected, actual)
  );
}

// ------------------------------------------------------------
// Oturum token'ı (HMAC imzalı)
// ------------------------------------------------------------

type SessionPayload = { sub: string; exp: number };

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createSessionToken(customerId: string): string {
  const payload: SessionPayload = {
    sub: customerId,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) {
    return null;
  }
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) {
    return null;
  }
  const expected = Buffer.from(sign(encoded));
  const provided = Buffer.from(signature);
  if (
    expected.length !== provided.length ||
    !timingSafeEqual(expected, provided)
  ) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (
      typeof payload.sub !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp < Date.now()
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------
// Çerez işlemleri (Server Action / Route Handler içinde kullanılır)
// ------------------------------------------------------------

export async function setCustomerSession(customerId: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(customerId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearCustomerSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Server Component / Action / Route Handler içinde mevcut müşteriyi döner. */
export async function getCurrentCustomer(): Promise<Customer | null> {
  const store = await cookies();
  const payload = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!payload) {
    return null;
  }
  return getCustomerById(payload.sub);
}
