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
import { getRoutePricesBySlugs } from "@/lib/routes-db";

// SEO target query cluster (GSC May-Aug 2026, stuck on page 2 at pos 14-26
// with thousands of impressions and ~0 clicks — pure buyer intent left on
// the table). Ranked by impressions:
//   - "costa rica ground transportation"  (994 impr, pos 15.7)
//   - "costa rica airport transfers"      (413 impr, pos 17.5)
//   - "costa rica airport shuttle"        (335 impr, pos 26)
//   - "airport transfer costa rica"       (298 impr, pos 18.6)
//   - "costa rica airport transportation" (249 impr, pos 14.1)
//   - "airport transfers costa rica"      (241 impr, pos 16.9)
//   - "costa rica airport transfer"       (215 impr, pos 16.4)
//   - "airport transportation costa rica" (178 impr, pos 18.8)
//
// Combined: ~2,900 impressions with near-zero clicks. No page targeted this
// cluster with exact-match relevance — /private-transportation-costa-rica
// only hits it as a secondary keyword. This page is the exact-match landing:
// H1 "Costa Rica Airport Transfers", content focused on the SJO/LIR arrival
// experience, meet & greet, and flight tracking. Goal: pull the cluster onto
// page 1 and convert the buyer intent into bookings.

// Precio "from $X" de título, descripción y hero: el más bajo de la tabla de
// abajo, leído de Supabase al construir (ver AIRPORT_ROUTES).
export async function generateMetadata(): Promise<Metadata> {
  const { priceLow } = await loadAirportRoutes();
  return buildMetadata(priceLow);
}

