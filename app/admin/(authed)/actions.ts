"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { clearAdminSession, isAdminAuthed } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase-admin";
import {
  sendBookingCustomerEmailOnly,
  sendBookingUpdateEmails,
  sendPaymentRequestEmail,
} from "@/lib/email";
import { siteConfig } from "@/lib/site-config";
import { generatePaymentToken } from "@/lib/payment-token";
import { nextBookingOrderNumber } from "@/lib/booking-number";
import type { CartItem } from "@/lib/CartContext";
import {
  errorFechaPago,
  mediodiaCR,
  PAGOS_FECHADOS_A_MANO,
  AGENCIA_SIN_PAGAR,
  PAGADO_POR_AGENCIA,
} from "@/lib/fecha-pago";

export async function logoutAction(): Promise<void> {
  await clearAdminSession();
  redirect("/admin/login");
}

/**
 * Log a WeTravel (external platform) sale so the analytics dashboard can show
 * the TRUE combined total (website + WeTravel), not just the website portion.
 *
 * WeTravel payments never touch the bookings table — they're collected on a
 * separate platform — so Diego enters them here by hand. Stored in the
 * `external_sales` table, folded into the aggregator by sale_date.
 *
 * `saleDate` is a plain YYYY-MM-DD CR calendar date (from a <input type=date>).
 * We store it as-is (a DATE column), NOT a timestamp, because "the day the
 * money came in" is all the dashboard needs and it dodges timezone drift.
 */
export async function createExternalSaleAction(
  formData: FormData
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const amountRaw = String(formData.get("amountUsd") ?? "").trim();
  const saleDate = String(formData.get("saleDate") ?? "").trim();
  const customerName = String(formData.get("customerName") ?? "").trim();
  const route = String(formData.get("route") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount <= 0) {
    redirect("/admin/wetravel?error=amount");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate)) {
    redirect("/admin/wetravel?error=date");
  }

  const { error } = await supabaseAdmin.from("external_sales").insert({
    source: "wetravel",
    amount_usd: amount,
    sale_date: saleDate,
    customer_name: customerName || null,
    route: route || null,
    notes: notes || null,
  });

  if (error) {
    console.error("[admin] createExternalSale insert failed:", error);
    redirect("/admin/wetravel?error=save");
  }

  revalidatePath("/admin/wetravel");
  revalidatePath("/admin/analytics");
  redirect("/admin/wetravel?saved=1");
}

/**
 * Delete a WeTravel sale the operator logged by mistake. Hard delete is fine:
 * these are manually-entered figures with no downstream references (no emails,
 * no payment records), so there's nothing to soft-delete for.
 */
export async function deleteExternalSaleAction(
  formData: FormData
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  const { error } = await supabaseAdmin
    .from("external_sales")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[admin] deleteExternalSale failed:", error);
    return;
  }

  revalidatePath("/admin/wetravel");
  revalidatePath("/admin/analytics");
  redirect("/admin/wetravel?deleted=1");
}

const ALLOWED_STATUSES = new Set([
  "pending",
  "approved",
  "completed",
  "cancelled",
]);

