// Tramos (viajes) de un día, leídos de `bookings.items[]`.
//
// Lo comparten /admin/despacho (la tabla con chofer, pago y acciones) y
// /admin/despacho/imprimir (la hoja del día, solo con la info del viaje).
// Va en un solo sitio para que las dos vistas muestren exactamente los
// mismos viajes: mismo filtro de estado, mismo orden, misma numeración de
// tramo (que es la que usa la tabla `dispatch` para enlazar el chofer).

import { supabaseAdmin } from "@/lib/supabase-admin";
import type { CartItem } from "@/lib/CartContext";
import { origenPago, type OrigenPago } from "@/lib/cierre-semanal";

export type BookingDia = {
  order_number: string;
  customer_name: string | null;
  status: string | null;
  items: CartItem[] | null;
  tilopay_id: string | null;
  tilopay_response: string | null;
};

export type TramoDia = {
  /** Única por item, no por posición en el día (ver comentario abajo). */
  key: string;
  orden: string;
  /** Posición del tramo dentro del día (1, 2…); es la que guarda `dispatch`. */
  tramo: number;
  cliente: string;
  status: string;
  pago: OrigenPago;
  /** Tramos de la reserva completa (todos los días), para el botón de cancelar. */
  totalTramos: number;
  it: CartItem;
};

export async function cargarTramosDia(
  fecha: string
): Promise<{ tramos: TramoDia[]; error: { message: string } | null }> {
  const res = await supabaseAdmin
    .from("bookings")
    .select("order_number,customer_name,status,items,tilopay_id,tilopay_response")
    .in("status", ["approved", "pending"])
    .filter("items", "cs", JSON.stringify([{ date: fecha }]));

  const tramos: TramoDia[] = [];
  for (const b of (res.data as BookingDia[] | null) || []) {
    let idx = 0;
    for (const it of b.items || []) {
      if (it.date !== fecha) continue;
      idx += 1;
      tramos.push({
        // Key por item, no por posición en el día: al "Quitar este tramo" el
        // siguiente hereda la posición, y con la key `orden#idx` React le
        // dejaba el estado (chofer, nota) de la fila que se fue hasta recargar.
        key: `${b.order_number}#${it.id || idx}`,
        orden: b.order_number,
        tramo: idx,
        cliente: b.customer_name || "—",
        status: b.status || "",
        pago: origenPago(b),
        totalTramos: (b.items || []).length,
        it,
      });
    }
  }
  tramos.sort(
    (a, b) => (a.it.pickupTime || "").localeCompare(b.it.pickupTime || "") || a.orden.localeCompare(b.orden)
  );

  return { tramos, error: res.error ? { message: res.error.message } : null };
}
