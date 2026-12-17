// lib/quote-helpers.ts
// Helpers para el cotizador - usa precios reales de Supabase

import type { Route } from "./types";

// Extra VIP para grupos de hasta 5 pax (Staria). Desde 2026-11-14 el extra
// escala con el grupo — ver vipExtraFor(); esta constante queda como el
// "desde" que muestran los textos y como valor cuando no se conoce el grupo.
export const VIP_EXTRA_USD = 80;

// Extra VIP según tamaño del grupo (Diego, 2026-11-14): el VIP de una Hiace
// o un Maxus cuesta más que el de una Staria (welcome kit para más gente,
// paradas con grupos grandes). Cortes propios, distintos de los tramos de
// precio base: 6-7 y 8-9 pagan distinto aunque los dos vayan en Hiace.
export function vipExtraFor(totalPax: number | null | undefined): number {
  const pax = totalPax && totalPax > 0 ? totalPax : 1;
  if (pax <= 5) return 80;
  if (pax <= 7) return 100;
  if (pax <= 9) return 120;
  return 150;
}

// Late-night pickup surcharge. Drivers pick up between 11:00 PM and 5:00 AM
// get a flat $30 extra per trip (unsocial-hours pay + empty return legs at
// night). Applies to the PICKUP time the customer selects, in Costa Rica
// local time (pickupTime is stored as "HH:MM"). Window: 23:00–04:59.
export const NIGHT_SURCHARGE_USD = 30;

export function isNightPickup(pickupTime: string | null | undefined): boolean {
  if (!pickupTime) return false;
  const m = /^(\d{1,2}):(\d{2})$/.exec(pickupTime.trim());
  if (!m) return false;
  const hour = parseInt(m[1], 10);
  if (Number.isNaN(hour)) return false;
  // 11 PM (23) through 4:59 AM (hour < 5).
  return hour >= 23 || hour < 5;
}

export function nightSurchargeFor(pickupTime: string | null | undefined): number {
  return isNightPickup(pickupTime) ? NIGHT_SURCHARGE_USD : 0;
}

// Precio por hora de parada extra. Vivía duplicado como una const local en
// QuoteCalculatorV2 y en BookingForm; ahora que el checkout también
// recalcula precios (fecha/hora/pasajeros editables ahí) tiene que haber
// UNA sola fuente de verdad o las dos pantallas se desincronizan.
export const EXTRA_STOP_PRICE_USD = 35;

// Sillas para niños (Diego, 2026-12-16): SE COBRAN, por silla y por tramo.
// Antes el cotizador las regalaba ("Child Seats (FREE)"). Nido y silla
// convertible $10, booster $5. Una sola tabla: la lee el selector
// (ChildSeatPicker), computeTripTotal() y el correo de confirmación.
export const CHILD_SEAT_PRICES_USD = {
  infant: 10,
  convertible: 10,
  booster: 5,
} as const;

export type ChildSeatCountsInput = {
  infantSeats?: number | null;
  convertibleSeats?: number | null;
  boosterSeats?: number | null;
};

export function childSeatsExtraFor(c: ChildSeatCountsInput | null | undefined): number {
  if (!c) return 0;
  const n = (v: number | null | undefined) =>
    typeof v === "number" && v > 0 ? Math.floor(v) : 0;
  return (
    n(c.infantSeats) * CHILD_SEAT_PRICES_USD.infant +
    n(c.convertibleSeats) * CHILD_SEAT_PRICES_USD.convertible +
    n(c.boosterSeats) * CHILD_SEAT_PRICES_USD.booster
  );
}

// Grupo máximo que despachamos por la web. Arriba de eso Diego cotiza a
// mano por WhatsApp (hacen falta 2+ vehículos).
//
// Vivía como const local en BookingForm, pero desde que el Hero también
// pregunta los pasajeros hay DOS pantallas validando el mismo tope. Si se
// separan, el buscador deja meter un grupo de 14 al carrito y el checkout
// lo rechaza después: el visitante llega hasta el final para que le digan
// que no. Una sola fuente de verdad.
export const MAX_TOTAL_PAX = 12;

export type ServiceType = "standard" | "vip";
export type VehicleType = "staria" | "hiace" | "maxus";

export const AIRPORT_NAMES = [
  "SJO - Juan Santamaria Int. Airport",
  "LIR - Liberia Int. Airport",
];

export function isAirport(locationName: string): boolean {
  return AIRPORT_NAMES.includes(locationName);
}

