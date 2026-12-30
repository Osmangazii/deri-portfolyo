import { db, ensureSchema } from "@/lib/db";
import { EMPTY_HERO } from "@/types/hero";
import type { HeroImage, HeroImageInput } from "@/types/hero";

const HERO_ID = "default";

interface HeroRow {
  image_url: string;
  alt_text: string | null;
  updated_at: string;
}

function mapRow(row: HeroRow): HeroImage {
  return {
    image_url: row.image_url ?? "",
    alt_text: row.alt_text ?? null,
    updated_at: row.updated_at ?? "",
  };
}

/** Kayıtlı hero görseli ayarını döner (boşsa `EMPTY_HERO` → varsayılan görsel). */
export async function getHeroImage(): Promise<HeroImage> {
  await ensureSchema();
  const result = await db.execute({
    sql: "select image_url, alt_text, updated_at from site_hero where id = ?",
    args: [HERO_ID],
  });
  const row = result.rows[0] as unknown as HeroRow | undefined;
  return row ? mapRow(row) : EMPTY_HERO;
}

/**
 * Hero görseli ayarını kaydeder (tek satır upsert). Boş `image_url`
 * varsayılan görsele dönüş anlamına gelir.
 */
export async function saveHeroImage(input: HeroImageInput): Promise<HeroImage> {
  const imageUrl = input.image_url.trim();
  const altText = input.alt_text?.trim() || null;

  if (imageUrl && !/^(https?:\/\/|\/)/i.test(imageUrl)) {
    throw new Error(
      "Görsel adresi / ile başlayan bir yol veya http(s):// bağlantısı olmalı.",
    );
  }

  await ensureSchema();
  await db.execute({
    sql: `insert into site_hero (id, image_url, alt_text, updated_at)
          values (?, ?, ?, datetime('now'))
          on conflict (id) do update set
            image_url = excluded.image_url,
            alt_text = excluded.alt_text,
            updated_at = datetime('now')`,
    args: [HERO_ID, imageUrl, altText],
  });
  return getHeroImage();
}

/** Hero görselini varsayılana sıfırlar. */
export async function resetHeroImage(): Promise<HeroImage> {
  await ensureSchema();
  await db.execute({
    sql: `update site_hero
             set image_url = '',
                 alt_text = null,
                 updated_at = datetime('now')
           where id = ?`,
    args: [HERO_ID],
  });
  return getHeroImage();
}
