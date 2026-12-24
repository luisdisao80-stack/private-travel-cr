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
// Diego autorizó el 24-dic-2026 usar todas, incluidas las que muestran caras
// de clientes. El alt text describe solo lo que se ve y nunca lleva nombres.
// Fuera: gmb-08 (mirador de Monteverde, no es de estas rutas) y gmb-21 (logo).
// Originales en docs/seo/fotos-gmb/ del checkout principal.
const GMB: Record<string, RoutePhoto> = {
  "01": {
    src: "/routes/shared/gmb-01-group-van-hotel-porch.webp",
    alt: "Four travelers standing beside a white Hyundai Staria under the entrance roof of a tropical hotel",
    caption: "Door-to-door: we pick up and drop off right at the hotel entrance.",
    width: 1050,
    height: 1400,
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
  "06": {
    src: "/routes/shared/gmb-06-driver-guest-van.webp",
    alt: "Driver and guest standing in front of a white Toyota Hiace van at a hotel entrance at night",
    caption: "Toyota Hiace for groups of 6 to 9, here on an evening pickup.",
    width: 1050,
    height: 1400,
  },
  "07": {
    src: "/routes/shared/gmb-07-guests-coffee-stop.webp",
    alt: "Four travelers seated at a table on a wooden deck during a coffee stop",
    caption: "A coffee stop halfway: quick breaks like this are included.",
    width: 1200,
    height: 900,
  },
  "09": {
    src: "/routes/shared/gmb-09-welcome-sign-inside-van.webp",
    alt: "Three travelers seated inside the shuttle holding the Private Travel CR welcome sign",
    caption: "The welcome sign your driver holds at arrivals, now inside the van.",
    width: 1050,
    height: 1400,
  },
  "10": {
    src: "/routes/shared/gmb-10-group-beside-van.webp",
    alt: "Three travelers beside a white Hyundai Staria in the parking area of a wooden lodge",
    caption: "Drop-off at a lodge: luggage handled, no transfers in between.",
    width: 1200,
    height: 900,
  },
  "11": {
    src: "/routes/shared/gmb-11-group-hotel-lobby.webp",
    alt: "Group of nine travelers posing with a welcome sign in an open-air hotel lobby",
    caption: "A large group met at their hotel for a multi-vehicle transfer.",
    width: 1280,
    height: 963,
  },
  "12": {
    src: "/routes/shared/gmb-12-guest-selfie-van.webp",
    alt: "Driver taking a selfie with a couple in front of a white shuttle van",
    caption: "Driver and guests before setting off.",
    width: 1400,
    height: 1050,
  },
  "13": {
    src: "/routes/shared/gmb-13-beach-sunset-palms.webp",
    alt: "Sunset over a Pacific beach in Costa Rica framed by palm fronds",
    caption: "Sunset on the Pacific, the reward at the end of a beach transfer.",
    width: 960,
    height: 676,
  },
  "14": {
    src: "/routes/shared/gmb-14-hanging-bridge-selfie.webp",
    alt: "Four travelers under the entrance arch of Arenal Hanging Bridges Park near La Fortuna",
    caption: "Arenal Hanging Bridges, a favorite add-on near La Fortuna.",
    width: 1400,
    height: 1050,
  },
  "15": {
    src: "/routes/shared/gmb-15-couple-selfie-van-logo.webp",
    alt: "Driver taking a selfie with three travelers beside a white van with the Private Travel CR logo",
    caption: "Driver and guests beside the van.",
    width: 1400,
    height: 1050,
  },
  "16": {
    src: "/routes/shared/gmb-16-family-van-parking.webp",
    alt: "Family of five standing in front of a white Hyundai Staria in a parking lot",
    caption: "Family pickup: child seats and boosters available on request.",
    width: 1400,
    height: 1050,
  },
  "17": {
    src: "/routes/shared/gmb-17-staria-front-arenal-volcano.webp",
    alt: "Front view of a white Hyundai Staria private shuttle with the cone of Arenal Volcano behind",
    caption: "Arenal Volcano on a clear morning, the view that greets you at the end of the drive.",
    width: 1200,
    height: 1600,
  },
  "18": {
    src: "/routes/shared/gmb-18-group-waterfall-trail.webp",
    alt: "Travelers on a wooden walkway above a turquoise river and waterfall in the rainforest",
    caption: "A waterfall trail stop with turquoise water.",
    width: 900,
    height: 1200,
  },
  "19": {
    src: "/routes/shared/gmb-19-red-eyed-tree-frog.webp",
    alt: "Red-eyed tree frog on a leaf, photographed at night in Costa Rica",
    caption: "Red-eyed tree frog, one of the animals drivers point out on wildlife stops.",
    width: 900,
    height: 1600,
  },
  "20": {
    src: "/routes/shared/gmb-20-group-jungle-creek.webp",
    alt: "Four travelers on a rainforest trail beside a creek",
    caption: "A short rainforest walk during a longer stop.",
    width: 900,
    height: 1200,
  },
  "22": {
    src: "/routes/shared/gmb-22-couple-with-van.webp",
    alt: "Couple standing beside a white Hyundai Staria with the TURISMO sign in a parking area",
    caption: "Tourist-licensed vehicle (TURISMO plate), as required by Costa Rica's ICT.",
    width: 1400,
    height: 1050,
  },
  "23": {
    src: "/routes/shared/gmb-23-driver-guest-selfie.webp",
    alt: "Group selfie of six travelers with their driver beside a white van at a hotel",
    caption: "Group of six at pickup time.",
    width: 1400,
    height: 1050,
  },
  "24": {
    src: "/routes/shared/gmb-24-waterfall-stop-selfie.webp",
    alt: "Selfie of three people in front of a tall waterfall in the mountains",
    caption: "A waterfall stop on the way.",
    width: 1400,
    height: 1050,
  },
  "25": {
    src: "/routes/shared/gmb-25-guest-driver-van-hotel.webp",
    alt: "Three travelers standing beside a white van under a hotel entrance roof",
    caption: "Pickup at the hotel entrance.",
    width: 960,
    height: 720,
  },
  "26": {
    src: "/routes/shared/gmb-26-staria-grey-side.webp",
    alt: "Grey Hyundai Staria private shuttle parked under tropical trees",
    caption: "Hyundai Staria: air-conditioned, 1-5 passengers with luggage.",
    width: 900,
    height: 1200,
  },
  "27": {
    src: "/routes/shared/gmb-27-wildlife-stop-telescope.webp",
    alt: "Driver showing a traveler a photo on his phone at a wildlife stop in the forest",
    caption: "Drivers point out sloths, toucans and monkeys on wildlife stops.",
    width: 1050,
    height: 1400,
  },
  "28": {
    src: "/routes/shared/gmb-28-guest-guide-stop.webp",
    alt: "Driver in a red jacket holding up a leaf to show a traveler something on it",
    caption: "Small wildlife on a leaf, spotted during a quick stop.",
    width: 1050,
    height: 1400,
  },
  "29": {
    src: "/routes/shared/gmb-29-large-group-van-airport.webp",
    alt: "Group of twelve travelers with a white Toyota minibus outside Liberia Daniel Oduber International Airport",
    caption: "A large group met at Liberia airport (LIR) with a minibus.",
    width: 1280,
    height: 960,
  },
  "30": {
    src: "/routes/shared/gmb-30-rio-celeste-stop-selfie.webp",
    alt: "Selfie of three travelers at the Río Celeste viewpoint with the turquoise pool behind",
    caption: "Río Celeste, the turquoise river, a popular extra stop between Arenal and Guanacaste.",
    width: 1400,
    height: 1050,
  },
  "31": {
    src: "/routes/shared/gmb-31-family-van-hotel-porch.webp",
    alt: "Family of four with a white Hyundai Staria under the roof of a hotel entrance with palm trees",
    caption: "Family drop-off at a beach hotel.",
    width: 1400,
    height: 1050,
  },
  "32": {
    src: "/routes/shared/gmb-32-family-van-hotel.webp",
    alt: "Family of five standing beside a white Hyundai Staria in a parking area surrounded by forest",
    caption: "Family of five, luggage loaded, ready to go.",
    width: 1400,
    height: 1050,
  },
  "33": {
    src: "/routes/shared/gmb-33-arenal-volcano-landscape.webp",
    alt: "Arenal Volcano rising over green pastures near La Fortuna, with the side of a white shuttle van in the foreground",
    caption: "Arenal Volcano from the plains outside La Fortuna.",
    width: 1408,
    height: 1056,
  },
};

// Galería "Photos from the drive" (la primera foto es la del schema Product).
export const ROUTE_PHOTOS: Record<string, RoutePhoto[]> = {
  "sjo-to-la-fortuna": [GMB["02"], GMB["03"], GMB["33"], GMB["09"], GMB["16"], GMB["12"], GMB["01"], GMB["26"]],
  "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport": [GMB["04"], GMB["13"], GMB["23"], GMB["25"], GMB["22"], GMB["26"]],
  "lir-to-la-fortuna": [GMB["05"], GMB["17"], GMB["33"], GMB["29"], GMB["09"], GMB["10"], GMB["02"]],
  "la-fortuna-to-manuel-antonio": [GMB["03"], GMB["04"], GMB["13"], GMB["31"], GMB["15"], GMB["19"]],
  "sjo-to-manuel-antonio": [GMB["04"], GMB["13"], GMB["09"], GMB["22"], GMB["32"], GMB["26"], GMB["19"]],
  "la-fortuna-to-sjo": [GMB["17"], GMB["33"], GMB["01"], GMB["14"], GMB["11"], GMB["26"]],
  "la-fortuna-to-tamarindo": [GMB["17"], GMB["13"], GMB["03"], GMB["10"], GMB["12"]],
  "la-fortuna-to-conchal": [GMB["02"], GMB["13"], GMB["31"], GMB["06"], GMB["26"]],
  "la-fortuna-to-papagayo": [GMB["33"], GMB["13"], GMB["17"], GMB["25"], GMB["23"]],
};

// Franja de fotos del bloque "Stops along the way" (paradas, fauna, café).
export const ROUTE_STOP_PHOTOS: Record<string, RoutePhoto[]> = {
  "sjo-to-la-fortuna": [GMB["24"], GMB["27"], GMB["07"]],
  "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport": [GMB["07"], GMB["28"]],
  "lir-to-la-fortuna": [GMB["30"], GMB["18"], GMB["27"]],
  "la-fortuna-to-manuel-antonio": [GMB["27"], GMB["20"], GMB["07"]],
  "sjo-to-manuel-antonio": [GMB["28"], GMB["27"]],
  "la-fortuna-to-sjo": [GMB["24"], GMB["07"]],
  "la-fortuna-to-tamarindo": [GMB["30"], GMB["18"]],
  "la-fortuna-to-conchal": [GMB["30"], GMB["18"]],
  "la-fortuna-to-papagayo": [GMB["30"], GMB["20"]],
};

export function getRoutePhotos(slug: string | null | undefined): RoutePhoto[] {
  if (!slug) return [];
  return ROUTE_PHOTOS[slug] ?? [];
}

export function getRouteStopPhotos(slug: string | null | undefined): RoutePhoto[] {
  if (!slug) return [];
  return ROUTE_STOP_PHOTOS[slug] ?? [];
}
