// Lectura de una semana de cierre desde Supabase. Server-only: usa la
// service role, nunca se importa desde un componente de cliente.
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  armarCierre,
  domingoDeLaSemana,
  lunesDeLaSemana,
  type BookingRow,
  type Cierre,
  type DispatchRow,
  type ResumenProveedor,
  type ViajeCierre,
  ventasPlanta,
} from "@/lib/cierre-semanal";

/** Una fila de cierre_pagos: el monto congelado al momento de cerrar. */
export type PagoGuardado = {
  provider_id: number | null;
  proveedor: string;
  es_planta: boolean;
  viajes: number;
  monto_usd: number;
  /** IVA congelado al cerrar (0 si el proveedor no factura). */
  iva_usd: number;
  viajes_con_factura: number;
  viajes_sin_factura: number;
  pagado: boolean;
  pagado_at: string | null;
};

export type SemanaCierre = {
  /** Lo que dicen `dispatch` y `bookings` en este momento. */
  cierre: Cierre;
  cerrado: boolean;
  cerradoAt: string | null;
  /** Vacio si la semana no se ha cerrado. */
  guardado: PagoGuardado[];
  /**
   * La semana esta cerrada pero alguien movio un neto en Despacho despues:
   * lo guardado y lo actual ya no coinciden. No se corrige solo a proposito,
   * porque puede haber un pago hecho contra el monto viejo.
   */
  descuadrado: boolean;
};

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export async function cargarSemana(lunes: string): Promise<SemanaCierre> {
  const domingo = domingoDeLaSemana(lunes);

  const [dispatchRes, cierreRes, pagosRes] = await Promise.all([
    supabaseAdmin
      .from("dispatch")
      .select("order_number,fecha,tramo,provider_id,neto_usd,nota,provider:providers(nombre,es_planta,factura)")
      .gte("fecha", lunes)
      .lte("fecha", domingo),
    supabaseAdmin
      .from("cierres")
      .select("semana_lunes,cerrado_at,total_usd,total_viajes")
      .eq("semana_lunes", lunes)
      .maybeSingle(),
    supabaseAdmin
      .from("cierre_pagos")
      .select("provider_id,proveedor,es_planta,viajes,monto_usd,iva_usd,viajes_con_factura,viajes_sin_factura,pagado,pagado_at")
      .eq("semana_lunes", lunes),
  ]);

  const dispatch = (dispatchRes.data || []) as unknown as DispatchRow[];

  // Las reservas solo de los tramos despachados de la semana.
  const ordenes = [...new Set(dispatch.map((d) => d.order_number))];
  let bookings: BookingRow[] = [];
  if (ordenes.length) {
    const { data } = await supabaseAdmin
      .from("bookings")
      .select("order_number,customer_name,status,items,tilopay_id,tilopay_response")
      .in("order_number", ordenes);
    bookings = (data || []) as unknown as BookingRow[];
  }

  const cierre = armarCierre(lunes, dispatch, bookings);

  const guardado: PagoGuardado[] = (pagosRes.data || []).map((p) => ({
    provider_id: p.provider_id,
    proveedor: p.proveedor,
    es_planta: p.es_planta,
    viajes: p.viajes,
    monto_usd: num(p.monto_usd),
    iva_usd: num(p.iva_usd),
    viajes_con_factura: p.viajes_con_factura,
    viajes_sin_factura: p.viajes_sin_factura,
    pagado: p.pagado,
    pagado_at: p.pagado_at,
  }));

  const cerrado = Boolean(cierreRes.data);
  const totalGuardado = num(cierreRes.data?.total_usd);
  const descuadrado =
    cerrado &&
    (Math.abs(totalGuardado - cierre.totalUsd) > 0.005 ||
      num(cierreRes.data?.total_viajes) !== cierre.totalViajes);

  return {
    cierre,
    cerrado,
    cerradoAt: cierreRes.data?.cerrado_at ?? null,
    guardado,
    descuadrado,
  };
}

