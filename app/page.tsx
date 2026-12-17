import type { Metadata } from "next";
import dynamic from "next/dynamic";
import Hero from "@/components/Hero";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import FAQSchema from "@/components/FAQSchema";
import ReviewSchema from "@/components/ReviewSchema";
import { getAllLocations, getTopRoutesForHome } from "@/lib/routes-db";
import { getAllHotels } from "@/lib/hotels-db";
import { getGoogleReviews } from "@/lib/google-reviews";
import { getAllPosts } from "@/lib/blog";
import { siteConfig } from "@/lib/site-config";

/*
 * LCP perf: dynamic-import every below-the-fold client section. With the
 * Next.js default (`ssr: true`) the HTML is still server-rendered — so
 * Google/Perplexity see the full marketing copy — but the framer-motion
 * JS chunk for each section ships in a separate bundle that the browser
 * downloads AFTER the above-the-fold paint completes. Cuts initial JS
 * by roughly half and frees the main thread during the LCP window.
 */
const TrustStrip = dynamic(() => import("@/components/TrustStrip"));
const MeetDiego = dynamic(() => import("@/components/MeetDiego"));
const Reviews = dynamic(() => import("@/components/Reviews"));
const WhyUsComparison = dynamic(() => import("@/components/WhyUsComparison"));
const ServiceComparison = dynamic(() => import("@/components/ServiceComparison"));
const FleetPreview = dynamic(() => import("@/components/FleetPreview"));
const PopularRoutes = dynamic(() => import("@/components/PopularRoutes"));
const RedditTestimonials = dynamic(() => import("@/components/RedditTestimonials"));
const BlogHighlights = dynamic(() => import("@/components/BlogHighlights"));
const FAQSection = dynamic(() => import("@/components/FAQSection"));

export const revalidate = 86400;

// SEO (GSC, 2-dic-2026): the home is the page Google already ranks for the
// head terms "private transportation (in) costa rica", "costa rica private
// transportation", "private transfers costa rica" and "private shuttle
// costa rica" (top 3 until the Nov-2026 core update, then slipped to 4-6).
// Until now it had NO title of its own — it inherited the layout default
// ("Costa Rica Private Shuttles from $125 — Door-to-Door | 2026") while
// /private-transportation-costa-rica carried the exact head-term title, so
// two of our pages competed for the same query. The home now owns the head
// term explicitly; that landing was re-targeted to "private driver".
// `title.absolute` skips the "| Private Travel CR" template so the brand
// is placed by hand and the title stays under ~65 chars.
export const metadata: Metadata = {
  title: { absolute: "Private Transportation in Costa Rica from $125 | Private Travel CR" },
  description:
    "Private transportation in Costa Rica from $125 per vehicle. Door-to-door private transfers from SJO & LIR to La Fortuna, Monteverde and more. ⭐ 5.0 · 200+ reviews.",
  alternates: { canonical: "/", languages: { "en-US": "/" } },
  openGraph: {
    title: "Private Transportation in Costa Rica from $125 | Private Travel CR",
    description:
      "Door-to-door private transfers and shuttles across Costa Rica from $125 per vehicle. Bilingual drivers, flight tracking, child seats on request. ⭐ 5.0 · 200+ reviews.",
    url: siteConfig.siteUrl,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
    images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: "Private transportation in Costa Rica — Private Travel CR" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Private Transportation in Costa Rica from $125 | Private Travel CR",
    description:
      "Door-to-door private transfers across Costa Rica from $125 per vehicle. ⭐ 5.0 · 200+ reviews.",
    images: [siteConfig.ogImage],
  },
};

export default async function Home() {
  const [locations, hotels, google, topRoutes] = await Promise.all([
    getAllLocations(),
    getAllHotels(),
    getGoogleReviews(),
    // Las 17 rutas que más venden, con precio y duración de la base. Antes
    // estaban escritas a mano dentro del componente y se desactualizaban.
    getTopRoutesForHome(),
  ]);
  // Blog posts are read off-disk synchronously — no Promise.all slot needed.
  // Newest-first; BlogHighlights renders the top 3.
  const posts = getAllPosts();
  return (
    <main className="min-h-screen bg-white">
      <FAQSchema />
      <ReviewSchema googleReviews={google.reviews} />
      <Navbar />

      <section id="inicio">
        {/* Live Google count + rating flow into the hero so the
            "200+ Google Reviews" badge auto-updates as new reviews
            land — instead of staying frozen at the hardcoded fallback. */}
        <Hero
          locations={locations}
          hotels={hotels}
          liveGoogleCount={google.count}
          liveGoogleRating={google.rating}
        />
      </section>

      {/* Trust strip — closes the credibility gap against legacy
          competitors (ILT, Interbus) who lead with "Since 2015 /
          24/7 / Licensed". Four explicit answers to common pre-book
          objections, between the Hero and the Reviews block. */}
      <TrustStrip />

      {/* Meet Diego — personal-story moment that differentiates a
          family-run operator from faceless booking platforms. Sits
          right after the trust strip so within 2 scrolls the visitor
          knows "this is a real person with 20+ years of experience". */}
      <MeetDiego />

      <Reviews
        googleReviews={google.reviews}
        liveGoogleCount={google.count}
        liveGoogleRating={google.rating}
      />

      {/* Shuttle vs rental car / Uber / bus — now also carries the
          trust-indicators row that used to live in BenefitsSection.
          BenefitsSection was redundant with the comparison table and
          got removed; its file stays in the repo for easy re-add. */}
      <WhyUsComparison />

      {/* STANDARD VS VIP */}
      <ServiceComparison />

      <FleetPreview />

      <PopularRoutes routes={topRoutes} />

      {/* Reddit social proof — unsolicited recommendations from real
          travelers on r/CostaRicaTravel. Sits high in the conversion
          stack because trust from peer reviews tends to be the
          decisive moment for someone choosing between competitors.
          Also doubles as citation-ready content for AI engines. */}
      <RedditTestimonials />

      {/* Travel Tips — promotes the blog from the home page so visitors
          discover the long-form guides without having to dig into the
          nav. Sits between PopularRoutes (transactional) and FAQ
          (objection handling) so it reads as a natural "still researching?
          here's some help" beat. */}
      <BlogHighlights posts={posts} />

      <FAQSection />

      <Footer />

      <WhatsAppFloat />
    </main>
  );
}
