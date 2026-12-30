import { db, ensureSchema } from "@/lib/db";
import { EMPTY_POPUP } from "@/types/popup";
import type { PopupInput, SitePopup } from "@/types/popup";

const POPUP_ID = "default";

interface PopupRow {
  enabled: number;
  image_url: string;
  link_url: string | null;
  alt_text: string | null;
  version: number;
  updated_at: string;
}

function mapRow(row: PopupRow): SitePopup {
  return {
    enabled: Boolean(row.enabled),
    image_url: row.image_url ?? "",
    link_url: row.link_url ?? null,
    alt_text: row.alt_text ?? null,
    version: Number(row.version) || 0,
    updated_at: row.updated_at ?? "",
  };
}

/** Sitedeki aktif pop-up kaydını (tek satır) döner; yoksa devre dışı varsayılanı döner. */
export async function getSitePopup(): Promise<SitePopup> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select enabled, image_url, link_url, alt_text, version, updated_at from site_popup where id = ?",
    args: [POPUP_ID],
  });
  const row = result.rows[0] as unknown as PopupRow | undefined;
  return row ? mapRow(row) : EMPTY_POPUP;
}

/** Görsel URL'i ya göreli yol (/...) ya da http(s) adresi olmalı. */
function validateImageUrl(imageUrl: string): void {
  if (!/^(https?:\/\/|\/)/i.test(imageUrl)) {
    throw new Error(
      "Görsel adresi / ile başlayan bir yol veya http(s):// bağlantısı olmalı.",
    );
  }
}

function validateLinkUrl(linkUrl: string | null): void {
  if (linkUrl && !/^(https?:\/\/|\/)/i.test(linkUrl)) {
    throw new Error(
      "Bağlantı adresi / ile başlayan bir yol veya http(s):// bağlantısı olmalı.",
    );
  }
}

/**
 * Tek pop-up kaydını kaydeder (varsa günceller). Her kayıtta `version` artar
 * ve `updated_at` tazelenir; böylece ziyaretçilerde pop-up yeniden tetiklenir.
 */
export async function saveSitePopup(input: PopupInput): Promise<SitePopup> {
  const imageUrl = input.image_url.trim();
  const linkUrl = input.link_url?.trim() || null;
  const altText = input.alt_text?.trim() || null;

  if (input.enabled && !imageUrl) {
    throw new Error("Pop-up'ı etkinleştirmek için bir görsel gerekli.");
  }
  if (imageUrl) {
    validateImageUrl(imageUrl);
  }
  validateLinkUrl(linkUrl);

  await ensureSchema();
  await db.execute({
    sql: `insert into site_popup (id, enabled, image_url, link_url, alt_text, version, updated_at)
          values (?, ?, ?, ?, ?, 1, datetime('now'))
          on conflict (id) do update set
            enabled = excluded.enabled,
            image_url = excluded.image_url,
            link_url = excluded.link_url,
            alt_text = excluded.alt_text,
            version = site_popup.version + 1,
            updated_at = datetime('now')`,
    args: [POPUP_ID, input.enabled ? 1 : 0, imageUrl, linkUrl, altText],
  });
  return getSitePopup();
}

/** Pop-up'ı temizler: devre dışı bırakır ve tüm alanları sıfırlar. */
export async function clearSitePopup(): Promise<SitePopup> {
  await ensureSchema();
  await db.execute({
    sql: `update site_popup
             set enabled = 0,
                 image_url = '',
                 link_url = null,
                 alt_text = null,
                 version = version + 1,
                 updated_at = datetime('now')
           where id = ?`,
    args: [POPUP_ID],
  });
  return getSitePopup();
}