const buildMetadata = (priceLow: number): Metadata => ({
  title: `Costa Rica Airport Transfers from $${priceLow} | SJO & LIR Private Transfer`,
  description:
    `Private Costa Rica airport transfers from SJO (San José) and LIR (Liberia) from $${priceLow} USD. Meet & greet at arrivals, flight tracking, door-to-door to La Fortuna, Tamarindo, Manuel Antonio & more. ⭐ 5.0 · 200+ Google reviews.`,
  keywords: [
    "costa rica airport transfers",
    "costa rica airport transfer",
    "airport transfer costa rica",
    "airport transfers costa rica",
    "costa rica airport shuttle",
    "costa rica airport transportation",
    "airport transportation costa rica",
    "costa rica ground transportation",
    "ground transportation costa rica",
    "sjo airport transfer",
    "lir airport transfer",
    "san jose airport transfer costa rica",
    "liberia airport transfer costa rica",
    "private airport transfer costa rica",
    "costa rica airport pickup",
  ],
  alternates: { canonical: "/costa-rica-airport-transfers" },
  openGraph: {
    title: `Costa Rica Airport Transfers from $${priceLow} — SJO & LIR Private Transfer`,
    description:
      `Private airport transfers from SJO and LIR with meet & greet, flight tracking and door-to-door service. From $${priceLow} USD. ⭐ 5.0 · 200+ reviews · ICT licensed.`,
    url: `${siteConfig.siteUrl}/costa-rica-airport-transfers`,
    siteName: siteConfig.name,
    type: "website",
    locale: "en_US",
    images: [
      {
        url: siteConfig.ogImage,
        width: 1200,
        height: 630,
        alt: "Costa Rica airport transfers — Private Travel CR",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Costa Rica Airport Transfers from $${priceLow} | SJO & LIR`,
    description:
      `Private door-to-door airport transfers from SJO and LIR. Meet & greet, flight tracking. From $${priceLow} USD. ⭐ 5.0 · 200+ reviews.`,
    images: [siteConfig.ogImage],
  },
});

export const revalidate = 86400;

// Rutas reales (todas indexables, viven en /private-shuttle/). Mezcla de ambos
// aeropuertos, del salto corto desde LIR al cruce largo desde SJO.
//
// El precio NO va aquí: se lee de la tabla `routes` al construir la página
// (loadAirportRoutes), que es la misma que usa el cotizador. Diego 2026-12-13:
// los números escritos a mano quedaron viejos (Papagayo decía $110 y valía
// $125; SJO→Tamarindo decía $345 y valía $380) y la página contradecía al
// cotizador. `fallbackPrice` es el precio vigente al escribir esto y solo se
// usa si Supabase no responde en el build.
const AIRPORT_ROUTES = [
  { airport: "LIR (Liberia)", to: "Papagayo Peninsula", fallbackPrice: 125, duration: "1.5 h", slug: "lir-to-papagayo" },
  { airport: "LIR (Liberia)", to: "Tamarindo", fallbackPrice: 150, duration: "1.5 h", slug: "lir-liberia-int-airport-to-tamarindo" },
  { airport: "LIR (Liberia)", to: "Conchal", fallbackPrice: 150, duration: "1.5 h", slug: "lir-liberia-int-airport-to-conchal" },
  { airport: "SJO (San José)", to: "La Fortuna (Arenal)", fallbackPrice: 225, duration: "3 h", slug: "sjo-to-la-fortuna" },
  { airport: "SJO (San José)", to: "Manuel Antonio", fallbackPrice: 230, duration: "3 h", slug: "sjo-to-manuel-antonio" },
  { airport: "SJO (San José)", to: "Monteverde", fallbackPrice: 230, duration: "3 h", slug: "sjo-to-monteverde" },
  { airport: "LIR (Liberia)", to: "La Fortuna (Arenal)", fallbackPrice: 225, duration: "3 h", slug: "lir-to-la-fortuna" },
  { airport: "SJO (San José)", to: "Puerto Viejo", fallbackPrice: 330, duration: "4.5 h", slug: "sjo-to-puerto-viejo" },
  { airport: "SJO (San José)", to: "Tamarindo", fallbackPrice: 380, duration: "5 h", slug: "sjo-to-tamarindo" },
];

type AirportRow = (typeof AIRPORT_ROUTES)[number] & { price: number };

async function loadAirportRoutes(): Promise<{ rows: AirportRow[]; priceLow: number; priceHigh: number }> {
  const prices = await getRoutePricesBySlugs(AIRPORT_ROUTES.map((r) => r.slug));
  const rows = AIRPORT_ROUTES.map((r) => ({
    ...r,
    price: prices.get(r.slug)?.precio1a6 ?? r.fallbackPrice,
  }));
  return {
    rows,
    priceLow: Math.min(...rows.map((r) => r.price)),
    priceHigh: Math.max(...rows.map((r) => r.price)),
  };
}

const INCLUDED_FEATURES = [
  { icon: Plane, label: "Meet & greet at arrivals — your driver waits curbside with a name sign" },
  { icon: Plane, label: "Flight tracking — driver monitors your flight and adjusts pickup automatically" },
  { icon: MapPin, label: "Door-to-door drop-off at any hotel, Airbnb or address in Costa Rica" },
  { icon: Car, label: "Modern 2024+ vehicle (Hyundai Staria, Toyota Hiace, Maxus V90)" },
  { icon: Baby, label: "Child seats on request (infant, convertible, booster)" },
  { icon: ShieldCheck, label: "Full insurance through INS (Costa Rica's national insurer)" },
  { icon: CreditCard, label: "All taxes and tolls included — no hidden fees" },
  { icon: Users, label: "One flat price per vehicle — same cost for 1 to 5 passengers" },
];

const VEHICLES = [
  {
    name: "Hyundai Staria",
    model: "PREMIUM SUV",
    pax: "1–5 passengers",
    image: "/staria.webp",
    alt: "Hyundai Staria premium SUV for Costa Rica airport transfers",
    priceFrom: 90,
    badge: "MOST POPULAR",
  },
  {
    name: "Toyota Hiace",
    model: "HIGH ROOF VAN",
    pax: "6–9 passengers",
    image: "/hiace.png",
    alt: "Toyota Hiace high-roof van for group airport transfers in Costa Rica",
    priceFrom: 120,
    badge: "LARGE GROUPS",
  },
  {
    name: "Maxus V90",
    model: "EXECUTIVE VAN",
    pax: "10–12 passengers",
    image: "/maxus-v90.webp",
    alt: "Maxus V90 executive van for large-group airport transfers in Costa Rica",
    priceFrom: 180,
    badge: "XL GROUPS",
  },
];

// Single source of truth for the on-page accordion AND the FAQPage JSON-LD —
// Google requires the structured answer to match the visible text verbatim.
// Los montos salen de la misma tabla de precios de la página, para que la
// respuesta nunca contradiga lo que el visitante ve dos secciones más arriba.
const buildFaqs = (priceLow: number, priceHigh: number) => [
  {
    q: "How much does an airport transfer cost in Costa Rica?",
    a: `Costa Rica airport transfers start at $${priceLow} USD per vehicle for the shortest routes (e.g. LIR Airport to Papagayo Peninsula) and range up to $${priceHigh} USD for the longest cross-country transfers (e.g. SJO Airport to Tamarindo). The price is per vehicle, not per person, so 1 to 5 passengers pay the same in a standard van.`,
  },
  {
    q: "Which airport should I fly into — SJO or LIR?",
    a: "It depends on your destination. SJO (Juan Santamaría, San José) is best for the Central Valley, La Fortuna/Arenal, Monteverde, Manuel Antonio and the Caribbean. LIR (Daniel Oduber, Liberia) is the gateway to the Guanacaste beaches — Tamarindo, Papagayo, Conchal and Flamingo are only 1 to 1.5 hours away. We operate airport transfers from both.",
  },
  {
    q: "Will the driver meet me inside the airport?",
    a: "Your driver waits just outside the arrivals exit with a sign showing your name. Costa Rican airports (SJO and LIR) don't allow drivers past the customs exit, so the meeting point is the covered curbside area right after you walk out — it's a short, clearly-marked walk and your driver will be watching for you.",
  },
  {
    q: "What happens if my flight is delayed or arrives early?",
    a: "Flight tracking is included on every airport transfer at no extra cost. Your driver monitors your flight in real time and adjusts the pickup automatically, so whether you land late or early, your driver will be there waiting. There is no delay fee.",
  },
  {
    q: "How long does customs and immigration take at SJO and LIR?",
    a: "Plan for 30 to 60 minutes from landing to walking out, depending on how many flights arrived at once. Your driver factors this into the pickup and tracks your flight, so you never need to rush — take your time through immigration and baggage claim.",
  },
  {
    q: "Is a private airport transfer better than a shared shuttle or taxi?",
    a: "A shared shuttle (~$55 per person) is cheapest for solo travelers but stops at multiple hotels and can add 1-2 hours. An official airport taxi is private but often costs more than we do for long routes (SJO to La Fortuna by taxi runs $250-300). A private transfer is direct, door-to-door, priced per vehicle, and for groups of 2+ is usually the best value and the fastest.",
  },
  {
    q: "Can you handle the return transfer back to the airport too?",
    a: "Yes — round-trip airport transfers are our most common booking. We'll pick you up at your hotel with enough buffer for check-in (we recommend arriving 2 hours before domestic and 3 hours before international departures) and get you to SJO or LIR on time. Book both legs in a single checkout.",
  },
  {
    q: "Do you cover ground transportation beyond the airport?",
    a: "Yes. Airport transfers are our most-booked service, but we handle every leg of your ground transportation in Costa Rica — hotel-to-hotel transfers, day trips, and multi-stop itineraries — all as private rides priced per vehicle. Many guests book their airport pickup plus every transfer for their whole trip in one go.",
  },
  {
    q: "How far in advance should I book my airport transfer?",
    a: "In high season (December-April) book at least 1 week ahead, especially for holiday weeks. In low season (May-November), 2-3 days is usually enough. Last-minute airport pickups are accepted via WhatsApp when a vehicle is available.",
  },
];

export default async function CostaRicaAirportTransfersPage() {
  const [google, { rows: airportRoutes, priceLow: PRICE_LOW, priceHigh: PRICE_HIGH }] = await Promise.all([
    getGoogleReviews(),
    loadAirportRoutes(),
  ]);
  const reviewCount = google.count;
  const rating = google.rating;
  const FAQS = buildFaqs(PRICE_LOW, PRICE_HIGH);

  const pageUrl = `${siteConfig.siteUrl}/costa-rica-airport-transfers`;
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
        serviceType: "Airport transfer",
        name: "Costa Rica Airport Transfers",
        description:
          "Private door-to-door airport transfers from SJO (San José) and LIR (Liberia) to La Fortuna, Monteverde, Manuel Antonio, Tamarindo, Papagayo and any destination in Costa Rica. Meet & greet and flight tracking included. Priced per vehicle, not per person.",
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
          offerCount: airportRoutes.length,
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
            name: "Costa Rica Airport Transfers",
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
            Costa Rica
            <br />
            <span className="text-orange-600">
              Airport Transfers
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed mb-8">
            Private door-to-door transfers from{" "}
            <strong className="text-slate-900">SJO</strong> and{" "}
            <strong className="text-slate-900">LIR</strong> airports from{" "}
            <strong className="text-slate-900">${PRICE_LOW} USD</strong>. Meet &amp; greet at
            arrivals, flight tracking, and your own bilingual driver. One flat
            price per vehicle — not per person.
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

      {/* WHAT IS AN AIRPORT TRANSFER */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-6 text-center">
            Private airport transfers in Costa Rica
          </h2>
          <div className="prose prose-invert max-w-none text-slate-600 leading-relaxed text-lg space-y-4">
            <p>
              A Costa Rica airport transfer is a private, pre-booked ride from
              the airport straight to your hotel — no shared vans, no other
              passengers, no waiting for a taxi line. Your driver tracks your
              flight, meets you curbside at arrivals with a name sign, helps with
              your luggage, and takes you door-to-door to your destination. It&apos;s
              the easiest way to start your trip, especially after a long
              international flight.
            </p>
            <p>
              We operate from both of Costa Rica&apos;s international airports:{" "}
              <strong className="text-slate-900">SJO</strong> (Juan Santamaría, San
              José) and <strong className="text-slate-900">LIR</strong> (Daniel
              Oduber, Liberia). From SJO most travelers head to La Fortuna,
              Monteverde, Manuel Antonio, or San José; from LIR it&apos;s a short hop
              to the Guanacaste beaches like Tamarindo, Papagayo and Conchal.
            </p>
            <p>
              Unlike a shared shuttle (about <strong className="text-orange-600">$55 per person</strong>{" "}
              with multiple stops) or an airport taxi, a private transfer is
              priced <strong className="text-orange-600">per vehicle</strong> — the
              same total cost whether you&apos;re 1 traveler or 5. For couples,
              families and groups it&apos;s usually the best value and always the
              fastest, most comfortable option.
            </p>
          </div>
        </div>
      </section>

      {/* PRICES */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-amber-500/[0.02] to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
              2026 Rates · All Taxes Included
            </span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-blue-900">
              Costa Rica airport transfer prices
            </h2>
            <p className="mt-4 text-slate-500 max-w-2xl mx-auto">
              Per vehicle, not per person. Same price for 1 or 5 passengers in a
              standard van. Larger vans for groups of 6+ are also available.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50/50">
            <table className="w-full text-sm md:text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-orange-50">
                  <th className="text-left p-4 text-orange-600 font-semibold">Airport</th>
                  <th className="text-left p-4 text-orange-600 font-semibold">Destination</th>
                  <th className="text-right p-4 text-orange-600 font-semibold">From (USD)</th>
                  <th className="text-right p-4 text-orange-600 font-semibold hidden md:table-cell">
                    Drive time
                  </th>
                </tr>
              </thead>
              <tbody>
                {airportRoutes.map((r) => (
                  <tr
                    key={`${r.airport}-${r.to}`}
                    className="border-b border-slate-200 hover:bg-orange-50 transition-colors"
                  >
                    <td className="p-4 text-slate-600">{r.airport}</td>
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
            Flying somewhere else?{" "}
            <Link href="/routes" className="text-orange-600 hover:underline font-medium">
              Browse all airport routes →
            </Link>
          </p>
        </div>
      </section>

      {/* SJO vs LIR */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-10 text-center">
            Transfers from both Costa Rica airports
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <div className="flex items-center gap-2 mb-3">
                <Plane className="w-5 h-5 text-orange-600" />
                <h3 className="text-xl font-bold text-blue-900">SJO — San José (Juan Santamaría)</h3>
              </div>
              <p className="text-slate-600 leading-relaxed mb-4">
                Costa Rica&apos;s main international gateway, in the Central Valley
                near Alajuela. Best for La Fortuna/Arenal, Monteverde, Manuel
                Antonio, the Caribbean coast, and San José city. Most transfers
                to the top destinations take 3 to 4.5 hours.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href="/private-shuttle/sjo-to-la-fortuna" className="text-xs px-3 py-1.5 rounded-full border border-slate-200 text-orange-600 hover:bg-orange-50 transition">SJO → La Fortuna</Link>
                <Link href="/private-shuttle/sjo-to-manuel-antonio" className="text-xs px-3 py-1.5 rounded-full border border-slate-200 text-orange-600 hover:bg-orange-50 transition">SJO → Manuel Antonio</Link>
                <Link href="/private-shuttle/sjo-to-monteverde" className="text-xs px-3 py-1.5 rounded-full border border-slate-200 text-orange-600 hover:bg-orange-50 transition">SJO → Monteverde</Link>
              </div>
            </div>
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <div className="flex items-center gap-2 mb-3">
                <Plane className="w-5 h-5 text-orange-600" />
                <h3 className="text-xl font-bold text-blue-900">LIR — Liberia (Daniel Oduber)</h3>
              </div>
              <p className="text-slate-600 leading-relaxed mb-4">
                The gateway to Guanacaste&apos;s Pacific beaches. If your trip is
                focused on the northwest coast, flying into LIR saves hours of
                driving — Tamarindo, Papagayo and Conchal are just 1 to 1.5 hours
                away.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href="/private-shuttle/lir-liberia-int-airport-to-tamarindo" className="text-xs px-3 py-1.5 rounded-full border border-slate-200 text-orange-600 hover:bg-orange-50 transition">LIR → Tamarindo</Link>
                <Link href="/private-shuttle/lir-to-papagayo" className="text-xs px-3 py-1.5 rounded-full border border-slate-200 text-orange-600 hover:bg-orange-50 transition">LIR → Papagayo</Link>
                <Link href="/private-shuttle/lir-to-la-fortuna" className="text-xs px-3 py-1.5 rounded-full border border-slate-200 text-orange-600 hover:bg-orange-50 transition">LIR → La Fortuna</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* THE FLEET */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-amber-500/[0.02] to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
              Modern 2024+ Fleet · Air-Conditioned
            </span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-blue-900">
              The vehicles for your airport transfer
            </h2>
            <p className="mt-4 text-slate-500 max-w-2xl mx-auto">
              Every transfer runs in a clean, modern, air-conditioned vehicle
              sized to your group — with plenty of luggage space for a full
              flight&apos;s worth of bags.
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

      {/* WHAT'S INCLUDED */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-12 text-center">
            What&apos;s included in every airport transfer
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
            Airport transfer vs other options
          </h2>

          <div className="space-y-4">
            <div className="p-6 rounded-2xl border border-slate-200 bg-orange-50">
              <h3 className="text-xl font-bold text-orange-600 mb-2 flex items-center gap-2">
                <Check className="w-5 h-5" /> Private airport transfer
              </h3>
              <p className="text-slate-600">
                <strong className="text-slate-900">Best for groups of 2+, families, first-time visitors.</strong>{" "}
                Meet &amp; greet, direct door-to-door, flight tracking. From ${PRICE_LOW}.
                Same total price for 1 or 5 passengers.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-700 mb-2">Shared shuttle</h3>
              <p className="text-slate-600">
                ~$55 per person. Shared van with multiple hotel stops — can add
                1-2 hours to your trip. Good for solo travelers on a budget.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-700 mb-2">Airport taxi</h3>
              <p className="text-slate-600">
                Official red taxis are fine for short hops, but for long routes
                they often cost more than a private transfer (SJO → La Fortuna
                runs $250-300) with no flight tracking or fixed price.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50">
              <h3 className="text-xl font-bold text-slate-700 mb-2">Rental car</h3>
              <p className="text-slate-600">
                $450-700 all-in for a week after mandatory insurance. Best for
                confident drivers, but jet-lagged arrival driving on unfamiliar
                mountain roads is a lot to take on the first day.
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
            Costa Rica airport transfer FAQs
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
                Ready to book your airport transfer?
              </h2>
              <p className="text-lg text-slate-600 max-w-xl mx-auto mb-8">
                Instant quote in under a minute. Confirm with a card payment.
                Driver waiting at arrivals when you land.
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
