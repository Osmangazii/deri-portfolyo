"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  fetchHeroAction,
  resetHeroAction,
  saveHeroAction,
} from "@/app/admin/actions";
import { uploadImageFile } from "@/lib/uploadImage";
import { DEFAULT_HERO_ALT, DEFAULT_HERO_IMAGE } from "@/types/hero";
import type { HeroImage } from "@/types/hero";

const INPUT_CLASS =
  "w-full border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-neutral-600";

const LABEL_CLASS =
  "mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500";

/**
 * Ana sayfa hero arka plan görseli yöneticisi. Tek ayar kaydını günceller;
 * boş bırakılırsa mağaza varsayılan görsele döner.
 */
export default function HeroManager() {
  const [hero, setHero] = useState<HeroImage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await fetchHeroAction();
        if (cancelled) {
          return;
        }
        setHero(data);
        setImageUrl(data.image_url);
        setAltText(data.alt_text ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Hero ayarları yüklenemedi.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) {
      return;
    }
    setUploadError(null);
    setMessage(null);
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const url = await uploadImageFile(file, (ratio) => {
        setUploadProgress(ratio);
      });
      setImageUrl(url);
      setPreviewFailed(false);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Yükleme başarısız oldu.",
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const applyHero = (data: HeroImage) => {
    setHero(data);
    setImageUrl(data.image_url);
    setAltText(data.alt_text ?? "");
    setPreviewFailed(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      const data = await saveHeroAction({
        image_url: imageUrl,
        alt_text: altText.trim() || null,
      });
      applyHero(data);
      setMessage(
        data.image_url
          ? "Kaydedildi. Hero görseli ana sayfada güncellendi."
          : "Kaydedildi. Varsayılan hero görseli kullanılıyor.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (
      !window.confirm(
        "Hero görseli ayarı sıfırlanıp varsayılan görsele dönülecek. Emin misiniz?",
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      const data = await resetHeroAction();
      applyHero(data);
      setMessage("Sıfırlandı. Varsayılan hero görseli kullanılıyor.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sıfırlanamadı.");
    } finally {
      setIsSaving(false);
    }
  };

  const trimmedUrl = imageUrl.trim();
  const isDefault = trimmedUrl.length === 0;
  const previewSrc = trimmedUrl || DEFAULT_HERO_IMAGE;

  return (
    <section className="mt-8 border border-neutral-800 bg-neutral-950/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-white">
            Hero / Ana Arka Plan Görseli
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Ana sayfanın tam ekran açılış görseli. Boş bırakılırsa varsayılan
            görsel kullanılır.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[0.65rem] uppercase tracking-[0.15em] text-neutral-500">
          {hero?.updated_at && <span>Son güncelleme · {hero.updated_at}</span>}
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-1 font-semibold ${
              hero && hero.image_url
                ? "border-emerald-900/70 bg-emerald-950/30 text-emerald-400"
                : "border-neutral-800 text-neutral-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hero && hero.image_url ? "bg-emerald-400" : "bg-neutral-600"
              }`}
            />
            {hero && hero.image_url ? "Özel Görsel" : "Varsayılan"}
          </span>
        </div>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Yükleniyor…</p>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          {/* Görsel */}
          <div>
            <label className={LABEL_CLASS} htmlFor="hero-image-url">
              Görsel
            </label>

            <div
              role="button"
              tabIndex={0}
              aria-label="Hero görseli yükle"
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFiles(Array.from(e.dataTransfer.files));
              }}
              className={`relative aspect-video w-full cursor-pointer overflow-hidden border border-dashed bg-neutral-900 transition-colors ${
                isDragging
                  ? "border-white"
                  : "border-neutral-800 hover:border-neutral-600"
              }`}
            >
              {!previewFailed && (
                <Image
                  key={previewSrc}
                  src={previewSrc}
                  alt={altText || "Hero görsel önizlemesi"}
                  fill
                  sizes="480px"
                  unoptimized
                  className="object-cover"
                  onError={() => setPreviewFailed(true)}
                />
              )}
              {previewFailed && (
                <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs text-red-400">
                  {"Görsel önizlenemedi. URL'i kontrol edin."}
                </div>
              )}
              <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1.5 text-center text-[0.6rem] uppercase tracking-[0.2em] text-neutral-300">
                {isDefault
                  ? "Varsayılan görsel — değiştirmek için tıklayın"
                  : "Değiştirmek için sürükleyin veya tıklayın"}
              </span>
              {isUploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs uppercase tracking-[0.15em] text-white">
                  Yükleniyor…
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />

            {isUploading && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                <div
                  className="h-full rounded-full bg-white transition-all duration-200"
                  style={{ width: `${Math.round(uploadProgress * 100)}%` }}
                />
              </div>
            )}

            {uploadError && (
              <p className="mt-2 border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-400">
                {uploadError}
              </p>
            )}

            <div className="mt-3 flex gap-2">
              <input
                id="hero-image-url"
                type="text"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setPreviewFailed(false);
                }}
                className={INPUT_CLASS}
                placeholder="veya görsel URL'i yapıştırın"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="shrink-0 cursor-pointer border border-neutral-800 px-4 text-xs font-semibold uppercase tracking-[0.15em] text-neutral-300 transition-colors hover:border-white hover:text-white"
              >
                Yükle
              </button>
            </div>
            <p className="mt-1 text-[0.65rem] text-neutral-600">
              JPEG, PNG, WebP, AVIF • maks. 5MB
            </p>
          </div>

          {/* Ayarlar */}
          <div className="space-y-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="hero-alt-text">
                Alternatif Metin (opsiyonel)
              </label>
              <input
                id="hero-alt-text"
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                className={INPUT_CLASS}
                placeholder={DEFAULT_HERO_ALT}
              />
            </div>

            {error && (
              <p className="border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-400">
                {error}
              </p>
            )}
            {message && (
              <p className="border border-emerald-900/70 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                {message}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={isSaving || isUploading}
                className="cursor-pointer bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? "Kaydediliyor…" : "Kaydet"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isSaving}
                className="cursor-pointer border border-neutral-800 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Varsayılana Sıfırla
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
