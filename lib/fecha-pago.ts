// Fecha REAL del pago de una venta por WeTravel (o del sistema viejo).
//
// Convención acordada con Diego (2026-12-06): no hay columna nueva. En la
// tabla `bookings`, `consulted_at` significa "momento en que entró la plata"
// para TODAS las reservas pagadas: Tilopay lo pone solo en el callback, y
// para WeTravel lo ponemos nosotros con el día que el cliente pagó, a las
// 12:00 de Costa Rica (UTC-6 → 18:00Z). Así el dashboard de Analytics, que
// agrupa por `consulted_at`, cuenta cada venta en el mes correcto aunque
// Diego la anote en el admin meses después.
import { hoyCR } from "@/lib/cierre-semanal";

export const FECHA_PAGO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Reservas cuya fecha de pago la pone el admin, no el callback de Tilopay. */
export const PAGOS_FECHADOS_A_MANO = ["paid_via_wetravel", "paid_old_system", "paid_agency"] as const;

/**
 * Venta de agencia (Find My Costa Rica, etc.) que la agencia paga después:
 * la reserva está aprobada y se despacha, pero NO es ingreso. Va con
 * `consulted_at = null`; al cobrar pasa a "paid_agency" con la fecha real.
 */
export const AGENCIA_SIN_PAGAR = "agency_unpaid";
export const PAGADO_POR_AGENCIA = "paid_agency";

/** `YYYY-MM-DD` → timestamp ISO de ese día a las 12:00 hora de Costa Rica. */
export function mediodiaCR(fecha: string): string {
  return `${fecha}T18:00:00.000Z`;
}

/** Día calendario de Costa Rica (`YYYY-MM-DD`) de un timestamp guardado. */
export function diaCR(iso: string): string {
  return new Date(new Date(iso).getTime() - 6 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * Valida una fecha de pago venida de un <input type=date>. Devuelve el
 * mensaje de error, o null si sirve. Rechaza futuro porque nadie paga
 * mañana: casi siempre es un dedo que se fue de mes.
 */
export function errorFechaPago(fecha: string): string | null {
  if (!FECHA_PAGO_RE.test(fecha) || Number.isNaN(new Date(`${fecha}T00:00:00Z`).getTime())) {
    return "La fecha de pago no es válida (formato YYYY-MM-DD)";
  }
  if (fecha > hoyCR()) return "La fecha de pago no puede ser futura";
  return null;
}
