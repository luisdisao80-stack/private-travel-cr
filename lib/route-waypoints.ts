// lib/route-waypoints.ts
//
// Paradas REALES en el camino de las rutas que más vendemos, para la sección
// "Stops along the way" de la página de ruta (components/RouteWaypoints.tsx).
//
// Esto NO vende nada ni toca el flujo de reserva: es texto editorial. Las
// paradas que sí se cobran (Poás, Alsacia, La Paz) siguen viviendo en
// lib/route-stops.ts y en el widget de reserva. Acá se cuenta QUÉ hay en la
// carretera y si es una parada rápida incluida (foto, baño, 10-20 min) o
// una visita que hay que pedir como tiempo extra al reservar.
//
// Las claves son pares SIN orden de nombres crudos de Supabase
// (`routes.origen` / `.destino`): la ida y la vuelta pasan por los mismos
// lugares. Lo que depende del sentido (a qué hora salir para un vuelo) va
// en ROUTE_EXTRA_FAQS, que sí es por slug.
//
// Origen de los datos (24-dic-2026): las columnas journey_description,
// points_of_interest, road_type, local_recommendation y faqs de esas mismas
// filas en Supabase, más lib/route-editorial.ts. No hay números nuevos: las
// distancias son las que ya publica el sitio (135 km SJO–La Fortuna,
// 145 km LIR–La Fortuna, 280 km La Fortuna–Manuel Antonio) y donde no la
// teníamos no se inventa.

import type { RouteFAQ } from "@/lib/types";

export type Waypoint = {
  name: string;
  /** Dónde cae en el camino, sin depender del sentido. */
  where: string;
  blurb: string;
  /**
   * quick = parada corta incluida (foto, baño, café: 10-20 min).
   * extra = visita de 1-3 h que se pide como tiempo extra al reservar.
   */
  kind: "quick" | "extra";
};

export type RouteWaypoints = {
  /** Sólo cuando el sitio ya publica la cifra. */
  distanceKm?: number;
  /** Tiempo real puerta a puerta, en palabras. */
  time: string;
  /** La carretera en una o dos frases. */
  road: string;
  stops: Waypoint[];
};

const SJO = "SJO - Juan Santamaria Int. Airport";
const LIR = "LIR - Liberia Int. Airport";
const LF = "La Fortuna (Arenal)";
const MA = "Manuel Antonio / Quepos";
const TAM = "Tamarindo (Guanacaste)";
const CONCHAL = "Conchal (Guanacaste)";
const PAPAGAYO = "Papagayo Peninsula, Guanacaste";

// ---- Paradas compartidas por varios corredores ------------------------

const LAKE_ARENAL: Waypoint = {
  name: "Lake Arenal viewpoints",
  where: "On the lake road (Route 142) between La Fortuna and Tilarán",
  blurb:
    "Several pull-offs on the north shore with the volcano across the water. On a clear morning this is the photo of the trip. Five minutes, included.",
  kind: "quick",
};

const TILARAN: Waypoint = {
  name: "Tilarán and the wind farms",
  where: "At the far end of the lake, before dropping down to Cañas",
  blurb:
    "A small highland town with the turbines of the Tilarán wind farms on the ridges above it. A good restroom and coffee stop.",
  kind: "quick",
};

const LLANOS_DE_CORTES: Waypoint = {
  name: "Llanos de Cortés waterfall",
  where: "About 15 minutes off Route 1 near Bagaces, between Cañas and Liberia",
  blurb:
    "A wide, gentle waterfall with a sandy pool you can swim in — one of the prettiest easy-access waterfalls in Guanacaste. Small entry fee. Plan about an hour and add it as extra time when you book.",
  kind: "extra",
};

const RIO_CELESTE: Waypoint = {
  name: "Río Celeste (Tenorio Volcano National Park)",
  where: "A detour via Bijagua instead of the lake road",
  blurb:
    "The famous turquoise river and waterfall. It is a real detour and a 2–3 hour visit, so it turns the transfer into a full day; ask for it as a VIP transfer when you book.",
  kind: "extra",
};

const LIBERIA_LUNCH: Waypoint = {
  name: "Liberia",
  where: "Where Route 1 meets the road to the coast",
  blurb:
    "Guanacaste's capital and the natural lunch stop on the way to the beaches — sodas, bakeries and a supermarket if you want to stock up before the resort.",
  kind: "quick",
};

const TARCOLES_BRIDGE: Waypoint = {
  name: "Tárcoles crocodile bridge",
  where: "On the Costanera, just before Jacó coming from the Central Valley",
  blurb:
    "The bridge over the Río Tárcoles where dozens of large American crocodiles sun themselves on the banks. Ten to fifteen minutes on foot on the bridge, included — almost everyone asks for it.",
  kind: "quick",
};

