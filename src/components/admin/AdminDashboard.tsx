"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useStore } from "@/context/StoreContext";
import { getDiscountedPrice } from "@/lib/pricing";
import { uploadImageFile } from "@/lib/uploadImage";
import {
  createProductAction,
  fetchProductsAction,
  logoutAction,
  removeProductAction,
  setDiscountAction,
  setPriceAction,
  setStockAction,
  updateVariantsAction,
} from "@/app/admin/actions";
import HeroManager from "@/components/admin/HeroManager";
import PopupManager from "@/components/admin/PopupManager";
import SiteBackgroundManager from "@/components/admin/SiteBackgroundManager";
import VariantEditor, {
  draftsToInput,
  emptyVariantDraft,
  variantsToDrafts,
} from "@/components/admin/VariantEditor";
import type { VariantDraft } from "@/components/admin/VariantEditor";
import type { AdminProduct as Product } from "@/types/database";
import type { Gender, ProductVariant, VariantType } from "@/types/product";

const CATEGORY_OPTIONS = [
  { value: "canta", label: "Çanta" },
  { value: "cuzdan", label: "Cüzdan" },
  { value: "kemer", label: "Kemer" },
  { value: "aksesuar", label: "Aksesuar" },
];

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "unisex", label: "Unisex" },
  { value: "kadin", label: "Kadın" },
  { value: "erkek", label: "Erkek" },
];

const CATEGORY_FILTERS = [
  { value: "tumu", label: "Tümü" },
  { value: "canta", label: "Çanta" },
  { value: "cuzdan", label: "Cüzdan" },
  { value: "kemer", label: "Kemer" },
  { value: "aksesuar", label: "Aksesuar" },
];

/** İndirim %10/%20/%30 dışında özel bir değerse (örn. %99) "Özel %" butonunu aktif göster. */
const isCustomDiscount = (product: Product): boolean => {
  const discount = product.discount_percent ?? 0;
  return discount > 0 && discount !== 10 && discount !== 20 && discount !== 30;
};

const INPUT_CLASS =
  "w-full border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-neutral-600";

