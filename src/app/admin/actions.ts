"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_SESSION_COOKIE, assertAdmin } from "@/lib/adminAuth";
import {
  getHeroImage,
  resetHeroImage,
  saveHeroImage,
} from "@/services/heroService";
import {
  clearSitePopup,
  getSitePopup,
  saveSitePopup,
} from "@/services/popupService";
import {
  getSiteBackground,
  resetSiteBackground,
  saveSiteBackground,
} from "@/services/siteBackgroundService";
import {
  deleteProduct,
  getAllProducts,
  insertProduct,
  replaceProductVariants,
  toggleProductStock,
  updateProductDiscount,
  updateProductPrice,
} from "@/services/productService";
import type { ProductInput, VariantInput } from "@/services/productService";
import type { AdminProduct } from "@/types/database";
import type { HeroImage, HeroImageInput } from "@/types/hero";
import type {
  SiteBackground,
  SiteBackgroundInput,
} from "@/types/siteBackground";
import type { PopupInput, SitePopup } from "@/types/popup";
import type { ProductVariant } from "@/types/product";

const SESSION_MAX_AGE = 60 * 60 * 8; // 8 saat

/** Şifre doğruysa oturum çerezi yazar ve panele yönlendirir. */
export async function loginAction(formData: FormData): Promise<void> {
  const password = String(formData.get("password") ?? "");
  const expected = process.env.ADMIN_PASSWORD ?? "";

  if (!expected || password !== expected) {
    redirect("/admin/login?error=1");
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, "ok", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  redirect("/admin");
}

/** Oturum çerezini siler ve giriş ekranına döner. */
export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  redirect("/admin/login");
}

/** Admin paneli ürün listesi. */
export async function fetchProductsAction(): Promise<AdminProduct[]> {
  await assertAdmin();
  return getAllProducts();
}

/** Yeni ürün oluşturur. */
export async function createProductAction(
  input: ProductInput,
): Promise<AdminProduct> {
  await assertAdmin();
  const product = await insertProduct(input);
  revalidatePath("/");
  revalidatePath("/admin");
  return product;
}

/** Stok durumunu günceller. */
export async function setStockAction(
  productId: string,
  inStock: boolean,
): Promise<void> {
  await assertAdmin();
  await toggleProductStock(productId, inStock);
  revalidatePath("/");
  revalidatePath("/admin");
}

/** Fiyatı günceller. */
export async function setPriceAction(
  productId: string,
  price: number,
): Promise<void> {
  await assertAdmin();
  await updateProductPrice(productId, price);
  revalidatePath("/");
  revalidatePath("/admin");
}

/** İndirim yüzdesini günceller. */
export async function setDiscountAction(
  productId: string,
  discountPercent: number,
): Promise<void> {
  await assertAdmin();
  await updateProductDiscount(productId, discountPercent);
  revalidatePath("/");
  revalidatePath("/admin");
}

/** Ürünün varyantlarını (renk/beden) değiştirir. */
export async function updateVariantsAction(
  productId: string,
  variants: VariantInput[],
): Promise<ProductVariant[]> {
  await assertAdmin();
  const updated = await replaceProductVariants(productId, variants);
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/product/[slug]", "page");
  return updated;
}

/** Ürünü siler. */
export async function removeProductAction(productId: string): Promise<void> {
  await assertAdmin();
  await deleteProduct(productId);
  revalidatePath("/");
  revalidatePath("/admin");
}

/** Admin paneli karşılama pop-up kaydını getirir. */
export async function fetchPopupAction(): Promise<SitePopup> {
  await assertAdmin();
  return getSitePopup();
}

/** Karşılama pop-up'ını kaydeder (tek yuva: varsa güncellenir). */
export async function savePopupAction(
  input: PopupInput,
): Promise<SitePopup> {
  await assertAdmin();
  const popup = await saveSitePopup(input);
  revalidatePath("/", "layout");
  return popup;
}

/** Karşılama pop-up'ını temizler ve devre dışı bırakır. */
export async function clearPopupAction(): Promise<SitePopup> {
  await assertAdmin();
  const popup = await clearSitePopup();
  revalidatePath("/", "layout");
  return popup;
}

/** Admin paneli hero görseli ayarını getirir. */
export async function fetchHeroAction(): Promise<HeroImage> {
  await assertAdmin();
  return getHeroImage();
}

/** Hero görseli ayarını kaydeder. */
export async function saveHeroAction(
  input: HeroImageInput,
): Promise<HeroImage> {
  await assertAdmin();
  const hero = await saveHeroImage(input);
  revalidatePath("/");
  return hero;
}

/** Hero görselini varsayılana sıfırlar. */
export async function resetHeroAction(): Promise<HeroImage> {
  await assertAdmin();
  const hero = await resetHeroImage();
  revalidatePath("/");
  return hero;
}

/** Kategoriler + Footer ortak arka plan ayarını getirir. */
export async function fetchSiteBackgroundAction(): Promise<SiteBackground> {
  await assertAdmin();
  return getSiteBackground();
}

/** Kategoriler + Footer ortak arka plan ayarını kaydeder. */
export async function saveSiteBackgroundAction(
  input: SiteBackgroundInput,
): Promise<SiteBackground> {
  await assertAdmin();
  const background = await saveSiteBackground(input);
  revalidatePath("/", "layout");
  return background;
}

/** Kategoriler + Footer ortak arka plan ayarını sıfırlar. */
export async function resetSiteBackgroundAction(): Promise<SiteBackground> {
  await assertAdmin();
  const background = await resetSiteBackground();
  revalidatePath("/", "layout");
  return background;
}