export async function updateBookingStatusAction(
  formData: FormData
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  if (!orderNumber || !ALLOWED_STATUSES.has(status)) {
    return;
  }

  const { error } = await supabaseAdmin
    .from("bookings")
    .update({ status })
    .eq("order_number", orderNumber);

  if (error) {
    console.error("[admin] updateBookingStatus failed:", error);
    return;
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${orderNumber}`);
}

// Validate the YYYY-MM-DD shape — defensive against pasted garbage. We
// don't validate the calendar date itself (Feb 30 etc.) because the
// browser date picker already does, and the rare manual-entry edge
// case isn't worth a calendar library on the server.
function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}
function isValidTime(s: string): boolean {
  return /^\d{2}:\d{2}$/.test(s);
}

/**
 * Corrige la fecha REAL de pago de una reserva pagada por WeTravel, por una
 * agencia o del sistema viejo. Guarda `consulted_at` = ese día a las 12:00 de Costa Rica
 * (convención de lib/fecha-pago.ts) para que Analytics cuente la venta en el
 * mes en que entró la plata y no en el día en que Diego la marcó pagada.
 *
 * NO toca reservas pagadas por web: ahí `consulted_at` lo puso el callback
 * de Tilopay en el momento exacto del pago y ya es la fecha real.
 */
export async function updatePaidAtAction(formData: FormData): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const paidAt = String(formData.get("paidAt") ?? "").trim();
  if (!orderNumber) return;
  if (errorFechaPago(paidAt)) {
    redirect(`/admin/${orderNumber}?error=paid-at`);
  }

  const { data: row, error: readErr } = await supabaseAdmin
    .from("bookings")
    .select("status, tilopay_response")
    .eq("order_number", orderNumber)
    .maybeSingle();
  if (readErr || !row) {
    console.error("[admin] updatePaidAt read failed:", readErr);
    return;
  }
  const fechadoAMano = (PAGOS_FECHADOS_A_MANO as readonly string[]).includes(
    String(row.tilopay_response ?? ""),
  );
  if (row.status !== "approved" || !fechadoAMano) {
    redirect(`/admin/${orderNumber}?error=paid-at`);
  }

  const { error: writeErr } = await supabaseAdmin
    .from("bookings")
    .update({ consulted_at: mediodiaCR(paidAt) })
    .eq("order_number", orderNumber);
  if (writeErr) {
    console.error("[admin] updatePaidAt write failed:", writeErr);
    return;
  }

  revalidatePath("/admin");
  revalidatePath("/admin/analytics");
  revalidatePath(`/admin/${orderNumber}`);
  redirect(`/admin/${orderNumber}?saved=paid-at`);
}

/**
 * La agencia (Find My Costa Rica, etc.) ya nos pagó una venta que estaba
 * "agency_unpaid": pasa a "paid_agency" con `consulted_at` = el día real del
 * pago a las 12:00 CR, y desde ahí Analytics la cuenta como ingreso.
 */
export async function markAgencyPaidAction(formData: FormData): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const paidAt = String(formData.get("paidAt") ?? "").trim();
  if (!orderNumber) return;
  if (errorFechaPago(paidAt)) {
    redirect(`/admin/${orderNumber}?error=paid-at`);
  }

  // Solo la primera llamada encuentra la fila sin pagar: repetir no la mueve.
  const { data: updated, error: writeErr } = await supabaseAdmin
    .from("bookings")
    .update({ tilopay_response: PAGADO_POR_AGENCIA, consulted_at: mediodiaCR(paidAt) })
    .eq("order_number", orderNumber)
    .eq("status", "approved")
    .eq("tilopay_response", AGENCIA_SIN_PAGAR)
    .select("order_number");
  if (writeErr) {
    console.error("[admin] markAgencyPaid write failed:", writeErr);
    return;
  }
  if (!updated || updated.length === 0) {
    redirect(`/admin/${orderNumber}?error=paid-at`);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/analytics");
  revalidatePath(`/admin/${orderNumber}`);
  redirect(`/admin/${orderNumber}?saved=agency-paid`);
}

/**
 * Edit the date + time of a single trip inside a booking's items[] array.
 *
 * The items column is JSONB, so to "patch one element" we round-trip:
 * SELECT the array, mutate the target index, UPDATE with the full array.
 * Postgres has jsonb_set for this in a single statement but the SDK
 * doesn't expose it cleanly, and the SELECT+UPDATE pair is ~30ms total
 * on a row this small — fine for an admin edit that happens manually.
 *
 * Use case: customer messaged Diego asking to push their pickup back
 * a day or fix the time they entered wrong. Before this action existed
 * Diego had to email me to run raw SQL, which was slow and lossy.
 *
 * IMPORTANT — email behavior changed 2026-06-24:
 * This action ONLY saves the DB change. It does NOT email the customer.
 * Diego explicitly asked for this split because the auto-email made
 * iterative edits dangerous — every typo or in-progress change blasted
 * the customer with a "your booking changed" email. Now the flow is:
 *   1) Save change  → trip updated in DB, no email
 *   2) Verify it's right
 *   3) Click "Notify customer" → sendTripUpdateEmailAction fires the email
 * If you ever re-add the auto-send, talk to Diego first — he'll be mad.
 */
export async function updateTripDateTimeAction(
  formData: FormData
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const tripIndex = parseInt(String(formData.get("tripIndex") ?? ""), 10);
  const date = String(formData.get("date") ?? "").trim();
  const pickupTime = String(formData.get("pickupTime") ?? "").trim();

  if (!orderNumber || Number.isNaN(tripIndex) || tripIndex < 0) return;
  if (!isValidDate(date) || !isValidTime(pickupTime)) return;

  // Fetch only the items column — we used to also grab customer fields
  // for the auto-email, but that send moved out to a separate manual
  // action (sendTripUpdateEmailAction). Keeps this round-trip lean.
  const { data: row, error: readErr } = await supabaseAdmin
    .from("bookings")
    .select("items")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (readErr || !row) {
    console.error("[admin] updateTripDateTime read failed:", readErr);
    return;
  }

  const items = Array.isArray(row.items)
    ? (row.items as Record<string, unknown>[])
    : [];
  if (tripIndex >= items.length) {
    console.error(
      `[admin] updateTripDateTime: tripIndex ${tripIndex} out of range for order ${orderNumber}`,
    );
    return;
  }

  // Mutate the target trip in place, then write the whole items array
  // back. We DON'T touch the rest of the trip object so child seats,
  // flight info, addresses, service tier all survive untouched.
  items[tripIndex] = {
    ...items[tripIndex],
    date,
    pickupTime,
  };

  const { error: writeErr } = await supabaseAdmin
    .from("bookings")
    .update({ items })
    .eq("order_number", orderNumber);

  if (writeErr) {
    console.error("[admin] updateTripDateTime write failed:", writeErr);
    return;
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${orderNumber}`);

  // Redirect back to the detail page with a "saved" flag so the UI can
  // surface a green confirmation banner + a CTA to send the update
  // email. Using a query string + redirect is the simplest way to pass
  // one-shot state from a server action without persisting it anywhere.
  redirect(`/admin/${orderNumber}?saved=trip-${tripIndex}`);
}

