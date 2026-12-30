"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Footer from "@/components/Footer";
import type { SiteBackground } from "@/types/siteBackground";

type Category = {
  name: string;
  href: string;
};

const CATEGORIES: Category[] = [
  { name: "ÇANTA", href: "/kategori/canta" },
  { name: "CÜZDAN", href: "/kategori/cuzdan" },
  { name: "KEMER", href: "/kategori/kemer" },
  { name: "AKSESUAR", href: "/kategori/aksesuar" },
];

/**
 * Kategoriler bölümü (yalnızca ana sayfa) ve Footer'ı tek paylaşılan arka plan
 * kapsayıcısı içinde sunar. Arka plan görseli yapılandırılmamışsa, devre dışıysa
 * veya yüklenemezse mat koyu zemin kullanılır.
 */
export default function FooterBand({
  background,
}: {
  background: SiteBackground;
}) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [imageFailed, setImageFailed] = useState(false);

  const imageUrl = background.image_url.trim();
  const showImage = background.enabled && imageUrl.length > 0 && !imageFailed;
  const alpha = Math.min(100, Math.max(0, background.opacity)) / 100;

  return (
    <div className="relative overflow-hidden bg-black">
      {showImage && (
        <Image
          key={imageUrl}
          src={imageUrl}
          alt=""
          aria-hidden="true"
          fill
          sizes="100vw"
          className="object-cover object-center"
          onError={() => setImageFailed(true)}
        />
      )}

      {/* Ortak koyu gradyan overlay — kategori ve footer metinlerini okunur tutar */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,${Math.max(0, alpha - 0.15)}) 0%, rgba(0,0,0,${alpha}) 45%, rgba(0,0,0,${Math.min(1, alpha + 0.15)}) 100%)`,
        }}
      />

      <div className="relative z-10">
        {isHome && (
          <section className="border-t border-zinc-800 px-6 py-20 sm:px-8 lg:px-12">
            <div className="mx-auto max-w-7xl">
              <div className="mb-12 flex items-end justify-between gap-6">
                <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  Kategoriler
                </h2>
                <Link
                  href="/kategori/yeni-gelenler"
                  className="text-xs font-medium uppercase tracking-[0.25em] text-zinc-400 transition-colors hover:text-white"
                >
                  Tüm Ürünler
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
                {CATEGORIES.map((category, index) => (
                  <CategoryCard
                    key={category.name}
                    category={category}
                    index={index}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        <Footer />
      </div>
    </div>
  );
}

function CategoryCard({
  category,
  index,
}: {
  category: Category;
  index: number;
}) {
  return (
    <Link href={category.href} className="group block">
      <div className="relative aspect-3/4 overflow-hidden bg-zinc-900">
        <div className="absolute inset-0 bg-linear-to-br from-zinc-800 to-zinc-950 transition-transform duration-500 group-hover:scale-105" />
        <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs font-medium uppercase tracking-[0.35em] text-zinc-500">
          0{index + 1}
        </p>
      </div>
      <p className="mt-5 text-center text-sm font-semibold uppercase tracking-[0.3em] text-zinc-300 transition-colors group-hover:text-white">
        {category.name}
      </p>
    </Link>
  );
}
