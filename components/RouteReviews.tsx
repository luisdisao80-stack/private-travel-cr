import { Star, Quote } from "lucide-react";
import { getRouteReviews } from "@/lib/reviews-data";
import { getGoogleReviews } from "@/lib/google-reviews";
import { getRouteOwnReviews, formatReviewDate } from "@/lib/route-reviews";
import { siteConfig } from "@/lib/site-config";

/**
 * Route-page social proof.
 *
 * Three tiers, in order:
 *   1. Real reviews of THIS route that Diego pasted into lib/route-reviews.ts
 *      (heading "What travelers say about <origin> → <destination>").
 *   2. Otherwise, curated/live reviews that mention this route's endpoints
 *      (via getRouteReviews) under the same heading.
 *   3. Otherwise, the strongest general reviews under a neutral heading, so
 *      every route page still carries real social proof next to the price.
 *
 * NOTE: no Review/AggregateRating JSON-LD here. The site-wide LocalBusiness
 * schema carries the 5.0 aggregate, and the top routes also get a Product
 * schema (RouteProductSchema) that embeds the route's own reviews when they
 * exist — one machine-readable copy per page, not two.
 */
export default async function RouteReviews({
  slug,
  origen,
  destino,
  originName,
  destName,
}: {
  /** routes.slug — looks up the route's own real reviews first. */
  slug?: string | null;
  /** Raw DB names — matched against each review's `places` tags. */
  origen: string;
  destino: string;
  /** Friendly display names for the heading. */
  originName: string;
  destName: string;
}) {
  const own = getRouteOwnReviews(slug);

  let cards: { id: string; rating: number; title?: string; body: string; author: string; meta: string }[];
  let routeSpecific: boolean;

  if (own.length > 0) {
    cards = own.map((r, i) => ({
      id: `${slug}-own-${i}`,
      rating: r.rating ?? 5,
      body: r.text,
      author: r.author,
      meta: [r.location, r.source === "google" ? "Google" : "TripAdvisor", formatReviewDate(r.date)]
        .filter(Boolean)
        .join(" · "),
    }));
    routeSpecific = true;
  } else {
    // Live Google reviews (daily ISR) get folded into the candidate pool and
    // auto-tagged by the places their text mentions, so real Google voices
    // surface on the exact routes they talk about.
    const google = await getGoogleReviews();
    const picked = getRouteReviews(origen, destino, google.reviews);
    cards = picked.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      author: r.author,
      meta: `${r.location} · ${r.source === "google" ? "Google" : "TripAdvisor"} · ${r.date}`,
    }));
    routeSpecific = picked.routeSpecific;
  }
  if (cards.length === 0) return null;

  return (
    <section className="mb-12" aria-labelledby="route-reviews-heading">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-slate-200 flex items-center justify-center">
          <Star size={20} className="fill-amber-400 text-amber-400" strokeWidth={0} />
        </div>
        <h2 id="route-reviews-heading" className="text-2xl font-bold text-blue-900">
          {routeSpecific
            ? `What travelers say about ${originName} → ${destName}`
            : "What our travelers say"}
        </h2>
      </div>
      <p className="text-slate-500 text-sm mb-6">
        Rated {siteConfig.business.rating.googleStars.toFixed(1)} stars across {siteConfig.business.rating.googleReviews}+ Google and TripAdvisor reviews.
      </p>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((r) => (
          <article
            key={r.id}
            className="flex flex-col rounded-2xl bg-white shadow-sm border border-slate-200 p-6"
          >
            <Quote size={22} className="text-orange-600/60 mb-3" />
            <div className="flex items-center gap-0.5 mb-3">
              {[...Array(r.rating)].map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" strokeWidth={0} />
              ))}
            </div>
            {r.title ? (
              <h3 className="text-base font-bold text-blue-900 mb-2 leading-snug">{r.title}</h3>
            ) : null}
            <p className="text-slate-600 text-sm leading-relaxed mb-4">{r.body}</p>
            <div className="mt-auto pt-3 border-t border-slate-200">
              <p className="text-sm font-semibold text-slate-900">{r.author}</p>
              <p className="text-xs text-slate-500">{r.meta}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
