// Contenido editorial por ruta para la seccion "How to get from X to Y" de
// las paginas de ruta mas vendidas.
//
// Historia (8-dic-2026): tres articulos del blog (/blog/sjo-to-la-fortuna,
// /blog/la-fortuna-to-monteverde y /blog/liberia-airport-to-tamarindo)
// rankeaban en pagina 1 para las MISMAS busquedas comerciales que sus
// paginas de ruta ("sjo to la fortuna shuttle", "la fortuna to monteverde",
// "lir to tamarindo"). Google eligio el post informativo como la pagina del
// sitio para esa intencion y hundio la pagina de ruta (SJO -> La Fortuna
// paso de la posicion 14 en junio a la 54 en diciembre) — y los posts casi
// no convertian (CTR 0.5-1 %). La solucion es una sola pagina por ruta: el
// contenido unico de cada post vive aqui, se renderiza en la pagina de ruta
// (que tiene precio, resenas y reserva) y el post hace 301 a la ruta
// (next.config.ts).
//
// Los precios NUNCA se escriben a mano: se usan tokens que RouteDetail
// rellena con los precios vivos de Supabase, asi la seccion no queda
// desactualizada cuando Diego cambia una tarifa.
//   {p1}  precio 1-5 pax   {p2} precio 6-9   {p3} precio 10-12
//   {pp4} precio por persona en grupo de 4 (p1 / 4, redondeado hacia arriba)
//   {origin} / {dest}  nombres amigables de la ruta
// Los textos admiten **negrita** y enlaces [texto](/ruta) estilo markdown.

export type EditorialOption = {
  /** Nombre corto de la opcion ("Private shuttle"). */
  name: string;
  /** Precio orientativo, para el encabezado y la tabla. */
  cost: string;
  /** Tiempo de viaje. */
  time: string;
  /** Parrafo descriptivo (opcional). */
  details?: string;
  pros: string;
  cons: string;
  bestFor: string;
  /** 1-5, para la columna de comodidad de la tabla. */
  comfort: 1 | 2 | 3 | 4 | 5;
  doorToDoor: string;
  /** true = nuestra opcion (fila resaltada). */
  ours?: boolean;
};

export type EditorialExtra = {
  heading: string;
  paragraphs: string[];
};

export type RouteEditorial = {
  /** Parrafo(s) de apertura: distancia, tiempo real, contexto. */
  intro: string[];
  options: EditorialOption[];
  /** Encabezado de la recomendacion. */
  verdictHeading: string;
  verdict: string[];
  /** Secciones adicionales (la ruta en si, combinaciones, viaje de vuelta). */
  extras?: EditorialExtra[];
};

