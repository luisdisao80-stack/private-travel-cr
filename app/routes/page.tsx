import { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import FAQSection from "@/components/FAQSection";
import RoutesPageClient from "@/components/RoutesPageClient";
import RouteIndex from "@/components/RouteIndex";
import { getAllRoutes, getIndexableRoutes } from "@/lib/routes-db";
import { getAllHotels } from "@/lib/hotels-db";

export const metadata: Metadata = {
  // GSC June 2026: this page was ranking for "costa rica private transportation",
  // "private transfers costa rica", "costa rica private transfers" with high
  // impressions but 1-4% CTR. New copy front-loads price + rating + the exact
  // SERP query phrasing to lift CTR closer to the 3-5% industry baseline.
  title: "Costa Rica Private Transfers — 1,200+ Routes from $125",
  description:
    "All private transportation routes in Costa Rica. From $125 — SJO/LIR airport transfers to La Fortuna, Tamarindo, Manuel Antonio, Monteverde. Door-to-door, child seats on request, ⭐ 5.0 · 200+ Google reviews.",
  keywords: [
    "Costa Rica private transportation",
    "Costa Rica private transfers",
    "private transfers Costa Rica",
    "Costa Rica shuttle routes",
    "La Fortuna shuttle",
    "Tamarindo transportation",
    "Manuel Antonio shuttle",
    "Monteverde shuttle",
    "SJO airport transfer",
    "LIR airport transfer",
  ],
  alternates: { canonical: "/routes" },
  openGraph: {
    title: "Costa Rica Private Transfers — 1,200+ Routes from $125",
    description:
      "Door-to-door private transportation across Costa Rica. Instant quote, fixed 2026 prices, child seats on request.",
    url: "/routes",
    type: "website",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Costa Rica private transfers — Private Travel CR",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Costa Rica Private Transfers — 1,200+ Routes from $125",
    description:
      "Door-to-door private transportation across Costa Rica. Instant quote, fixed 2026 prices.",
    images: ["/og-image.jpg"],
  },
};

export const revalidate = 86400;

export default async function RoutesPage() {
  // getAllRoutes feeds the search widget (it can quote any pair, indexable
  // or not). getIndexableRoutes feeds the crawlable index below it — we
  // only want internal links pointing at pages that are in the sitemap.
  const [routes, indexable, hotels] = await Promise.all([
    getAllRoutes(),
    getIndexableRoutes(),
    getAllHotels(),
  ]);
  return (
    <>
      <Navbar />
      <RoutesPageClient routes={routes} hotels={hotels} />
      <RouteIndex routes={indexable} />
      <FAQSection />
      <Footer />
      <WhatsAppFloat />
    </>
  );
}
