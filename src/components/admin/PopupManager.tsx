"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  clearPopupAction,
  fetchPopupAction,
  savePopupAction,
} from "@/app/admin/actions";
import { uploadImageFile } from "@/lib/uploadImage";
import type { SitePopup } from "@/types/popup";

const INPUT_CLASS =
  "w-full border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-neutral-600";

const LABEL_CLASS =
  "mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500";

/**
 * Tek yuvalı karşılama pop-up yöneticisi. Yeni kayıt açmaz; mevcut tek
 * `default` kaydını günceller / temizler.
 */
export default function PopupManager() {
  const [popup, setPopup] = useState<SitePopup | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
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
        const data = await fetchPopupAction();
        if (cancelled) {
          return;
        }
        setPopup(data);
        setEnabled(data.enabled);
        setImageUrl(data.image_url);
        setLinkUrl(data.link_url ?? "");
        setAltText(data.alt_text ?? "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Pop-up ayarları yüklenemedi.",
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

  const applyPopup = (data: SitePopup) => {
    setPopup(data);
    setEnabled(data.enabled);
    setImageUrl(data.image_url);
    setLinkUrl(data.link_url ?? "");
    setAltText(data.alt_text ?? "");
    setPreviewFailed(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (enabled && !imageUrl.trim()) {
      setError("Pop-up'ı etkinleştirmek için bir görsel yükleyin veya URL girin.");
      return;
    }
    setIsSaving(true);
    try {
      const data = await savePopupAction({
        enabled,
        image_url: imageUrl,
        link_url: linkUrl.trim() || null,
        alt_text: altText.trim() || null,
      });
      applyPopup(data);
      setMessage(
        data.enabled
          ? "Kaydedildi. Pop-up mağazada girildiğinde görünecek."
          : "Kaydedildi. Pop-up şu an devre dışı.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleClear = async () => {
    if (
      !window.confirm(
        "Karşılama pop-up'ı tamamen temizlenecek ve devre dışı bırakılacak. Emin misiniz?",
      )
    ) {
      return;
    }
    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      const data = await clearPopupAction();
      applyPopup(data);
      setMessage("Pop-up temizlendi ve devre dışı bırakıldı.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Temizlenemedi.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="mt-8 border border-neutral-800 bg-neutral-950/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.25em] text-white">
            Karşılama Pop-up
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Tek yuva — yeni kayıt açılmaz, mevcut pop-up güncellenir.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[0.65rem] uppercase tracking-[0.15em] text-neutral-500">
          {popup && (
            <span>
              Sürüm {popup.version}
              {popup.updated_at ? ` · ${popup.updated_at}` : ""}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 border px-2 py-1 font-semibold ${
              popup?.enabled
                ? "border-emerald-900/70 bg-emerald-950/30 text-emerald-400"
                : "border-neutral-800 text-neutral-500"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                popup?.enabled ? "bg-emerald-400" : "bg-neutral-600"
              }`}
            />
            {popup?.enabled ? "Yayında" : "Devre Dışı"}
          </span>
        </div>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Yükleniyor…</p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Görsel */}
          <div>
            <label className={LABEL_CLASS} htmlFor="popup-image-url">
              Görsel
            </label>

            {imageUrl.trim() && !previewFailed ? (
              <div className="relative aspect-square w-full max-w-xs overflow-hidden border border-neutral-800 bg-neutral-900">
                <Image
                  src={imageUrl}
                  alt={altText || "Pop-up görsel önizlemesi"}
                  fill
                  sizes="320px"
                  unoptimized
                  className="object-contain"
                  onError={() => setPreviewFailed(true)}
                />
                <button
                  type="button"
                  aria-label="Görseli kaldır"
                  title="Görseli kaldır"
                  onClick={() => {
                    setImageUrl("");
                    setPreviewFailed(false);
                  }}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/80 text-sm text-white transition-colors hover:bg-black"
                >
                  ×
                </button>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                aria-label="Pop-up görseli yükle"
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
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-4 py-10 text-center transition-colors ${
                  isDragging
                    ? "border-white bg-white/5"
                    : "border-neutral-800 bg-neutral-950 hover:border-neutral-600"
                }`}
              >
                <span className="text-xs uppercase tracking-[0.15em] text-neutral-300">
                  {isUploading
                    ? "Yükleniyor…"
                    : "Görseli sürükleyin veya tıklayın"}
                </span>
                <span className="text-[0.65rem] text-neutral-600">
                  JPEG, PNG, WebP, AVIF • maks. 5MB
                </span>
              </div>
            )}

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
                id="popup-image-url"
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
            {previewFailed && (
              <p className="mt-1 text-[0.65rem] text-red-400">
                {"Görsel önizlenemedi. URL'i kontrol edin."}
              </p>
            )}
          </div>

          {/* Ayarlar */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 border border-neutral-800 px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-white">
                  {"Pop-up'ı Etkinleştir"}
                </p>
                <p className="mt-0.5 text-[0.65rem] text-neutral-500">
                  Kapatıldığında mağazada gösterilmez.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="Pop-up'ı etkinleştir"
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
              <label className={LABEL_CLASS} htmlFor="popup-link-url">
                Tıklama Bağlantısı (opsiyonel)
              </label>
              <input
                id="popup-link-url"
                type="text"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className={INPUT_CLASS}
                placeholder="/kategori/canta veya https://..."
              />
              <p className="mt-1 text-[0.65rem] text-neutral-600">
                Boş bırakılırsa görsele tıklamak bir yere gitmez.
              </p>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="popup-alt-text">
                Alternatif Metin (opsiyonel)
              </label>
              <input
                id="popup-alt-text"
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                className={INPUT_CLASS}
                placeholder="Kampanya görseli açıklaması"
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
                onClick={handleClear}
                disabled={isSaving}
                className="cursor-pointer border border-red-900/60 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-red-400 transition-colors hover:bg-red-950/40 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Temizle
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