// ¿Hace falta pedir número/hora de vuelo? Solo cuando la recogida es EN el
// aeropuerto. Una ruta puede salir de la zona del aeropuerto pero recoger en
// un hotel cercano (ej. Marriott Belén usa las rutas de SJO) — en ese caso el
// cliente no viene llegando en avión y pedirle vuelo confunde (Diego
// 2026-09-15). Si escribió una dirección de recogida distinta al aeropuerto,
// no se pide vuelo; si la dejó vacía (o menciona el aeropuerto), sí.
export function flightInfoNeeded(
  fromName: string,
  pickupPlace?: string | null,
): boolean {
  if (!isAirport(fromName)) return false;
  const p = (pickupPlace ?? "").trim();
  if (!p || p === fromName) return true;
  return /aeropuerto|airport|\bsjo\b|\blir\b|santamar|oduber/i.test(p);
}

// Tier boundaries (set 2026-06-11): Staria caps at 5, Hiace covers 6-9.
// The Supabase column names `precio1a6` and `precio7a9` are now misleading
// labels (precio1a6 actually holds the 1-5 price, precio7a9 holds the
// 6-9 price) but we kept them to avoid a destructive rename + redeploy
// against thousands of route rows. Treat the column names as internal
// identifiers; user-facing copy below uses 1-5 / 6-9 throughout.
export function getVehicleForPax(totalPax: number): VehicleType {
  if (totalPax <= 5) return "staria";
  if (totalPax <= 9) return "hiace";
  return "maxus";
}

// Nombre comercial del vehículo. Estaba escrito a mano (con el mismo
// ternario triple) en QuoteCalculatorV2 y en el Hero; centralizarlo evita
// que el carrito muestre "Toyota Hiace" para un vehicleId "maxus".
export const VEHICLE_NAMES: Record<VehicleType, string> = {
  staria: "Hyundai Staria",
  hiace: "Toyota Hiace",
  maxus: "Maxus V90",
};

export function getVehicleName(vehicle: VehicleType): string {
  return VEHICLE_NAMES[vehicle];
}

/**
 * Precio total de UN viaje. Es exactamente la fórmula que usaba
 * QuoteCalculatorV2 inline (base + VIP + paradas + recargo nocturno),
 * extraída acá porque ahora el checkout (BookingForm) también recalcula
 * cuando el cliente cambia fecha / hora / pasajeros. Si las dos copias se
 * separan, el cliente ve un precio en el carrito y paga otro: ruta del
 * dinero, una sola implementación.
 *
 * El recargo nocturno se aplica sólo cuando hay un basePrice real —
 * si no, un formulario vacío mostraría un $30 suelto (mismo guard que
 * tenía el calculador).
 */
export function computeTripTotal(input: {
  basePrice: number;
  serviceType: ServiceType;
  extraStopHours: number;
  pickupTime?: string | null;
  // Sin pasajeros se asume grupo chico (extra VIP de $80), igual que antes.
  passengers?: number | null;
  // Sillas para niños, cobradas por tramo (ver CHILD_SEAT_PRICES_USD).
  infantSeats?: number | null;
  convertibleSeats?: number | null;
  boosterSeats?: number | null;
}): number {
  const { basePrice, serviceType, extraStopHours, pickupTime, passengers } = input;
  const vipExtra = serviceType === "vip" ? vipExtraFor(passengers) : 0;
  const stopsExtra = (extraStopHours || 0) * EXTRA_STOP_PRICE_USD;
  const nightExtra = basePrice > 0 ? nightSurchargeFor(pickupTime) : 0;
  const seatsExtra = childSeatsExtraFor(input);
  return basePrice + vipExtra + stopsExtra + nightExtra + seatsExtra;
}

// Tramo de precio al que cae un grupo. Los mismos cortes que usa
// getPriceForGroupSize acá abajo — y ese es justamente el punto: los
// cortes ya estaban escritos a mano en getPriceForGroupSize, en
// getVehicleForPax y otra vez en la etiqueta de RoutePricePreview. Tres
// copias de la misma regla.
//
// OJO: NO sirve getVehicleForPax como clave de precio. Ese devuelve
// "maxus" tanto para 12 como para 13, pero 12 paga precio10a12 y 13 paga
// precio13a18: usarlo para decidir si hay que recotizar dejaría a un
// grupo de 13 viendo el precio de 12.
export type PriceTier = "1-5" | "6-9" | "10-12" | "13-18";

export function getPriceTier(totalPax: number): PriceTier {
  if (totalPax <= 5) return "1-5";
  if (totalPax <= 9) return "6-9";
  if (totalPax <= 12) return "10-12";
  return "13-18";
}

