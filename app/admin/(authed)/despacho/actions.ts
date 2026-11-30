"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdminAuthed } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { sendBookingEmails } from "@/lib/email";
import { nextBookingOrderNumber } from "@/lib/booking-number";
import type { CartItem } from "@/lib/CartContext";

async function requireAdmin() {
  if (!(await isAdminAuthed())) redirect("/admin/login");
}

function str(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Guarda (o borra, si no hay proveedor) la asignación de un tramo. */
export async function saveDispatchAction(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const order_number = str(fd, "orden");
  const fecha = str(fd, "fecha");
  const tramo = Math.max(1, parseInt(str(fd, "tramo") || "1", 10) || 1);
  const providerRaw = str(fd, "provider_id");
  const netoRaw = str(fd, "neto").replace(/[$,\s]/g, "");
  const nota = str(fd, "nota");
  const estado = str(fd, "estado") === "hoja_enviada" ? "hoja_enviada" : "asignado";

  if (!order_number || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return { ok: false, error: "Faltan datos del tramo" };
  }

  if (!providerRaw) {
    const { error } = await supabaseAdmin
      .from("dispatch")
      .delete()
      .match({ order_number, fecha, tramo });
    if (error) return { ok: false, error: error.message };
    revalidatePath("/admin/despacho");
    return { ok: true };
  }

  const provider_id = Number(providerRaw);
  const { data: prov, error: provErr } = await supabaseAdmin
    .from("providers")
    .select("id,es_planta")
    .eq("id", provider_id)
    .maybeSingle();
  if (provErr || !prov) return { ok: false, error: "Proveedor no encontrado" };

  let neto_usd: number | null = null;
  if (!prov.es_planta) {
    if (netoRaw === "") return { ok: false, error: "A los externos siempre se les pone el neto" };
    const n = Number(netoRaw);
    if (!Number.isFinite(n) || n <= 0) return { ok: false, error: "Neto inválido" };
    neto_usd = n;
  }

  const { error } = await supabaseAdmin
    .from("dispatch")
    .upsert(
      { order_number, fecha, tramo, provider_id, neto_usd, nota: nota || null, estado },
      { onConflict: "order_number,fecha,tramo" }
    );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/despacho");
  return { ok: true };
}

/** Marca / desmarca "hoja enviada" sin tocar el resto. */
export async function setDispatchEstadoAction(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const order_number = str(fd, "orden");
  const fecha = str(fd, "fecha");
  const tramo = Math.max(1, parseInt(str(fd, "tramo") || "1", 10) || 1);
  const estado = str(fd, "estado") === "hoja_enviada" ? "hoja_enviada" : "asignado";
  const { error } = await supabaseAdmin
    .from("dispatch")
    .update({ estado })
    .match({ order_number, fecha, tramo });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/despacho");
  return { ok: true };
}

// ---------------- Proveedores ----------------

export async function upsertProviderAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const idRaw = str(fd, "id");
  const nombre = str(fd, "nombre");
  if (!nombre) redirect("/admin/despacho/proveedores?error=nombre");
  const row = {
    nombre,
    chat_whatsapp: str(fd, "chat_whatsapp") || null,
    telefono: str(fd, "telefono") || null,
    es_planta: fd.get("es_planta") === "on",
    // Entrega factura electrónica: en los viajes pagados por la web se le suma
    // 13% IVA al neto; en WeTravel no. La hoja de servicio sigue mostrando
    // solo el neto acordado.
    factura: fd.get("factura") === "on",
    vehiculo: str(fd, "vehiculo") || null,
    activo: idRaw ? fd.get("activo") === "on" : true,
    notas: str(fd, "notas") || null,
  };
  const q = idRaw
    ? supabaseAdmin.from("providers").update(row).eq("id", Number(idRaw))
    : supabaseAdmin.from("providers").insert(row);
  const { error } = await q;
  if (error) {
    console.error("[admin] upsertProvider failed:", error);
    redirect(`/admin/despacho/proveedores?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/admin/despacho");
  revalidatePath("/admin/despacho/proveedores");
  redirect("/admin/despacho/proveedores?saved=1");
}

export async function deleteProviderAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(str(fd, "id"));
  if (!id) redirect("/admin/despacho/proveedores");
  // Si ya tiene tramos asignados no se borra: se desactiva, para no perder historial.
  const { count } = await supabaseAdmin
    .from("dispatch")
    .select("id", { count: "exact", head: true })
    .eq("provider_id", id);
  if (count && count > 0) {
    await supabaseAdmin.from("providers").update({ activo: false }).eq("id", id);
    revalidatePath("/admin/despacho/proveedores");
    redirect("/admin/despacho/proveedores?saved=desactivado");
  }
  const { error } = await supabaseAdmin.from("providers").delete().eq("id", id);
  if (error) redirect(`/admin/despacho/proveedores?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/admin/despacho");
  revalidatePath("/admin/despacho/proveedores");
  redirect("/admin/despacho/proveedores?saved=borrado");
}

// ---------------- Viaje manual (venta por WhatsApp pagada por WeTravel) ----------------
//
// Caso real (Lucy Chen, 29-nov y 1-dic-2026): vendido por WhatsApp, pagado por
// link de WeTravel, SIN reserva en el sistema. El despacho solo lista tramos
// de `bookings`, así que el viaje no se podía asignar a chofer, no salía en
// la hoja de servicio, ni en el Excel del día, ni en las confirmaciones.
//
// Solución: crear una reserva REAL en `bookings`, ya aprobada y marcada como
// pagada por WeTravel, con los mismos campos que una reserva del sitio. Así
// entra a todo lo demás (despacho, dump-dia, Excel, correos) sin casos
// especiales.
//
// Regla anti doble conteo: una venta con reserva PTCR nunca se anota también
// en "WeTravel sales". Si ya se había anotado ahí, se vincula (booking_order)
// y deja de sumar en Analytics.

export type ManualResult =
  | { ok: true; orden: string; fecha: string; aviso: string | null }
  | { ok: false; error: string };

type TramoManual = {
  fromName: string;
  toName: string;
  pickupPlace: string;
  dropoffPlace: string;
  date: string;
  pickupTime: string;
  passengers: number;
  children: number;
  infantSeats: number;
  convertibleSeats: number;
  boosterSeats: number;
  vehicleId: "staria" | "hiace" | "maxus";
  serviceType: "standard" | "vip";
  extraStopHours: number;
  flightNumber: string;
  flightTime: string;
  duration: string;
  price: number;
};

const VEHICULOS: Record<TramoManual["vehicleId"], string> = {
  staria: "Hyundai Staria",
  hiace: "Toyota Hiace",
  maxus: "Maxus V90",
};

function entero(v: string, min: number, max: number, def = 0): number {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}

function leerTramo(fd: FormData, i: number): TramoManual | { error: string } | null {
  const get = (f: string) => str(fd, `trips[${i}].${f}`);
  const fromName = get("fromName");
  const toName = get("toName");
  const date = get("date");
  const pickupTime = get("pickupTime");
  // Fila vacía del todo = no existe (el formulario manda los índices seguidos).
  if (!fromName && !toName && !date && !pickupTime && !get("price")) return null;

  const n = i + 1;
  if (!fromName || !toName) return { error: `Tramo ${n}: faltan origen o destino` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: `Tramo ${n}: la fecha no es válida` };
  if (!/^\d{2}:\d{2}$/.test(pickupTime)) return { error: `Tramo ${n}: la hora no es válida` };
  const price = Number(get("price").replace(/[$,\s]/g, ""));
  if (!Number.isFinite(price) || price <= 0) return { error: `Tramo ${n}: falta el precio` };
  const flightTime = get("flightTime");
  if (flightTime && !/^\d{2}:\d{2}$/.test(flightTime)) return { error: `Tramo ${n}: la hora del vuelo no es válida` };

  const passengers = entero(get("passengers"), 1, 18, 1);
  const children = entero(get("children"), 0, passengers, 0);
  const vehicleRaw = get("vehicleId");
  const vehicleId: TramoManual["vehicleId"] =
    vehicleRaw === "hiace" || vehicleRaw === "maxus" || vehicleRaw === "staria"
      ? vehicleRaw
      : passengers <= 5
        ? "staria"
        : passengers <= 9
          ? "hiace"
          : "maxus";

  return {
    fromName,
    toName,
    pickupPlace: get("pickupPlace"),
    dropoffPlace: get("dropoffPlace"),
    date,
    pickupTime,
    passengers,
    children,
    infantSeats: entero(get("infantSeats"), 0, 6),
    convertibleSeats: entero(get("convertibleSeats"), 0, 6),
    boosterSeats: entero(get("boosterSeats"), 0, 6),
    vehicleId,
    serviceType: get("serviceType") === "vip" ? "vip" : "standard",
    extraStopHours: entero(get("extraStopHours"), 0, 12),
    flightNumber: get("flightNumber").toUpperCase(),
    flightTime,
    duration: get("duration"),
    price,
  };
}

export async function createManualBookingAction(fd: FormData): Promise<ManualResult> {
  await requireAdmin();

  const customerName = str(fd, "customerName");
  const customerEmail = str(fd, "customerEmail");
  const customerPhone = str(fd, "customerPhone");
  const notas = str(fd, "notes");
  const externalSaleId = str(fd, "externalSaleId");
  const enviarCorreo = fd.get("sendEmail") === "on";

  if (!customerName) return { ok: false, error: "Falta el nombre del cliente" };
  if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    return { ok: false, error: "El correo no parece válido" };
  }
  if (enviarCorreo && !customerEmail) {
    return { ok: false, error: "Para mandar la confirmación hace falta el correo del cliente" };
  }

  const tramos: TramoManual[] = [];
  for (let i = 0; i < 20; i++) {
    const t = leerTramo(fd, i);
    if (t === null) break;
    if ("error" in t) return { ok: false, error: t.error };
    tramos.push(t);
  }
  if (!tramos.length) return { ok: false, error: "Hay que poner al menos un tramo" };

  const totalUsd = Math.round(tramos.reduce((s, t) => s + t.price, 0) * 100) / 100;

  // Si se va a vincular una venta de "WeTravel sales", comprobar ANTES de
  // crear la reserva que existe y que no está ya vinculada a otra.
  if (externalSaleId) {
    const { data: venta, error } = await supabaseAdmin
      .from("external_sales")
      .select("id, booking_order")
      .eq("id", externalSaleId)
      .maybeSingle();
    if (error && /booking_order/i.test(error.message)) {
      return {
        ok: false,
        error: "Falta la columna booking_order en external_sales: pegá scripts/sql-despacho-iva-viaje-manual.sql en Supabase.",
      };
    }
    if (error || !venta) return { ok: false, error: "No encontré esa venta en WeTravel sales" };
    if (venta.booking_order) {
      return { ok: false, error: `Esa venta ya está vinculada a la reserva ${venta.booking_order}` };
    }
  }

  const orderNumber = await nextBookingOrderNumber();
  const hoy = new Date(Date.now() - 6 * 3600 * 1000).toISOString().slice(0, 10);

  const items = tramos.map((t, idx) => ({
    id: `${orderNumber}-${idx + 1}`,
    fromName: t.fromName,
    toName: t.toName,
    pickupPlace: t.pickupPlace || t.fromName,
    dropoffPlace: t.dropoffPlace || t.toName,
    date: t.date,
    pickupTime: t.pickupTime,
    passengers: t.passengers,
    children: t.children,
    infantSeats: t.infantSeats,
    convertibleSeats: t.convertibleSeats,
    boosterSeats: t.boosterSeats,
    vehicleId: t.vehicleId,
    vehicleName: VEHICULOS[t.vehicleId],
    serviceType: t.serviceType,
    extraStopHours: t.extraStopHours,
    flightNumber: t.flightNumber || undefined,
    flightTime: t.flightTime || undefined,
    basePrice: t.price,
    totalPrice: t.price,
    duration: t.duration || null,
  }));

  const firstFlight = tramos.find((t) => t.flightNumber)?.flightNumber ?? null;
  const notaSistema =
    `Venta por WhatsApp pagada por WeTravel (viaje manual, anotado en el admin el ${hoy}).` +
    (externalSaleId ? " Reemplaza una anotación de WeTravel sales (vinculada, no se suma dos veces)." : "");
  const notes = [notas, notaSistema].filter(Boolean).join("\n\n");

  const { error: insertErr } = await supabaseAdmin.from("bookings").insert({
    order_number: orderNumber,
    customer_name: customerName,
    // La columna no acepta NULL (ninguna reserva lo tiene): sin correo se guarda
    // vacío, igual que las reservas antiguas sin correo. lib/email y el cron
    // de recordatorios saltan el envío al cliente cuando está vacío.
    customer_email: customerEmail || "",
    customer_phone: customerPhone || "",
    flight_number: firstFlight,
    notes,
    items,
    total_usd: totalUsd,
    currency: "USD",
    status: "approved",
    kind: "shuttle",
    created_by_admin: true,
    tilopay_response: "paid_via_wetravel",
    consulted_at: new Date().toISOString(),
  });
  if (insertErr) {
    console.error("[admin] createManualBooking insert failed:", insertErr);
    return { ok: false, error: insertErr.message };
  }

  const avisos: string[] = [];

  if (externalSaleId) {
    const { error } = await supabaseAdmin
      .from("external_sales")
      .update({ booking_order: orderNumber })
      .eq("id", externalSaleId)
      .is("booking_order", null);
    if (error) {
      console.error("[admin] createManualBooking link sale failed:", error);
      avisos.push("La reserva se creó, pero no se pudo vincular la venta de WeTravel sales: revisá que no se sume dos veces.");
    }
  }

  if (enviarCorreo && customerEmail) {
    try {
      await sendBookingEmails({
        orderNumber,
        customerName,
        customerEmail,
        customerPhone: customerPhone || null,
        totalUsd,
        authCode: null,
        cardLast4: null,
        items: items as unknown as CartItem[],
        notes,
      });
    } catch (e) {
      console.error("[admin] createManualBooking email failed:", e);
      avisos.push("La reserva se creó, pero el correo de confirmación no salió. Usá “Resend confirmation email” en la reserva.");
    }
  }

  revalidatePath("/admin");
  revalidatePath("/admin/despacho");
  revalidatePath("/admin/wetravel");
  revalidatePath("/admin/analytics");
  revalidatePath(`/admin/${orderNumber}`);

  const primeraFecha = [...tramos].sort((a, b) => a.date.localeCompare(b.date))[0].date;
  return { ok: true, orden: orderNumber, fecha: primeraFecha, aviso: avisos.join(" ") || null };
}
