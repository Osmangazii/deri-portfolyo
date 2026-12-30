"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  fetchSiteBackgroundAction,
  resetSiteBackgroundAction,
  saveSiteBackgroundAction,
} from "@/app/admin/actions";
import { uploadImageFile } from "@/lib/uploadImage";
import { DEFAULT_BG_OPACITY } from "@/types/siteBackground";
import type { SiteBackground } from "@/types/siteBackground";

const INPUT_CLASS =
  "w-full border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-neutral-600";

const LABEL_CLASS =
  "mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500";

/**
 * Kategoriler + Footer ortak arka plan görseli yöneticisi. Tek ayar kaydını
 * günceller; sıfırlandığında mağaza mat koyu yedek zemine döner.
 */
export default function SiteBackgroundManager() {
  const [background, setBackground] = useState<SiteBackground | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [opacity, setOpacity] = useState(DEFAULT_BG_OPACITY);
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
        const data = await fetchSiteBackgroundAction();
        if (cancelled) {
          return;
        }
        setBackground(data);
        setEnabled(data.enabled);
        setImageUrl(data.image_url);
        setOpacity(data.opacity);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Arka plan ayarları yüklenemedi.",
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
      setEnabled(true);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Yükleme başarısız oldu.",
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const applyBackground = (data: SiteBackground) => {
    setBackground(data);
    setEnabled(data.enabled);
    setImageUrl(data.image_url);
    setOpacity(data.opacity);
    setPreviewFailed(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (enabled && !imageUrl.trim()) {
      setError("Arka planı etkinleştirmek için bir görsel yükleyin veya URL girin.");
      return;
    }
    setIsSaving(true);
    try {
      const data = await saveSiteBackgroundAction({
        enabled,
        image_url: imageUrl,
        opacity,
      });
      applyBackground(data);
      setMessage(
        data.enabled
          ? "Kaydedildi. Kategoriler + Footer arka planı güncellendi."
          : "Kaydedildi. Arka plan görseli devre dışı.",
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
        "Kategoriler + Footer arka plan ayarı sıfırlanıp mat koyu zemine dönülecek. Emin misiniz?",
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      const data = await resetSiteBackgroundAction();
      applyBackground(data);
      setMessage("Sıfırlandı. Mat koyu yedek zemin kullanılıyor.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sıfırlanamadı.");
    } finally {
      setIsSaving(false);
    }
  };

  const trimmedUrl = imageUrl.trim();
  const showPreviewImage = trimmedUrl.length > 0 && !previewFailed;
  const overlayAlpha = Math.min(100, Math.max(0, opacity)) / 100;

  return (
    <section className="mt-8 border border-neutral-800 bg-neutral-950/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-white">
            Kategoriler &amp; Footer Arka Plan Görseli
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Kategoriler bölümü ve footer tek paylaşılan arka planı kullanır.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[0.65rem] uppercase tracking-[0.15em] text-neutral-500">
          {background?.updated_at && (
            <span>Son güncelleme · {background.updated_at}</span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-1 font-semibold ${
              background?.enabled && background.image_url
                ? "border-emerald-900/70 bg-emerald-950/30 text-emerald-400"
                : "border-neutral-800 text-neutral-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                background?.enabled && background.image_url
                  ? "bg-emerald-400"
                  : "bg-neutral-600"
              }`}
            />
            {background?.enabled && background.image_url
              ? "Yayında"
              : "Mat Zemin"}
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
          {/* Görsel + önizleme */}
          <div>
            <label className={LABEL_CLASS} htmlFor="site-bg-image-url">
              Görsel
            </label>

            <div
              role="button"
              tabIndex={0}
              aria-label="Arka plan görseli yükle"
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
              className={`relative aspect-video w-full cursor-pointer overflow-hidden border border-dashed bg-neutral-950 transition-colors ${
                isDragging
                  ? "border-white"
                  : "border-neutral-800 hover:border-neutral-600"
              }`}
            >
              {showPreviewImage ? (
                <Image
                  key={trimmedUrl}
                  src={trimmedUrl}
                  alt="Arka plan görsel önizlemesi"
                  fill
                  sizes="480px"
                  unoptimized
                  className="object-cover object-center"
                  onError={() => setPreviewFailed(true)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs text-neutral-600">
                  {previewFailed
                    ? "Görsel önizlenemedi. URL'i kontrol edin."
                    : "Mat koyu zemin — görsel yok"}
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(180deg, rgba(0,0,0,${Math.max(0, overlayAlpha - 0.15)}) 0%, rgba(0,0,0,${overlayAlpha}) 45%, rgba(0,0,0,${Math.min(1, overlayAlpha + 0.15)}) 100%)`,
                }}
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1.5 text-center text-[0.6rem] uppercase tracking-[0.2em] text-neutral-300">
                {isUploading
                  ? "Yükleniyor…"
                  : "Değiştirmek için sürükleyin veya tıklayın"}
              </span>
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
                id="site-bg-image-url"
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
            <div className="flex items-center justify-between gap-4 border border-neutral-800 px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-white">
                  Arka Planı Etkinleştir
                </p>
                <p className="mt-0.5 text-[0.65rem] text-neutral-500">
                  Kapatıldığında mat koyu yedek zemin kullanılır.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Arka planı etkinleştir"
                onClick={() => setEnabled((prev) => !prev)}
                className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                  enabled
                    ? "border-white bg-white"
                    : "border-neutral-700 bg-neutral-900"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full transition-all duration-200 ${
                    enabled
                      ? "left-[1.375rem] bg-black"
                      : "left-0.5 bg-neutral-500"
                  }`}
                />
              </button>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  className="text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500"
                  htmlFor="site-bg-opacity"
                >
                  Karartma Opaklığı
                </label>
                <span className="text-xs font-semibold text-white">
                  %{opacity}
                </span>
              </div>
              <input
                id="site-bg-opacity"
                type="range"
                min={0}
                max={100}
                step={5}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full cursor-pointer accent-white"
              />
              <p className="mt-1 text-[0.65rem] text-neutral-600">
                Yüksek değer metin okunabilirliğini artırır (önerilen: %60-75).
              </p>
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
