import type { Metadata } from "next";
import Link from "next/link";
import {
  Check,
  Car,
  Plane,
  ShieldCheck,
  Star,
  Phone,
  MessageCircle,
  ArrowRight,
  MapPin,
  CreditCard,
  Baby,
  Users,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import { siteConfig } from "@/lib/site-config";
import { getGoogleReviews } from "@/lib/google-reviews";

// History: the 2026-08 version of this page targeted the "private
// transportation / private shuttle costa rica" cluster. GSC later showed
// those clicks were landing on the HOME, not here (see RE-TARGET note
// below), so the cluster notes that followed are kept only as context:
//
//   - "costa rica private transportation"  705 impr  pos  3.8  45 clicks
//   - "private shuttle costa rica"         692 impr  pos  5.0  33 clicks
//   - "private transportation costa rica"  629 impr  pos  3.0  28 clicks
//   - "private transportation in costa rica" 358 impr pos 3.2  50 clicks
//
// The generic variants ("ground transportation",
// "transportation", "airport shuttle") never moved off page 2-3 here either.

// RE-TARGET (GSC review 2026-12-02). This page carried the exact head-term
// title "Costa Rica Private Transportation & Shuttles" while the HOME is the
// URL Google actually ranks for "private transportation (in) costa rica",
// "costa rica private transportation", "private transfers costa rica" and
// "private shuttle costa rica" (top 3 until the Nov-2026 core update, then
// 4-6). This page sat at positions 36-63 for the same queries with ~0
// clicks — two of our own pages competing. The home now owns the head term
// (see app/page.tsx) and this page targets the "private driver" cluster,
// which has demand of its own and no page yet: "private driver costa rica"
// (pos 23), "costa rica private driver" (pos 41), "private drivers in costa
// rica" (pos 24), "hire a private driver in costa rica". Keep the H1,
// title, headings and FAQ on "private driver"; do not drift back to
// "private transportation" or the cannibalisation returns.
export const metadata: Metadata = {
  // 45 chars + the "| Private Travel CR" template = 65. Price kept visible.
  title: "Hire a Private Driver in Costa Rica from $125",
  description:
    "Hire a private driver in Costa Rica from $125 per vehicle: bilingual, ICT-licensed drivers for transfers, full days and multi-day trips. ⭐ 5.0 · 200+ reviews.",
  keywords: [
    "private driver costa rica",
    "private driver in costa rica",
    "costa rica private driver",
    "private drivers in costa rica",
    "hire a private driver costa rica",
    "hire a private driver in costa rica",
    "english speaking driver costa rica",
    "costa rica driver for hire",
    "private chauffeur costa rica",
    "private driver costa rica cost",
    "private driver costa rica per day",
    "multi-day private driver costa rica",
  ],
  alternates: { canonical: "/private-transportation-costa-rica" },
  openGraph: {
    title: "Hire a Private Driver in Costa Rica from $125",
    description:
      "Your own bilingual private driver in Costa Rica: airport transfers, point-to-point trips, full days and multi-day itineraries. From $125 USD. ⭐ 5.0 · 200+ reviews · ICT licensed.",
    url: `${siteConfig.siteUrl}/private-transportation-costa-rica`,
    siteName: siteConfig.name,
    type: "website",
    locale: "en_US",
    images: [
      {
        url: siteConfig.ogImage,
        width: 1200,
        height: 630,
        alt: "Private driver in Costa Rica — Private Travel CR",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hire a Private Driver in Costa Rica from $125",
    description:
      "Bilingual private drivers for transfers, full days and multi-day trips across Costa Rica. From $125 USD. ⭐ 5.0 · 200+ reviews.",
    images: [siteConfig.ogImage],
  },
};

export const revalidate = 86400;

const POPULAR_ROUTES = [
  { from: "SJO Airport", to: "La Fortuna (Arenal)", price: 220, duration: "3 h", slug: "sjo-to-la-fortuna" },
  { from: "SJO Airport", to: "Manuel Antonio", price: 220, duration: "3 h", slug: "sjo-to-manuel-antonio" },
  { from: "SJO Airport", to: "Monteverde", price: 220, duration: "4 h", slug: "sjo-to-monteverde" },
  { from: "SJO Airport", to: "Tamarindo", price: 345, duration: "5 h", slug: "sjo-juan-santamaria-int-airport-to-tamarindo" },
  { from: "LIR Airport", to: "Tamarindo", price: 135, duration: "1 h 15 min", slug: "lir-liberia-int-airport-to-tamarindo" },
  { from: "LIR Airport", to: "La Fortuna", price: 225, duration: "3 h", slug: "lir-to-la-fortuna" },
  { from: "LIR Airport", to: "Papagayo", price: 95, duration: "30 min", slug: "lir-liberia-int-airport-to-papagayo-peninsula-guanacaste" },
  { from: "La Fortuna", to: "Monteverde", price: 255, duration: "3 h", slug: "la-fortuna-to-monteverde" },
];

// Private-driver day rates (per vehicle, up to 10 h/day). See the DAY RATES
// block below for where the numbers come from.
const DAY_RATES = [
  {
    title: "Full day in La Fortuna",
    price: 200,
    detail:
      "Driver and vehicle at your disposal around Arenal: hanging bridges, waterfall, hot springs, Río Celeste. Starts and ends at your La Fortuna hotel.",
  },
  {
    title: "Full day in other areas",
    price: 300,
    detail:
      "Same service in Monteverde, Manuel Antonio, Guanacaste or the Central Valley, or a long one-way day with stops along the route.",
  },
  {
    title: "Multi-day private driver",
    price: 350,
    detail:
      "The same driver and van stay with your group for your whole itinerary. Driver's lodging and meals are included in the daily rate.",
  },
];

const INCLUDED_FEATURES = [
  { icon: Car, label: "Modern 2024+ vehicle (Hyundai Staria, Toyota Hiace, Maxus V90)" },
  { icon: MapPin, label: "Door-to-door pickup and drop-off (any hotel, Airbnb, address)" },
  { icon: Plane, label: "Flight tracking on airport pickups — driver waits if delayed" },
  { icon: Baby, label: "Child seats on request (infant, convertible, booster)" },
  { icon: ShieldCheck, label: "Full insurance through INS (Costa Rica's national insurer)" },
  { icon: CreditCard, label: "All taxes and tolls included — no hidden fees" },
];

// On-page vehicle photos. The landing had zero images — a page that ranks
// for a high-intent commercial query needs to show the actual product.
// Real photos build trust (lower bounce, higher conversion) and each <img>
// alt is another keyword-relevant crawl signal. Prices are the per-vehicle
// starting rates, kept in sync with /fleet and the homepage FleetPreview.
// "View details" links to /fleet — an extra internal link to a deeper page.
const VEHICLES = [
  {
    name: "Hyundai Staria",
    model: "PREMIUM SUV",
    pax: "1–5 passengers",
    image: "/staria.webp",
    alt: "Hyundai Staria premium SUV for private transportation in Costa Rica",
    priceFrom: 90,
    badge: "MOST POPULAR",
  },
  {
    name: "Toyota Hiace",
    model: "HIGH ROOF VAN",
    pax: "6–9 passengers",
    image: "/hiace.png",
    alt: "Toyota Hiace high-roof van for group private transfers in Costa Rica",
    priceFrom: 120,
    badge: "LARGE GROUPS",
  },
  {
    name: "Maxus V90",
    model: "EXECUTIVE VAN",
    pax: "10–12 passengers",
    image: "/maxus-v90.webp",
    alt: "Maxus V90 executive van for large-group private transportation in Costa Rica",
    priceFrom: 180,
    badge: "XL GROUPS",
  },
];

// FAQ content lives in one place so the on-page <details> accordion AND the
// FAQPage JSON-LD below are always in sync. Google requires the structured
// FAQ text to match the visible answer verbatim, so both render from FAQS.
const FAQS = [
  {
    q: "How much does a private driver cost in Costa Rica?",
    a: "Point-to-point transfers with a private driver start at $125 USD per vehicle for short routes (e.g. LIR Airport to Papagayo Peninsula); most popular routes are between $220 and $260. By the day, a private driver costs from $200 for a full day around La Fortuna, from $300 for a full day in other areas, and from $350 per day for a multi-day itinerary where the same driver and van stay with you (driver's lodging and meals included). All prices are per vehicle, not per person, and include fuel, tolls and taxes. Gratuity is optional.",
  },
  {
    q: "Is private transportation worth it vs. a shared shuttle?",
    a: "For solo travelers on a budget, shared shuttles ($55 per person) win on price. For couples, the math is closer. For groups of 3+, private transportation is usually the same total cost as a shared shuttle but gets you there 1-2 hours faster and door-to-door without other passengers.",
  },
  {
    q: "What's included in a private transfer?",
    a: "Every private transfer includes door-to-door pickup, a professional bilingual driver, a modern vehicle (2024 or newer), flight tracking on airport pickups, bottled water, on-board WiFi, all tolls and taxes. No hidden fees. Child seats (infant, convertible, booster) can be added for $10 per seat per trip ($5 for boosters).",
  },
  {
    q: "Can I hire the same private driver for a full day or several days?",
    a: "Yes. Every transfer comes with your own professional private driver — a vetted, fully licensed, bilingual (English–Spanish) local who knows Costa Rica's roads and drives you door to door. You can also hire the driver by the day: a full day of touring around La Fortuna or any other area, or a multi-day itinerary where the same driver and vehicle stay with your group for the whole trip. It's not a rideshare app or a shared pool: the driver is dedicated to you, tracks your flight, waits if you're delayed and helps with luggage.",
  },
  {
    q: "How far in advance should I book a private driver?",
    a: "In high season (December-April) we recommend booking at least 1 week ahead, especially for holiday weeks. In low season (May-November), 2-3 days is usually enough. Last-minute bookings are accepted via WhatsApp if a vehicle is available.",
  },
  {
    q: "Can I book multiple legs (e.g. SJO → La Fortuna → Monteverde → SJO)?",
    a: "Yes. Add each leg to your cart on our booking page. Each trip is priced and confirmed separately, all paid in a single checkout. Cancellation policy applies per trip.",
  },
  {
    // Answer mirrors the official Terms & Conditions (section 3,
    // /terms) verbatim in substance — 48h full refund, inside 48h /
    // no-show non-refundable, provider-side cancellation = full refund
    // or free reschedule. Keep in sync with app/terms/page.tsx.
    q: "What is your cancellation policy?",
    a: "Cancellations made 48 hours or more before your scheduled pickup receive a full refund of the amount paid. Cancellations within 48 hours, no-shows, and last-minute changes are non-refundable. If we ever have to cancel from our side — severe weather, road closures, or safety concerns — you get a full refund or a free reschedule. To cancel or reschedule, message Diego on WhatsApp at +506 8633-4133.",
  },
  {
    q: "What if my flight is delayed?",
    a: "Flight tracking is included on every airport pickup. The driver monitors your flight in real-time and adjusts pickup automatically. There's no extra charge for delays.",
  },
  {
    q: "Do you provide service from Liberia Airport (LIR) too?",
    a: "Yes — we operate from both major Costa Rica airports: SJO (Juan Santamaría International, San José) and LIR (Daniel Oduber International, Liberia). LIR is the gateway to the Guanacaste beach resorts (Tamarindo, Papagayo, Conchal, Flamingo).",
  },
  {
    q: "Do you handle airport transfers and ground transportation across Costa Rica?",
    a: "Yes — airport transfers are our most-booked service, and we cover ground transportation for your whole trip. We pick you up curbside at SJO or LIR arrivals with a name sign, track your flight so we're there even if you land late, and drive you door-to-door to any hotel, beach town, or destination. Beyond the airport, we handle every leg of your ground transportation in Costa Rica — hotel-to-hotel transfers, day trips, and multi-stop itineraries — all as private rides priced per vehicle, not per person.",
  },
];

// Lowest / highest advertised route price on this page — used for the
// Service offer's priceRange so Google has structured price data.
const PRICE_LOW = Math.min(...POPULAR_ROUTES.map((r) => r.price));
const PRICE_HIGH = Math.max(...POPULAR_ROUTES.map((r) => r.price));

export default async function PrivateTransportationCostaRicaPage() {
  const google = await getGoogleReviews();
  const reviewCount = google.count;
  const rating = google.rating;

  // Page-specific structured data. The global layout only emits a
  // sitewide LocalBusiness schema — this page had zero page-level JSON-LD,
  // so the 7 on-page FAQs never surfaced as rich results. FAQPage is the
  // single biggest CTR lever here (expandable Q&A in the SERP); Service
  // gives Google structured price data; BreadcrumbList clarifies hierarchy.
  const pageUrl = `${siteConfig.siteUrl}/private-transportation-costa-rica`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        mainEntity: FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "Service",
        "@id": `${pageUrl}#service`,
        serviceType: "Private driver",
        name: "Private Driver in Costa Rica",
        description:
          "Bilingual private drivers for airport transfers, point-to-point trips, full days and multi-day itineraries across Costa Rica. Priced per vehicle, not per person.",
        provider: {
          "@type": "LocalBusiness",
          name: siteConfig.name,
          url: siteConfig.siteUrl,
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: rating.toFixed(1),
            reviewCount: reviewCount,
          },
        },
        areaServed: { "@type": "Country", name: "Costa Rica" },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "USD",
          lowPrice: PRICE_LOW,
          highPrice: PRICE_HIGH,
          offerCount: POPULAR_ROUTES.length,
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.siteUrl },
          {
            "@type": "ListItem",
            position: 2,
            name: "Private Driver in Costa Rica",
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <main className="min-h-screen bg-white text-slate-600">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Navbar />

      {/* HERO */}
      <section className="relative pt-32 pb-16 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-orange-50 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-orange-50 rounded-full blur-[120px] pointer-events-none" />

        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full border border-slate-200 bg-orange-50">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
              ⭐ {rating.toFixed(1)} · {reviewCount}+ Google Reviews
            </span>
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight mb-6 tracking-tight">
            Private Driver
            <br />
            <span className="text-orange-600">
              in Costa Rica
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed mb-8">
            Hire your own bilingual private driver from <strong className="text-slate-900">$125 USD</strong> per
            transfer, or by the day for tours and multi-day itineraries. Modern
            vehicles, flight tracking included. One flat price per vehicle — not per person.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/book"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-orange-600 text-white font-bold text-base hover:bg-orange-700 transition-colors"
            >
              Get Instant Quote
              <ArrowRight className="w-5 h-5" />
            </Link>
            <a
              href={siteConfig.business.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl border-2 border-orange-600 text-orange-600 font-bold text-base hover:bg-orange-50 transition-colors"
            >
              <MessageCircle className="w-5 h-5" />
              WhatsApp Diego
            </a>
          </div>
        </div>
      </section>

      {/* WHAT IS PRIVATE TRANSPORTATION */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-6 text-center">
            What does hiring a private driver in Costa Rica mean?
          </h2>
          <div className="prose prose-invert max-w-none text-slate-600 leading-relaxed text-lg space-y-4">
            <p>
              Hiring a private driver in Costa Rica means a vehicle and a
              driver reserved exclusively for your group — no shared rides, no
              other passengers, no detours. You choose the pickup time, the
              pickup address (any hotel, Airbnb, or location in the country),
              and the destination. A professional bilingual driver arrives in a
              modern van or SUV and takes you directly there, for a single
              transfer, a full day of touring, or your entire trip — from the
              moment you land until you&apos;re back at the airport.
            </p>
            <p>
              Most travelers start with an{" "}
              <strong className="text-slate-900">airport transfer</strong> from SJO
              (San José) or LIR (Liberia) to their first hotel, then book
              point-to-point transfers between destinations for the rest of the
              trip. Whether you need a single airport transfer or full ground
              transportation for a two-week itinerary, every leg is a private,
              door-to-door ride priced per vehicle.
            </p>
            <p>
              Unlike a shared shuttle (which costs about <strong className="text-orange-600">$55 per person</strong>{" "}
              and stops at multiple hotels along the way), a private driver
              is priced <strong className="text-orange-600">per vehicle</strong>{" "}
              — same total cost whether you're 1 traveler or 5. For families,
              couples, and groups of 3 or more, private transfers are typically
              the same total cost as shared shuttles but get you to your
              destination 1-2 hours faster.
            </p>
            <p>
              Costa Rica's roads are challenging for first-time visitors —
              narrow mountain routes, sudden weather changes, and limited
              English signage. Private transportation removes the stress of
              renting a car (typical all-in cost: $450-700 for a week after
              mandatory insurance) and gets you to your hotel without
              navigation, parking, or driving worries.
            </p>
          </div>
        </div>
      </section>

      {/* 2026 PRICES */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-amber-500/[0.02] to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
              2026 Rates · All Taxes Included
            </span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-blue-900">
              Private driver rates in Costa Rica
            </h2>
            <p className="mt-4 text-slate-500 max-w-2xl mx-auto">
              Per vehicle, not per person. Same price for 1 or 5 passengers
              in a standard van. Larger vans for groups of 6+ are also available.
              Point-to-point transfers below; day rates further down.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/50">
            <table className="w-full text-sm md:text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-orange-50">
                  <th className="text-left p-4 text-orange-600 font-semibold">From</th>
                  <th className="text-left p-4 text-orange-600 font-semibold">To</th>
                  <th className="text-right p-4 text-orange-600 font-semibold">From (USD)</th>
                  <th className="text-right p-4 text-orange-600 font-semibold hidden md:table-cell">
                    Drive time
                  </th>
                </tr>
              </thead>
              <tbody>
                {POPULAR_ROUTES.map((r) => (
                  <tr
                    key={`${r.from}-${r.to}`}
                    className="border-b border-slate-200 hover:bg-orange-50 transition-colors"
                  >
                    <td className="p-4 text-slate-600">{r.from}</td>
                    <td className="p-4 text-slate-900 font-medium">
                      <Link
                        href={`/private-shuttle/${r.slug}`}
                        className="hover:text-orange-600 transition-colors"
                      >
                        {r.to}
                      </Link>
                    </td>
                    <td className="p-4 text-right text-orange-600 font-bold">
                      ${r.price}
                    </td>
                    <td className="p-4 text-right text-slate-500 hidden md:table-cell">
                      {r.duration}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            Need a different route?{" "}
            <Link href="/routes" className="text-orange-600 hover:underline font-medium">
              Browse all 1,200+ routes →
            </Link>
          </p>

          {/* DAY RATES — the content that makes this page the "private
              driver" page and not a copy of the home. Figures follow Diego's
              rules (2026-11): local full day in La Fortuna $200 (Staria, 1-5
              pax); full day outside La Fortuna $300; multi-day driver $350
              per day, driver's lodging and meals included. Gratuity is never
              included and always optional. */}
          <div className="mt-12">
            <h3 className="text-2xl md:text-3xl font-bold text-blue-900 text-center mb-2">
              Private driver by the day
            </h3>
            <p className="text-center text-slate-500 max-w-2xl mx-auto mb-8">
              Keep your driver and vehicle for a full day of touring, or for
              your whole trip. Up to 10 hours per day, fuel and tolls included.
            </p>
            <div className="grid md:grid-cols-3 gap-4">
              {DAY_RATES.map((d) => (
                <div
                  key={d.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 text-center"
                >
                  <p className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
                    {d.title}
                  </p>
                  <p className="mt-3 text-3xl font-bold text-blue-900">
                    from ${d.price}
                    <span className="text-base font-medium text-slate-500"> / day</span>
                  </p>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">{d.detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-center text-sm text-slate-500">
              Driver gratuity is not included and is always optional. Message
              Diego on WhatsApp with your dates and we&apos;ll plan the days with you.
            </p>
          </div>
        </div>
      </section>

      {/* THE FLEET */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
              Modern 2024+ Fleet · Air-Conditioned
            </span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-blue-900">
              The vehicles for your private transfer
            </h2>
            <p className="mt-4 text-slate-500 max-w-2xl mx-auto">
              Every transfer runs in a clean, modern, air-conditioned vehicle
              sized to your group — from a premium SUV for couples to an
              executive van for groups of 12.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {VEHICLES.map((v) => (
              <div
                key={v.name}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden"
              >
                <div className="relative h-48 bg-white p-4">
                  <img
                    src={v.image}
                    alt={v.alt}
                    width={400}
                    height={240}
                    loading="lazy"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-orange-600 text-white text-xs font-bold tracking-wider shadow-lg">
                    {v.badge}
                  </div>
                  <div className="absolute bottom-3 left-3 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-sm border border-white/20">
                    <Users className="w-3.5 h-3.5 text-orange-600" />
                    <span className="text-white text-sm font-medium">{v.pax}</span>
                  </div>
                </div>
                <div className="p-6">
                  <div className="text-orange-600 text-xs tracking-widest font-medium mb-1">
                    {v.model}
                  </div>
                  <h3 className="text-2xl font-bold text-blue-900 mb-3">{v.name}</h3>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-500 uppercase tracking-wider">
                        From
                      </div>
                      <div className="text-2xl font-bold text-blue-900">
                        ${v.priceFrom}
                      </div>
                    </div>
                    <Link
                      href="/fleet"
                      className="text-orange-600 text-sm flex items-center gap-1 hover:gap-2 transition-all font-medium"
                    >
                      View details
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-8 text-center text-sm text-slate-500">
            Traveling with more than 12 passengers?{" "}
            <a
              href={siteConfig.business.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-orange-600 hover:underline font-medium"
            >
              Message Diego on WhatsApp for a custom quote →
            </a>
          </p>
        </div>
      </section>

      {/* PRIVATE DRIVER */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-amber-500/[0.02] to-transparent">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-6 text-center">
            Your private driver in Costa Rica
          </h2>
          <div className="prose prose-invert max-w-none text-slate-600 leading-relaxed text-lg space-y-4">
            <p>
              Every private transfer comes with your own professional{" "}
              <strong className="text-slate-900">private driver</strong> — not a
              rideshare app, not a rotating pool. You get a vetted, fully
              licensed, bilingual (English–Spanish) driver who knows Costa
              Rica&apos;s roads, weather, and best stops, and takes you door to
              door safely.
            </p>
            <p>
              Hiring a private driver in Costa Rica means you skip the stress of
              renting a car, navigating unfamiliar mountain routes, and finding
              parking. Your driver tracks your flight and waits if you&apos;re
              delayed, helps with luggage, and is happy to stop for photos,
              coffee, or a quick bite along the way. Traveling several days? The
              same private driver can stay with your group for multi-day trips
              and full-day tours.
            </p>
            <p>
              Every driver is background-checked, ICT-licensed, and insured
              through INS, Costa Rica&apos;s national insurer. Message Diego on
              WhatsApp and he&apos;ll match you with the right private driver and
              vehicle for your group and route.
            </p>
          </div>
          <div className="mt-8 text-center">
            <Link
              href="/book"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-orange-600 text-white font-bold text-base hover:bg-orange-700 transition-colors"
            >
              Book a Private Driver
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* WHAT'S INCLUDED */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-12 text-center">
            What&apos;s included in every private transfer
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {INCLUDED_FEATURES.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-start gap-3 p-5 rounded-xl border border-slate-200 bg-slate-50/50"
              >
                <div className="rounded-lg bg-orange-50 border border-slate-200 p-2 shrink-0">
                  <Icon className="w-5 h-5 text-orange-600" />
                </div>
                <p className="text-slate-600 leading-relaxed pt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMPARISON */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-transparent via-amber-500/[0.02] to-transparent">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-10 text-center">
            Private driver vs other options
          </h2>

          <div className="space-y-4">
            <div className="p-6 rounded-2xl border border-slate-200 bg-orange-50">
              <h3 className="text-xl font-bold text-orange-600 mb-2 flex items-center gap-2">
                <Check className="w-5 h-5" /> Private transportation
              </h3>
              <p className="text-slate-600">
                <strong className="text-slate-900">Best for groups of 2+, families, honeymooners.</strong>{" "}
                Door-to-door, direct route, ~3 h SJO → La Fortuna. From $125.
                Same total price for 1 or 5 passengers.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-700 mb-2">Shared shuttle</h3>
              <p className="text-slate-600">
                ~$55 per person. 12-passenger van with multiple stops. Takes 4-5 h
                SJO → La Fortuna because of pickup/drop-off detours. Good for solo
                travelers on a budget.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-700 mb-2">Rental car</h3>
              <p className="text-slate-600">
                $450-700 all-in for a week (after mandatory insurance, gas, return
                fees). Best for confident drivers exploring off-route. Costa
                Rica's roads are harder to drive than they look.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-700 mb-2">Uber / Taxi</h3>
              <p className="text-slate-600">
                Uber only works inside San José urban area, not for intercity
                transport. Taxi SJO → La Fortuna costs $250-300 — more than a
                private transfer.
              </p>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            Want a deeper comparison?{" "}
            <Link
              href="/blog/costa-rica-transportation-guide-2026"
              className="text-orange-600 hover:underline font-medium"
            >
              Read our full Costa Rica transportation guide →
            </Link>
          </p>
        </div>
      </section>

      {/* TRUST */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-10 text-center">
            Why travelers choose Private Travel CR
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 text-center">
              <Star className="w-8 h-8 text-amber-400 fill-amber-400 mx-auto mb-3" />
              <div className="text-3xl font-bold text-blue-900 mb-1">
                {rating.toFixed(1)}/5
              </div>
              <p className="text-slate-500 text-sm">
                {reviewCount}+ Google reviews · TripAdvisor Travelers&apos; Choice 2025
              </p>
            </div>
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 text-center">
              <ShieldCheck className="w-8 h-8 text-orange-600 mx-auto mb-3" />
              <div className="text-3xl font-bold text-blue-900 mb-1">ICT Licensed</div>
              <p className="text-slate-500 text-sm">
                License #3205-2022 · Insured through INS, Costa Rica&apos;s
                national insurer
              </p>
            </div>
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 text-center">
              <Phone className="w-8 h-8 text-orange-600 mx-auto mb-3" />
              <div className="text-3xl font-bold text-blue-900 mb-1">Diego replies</div>
              <p className="text-slate-500 text-sm">
                Founder-led — every WhatsApp answered personally by Diego,
                20+ years in Costa Rica tourism
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-amber-500/[0.02] to-transparent">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-10 text-center">
            Private driver FAQs
          </h2>
          <div className="space-y-4">
            {FAQS.map((f) => (
              <details
                key={f.q}
                className="group rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden"
              >
                <summary className="cursor-pointer list-none flex items-center justify-between p-5 hover:bg-orange-50 transition-colors">
                  <h3 className="font-semibold text-slate-900 pr-4">{f.q}</h3>
                  <span className="shrink-0 text-orange-600 transition-transform duration-300 group-open:rotate-45 text-xl leading-none">
                    +
                  </span>
                </summary>
                <div className="px-5 pb-5 text-slate-600 leading-relaxed">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-20">
        <div className="max-w-3xl mx-auto">
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-orange-50 p-8 md:p-12 text-center">
            <div className="absolute -top-32 -right-32 w-96 h-96 bg-orange-100 rounded-full blur-[100px] pointer-events-none" />
            <div className="relative">
              <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-4">
                Ready to book your private driver?
              </h2>
              <p className="text-lg text-slate-600 max-w-xl mx-auto mb-8">
                Instant quote in under a minute. Confirm with a card payment.
                Driver waiting at your hotel lobby on the day.
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/book"
                  className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-orange-600 text-white font-bold text-base hover:bg-orange-700 transition-colors"
                >
                  Get Quote Now
                  <ArrowRight className="w-5 h-5" />
                </Link>
                <a
                  href={siteConfig.business.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl border-2 border-orange-600 text-orange-600 font-bold text-base hover:bg-orange-50 transition-colors"
                >
                  <MessageCircle className="w-5 h-5" />
                  WhatsApp +506 8633-4133
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <WhatsAppFloat />
    </main>
  );
}
