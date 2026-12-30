import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import CartDrawer from "@/components/CartDrawer";
import FooterBand from "@/components/FooterBand";
import Header from "@/components/Header";
import WelcomePopup from "@/components/WelcomePopup";
import WhatsAppSupportButton from "@/components/WhatsAppSupportButton";
import { CartProvider } from "@/context/CartContext";
import { CustomerProvider } from "@/context/CustomerContext";
import { StoreProvider } from "@/context/StoreContext";
import { getSitePopup } from "@/services/popupService";
import { getSiteBackground } from "@/services/siteBackgroundService";
import { EMPTY_POPUP } from "@/types/popup";
import { EMPTY_SITE_BACKGROUND } from "@/types/siteBackground";
import "./globals.css";

const brandFont = localFont({
  src: "./fonts/custom-brand-font.woff2",
  variable: "--font-custom",
});

export const metadata: Metadata = {
  title: {
    default: "Arternative",
    template: "%s | Arternative",
  },
  description: "El yapımı deri ürünler — zamana meydan okuyan zanaat.",
  icons: {
    icon: "/images/logo/siyah_logo.png",
    apple: "/images/logo/siyah_logo.png",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Karşılama pop-up'ı: DB'ye ulaşılamazsa siteyi bozmadan devre dışı kalır.
  let popup = EMPTY_POPUP;
  try {
    popup = await getSitePopup();
  } catch {
    popup = EMPTY_POPUP;
  }

  // Kategoriler + Footer ortak arka planı: DB hatasında mat koyu yedek zemin.
  let background = EMPTY_SITE_BACKGROUND;
  try {
    background = await getSiteBackground();
  } catch {
    background = EMPTY_SITE_BACKGROUND;
  }

  return (
    <html lang="en" className="h-full antialiased">
      <body className={`min-h-full flex flex-col ${brandFont.variable}`}>
        <StoreProvider>
          <CustomerProvider>
            <CartProvider>
              <Suspense fallback={null}>
                <Header />
              </Suspense>
              {children}
              <FooterBand background={background} />
              <CartDrawer />
              <WhatsAppSupportButton />
              <WelcomePopup popup={popup} />
            </CartProvider>
          </CustomerProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
