import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { LanguageProvider } from "@/lib/LanguageContext";
import { CurrencyProvider } from "@/lib/CurrencyContext";
import { CartProvider } from "@/lib/CartContext";
import Cart from "@/components/Cart";
import { Analytics } from "@vercel/analytics/react";
import ConsentGatedAnalytics from "@/components/ConsentGatedAnalytics";
import CookieBanner from "@/components/CookieBanner";
import { siteConfig } from "@/lib/site-config";
import SchemaOrg from "@/components/SchemaOrg";
import AttributionCapture from "@/components/AttributionCapture";

// LCP perf: ship only one webfont (Inter). Geist Sans was unused; Geist
// Mono was only referenced by `font-mono` on the booking success/error
// pages — those fall back to the system mono stack (Menlo, Consolas,
// monospace) defined in globals.css, which is fine for an order number.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  // Default title only applies to pages without one of their own (the home
  // sets `title.absolute` in app/page.tsx). Kept generic on purpose so no
  // stray page competes with the home for "private transportation".
  title: {
    default: "Private Travel CR — Private Shuttles & Transfers in Costa Rica",
    template: "%s | Private Travel CR",
  },
  description: siteConfig.descriptionEN,
  // meta-keywords removed — Google has ignored this since 2009 and other
  // engines do too. Keywords belong in real visible copy and structured data.
  authors: [{ name: siteConfig.business.founder }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  formatDetection: {
    telephone: true,
    email: true,
    address: false,
  },
  alternates: {
    canonical: "/",
    languages: {
      // es-CR intentionally omitted — the site has no real /es/* URLs yet,
      // only a client-side LanguageProvider toggle. Declaring hreflang="es-CR"
      // pointing at the same English URL is inconsistent and Google may
      // downgrade or ignore both hreflang entries. Restore this entry once
      // localized Spanish routes exist.
      "en-US": "/",
    },
  },
  openGraph: {
    title: "Private Travel CR — Private Shuttles & Transfers in Costa Rica",
    description: siteConfig.descriptionEN,
    url: siteConfig.siteUrl,
    siteName: siteConfig.name,
    locale: "en_US",
    alternateLocale: "es_CR",
    type: "website",
    images: [
      {
        url: siteConfig.ogImage,
        width: 1200,
        height: 630,
        alt: "Private Travel CR - Premium shuttle service in Costa Rica",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Private Travel CR — Private Shuttles & Transfers in Costa Rica",
    description: siteConfig.descriptionEN,
    images: [siteConfig.ogImage],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      // El script inline de <head> marca <html data-consent> ANTES de que
      // React hidrate (para esconder el banner de cookies a quien ya eligió).
      // React ve un atributo que el servidor no mandó, lo trata como error de
      // hidratación y reconstruye la página entera en el cliente — eso
      // retrasaba el pintado y arruinaba el LCP para visitantes recurrentes.
      // suppressHydrationWarning le dice a React que los atributos de ESTE
      // elemento pueden diferir a propósito (patrón estándar para atributos
      // puestos por scripts inline, p. ej. next-themes). Solo aplica al tag
      // <html>, no a sus hijos.
      suppressHydrationWarning
      className={cn(
        "h-full",
        "antialiased",
        "font-sans",
        inter.variable
      )}
    >
      <head>
        {/* LCP perf: warm up TCP + TLS to the two image CDNs before the
            first <img> hits them. images.unsplash.com serves blog hero art;
            privatecr2.imgix.net serves the vehicle + destination photos.
            Without these hints the browser pays a full handshake round-trip
            on the first image request — a measurable LCP hit on cold visits,
            especially on mobile. The dns-prefetch lines are a fallback for
            older browsers that don't honor preconnect. */}
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://privatecr2.imgix.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link rel="dns-prefetch" href="https://privatecr2.imgix.net" />
        {/* El banner de cookies ahora viaja en el HTML para que pinte con
            el primer paint (antes pintaba a los ~4 s y se llevaba el LCP).
            Como contrapartida, a quien YA eligió le aparecería un instante
            hasta que hidrate y lo saque. Este script corre antes de pintar
            y marca <html data-consent>, con lo que el CSS de abajo lo
            esconde de entrada: ese visitante nunca lo ve.

            No se puede resolver leyendo cookies() en el server: el layout
            raíz pasaría a render dinámico y perderíamos el prerender
            estático de las ~590 páginas de rutas. */}
        <style
          dangerouslySetInnerHTML={{
            __html: "html[data-consent] [data-cookie-banner]{display:none}",
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('ptcr_cookie_consent'))document.documentElement.setAttribute('data-consent','')}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <SchemaOrg />
        <AttributionCapture />
        <LanguageProvider>
          <CurrencyProvider>
            <CartProvider>
              {children}
              <Cart />
            </CartProvider>
          </CurrencyProvider>
          {/* Va DENTRO del LanguageProvider porque el banner ya se traduce
              y `useLanguage()` tira excepción si no encuentra el provider
              (con él afuera, el build entero fallaba al prerenderizar).
              No cambia nada visual: los providers no emiten HTML y el
              banner es `position: fixed`, así que ni el orden del DOM ni
              el primer pintado se mueven. */}
          <CookieBanner />
        </LanguageProvider>
        <Analytics />
        <ConsentGatedAnalytics
          gaId={process.env.NEXT_PUBLIC_GA_ID}
          gtmId={process.env.NEXT_PUBLIC_GTM_ID}
          clarityId={process.env.NEXT_PUBLIC_CLARITY_ID}
        />
      </body>
    </html>
  );
}
