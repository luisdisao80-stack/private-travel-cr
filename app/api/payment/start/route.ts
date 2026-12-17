import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { processPayment, isSandboxMode } from "@/lib/tilopay";
import { getTourBySlug, quoteTour } from "@/lib/tours-db";
import type { CartItem } from "@/lib/CartContext";
import {
  LEAD_TIME_MESSAGE_EN,
  PEAK_SEASON_MESSAGE_EN,
  isPickupWithinLeadTime,
  isPeakSeasonPaxOk,
  isCartPeakSeasonOk,
  parseCostaRicaPickup,
} from "@/lib/booking-rules";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { findRouteWithFallback } from "@/lib/routes-db";
import { getPriceForGroupSize, childSeatsExtraFor } from "@/lib/quote-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Customer = {
  name: string;
  email: string;
  phone: string;
  hotel?: string;
  flightNumber?: string;
  flightTime?: string;
  notes?: string;
};

// Marketing attribution payload sent by the client (lib/attribution.ts).
// Every field is optional — we merge with server-side geo data and store
// whatever we have. Never trust the client UA / referrer for security
// decisions, this is for analytics only.
type ClientAttribution = {
  referrer?: string;
  referrer_domain?: string;
  landing_page?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  first_seen_at?: string;
  user_agent?: string;
};

// Shuttle bookings carry the full cart items array (existing behavior).
type ShuttleBody = {
  kind?: "shuttle";
  customer: Customer;
  items: CartItem[];
  totalUsd: number;
  attribution?: ClientAttribution;
};

// Tour bookings carry a single tour reference + pax counts; the server
// re-resolves the price from the DB so the client can't tamper with it.
type TourBody = {
  kind: "tour";
  customer: Customer;
  tour: {
    id: number;
    slug: string;
    name: string;
    date: string; // "YYYY-MM-DD"
    time: string; // "HH:MM"
    adults: number;
    children: number;
  };
  totalUsd: number;
  attribution?: ClientAttribution;
};

type StartPaymentBody = ShuttleBody | TourBody;

async function generateOrderNumber(): Promise<string> {
  // Sequential numbering via Postgres sequence — atomic, no race conditions.
  // Returns "PTCR-1450", "PTCR-1451", etc. Starting value defined by the
  // booking_number_seq sequence in Supabase.
  const { data, error } = await supabaseAdmin.rpc("next_booking_number");
  if (!error && typeof data === "string" && data.startsWith("PTCR-")) {
    return data;
  }
  // Fallback: if the RPC ever fails (network blip, function dropped, etc.)
  // we still want a unique order number so the booking can proceed. The old
  // base36-timestamp format is collision-resistant and obviously different
  // from the sequential format, so the admin can tell them apart.
  console.error("[order-number] sequence RPC failed, falling back:", error);
  const ts = Date.now().toString(36).toUpperCase();
  const rand = randomBytes(3).toString("hex").toUpperCase().slice(0, 5);
  return `PTCR-${ts}-${rand}`;
}

function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/);
  if (parts.length === 1) return { first: parts[0], last: parts[0] };
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

// Merge the client-provided attribution payload with server-side geo
// data and infer a coarse device class. Returns `null` if there's no
// useful info to store (keeps the JSONB column tidy).
//
// Vercel adds these headers to every request:
//   x-vercel-ip-country  → "US", "CR", etc. (ISO 3166-1 alpha-2)
//   x-vercel-ip-city     → e.g. "Dallas"
//   x-vercel-ip-country-region → e.g. "TX"
//
// We trust these implicitly because they come from Vercel's edge, not
// the client. The user-agent string is best-effort device classification.
function buildAttribution(
  req: NextRequest,
  client?: ClientAttribution,
): Record<string, unknown> | null {
  const country = req.headers.get("x-vercel-ip-country") || undefined;
  const city = req.headers.get("x-vercel-ip-city") || undefined;
  const region = req.headers.get("x-vercel-ip-country-region") || undefined;

  // Coarse device classification from the UA string. We don't need
  // perfect accuracy — "mobile vs desktop" is what matters for Diego's
  // analysis. Tablets get bucketed as tablet via iPad-specific check.
  const ua = client?.user_agent || req.headers.get("user-agent") || "";
  let device: "mobile" | "tablet" | "desktop" = "desktop";
  if (/iPad|Android(?!.*Mobile)|Tablet/i.test(ua)) device = "tablet";
  else if (/Mobi|iPhone|Android.*Mobile/i.test(ua)) device = "mobile";

  const merged: Record<string, unknown> = {
    ...(client ?? {}),
    country,
    city,
    region,
    device,
  };

  // Strip out keys with no value so we don't clutter the JSONB with
  // a bunch of `null`/`undefined` entries.
  for (const k of Object.keys(merged)) {
    const v = merged[k];
    if (v === undefined || v === null || v === "") delete merged[k];
  }

  return Object.keys(merged).length > 0 ? merged : null;
}

