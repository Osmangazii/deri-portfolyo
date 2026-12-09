/**
 * Tek bir görseli `/api/admin/upload` uç noktasına XHR ile yükler ve
 * ilerleme oranını (0..1) bildirir. Başarıda yüklenen URL'i döner.
 */
export function uploadImageFile(
  file: File,
  onProgress?: (ratio: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(event.loaded / event.total);
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || "{}") as {
          url?: string;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          resolve(data.url);
        } else {
          reject(new Error(data.error ?? "Yükleme başarısız oldu."));
        }
      } catch {
        reject(new Error("Yükleme yanıtı okunamadı."));
      }
    };

    xhr.onerror = () => reject(new Error("Ağ hatası nedeniyle yüklenemedi."));
    xhr.onabort = () => reject(new Error("Yükleme iptal edildi."));

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}