// Allow-list of trip fields the address editor can mutate. Kept literal
// so a typo in the client can't sneak an arbitrary key into the JSONB
// items[] row (e.g. writing to `passengers` via this action). Any value
// outside this set is a silent no-op.
const EDITABLE_ADDRESS_FIELDS = new Set(["pickupPlace", "dropoffPlace"]);

/**
 * Edit ONLY the pickupPlace or dropoffPlace of a single trip inside a
 * booking's items[] JSONB. Scoped deliberately — fromName / toName /
 * date / passengers are NOT touchable through this path, because those
 * fields feed price, route pairing, and calendar events and changing
 * them safely is a bigger surface than a copy-fix.
 *
 * Use case (Diego, 2026-07-20): a customer wrote
 *   pickupPlace = "the yellow house near the church, calle 12"
 * and Diego needs to swap it for the actual Marriott address so the
 * driver's WhatsApp trip sheet is unambiguous. Before this action the
 * only way was raw SQL against the JSONB items column.
 *
 * Silent-update by design — no email is sent when saving. If Diego wants
 * to notify the customer he uses the existing "Notify customer of
 * changes" or "Resend confirmation" buttons on the same page. This
 * mirrors the same split we made for updateTripDateTimeAction on
 * 2026-06-24 (auto-send made iterative edits dangerous).
 *
 * Works for past trips too (no date guard) — sometimes an address gets
 * corrected retroactively for reconciliation with the driver's log.
 */
