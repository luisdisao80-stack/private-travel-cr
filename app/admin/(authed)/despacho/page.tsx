import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Users, Plane, Baby, Star, CalendarDays, Plus, Check, AlertTriangle } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase-admin";
import type { CartItem } from "@/lib/CartContext";
import { fechaCorta, hoyCR, origenPago, sumarDias, type OrigenPago } from "@/lib/cierre-semanal";
import { hora12, sillasTexto, vueloValido } from "@/lib/hoja-servicio";
import DispatchRow, { type ProviderOption } from "@/components/admin/DispatchRow";
import CancelarViajeButton from "@/components/admin/CancelarViajeButton";
import { cancelBookingAction, removeTramoAction, saveDispatchAction, setDispatchEstadoAction } from "./actions";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ fecha?: string; nueva?: string; aviso?: string }>;

type BookingRow = {
  order_number: string;
  customer_name: string | null;
  status: string | null;
  items: CartItem[] | null;
  tilopay_id: string | null;
  tilopay_response: string | null;
};

type DispatchDb = {
  order_number: string;
  tramo: number;
  provider_id: number | null;
  neto_usd: number | string | null;
  nota: string | null;
  estado: "asignado" | "hoja_enviada";
};

type Tramo = {
  key: string;
  orden: string;
  tramo: number;
  cliente: string;
  status: string;
  pago: OrigenPago;
  /** Tramos de la reserva completa (todos los días), para el botón de cancelar. */
  totalTramos: number;
  it: CartItem;
  d: DispatchDb | null;
};