const CARARA: Waypoint = {
  name: "Carara National Park",
  where: "Right next to the Tárcoles bridge",
  blurb:
    "Transition forest with scarlet macaws, which you often see flying over the bridge at dawn and dusk. A short guided trail takes about two hours; add it as extra time.",
  kind: "extra",
};

const JACO_STOP: Waypoint = {
  name: "Jacó / Playa Herradura",
  where: "The first beach town on the coast",
  blurb:
    "A quick first look at the Pacific, or lunch with your feet in the sand if you want to break the drive. Twenty minutes is included; a sit-down lunch is easy to add.",
  kind: "quick",
};

// ---- Corredores ---------------------------------------------------------

const CENTRAL_VALLEY_ARENAL: RouteWaypoints = {
  distanceKm: 135,
  time: "About 3 hours door to door — 2 h 45 min on a quiet night, 3 h 30 min if you hit San José traffic.",
  road:
    "Route 1 out of the Central Valley to Naranjo, Route 141 up through Zarcero, then Route 142 across the San Carlos plains into La Fortuna. Paved all the way; winding between Naranjo and Zarcero, flat for the last hour.",
  stops: [
    {
      name: "Sarchí",
      where: "Roughly an hour out of SJO, just off Route 1",
      blurb:
        "Costa Rica's craft town, home of the painted oxcarts. Fifteen minutes is enough to stretch and pick up a souvenir; a longer browse in the workshops can be added as extra time.",
      kind: "quick",
    },
    {
      name: "Zarcero topiary park",
      where: "At the top of the climb, halfway to La Fortuna",
      blurb:
        "The church park in Zarcero with its trimmed cypress arches and animal shapes. A ten-minute photo stop right on the road.",
      kind: "quick",
    },
    {
      name: "Ciudad Quesada (San Carlos)",
      where: "About 45 minutes before La Fortuna",
      blurb:
        "The regional market town and the usual restroom or soda-lunch stop if you landed hungry.",
      kind: "quick",
    },
    {
      name: "First view of Arenal Volcano",
      where: "About 30 minutes before your hotel",
      blurb:
        "When the cone appears on the horizon you are almost there. Drivers pull over for the photo when the sky is clear.",
      kind: "quick",
    },
    {
      name: "Poás Volcano, Hacienda Alsacia or La Paz Waterfall Gardens",
      where: "On the Vara Blanca road above Alajuela, an alternative way over the mountains",
      blurb:
        "The three big add-ons on this corridor: the Poás crater (timed entry, book online in advance), Starbucks' Hacienda Alsacia coffee farm, and the five waterfalls and animal sanctuary at La Paz. Each adds 2–3 hours — you can add them directly in the booking box above.",
      kind: "extra",
    },
    {
      name: "Doka Estate coffee tour",
      where: "About 30 minutes from SJO, on the slopes of Poás",
      blurb:
        "A working coffee estate with a breakfast and tasting that fits nicely on a departure day when your flight is in the afternoon.",
      kind: "extra",
    },
  ],
};

const LIBERIA_ARENAL: RouteWaypoints = {
  distanceKm: 145,
  time: "About 3 hours door to door. Google says 2 h 30 min and it is close — this is the most relaxed of our airport drives.",
  road:
    "Route 1 south to Cañas, then Route 142 up through Tilarán and around the north shore of Lake Arenal into La Fortuna. Paved the whole way; the lake stretch is slow and scenic.",
  stops: [
    {
      name: "Cañas",
      where: "About an hour from LIR, where you leave the highway",
      blurb: "The last town on Route 1 before the mountains — restrooms, coffee and a fruit stand.",
      kind: "quick",
    },
    LLANOS_DE_CORTES,
    TILARAN,
    LAKE_ARENAL,
    RIO_CELESTE,
  ],
};

const CENTRAL_VALLEY_MANUEL_ANTONIO: RouteWaypoints = {
  time: "About 3 hours door to door; allow 3 h 30 min on beach-season weekends when the coast road is busy.",
  road:
    "Route 27 toll highway down from the Central Valley to Orotina and the coast, then the Costanera Sur (Route 34) south through Jacó and Parrita to Quepos. Paved throughout; single-lane and slow behind trucks on the coastal stretch.",
  stops: [
    {
      name: "Atenas",
      where: "A short detour off Route 27, about 45 minutes from SJO",
      blurb:
        "A coffee town famous for its climate and a good lunch or breakfast stop in either direction — especially on the way to the airport when the flight is in the afternoon.",
      kind: "quick",
    },
    TARCOLES_BRIDGE,
    CARARA,
    JACO_STOP,
    {
      name: "Esterillos and Playa Bejuco",
      where: "Along the Costanera between Jacó and Parrita",
      blurb: "Long, empty beaches right beside the road if you want a quick ocean stop without the Jacó crowds.",
      kind: "quick",
    },
  ],
};

