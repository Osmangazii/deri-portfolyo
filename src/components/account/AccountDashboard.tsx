import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import LogoutButton from "@/components/account/LogoutButton";
import ProductCard from "@/components/ProductCard";
import { getDiscountedPrice } from "@/lib/pricing";
import type { Customer, PersistedCartItem } from "@/types/customer";
import type { Product } from "@/types/product";

type AccountTab = "favorites" | "cart";

function formatTRY(value: number): string {
  return `${value.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} TL`;
}

function unitPrice(item: PersistedCartItem): number {
  return (
    getDiscountedPrice(item.product) + (item.variant?.price_adjustment ?? 0)
  );
}

function variantLabel(item: PersistedCartItem): string {
  if (!item.variant) {
    return "";
  }
  return [item.variant.color_name, item.variant.size].filter(Boolean).join(" · ");
}

export default function AccountDashboard({
  customer,
  favorites,
  cart,
  activeTab,
}: {
  customer: Customer;
  favorites: Product[];
  cart: PersistedCartItem[];
  activeTab: AccountTab;
}) {
  const cartTotal = cart.reduce(
    (sum, item) => sum + unitPrice(item) * item.quantity,
    0,
  );

  const joinedAt = (() => {
    const date = new Date(customer.created_at);
    return Number.isNaN(date.getTime())
      ? customer.created_at
      : date.toLocaleDateString("tr-TR");
  })();

  const tabs: { key: AccountTab; label: string; count: number; href: string }[] = [
    {
      key: "favorites",
      label: "Favorilerim",
      count: favorites.length,
      href: "/hesabim?tab=favorites",
    },
    {
      key: "cart",
      label: "Sepetim",
      count: cart.length,
      href: "/hesabim?tab=cart",
    },
  ];

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-900 pb-6">
        <div>
          <BrandLogo variant="whiteWordmark" className="h-6 w-auto" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            HESABIM
          </h1>
          <p className="mt-2 text-sm text-neutral-300">
            {customer.full_name || customer.email}
          </p>
          <p className="text-xs text-neutral-500">{customer.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="border border-neutral-800 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white"
          >
            Mağazaya Dön
          </Link>
          <LogoutButton />
        </div>
      </header>

      {/* Profil */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border border-neutral-900 p-5">
          <p className="text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
            Ad Soyad
          </p>
          <p className="mt-2 text-sm text-white">{customer.full_name || "—"}</p>
        </div>
        <div className="border border-neutral-900 p-5">
          <p className="text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
            E-posta
          </p>
          <p className="mt-2 truncate text-sm text-white">{customer.email}</p>
        </div>
        <div className="border border-neutral-900 p-5">
          <p className="text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
            Üyelik Tarihi
          </p>
          <p className="mt-2 text-sm text-white">{joinedAt}</p>
        </div>
      </section>

      {/* Sekmeler */}
      <nav
        aria-label="Hesap bölümleri"
        className="flex items-center gap-1 border-b border-neutral-900"
      >
        {tabs.map((tab) => {
          const active = tab.key === activeTab;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`-mb-px border-b-2 px-4 py-3 text-xs font-semibold uppercase tracking-[0.15em] transition-colors ${
                active
                  ? "border-white text-white"
                  : "border-transparent text-neutral-500 hover:text-neutral-200"
              }`}
            >
              {tab.label} ({tab.count})
            </Link>
          );
        })}
      </nav>

      {activeTab === "favorites" ? (
        <section>
          {favorites.length === 0 ? (
            <p className="border border-neutral-900 px-4 py-10 text-center text-sm text-neutral-500">
              Henüz favori ürününüz yok. Kalp ikonuyla ürünleri favorilerinize
              ekleyebilirsiniz.
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              {favorites.map((product) => (
                <li key={product.id}>
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section>
          {cart.length === 0 ? (
            <p className="border border-neutral-900 px-4 py-10 text-center text-sm text-neutral-500">
              Sepetiniz boş.
            </p>
          ) : (
            <div>
              <ul className="divide-y divide-neutral-900 border-y border-neutral-900">
                {cart.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">
                        {item.product.title}
                      </p>
                      {variantLabel(item) && (
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {variantLabel(item)}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm text-white">
                        {item.quantity} × {formatTRY(unitPrice(item))}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {formatTRY(unitPrice(item) * item.quantity)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-neutral-900 pt-4">
                <span className="text-xs uppercase tracking-[0.2em] text-neutral-400">
                  Ara Toplam
                </span>
                <span className="text-lg font-semibold text-white">
                  {formatTRY(cartTotal)}
                </span>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
