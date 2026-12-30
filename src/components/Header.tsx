"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import MobileMenu from "@/components/MobileMenu";
import { useCart } from "@/context/CartContext";
import { useFavorites } from "@/context/FavoritesContext";

type NavLink = {
  label: string;
  href: string;
};

const CATEGORY_LINKS: NavLink[] = [
  { label: "ÇANTA", href: "/kategori/canta" },
  { label: "CÜZDAN", href: "/kategori/cuzdan" },
  { label: "KEMER", href: "/kategori/kemer" },
  { label: "AKSESUAR", href: "/kategori/aksesuar" },
];

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const closeMenu = () => setIsMenuOpen(false);
  const pathname = usePathname();
  const isHomepage = pathname === "/";
  // Ana sayfada en üstte gizli, scroll'da görünür; diğer tüm sayfalarda her zaman görünür
  const showHeader = !isHomepage || isScrolled;
  const { totalItemCount, toggleCart } = useCart();
  const { favoriteIds } = useFavorites();

  // Ana sayfada scroll eşiği: >40px'te header görünür. Rota değişince yeniden hesapla.
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 40);
    handleScroll();
    // Navigasyon sonrası tarayıcı scroll'u sıfırlayabilir — bir sonraki karede teyit et
    const raf = requestAnimationFrame(handleScroll);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [pathname]);

  // Mobil menü açıkken arka plan sayfasının kaymasını engelle (scroll bleed)
  useEffect(() => {
    if (isMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMenuOpen]);

  return (
    <header
      inert={!showHeader}
      className={`fixed left-0 right-0 top-0 z-50 w-full border-b border-neutral-900 bg-neutral-950/80 backdrop-blur-md transition-all duration-300 ease-in-out ${
        showHeader
          ? "pointer-events-auto translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-full opacity-0"
      }`}
    >
      {/* Üst bar — logo ortada, aksiyonlar sağda */}
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">
        {/* Sol: hamburger (mobil) */}
        <div className="flex min-w-0 flex-1 items-center">
          <button
            type="button"
            aria-label="Menüyü aç"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(true)}
            className="cursor-pointer text-neutral-200 transition-colors hover:text-white md:hidden"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Orta: logo (esnemez, ortalı) */}
        <Logo className="shrink-0" />

        {/* Sağ: hesap + favoriler + sepet */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3 sm:gap-4">
          <Link
            href="/hesabim"
            aria-label="Hesabım"
            title="Hesabım"
            className="hidden shrink-0 text-neutral-200 transition-colors hover:text-white md:block"
          >
            <UserIcon className="h-5 w-5" />
          </Link>
          <Link
            href="/hesabim?tab=favorites"
            aria-label="Favorilerim"
            title="Favorilerim"
            className="relative shrink-0 text-neutral-200 transition-colors hover:text-white"
          >
            <HeartIcon className="h-5 w-5" />
            {favoriteIds.size > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold leading-none text-black">
                {favoriteIds.size}
              </span>
            )}
          </Link>
          <IconButton
            label="Sepetim"
            badgeCount={totalItemCount}
            onClick={toggleCart}
          >
            <BagIcon className="h-5 w-5" />
          </IconButton>
        </div>
      </div>

      {/* Alt bar: ana kategoriler (yalnızca md+, her zaman görünür) */}
      <nav
        aria-label="Alt kategoriler"
        className="hidden h-11 items-center gap-5 overflow-x-auto border-t border-neutral-900 px-4 scrollbar-none md:flex md:justify-center md:gap-8 [&::-webkit-scrollbar]:hidden"
      >
        {CATEGORY_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="whitespace-nowrap text-xs font-medium uppercase tracking-[0.2em] text-neutral-100 transition-colors hover:text-neutral-400"
          >
            {link.label}
          </Link>
        ))}
      </nav>

      {/* Mobil menü (drawer) */}
      <MobileMenu open={isMenuOpen} onClose={closeMenu} />
    </header>
  );
}

function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="Arternative ana sayfa"
      className={`inline-flex items-center ${className}`}
    >
      <BrandLogo
        variant="whiteWordmark"
        className="h-7 w-auto sm:h-8"
        priority
      />
    </Link>
  );
}

type IconButtonProps = {
  label: string;
  className?: string;
  badgeCount?: number;
  onClick?: () => void;
  children: React.ReactNode;
};

function IconButton({
  label,
  className,
  badgeCount,
  onClick,
  children,
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`relative shrink-0 cursor-pointer text-neutral-200 transition-colors hover:text-white ${className ?? ""}`}
    >
      {children}
      {badgeCount !== undefined && badgeCount > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold leading-none text-black">
          {badgeCount}
        </span>
      )}
    </button>
  );
}

type IconProps = {
  className: string;
};

function MenuIcon({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
    </svg>
  );
}

function UserIcon({ className }: IconProps) {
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
      <path d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0zM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  );
}

function HeartIcon({ className }: IconProps) {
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
      <path d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
    </svg>
  );
}

function BagIcon({ className }: IconProps) {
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
      <path d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0z" />
    </svg>
  );
}