const ARENAL_MANUEL_ANTONIO: RouteWaypoints = {
  distanceKm: 280,
  time: "About 5 to 5 and a half hours — the longest leg between two destinations we sell. Most guests leave La Fortuna at 7–8 am and are on the beach by mid-afternoon.",
  road:
    "Down out of the San Carlos plains through San Ramón to the Pacific lowlands, then the Costanera Sur along the coast through Jacó to Quepos. Paved throughout, with a mountain section in the middle.",
  stops: [
    {
      name: "San Ramón",
      where: "About an hour and a half out of La Fortuna",
      blurb: "A university town in the coffee hills — the first natural coffee-and-restroom stop after the descent.",
      kind: "quick",
    },
    TARCOLES_BRIDGE,
    CARARA,
    JACO_STOP,
  ],
};

const ARENAL_GUANACASTE_BEACHES: RouteWaypoints = {
  time: "About 4 and a half hours door to door, paved the whole way and easy driving.",
  road:
    "Route 142 around Lake Arenal through Tilarán to Cañas, Route 1 north to Liberia, then Route 21 through Filadelfia and Belén and west to the coast.",
  stops: [LAKE_ARENAL, TILARAN, LLANOS_DE_CORTES, LIBERIA_LUNCH, RIO_CELESTE],
};

const ARENAL_PAPAGAYO: RouteWaypoints = {
  time: "About 3 and a half hours door to door. Google measures to the peninsula gate; the resorts sit well past it, which is most of the difference.",
  road:
    "Around Lake Arenal to Cañas, Route 1 to Liberia, then Route 21 past the airport to the peninsula and the private resort road beyond the gate. Paved all the way — give us your hotel name so the gate is quick.",
  stops: [LAKE_ARENAL, TILARAN, LLANOS_DE_CORTES, LIBERIA_LUNCH, RIO_CELESTE],
};

const CORRIDORS: { endpoints: [string, string]; data: RouteWaypoints }[] = [
  { endpoints: [SJO, LF], data: CENTRAL_VALLEY_ARENAL },
  { endpoints: [LIR, LF], data: LIBERIA_ARENAL },
  { endpoints: [SJO, MA], data: CENTRAL_VALLEY_MANUEL_ANTONIO },
  { endpoints: [LF, MA], data: ARENAL_MANUEL_ANTONIO },
  { endpoints: [LF, TAM], data: ARENAL_GUANACASTE_BEACHES },
  { endpoints: [LF, CONCHAL], data: ARENAL_GUANACASTE_BEACHES },
  { endpoints: [LF, PAPAGAYO], data: ARENAL_PAPAGAYO },
];

const norm = (s: string) => s.trim().toLowerCase();

/** Paradas del corredor de esta ruta, o null si no tiene texto propio. */
export function getRouteWaypoints(origen: string, destino: string): RouteWaypoints | null {
  const a = norm(origen);
  const b = norm(destino);
  const hit = CORRIDORS.find(({ endpoints: [x, y] }) => {
    const nx = norm(x);
    const ny = norm(y);
    return (a === nx && b === ny) || (a === ny && b === nx);
  });
  return hit ? hit.data : null;
}

/**
 * FAQs extra por slug (sí dependen del sentido). Hoy sólo la ruta Manuel
 * Antonio → SJO, que no tiene `faqs` en Supabase y es la segunda que más
 * vendemos. Los datos salen de sus propias columnas late_night_info y
 * google_maps_note.
 */
export const ROUTE_EXTRA_FAQS: Record<string, RouteFAQ[]> = {
  "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport": [
    {
      question: "What time should we leave Manuel Antonio for a flight from San Jose Airport?",
      answer:
        "Allow about 4 hours before an international departure. The drive is 3 to 3.5 hours, and the single-lane coastal stretch plus San José traffic can add 30–45 minutes. For an 8 am flight we normally pick up around 3:30 am; pre-dawn pickups cost the same, and we track your flight number in case it changes.",
    },
    {
      question: "Can we stop at the Tárcoles crocodile bridge on the way to the airport?",
      answer:
        "Yes. The bridge is right on the Costanera and a 10–15 minute look at the crocodiles is included. If your flight is in the afternoon you can also add a longer stop — lunch in Atenas or a coffee farm — as extra time when you book.",
    },
    {
      question: "Where do you pick up in Manuel Antonio and Quepos?",
      answer:
        "At any hotel, villa or Airbnb between Quepos and the national park entrance. Tell us the exact property name when booking; your driver meets you at the reception or gate at the agreed time.",
    },
  ],
};

export function getRouteExtraFaqs(slug: string | null | undefined): RouteFAQ[] {
  if (!slug) return [];
  return ROUTE_EXTRA_FAQS[slug] ?? [];
}
