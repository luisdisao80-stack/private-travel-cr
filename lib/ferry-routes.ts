// lib/ferry-routes.ts
//
// Rutas que cruzan el Golfo de Nicoya en el ferry Puntarenas–Paquera.
//
// Regla de Diego (2026-12-08): los precios de `routes` hacia Santa Teresa
// y Montezuma (y Malpaís, que cuelga de Santa Teresa) desde SJO / San
// José, Jacó, Manuel Antonio y Uvita se operan POR EL FERRY y con "un
// chofer a cada lado": uno lleva al cliente hasta la terminal en
// Puntarenas, otro lo espera en Paquera y sigue hasta el destino. Lo
// mismo en sentido contrario.
//
// El cliente tiene que saberlo ANTES de pagar — en la página de la ruta,
// en el cotizador, en el carrito y en el checkout — y también después,
// en el correo y el PDF de confirmación. Si no, llega esperando una van
// directa con un solo chofer y el reclamo le cae a Diego.
//
// Un viaje "directo por el puente de La Amistad, sin ferry" NO es este
// precio: se cotiza aparte con Diego (ej. llegadas nocturnas, cuando el
// ferry ya no opera).

import { zoneAncestry } from "./locations";

/** Zona madre de todo el lado de la península (Santa Teresa, Malpaís, Montezuma). */
const PENINSULA_ZONE = "Santa Teresa (Nicoya Peninsula)";

/**
 * Zonas del lado continental que se operan vía ferry. Se compara contra
 * la ascendencia de zonas (zoneAncestry), así que Marriott Belén y
 * Alajuela entran por SJO, y Herradura / Punta Leona entran por Jacó.
 */
const MAINLAND_FERRY_ZONES = new Set<string>([
  "SJO - Juan Santamaria Int. Airport",
  "San Jose Downtown",
  "Jaco",
  "Manuel Antonio / Quepos",
  "Uvita",
]);

function isPeninsula(dbName: string): boolean {
  return zoneAncestry(dbName).includes(PENINSULA_ZONE);
}

function isMainlandFerryZone(dbName: string): boolean {
  return zoneAncestry(dbName).some((z) => MAINLAND_FERRY_ZONES.has(z));
}

/**
 * ¿Este par origen/destino (nombres crudos de `routes`) se hace por el
 * ferry con cambio de chofer? Vale en ambos sentidos.
 */
export function isFerryRoute(
  fromName: string | null | undefined,
  toName: string | null | undefined,
): boolean {
  if (!fromName || !toName) return false;
  const fromPen = isPeninsula(fromName);
  const toPen = isPeninsula(toName);
  if (fromPen === toPen) return false;
  return fromPen ? isMainlandFerryZone(toName) : isMainlandFerryZone(fromName);
}

/**
 * Texto completo del aviso. `destName` es el nombre bonito del destino
 * ("Santa Teresa"), ya pasado por displayLocation cuando se tenga.
 */
export function ferryNoticeText(lang: "en" | "es", destName?: string | null): string {
  const dest = destName?.trim();
  if (lang === "es") {
    return (
      "Esta ruta cruza el Golfo de Nicoya en el ferry Puntarenas–Paquera (aprox. 1 h 15 min de travesía). " +
      "Un chofer te lleva hasta la terminal del ferry y otro chofer te espera al otro lado para seguir" +
      (dest ? ` hasta ${dest}` : " hasta tu destino") +
      ". El tiempo de viaje indicado ya incluye el cruce; el equipaje va contigo en el ferry."
    );
  }
  return (
    "This route crosses the Gulf of Nicoya on the Puntarenas–Paquera ferry (about 1 h 15 min crossing). " +
    "One driver takes you to the ferry terminal and a second driver is waiting on the other side to continue" +
    (dest ? ` to ${dest}` : " to your destination") +
    ". The travel time shown already includes the crossing; your luggage travels with you on the ferry."
  );
}

/** Versión corta para carrito / resumen del checkout. */
export function ferryNoticeShort(lang: "en" | "es"): string {
  return lang === "es"
    ? "Cruce en ferry Puntarenas–Paquera con cambio de chofer al otro lado (incluido en el tiempo de viaje)"
    : "Puntarenas–Paquera ferry crossing with a change of driver on the other side (included in travel time)";
}
