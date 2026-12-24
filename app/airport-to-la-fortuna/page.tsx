import type { Metadata } from "next";
import Link from "next/link";
import {
  Check,
  Plane,
  Clock,
  ShieldCheck,
  Star,
  MessageCircle,
  ArrowRight,
  MapPin,
  Mountain,
  Baby,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import { siteConfig } from "@/lib/site-config";
import { getGoogleReviews } from "@/lib/google-reviews";
import { getRoutePricesBySlugs } from "@/lib/routes-db";

// SEO target (GSC June 2026):
//   "private shuttle | private travel costa rica | airport to la fortuna"
//      → 80 impressions / 36 clicks / 45% CTR — already strong because
//      the exact phrase appears in our brand snippet.
//
// Plus the related cluster Google merges in:
//   - "san jose airport to la fortuna" / "sjo to la fortuna" / "lir to la fortuna"
//   - "how to get from san jose airport to arenal"
//   - "airport to arenal volcano"
//
// This page is the exact-match anchor: H1 = "Airport to La Fortuna",
// both airports (SJO + LIR) covered, full price + time table for each
// vehicle tier, FAQ targeting "how to get from" queries.

// "from $X" = el precio más bajo de las dos rutas (SJO y LIR), leído de la
// tabla `routes` al construir (ver loadPricing).
export async function generateMetadata(): Promise<Metadata> {
  const { priceFrom } = await loadPricing();
  return buildMetadata(priceFrom);
}

const buildMetadata = (priceFrom: number): Metadata => ({
  title: `Airport to La Fortuna (Arenal) — Private Shuttle from $${priceFrom} | SJO & LIR`,
  description:
    `Private shuttle from San José (SJO) or Liberia (LIR) airport to La Fortuna / Arenal Volcano. Door-to-door, 3 h drive, from $${priceFrom} USD per vehicle. Flight tracking, free child seats, ⭐ 5.0 · 200+ reviews.`,
  keywords: [
    "airport to la fortuna",
    "san jose airport to la fortuna",
    "SJO to la fortuna",
    "LIR to la fortuna",
    "liberia airport to la fortuna",
    "airport to arenal",
    "san jose to arenal volcano",
    "private shuttle la fortuna",
    "how to get to la fortuna",
    "shuttle to arenal",
  ],
  alternates: { canonical: "/airport-to-la-fortuna" },
  openGraph: {
    title: `Airport to La Fortuna — Private Shuttle from $${priceFrom}`,
    description:
      "Private door-to-door shuttle from SJO or LIR airport to La Fortuna / Arenal in 3 hours. Child seats on request, flight tracking, ⭐ 5.0 reviews.",
    url: `${siteConfig.siteUrl}/airport-to-la-fortuna`,
    siteName: siteConfig.name,
    type: "website",
    locale: "en_US",
    images: [
      {
        url: siteConfig.ogImage,
        width: 1200,
        height: 630,
        alt: "Private shuttle from airport to La Fortuna, Costa Rica",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Airport to La Fortuna — Private Shuttle from $${priceFrom}`,
    description:
      "Private door-to-door shuttle from SJO or LIR airport to La Fortuna in 3 hours.",
    images: [siteConfig.ogImage],
  },
});

export const revalidate = 86400;

// Precios por tier leídos de la tabla `routes` (las mismas filas que sirven
// /private-shuttle/sjo-to-la-fortuna y /lir-to-la-fortuna). Diego 2026-12-13:
// aquí estaban escritos a mano ($220/$260/$320) y la tabla ya decía
// $225/$280/$380; la landing contradecía al cotizador. Los valores de
// respaldo son los vigentes al escribir esto y solo se usan si Supabase no
// responde en el build.
const SLUG_SJO = "sjo-to-la-fortuna";
const SLUG_LIR = "lir-to-la-fortuna";
const FALLBACK = {
  [SLUG_SJO]: { precio1a6: 225, precio7a9: 280, precio10a12: 380 },
  [SLUG_LIR]: { precio1a6: 225, precio7a9: 280, precio10a12: 365 },
};

type Tier = { vehicle: string; pax: string; price: number };
type Pricing = { sjo: Tier[]; lir: Tier[]; priceFrom: number };
type TierPrices = { precio1a6: number | null; precio7a9: number | null; precio10a12: number | null };

function tiers(p: TierPrices, fb: (typeof FALLBACK)[typeof SLUG_SJO]): Tier[] {
  return [
    { vehicle: "Hyundai Staria", pax: "1-5", price: p.precio1a6 ?? fb.precio1a6 },
    { vehicle: "Toyota Hiace", pax: "6-9", price: p.precio7a9 ?? fb.precio7a9 },
    { vehicle: "Maxus V90", pax: "10-12", price: p.precio10a12 ?? fb.precio10a12 },
  ];
}

async function loadPricing(): Promise<Pricing> {
  const prices = await getRoutePricesBySlugs([SLUG_SJO, SLUG_LIR]);
  const sjo = tiers(prices.get(SLUG_SJO) ?? FALLBACK[SLUG_SJO], FALLBACK[SLUG_SJO]);
  const lir = tiers(prices.get(SLUG_LIR) ?? FALLBACK[SLUG_LIR], FALLBACK[SLUG_LIR]);
  return { sjo, lir, priceFrom: Math.min(sjo[0].price, lir[0].price) };
}

export default async function AirportToLaFortunaPage() {
  const [google, pricing] = await Promise.all([getGoogleReviews(), loadPricing()]);
  const reviewCount = google.count;
  const rating = google.rating;
  const { sjo, lir } = pricing;
  const VEHICLE_PRICING_SJO = sjo;
  const VEHICLE_PRICING_LIR = lir;

  return (
    <main className="min-h-screen bg-white text-slate-600">
      <Navbar />

      {/* HERO */}
      <section className="relative pt-32 pb-16 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-orange-50 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-orange-50 rounded-full blur-[120px] pointer-events-none" />

        <div className="relative max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 mb-6 rounded-full border border-slate-200 bg-orange-50">
            <Mountain className="w-3.5 h-3.5 text-orange-600" />
            <span className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
              Costa Rica&apos;s most popular route
            </span>
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight mb-6 tracking-tight">
            Airport to{" "}
            <span className="text-orange-600">
              La Fortuna
            </span>
          </h1>

          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed mb-4">
            Private door-to-door shuttle from <strong className="text-slate-900">SJO</strong> or{" "}
            <strong className="text-slate-900">LIR</strong> airport to La Fortuna / Arenal Volcano.
            From <strong className="text-orange-600">${pricing.priceFrom} USD</strong> per vehicle. 3-hour drive.
          </p>

          <p className="text-sm text-slate-500 max-w-xl mx-auto mb-8">
            ⭐ {rating.toFixed(1)} · {reviewCount}+ Google reviews · ICT licensed · Flight
            tracking included · Child seats on request
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/book?from=sjo&to=la-fortuna&direct=1"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-orange-600 text-white font-bold text-base hover:bg-orange-700 transition-colors"
            >
              Book SJO → La Fortuna
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              href="/book?from=lir&to=la-fortuna&direct=1"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl border-2 border-orange-600 text-orange-600 font-bold text-base hover:bg-orange-50 transition-colors"
            >
              Book LIR → La Fortuna
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* INTRO */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-3xl mx-auto">
          <div className="prose prose-invert max-w-none text-slate-600 leading-relaxed text-lg space-y-4">
            <p>
              La Fortuna — the gateway town to Arenal Volcano National Park — is
              about a <strong className="text-slate-900">3-hour drive from San José International Airport (SJO)</strong>{" "}
              and also <strong className="text-slate-900">3 hours from Liberia Airport (LIR)</strong>.
              Both routes are scenic mountain drives. There&apos;s no airport in
              La Fortuna itself, so 99% of travelers arrive by private shuttle,
              shared shuttle, or rental car.
            </p>
            <p>
              We run private shuttles from <strong className="text-orange-600">both airports</strong>{" "}
              to every hotel in the La Fortuna area — Tabacón, Nayara, The Springs,
              Arenal Observatory, Arenal Manoa, Lomas del Volcán, and 25+ other
              properties. Door-to-door means we pick you up at the airport
              arrivals curb and drop you off at your hotel lobby in La Fortuna.
              No transfers, no extra stops.
            </p>
          </div>
        </div>
      </section>

      {/* WHICH AIRPORT */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-amber-500/[0.02] to-transparent">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-10 text-center">
            Which airport should you fly into?
          </h2>

          <div className="grid md:grid-cols-2 gap-6">
            {/* SJO */}
            <div className="p-8 rounded-2xl border border-slate-200 bg-orange-50">
              <div className="flex items-center gap-3 mb-4">
                <Plane className="w-7 h-7 text-orange-600" />
                <div>
                  <div className="text-xs tracking-widest text-orange-600 font-semibold uppercase">
                    Most popular
                  </div>
                  <h3 className="text-2xl font-bold text-blue-900">
                    SJO — San José
                  </h3>
                </div>
              </div>
              <p className="text-slate-600 leading-relaxed mb-5">
                Juan Santamaría International Airport (SJO) is Costa Rica&apos;s
                main international gateway, located near San José in Alajuela.
                Most flights from the US, Canada, and Europe arrive here.
              </p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Drive time:</strong> ~3 hours to La Fortuna
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Route:</strong> Highway 1 → Naranjo → Ciudad Quesada → La Fortuna
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-green-700 shrink-0 mt-0.5" />
                  <span>
                    Most international flights, more flight options
                  </span>
                </li>
              </ul>
            </div>

            {/* LIR */}
            <div className="p-8 rounded-2xl border border-slate-200 bg-slate-50/50">
              <div className="flex items-center gap-3 mb-4">
                <Plane className="w-7 h-7 text-orange-600" />
                <div>
                  <div className="text-xs tracking-widest text-orange-600 font-semibold uppercase">
                    Alternative
                  </div>
                  <h3 className="text-2xl font-bold text-blue-900">
                    LIR — Liberia
                  </h3>
                </div>
              </div>
              <p className="text-slate-600 leading-relaxed mb-5">
                Daniel Oduber International Airport (LIR) is in Guanacaste,
                northwest Costa Rica. Smaller than SJO but ideal if you&apos;re
                combining La Fortuna with the Guanacaste beaches.
              </p>
              <ul className="space-y-2 text-sm text-slate-600">
                <li className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Drive time:</strong> ~3 hours to La Fortuna
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Route:</strong> Cañas → Tilarán → Lake Arenal → La Fortuna
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-green-700 shrink-0 mt-0.5" />
                  <span>
                    Best if also visiting Tamarindo, Papagayo, Conchal
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-xs font-semibold tracking-widest text-orange-600 uppercase">
              2026 prices · All taxes included
            </span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-blue-900">
              Pricing — airport to La Fortuna
            </h2>
            <p className="mt-3 text-slate-500">
              Per vehicle, not per person. Same price for 1 or up to 5 passengers
              in a standard van.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* SJO PRICING */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden">
              <div className="p-5 bg-orange-50 border-b border-slate-200">
                <h3 className="font-bold text-orange-600 text-lg">SJO → La Fortuna</h3>
                <p className="text-sm text-slate-500">3-hour drive · 130 km</p>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left p-4 text-slate-500 font-medium">Vehicle</th>
                    <th className="text-left p-4 text-slate-500 font-medium">Pax</th>
                    <th className="text-right p-4 text-slate-500 font-medium">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {VEHICLE_PRICING_SJO.map((v) => (
                    <tr key={v.vehicle} className="border-b border-slate-200">
                      <td className="p-4 text-slate-900">{v.vehicle}</td>
                      <td className="p-4 text-slate-600">{v.pax}</td>
                      <td className="p-4 text-right text-orange-600 font-bold">
                        ${v.price}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* LIR PRICING */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 overflow-hidden">
              <div className="p-5 bg-orange-50 border-b border-slate-200">
                <h3 className="font-bold text-orange-600 text-lg">LIR → La Fortuna</h3>
                <p className="text-sm text-slate-500">3-hour drive · 145 km</p>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left p-4 text-slate-500 font-medium">Vehicle</th>
                    <th className="text-left p-4 text-slate-500 font-medium">Pax</th>
                    <th className="text-right p-4 text-slate-500 font-medium">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {VEHICLE_PRICING_LIR.map((v) => (
                    <tr key={v.vehicle} className="border-b border-slate-200">
                      <td className="p-4 text-slate-900">{v.vehicle}</td>
                      <td className="p-4 text-slate-600">{v.pax}</td>
                      <td className="p-4 text-right text-orange-600 font-bold">
                        ${v.price}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            VIP service (+$80 for up to 5 passengers, $100–$150 for larger groups) adds a 1-2 hour scenic stop (waterfall, viewpoint,
            coffee farm), welcome kit (local beers, sodas, snacks), and
            concierge driver recommendations.
          </p>
        </div>
      </section>

      {/* WHAT'S INCLUDED */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-transparent via-amber-500/[0.02] to-transparent">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-10 text-center">
            What&apos;s included in your airport transfer
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { icon: Plane, label: "Meet & greet at the airport arrivals curb" },
              { icon: Clock, label: "Flight tracking — driver waits if your flight is delayed" },
              { icon: MapPin, label: "Door-to-door drop-off at your La Fortuna hotel" },
              { icon: Baby, label: "Child seats on request (infant, convertible, booster)" },
              { icon: ShieldCheck, label: "Full insurance through INS" },
              { icon: Check, label: "All tolls and taxes — no hidden fees" },
            ].map(({ icon: Icon, label }) => (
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

      {/* THE DRIVE */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-8 text-center">
            What to expect on the drive
          </h2>
          <div className="space-y-6 text-slate-600 leading-relaxed text-lg">
            <p>
              <strong className="text-slate-900">From SJO:</strong> the route leaves
              Alajuela on Costa Rica&apos;s main north-south highway, climbs
              through the coffee plantations of Naranjo and Zarcero (famous for
              its topiary park), and descends into the Northern Plains. The
              landscape shifts from coffee hills to dairy farms to rainforest as
              you approach the volcano. You&apos;ll see Arenal Volcano on the
              horizon about 30 minutes before reaching La Fortuna.
            </p>
            <p>
              <strong className="text-slate-900">From LIR:</strong> the route heads
              east through Cañas and Tilarán, then circles the northern shore of
              Lake Arenal — one of the most scenic stretches of road in Costa
              Rica, with constant volcano views across the water. The drive
              ends with a gentle descent into the La Fortuna valley.
            </p>
            <p>
              Both routes include a short rest stop (~15-20 minutes) for
              restrooms, snacks, and photos. If you booked VIP service, your
              driver will add 1-2 longer stops at recommended viewpoints,
              waterfalls, or coffee tours along the way.
            </p>
          </div>
        </div>
      </section>

      {/* HOTELS WE SERVE */}
      <section className="px-4 py-16 border-t border-slate-200 bg-gradient-to-b from-amber-500/[0.02] to-transparent">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-3 text-center">
            We drop off at every La Fortuna hotel
          </h2>
          <p className="text-slate-500 text-center mb-10">
            Including these flagship properties — and 50+ others.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { slug: "tabacon-thermal-resort", name: "Tabacón Thermal Resort" },
              { slug: "nayara-springs", name: "Nayara Springs" },
              { slug: "nayara-gardens", name: "Nayara Gardens" },
              { slug: "nayara-tented-camp", name: "Nayara Tented Camp" },
              { slug: "the-springs-resort", name: "The Springs Resort" },
              { slug: "arenal-springs-resort", name: "Arenal Springs Resort" },
              { slug: "arenal-observatory-lodge", name: "Arenal Observatory" },
              { slug: "arenal-kioro", name: "Arenal Kioro" },
              { slug: "arenal-manoa", name: "Arenal Manoa" },
              { slug: "lomas-del-volcan", name: "Lomas del Volcán" },
              { slug: "amor-arenal", name: "Amor Arenal" },
              { slug: "casa-luna-arenal", name: "Hotel Casa Luna" },
            ].map((h) => (
              <Link
                key={h.slug}
                href={`/hotels/${h.slug}`}
                className="rounded-xl border border-slate-200 bg-slate-50/50 hover:border-orange-300 px-4 py-3 text-sm text-slate-600 hover:text-orange-600 transition-colors"
              >
                {h.name} →
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-16 border-t border-slate-200">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-blue-900 mb-10 text-center">
            Airport to La Fortuna FAQs
          </h2>
          <div className="space-y-4">
            {[
              {
                q: "How long is the drive from SJO airport to La Fortuna?",
                a: "About 3 hours by private shuttle (~130 km). A shared shuttle takes 4-5 hours because of multiple pickup/drop-off detours. A rental car takes the same time as private but adds the stress of driving Costa Rica's mountain highways with limited English signage.",
              },
              {
                q: "How long is the drive from LIR (Liberia) airport to La Fortuna?",
                a: "About 3 hours by private shuttle (~145 km). The route circles Lake Arenal with stunning volcano views — many travelers consider this drive more scenic than the SJO route.",
              },
              {
                q: "How much does a private shuttle from the airport to La Fortuna cost?",
                a: `From SJO: $${sjo[0].price} USD per vehicle for 1-5 passengers (Hyundai Staria), $${sjo[1].price} for 6-9 (Toyota Hiace), $${sjo[2].price} for 10-12 (Maxus V90). From LIR: $${lir[0].price} / $${lir[1].price} / $${lir[2].price}. All prices include taxes, tolls, free child seats, and flight tracking.`,
              },
              {
                q: "What if my flight is delayed?",
                a: "Flight tracking is included free. We monitor your flight in real-time and adjust pickup automatically. The driver waits at no extra cost — there's no time limit fee.",
              },
              {
                q: "Should I fly into SJO or LIR for La Fortuna?",
                a: "If La Fortuna is your only / first destination, SJO is more convenient because it has more flight options. If you're combining La Fortuna with the Guanacaste beaches (Tamarindo, Papagayo, Conchal), LIR makes more sense because the beaches are 1-1.5 h from LIR vs 4-5 h from SJO.",
              },
              {
                q: "What's the cheapest way to get from the airport to La Fortuna?",
                a: `Cheapest is the public bus ($5 per person, 4.5 h, transfer required in Ciudad Quesada). Next cheapest is a shared shuttle (~$55 per person, 4-5 h). For groups of 3+, a private shuttle ($${pricing.priceFrom} for 1-5 pax) often costs the same as shared shuttles in total but is 1-2 h faster.`,
              },
              {
                q: "Can the driver pick us up at any hotel near the airport?",
                a: "Yes. We do door-to-door — pickup at any hotel, Airbnb, or address near SJO/LIR or in San José, Alajuela, Heredia, Liberia, etc. Just tell us the address at booking.",
              },
              {
                q: "Do you provide child seats for the drive?",
                a: "Yes — infant (0-13 kg, rear-facing), convertible (9-18 kg) and booster (15-36 kg) seats are available on request for $10 per seat per trip ($5 for boosters). Just add them when you book. Costa Rican law requires child seats for kids under 12.",
              },
            ].map((f) => (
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
                Book your airport transfer to La Fortuna
              </h2>
              <p className="text-lg text-slate-600 max-w-xl mx-auto mb-8">
                Instant quote. Confirm with a card payment. Driver waiting at
                arrivals on the day of your flight.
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
                  WhatsApp Diego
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