// Cómo se le muestra el tramo al visitante ("Estándar · 6-9 pax").
// Sólo el primero cambia de idioma; los otros tres son rangos de números
// y "6-9 pax" se lee igual en los dos.
export const PRICE_TIER_LABELS: Record<PriceTier, string> = {
  "1-5": "up to 5 pax",
  "6-9": "6-9 pax",
  "10-12": "10-12 pax",
  "13-18": "13-18 pax",
};

export const PRICE_TIER_LABELS_ES: Record<PriceTier, string> = {
  "1-5": "hasta 5 pax",
  "6-9": "6-9 pax",
  "10-12": "10-12 pax",
  "13-18": "13-18 pax",
};

// Sólo las cuatro columnas de precio de una fila de `routes`.
//
// Existe para que un componente de cliente pueda cotizar sin arrastrar la
// fila entera. Las páginas de ruta son ~590 páginas estáticas, y todo lo
// que se le pasa a un componente "use client" viaja serializado dentro
// del HTML: mandar el `Route` completo metería en cada una el JSONB de
// FAQs, las descripciones largas y los tips — kilobytes que ahí nadie
// lee.
//
// Un `Route` entero sigue calzando acá (Pick es un supertipo), así que
// las llamadas que ya existían no cambian.
export type RoutePrices = Pick<
  Route,
  "precio1a6" | "precio7a9" | "precio10a12" | "precio13a18"
>;

export function getPriceForGroupSize(route: RoutePrices, totalPax: number): number {
  if (totalPax <= 5) {
    return route.precio1a6 || 0;
  }
  if (totalPax <= 9) {
    return route.precio7a9 || route.precio1a6 || 0;
  }
  if (totalPax <= 12) {
    return route.precio10a12 || route.precio7a9 || route.precio1a6 || 0;
  }
  return route.precio13a18 || route.precio10a12 || route.precio7a9 || route.precio1a6 || 0;
}

export function calculateAllPricesFromRoute(route: Route): {
  stariaStandard: number;
  stariaVip: number;
  hiaceStandard: number;
  hiaceVip: number;
} {
  const stariaStandard = route.precio1a6 || 0;
  const hiaceStandard = route.precio7a9 || route.precio1a6 || 0;
  return {
    stariaStandard,
    stariaVip: stariaStandard + vipExtraFor(5),
    hiaceStandard,
    hiaceVip: hiaceStandard + vipExtraFor(6),
  };
}

/**
 * La columna `duracion` no viene en un solo formato. La mayoría dice "3 H" o
 * "3,5 H", pero hay filas con "3h", "4H", "5,5H", " 6 H" y —el caso que
 * importa— "2h 30min".
 *
 * La versión anterior hacía `.replace("H", "")` y después parseFloat. Con
 * "2h 30min" no borraba nada (la h es minúscula) y parseFloat cortaba en el
 * primer no-dígito: devolvía 2 horas. Los 30 minutos se perdían en silencio,
 * en las 34 filas con ese formato, tanto en el `duration` de schema.org que
 * lee Google como en el tiempo que ve el cliente en el cotizador. "1h 30min"
 * se reportaba como 1 hora: un tercio menos.
 *
 * Ahora se leen las dos partes explícitamente. Sigue habiendo un fallback de
 * 3 h para nulos, que es lo que hacía antes.
 */
export function parseDurationToMinutes(duracion: string | null): number {
  if (!duracion) return 180;

  // "2h 30min" / "1h 45min": horas y minutos por separado.
  const horasYMinutos = duracion.match(/(\d+)\s*[hH]\s*(\d+)\s*min/);
  if (horasYMinutos) {
    return Number(horasYMinutos[1]) * 60 + Number(horasYMinutos[2]);
  }

  // "45 min" suelto, sin horas.
  const soloMinutos = duracion.match(/^\s*(\d+)\s*min/);
  if (soloMinutos) return Number(soloMinutos[1]);

  // "3 H", "3,5 H", "5,5H", "4h", " 6 H": horas con decimal opcional.
  const horas = duracion.match(/(\d+(?:[.,]\d+)?)/);
  if (!horas) return 180;
  return Math.round(parseFloat(horas[1].replace(",", ".")) * 60);
}

export function formatDuration(duracion: string | null): string {
  if (!duracion) return "3h";
  const total = parseDurationToMinutes(duracion);
  const wholeHours = Math.floor(total / 60);
  const minutes = total % 60;
  if (wholeHours === 0) return minutes + "min";
  if (minutes === 0) return wholeHours + "h";
  return wholeHours + "h " + minutes + "min";
}
