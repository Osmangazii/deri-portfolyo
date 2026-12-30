/** Merkezi iletişim/support sabitleri (client + server ortak kullanım). */

export const WHATSAPP_NUMBER = "905309466448";
export const WHATSAPP_DISPLAY = "+90 530 946 6448";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

/** Opsiyonel önceden yazılmış mesajla WhatsApp bağlantısı üretir. */
export function whatsappUrl(message?: string): string {
  return message
    ? `${WHATSAPP_URL}?text=${encodeURIComponent(message)}`
    : WHATSAPP_URL;
}
