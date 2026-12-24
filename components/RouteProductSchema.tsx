import { siteConfig } from "@/lib/site-config";
import type { Route } from "@/lib/types";
import type { RouteReview } from "@/lib/route-reviews";
import type { RoutePhoto } from "@/lib/route-photos";
import { displayLocation } from "@/lib/locations";

type Props = {
  route: Route;
  basePath: "/routes" | "/private-shuttle";
  /** Reseñas reales de ESTA ruta (lib/route-reviews.ts). Vacío = sin `review`. */
  reviews: RouteReview[];
  /** Fotos reales de la ruta; la primera es la imagen principal. */
  photos: RoutePhoto[];
};

/**
 * JSON-LD Product + AggregateOffer + AggregateRating para las rutas top.
 *
 * RouteSchema emite un TaxiService, que Google NO acepta como padre de
 * AggregateRating (Search Console lo marcaba como "Invalid object type").
 * Product sí está en la lista de tipos admitidos para el fragmento de
 * valoraciones, así que el precio real de la tabla `routes` y la nota 5.0
 * con las 326+ reseñas de Google (siteConfig) viajan juntos en el mismo objeto.
 *
 * El rating agregado es el del negocio (siteConfig.business.rating), igual
 * que en el LocalBusiness del sitio; cuando Diego pegue reseñas reales de la
 * ruta en lib/route-reviews.ts salen además como `review` individuales.
 *
 * Sólo se renderiza en las páginas /private-shuttle/ de los pares top
 * (ver RouteDetail), no en las 600 rutas de cola larga.
 */
export default function RouteProductSchema({ route, basePath, reviews, photos }: Props) {
  const pageUrl = `${siteConfig.siteUrl}${basePath}/${route.slug}`;
  const originName = displayLocation(route.origen);
  const destName = displayLocation(route.destino);

  const tiers = [route.precio1a6, route.precio7a9, route.precio10a12, route.precio13a18].filter(
    (p): p is number => typeof p === "number" && p > 0
  );
  if (tiers.length === 0) return null;
  const low = Math.min(...tiers);
  const high = Math.max(...tiers);

  const images = photos.length
    ? photos.map((p) => `${siteConfig.siteUrl}${p.src}`)
    : [siteConfig.ogImage];

  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${pageUrl}#product`,
    name: `Private shuttle from ${originName} to ${destName}`,
    description:
      route.journey_description ||
      `Private door-to-door shuttle from ${originName} to ${destName}, Costa Rica. Bilingual driver, modern private vehicle, flight tracking, fixed price per vehicle.`,
    image: images,
    sku: route.slug,
    url: pageUrl,
    brand: { "@type": "Brand", name: siteConfig.name },
    category: "Private transfers Costa Rica",
    offers: {
      "@type": "AggregateOffer",
      url: pageUrl,
      priceCurrency: "USD",
      lowPrice: low.toFixed(2),
      highPrice: high.toFixed(2),
      offerCount: tiers.length,
      availability: "https://schema.org/InStock",
      seller: { "@type": "LocalBusiness", "@id": `${siteConfig.siteUrl}/#business`, name: siteConfig.name },
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: siteConfig.business.rating.googleStars,
      reviewCount: siteConfig.business.rating.googleReviews,
      bestRating: 5,
      worstRating: 1,
    },
    ...(reviews.length
      ? {
          review: reviews.map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.author },
            datePublished: r.date,
            reviewBody: r.text,
            reviewRating: { "@type": "Rating", ratingValue: r.rating ?? 5, bestRating: 5, worstRating: 1 },
            publisher: { "@type": "Organization", name: r.source === "google" ? "Google" : "TripAdvisor" },
          })),
        }
      : {}),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
