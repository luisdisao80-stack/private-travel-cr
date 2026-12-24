import Link from "next/link";
import { MapPin, Clock, Users, Car, ArrowRight, HelpCircle, Building2, Star } from "lucide-react";
import type { Route, RouteFAQ, Hotel } from "@/lib/types";
import type { BlogPostMeta } from "@/lib/blog";
import { routeHref, isTopRoute } from "@/lib/popular-routes";
import { isAirport } from "@/lib/quote-helpers";
import { getStopsForRoute } from "@/lib/route-stops";
import { isFerryRoute, ferryNoticeText } from "@/lib/ferry-routes";
import { getDestinationByDbName } from "@/lib/destinations";
import { displayLocation } from "@/lib/locations";
import { siteConfig } from "@/lib/site-config";
import RouteSchema from "@/components/RouteSchema";
import BreadcrumbSchema from "@/components/BreadcrumbSchema";
import FAQSchema from "@/components/FAQSchema";
import RelatedArticles from "@/components/RelatedArticles";
import RouteReviews from "@/components/RouteReviews";
import RouteTrust from "@/components/RouteTrust";
import RouteBookingWidget from "@/components/routes/RouteBookingWidget";
import RouteEditorialSection from "@/components/RouteEditorialSection";
import { getRouteEditorial } from "@/lib/route-editorial";
import { getRouteWaypoints, getRouteExtraFaqs } from "@/lib/route-waypoints";
import { getRouteOwnReviews } from "@/lib/route-reviews";
import { getRoutePhotos, getRouteStopPhotos } from "@/lib/route-photos";
import RouteWaypoints from "@/components/RouteWaypoints";
import RoutePhotos from "@/components/RoutePhotos";
import RouteProductSchema from "@/components/RouteProductSchema";
import Price from "@/components/Price";

// Generic auto-FAQs that work for every route. Manual route.faqs land
// above these (they're more route-specific = higher SEO value).
// `originName`/`destName` are the friendly, search-aligned display names
// (e.g. "San Jose Airport") so both the visible Q&As and the FAQ schema
// match how travelers actually phrase these queries.
function buildAutoFAQs(route: Route, originName: string, destName: string): RouteFAQ[] {
  const baseList: RouteFAQ[] = [
    {
      question: `How much does a private shuttle from ${originName} to ${destName} cost?`,
      answer: `Private shuttle from ${originName} to ${destName} starts at $${route.precio1a6} USD per vehicle (1-5 passengers). The price is per vehicle, not per person — everyone in your group travels together for the same flat rate. Larger vehicles for 6-18 passengers are available at higher tiers.`,
    },
    // "Best way to get" Q&A — mirrors the on-page transport-comparison
    // section so the answer also lands in the FAQ schema. GSC (2026-10)
    // shows these pages pull most impressions from question queries
    // ("how to get from san jose airport to la fortuna" and friends)
    // while sitting on page 2; this targets that intent directly.
    {
      question: `What is the best way to get from ${originName} to ${destName}?`,
      answer: `You can travel from ${originName} to ${destName} by private shuttle, shared shuttle, rental car, or public bus. A private shuttle is the most comfortable option: door-to-door service from $${route.precio1a6} USD per vehicle, departing on your schedule with no extra stops. Shared shuttles are cheaper for solo travelers but run on fixed timetables with multiple hotel stops. A rental car gives you flexibility but adds mandatory insurance costs and unfamiliar mountain roads. The public bus is the cheapest option but much slower, usually requiring transfers.`,
    },
  ];
  if (route.duracion) {
    baseList.push({
      question: `How long does the drive from ${originName} to ${destName} take?`,
      answer: `The drive from ${originName} to ${destName} takes approximately ${route.duracion}. Travel times can vary slightly depending on traffic, weather, and road conditions. Our drivers monitor conditions in real time to choose the fastest safe route.`,
    });
  }
  baseList.push(
    {
      question: `Is the shuttle from ${originName} to ${destName} private?`,
      answer: `Yes. Every Private Travel CR shuttle is fully private — you ride only with your group, no shared seats with strangers. The price covers the entire vehicle door-to-door, including a professional bilingual driver, free WiFi, bottled water, child seats on request (small fee per seat), and full insurance.`,
    },
    {
      question: `Do you pick up at any address in ${originName}?`,
      answer: `Yes, we offer door-to-door pickup anywhere in ${originName} — hotels, Airbnbs, private villas, or any specific address you give us at booking. We confirm the exact pickup location 24 hours before your trip.`,
    }
  );

  // Airport-specific FAQ: only shown when one endpoint is SJO or LIR, since
  // "flight delayed" only makes sense on airport-pickup routes. Uses the
  // exact origen/destino DB values (not the display names) because
  // isAirport() matches against the raw Supabase strings.
  const airportName = isAirport(route.origen) ? originName : isAirport(route.destino) ? destName : null;
  if (airportName) {
    baseList.push({
      question: `What happens if my flight at ${airportName} is delayed or cancelled?`,
      answer: `Don't worry — when you book, we ask for your flight number and monitor it in real time. If your flight is delayed, we automatically adjust your pickup time at no extra cost. If it's cancelled, we reschedule your shuttle for the new date, free of charge.`,
    });
  }

  return baseList;
}