function siteOrigin(req: NextRequest): string {
  const envOrigin = process.env.NEXT_PUBLIC_SITE_URL;
  if (envOrigin) return envOrigin.replace(/\/$/, "");
  // Fallback: use the request origin so dev/preview still works.
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const host = req.headers.get("host");
  return `${proto}://${host}`;
}

// Shape guards for shuttle cart items. Client already validates most of
// this, but a stale tab or a crafted request can still POST garbage —
// we don't want a booking row (or a Tilopay charge) with zero passengers
// or an empty pickup time. Kept as narrow shape checks; business-price
// re-quoting is a separate concern.
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

function validateShuttleItem(
  item: unknown,
): { ok: true } | { ok: false; reason: string } {
  if (!item || typeof item !== "object") {
    return { ok: false, reason: "not an object" };
  }
  const it = item as Record<string, unknown>;
  const fromName = typeof it.fromName === "string" ? it.fromName.trim() : "";
  const toName = typeof it.toName === "string" ? it.toName.trim() : "";
  const date = typeof it.date === "string" ? it.date.trim() : "";
  const pickupTime =
    typeof it.pickupTime === "string" ? it.pickupTime.trim() : "";
  const passengers = typeof it.passengers === "number" ? it.passengers : NaN;
  const totalPrice = typeof it.totalPrice === "number" ? it.totalPrice : NaN;

  if (!fromName) return { ok: false, reason: "missing pickup location" };
  if (!toName) return { ok: false, reason: "missing drop-off location" };
  if (fromName === toName)
    return { ok: false, reason: "pickup and drop-off are the same" };
  if (!DATE_RE.test(date)) return { ok: false, reason: "invalid date" };
  if (!TIME_RE.test(pickupTime))
    return { ok: false, reason: "invalid pickup time" };
  if (!(passengers >= 1))
    return { ok: false, reason: "at least 1 passenger required" };
  if (!(totalPrice > 0))
    return { ok: false, reason: "price must be greater than zero" };
  return { ok: true };
}