export async function updateTripAddressAction(
  formData: FormData,
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const tripIndex = parseInt(String(formData.get("tripIndex") ?? ""), 10);
  const field = String(formData.get("field") ?? "").trim();
  // Trim edges but don't collapse internal whitespace — an address like
  // "17662  Tide Line Drive" is technically ugly but not wrong, and
  // rewriting it silently would surprise the operator.
  const newValue = String(formData.get("newValue") ?? "").trim();

  if (!orderNumber || Number.isNaN(tripIndex) || tripIndex < 0) return;
  if (!EDITABLE_ADDRESS_FIELDS.has(field)) return;

  const { data: row, error: readErr } = await supabaseAdmin
    .from("bookings")
    .select("items")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (readErr || !row) {
    console.error("[admin] updateTripAddress read failed:", readErr);
    return;
  }

  const items = Array.isArray(row.items)
    ? (row.items as Record<string, unknown>[])
    : [];
  if (tripIndex >= items.length) {
    console.error(
      `[admin] updateTripAddress: tripIndex ${tripIndex} out of range for order ${orderNumber}`,
    );
    return;
  }

  // Empty value → fall back to the location name (fromName for pickup,
  // toName for dropoff). Matches the customer form convention in
  // createQuoteAction above (`pickupPlace: t.pickupPlace || t.fromName`)
  // so a cleared field never renders as literally empty in downstream
  // emails / PDFs / driver sheets.
  const fallbackKey = field === "pickupPlace" ? "fromName" : "toName";
  const fallback = String(items[tripIndex][fallbackKey] ?? "");
  const finalValue = newValue || fallback;

  items[tripIndex] = {
    ...items[tripIndex],
    [field]: finalValue,
  };

  const { error: writeErr } = await supabaseAdmin
    .from("bookings")
    .update({ items })
    .eq("order_number", orderNumber);

  if (writeErr) {
    console.error("[admin] updateTripAddress write failed:", writeErr);
    return;
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${orderNumber}`);
}

/**
 * Edit the flight number of a single trip inside a booking's items[]
 * JSONB (Diego 2026-10-06: "en el admin necesito poder modificar el
 * numero de vuelo"). Customers often book without a flight number and
 * send it later by email/WhatsApp — before this action the only way to
 * record it was raw SQL against the JSONB items column.
 *
 * Same contract as updateTripAddressAction: DB-only save, no email is
 * sent (the 2026-06-24 rule — auto-sends on iterative edits bombard the
 * customer). Diego uses "Resend confirmation" / "Notify customer of
 * changes" when he wants the customer to see the updated details.
 *
 * Also keeps the legacy top-level bookings.flight_number column in sync
 * (first trip that has a flight), mirroring what createQuoteAction does
 * on insert, so the header "Flight" row and any legacy reader stay
 * consistent with the per-trip values.
 */
export async function updateTripFlightAction(
  formData: FormData,
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const tripIndex = parseInt(String(formData.get("tripIndex") ?? ""), 10);
  // Uppercase for consistency with airline convention ("dl 619" → "DL 619");
  // empty string is legal and means "clear the flight number".
  const newValue = String(formData.get("newValue") ?? "")
    .trim()
    .toUpperCase();

  if (!orderNumber || Number.isNaN(tripIndex) || tripIndex < 0) return;

  const { data: row, error: readErr } = await supabaseAdmin
    .from("bookings")
    .select("items")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (readErr || !row) {
    console.error("[admin] updateTripFlight read failed:", readErr);
    return;
  }

  const items = Array.isArray(row.items)
    ? (row.items as Record<string, unknown>[])
    : [];
  if (tripIndex >= items.length) {
    console.error(
      `[admin] updateTripFlight: tripIndex ${tripIndex} out of range for order ${orderNumber}`,
    );
    return;
  }

  // Spread keeps every other trip field untouched (dates, addresses,
  // child seats, service tier). undefined drops the key on serialize,
  // which is how trips without a flight are stored by the booking flow.
  items[tripIndex] = {
    ...items[tripIndex],
    flightNumber: newValue || undefined,
  };

  const firstFlight =
    (items.find((t) => t.flightNumber)?.flightNumber as string | undefined) ??
    null;

  const { error: writeErr } = await supabaseAdmin
    .from("bookings")
    .update({ items, flight_number: firstFlight })
    .eq("order_number", orderNumber);

  if (writeErr) {
    console.error("[admin] updateTripFlight write failed:", writeErr);
    return;
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${orderNumber}`);
}