const ROUTE_EDITORIAL: Record<string, RouteEditorial> = {
  // ------------------------------------------------------------------
  // SJO -> La Fortuna (la ruta mas vendida del sitio). Antes:
  // /blog/sjo-to-la-fortuna "How to Get from SJO Airport to La Fortuna:
  // All 5 Options Compared" (may-2026).
  // ------------------------------------------------------------------
  "sjo-to-la-fortuna": {
    intro: [
      "La Fortuna is roughly **130 km** (80 miles) from SJO airport, but the drive takes **2 hours 45 minutes to 3 hours 30 minutes** depending on traffic and road conditions. Half of it is highway, half is winding mountain road out of the Central Valley.",
      "These are your five real options, in order from \"we recommend\" to \"only if you must\".",
    ],
    options: [
      {
        name: "Private shuttle",
        cost: "{p1} per vehicle",
        time: "About 3 hours straight through",
        details:
          "**Door-to-door from the airport to your hotel or Airbnb in La Fortuna.** Your driver meets you at arrivals with a sign, loads the luggage and drives you straight there in a private vehicle (a Hyundai Staria or a similar modern van, sized to your group). Child seats on request, bottled water and flight tracking are included, and quick stops for restrooms or groceries are free along the way.",
        pros: "Fastest door-to-door option, no luggage hassle, you set the departure time, comfortable when you land jet-lagged.",
        cons: "The most expensive option for a solo traveler. For 2 or more people it quickly becomes the best value.",
        bestFor: "Couples, families, groups of 4+, anyone landing late or travelling with kids.",
        comfort: 5,
        doorToDoor: "Yes — any address",
        ours: true,
      },
      {
        name: "Shared shuttle van",
        cost: "$55–65 per person",
        time: "4–5 hours including other pickups and drop-offs",
        details:
          "Companies like Interbus, Easy Ride and Caribe Shuttle run scheduled shared vans between SJO and La Fortuna. You ride in a 12-passenger van with other tourists, on fixed departure times, and the drop-off is usually the central park in La Fortuna rather than your hotel.",
        pros: "Cheaper per person if you are travelling alone or as a couple.",
        cons: "Longer (multiple pickups and drop-offs), fixed schedule (usually morning departures only), little flexibility, less luggage room.",
        bestFor: "Solo travelers and backpackers who are not in a hurry.",
        comfort: 3,
        doorToDoor: "Usually drops at the park",
      },
      {
        name: "Rental car",
        cost: "$50–90 per day all-in, plus gas and tolls",
        time: "3 hours if you don't get lost; first-timers often add 30–60 min",
        details:
          "You can rent at SJO from Adobe, Vamos, Budget and others and drive the 3 hours yourself. **The catch:** Costa Rican rental insurance is mandatory and not what the online quote shows. The headline rate is around $25/day; the real total with the obligatory liability cover is closer to $50–90/day for an SUV. Driving here is also harder than it looks — narrow mountain roads, few street signs, aggressive local drivers and frequent washouts in the green season.",
        pros: "Freedom to roam and to do day trips from La Fortuna.",
        cons: "Expensive once insurance is added, stressful for first-time visitors, hard to find your hotel at night, parking issues, and the deposit needs a credit card with a high limit.",
        bestFor: "Confident drivers who plan to road-trip several regions over a week or more.",
        comfort: 3,
        doorToDoor: "Yes — you drive",
      },
      {
        name: "Uber + public bus",
        cost: "About $30 total",
        time: "5–6 hours, depending on bus times",
        details:
          "There is no Uber to La Fortuna itself (no drivers up there), but you can take an Uber from SJO to the **San Carlos bus terminal** in San José (about $15) and then the public bus from there to La Fortuna (about $5).",
        pros: "Cheapest option that still gets you there the same day.",
        cons: "Two transfers with all your luggage, long total time, buses don't always have AC or luggage compartments, and the last bus leaves around 5 pm.",
        bestFor: "Solo budget travelers comfortable with public transport, daytime arrivals only.",
        comfort: 2,
        doorToDoor: "No",
      },
      {
        name: "Public bus only",
        cost: "About $5 total",
        time: "6+ hours",
        details:
          "Take a local bus from the airport into San José (about 30 minutes), then transfer at the San Carlos terminal to the La Fortuna bus.",
        pros: "The cheapest way, period.",
        cons: "Long, hot, no air conditioning on some buses, no luggage racks, complicated transfers, language barrier.",
        bestFor: "Travelers who specifically want the local experience. Not realistic with kids or large bags.",
        comfort: 1,
        doorToDoor: "No",
      },
    ],
    verdictHeading: "Which one would we pick?",
    verdict: [
      "If you are **two adults or more**, the math favors the private shuttle. Split between four people it is about {pp4} each — close to a shared shuttle, but **3 hours instead of 5**, door-to-door, and you control the schedule.",
      "If you are **solo on a budget**, the shared shuttle is the better middle ground. We don't recommend the bus combo unless you are a backpacker with time to spare.",
      "If you are **planning to road-trip across several regions**, rent a car for that part of the trip, but consider a private shuttle for the **first day** while you are jet-lagged and for the **last day** before your flight, when you don't want the car-return stress.",
    ],
    extras: [
      {
        heading: "The route itself",
        paragraphs: [
          "Whatever you choose, the drive is part of the trip. You leave the Central Valley through San Ramón and Naranjo, cross coffee country and start seeing the volcano on the horizon about 30 minutes before you arrive. Most drivers stop for five minutes at the **Mirador El Silencio** viewpoint for the postcard photo of the cone, the lake and the forest.",
          "If you book with us, just tell your driver when you want to stop. Quick stops are included; longer visits such as the Sarchí craft town or a sloth sanctuary can be added as a VIP stop when you book.",
        ],
      },
      {
        heading: "Flying into Liberia (LIR) instead?",
        paragraphs: [
          "La Fortuna sits almost exactly between the two international airports: **about 3 hours from San José (SJO)** and **about 3 hours from Liberia (LIR)**. There is no airport in La Fortuna itself, so the choice comes down to the rest of your trip.",
          "If La Fortuna is your only or first stop, **SJO is the easier airport** — far more flights, and the drive through Sarchí and Zarcero is the one described above. If you are combining the volcano with the Guanacaste beaches (Tamarindo, Conchal, Papagayo), **fly into LIR**: the beaches are 1 to 1.5 hours from Liberia instead of 4 to 5 hours from San José, and the Liberia drive comes in around Lake Arenal via Cañas and Tilarán. See our [Liberia Airport to La Fortuna shuttle](/private-shuttle/lir-to-la-fortuna) for that route and its price.",
          "Many travelers do both: land at one airport, leave from the other. We quote each leg separately, so an open-jaw itinerary costs no extra.",
        ],
      },
    ],
  },

  // ------------------------------------------------------------------
  // La Fortuna -> Monteverde. Antes: /blog/la-fortuna-to-monteverde
  // "La Fortuna to Monteverde: 4 Ways to Get There (2026)".
  // ------------------------------------------------------------------
  "la-fortuna-to-monteverde": {
    intro: [
      "This is one of the most popular transfers in Costa Rica — and one of the most confusing for first-time visitors. La Fortuna and Monteverde are only **40 km apart as the crow flies**, but Lake Arenal sits between them. Driving around the lake takes **about 3.5 hours**. There is also the famous taxi-boat-taxi route across the lake, which takes about the same time but feels shorter because it breaks up the drive.",
      "Here are your four options.",
    ],
    options: [
      {
        name: "Private shuttle around the lake",
        cost: "{p1} per vehicle",
        time: "3 to 3.5 hours door-to-door",
        details:
          "**From your La Fortuna hotel to your Monteverde hotel in one private vehicle.** We drive around the lake on Route 142, paved most of the way with a stretch of well-graded gravel near the end. Stops on request — many travelers ask for the Tronadora viewpoint over the lake. Child seats on request, bottled water and quick stops included.",
        pros: "Door-to-door, no fixed schedule, no luggage juggling, private vehicle, you choose the departure time.",
        cons: "The most expensive option if you travel alone.",
        bestFor: "Families, groups of 3+, anyone with significant luggage, travelers who want flexibility on departure time.",
        comfort: 5,
        doorToDoor: "Yes — hotel to hotel",
        ours: true,
      },
      {
        name: "Taxi-boat-taxi",
        cost: "$30–35 per person",
        time: "About 3 hours (30 min van + 45 min boat + 1h45 van)",
        details:
          "The \"scenic\" option. A van picks you up in La Fortuna and drives 30 minutes to a dock on Lake Arenal, you cross the lake by boat (45 minutes, with great views of the volcano if it is clear), and another van takes you up the 1.5-hour mountain road to Monteverde.",
        pros: "Breaks up the drive, you get out on the lake, very photogenic, the cheapest organized option.",
        cons: "Fixed schedule (usually 8 am and 2 pm departures), shared with other travelers, you handle your own luggage on and off the boat, and the second van leg is a bumpy unpaved road.",
        bestFor: "Solo or couple travelers without too much luggage who like a bit of adventure.",
        comfort: 3,
        doorToDoor: "Hotel pickups, shared vans",
      },
      {
        name: "Rental car",
        cost: "Just gas (about $20) if you already have the car",
        time: "3 to 3.5 hours",
        details:
          "Doable if you already have a rental, but the last 25 km into Monteverde **call for a 4x4 or high-clearance SUV** — most of the road is now paved, but sections deteriorate in the rainy season (May–November) and Google Maps still routes you over rough stretches.",
        pros: "Freedom to stop, useful if you are driving the rest of the country anyway.",
        cons: "Tiring after a few days of activities in La Fortuna, mountain roads are no fun for first-time drivers, and fuel and parking in Monteverde are limited.",
        bestFor: "Confident drivers who already have a 4x4 and keep driving afterwards.",
        comfort: 3,
        doorToDoor: "Yes — you drive",
      },
      {
        name: "Public bus",
        cost: "About $8 per person",
        time: "6–8 hours including transfer waits",
        details:
          "Technically possible: bus from La Fortuna to Tilarán around the north side of the lake, then a connection to Santa Elena / Monteverde.",
        pros: "The cheapest option, period.",
        cons: "Half a day spent travelling, multiple transfers, no luggage handling, schedules don't always connect, no air conditioning.",
        bestFor: "Hardcore budget backpackers with the whole day to spare.",
        comfort: 1,
        doorToDoor: "No",
      },
    ],
    verdictHeading: "Which one do we recommend?",
    verdict: [
      "For most travelers — couples, families, anyone with limited time — **the private shuttle is the best value**: 3.5 hours getting there instead of 8, and you arrive ready to enjoy Monteverde rather than exhausted from logistics. For a group of 4 it works out to about {pp4} per person.",
      "The taxi-boat-taxi is a fun option for adventurous solo or couple travelers. It takes about the same time and adds the boat ride.",
      "Skip the public bus unless budget is your only consideration, and only self-drive if you already have a 4x4 and feel comfortable on mountain roads.",
    ],
  },

  // ------------------------------------------------------------------
  // LIR -> Tamarindo. Antes: /blog/liberia-airport-to-tamarindo
  // "Liberia Airport to Tamarindo: 75 km, 1h15 Drive (2026)".
  // ------------------------------------------------------------------
  "lir-liberia-int-airport-to-tamarindo": {
    intro: [
      "Tamarindo is roughly **75 km** (47 miles) from Liberia (LIR) airport — closer than most travelers think. The drive takes **1 hour 15 minutes to 1 hour 45 minutes** depending on traffic through Filadelfia and Belén on the way down. It is all paved highway with no mountain roads, which makes it one of the easiest transfers in Costa Rica.",
      "Here are your four real options.",
    ],
    options: [
      {
        name: "Private shuttle",
        cost: "{p1} per vehicle",
        time: "About 1h15 direct",
        details:
          "**Door-to-door from LIR to your hotel, villa or Airbnb in Tamarindo.** Your driver waits outside arrivals with your name on a sign, loads the luggage and drives you straight there. Child seats on request, bottled water, and we track your flight in case it is delayed.",
        pros: "Fastest, door-to-door, no waiting around with luggage in the Guanacaste heat (30 °C and up in the dry season). The easiest option with kids.",
        cons: "Pricier per person if you travel solo or as a couple.",
        bestFor: "Families, couples who want a stress-free start, groups of 4+.",
        comfort: 5,
        doorToDoor: "Yes — any address",
        ours: true,
      },
      {
        name: "Shared shuttle van",
        cost: "$30–45 per person",
        time: "2 to 2.5 hours including pickups and drop-offs",
        details:
          "Several companies run scheduled shared vans between LIR and Tamarindo. You ride in a 12-passenger van with other tourists, on departure times tied to the common flight arrivals.",
        pros: "Cheaper for 1–2 people.",
        cons: "Waiting at the airport for the van to fill, several stops on the way, fixed drop-off points (often hotels only, not Airbnb villas).",
        bestFor: "Solo travelers and budget backpackers.",
        comfort: 3,
        doorToDoor: "Hotels only, usually",
      },
      {
        name: "Airport taxi",
        cost: "$110–130, cash",
        time: "Same as the private shuttle, about 1h15",
        details:
          "LIR has a taxi rank right outside arrivals. The official orange taxis with the red triangle are the ones licensed for the airport. Agree on the price **before** getting in — the meter rarely runs the full distance to Tamarindo.",
        pros: "No advance booking, available immediately.",
        cons: "Usually older sedans with less luggage room, no child seats, no flight tracking if you are delayed, and often **more expensive than a private shuttle booked in advance**.",
        bestFor: "Last-minute arrivals with no plan.",
        comfort: 3,
        doorToDoor: "Yes",
      },
      {
        name: "Rental car",
        cost: "$40–80 per day plus mandatory insurance ($15–25/day) and gas",
        time: "1h15 on the road, plus 45–90 min of paperwork at the counter",
        details:
          "All the major rental companies (Adobe, Vamos, Budget, Hertz) are at LIR. Drive yourself the 75 km to Tamarindo on Route 21 — flat, paved, easy. Costa Rican rental counters are notoriously slow, so budget real time for the paperwork.",
        pros: "Freedom for your whole stay. Tamarindo has limited transport between beaches, so a car helps if you want to visit Avellanas, Playa Grande or Nosara.",
        cons: "Expensive once the mandatory insurance is added, street parking in Tamarindo is scarce in high season, and some Airbnb villas have unpaved access roads.",
        bestFor: "Travelers planning to explore other Guanacaste beaches over a week or more.",
        comfort: 3,
        doorToDoor: "Yes — you drive",
      },
    ],
    verdictHeading: "Which one do we recommend?",
    verdict: [
      "If you are **2 or more people** staying in Tamarindo and not planning to drive elsewhere, **book a private shuttle in advance**. It is faster than a shared van, usually cheaper than a taxi, and you skip the rental paperwork. For a family of 4 it is about {pp4} per person — a no-brainer when you land with kids and luggage in 30 °C heat.",
      "If you are **solo** and on a tight budget, the shared van is fine — just expect a longer ride.",
      "If you are **renting in Tamarindo for 5+ days and want to explore other beaches**, the rental car makes sense — but use a shuttle on arrival day and pick up the rental from a Tamarindo office (most majors have one) to skip the LIR queue.",
    ],
    extras: [
      {
        heading: "Pairing Tamarindo with La Fortuna",
        paragraphs: [
          "Most travelers who land in Liberia don't stop at Tamarindo — they pair beach days with the Arenal Volcano. Two ways to build it:",
          "**Beach first, volcano second:** do your Tamarindo days, then take a [private shuttle from Tamarindo to La Fortuna](/private-shuttle/tamarindo-to-la-fortuna) (about 3h30). It is one of our most-booked connections.",
          "**Volcano first:** go straight from the airport with our [Liberia Airport to La Fortuna shuttle](/private-shuttle/lir-to-la-fortuna) (about 2h45), then loop back to the Guanacaste beaches afterwards.",
        ],
      },
      {
        heading: "And the ride back to LIR",
        paragraphs: [
          "[Tamarindo to LIR](/private-shuttle/tamarindo-to-lir-liberia-int-airport) is the same price and the same 1h15. Book it together with your arrival transfer — the taxi rank in Tamarindo thins out badly before 6 am, which is exactly when you need it for a morning flight home.",
          "The other Guanacaste beach towns run the same short hop: [Papagayo to LIR](/private-shuttle/papagayo-peninsula-guanacaste-to-lir-liberia-int-airport), [Conchal to LIR](/private-shuttle/conchal-to-lir-liberia-int-airport) and [Flamingo to LIR](/private-shuttle/flamingo-to-lir-liberia-int-airport). Coming from the volcano instead, see [La Fortuna to LIR](/private-shuttle/la-fortuna-to-lir).",
        ],
      },
    ],
  },
};

export function getRouteEditorial(slug: string | null | undefined): RouteEditorial | null {
  if (!slug) return null;
  return ROUTE_EDITORIAL[slug] ?? null;
}

/** Rellena los tokens de precio/nombres con los datos vivos de la ruta. */
export function fillEditorialTokens(
  text: string,
  values: { p1: number | null; p2: number | null; p3: number | null; origin: string; dest: string }
): string {
  const money = (n: number | null) => (n ? `$${n}` : "");
  const pp4 = values.p1 ? `$${Math.ceil(values.p1 / 4)}` : "";
  return text
    .replace(/\{p1\}/g, money(values.p1))
    .replace(/\{p2\}/g, money(values.p2))
    .replace(/\{p3\}/g, money(values.p3))
    .replace(/\{pp4\}/g, pp4)
    .replace(/\{origin\}/g, values.origin)
    .replace(/\{dest\}/g, values.dest);
}