function parsePOI(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

type Props = {
  route: Route;
  related: Route[];
  /** Hotels at the destination — for cross-cluster internal linking
   *  ("Top hotels in <destino>"). Optional so the component still works
   *  when the caller doesn't supply them. */
  destinationHotels?: Hotel[];
  /** Blog posts to surface as "Plan your trip" cards. Picked by
   *  lib/related-articles.getRelatedArticles in the parent page so the
   *  pairing logic stays out of the view layer. Optional — the section
   *  is hidden if empty. */
  relatedArticles?: BlogPostMeta[];
  /** Where `basePath` controls breadcrumb + Other-routes-from links. */
  basePath: "/routes" | "/private-shuttle";
};

export default function RouteDetail({
  route,
  related,
  destinationHotels = [],
  relatedArticles = [],
  basePath,
}: Props) {
  const points = parsePOI(route.points_of_interest);

  // Friendly, search-aligned display names ("San Jose Airport" instead of
  // "SJO - Juan Santamaria Int. Airport") for every VISIBLE label + heading
  // + FAQ + schema. The raw route.origen/route.destino values are kept ONLY
  // in the /book links and quote params below, because the booking system
  // matches against the exact DB names. (Diego 2026-08: the page metadata
  // title was already switched to friendly names in July; this brings the
  // H1, breadcrumb, section headings, FAQs and schema in line so the whole
  // page reinforces the "san jose airport to la fortuna" query cluster.)
  const originName = displayLocation(route.origen);
  const destName = displayLocation(route.destino);

  const whatsappUrl =
    "https://wa.me/50686334133?text=" +
    encodeURIComponent(
      "Hello! I'm interested in a private shuttle from " + originName + " to " + destName + "."
    );

  // Manual FAQs (from Supabase routes.faqs JSONB) win the top slots —
  // they're route-specific and more valuable for long-tail SEO. Auto-FAQs
  // fill in below so every route page still ships with at least 3-4 Q&As.
  const manualFAQs = Array.isArray(route.faqs) ? route.faqs : [];

  // Santa Teresa / Montezuma ↔ SJO, Jacó, Manuel Antonio, Uvita se hacen
  // por el ferry Puntarenas–Paquera con un chofer a cada lado (Diego,
  // 2026-12-08). Se dice en el aviso junto al precio Y en una FAQ, para
  // que quien compra directo en la página no se entere al llegar al
  // muelle.
  const ferry = isFerryRoute(route.origen, route.destino);
  const ferryFAQ: RouteFAQ[] = ferry
    ? [
        {
          question: `Does the shuttle from ${originName} to ${destName} take the ferry?`,
          answer: `Yes. ${ferryNoticeText("en", destName)} The price shown is for the complete door-to-door service with both drivers.`,
        },
      ]
    : [];
  // FAQs extra por slug (lib/route-waypoints.ts): hoy solo Manuel Antonio →
  // SJO, que no tiene faqs en Supabase.
  const allFAQs: RouteFAQ[] = [
    ...manualFAQs,
    ...getRouteExtraFaqs(route.slug),
    ...ferryFAQ,
    ...buildAutoFAQs(route, originName, destName),
  ];

  // If this route's destination has a curated hub page, link to it so the
  // visitor (and Google) can jump to "every way to reach <destination>".
  const destinationHub = getDestinationByDbName(route.destino);

  // Rutas mas vendidas con contenido editorial propio (antes vivia en posts
  // del blog que canibalizaban estas paginas; ver lib/route-editorial.ts).
  // Cuando existe, sustituye la tabla comparativa generica de abajo.
  const editorial = getRouteEditorial(route.slug);

  // Paradas con nombre propio, fotos y reseñas reales de la ruta (paso 3 del
  // plan SEO, 24-dic-2026). Las tres son `null`/`[]` fuera de las rutas top.
  const waypoints = getRouteWaypoints(route.origen, route.destino);
  const ownReviews = getRouteOwnReviews(route.slug);
  const photos = getRoutePhotos(route.slug);
  const stopPhotos = getRouteStopPhotos(route.slug);
  // Product + AggregateRating solo en las páginas de venta de los pares top:
  // es donde el precio real y la nota 5.0 tienen que salir juntos en el SERP.
  const showProductSchema = basePath === "/private-shuttle" && isTopRoute(route.origen, route.destino);

  // `routes.slug` is nullable; resolve each related route's href once and drop
  // the rows that have none instead of linking to "/routes/null".
  const linkedRelated = related
    .map((r) => ({ route: r, href: routeHref(r) }))
    .filter((r): r is { route: Route; href: string } => r.href !== null);

  return (
    <main className="min-h-screen bg-slate-50 pt-24 pb-16">
      <RouteSchema route={route} basePath={basePath} />
      {showProductSchema ? (
        <RouteProductSchema route={route} basePath={basePath} reviews={ownReviews} photos={photos} />
      ) : null}
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "Routes", url: "/routes" },
          {
            name: `${originName} to ${destName}`,
            url: `${basePath}/${route.slug}`,
          },
        ]}
      />
      <FAQSchema faqs={allFAQs} />
      <div className="max-w-5xl mx-auto px-4">
        <nav className="text-sm text-slate-500 mb-6">
          <Link href="/" className="hover:text-orange-600">Home</Link>
          {" / "}
          <Link href={basePath === "/private-shuttle" ? "/routes" : "/routes"} className="hover:text-orange-600">
            Routes
          </Link>
          {" / "}
          <span className="text-slate-600">{originName} to {destName}</span>
        </nav>

        <section className="mb-12">
          <div className="inline-block px-4 py-1.5 rounded-full bg-orange-50 border border-slate-200 mb-4">
            <span className="text-orange-600 text-sm font-medium tracking-wider">PRIVATE SHUTTLE</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-blue-900 mb-4 leading-tight">
            {originName} <span className="text-orange-600">to</span> {destName}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-slate-600 mb-6">
            {/* Rating badge — 5.0 stars + review count. Puts the trust
                signal in the hero where every visitor sees it, matching
                how competitors lead their route pages. Visible only; the
                machine-readable aggregateRating lives in the site-wide
                LocalBusiness schema (RouteSchema deliberately omits it). */}
            <span className="flex items-center gap-1.5 text-sm">
              <span className="flex items-center gap-0.5" aria-hidden="true">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={15} className="fill-amber-400 text-amber-400" strokeWidth={0} />
                ))}
              </span>
              <span className="font-semibold text-slate-900">
                {siteConfig.business.rating.googleStars.toFixed(1)}
              </span>
              <span className="text-slate-500">
                ({siteConfig.business.rating.googleReviews}+ reviews)
              </span>
            </span>
            {route.duracion ? (
              <span className="flex items-center gap-2 text-sm">
                <Clock size={16} className="text-orange-600" />
                {route.duracion}
              </span>
            ) : null}
            <span className="flex items-center gap-2 text-sm">
              <Users size={16} className="text-orange-600" />
              1-12 passengers
            </span>
            <span className="flex items-center gap-2 text-sm">
              <Car size={16} className="text-orange-600" />
              Door-to-door
            </span>
          </div>
        </section>

        <section className="bg-gradient-to-br from-orange-50 to-amber-500/5 border border-slate-200 rounded-2xl p-6 md:p-8 mb-12">
          <h2 className="text-2xl font-bold text-blue-900 mb-6">
            How much does a private shuttle from {originName} to {destName} cost?
          </h2>
          {/* La reserva, acá mismo. Va ARRIBA de las tarjetas de tramo
              porque contesta el título de la sección con el número que
              al visitante le importa —el de SU grupo, en SU fecha— en
              vez de hacerle buscar su tramo entre cuatro cajas.
              Las tarjetas de abajo quedan como tabla de referencia.

              Hasta el 2026-08-30 esta página no tenía ningún campo de
              reserva: sólo un "Book Now" que mandaba a /book a re-elegir
              el origen y el destino que ya están en el H1. */}
          {ferry ? (
            <div className="mb-5 flex gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4">
              <span className="shrink-0 text-xl leading-none" aria-hidden>⛴️</span>
              <div>
                <p className="text-sm font-bold text-sky-900">
                  This route includes a ferry crossing with a change of driver
                </p>
                <p className="mt-1 text-sm leading-relaxed text-sky-900/80">
                  {ferryNoticeText("en", destName)}
                </p>
              </div>
            </div>
          ) : null}
          <RouteBookingWidget
            origen={route.origen}
            destino={route.destino}
            originName={originName}
            destName={destName}
            prices={{
              precio1a6: route.precio1a6,
              precio7a9: route.precio7a9,
              precio10a12: route.precio10a12,
              precio13a18: route.precio13a18,
            }}
            duracion={route.duracion}
            // Casi siempre es `[]` y el bloque de paradas ni se dibuja.
            stops={getStopsForRoute(route.origen, route.destino)}
          />

          <p className="text-sm text-slate-500 mt-6 mb-3">
            All prices for this route, by group size:
          </p>
          {/* Vehicle/PAX tier cards. Clarity recordings (2026-06-03) showed
              25% of visitors clicking these cards expecting them to be
              interactive — they'd click 'Hyundai Staria', see nothing
              happen, then bounce. Wrapping each tier in a Link to the
              booking flow turns every one of those misclicks into a
              real conversion path. */}
          {/* Each tier card now passes `adults=N` to the booking page so
              the calculator initializes with a passenger count that
              actually matches the tier's price. Before, clicking the
              "6-9 PAX · Toyota Hiace $375" card landed the visitor at
              the calculator with 2 passengers (the default), which
              showed the $330 Staria price — looked like a bait-and-
              switch and confused buyers. The values picked here are
              the lower bound of each tier so the calculator stays in
              the right pricing bracket. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            <Link
              href={`/book?from=${encodeURIComponent(route.origen)}&to=${encodeURIComponent(route.destino)}&adults=2&direct=1`}
              className="bg-white rounded-xl p-4 text-center hover:bg-white/70 hover:ring-2 hover:ring-orange-500/40 transition cursor-pointer"
            >
              <div className="bg-white rounded-lg p-2 mb-3 h-24 flex items-center justify-center">
                <img src="/staria.webp" alt="Hyundai Staria" width={200} height={120} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
              </div>
              <div className="text-xs text-slate-500 mb-1">1-5 PAX · Hyundai Staria</div>
              <div className="text-2xl font-bold text-orange-600"><Price usd={route.precio1a6 ?? 0} /></div>
            </Link>
            {route.precio7a9 ? (
              <Link
                href={`/book?from=${encodeURIComponent(route.origen)}&to=${encodeURIComponent(route.destino)}&adults=6&direct=1`}
                className="bg-white rounded-xl p-4 text-center hover:bg-white/70 hover:ring-2 hover:ring-orange-500/40 transition cursor-pointer"
              >
                <div className="bg-white rounded-lg p-2 mb-3 h-24 flex items-center justify-center">
                  <img src="/hiace.png" alt="Toyota Hiace" width={200} height={120} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
                </div>
                <div className="text-xs text-slate-500 mb-1">6-9 PAX · Toyota Hiace</div>
                <div className="text-2xl font-bold text-orange-600"><Price usd={route.precio7a9 ?? 0} /></div>
              </Link>
            ) : null}
            {route.precio10a12 ? (
              <Link
                href={`/book?from=${encodeURIComponent(route.origen)}&to=${encodeURIComponent(route.destino)}&adults=10&direct=1`}
                className="bg-white rounded-xl p-4 text-center hover:bg-white/70 hover:ring-2 hover:ring-orange-500/40 transition cursor-pointer"
              >
                <div className="bg-white rounded-lg p-2 mb-3 h-24 flex items-center justify-center">
                  <img src="/maxus-v90.webp" alt="Maxus V90" width={200} height={120} loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
                </div>
                <div className="text-xs text-slate-500 mb-1">10-12 PAX · Maxus V90</div>
                <div className="text-2xl font-bold text-orange-600"><Price usd={route.precio10a12 ?? 0} /></div>
              </Link>
            ) : null}
            {route.precio13a18 ? (
              <Link
                href={`/book?from=${encodeURIComponent(route.origen)}&to=${encodeURIComponent(route.destino)}&adults=13&direct=1`}
                className="bg-white rounded-xl p-4 text-center sm:col-span-2 md:col-span-3 hover:bg-white/70 hover:ring-2 hover:ring-orange-500/40 transition cursor-pointer"
              >
                <div className="text-xs text-slate-500 mb-1">13-18 PAX</div>
                <div className="text-2xl font-bold text-orange-600"><Price usd={route.precio13a18 ?? 0} /></div>
              </Link>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 mb-6">Prices in USD per vehicle. All-inclusive: A/C, WiFi, water, door-to-door. Child seats available for a small fee per trip.</p>
          {/* El "Book Now" grande se lo llevó el widget de arriba: acá
              abajo quedan las dos salidas que el widget NO cubre —el
              formulario largo (VIP, paradas extra, dirección exacta,
              sillas de bebé) y WhatsApp— sin competirle en peso visual
              al botón que sí cierra la venta. */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href={`/book?from=${encodeURIComponent(route.origen)}&to=${encodeURIComponent(route.destino)}&direct=1`}
              className="flex-1 border border-orange-300 bg-white hover:bg-orange-50 text-orange-600 font-bold py-3 px-6 rounded-xl text-center transition"
            >
              Customize this trip
            </Link>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-xl text-center transition">
              WhatsApp
            </a>
          </div>
        </section>

        {/* Why-us credibility block right under the price: licensing,
            rating, flight tracking, child seats, fleet, local business.
            Reinforces the buying decision before the visitor scrolls. */}
        <RouteTrust />

        {/* Social proof right after the price — reviews that mention this
            exact route's endpoints when we have them, top general reviews
            otherwise. Highest-impact spot for conversion: the visitor sees
            the price, then real travelers vouching for this trip. */}
        <RouteReviews
          slug={route.slug}
          origen={route.origen}
          destino={route.destino}
          originName={originName}
          destName={destName}
        />

        {/* Transport-options comparison — the H2 is the literal question
            cluster these pages already rank for on Google page 2 ("how to
            get from san jose airport to la fortuna": 850+ impressions in
            GSC, 2026-Q3) but had ZERO content answering. A real <table>
            because Google favors comparison tables for "how to get / best
            way" queries (featured-snippet material). Prices for the non-
            shuttle options are honest country-wide ranges, so the section
            is safe to render on every route. */}
        {editorial ? (
          <RouteEditorialSection
            route={route}
            editorial={editorial}
            originName={originName}
            destName={destName}
          />
        ) : route.precio1a6 ? (
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">
              How to get from {originName} to {destName}
            </h2>
            <p className="text-slate-600 leading-relaxed mb-6">
              There are four main ways to travel from {originName} to {destName}: private
              shuttle, shared shuttle, rental car, or public bus. Here is how they compare
              on price, travel time, and comfort:
            </p>
            <div className="overflow-x-auto mb-6 rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] bg-white text-sm">
                <thead>
                  <tr className="bg-orange-50 text-left text-blue-900">
                    <th scope="col" className="p-4 font-semibold">Option</th>
                    <th scope="col" className="p-4 font-semibold">Price</th>
                    <th scope="col" className="p-4 font-semibold">Travel time</th>
                    <th scope="col" className="p-4 font-semibold">Door-to-door</th>
                    <th scope="col" className="p-4 font-semibold">Best for</th>
                  </tr>
                </thead>
                <tbody className="text-slate-600">
                  <tr className="border-t border-slate-200 bg-orange-50/40">
                    <td className="p-4 font-semibold text-slate-900">Private shuttle</td>
                    <td className="p-4">From ${route.precio1a6} per vehicle (1-5 people)</td>
                    <td className="p-4">{route.duracion ? `About ${route.duracion} — just your group, with free quick stops (bathroom, snacks, groceries)` : "Just your group, with free quick stops (bathroom, snacks, groceries)"}</td>
                    <td className="p-4">Yes — any address</td>
                    <td className="p-4">Families, groups, airport arrivals</td>
                  </tr>
                  <tr className="border-t border-slate-200">
                    <td className="p-4 font-semibold text-slate-900">Shared shuttle</td>
                    <td className="p-4">$55–$99 per person</td>
                    <td className="p-4">Longer — fixed schedule, multiple hotel stops</td>
                    <td className="p-4">Hotel-to-hotel only</td>
                    <td className="p-4">Solo travelers on a tight budget</td>
                  </tr>
                  <tr className="border-t border-slate-200">
                    <td className="p-4 font-semibold text-slate-900">Rental car</td>
                    <td className="p-4">$60–$120+ per day + mandatory insurance</td>
                    <td className="p-4">Similar drive, but you navigate yourself</td>
                    <td className="p-4">Yes — you drive</td>
                    <td className="p-4">Long stays with many day trips</td>
                  </tr>
                  <tr className="border-t border-slate-200">
                    <td className="p-4 font-semibold text-slate-900">Public bus</td>
                    <td className="p-4">$5–$15 per person</td>
                    <td className="p-4">Much longer — transfers and waiting between buses</td>
                    <td className="p-4">No — terminal to terminal</td>
                    <td className="p-4">Backpackers with light luggage</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-slate-600 leading-relaxed">
              For 3 or more travelers, a private shuttle usually works out to about the
              same per person as a shared shuttle: from ${route.precio1a6} per vehicle, a
              group of 4 pays roughly ${Math.ceil(route.precio1a6 / 4)} per person — with
              door-to-door pickup, your own departure time, and free quick stops for
              bathroom breaks, snacks or groceries whenever you need them.
            </p>
          </section>
        ) : null}

        {/* Paradas reales en el camino + fotos de la ruta. En las rutas con
            paradas propias sustituyen la lista pelada de points_of_interest. */}
        {waypoints ? (
          <RouteWaypoints
            data={waypoints}
            originName={originName}
            destName={destName}
            duracion={route.duracion}
            photos={stopPhotos}
          />
        ) : null}
        <RoutePhotos photos={photos} originName={originName} destName={destName} />

        {route.journey_description ? (
          <section className="mb-10">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">
              How is the drive from {originName} to {destName}?
            </h2>
            <p className="text-slate-600 leading-relaxed">{route.journey_description}</p>
          </section>
        ) : null}

        {points.length > 0 && !waypoints ? (
          <section className="mb-10">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">
              What can you see between {originName} and {destName}?
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {points.map((p, i) => (
                <div key={i} className="flex items-start gap-2 text-slate-600">
                  <MapPin size={18} className="text-orange-600 mt-0.5 flex-shrink-0" />
                  <span>{p}</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {route.road_type ? (
          <section className="mb-10">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">
              How are the road conditions from {originName} to {destName}?
            </h2>
            <p className="text-slate-600 leading-relaxed">{route.road_type}</p>
          </section>
        ) : null}

        {route.traveler_tip ? (
          <section className="mb-10 bg-orange-50 border-l-4 border-orange-600 rounded-r-xl p-6">
            <h3 className="text-lg font-bold text-orange-600 mb-2">Traveler Tip</h3>
            <p className="text-slate-600 leading-relaxed">{route.traveler_tip}</p>
          </section>
        ) : null}

        {route.family_info ? (
          <section className="mb-10">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">
              Is the shuttle from {originName} to {destName} family-friendly?
            </h2>
            <p className="text-slate-600 leading-relaxed">{route.family_info}</p>
          </section>
        ) : null}

        {route.budget_tip ? (
          <section className="mb-10">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">Budget breakdown</h2>
            <p className="text-slate-600 leading-relaxed">{route.budget_tip}</p>
          </section>
        ) : null}

        {route.google_maps_note ? (
          <section className="mb-10 bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-lg font-bold text-blue-900 mb-2">About travel times</h3>
            <p className="text-slate-600 text-sm leading-relaxed">{route.google_maps_note}</p>
          </section>
        ) : null}

        {route.late_night_info ? (
          <section className="mb-10">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">
              Is the shuttle from {originName} to {destName} available 24/7?
            </h2>
            <p className="text-slate-600 leading-relaxed">{route.late_night_info}</p>
          </section>
        ) : null}

        {route.local_recommendation ? (
          <section className="mb-10 bg-orange-50 border-l-4 border-orange-600 rounded-r-xl p-6">
            <h3 className="text-lg font-bold text-orange-600 mb-2">Local insider tip</h3>
            <p className="text-slate-600 leading-relaxed">{route.local_recommendation}</p>
          </section>
        ) : null}

        {/* FAQ section — visible Q&As (manual + auto). Native <details> so
            every answer is in SSR HTML, indexable by Google, and works
            without JS. */}
        <section className="mb-12" aria-labelledby="route-faq-heading">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-orange-50 border border-slate-200 flex items-center justify-center">
              <HelpCircle size={20} className="text-orange-600" />
            </div>
            <h2 id="route-faq-heading" className="text-2xl font-bold text-blue-900">
              Frequently asked about {originName} → {destName}
            </h2>
          </div>
          <div className="space-y-3">
            {allFAQs.map((faq, i) => (
              <details
                key={i}
                // First Q&A opens by default so the page lands with visible
                // content; the rest stay collapsed but in the DOM.
                open={i === 0}
                className="group bg-white shadow-sm border border-slate-200 hover:border-slate-300 rounded-2xl overflow-hidden transition-colors open:border-orange-300"
              >
                <summary className="cursor-pointer list-none flex items-center justify-between gap-4 p-5 text-slate-900 font-semibold group-open:text-orange-600 [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-orange-600 transition-transform duration-300 group-open:rotate-45 text-xl leading-none"
                  >
                    +
                  </span>
                </summary>
                <div className="px-5 pb-5 text-slate-600 leading-relaxed">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* Hotels at destination — cross-cluster internal linking from
            the route topical cluster into the hotel topical cluster.
            Helps Google understand the topical relationship + gives the
            booker a logical next click (where to stay). */}
        {destinationHotels.length > 0 ? (
          <section className="mb-12" aria-labelledby="dest-hotels-heading">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-orange-50 border border-slate-200 flex items-center justify-center">
                <Building2 size={20} className="text-orange-600" />
              </div>
              <h2 id="dest-hotels-heading" className="text-2xl font-bold text-blue-900">
                Top hotels in {destName}
              </h2>
            </div>
            <p className="text-slate-500 text-sm mb-6">
              We pick up at any of these properties. Click for shuttle pricing from {destName} to anywhere in Costa Rica.
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              {destinationHotels.map((h) => (
                <Link
                  key={h.id}
                  href={`/hotels/${h.slug}`}
                  className="group flex items-center justify-between bg-white border border-slate-200 hover:border-orange-300 rounded-xl p-5 transition"
                >
                  <div className="min-w-0 pr-4 flex-1">
                    <div className="text-slate-900 font-semibold mb-1 truncate">
                      {h.name}
                    </div>
                    <div className="text-xs text-slate-500">{h.city}</div>
                  </div>
                  <ArrowRight
                    size={16}
                    className="text-orange-600 shrink-0 group-hover:translate-x-1 transition-transform"
                  />
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {destinationHub ? (
          <section className="mb-12">
            <Link
              href={`/shuttle-to/${destinationHub.slug}`}
              className="group flex items-center justify-between bg-gradient-to-br from-orange-50 to-amber-500/5 border border-slate-200 hover:border-orange-300 rounded-2xl p-6 transition"
            >
              <div className="pr-4">
                <div className="text-blue-900 font-bold text-lg mb-1">
                  See every shuttle to {destName}
                </div>
                <div className="text-sm text-slate-500">
                  Compare all routes and prices into {destName} on one page.
                </div>
              </div>
              <ArrowRight
                size={20}
                className="text-orange-600 shrink-0 group-hover:translate-x-1 transition-transform"
              />
            </Link>
          </section>
        ) : null}

        {linkedRelated.length > 0 ? (
          <section className="mb-12">
            {/* El título decía "Other routes from <origen>" y la tarjeta mostraba
                solo el destino, porque antes el bloque traía únicamente rutas
                con el mismo origen. Ahora trae la vuelta de este mismo viaje y
                las que más se venden, así que ninguna de las dos cosas seguía
                siendo cierta: en sjo-to-la-fortuna las tarjetas habrían dicho
                "San Jose Airport" y "La Fortuna" sueltos, sin decir de dónde a
                dónde. Va el par completo. */}
            <h2 className="text-2xl font-bold text-blue-900 mb-6">Popular routes</h2>
            <div className="grid md:grid-cols-2 gap-4">
              {linkedRelated.map(({ route: r, href }) => (
                <Link
                  key={r.id}
                  href={href}
                  className="group flex items-center justify-between bg-white border border-slate-200 hover:border-orange-300 rounded-xl p-5 transition"
                >
                  <div>
                    <div className="text-xs text-orange-600 mb-1">{r.duracion}</div>
                    <div className="text-slate-900 font-medium">
                      {displayLocation(r.origen)} <span className="text-slate-500">→</span> {displayLocation(r.destino)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-orange-600 font-bold"><Price usd={r.precio1a6 ?? 0} /></div>
                    <ArrowRight size={16} className="text-slate-500 ml-auto mt-1 group-hover:text-orange-600 transition" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {/* Internal blog linking: surfaces 2-3 articles relevant to this
            route (exact pair match wins, falls back to destination/origin
            keywords and finally to general guides). Sends researchers
            deeper into the site, lifts time-on-page, and gives Google
            more topical context for ranking the route page. */}
        <RelatedArticles posts={relatedArticles} heading="Plan your trip" />

        <section className="bg-gradient-to-br from-orange-100 to-orange-50 border border-orange-300 rounded-2xl p-8 text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-blue-900 mb-3">Ready to book?</h2>
          <p className="text-slate-600 mb-6">Get your private shuttle from {originName} to {destName} starting at ${route.precio1a6} USD</p>
          <Link
            href={`/book?from=${encodeURIComponent(route.origen)}&to=${encodeURIComponent(route.destino)}&direct=1`}
            className="inline-block bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 px-8 rounded-xl transition"
          >
            Book Now
          </Link>
        </section>
      </div>
    </main>
  );
}
