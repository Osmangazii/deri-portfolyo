/** Kategoriler + Footer ortak arka plan ayarı (site_background tablosunun `default` satırı). */
export type SiteBackground = {
  enabled: boolean;
  image_url: string;
  /** Arka plan karartma opaklığı (0-100). */
  opacity: number;
  updated_at: string;
};

export type SiteBackgroundInput = {
  enabled: boolean;
  image_url: string;
  opacity: number;
};

export const DEFAULT_BG_OPACITY = 65;

/** Görsel ayarlanmadığında kullanılan mat koyu yedek (görsel yok). */
export const EMPTY_SITE_BACKGROUND: SiteBackground = {
  enabled: false,
  image_url: "",
  opacity: DEFAULT_BG_OPACITY,
  updated_at: "",
};