export async function POST(req: NextRequest) {
  // Rate limit BEFORE we touch the DB or Tilopay. Public endpoint; an
  // attacker flooding this could pile hundreds of pending rows into
  // Supabase (each = write op + storage) or blow through Tilopay quota.
  // 30/min per IP is generous for a real visitor (they hit this once).
  const ip = getClientIp(req);
  const rl = rateLimit(ip, { max: 30, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests. Try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      },
    );
  }

  let body: StartPaymentBody;
  try {
    body = (await req.json()) as StartPaymentBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.customer?.name || !body.customer?.email || !body.customer?.phone) {
    return NextResponse.json(
      { error: "Missing customer name, email, or phone" },
      { status: 400 }
    );
  }
  if (!(body.totalUsd > 0)) {
    return NextResponse.json({ error: "Total must be > 0" }, { status: 400 });
  }

  // 12-hour minimum lead time — see lib/booking-rules.ts. Enforced at
  // BOOKING CREATION, not at payment time (existing admin quotes with
  // payment_token skip this via /api/payment/start-from-token). The
  // admin's createQuoteAction also skips this on purpose so Diego can
  // accept last-minute WhatsApp requests manually.
  //
  // Defense-in-depth: the client-side pickers already block this, so a
  // rejection here means the request was crafted outside the UI (curl,
  // postman, stale tab that raced past the window). We return 400 with
  // the English copy — locale detection lives on the client.
  {
    const firstPickup =
      body.kind === "tour"
        ? parseCostaRicaPickup(
            (body as TourBody).tour?.date,
            (body as TourBody).tour?.time,
          )
        : (() => {
            const items = (body as ShuttleBody).items;
            const first = Array.isArray(items) ? items[0] : undefined;
            return first
              ? parseCostaRicaPickup(first.date, first.pickupTime)
              : null;
          })();
    if (firstPickup && !isPickupWithinLeadTime(firstPickup)) {
      return NextResponse.json({ error: LEAD_TIME_MESSAGE_EN }, { status: 400 });
    }
  }

  // Temporada alta navideña (22–30 dic): sold out total en reservas web —
  // ver lib/booking-rules.ts. Misma filosofía que el lead time: el
  // cliente ya lo bloquea, así que un rechazo aquí es una request
  // armada fuera de la UI. Los quotes de admin no pasan por esta ruta.
  {
    const peakOk =
      body.kind === "tour"
        ? (() => {
            const t = (body as TourBody).tour;
            const pax = (Number(t?.adults) || 0) + (Number(t?.children) || 0);
            return isPeakSeasonPaxOk(t?.date, pax);
          })()
        : (() => {
            const items = (body as ShuttleBody).items;
            return !Array.isArray(items) || isCartPeakSeasonOk(items);
          })();
    if (!peakOk) {
      return NextResponse.json(
        { error: PEAK_SEASON_MESSAGE_EN },
        { status: 400 },
      );
    }
  }

  // Tour vs shuttle branch — both end up in the same bookings table but
  // populate different columns. For tours we re-quote the price server-side
  // against the live tour row to defeat any price tampering from the client.
  const isTour = body.kind === "tour";

  let bookingRow: Record<string, unknown>;
  let totalUsd = body.totalUsd;
  let bookingItems: CartItem[] | unknown[];

  if (isTour) {
    const t = (body as TourBody).tour;
    if (!t?.slug || !t?.date || !t?.time || !(t.adults > 0)) {
      return NextResponse.json(
        { error: "Missing tour slug, date, time, or adults" },
        { status: 400 }
      );
    }

    const tourRow = await getTourBySlug(t.slug);
    if (!tourRow) {
      return NextResponse.json({ error: "Tour not found" }, { status: 404 });
    }

    const quote = quoteTour(tourRow, {
      adults: t.adults,
      children: t.children || 0,
    });
    // Trust the server-side quote, not the body. If they diverge, log it.
    if (Math.abs(quote.total - body.totalUsd) > 0.01) {
      console.warn(
        `[payment/start] tour price mismatch: client=${body.totalUsd} server=${quote.total} slug=${t.slug}`
      );
    }
    totalUsd = quote.total;

    // Synthetic single-item array consumed by the email template, which
    // branches on `type === 'tour'` to render the tour-specific HTML +
    // ICS event (vs the multi-trip shuttle layout). Order-related tour
    // columns below are still the source of truth for the bookings row.
    bookingItems = [
      {
        type: "tour",
        tourSlug: t.slug,
        tourName: t.name,
        date: t.date,
        pickupTime: t.time,
        adults: t.adults,
        children: t.children || 0,
        durationLabel: tourRow.duration_label,
        durationHours:
          tourRow.duration_hours != null ? Number(tourRow.duration_hours) : undefined,
        pickupHotel: body.customer.hotel || undefined,
        totalPrice: quote.total,
      },
    ];

    bookingRow = {
      kind: "tour",
      tour_id: tourRow.id,
      tour_date: t.date,
      tour_time: t.time,
      adults: t.adults,
      children: t.children || 0,
    };
  } else {
    const items = (body as ShuttleBody).items;
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Empty cart" }, { status: 400 });
    }
    // Per-trip server-side validation. Client-side guards catch most of
    // this, but a stale tab or a curl'd request can still send garbage
    // (0 passengers, blank pickup, same fromName/toName). We stop it
    // here so we never write a bogus booking row or hand Tilopay a
    // charge with invalid trip data.
    for (let i = 0; i < items.length; i++) {
      const check = validateShuttleItem(items[i]);
      if (!check.ok) {
        return NextResponse.json(
          { error: `Trip ${i + 1} has invalid data: ${check.reason}` },
          { status: 400 },
        );
      }
    }
    // Re-cotizar el precio BASE de cada tramo contra la tabla de rutas en
    // vivo, igual que ya hacemos con los tours. Una pestaña abierta desde
    // antes de un cambio de tarifas (caso real: PTCR-2315 pagó SJO→Monteverde
    // a $220 cuando ya valía $230) traía el precio viejo y el servidor lo
    // aceptaba tal cual. Si el base del cliente no coincide con el actual,
    // usamos el del servidor y conservamos los extras que el cliente ya
    // traía (VIP, recargo nocturno, paradas) como la diferencia entre su
    // totalPrice y su basePrice. Si la ruta no existe (puntos custom), se
    // respeta el precio del cliente como hasta ahora.
    const repriced: CartItem[] = [];
    let repricedTotal = 0;
    for (const raw of items) {
      const it = { ...(raw as CartItem) };
      const route = await findRouteWithFallback(it.fromName, it.toName);
      if (route) {
        const clientBase =
          typeof it.basePrice === "number" && it.basePrice > 0
            ? it.basePrice
            : it.totalPrice;
        const serverBase = getPriceForGroupSize(route, it.passengers);
        if (serverBase > 0 && Math.abs(serverBase - clientBase) > 0.01) {
          const extras = Math.max(0, it.totalPrice - clientBase);
          console.warn(
            `[payment/start] shuttle price refreshed: ${it.fromName} -> ${it.toName} pax=${it.passengers} client base=$${clientBase} server base=$${serverBase} extras=$${extras}`,
          );
          it.basePrice = serverBase;
          it.totalPrice = serverBase + extras;
        }
      }
      // Sillas para niños: desde dic-2026 se cobran por tramo. Si una
      // pestaña abierta desde antes del cambio (o un request armado a mano)
      // trae sillas pero su total no las incluye, se suman acá. Sólo se
      // sube el total, nunca se baja: VIP, nocturno y paradas ya vienen
      // dentro de it.totalPrice.
      const seatsExtra = childSeatsExtraFor(it);
      const baseForSeats =
        typeof it.basePrice === "number" && it.basePrice > 0 ? it.basePrice : 0;
      if (
        seatsExtra > 0 &&
        baseForSeats > 0 &&
        it.totalPrice < baseForSeats + seatsExtra - 0.01
      ) {
        console.warn(
          `[payment/start] child seats not charged by client: total=$${it.totalPrice} base=$${baseForSeats} seats=$${seatsExtra}`,
        );
        it.totalPrice = baseForSeats + seatsExtra;
      }
      repricedTotal += it.totalPrice;
      repriced.push(it);
    }
    if (Math.abs(repricedTotal - body.totalUsd) > 0.01) {
      console.warn(
        `[payment/start] shuttle total refreshed: client=$${body.totalUsd} server=$${repricedTotal}`,
      );
    }
    totalUsd = repricedTotal;
    bookingItems = repriced;
    bookingRow = { kind: "shuttle" };
  }

  const orderNumber = await generateOrderNumber();

  // Persist the pending booking first. If Tilopay later confirms via redirect,
  // we update this row by orderNumber.
  const attribution = buildAttribution(req, body.attribution);

  const { error: insertErr } = await supabaseAdmin.from("bookings").insert({
    order_number: orderNumber,
    customer_name: body.customer.name,
    customer_email: body.customer.email,
    customer_phone: body.customer.phone,
    customer_hotel: body.customer.hotel || null,
    flight_number: body.customer.flightNumber || null,
    flight_time: body.customer.flightTime || null,
    notes: body.customer.notes || null,
    items: bookingItems,
    total_usd: totalUsd,
    currency: "USD",
    status: "pending",
    attribution,
    ...bookingRow,
  });
  if (insertErr) {
    console.error("[payment/start] insert booking failed:", insertErr);
    return NextResponse.json(
      { error: "Could not create booking" },
      { status: 500 }
    );
  }

  const origin = siteOrigin(req);
  const { first, last } = splitName(body.customer.name);

  console.log(
    `[payment/start] order=${orderNumber} kind=${isTour ? "tour" : "shuttle"} mode=${isSandboxMode() ? "sandbox" : "production"} total=${totalUsd}`
  );

  try {
    const result = await processPayment({
      amount: totalUsd,
      currency: "USD",
      orderNumber,
      redirect: `${origin}/api/payment/callback?orderNumber=${encodeURIComponent(orderNumber)}`,
      customer: {
        firstName: first,
        lastName: last,
        email: body.customer.email,
        phone: body.customer.phone.replace(/\D/g, "").slice(-12) || "00000000",
      },
    });

    if (!result.url) {
      throw new Error(`Tilopay did not return a checkout URL: ${JSON.stringify(result)}`);
    }

    return NextResponse.json({ orderNumber, checkoutUrl: result.url });
  } catch (e) {
    console.error("[payment/start] Tilopay processPayment failed:", e);
    // Mark booking failed so the row reflects reality.
    await supabaseAdmin
      .from("bookings")
      .update({ status: "failed" })
      .eq("order_number", orderNumber);
    return NextResponse.json(
      { error: "Payment provider error" },
      { status: 502 }
    );
  }
}
