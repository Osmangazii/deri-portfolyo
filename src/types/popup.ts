/** Tek yuvalı karşılama pop-up'ı (site_popup tablosunun `default` satırı). */
export type SitePopup = {
  enabled: boolean;
  image_url: string;
  link_url: string | null;
  alt_text: string | null;
  /** Admin her kaydettiğinde artar; ziyaretçide "görüldü" işareti buna göre saklanır. */
  version: number;
  updated_at: string;
};

export type PopupInput = {
  enabled: boolean;
  image_url: string;
  link_url: string | null;
  alt_text: string | null;
};

export const EMPTY_POPUP: SitePopup = {
  enabled: false,
  image_url: "",
  link_url: null,
  alt_text: null,
  version: 0,
  updated_at: "",
};