/** Lo que se le pago a cada proveedor en un mes ("YYYY-MM"), por semanas cerradas. */
export type MesProveedor = {
  proveedor: string;
  provider_id: number | null;
  viajes: number;
  monto_usd: number;
  iva_usd: number;
  viajes_con_factura: number;
  viajes_sin_factura: number;
  semanas_pagadas: number;
  semanas_pendientes: number;
  /** Chofer de planta: no se le paga neto; interesa cuánto vendió. */
  es_planta: boolean;
  /** Ventas (lo que pagó el cliente) de sus viajes en las semanas cerradas del mes. */
  ventas_usd: number;
};

export async function cargarMes(mes: string): Promise<MesProveedor[]> {
  const [{ data }, ventas] = await Promise.all([
    supabaseAdmin
      .from("cierre_mensual")
      .select("proveedor,provider_id,viajes,monto_usd,iva_usd,viajes_con_factura,viajes_sin_factura,semanas_pagadas,semanas_pendientes")
      .eq("mes", mes),
    cargarVentasPlantaMes(mes),
  ]);

  return (data || [])
    .map((r) => {
      const planta = ventas.get(String(r.provider_id ?? r.proveedor));
      return {
        ...r,
        monto_usd: num(r.monto_usd),
        iva_usd: num(r.iva_usd),
        es_planta: Boolean(planta),
        ventas_usd: planta?.ventasUsd ?? 0,
      };
    })
    .sort((a, z) => z.monto_usd - a.monto_usd || a.proveedor.localeCompare(z.proveedor));
}

/** Ventas de un chofer de planta en las semanas cerradas de un mes. */
export type VentasPlantaMes = { proveedor: string; viajes: number; ventasUsd: number };