/**
 * Eliminar UN viaje de los items[] de una reserva (Diego 2026-09-15:
 * "que en el admin yo pueda eliminar un viaje y mandar el update en los
 * viajes que yo les hago a los clientes"). Caso típico: cotización
 * multi-viaje donde el cliente después dice "el tramo de vuelta ya no
 * lo ocupamos".
 *
 * Recalcula total_usd sumando el totalPrice de los viajes que quedan —
 * si la reserva está pendiente con link de pago, el link cobra el total
 * que esté en la base al momento del clic (start-from-token lee la
 * fila), así que el cliente paga el monto nuevo sin regenerar nada.
 *
 * Mismo contrato que updateTripDateTimeAction: guarda SOLO en la base,
 * NO manda correo (la regla del 2026-06-24 — los envíos automáticos en
 * ediciones iterativas bombardeaban al cliente). Después Diego usa el
 * botón "Notify customer of changes" para mandar el update.
 *
 * Nunca borra el último viaje: una reserva con 0 viajes es basura en
 * todos los lectores (correos, PDFs, recordatorios). Para matar la
 * reserva completa está el cambio de status a cancelled.
 */
export async function deleteTripAction(formData: FormData): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const tripIndex = parseInt(String(formData.get("tripIndex") ?? ""), 10);
  if (!orderNumber || Number.isNaN(tripIndex) || tripIndex < 0) return;

  const { data: row, error: readErr } = await supabaseAdmin
    .from("bookings")
    .select("items")
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (readErr || !row) {
    console.error("[admin] deleteTrip read failed:", readErr);
    return;
  }

  const items = Array.isArray(row.items)
    ? (row.items as Record<string, unknown>[])
    : [];
  if (tripIndex >= items.length) {
    console.error(
      `[admin] deleteTrip: tripIndex ${tripIndex} out of range for order ${orderNumber}`,
    );
    return;
  }
  if (items.length <= 1) {
    console.error(
      `[admin] deleteTrip: refusing to delete the only trip of ${orderNumber} — cancel the booking instead`,
    );
    return;
  }

  const remaining = items.filter((_, i) => i !== tripIndex);
  const newTotal = remaining.reduce((sum, it) => {
    const p = Number(it.totalPrice);
    return sum + (Number.isFinite(p) ? p : 0);
  }, 0);

  const { error: writeErr } = await supabaseAdmin
    .from("bookings")
    .update({ items: remaining, total_usd: newTotal })
    .eq("order_number", orderNumber);

  if (writeErr) {
    console.error("[admin] deleteTrip write failed:", writeErr);
    return;
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${orderNumber}`);
  redirect(`/admin/${orderNumber}?saved=trip-deleted`);
}

/**
 * Manually fire the "your booking has been updated" email after Diego
 * edits a trip's date / time. Split out from updateTripDateTimeAction
 * on 2026-06-24 so iterative edits never accidentally email the
 * customer mid-change. Diego triggers this from a dedicated button
 * on the booking detail page once he's confirmed the changes are right.
 *
 * Sends sendBookingUpdateEmails (not sendBookingEmails) — the template
 * is worded as "your booking has been UPDATED, here are the new
 * details" rather than the original "booking confirmed" copy.
 */
export async function sendTripUpdateEmailAction(
  formData: FormData,
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  if (!orderNumber) return;

  const { data: row, error } = await supabaseAdmin
    .from("bookings")
    .select(
      "items, customer_name, customer_email, customer_phone, total_usd, tilopay_auth, tilopay_last4, notes",
    )
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (error || !row) {
    console.error("[admin] sendTripUpdateEmail read failed:", error);
    return;
  }
  if (!row.customer_email) {
    console.error(
      `[admin] sendTripUpdateEmail: order ${orderNumber} has no customer_email`,
    );
    return;
  }

  const items = Array.isArray(row.items)
    ? (row.items as unknown as CartItem[])
    : [];

  try {
    await sendBookingUpdateEmails({
      orderNumber,
      customerName: row.customer_name ?? "",
      customerEmail: row.customer_email,
      customerPhone: row.customer_phone ?? null,
      totalUsd: Number(row.total_usd ?? 0),
      authCode: row.tilopay_auth ?? null,
      cardLast4: row.tilopay_last4 ?? null,
      items,
      notes: row.notes ?? null,
    });
  } catch (e) {
    console.error("[admin] sendTripUpdateEmail send threw:", e);
  }

  // Redirect back with a "sent" flag so the UI can flip the banner
  // from "saved, notify customer?" to "✅ customer notified".
  redirect(`/admin/${orderNumber}?sent=update`);
}

/**
 * Manually re-fire the original "Booking Confirmed" email for a booking
 * that didn't reach the customer. Most common cause: aggressive spam
 * filters at MSN / Hotmail / Outlook silently dropped the first send.
 * Now that EMAIL_FROM points at the verified privatetravelcr.com domain
 * (2026-06-20), the second send usually lands in the inbox cleanly.
 *
 * Diego triggers this from the admin booking detail page when a
 * customer messages him saying "I never got the confirmation", or after
 * he edits a pickup/dropoff address and wants the customer to have the
 * refreshed details.
 *
 * IMPORTANT (2026-07-20): this path is CUSTOMER-ONLY. It uses
 * sendBookingCustomerEmailOnly, which skips the internal "🚐 New
 * booking" ping to Diego's inbox. Diego already saw the original
 * booking; a manual resend is by definition NOT a new booking, and
 * getting a duplicate ping every time an address was corrected was
 * training him to ignore the alerts. Only allowed on approved bookings
 * — resending a pending/cancelled confirmation would be misleading.
 */
export async function resendConfirmationEmailAction(
  formData: FormData,
): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  if (!orderNumber) return;

  const { data: row, error } = await supabaseAdmin
    .from("bookings")
    .select(
      "items, customer_name, customer_email, customer_phone, total_usd, tilopay_auth, tilopay_last4, notes, status",
    )
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (error || !row) {
    console.error("[admin] resendConfirmation read failed:", error);
    return;
  }
  if (!row.customer_email) {
    console.error(
      `[admin] resendConfirmation: order ${orderNumber} has no customer_email`,
    );
    return;
  }
  if (row.status !== "approved") {
    console.error(
      `[admin] resendConfirmation: refusing to resend on status "${row.status}" for ${orderNumber}`,
    );
    return;
  }

  const items = Array.isArray(row.items)
    ? (row.items as unknown as CartItem[])
    : [];

  try {
    await sendBookingCustomerEmailOnly({
      orderNumber,
      customerName: row.customer_name ?? "",
      customerEmail: row.customer_email,
      customerPhone: row.customer_phone ?? null,
      totalUsd: Number(row.total_usd ?? 0),
      authCode: row.tilopay_auth ?? null,
      cardLast4: row.tilopay_last4 ?? null,
      items,
      notes: row.notes ?? null,
    });
  } catch (e) {
    console.error("[admin] resendConfirmation send threw:", e);
  }

  revalidatePath(`/admin/${orderNumber}`);
}

// generatePaymentToken se movió a lib/payment-token.ts — el cron de
// recuperación de pagos abandonados también lo necesita y este archivo
// ("use server") solo puede exportar funciones async.

// nextBookingOrderNumber vive en lib/booking-number.ts: también lo usa el
// viaje manual del despacho (venta por WhatsApp pagada por WeTravel).

/**
 * Admin-created quote / payment link (2026-06-30 feature). Diego fills
 * out the customer + trip on /admin/create-quote, submits, and this
 * action:
 *   1) Inserts a pending booking row exactly like the public payment/start
 *      route does, with created_by_admin = true so we can filter later.
 *   2) Generates a random URL-safe payment_token + a 48h expiry, stored
 *      on the row so the public /pay/[token] page can look the booking
 *      up without leaking any customer info in the URL.
 *   3) Emails the customer a single-CTA "complete your booking" message
 *      via sendPaymentRequestEmail. No internal ping — Diego just made
 *      the row himself, no news for him yet. When the customer pays,
 *      the normal Tilopay callback fires sendBookingEmails as usual and
 *      Diego gets the "🚐 New booking" ping at that point.
 *
 * On success: redirect to /admin/<order> so Diego can see the row + the
 * "Resend payment link" button (added later on that page).
 */
// Pull one trip's payload out of the FormData at a given index. The
// CreateQuoteForm client sends fields named `trips[N].<field>` for
// each trip in its state array; this helper collects them into a
// plain object with defensive trimming. Multi-trip support was added
// 2026-07-05 after Diego booked a family that needed SJO→La Fortuna
// + La Fortuna→Manuel Antonio + Manuel Antonio→SJO in one payment.
type TripInput = {
  fromName: string;
  toName: string;
  pickupPlace: string;
  dropoffPlace: string;
  date: string;
  pickupTime: string;
  passengers: number;
  serviceType: "standard" | "vip";
  vehicleName: string;
  flightNumber: string;
  tripPrice: number;
};

function readTrip(formData: FormData, idx: number): TripInput | null {
  const get = (field: string): string =>
    String(formData.get(`trips[${idx}].${field}`) ?? "").trim();

  const fromName = get("fromName");
  const toName = get("toName");
  const date = get("date");
  const pickupTime = get("pickupTime");
  const tripPriceRaw = get("tripPrice");
  const passengersRaw = get("passengers");

  // A trip with no fromName is either an empty extra row the operator
  // dragged in and then abandoned, or a bug on the client — either way
  // we skip it silently rather than 500-ing.
  if (!fromName) return null;
  if (!toName || !date || !pickupTime) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!/^\d{2}:\d{2}$/.test(pickupTime)) return null;

  const passengers = Math.max(
    1,
    Math.min(12, parseInt(passengersRaw, 10) || 1),
  );
  const tripPrice = Number(tripPriceRaw);
  if (!Number.isFinite(tripPrice) || tripPrice <= 0) return null;

  const serviceRaw = get("serviceType");
  const serviceType: "vip" | "standard" =
    serviceRaw === "vip" ? "vip" : "standard";

  return {
    fromName,
    toName,
    pickupPlace: get("pickupPlace"),
    dropoffPlace: get("dropoffPlace"),
    date,
    pickupTime,
    passengers,
    serviceType,
    vehicleName: get("vehicleName"),
    flightNumber: get("flightNumber"),
    tripPrice,
  };
}

export async function createQuoteAction(formData: FormData): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }

  const customerName = String(formData.get("customerName") ?? "").trim();
  const customerEmail = String(formData.get("customerEmail") ?? "").trim();
  const customerPhone = String(formData.get("customerPhone") ?? "").trim();
  const totalUsdRaw = String(formData.get("totalUsd") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();

  if (!customerName || !customerEmail) return;

  // Walk trips[0..N-1] until we hit an empty slot. Cap at 20 so a
  // runaway form submission can't force us into an infinite loop.
  const trips: TripInput[] = [];
  for (let i = 0; i < 20; i++) {
    const t = readTrip(formData, i);
    if (t) trips.push(t);
    else if (i === 0) {
      // Trip #0 must exist; anything else is a valid stop condition.
      return;
    } else if (i > trips.length) {
      // We've walked past the last valid trip; stop scanning.
      break;
    }
  }
  if (trips.length === 0) return;

  const totalUsd = Number(totalUsdRaw);
  if (!Number.isFinite(totalUsd) || totalUsd <= 0) return;

  const orderNumber = await nextBookingOrderNumber();
  const token = generatePaymentToken();
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

  // Shape each trip as a CartItem so downstream consumers (email
  // template, admin detail page, PDF, ICS) render identically to a
  // customer-created booking.
  const items = trips.map((t, idx) => ({
    id: `${orderNumber}-${idx + 1}`,
    fromName: t.fromName,
    toName: t.toName,
    pickupPlace: t.pickupPlace || t.fromName,
    dropoffPlace: t.dropoffPlace || t.toName,
    date: t.date,
    pickupTime: t.pickupTime,
    passengers: t.passengers,
    children: 0,
    infantSeats: 0,
    convertibleSeats: 0,
    boosterSeats: 0,
    serviceType: t.serviceType,
    vehicleName:
      t.vehicleName ||
      (t.passengers <= 5
        ? "Hyundai Staria"
        : t.passengers <= 9
          ? "Toyota Hiace"
          : "Maxus V90"),
    basePrice: t.tripPrice,
    totalPrice: t.tripPrice,
    extraStopHours: 0,
    flightNumber: t.flightNumber || undefined,
    duration: null,
  }));

  // Bookings row keeps flight_number as a top-level column too, from
  // the pre-multi-trip era; populate it with the first airport-origin
  // trip's flight for backwards compat with any legacy reader.
  const firstFlight = trips.find((t) => t.flightNumber)?.flightNumber ?? null;

  const { error: insertErr } = await supabaseAdmin.from("bookings").insert({
    order_number: orderNumber,
    customer_name: customerName,
    customer_email: customerEmail,
    customer_phone: customerPhone || null,
    flight_number: firstFlight,
    notes: notes || null,
    items,
    total_usd: totalUsd,
    currency: "USD",
    status: "pending",
    kind: "shuttle",
    created_by_admin: true,
    payment_token: token,
    token_expires_at: expiresAt.toISOString(),
  });

  if (insertErr) {
    console.error("[admin] createQuote insert failed:", insertErr);
    return;
  }

  const payUrl = `${siteConfig.siteUrl}/pay/${token}`;

  try {
    await sendPaymentRequestEmail({
      orderNumber,
      customerName,
      customerEmail,
      totalUsd,
      items: items as unknown as CartItem[],
      payUrl,
      expiresAt,
    });
  } catch (e) {
    console.error("[admin] createQuote email send threw:", e);
  }

  revalidatePath("/admin");
  redirect(`/admin/${orderNumber}?sent=quote`);
}

/**
 * "Enviar link de pago" para una reserva web que quedó pending / rejected
 * (el cliente intentó pagar y el banco rechazó la tarjeta). Reusa el
 * correo de cotización en su variante "retry": mismo /pay/<token> de la
 * reserva (se renueva el vencimiento a 48 h) y, opcional, un link alterno
 * de WeTravel que Diego pega en el formulario para cuando el banco sigue
 * bloqueando Tilopay. Solo al cliente; Diego ya recibió el aviso de
 * "⚠️ Pago rechazado".
 */
export async function sendPaymentRetryEmailAction(formData: FormData): Promise<void> {
  if (!(await isAdminAuthed())) {
    redirect("/admin/login");
  }
  const orderNumber = String(formData.get("orderNumber") ?? "").trim();
  const altRaw = String(formData.get("altPayUrl") ?? "").trim();
  if (!orderNumber) return;
  // Solo aceptamos un link https real; cualquier otra cosa se ignora para
  // no mandar al cliente a un texto pegado a medias.
  const altPayUrl = /^https:\/\/[^\s]+$/i.test(altRaw) ? altRaw : undefined;

  const { data: row, error } = await supabaseAdmin
    .from("bookings")
    .select("order_number, customer_name, customer_email, status, total_usd, items, payment_token")
    .eq("order_number", orderNumber)
    .maybeSingle();
  if (error || !row) {
    console.error("[admin] sendPaymentRetry read failed:", error);
    redirect(`/admin/${orderNumber}?error=retry`);
  }
  if (!row.customer_email) {
    redirect(`/admin/${orderNumber}?error=retry-no-email`);
  }
  if (row.status !== "pending" && row.status !== "rejected") {
    redirect(`/admin/${orderNumber}?error=retry-status`);
  }

  // Si el intento fallido quedó sin token (reservas viejas), se genera uno.
  // En cualquier caso el vencimiento se renueva: el cliente puede abrir el
  // correo mañana y el link tiene que servir.
  const token = row.payment_token || generatePaymentToken();
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const { error: updErr } = await supabaseAdmin
    .from("bookings")
    .update({ payment_token: token, token_expires_at: expiresAt.toISOString() })
    .eq("order_number", orderNumber);
  if (updErr) {
    console.error("[admin] sendPaymentRetry token update failed:", updErr);
    redirect(`/admin/${orderNumber}?error=retry`);
  }

  try {
    await sendPaymentRequestEmail({
      orderNumber,
      customerName: row.customer_name || "",
      customerEmail: row.customer_email,
      totalUsd: Number(row.total_usd || 0),
      items: (row.items as unknown as CartItem[]) || [],
      payUrl: `${siteConfig.siteUrl}/pay/${token}`,
      expiresAt,
      variant: "retry",
      altPayUrl,
    });
  } catch (e) {
    console.error("[admin] sendPaymentRetry send threw:", e);
    redirect(`/admin/${orderNumber}?error=retry`);
  }

  revalidatePath(`/admin/${orderNumber}`);
  redirect(`/admin/${orderNumber}?sent=retry`);
}
