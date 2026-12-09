import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/adminAuth";

export const runtime = "nodejs";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

/** Türkçe/özel karakterleri temizleyip güvenli dosya adı üretir. */
function sanitizeBase(name: string): string {
  const turkish: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
  };
  return (
    name
      .replace(/\.[^.]+$/, "")
      .toLocaleLowerCase("tr-TR")
      .replace(/[çğıöşü]/g, (char) => turkish[char] ?? char)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "image"
  );
}

/** Admin görsel yükleme: Vercel Blob (token varsa) veya yerel `public/uploads`. */
export async function POST(request: Request) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ error: "Yetkisiz işlem." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz form verisi." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Dosya bulunamadı." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Desteklenmeyen görsel türü (JPEG, PNG, WebP, AVIF)." },
      { status: 400 },
    );
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json(
      { error: "Dosya boyutu 5MB sınırını aşıyor." },
      { status: 400 },
    );
  }

  const ext = EXT_BY_TYPE[file.type] ?? "bin";
  const filename = `${sanitizeBase(file.name)}-${randomUUID().slice(0, 8)}.${ext}`;
  const token = process.env.BLOB_READ_WRITE_TOKEN;

  try {
    if (token) {
      const { put } = await import("@vercel/blob");
      const blob = await put(`products/${filename}`, file, {
        access: "public",
        token,
        contentType: file.type,
      });
      return NextResponse.json({ url: blob.url });
    }

    // Yerel geliştirme: `public/uploads` içine yaz
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadDir, filename), bytes);
    return NextResponse.json({ url: `/uploads/${filename}` });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Yükleme sırasında hata oluştu.",
      },
      { status: 500 },
    );
  }
}
