import { db, ensureSchema } from "@/lib/db";
import {
  DEFAULT_BG_OPACITY,
  EMPTY_SITE_BACKGROUND,
} from "@/types/siteBackground";
import type {
  SiteBackground,
  SiteBackgroundInput,
} from "@/types/siteBackground";

const BACKGROUND_ID = "default";

interface BackgroundRow {
  enabled: number;
  image_url: string;
  opacity: number;
  updated_at: string;
}

function mapRow(row: BackgroundRow): SiteBackground {
  return {
    enabled: Boolean(row.enabled),
    image_url: row.image_url ?? "",
    opacity: Number(row.opacity ?? DEFAULT_BG_OPACITY),
    updated_at: row.updated_at ?? "",
  };
}

function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_BG_OPACITY;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Kategoriler + Footer ortak arka plan ayarını döner. */
export async function getSiteBackground(): Promise<SiteBackground> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select enabled, image_url, opacity, updated_at from site_background where id = ?",
    args: [BACKGROUND_ID],
  });
  const row = result.rows[0] as unknown as BackgroundRow | undefined;
  return row ? mapRow(row) : EMPTY_SITE_BACKGROUND;
}

/** Ayarı kaydeder (tek satır upsert). */
export async function saveSiteBackground(
  input: SiteBackgroundInput,
): Promise<SiteBackground> {
  const imageUrl = input.image_url.trim();
  const opacity = clampOpacity(input.opacity);

  if (imageUrl && !/^(https?:\/\/|\/)/i.test(imageUrl)) {
    throw new Error(
      "Görsel adresi / ile başlayan bir yol veya http(s):// bağlantısı olmalı.",
    );
  }
  if (input.enabled && !imageUrl) {
    throw new Error("Arka planı etkinleştirmek için bir görsel gerekli.");
  }

  await ensureSchema();
  await db.execute({
    sql: `insert into site_background (id, enabled, image_url, opacity, updated_at)
          values (?, ?, ?, ?, datetime('now'))
          on conflict (id) do update set
            enabled = excluded.enabled,
            image_url = excluded.image_url,
            opacity = excluded.opacity,
            updated_at = datetime('now')`,
    args: [BACKGROUND_ID, input.enabled ? 1 : 0, imageUrl, opacity],
  });
  return getSiteBackground();
}

/** Ayarı sıfırlar: görsel kaldırılır, mat koyu yedek zemine dönülür. */
export async function resetSiteBackground(): Promise<SiteBackground> {
  await ensureSchema();
  await db.execute({
    sql: `update site_background
             set enabled = 0,
                 image_url = '',
                 opacity = ?,
                 updated_at = datetime('now')
           where id = ?`,
    args: [DEFAULT_BG_OPACITY, BACKGROUND_ID],
  });
  return getSiteBackground();
}