export default async function DespachoPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha || "") ? (sp.fecha as string) : sumarDias(hoyCR(), 1);
  // Reserva recién creada desde "Agregar viaje manual" (?nueva=PTCR-xxxx).
  const nueva = /^PTCR-[A-Z0-9-]+$/i.test(sp.nueva || "") ? (sp.nueva as string) : null;
  const aviso = nueva && sp.aviso ? String(sp.aviso).slice(0, 300) : null;

  const [bookingsRes, providersRes, dispatchRes] = await Promise.all([
    supabaseAdmin
      .from("bookings")
      .select("order_number,customer_name,status,items,tilopay_id,tilopay_response")
      .in("status", ["approved", "pending"])
      .filter("items", "cs", JSON.stringify([{ date: fecha }])),
    supabaseAdmin
      .from("providers")
      .select("id,nombre,es_planta,factura,vehiculo")
      .eq("activo", true)
      .order("es_planta", { ascending: false })
      .order("nombre"),
    supabaseAdmin
      .from("dispatch")
      .select("order_number,tramo,provider_id,neto_usd,nota,estado")
      .eq("fecha", fecha),
  ]);

  const providers = (providersRes.data as ProviderOption[] | null) || [];
  const dispatchRows = (dispatchRes.data as DispatchDb[] | null) || [];
  const dmap = new Map(dispatchRows.map((d) => [`${d.order_number}#${d.tramo}`, d]));

  const tramos: Tramo[] = [];
  for (const b of (bookingsRes.data as BookingRow[] | null) || []) {
    let idx = 0;
    for (const it of b.items || []) {
      if (it.date !== fecha) continue;
      idx += 1;
      const pago: Tramo["pago"] = origenPago(b);
      tramos.push({
        // Key por item, no por posición en el día: al "Quitar este tramo" el
        // siguiente hereda la posición, y con la key `orden#idx` React le
        // dejaba el estado (chofer, nota) de la fila que se fue hasta recargar.
        key: `${b.order_number}#${it.id || idx}`,
        orden: b.order_number,
        tramo: idx,
        cliente: b.customer_name || "—",
        status: b.status || "",
        pago,
        totalTramos: (b.items || []).length,
        it,
        d: dmap.get(`${b.order_number}#${idx}`) || null,
      });
    }
  }
  tramos.sort((a, b) => (a.it.pickupTime || "").localeCompare(b.it.pickupTime || "") || a.orden.localeCompare(b.orden));

  const enviadas = tramos.filter((t) => t.d?.estado === "hoja_enviada").length;
  const errores = [bookingsRes.error, providersRes.error, dispatchRes.error].filter(Boolean);
  const faltanTablas = errores.some((e) => /relation .* does not exist|schema cache/i.test(e!.message));

  // Asignado = tiene fila en `dispatch` con proveedor. Las dos listas salen
  // de `tramos`, que ya viene ordenado por hora de pickup.
  const pendientes = tramos.filter((t) => !t.d?.provider_id);
  const asignados = tramos.filter((t) => !!t.d?.provider_id);

  // Función (no componente) a propósito: así el <tr> es el mismo elemento en
  // las dos secciones y React conserva el estado al moverlo.
  function filaTramo(t: Tramo) {
    const it = t.it;
    const sillas = sillasTexto(it);
    const vuelo = vueloValido(it.flightNumber);
    const pendiente = t.status !== "approved";
    return (
      <tr
        key={t.key}
        className={`border-t border-adm-border align-top ${pendiente ? "bg-adm-accent/5" : ""}`}
      >
        <td className="px-4 py-3 whitespace-nowrap">
          <div className="font-mono text-base font-bold">{hora12(it.pickupTime || "") || "—"}</div>
          {pendiente && (
            <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-adm-accent/15 text-adm-accent border border-adm-accent/40">
              Pendiente
            </span>
          )}
        </td>
        <td className="px-4 py-3">
          <Link
            href={`/admin/${encodeURIComponent(t.orden)}`}
            className="text-adm-accent hover:text-adm-accent-hover font-mono text-xs"
          >
            {t.orden}
            {t.tramo > 1 ? ` · tramo ${t.tramo}` : ""}
          </Link>
          <div className="font-medium">{t.cliente}</div>
          <div className="text-xs text-adm-faint flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
            <span>
              {it.passengers} pax{it.children ? ` (${it.children} niños)` : ""}
            </span>
            <span>· {it.vehicleName}</span>
            {it.serviceType === "vip" && (
              <span className="inline-flex items-center gap-0.5 text-adm-accent font-bold">
                <Star size={10} /> VIP
              </span>
            )}
            {!!it.extraStopHours && <span>· parada {it.extraStopHours} h</span>}
            {sillas.length > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Baby size={10} /> {sillas.join(", ")}
              </span>
            )}
            {vuelo && (
              <span className="inline-flex items-center gap-0.5">
                <Plane size={10} /> {it.flightNumber}
                {(it as { flightTime?: string }).flightTime ? ` ${hora12((it as { flightTime?: string }).flightTime!)}` : ""}
              </span>
            )}
          </div>
          {/* Viaje apuntado por error (p. ej. un manual duplicado) o tramo que
              el cliente canceló: se resuelve aquí sin ir a la ficha. */}
          <CancelarViajeButton
            orden={t.orden}
            cliente={t.cliente}
            fecha={fecha}
            tramo={t.tramo}
            totalTramos={t.totalTramos}
            resumenTramo={`${hora12(it.pickupTime || "") || "—"} ${it.fromName} → ${it.toName}`}
            cancelAction={cancelBookingAction}
            removeTramoAction={removeTramoAction}
          />
        </td>
        <td className="px-4 py-3 text-xs max-w-[260px]">
          <div className="text-[10px] uppercase tracking-wider text-adm-faint">Recoger en</div>
          <div className="text-adm-text">{it.pickupPlace || it.fromName}</div>
          <div className="text-adm-faint">{it.fromName}</div>
          <div className="text-[10px] uppercase tracking-wider text-adm-faint mt-1.5">Llevar a</div>
          <div className="text-adm-text">{it.dropoffPlace || it.toName}</div>
          <div className="text-adm-faint">
            {it.toName}
            {it.duration ? ` · ${it.duration}` : ""}
          </div>
        </td>
        <td className="px-4 py-3 whitespace-nowrap">
          <span
            className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md border ${
              t.pago === "Pendiente"
                ? "bg-adm-danger/10 text-adm-danger border-adm-danger/30"
                : t.pago === "Web"
                  ? "bg-adm-info/15 text-adm-info border-adm-info/40"
                  : t.pago === "Agencia"
                    ? "bg-adm-accent/15 text-adm-accent border-adm-accent/40"
                    : "bg-adm-ok/15 text-adm-ok border-adm-ok/40"
            }`}
          >
            {t.pago}
          </span>
          <div className="font-mono text-sm mt-1">${Number(it.totalPrice || 0).toFixed(0)}</div>
        </td>
        <td className="px-4 py-3">
          <DispatchRow
            orden={t.orden}
            fecha={fecha}
            tramo={t.tramo}
            pago={t.pago}
            providers={providers}
            initial={{
              provider_id: t.d?.provider_id ?? null,
              neto_usd: t.d?.neto_usd != null ? Number(t.d.neto_usd) : null,
              nota: t.d?.nota || "",
              estado: t.d?.estado ?? null,
            }}
            saveAction={saveDispatchAction}
            estadoAction={setDispatchEstadoAction}
          />
        </td>
      </tr>
    );
  }

  // Dos listas en UNA sola tabla y en UN solo arreglo de filas: "Pendientes
  // de asignar" arriba y "Asignados" abajo. Al guardar, la acción revalida la
  // página y la fila cambia de sección; como la key es la misma y es el mismo
  // arreglo de hermanos, React solo la mueve de lugar y conserva el estado del
  // DispatchRow (el "Guardado", la nota, etc.). Con dos tablas, o con dos
  // `.map()` separados, la fila se desmontaría y perdería eso.
  const filas: ReactNode[] = [];
  if (tramos.length === 0) {
    filas.push(
      <tr key="vacio">
        <td colSpan={5} className="text-center text-adm-faint py-12 text-sm">
          No hay tramos para este día.
        </td>
      </tr>
    );
  } else {
    filas.push(
      <tr key="sec-pendientes" className="border-t border-adm-border bg-adm-accent/10">
        <td colSpan={5} className="px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-adm-accent">
            <AlertTriangle size={14} />
            Pendientes de asignar
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-adm-accent/15 border border-adm-accent/40">
              {pendientes.length}
            </span>
          </div>
        </td>
      </tr>
    );
    if (pendientes.length === 0) {
      filas.push(
        <tr key="sec-pendientes-vacio" className="border-t border-adm-border">
          <td colSpan={5} className="px-4 py-6 text-center text-sm text-adm-ok">
            <span className="inline-flex items-center gap-1.5">
              <Check size={14} /> Todos los viajes del día están asignados.
            </span>
          </td>
        </tr>
      );
    }
    for (const t of pendientes) filas.push(filaTramo(t));

    filas.push(
      <tr key="sec-asignados" className="border-t-2 border-adm-border-strong bg-adm-ok/10">
        <td colSpan={5} className="px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-adm-ok">
            <Check size={14} />
            Asignados
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-adm-ok/15 border border-adm-ok/40">
              {asignados.length}
            </span>
            {enviadas > 0 && (
              <span className="text-xs font-normal text-adm-faint">
                · {enviadas} hoja{enviadas === 1 ? "" : "s"} enviada{enviadas === 1 ? "" : "s"}
              </span>
            )}
          </div>
        </td>
      </tr>
    );
    if (asignados.length === 0) {
      filas.push(
        <tr key="sec-asignados-vacio" className="border-t border-adm-border">
          <td colSpan={5} className="px-4 py-6 text-center text-sm text-adm-faint">
            Todavía no hay viajes asignados. Al guardar un chofer arriba, el viaje pasa aquí.
          </td>
        </tr>
      );
    }
    for (const t of asignados) filas.push(filaTramo(t));
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-4 flex-wrap mb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Despacho</h1>
          <p className="text-xs text-adm-faint mt-1">
            {tramos.length} tramo{tramos.length === 1 ? "" : "s"} · {pendientes.length} sin chofer · {enviadas} hoja{enviadas === 1 ? "" : "s"} enviada{enviadas === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/despacho/proveedores"
            className="inline-flex items-center gap-1.5 text-xs text-adm-muted hover:text-adm-accent border border-adm-border-strong rounded-md px-3 py-2"
          >
            <Users size={13} /> Proveedores ({providers.length})
          </Link>
          <Link
            href={`/admin/despacho/nuevo?fecha=${fecha}`}
            title="Venta por WhatsApp pagada por WeTravel que no tiene reserva en el sistema"
            className="inline-flex items-center gap-1.5 bg-adm-accent hover:bg-adm-accent-hover text-adm-on-accent font-bold text-xs px-3 py-2 rounded-md transition-colors"
          >
            <Plus size={13} /> Agregar viaje manual
          </Link>
        </div>
      </div>

      {nueva && (
        <div className="bg-adm-ok/10 border border-adm-ok/30 text-adm-ok text-sm rounded-md px-3 py-2 mb-4 flex items-start gap-2">
          <Check size={14} className="mt-0.5 shrink-0" />
          <div>
            Reserva{" "}
            <Link href={`/admin/${encodeURIComponent(nueva)}`} className="font-mono font-bold underline">
              {nueva}
            </Link>{" "}
            creada y marcada como pagada por WeTravel. Ya se le puede asignar chofer aquí abajo.
            {aviso && (
              <div className="text-adm-danger mt-1 inline-flex items-start gap-1">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {aviso}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selector de fecha */}
      <form method="GET" className="bg-adm-surface border border-adm-border rounded-xl p-3 mb-6 flex items-center gap-2 flex-wrap">
        <Link
          href={`/admin/despacho?fecha=${sumarDias(fecha, -1)}`}
          className="p-2 rounded-md border border-adm-border-strong hover:border-adm-accent/60 text-adm-muted hover:text-adm-text"
          aria-label="Día anterior"
        >
          <ChevronLeft size={14} />
        </Link>
        <div className="relative">
          <CalendarDays size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-adm-faint pointer-events-none" />
          <input
            key={fecha}
            type="date"
            name="fecha"
            defaultValue={fecha}
            className="bg-adm-bg border border-adm-border-strong focus:border-adm-accent/60 focus:outline-none rounded-md pl-8 pr-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="bg-adm-accent hover:bg-adm-accent-hover text-adm-on-accent font-bold text-xs px-4 py-2 rounded-md transition-colors"
        >
          Ver
        </button>
        <Link
          href={`/admin/despacho?fecha=${sumarDias(fecha, 1)}`}
          className="p-2 rounded-md border border-adm-border-strong hover:border-adm-accent/60 text-adm-muted hover:text-adm-text"
          aria-label="Día siguiente"
        >
          <ChevronRight size={14} />
        </Link>
        <span className="text-sm font-semibold capitalize ml-2">{fechaCorta(fecha)}</span>
        <span className="text-xs text-adm-faint ml-auto flex gap-3">
          <Link href={`/admin/despacho?fecha=${hoyCR()}`} className="hover:text-adm-accent">
            Hoy
          </Link>
          <Link href={`/admin/despacho?fecha=${sumarDias(hoyCR(), 1)}`} className="hover:text-adm-accent">
            Mañana
          </Link>
        </span>
      </form>

      {errores.length > 0 && (
        <div className="bg-adm-danger/10 border border-adm-danger/30 text-adm-danger text-sm rounded-md px-3 py-2 mb-4">
          {faltanTablas ? (
            <>
              Faltan las tablas <code>providers</code> / <code>dispatch</code> en Supabase. Pegá el SQL de{" "}
              <code>scripts/sql-despacho-providers.sql</code> en el editor SQL y recargá.
            </>
          ) : (
            errores.map((e, i) => <div key={i}>{e!.message}</div>)
          )}
        </div>
      )}

      <div className="bg-adm-surface border border-adm-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-adm-surface-2/70 text-xs uppercase tracking-wider text-adm-muted">
              <tr>
                <th className="text-left font-medium px-4 py-3">Hora</th>
                <th className="text-left font-medium px-4 py-3">Reserva · Cliente</th>
                <th className="text-left font-medium px-4 py-3">Tramo</th>
                <th className="text-left font-medium px-4 py-3">Pago</th>
                <th className="text-left font-medium px-4 py-3 min-w-[420px]">Chofer / proveedor</th>
              </tr>
            </thead>
            <tbody>{filas}</tbody>
          </table>
        </div>
      </div>
      <p className="text-[11px] text-adm-faint mt-3">
        Solo reservas aprobadas o pendientes. Las hojas de servicio nunca muestran el teléfono del cliente ni el precio que pagó.
        «Cancelar reserva» la deja como cancelada (se revierte desde la ficha, en Change status); nunca avisa al cliente.
      </p>
    </div>
  );
}
