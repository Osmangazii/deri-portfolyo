import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import HeroBackground from "@/components/HeroBackground";
import HeroCta from "@/components/HeroCta";
import ProductCard from "@/components/ProductCard";
import { getHeroImage } from "@/services/heroService";
import { getProducts } from "@/services/productService";
import {
  DEFAULT_HERO_ALT,
  DEFAULT_HERO_IMAGE,
  EMPTY_HERO,
} from "@/types/hero";


export default async function Home() {
  const products = await getProducts();

  // Hero görseli: admin ayarı; DB hatasında veya boşsa varsayılan görsele düşer.
  let hero = EMPTY_HERO;
  try {
    hero = await getHeroImage();
  } catch {
    hero = EMPTY_HERO;
  }
  const heroSrc = hero.image_url.trim() || DEFAULT_HERO_IMAGE;
  const heroAlt = hero.alt_text?.trim() || DEFAULT_HERO_ALT;

  return (
    <main className="flex flex-1 flex-col">
      {/* Hero: baskın sola hizalı tipografi */}
      <section className="relative h-svh w-full overflow-hidden bg-neutral-950">
        <HeroBackground
          src={heroSrc}
          alt={heroAlt}
          fallbackSrc={DEFAULT_HERO_IMAGE}
          fallbackAlt={DEFAULT_HERO_ALT}
        />
        {/* Vinyet karartma — beyaz metin okunabilirliği için */}
        <div className="absolute inset-0 bg-linear-to-r from-black/70 via-black/35 to-black/45" />

        {/* İçerik: solda hizalanmış dev tipografi */}
        <div className="absolute top-1/2 left-[5%] w-[90%] -translate-y-1/2 text-left sm:left-[7%]">
          <p className="text-sm font-light uppercase tracking-[0.35em] text-neutral-400">
            YENİ SEZON — 2026
          </p>
          <BrandLogo
            variant="whiteWordmark"
            className="mt-4 h-20 w-auto md:h-36"
            priority
          />
          <p className="mb-10 mt-6 max-w-lg text-base leading-relaxed text-neutral-200">
            Elde dikilen çanta, cüzdan ve aksesuarlar. Her parça, yıllar içinde
            size eşlik eden gerçek deriden üretilir.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <HeroCta />
            <Link
              href="/kategori/yeni-gelenler"
              className="bg-[#C6213A] px-8 py-3 text-sm font-semibold uppercase tracking-[0.2em] text-white transition-colors hover:bg-[#a91b30]"
            >
              YENİ GELENLER
            </Link>
          </div>
        </div>
      </section>

      {/* Özel koleksiyon vitrini */}
      <section
        id="products-section"
        className="scroll-mt-32 border-t border-neutral-900 px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              ÖZEL KOLEKSİYON
            </h2>
            <p className="mt-3 text-sm text-neutral-400 sm:text-base">
              Elden ele geçen, zamansız deri parçalar
            </p>
          </div>

          {/* Ürün ızgarası: 1 → 2 → 4 sütun */}
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
