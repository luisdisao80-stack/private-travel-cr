// lib/route-photos.ts
//
// Fotos REALES por ruta para la sección "Photos from this route" de la
// página de ruta (components/RoutePhotos.tsx) y para la imagen del schema
// Product. Mientras una ruta tenga la lista vacía la sección no se dibuja.
//
// Cómo subir fotos (Diego, 24-dic-2026):
//   1. Guardar los archivos en public/routes/<slug>/ con nombres cortos:
//        public/routes/sjo-to-la-fortuna/01-sarchi.jpg
//        public/routes/sjo-to-la-fortuna/02-zarcero.jpg
//      JPG, 1600 px de ancho más o menos, idealmente menos de 300 KB cada
//      una (next/image las comprime igual, pero el repo no engorda).
//   2. Agregar una entrada por foto en la lista del slug, con `alt`
//      descriptivo (lo lee Google Imágenes) y una leyenda corta que diga
//      dónde es y, si aplica, en qué parte del viaje.
//   3. Las fotos van en el orden del viaje. La primera es la que usa el
//      schema Product, así que mejor que sea la más representativa.

export type RoutePhoto = {
  /** Ruta pública, empezando por /routes/<slug>/ */
  src: string;
  /** Texto alternativo descriptivo. */
  alt: string;
  /** Leyenda visible, opcional. */
  caption?: string;
  /** Tamaño real del archivo en píxeles, para que next/image no haga layout shift. */
  width: number;
  height: number;
};

export const ROUTE_PHOTOS: Record<string, RoutePhoto[]> = {
  "sjo-to-la-fortuna": [],
  "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport": [],
  "lir-to-la-fortuna": [],
  "la-fortuna-to-manuel-antonio": [],
  "sjo-to-manuel-antonio": [],
  "la-fortuna-to-sjo": [],
  "la-fortuna-to-tamarindo": [],
  "la-fortuna-to-conchal": [],
  "la-fortuna-to-papagayo": [],
};

export function getRoutePhotos(slug: string | null | undefined): RoutePhoto[] {
  if (!slug) return [];
  return ROUTE_PHOTOS[slug] ?? [];
}
