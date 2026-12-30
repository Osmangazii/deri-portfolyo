"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { SitePopup } from "@/types/popup";

/** Ziyaretçinin hangi pop-up sürümünü kapattığını hatırlar (sekme oturumu boyunca). */
const SEEN_KEY = "arternative_welcome_popup_seen";

export default function WelcomePopup({ popup }: { popup: SitePopup }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const isAdminRoute = pathname.startsWith("/admin");
  const isActive =
    popup.enabled && popup.image_url.trim().length > 0 && !isAdminRoute;

  // İlk ziyarette (veya admin pop-up'ı güncellediyse) göster
  useEffect(() => {
    if (!isActive) {
      return;
    }
    let seen: string | null = null;
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY);
    } catch {
      // sessionStorage erişilemez — her yüklemede göster
    }
    if (seen === String(popup.version)) {
      return;
    }
    queueMicrotask(() => setOpen(true));
  }, [isActive, popup.version]);

  const close = useCallback(() => {
    setOpen(false);
    try {
      window.sessionStorage.setItem(SEEN_KEY, String(popup.version));
    } catch {
      // sessizce yut
    }
  }, [popup.version]);

  // ESC ile kapatma + arka plan scroll kilidi
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, close]);

  if (!isActive || !open || imageFailed) {
    return null;
  }

  const linkUrl = popup.link_url?.trim() ?? "";
  const isExternal = /^https?:\/\//i.test(linkUrl);

  const image = (
    <Image
      src={popup.image_url}
      alt={popup.alt_text || "Arternative karşılama görseli"}
      width={1600}
      height={1000}
      priority
      style={{ width: "auto", height: "auto" }}
      className="max-h-[78vh] max-w-full object-contain"
      onError={() => {
        setImageFailed(true);
        close();
      }}
    />
  );

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Karşılama pop-up"
    >
      {/* Arka plan: tıklayınca kapanır ve sayfaya giriş yapılır */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={close}
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-[92vw]">
        <button
          type="button"
          aria-label="Pop-up'ı kapat"
          title="Kapat"
          onClick={close}
          className="absolute -right-2 -top-10 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/80 text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-black sm:-right-10 sm:top-0"
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        {linkUrl ? (
          <Link
            href={linkUrl}
            onClick={close}
            aria-label={popup.alt_text || "Kampanyayı incele"}
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
            className="block overflow-hidden shadow-2xl shadow-black/60 transition-opacity duration-200 hover:opacity-95"
          >
            {image}
          </Link>
        ) : (
          <div className="overflow-hidden shadow-2xl shadow-black/60">
            {image}
          </div>
        )}
      </div>
    </div>
  );
}

function CloseIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
