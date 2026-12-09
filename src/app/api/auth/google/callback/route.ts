import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { setCustomerSession } from "@/lib/customer-auth";
import {
  createCustomer,
  getCustomerRowByEmail,
  getCustomerRowByGoogleId,
  linkGoogleAccount,
} from "@/services/customerService";

export const dynamic = "force-dynamic";

type GoogleToken = { access_token?: string };
type GoogleProfile = {
  id?: string;
  email?: string;
  name?: string;
  picture?: string;
};

/** Google OAuth geri dönüşü: eşleşen e-postayı bağlar ya da yeni müşteri oluşturur. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL ?? url.origin;
  const failure = (reason: string) =>
    NextResponse.redirect(new URL(`/hesabim?error=${reason}`, siteUrl));

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const store = await cookies();
  const expectedState = store.get("google_oauth_state")?.value;
  store.delete("google_oauth_state");

  if (!code || !state || !expectedState || state !== expectedState) {
    return failure("oauth-state");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return failure("google-config");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${siteUrl}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!tokenRes.ok) {
    return failure("token");
  }
  const token = (await tokenRes.json()) as GoogleToken;
  if (!token.access_token) {
    return failure("token");
  }

  const infoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
    cache: "no-store",
  });
  if (!infoRes.ok) {
    return failure("profile");
  }
  const profile = (await infoRes.json()) as GoogleProfile;
  if (!profile.id || !profile.email) {
    return failure("profile");
  }

  const email = profile.email.toLowerCase();

  let customer = await getCustomerRowByGoogleId(profile.id);
  if (!customer) {
    const existing = await getCustomerRowByEmail(email);
    if (existing) {
      // Aynı e-posta ile hesap varsa Google kimliğini bağla
      await linkGoogleAccount(existing.id, profile.id, profile.picture ?? null);
      customer = {
        ...existing,
        google_id: profile.id,
        avatar_url: profile.picture ?? existing.avatar_url,
      };
    } else {
      customer = await createCustomer({
        email,
        googleId: profile.id,
        fullName: profile.name ?? null,
        avatarUrl: profile.picture ?? null,
      });
    }
  }

  await setCustomerSession(customer.id);
  return NextResponse.redirect(new URL("/hesabim", siteUrl));
}
