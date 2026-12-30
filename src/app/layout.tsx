import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { CartProvider } from "@/context/CartContext";
import { CustomerProvider } from "@/context/CustomerContext";
import { StoreProvider } from "@/context/StoreContext";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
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
              <Footer />
              <CartDrawer />
            </CartProvider>
          </CustomerProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
