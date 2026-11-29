// Ventas anotadas a mano en "WeTravel sales" (tabla external_sales).
//
// Regla anti doble conteo: una venta que después se metió como reserva PTCR
// (viaje manual del despacho) queda vinculada en `booking_order` y DEJA de
// sumar en Analytics y en los totales de WeTravel sales, porque la reserva ya
// la cuenta. Nunca se borra: queda el rastro de cuándo se anotó.
//
// Si todavía no se pegó el SQL que agrega `booking_order`, la consulta cae a
// la lista de columnas vieja y todas las ventas se tratan como no vinculadas.
import { supabaseAdmin } from "@/lib/supabase-admin";

export type ExternalSale = {
  id: string;
  source: string | null;
  amount_usd: number | string | null;
  /** "YYYY-MM-DD", día calendario de Costa Rica. */
  sale_date: string;
  customer_name: string | null;
  route: string | null;
  notes: string | null;
  /** Reserva PTCR que reemplaza esta anotación; null = cuenta como venta aparte. */
  booking_order: string | null;
};

const COLS = "id, source, amount_usd, sale_date, customer_name, route, notes";

export async function cargarVentasExternas(opts: { desde?: string } = {}): Promise<{
  ventas: ExternalSale[];
  error: string | null;
  /** false si la columna booking_order todavía no existe en la base. */
  conVinculo: boolean;
}> {
  const consulta = (cols: string) => {
    let q = supabaseAdmin.from("external_sales").select(cols);
    if (opts.desde) q = q.gte("sale_date", opts.desde);
    return q.order("sale_date", { ascending: false }).order("created_at", { ascending: false });
  };

  let { data, error } = await consulta(`${COLS}, booking_order`);
  let conVinculo = true;
  if (error && /booking_order/i.test(error.message)) {
    conVinculo = false;
    ({ data, error } = await consulta(COLS));
  }
  if (error) return { ventas: [], error: error.message, conVinculo };

  const ventas = ((data as unknown as Partial<ExternalSale>[]) || []).map((v) => ({
    id: String(v.id),
    source: v.source ?? null,
    amount_usd: v.amount_usd ?? null,
    sale_date: String(v.sale_date ?? ""),
    customer_name: v.customer_name ?? null,
    route: v.route ?? null,
    notes: v.notes ?? null,
    booking_order: v.booking_order ?? null,
  }));
  return { ventas, error: null, conVinculo };
}

export function montoVenta(v: Pick<ExternalSale, "amount_usd">): number {
  const n = typeof v.amount_usd === "number" ? v.amount_usd : parseFloat(String(v.amount_usd ?? ""));
  return Number.isFinite(n) ? n : 0;
}