export default function AdminDashboard() {
  const { t } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("tumu");
  const [variantsProduct, setVariantsProduct] = useState<Product | null>(null);

  const loadProducts = useCallback(async () => {
    try {
      const data = await fetchProductsAction();
      setProducts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ürünler yüklenemedi.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await fetchProductsAction();
        if (!cancelled) {
          setProducts(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Ürünler yüklenemedi.",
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

  const handleToggleStock = async (product: Product) => {
    const next = !product.in_stock;
    try {
      await setStockAction(product.id, next);
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, in_stock: next } : p)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stok güncellenemedi.");
    }
  };

  const handleDelete = async (product: Product) => {
    if (
      !window.confirm(`"${product.title}" kalıcı olarak silinecek. Emin misiniz?`)
    ) {
      return;
    }
    try {
      await removeProductAction(product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ürün silinemedi.");
    }
  };

  const handlePriceSave = async (productId: string, price: number) => {
    try {
      await setPriceAction(productId, price);
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, price } : p)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fiyat güncellenemedi.");
    }
  };

  const handleDiscountSave = async (
    productId: string,
    discountPercent: number,
  ) => {
    try {
      await setDiscountAction(productId, discountPercent);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId ? { ...p, discount_percent: discountPercent } : p,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "İndirim güncellenemedi.");
    }
  };

  const handleCustomDiscount = (product: Product) => {
    const raw = window.prompt(
      "İndirim yüzdesi (0-100)",
      String(product.discount_percent ?? 0),
    );
    if (raw === null) {
      return;
    }
    const percent = Number(raw);
    if (Number.isNaN(percent)) {
      return;
    }
    handleDiscountSave(
      product.id,
      Math.min(100, Math.max(0, Math.round(percent))),
    );
  };

  // Canlı arama (başlık) + kategori filtresi — yalnızca client'ta uygulanır
  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.title
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesCategory =
      categoryFilter === "tumu" || product.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-10 pt-24 sm:px-6 sm:pb-14 sm:pt-36 lg:px-8">
      {/* Başlık */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          ARTERNATIVE ADMIN PANELİ
        </h1>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="border border-neutral-800 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white"
          >
            Mağazaya Dön
          </Link>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setError(null);
              loadProducts();
            }}
            className="cursor-pointer border border-neutral-800 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white"
          >
            Yenile
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="cursor-pointer bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200"
          >
            Ürün Ekle
          </button>
          <form action={logoutAction}>
            <button
              type="submit"
              className="cursor-pointer border border-red-900/60 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-red-400 transition-colors hover:bg-red-950/40 hover:text-red-300"
            >
              Çıkış Yap
            </button>
          </form>
        </div>
      </div>

      {/* Hero görseli yöneticisi */}
      <HeroManager />

      {/* Karşılama pop-up yöneticisi (tek yuva) */}
      <PopupManager />

      {/* Kategoriler + Footer ortak arka plan yöneticisi */}
      <SiteBackgroundManager />

      {/* Durum mesajları */}
      {error && (
        <p className="mt-6 border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-400">
          {error}
        </p>
      )}
      {isLoading && (
        <p className="mt-10 text-center text-sm text-neutral-500">Yükleniyor…</p>
      )}
      {!isLoading && !error && products.length === 0 && (
        <p className="mt-10 text-center text-sm text-neutral-500">
          Henüz ürün yok. “Ürün Ekle” ile başlayın.
        </p>
      )}

      {/* Ürün tablosu */}
      {!isLoading && products.length > 0 && (
        <>
          {/* Canlı arama + kategori filtreleri */}
          <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ürün ara…"
              aria-label="Ürün ara"
              className={`${INPUT_CLASS} md:max-w-72`}
            />
            <div className="flex flex-wrap items-center gap-1">
              {CATEGORY_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setCategoryFilter(filter.value)}
                  aria-pressed={categoryFilter === filter.value}
                  className={`cursor-pointer border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] transition-colors ${
                    categoryFilter === filter.value
                      ? "border-white bg-white text-black"
                      : "border-neutral-800 text-neutral-400 hover:border-white hover:text-white"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <p className="mt-10 text-center text-sm text-neutral-500">
              Arama/filtre ile eşleşen ürün bulunamadı.
            </p>
          ) : (
          <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-170 text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-800 text-xs uppercase tracking-[0.2em] text-neutral-500">
                <th className="py-3 pr-4 font-medium">Ürün</th>
                <th className="py-3 pr-4 font-medium">Fiyat</th>
                <th className="py-3 pr-4 font-medium">Kategori</th>
                <th className="py-3 pr-4 font-medium">Stok</th>
                <th className="py-3 font-medium">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800">
              {filteredProducts.map((product) => (
                <tr key={product.id}>
                  <td className="py-4 pr-4">
                    <div className="flex items-center gap-3">
                      <div className="relative aspect-3/4 w-12 shrink-0 overflow-hidden bg-neutral-900">
                        <ProductThumb src={product.images[0]} alt={product.title} />
                      </div>
                      <span className="font-medium text-white">{product.title}</span>
                    </div>
                  </td>
                  <td className="py-4 pr-4">
                    <PriceCell
                      product={product}
                      onSave={handlePriceSave}
                      onError={setError}
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      {[10, 20, 30].map((percent) => (
                        <button
                          key={percent}
                          type="button"
                          onClick={() => handleDiscountSave(product.id, percent)}
                          aria-pressed={product.discount_percent === percent}
                          className={`cursor-pointer border px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider transition-colors ${
                            product.discount_percent === percent
                              ? "border-[#C6213A] bg-[#C6213A]/20 text-red-300"
                              : "border-neutral-800 text-neutral-500 hover:border-white hover:text-white"
                          }`}
                        >
                          %{percent}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleCustomDiscount(product)}
                        aria-pressed={isCustomDiscount(product)}
                        className={`cursor-pointer border px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider transition-colors ${
                          isCustomDiscount(product)
                            ? "border-[#C6213A] bg-[#C6213A]/20 text-red-300"
                            : "border-neutral-800 text-neutral-500 hover:border-white hover:text-white"
                        }`}
                      >
                        {isCustomDiscount(product)
                          ? `Özel %${product.discount_percent}`
                          : "Özel %"}
                      </button>
                      {product.discount_percent > 0 && (
                        <button
                          type="button"
                          onClick={() => handleDiscountSave(product.id, 0)}
                          className="cursor-pointer border border-neutral-800 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider text-neutral-500 transition-colors hover:border-red-400 hover:text-red-300"
                        >
                          İndirimi Kaldır
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-4 pr-4 uppercase tracking-wider text-neutral-400">
                    {product.category.toLocaleUpperCase("tr-TR")}
                  </td>
                  <td className="py-4 pr-4">
                    <span
                      className={`inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest ${
                        product.in_stock ? "text-emerald-400" : "text-red-400"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          product.in_stock ? "bg-emerald-400" : "bg-red-400"
                        }`}
                      />
                      {product.in_stock ? t("Stokta").toLocaleUpperCase("tr-TR") : t("Tükendi").toLocaleUpperCase("tr-TR")}
                    </span>
                  </td>
                  <td className="py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setVariantsProduct(product)}
                        className="cursor-pointer border border-neutral-800 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-neutral-300 transition-colors hover:border-white hover:text-white"
                      >
                        Varyantlar
                        {product.variants.length > 0
                          ? ` (${product.variants.length})`
                          : ""}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStock(product)}
                        className="cursor-pointer border border-neutral-800 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-neutral-300 transition-colors hover:border-white hover:text-white"
                      >
                        {product.in_stock ? "Stoğu Kapat" : "Stoğa Aç"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(product)}
                        className="cursor-pointer border border-red-900/60 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.15em] text-red-400 transition-colors hover:bg-red-950/40 hover:text-red-300"
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
          )}
        </>
      )}

      {isModalOpen && (
        <AddProductModal
          onClose={() => setIsModalOpen(false)}
          onAdded={(product) => setProducts((prev) => [product, ...prev])}
        />
      )}

      {variantsProduct && (
        <EditVariantsModal
          product={variantsProduct}
          onClose={() => setVariantsProduct(null)}
          onSaved={(productId, variants) => {
            setProducts((prev) =>
              prev.map((p) => (p.id === productId ? { ...p, variants } : p)),
            );
            setVariantsProduct(null);
          }}
        />
      )}
    </main>
  );
}

/**
 * Satır içi fiyat düzenleyici. Blur / Enter ile kaydeder; geçersiz
 * veya değişmemiş değerde orijinal fiyata geri döner.
 */
function PriceCell({
  product,
  onSave,
  onError,
}: {
  product: Product;
  onSave: (productId: string, price: number) => void;
  onError: (message: string) => void;
}) {
  const [value, setValue] = useState(String(product.price));
  const [saving, setSaving] = useState(false);

  // Yazılan değere göre canlı net fiyat (indirim düşülmüş) — kaydetmeden önce bile görünür
  const parsedPrice = Number(value);
  const netPrice = getDiscountedPrice({
    price: Number.isNaN(parsedPrice) ? product.price : parsedPrice,
    discount_percent: product.discount_percent,
  });

  const commit = async () => {
    const next = Number(value);
    if (Number.isNaN(next) || next < 0 || next === product.price) {
      setValue(String(product.price));
      return;
    }
    setSaving(true);
    try {
      await setPriceAction(product.id, next);
      onSave(product.id, next);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Fiyat güncellenemedi.");
      setValue(String(product.price));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={0}
          value={value}
          aria-label={`${product.title} fiyatı`}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            }
          }}
          className="w-24 border border-neutral-800 bg-neutral-950 px-2 py-1.5 text-sm text-white outline-none transition-colors focus:border-neutral-600"
        />
        {saving ? (
          <span className="text-[0.6rem] uppercase tracking-wider text-neutral-500">
            Kaydediliyor…
          </span>
        ) : (
          <span className="text-[0.6rem] uppercase tracking-wider text-neutral-600">
            TL
          </span>
        )}
      </div>
      {(product.discount_percent ?? 0) > 0 && (
        <p className="mt-1 text-[0.65rem] text-neutral-400">
          Net: {netPrice.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} TL (-%{product.discount_percent})
        </p>
      )}
    </div>
  );
}

/** Küçük önizlemelerdeki taşı/kaldır düğmeleri. */
function ImageControl({
  label,
  onClick,
  disabled = false,
  danger = false,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-5 w-5 items-center justify-center text-[10px] leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
        danger
          ? "text-red-300 hover:text-red-200"
          : "text-neutral-200 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Admin tablosundaki küçük ürün görseli. Görsel yoksa, kırıksa veya
 * yüklenemezse (onError) sessizce bir placeholder gösterir — uncaught hata yok.
 */
function ProductThumb({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-neutral-900">
        <span className="text-[0.5rem] font-medium uppercase tracking-[0.2em] text-neutral-600">
          Görsel Yok
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="48px"
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}

function AddProductModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (product: Product) => void;
}) {
  const [form, setForm] = useState({
    title: "",
    slug: "",
    price: "",
    category: "canta",
    gender: "unisex" as Gender,
    description: "",
    in_stock: true,
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [variantType, setVariantType] = useState<VariantType>("none");
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: slugTouched ? prev.slug : slugify(value),
    }));
  };

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) {
      return;
    }
    setUploadError(null);
    setIsUploading(true);
    setUploadProgress(0);
    const uploaded: string[] = [];
    try {
      for (let index = 0; index < files.length; index += 1) {
        const url = await uploadImageFile(files[index], (ratio) => {
          setUploadProgress((index + ratio) / files.length);
        });
        uploaded.push(url);
      }
      setImages((prev) => [...prev, ...uploaded]);
    } catch (err) {
      if (uploaded.length > 0) {
        setImages((prev) => [...prev, ...uploaded]);
      }
      setUploadError(err instanceof Error ? err.message : "Yükleme başarısız.");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    setImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) {
        return prev;
      }
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const addUrl = () => {
    const url = urlInput.trim();
    if (!url) {
      return;
    }
    setImages((prev) => [...prev, url]);
    setUrlInput("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const price = Number(form.price);
    if (!form.title.trim() || !form.slug.trim() || !price || price <= 0) {
      setFormError("Başlık, slug ve geçerli bir fiyat gereklidir.");
      return;
    }
    setFormError(null);
    setIsSubmitting(true);
    try {
      const product = await createProductAction({
        title: form.title.trim(),
        slug: form.slug.trim(),
        description: form.description.trim(),
        price,
        category: form.category,
        gender: form.gender,
        images,
        in_stock: form.in_stock,
        variants:
          variantType === "none"
            ? undefined
            : draftsToInput(variantDrafts, variantType),
      });

      setImages([]);
      setUrlInput("");
      setVariantType("none");
      setVariantDrafts([]);
      onAdded(product);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Ürün eklenemedi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-80 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Yeni ürün ekle"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto border border-neutral-800 bg-neutral-950 p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-white">
            Yeni Ürün
          </h2>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="cursor-pointer text-neutral-400 transition-colors hover:text-white"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {formError && (
          <p className="mt-4 border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-400">
            {formError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
              Başlık
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className={INPUT_CLASS}
              placeholder="Örn. El Yapımı Deri Kemer"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
              Slug
            </label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setForm((prev) => ({ ...prev, slug: e.target.value }));
              }}
              className={INPUT_CLASS}
              placeholder="el-yapimi-deri-kemer"
            />
            <p className="mt-1 text-[0.65rem] text-neutral-600">
              Başlıktan otomatik üretilir; isterseniz elle düzenleyin.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
                Fiyat (₺)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, price: e.target.value }))
                }
                className={INPUT_CLASS}
                placeholder="1850"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
                Kategori
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, category: e.target.value }))
                }
                className={INPUT_CLASS}
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
              Cinsiyet
            </label>
            <select
              value={form.gender}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  gender: e.target.value as Gender,
                }))
              }
              className={INPUT_CLASS}
            >
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
              Açıklama
            </label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              rows={3}
              className={INPUT_CLASS}
              placeholder="Ürün açıklaması…"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500">
              Görseller
            </label>

            {/* Sürükle-bırak / tıklayarak seç */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Görsel yükle"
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
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-4 py-8 text-center transition-colors ${
                isDragging
                  ? "border-white bg-white/5"
                  : "border-neutral-800 bg-neutral-950 hover:border-neutral-600"
              }`}
            >
              <span className="text-xs uppercase tracking-[0.15em] text-neutral-300">
                {isUploading
                  ? "Yükleniyor…"
                  : "Görselleri sürükleyin veya tıklayın"}
              </span>
              <span className="text-[0.65rem] text-neutral-600">
                JPEG, PNG, WebP, AVIF • birden fazla dosya • maks. 5MB
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFiles(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
            </div>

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

            {/* Önizlemeler + sıralama / kaldırma */}
            {images.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {images.map((url, index) => (
                  <div
                    key={`${url}-${index}`}
                    className="relative aspect-square overflow-hidden border border-neutral-800 bg-neutral-900"
                  >
                    <Image
                      src={url}
                      alt={`Görsel ${index + 1}`}
                      fill
                      sizes="120px"
                      className="object-cover"
                    />
                    {index === 0 && (
                      <span className="absolute left-1 top-1 bg-white px-1.5 py-0.5 text-[0.5rem] font-semibold uppercase tracking-wider text-black">
                        Ana
                      </span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/70 px-1 py-1">
                      <div className="flex items-center gap-1">
                        <ImageControl
                          label="Sola taşı"
                          disabled={index === 0}
                          onClick={() => moveImage(index, -1)}
                        >
                          ←
                        </ImageControl>
                        <ImageControl
                          label="Sağa taşı"
                          disabled={index === images.length - 1}
                          onClick={() => moveImage(index, 1)}
                        >
                          →
                        </ImageControl>
                      </div>
                      <ImageControl
                        label={`Görsel ${index + 1} kaldır`}
                        onClick={() => removeImage(index)}
                        danger
                      >
                        ×
                      </ImageControl>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Opsiyonel URL ile ekleme (fallback) */}
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addUrl();
                  }
                }}
                className={INPUT_CLASS}
                placeholder="veya görsel URL'i yapıştırın"
              />
              <button
                type="button"
                onClick={addUrl}
                className="shrink-0 cursor-pointer border border-neutral-800 px-4 text-xs font-semibold uppercase tracking-[0.15em] text-neutral-300 transition-colors hover:border-white hover:text-white"
              >
                Ekle
              </button>
            </div>
            <p className="mt-1 text-[0.65rem] text-neutral-600">
              İlk görsel ana görseldir. Sıralamayı oklarla değiştirebilirsiniz.
            </p>
          </div>

          {/* Varyantlar (renk / beden) */}
          <div>
            <label
              htmlFor="variant-type"
              className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500"
            >
              Varyant Tipi Seçin
            </label>
            <select
              id="variant-type"
              value={variantType}
              onChange={(e) => {
                const next = e.target.value as VariantType;
                setVariantType(next);
                if (next !== "none" && variantDrafts.length === 0) {
                  setVariantDrafts([emptyVariantDraft()]);
                }
              }}
              className={INPUT_CLASS}
            >
              <option value="none">Yok</option>
              <option value="color">Sadece Renk</option>
              <option value="size">Sadece Beden</option>
              <option value="both">Renk ve Beden</option>
            </select>
            {variantType !== "none" && (
              <div className="mt-3">
                <VariantEditor
                  variantType={variantType}
                  drafts={variantDrafts}
                  onChange={setVariantDrafts}
                />
              </div>
            )}
          </div>

          <label className="flex cursor-pointer items-center gap-3 text-sm text-neutral-300">
            <input
              type="checkbox"
              checked={form.in_stock}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, in_stock: e.target.checked }))
              }
              className="h-4 w-4 accent-white"
            />
            Stokta
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer border border-neutral-800 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Yükleniyor…" : "Ürünü Ekle"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Mevcut ürünün varyantlarını düzenleme modalı. */
function EditVariantsModal({
  product,
  onClose,
  onSaved,
}: {
  product: Product;
  onClose: () => void;
  onSaved: (productId: string, variants: ProductVariant[]) => void;
}) {
  const [drafts, setDrafts] = useState<VariantDraft[]>(() =>
    product.variants.length > 0
      ? variantsToDrafts(product.variants)
      : [emptyVariantDraft()],
  );
  const [variantType, setVariantType] = useState<VariantType>(
    product.variants[0]?.variant_type ?? "none",
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      const updated = await updateVariantsAction(
        product.id,
        draftsToInput(drafts, variantType),
      );
      onSaved(product.id, updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Varyantlar kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-80 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Varyantları düzenle"
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-neutral-800 bg-neutral-950 p-6"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold uppercase tracking-[0.3em] text-white">
            Varyantlar — {product.title}
          </h2>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onClose}
            className="cursor-pointer text-neutral-400 transition-colors hover:text-white"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <p className="mt-4 border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-400">
            {error}
          </p>
        )}

        <div className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="edit-variant-type"
              className="mb-1.5 block text-[0.65rem] uppercase tracking-[0.2em] text-neutral-500"
            >
              Varyant Tipi Seçin
            </label>
            <select
              id="edit-variant-type"
              value={variantType}
              onChange={(e) => {
                const next = e.target.value as VariantType;
                setVariantType(next);
                if (next !== "none" && drafts.length === 0) {
                  setDrafts([emptyVariantDraft()]);
                }
              }}
              className={INPUT_CLASS}
            >
              <option value="none">Yok</option>
              <option value="color">Sadece Renk</option>
              <option value="size">Sadece Beden</option>
              <option value="both">Renk ve Beden</option>
            </select>
          </div>
          {variantType !== "none" && (
            <VariantEditor
              variantType={variantType}
              drafts={drafts}
              onChange={setDrafts}
            />
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-neutral-800 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-300 transition-colors hover:border-white hover:text-white"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="cursor-pointer bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-black transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      </div>
    </div>
  );
}

function slugify(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

type IconProps = {
  className: string;
};

function CloseIcon({ className }: IconProps) {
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
      <path d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
