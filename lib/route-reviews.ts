// lib/route-reviews.ts
//
// Reseñas REALES de Google por ruta, para el bloque "What travelers say about
// <origen> → <destino>" y para el schema Product de la página.
//
// Regla (Diego, 24-dic-2026): acá no se inventa ninguna reseña. Diego pasa el
// texto tal cual está en Google (nombre del autor como aparece, mes y año,
// y el texto completo o el fragmento que habla de esta ruta) y se pega en la
// lista del slug correspondiente. Mientras una ruta tenga la lista vacía, la
// página sigue mostrando las reseñas generales de lib/reviews-data.ts, como
// hasta ahora, y el schema Product sale sin `review` (sólo con el rating
// agregado del negocio).
//
// Cómo agregar una:
//   "sjo-to-la-fortuna": [
//     {
//       author: "Jane D.",            // como aparece en Google
//       location: "Austin, TX",       // opcional, si lo dice la reseña
//       date: "2026-11",              // año-mes de la reseña en Google
//       text: "…texto exacto…",
//       source: "google",
//     },
//   ],

export type RouteReview = {
  author: string;
  location?: string;
  /** "YYYY-MM" como aparece en Google. */
  date: string;
  text: string;
  source: "google" | "tripadvisor";
  /** Siempre 5 salvo que Diego diga otra cosa: sólo publicamos 5 estrellas. */
  rating?: 5;
};

export const ROUTE_REVIEWS: Record<string, RouteReview[]> = {
  // 1. SJO → La Fortuna
  "sjo-to-la-fortuna": [],
  // 2. Manuel Antonio → SJO
  "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport": [],
  // 3. LIR → La Fortuna
  "lir-to-la-fortuna": [],
  // 4. La Fortuna → Manuel Antonio
  "la-fortuna-to-manuel-antonio": [],
  // 5. SJO → Manuel Antonio
  "sjo-to-manuel-antonio": [],
  // 6. La Fortuna → SJO
  "la-fortuna-to-sjo": [],
  // 7. La Fortuna → Tamarindo
  "la-fortuna-to-tamarindo": [],
  // 8. La Fortuna → Conchal
  "la-fortuna-to-conchal": [],
  // 9. La Fortuna → Papagayo
  "la-fortuna-to-papagayo": [],
};

export function getRouteOwnReviews(slug: string | null | undefined): RouteReview[] {
  if (!slug) return [];
  return ROUTE_REVIEWS[slug] ?? [];
}

/** "2026-11" → "Nov 2026" para la tarjeta. */
export function formatReviewDate(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = Number(m[2]) - 1;
  return months[idx] ? `${months[idx]} ${m[1]}` : ym;
}
