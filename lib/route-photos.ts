// lib/route-photos.ts
//
// Fotos REALES por ruta para la sección "Photos from this route" de la
// página de ruta (components/RoutePhotos.tsx) y para la imagen del schema
// Product. Mientras una ruta tenga la lista vacía la sección no se dibuja.
//
// Cómo subir fotos (Diego, 24-dic-2026):
//   1. Guardar los archivos en public/routes/shared/ (si sirven para varias
//      rutas) o public/routes/<slug>/ (si son de una sola), en WebP de
//      1600 px de lado mayor y menos de 300 KB (sharp: quality 70-78).
//      next/image las vuelve a comprimir en AVIF al servirlas.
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

// Fotos propias del perfil de Google Business (subidas por el negocio),
// descargadas el 24-dic-2026 y convertidas a WebP en public/routes/shared/.
// Solo las que no muestran caras de clientes; las demás (gmb-01, 06-12,
// 14-16, 18, 20, 22-25, 27-32) necesitan el OK de Diego antes de publicarse.
// Originales en docs/seo/fotos-gmb/ del checkout principal.
const GMB: Record<string, RoutePhoto> = {
  "13": {
    src: "/routes/shared/gmb-13-beach-sunset-palms.webp",
    alt: "Sunset over a Pacific beach in Costa Rica framed by palm fronds",
    caption: "Sunset on the Pacific, the reward at the end of a beach transfer.",
    width: 960,
    height: 676,
  },
  "17": {
    src: "/routes/shared/gmb-17-staria-front-arenal-volcano.webp",
    alt: "Front view of a white Hyundai Staria private shuttle with the cone of Arenal Volcano behind",
    caption: "Arenal Volcano on a clear morning, the view that greets you at the end of the drive.",
    width: 1200,
    height: 1600,
  },
  "19": {
    src: "/routes/shared/gmb-19-red-eyed-tree-frog.webp",
    alt: "Red-eyed tree frog on a leaf, photographed at night in Costa Rica",
    caption: "Red-eyed tree frog, one of the animals drivers point out on wildlife stops.",
    width: 900,
    height: 1600,
  },
  "26": {
    src: "/routes/shared/gmb-26-staria-grey-side.webp",
    alt: "Grey Hyundai Staria private shuttle parked under tropical trees",
    caption: "Hyundai Staria: air-conditioned, 1-5 passengers with luggage.",
    width: 900,
    height: 1200,
  },
  "33": {
    src: "/routes/shared/gmb-33-arenal-volcano-landscape.webp",
    alt: "Arenal Volcano rising over green pastures near La Fortuna, with the side of a white shuttle van in the foreground",
    caption: "Arenal Volcano from the plains outside La Fortuna.",
    width: 1408,
    height: 1056,
  },
  "02": {
    src: "/routes/shared/gmb-02-staria-arenal-volcano.webp",
    alt: "White Hyundai Staria private shuttle parked in a hotel garden with Arenal Volcano behind it",
    caption: "One of our Hyundai Starias at a La Fortuna hotel, Arenal Volcano in the background.",
    width: 960,
    height: 723,
  },
  "03": {
    src: "/routes/shared/gmb-03-staria-waterside-viewpoint.webp",
    alt: "White Hyundai Staria private shuttle at a viewpoint with Arenal Volcano in the distance",
    caption: "A quick photo stop at a viewpoint facing Arenal Volcano.",
    width: 1600,
    height: 1200,
  },
  "04": {
    src: "/routes/shared/gmb-04-pacific-coast-clouds.webp",
    alt: "Pacific coast of Costa Rica seen from a hillside, turquoise bay and cumulus clouds",
    caption: "The central Pacific coast comes into view on the way to the beach.",
    width: 1600,
    height: 1200,
  },
  "05": {
    src: "/routes/shared/gmb-05-van-airport-pickup.webp",
    alt: "White Hyundai Staria private shuttle outside the terminal of Liberia Daniel Oduber International Airport (LIR)",
    caption: "Pickup at Liberia airport (LIR): your driver waits at arrivals with a name sign.",
    width: 1600,
    height: 721,
  },
};

export const ROUTE_PHOTOS: Record<string, RoutePhoto[]> = {
  "sjo-to-la-fortuna": [GMB["02"], GMB["03"], GMB["33"], GMB["26"]],
  "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport": [GMB["04"], GMB["13"], GMB["26"]],
  "lir-to-la-fortuna": [GMB["05"], GMB["17"], GMB["33"], GMB["02"]],
  "la-fortuna-to-manuel-antonio": [GMB["03"], GMB["04"], GMB["13"], GMB["19"]],
  "sjo-to-manuel-antonio": [GMB["04"], GMB["13"], GMB["26"], GMB["19"]],
  "la-fortuna-to-sjo": [GMB["17"], GMB["33"], GMB["26"]],
  "la-fortuna-to-tamarindo": [GMB["17"], GMB["13"], GMB["03"]],
  "la-fortuna-to-conchal": [GMB["02"], GMB["13"], GMB["26"]],
  "la-fortuna-to-papagayo": [GMB["33"], GMB["13"], GMB["17"]],
};

export function getRoutePhotos(slug: string | null | undefined): RoutePhoto[] {
  if (!slug) return [];
  return ROUTE_PHOTOS[slug] ?? [];
}