/** Primer día del mes siguiente a "YYYY-MM". */
function mesSiguiente(mes: string): string {
  const [y, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

/**
 * Lo que vendieron los choferes de planta en las semanas YA CERRADAS del
 * mes, por proveedor (misma llave que `cierre_mensual`). Igual que en la
 * semana, las ventas no se congelan en `cierre_pagos`: se leen de dispatch y
 * bookings tal como están ahora, solo para los tramos de las semanas
 * cerradas cuyo lunes cae en el mes. Así no hace falta columna nueva y las
 * semanas cerradas antes de este cambio también suman.
 */
export async function cargarVentasPlantaMes(mes: string): Promise<Map<string, VentasPlantaMes>> {
  const porProveedor = new Map<string, VentasPlantaMes>();

  const { data: cerradas } = await supabaseAdmin
    .from("cierres")
    .select("semana_lunes")
    .gte("semana_lunes", `${mes}-01`)
    .lt("semana_lunes", mesSiguiente(mes))
    .order("semana_lunes");
  const lunesCerrados = new Set((cerradas || []).map((c) => c.semana_lunes as string));
  if (!lunesCerrados.size) return porProveedor;

  const lunes = [...lunesCerrados];
  const desde = lunes[0];
  const hasta = domingoDeLaSemana(lunes[lunes.length - 1]);

  // Solo tramos de choferes de planta (join interno con providers). Un mes
  // son a lo sumo ~5 semanas de despacho de planta: lejos del límite de 1000.
  const { data } = await supabaseAdmin
    .from("dispatch")
    .select("order_number,fecha,tramo,provider_id,neto_usd,nota,provider:providers!inner(nombre,es_planta,factura)")
    .eq("provider.es_planta", true)
    .gte("fecha", desde)
    .lte("fecha", hasta);
  // Una semana sin cerrar en medio del mes no cuenta todavía.
  const dispatch = ((data || []) as unknown as DispatchRow[]).filter((d) =>
    lunesCerrados.has(lunesDeLaSemana(d.fecha))
  );
  if (!dispatch.length) return porProveedor;

  const ordenes = [...new Set(dispatch.map((d) => d.order_number))];
  const bookings: BookingRow[] = [];
  for (let i = 0; i < ordenes.length; i += 100) {
    const { data: b } = await supabaseAdmin
      .from("bookings")
      .select("order_number,customer_name,status,items,tilopay_id,tilopay_response")
      .in("order_number", ordenes.slice(i, i + 100));
    bookings.push(...((b || []) as unknown as BookingRow[]));
  }

  for (const r of armarCierre(desde, dispatch, bookings).porProveedor) {
    if (!r.esPlanta) continue;
    porProveedor.set(String(r.providerId ?? r.proveedor), {
      proveedor: r.proveedor,
      viajes: r.viajes,
      ventasUsd: r.ventasUsd,
    });
  }
  return porProveedor;
}

/**
 * El cierre tal como se muestra y se exporta: si la semana ya se cerro, con
 * los montos congelados; si no, con lo que dicen dispatch y bookings ahora.
 * El detalle viaje por viaje es siempre el actual, que es el respaldo.
 */
export function cierreAPagar(s: SemanaCierre): Cierre {
  if (!s.cerrado) return s.cierre;
  // Las ventas (lo que pagó el cliente) no se congelan en cierre_pagos: no
  // son un pago, son una medida de cuánto produce cada chofer de planta. Se
  // toman siempre del cierre actual, con la misma llave que usa el Excel.
  const ventasActuales = new Map(
    s.cierre.porProveedor.map((r) => [String(r.providerId ?? r.proveedor), r.ventasUsd])
  );
  const porProveedor: ResumenProveedor[] = s.guardado
    .map((p) => ({
      providerId: p.provider_id,
      proveedor: p.proveedor,
      esPlanta: p.es_planta,
      viajes: p.viajes,
      montoUsd: p.monto_usd,
      cobraIva: p.iva_usd > 0,
      ivaUsd: p.iva_usd,
      totalUsd: Math.round((p.monto_usd + p.iva_usd) * 100) / 100,
      viajesConFactura: p.viajes_con_factura,
      viajesSinFactura: p.viajes_sin_factura,
      ventasUsd: ventasActuales.get(String(p.provider_id ?? p.proveedor)) ?? 0,
    }))
    .sort((a, z) => z.montoUsd - a.montoUsd || a.proveedor.localeCompare(z.proveedor));

  return {
    ...s.cierre,
    porProveedor,
    totalUsd: porProveedor.reduce((t, r) => t + r.montoUsd, 0),
    totalIvaUsd: porProveedor.reduce((t, r) => t + r.ivaUsd, 0),
    totalAPagarUsd: porProveedor.reduce((t, r) => t + r.totalUsd, 0),
    totalViajes: porProveedor.reduce((t, r) => t + r.viajes, 0),
    totalVentasPlantaUsd: ventasPlanta(porProveedor),
  };
}

/** Mapa proveedor -> ya se le pago, con la misma llave que usa el Excel. */
export function pagadosDe(s: SemanaCierre): Record<string, boolean> {
  const m: Record<string, boolean> = {};
  for (const p of s.guardado) {
    m[String(p.provider_id ?? p.proveedor)] = p.pagado;
  }
  return m;
}

/**
 * El cierre de UN proveedor: su resumen (congelado si la semana está cerrada,
 * en vivo si no) y sus viajes de la semana. `providerId` null es la fila
 * "(sin proveedor)". Devuelve null si ese proveedor no tiene nada esa semana.
 */
export function cierreDeProveedor(
  s: SemanaCierre,
  providerId: number | null
): { resumen: ResumenProveedor; viajes: ViajeCierre[]; pagado: boolean } | null {
  const mismo = (id: number | null) => (providerId == null ? id == null : id === providerId);
  const resumen = cierreAPagar(s).porProveedor.find((r) => mismo(r.providerId));
  if (!resumen) return null;
  const viajes = s.cierre.viajes.filter((v) => mismo(v.providerId));
  const pagado = s.guardado.find((p) => mismo(p.provider_id))?.pagado ?? false;
  return { resumen, viajes, pagado };
}

/** Teléfono de WhatsApp de cada proveedor, por id, para el botón Compartir. */
export async function telefonosProveedores(ids: number[]): Promise<Record<number, string>> {
  const m: Record<number, string> = {};
  if (!ids.length) return m;
  const { data } = await supabaseAdmin.from("providers").select("id,telefono").in("id", ids);
  for (const p of data || []) {
    if (p.telefono) m[p.id] = String(p.telefono);
  }
  return m;
}
