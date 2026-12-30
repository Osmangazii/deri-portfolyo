"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { WHATSAPP_DISPLAY, whatsappUrl } from "@/lib/contact";

/**
 * Sabit, göze batmayan WhatsApp destek düğmesi. Header kontrolleriyle
 * çakışmayacak şekilde sol-altta durur; admin panelinde gizlenir.
 */
export default function WhatsAppSupportButton() {
  const pathname = usePathname();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <Link
      href={whatsappUrl("Merhaba, yardım almak istiyorum.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`WhatsApp destek: ${WHATSAPP_DISPLAY}`}
      title={`WhatsApp Destek · ${WHATSAPP_DISPLAY}`}
      className="fixed bottom-5 left-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-neutral-950/80 text-white shadow-lg shadow-black/40 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:border-white hover:bg-[#25D366] hover:text-black"
    >
      <WhatsAppIcon className="h-5 w-5" />
    </Link>
  );
}
