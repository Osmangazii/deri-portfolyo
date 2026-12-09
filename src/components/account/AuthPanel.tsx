"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { loginAction, registerAction } from "@/app/hesabim/actions";
import BrandLogo from "@/components/BrandLogo";
import { useCustomer } from "@/context/CustomerContext";

const INPUT_CLASS =
  "w-full border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-neutral-600";

type Mode = "login" | "register";

const OAUTH_ERRORS: Record<string, string> = {
  "oauth-state": "Oturum doğrulanamadı, lütfen tekrar deneyin.",
  "google-config":
    "Google girişi için gerekli ortam değişkenleri eksik: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET veya NEXT_PUBLIC_SITE_URL.",
  token: "Google ile giriş tamamlanamadı. Lütfen tekrar deneyin.",
  profile: "Google hesap bilgileri alınamadı.",
};

export default function AuthPanel({ oauthError }: { oauthError?: string }) {
  const router = useRouter();
  const { setCustomer } = useCustomer();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(() =>
    oauthError
      ? OAUTH_ERRORS[oauthError] ?? "Giriş sırasında bir hata oluştu."
      : null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const result =
        mode === "login"
          ? await loginAction({ email, password })
          : await registerAction({ email, password, fullName });

      if (!result.ok || !result.customer) {
        setError(result.error ?? "İşlem başarısız oldu.");
        return;
      }
      setCustomer(result.customer);
      router.refresh();
    } catch {
      setError("İşlem sırasında bir hata oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="border border-neutral-800 bg-neutral-950 p-8">
        <div className="flex justify-center">
          <BrandLogo variant="whiteWordmark" className="h-6 w-auto" />
        </div>
        <h1 className="mt-3 text-center text-2xl font-semibold tracking-tight text-white">
          Hesabım
        </h1>

        {/* Sekmeler */}
        <div className="mt-6 grid grid-cols-2 border border-neutral-800">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`cursor-pointer py-2.5 text-xs font-semibold uppercase tracking-[0.15em] transition-colors ${
              mode === "login"
                ? "bg-white text-black"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`cursor-pointer py-2.5 text-xs font-semibold uppercase tracking-[0.15em] transition-colors ${
              mode === "register"
                ? "bg-white text-black"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            Kayıt Ol
          </button>
        </div>

        {error && (
          <p className="mt-5 border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-400">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "register" && (
            <div>
              <label
                htmlFor="fullName"
                className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500"
              >
                Ad Soyad
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={INPUT_CLASS}
                placeholder="Adınız Soyadınız"
                autoComplete="name"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500"
            >
              E-posta
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
              placeholder="ornek@eposta.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500"
            >
              Şifre
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT_CLASS}
              placeholder="••••••••"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full cursor-pointer bg-white py-3 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting
              ? "İşleniyor…"
              : mode === "login"
                ? "Giriş Yap"
                : "Hesap Oluştur"}
          </button>
        </form>

        <div className="mt-6 border-t border-neutral-800 pt-6">
          <form action="/api/auth/google" method="get">
            <button
              type="submit"
              className="flex w-full cursor-pointer items-center justify-center gap-2 border border-neutral-700 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-200 transition-colors hover:border-white hover:text-white"
            >
              Google ile devam et
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
