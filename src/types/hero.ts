/** Ana sayfa hero arka plan görseli ayarı (site_hero tablosunun `default` satırı). */
export type HeroImage = {
  image_url: string;
  alt_text: string | null;
  updated_at: string;
};

export type HeroImageInput = {
  image_url: string;
  alt_text: string | null;
};

/** Ayarlanmadığında veya yüklenemediğinde kullanılan varsayılan hero görseli. */
export const DEFAULT_HERO_IMAGE =
  "/images/hero/photo-1711915506137-dd9e9b3488a1.avif";

export const DEFAULT_HERO_ALT = "El yapımı deri koleksiyonu";

export const EMPTY_HERO: HeroImage = {
  image_url: "",
  alt_text: null,
  updated_at: "",
};
