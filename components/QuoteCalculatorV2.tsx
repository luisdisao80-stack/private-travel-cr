"use client";

import { useState, useEffect, useMemo } from "react";
import { findRouteWithFallback } from "@/lib/routes-db";
import type { Route, Hotel } from "@/lib/types";
import {
  vipExtraFor,
  EXTRA_STOP_PRICE_USD,
  nightSurchargeFor,
  computeTripTotal,
  getPriceForGroupSize,
  getVehicleForPax,
  getVehicleName,
  formatDuration,
  flightInfoNeeded,
} from "@/lib/quote-helpers";
import { useCart } from "@/lib/CartContext";
import { useLanguage } from "@/lib/LanguageContext";
import { DatePicker } from "@/components/ui/date-picker";
import LocationInput from "@/components/LocationInput";
import HotelAddressAutocomplete from "@/components/HotelAddressAutocomplete";
import Price from "@/components/Price";
import {
  MIN_LEAD_TIME_HOURS,
  WHATSAPP_URGENT_URL_EN,
  WHATSAPP_URGENT_URL_ES,
  LEAD_TIME_MESSAGE_EN,
  LEAD_TIME_MESSAGE_ES,
  PEAK_SEASON_MESSAGE_EN,
  PEAK_SEASON_MESSAGE_ES,
  isPeakSeasonPaxOk,
  getMinPickupCRDate,
  getMinPickupDate,
  parseCostaRicaPickup,
  isPickupWithinLeadTime,
} from "@/lib/booking-rules";
import { MapPin, Users, Crown, ArrowRight, ArrowLeftRight, Plane, Clock, Calendar, Baby, MapPinned } from "lucide-react";
import { isFerryRoute, ferryNoticeShort } from "@/lib/ferry-routes";

type Props = {
  locations: string[];
  hotels?: Hotel[];
  // When BookWizardClient passes these (the hero search inputs),
  // changes propagate down here so the calculator stays in sync with
  // what the visitor typed up top. Without this, the hero showed
  // "Monteverde -> Tamarindo" while the calculator below still listed
  // the previous SJO -> Herradura route — a confusing desync.
  heroFrom?: string;
  heroTo?: string;
  // Pasajeros del buscador de arriba. Sin esto, el buscador cotizaba
  // $325 para 6 personas y este formulario, justo debajo en la MISMA
  // página, seguía mostrando el precio de 2 pasajeros (tarifa 1-5).
  // Diego lo reportó el 2026-09-27 con captura de La Fortuna → Playa
  // Hermosa: arriba $325, abajo $280.
  heroAdults?: number;
  heroChildren?: number;
};
const WHATSAPP_NUMBER = "50686334133";
// Se movió a lib/quote-helpers.ts (EXTRA_STOP_PRICE_USD) porque ahora el
// checkout también recalcula precios y las dos copias se desincronizaban.
const EXTRA_STOP_PRICE = EXTRA_STOP_PRICE_USD;

function generateTimeOptions(): { value: string; label: string }[] {
  const times: { value: string; label: string }[] = [];
  for (let h = 0; h < 24; h++) {
    const hh = h.toString().padStart(2, "0");
    const period = h < 12 ? "AM" : "PM";
    let display = h % 12;
    if (display === 0) display = 12;
    const dd = display.toString();
    times.push({ value: hh + ":00", label: dd + ":00 " + period });
    times.push({ value: hh + ":30", label: dd + ":30 " + period });
  }
  return times;
}
const TIME_OPTIONS = generateTimeOptions();

export default function QuoteCalculatorV2({
  locations,
  hotels = [],
  heroFrom,
  heroTo,
  heroAdults,
  heroChildren,
}: Props) {
  const { addItem: cartAddItem, itemCount: cartItemCount } = useCart();
  const { lang } = useLanguage();
  // Atajo para las decenas de etiquetas de este formulario. Estaba entero
  // en inglés dentro del sitio en español; `lang === "en" ? ... : ...`
  // repetido cuarenta veces se vuelve ilegible.
  const es = lang === "es";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");

  // When the visitor picks a hotel from the LocationInput dropdown, capture
  // its name into the address field so they don't have to re-type it later
  // in the checkout step.
  const handlePickupHotel = (hotel: Hotel | null) => {
    if (hotel) setPickupAddress(hotel.name);
  };
  const handleDropoffHotel = (hotel: Hotel | null) => {
    if (hotel) setDropoffAddress(hotel.name);
  };

  useEffect(() => {
    function syncFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const fromParam = params.get("from");
      const toParam = params.get("to");
      // Hotel pre-fill: when the customer picked a hotel suggestion in the
      // search box (Hero / RoutesPageClient), we carry the hotel name in
      // ?pickupHotel= / ?dropoffHotel= so the pickup/dropoff address field
      // here pre-fills with the hotel name — saving them from re-typing it.
      const pickupHotelParam = params.get("pickupHotel");
      const dropoffHotelParam = params.get("dropoffHotel");
      // `?adults=N` arrives when the visitor clicked a specific tier card
      // on a route detail page ("6-9 PAX · Toyota Hiace $375"). Without
      // it the calculator defaults to 2 passengers and shows the 1-5
      // Staria price — looks like a bait-and-switch vs the tier they
      // just tapped. Clamp to 1..18 to defend against weird URL inputs.
      const adultsParam = params.get("adults");
      // Si hay params, setearlos. Si NO hay params, limpiar TODO el formulario.
      if (fromParam || toParam) {
        if (fromParam) setFrom(fromParam);
        if (toParam) setTo(toParam);
        if (pickupHotelParam) setPickupAddress(pickupHotelParam);
        if (dropoffHotelParam) setDropoffAddress(dropoffHotelParam);
        if (adultsParam) {
          const n = parseInt(adultsParam, 10);
          if (!Number.isNaN(n) && n >= 1 && n <= 18) {
            setAdultsStr(String(n));
          }
        }
      } else {
        // Reset completo (Add Another Trip)
        setFrom("");
        setTo("");
        setPickupAddress("");
        setDropoffAddress("");
        setTravelDate("");
        setTravelTime("");
        setFlightNumber("");
        setAdultsStr("2");
        setChildrenStr("0");
        setInfantSeats(0);
        setConvertibleSeats(0);
        setBoosterSeats(0);
        setExtraStops(0);
        setServiceType("standard");
        setRoute(null);
        setNotFound(false);
      }
    }
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  // Sync from the hero search inputs in BookWizardClient. Previously the
  // hero wrote into the URL which triggered the syncFromUrl above, but
  // that round-trip caused the multi-trip "Add another trip" flow to
  // bounce visitors back to checkout. Hero values now ride down as
  // props instead; we mirror them into the calculator state whenever
  // they change, but only when there's an actual value to apply so an
  // accidental empty prop doesn't blow away what the visitor already
  // picked here.
  useEffect(() => {
    if (heroFrom !== undefined && heroFrom !== from) {
      setFrom(heroFrom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroFrom]);
  useEffect(() => {
    if (heroTo !== undefined && heroTo !== to) {
      setTo(heroTo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroTo]);
  // Los pasajeros bajan igual que heroFrom/heroTo: cuando el visitante
  // cambia el contador del buscador de arriba, este formulario se
  // actualiza; si edita los campos de ACÁ, el efecto no se dispara
  // (el prop no cambió) y su elección se respeta.
  useEffect(() => {
    if (heroAdults !== undefined && String(heroAdults) !== adultsStr) {
      setAdultsStr(String(heroAdults));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroAdults]);
  useEffect(() => {
    if (heroChildren !== undefined && String(heroChildren) !== childrenStr) {
      setChildrenStr(String(heroChildren));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroChildren]);
  const [adultsStr, setAdultsStr] = useState("2");
  const [childrenStr, setChildrenStr] = useState("0");
  const [serviceType, setServiceType] = useState<"standard" | "vip">("standard");
  const [route, setRoute] = useState<Route | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const [travelDate, setTravelDate] = useState("");
  const [travelTime, setTravelTime] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [infantSeats, setInfantSeats] = useState(0);
  const [convertibleSeats, setConvertibleSeats] = useState(0);
  const [boosterSeats, setBoosterSeats] = useState(0);
  const [extraStops, setExtraStops] = useState(0);

  const adults = parseInt(adultsStr) || 0;
  const children = parseInt(childrenStr) || 0;
  const totalPax = adults + children;

  // 12-hour lead time (see lib/booking-rules.ts). We compute all pieces
  // here so the DatePicker `minDate`, the time-slot disabling, and the
  // Add-to-Cart guard all agree on the same instant.
  //
  // recompute-per-second isn't necessary — the picker & time list only
  // re-render when the visitor interacts, and any drift under a minute is
  // caught by the server action guard.
  const minPickupCRDate = getMinPickupCRDate(); // 00:00 CR of earliest allowed day
  const minPickupCRIsoDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Costa_Rica",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(getMinPickupDate()); // "YYYY-MM-DD" in CR-local calendar
  const isPickingEarliestDate = travelDate === minPickupCRIsoDate;
  const timeOptionsFiltered = useMemo(() => {
    if (!isPickingEarliestDate) return TIME_OPTIONS;
    // On the earliest allowed calendar day, some slots (early morning)
    // are still inside the lead-time window. Hide those from the dropdown so
    // the visitor can only pick from what's actually bookable.
    return TIME_OPTIONS.filter((opt) => {
      const pickup = parseCostaRicaPickup(travelDate, opt.value);
      return pickup ? isPickupWithinLeadTime(pickup) : true;
    });
  }, [isPickingEarliestDate, travelDate]);

  // If the visitor previously picked a time that's now filtered out
  // (they picked a later date and moved back to today's earliest date),
  // clear it so the "Pick a pickup time" gate re-fires below.
  useEffect(() => {
    if (!travelTime) return;
    if (!timeOptionsFiltered.some((t) => t.value === travelTime)) {
      setTravelTime("");
    }
  }, [timeOptionsFiltered, travelTime]);

  const pickedPickup = parseCostaRicaPickup(travelDate, travelTime);
  const pickupTooSoon =
    pickedPickup !== null && !isPickupWithinLeadTime(pickedPickup);

  // Temporada alta navideña (22–30 dic): máximo 5 pax por reserva web.
  // Ver lib/booking-rules.ts — grupos grandes van a WhatsApp.
  const peakPaxBlocked =
    totalPax > 0 && !isPeakSeasonPaxOk(travelDate, totalPax);

  // Set-lookup for O(1) validity checks. If the visitor is halfway
  // through typing ("m", "man", "manu"...) `from` isn't a DB location
  // yet, so we must skip the Supabase query — otherwise we run 3
  // requests per keystroke and, worse, land on the "Custom route,
  // get a quote on WhatsApp" fallback that treats the typo as if
  // it were a real destination. Diego reported this on 2026-06-30:
  // typing an "m" was enough to trigger the WhatsApp CTA and the
  // visitor never got the actual price. The fix is to only query
  // Supabase when both endpoints have been confirmed as real DB
  // locations (i.e. they came from the dropdown selection, not the
  // freeform text input).
  const locationSet = useMemo(() => new Set(locations), [locations]);

  useEffect(() => {
    async function findRoute() {
      if (!from || !to || from === to) { setRoute(null); setNotFound(false); return; }
      // Guard against partial text ("m" / "man" / "manuel"). Only run
      // the route query when BOTH sides are confirmed DB locations.
      if (!locationSet.has(from) || !locationSet.has(to)) {
        setRoute(null);
        setNotFound(false);
        setLoading(false);
        return;
      }
      setLoading(true); setNotFound(false);
      // Exacta en ambos sentidos y, si no hay, la zona madre del hotel
      // (Marriott Belén → SJO, Hotel Belmar → Monteverde…). Misma lógica
      // que /api/quote/route-price para que el hero y este cotizador
      // nunca difieran.
      const found = await findRouteWithFallback(from, to);
      if (found) { setRoute(found); setNotFound(false); }
      else { setRoute(null); setNotFound(true); }
      setLoading(false);
    }
    findRoute();
  }, [from, to, locationSet]);

  const basePrice = route ? getPriceForGroupSize(route, totalPax || 1) : 0;
  const vipExtra = serviceType === "vip" ? vipExtraFor(totalPax || 1) : 0;
  const stopsExtra = extraStops * EXTRA_STOP_PRICE;
  // Late-night pickup surcharge (11 PM–5 AM). Zero when the route has no
  // price yet (basePrice 0) so an empty calculator never shows a lone $30.
  const nightExtra = basePrice > 0 ? nightSurchargeFor(travelTime) : 0;
  // Misma fórmula, ahora compartida con BookingForm (que recalcula cuando
  // el cliente edita fecha/hora/pasajeros en el checkout).
  const totalPrice = computeTripTotal({
    basePrice,
    serviceType,
    extraStopHours: extraStops,
    pickupTime: travelTime,
    passengers: totalPax || 1,
  });
  const vehicle = getVehicleForPax(totalPax || 1);
  // Solo pedimos vuelo cuando la RECOGIDA es en el aeropuerto. Si la ruta
  // sale de la zona del aeropuerto pero recogen en un hotel (ej. Marriott
  // Belén usa las rutas de SJO), el cliente no viene llegando en avión —
  // pedirle vuelo confunde (Diego 2026-09-15).
  const requiresFlight = Boolean(from) && flightInfoNeeded(from, pickupAddress);
  const totalChildSeats = infantSeats + convertibleSeats + boosterSeats;
  const timeLabel = TIME_OPTIONS.find(t => t.value === travelTime)?.label || travelTime;

  function buildWhatsappMessage() {
    const lines: string[] = [];
    if (route) {
      lines.push("Hi! I want to book a shuttle:");
      lines.push("");
      lines.push("Route: " + from + " to " + to);
      lines.push("Adults: " + adults);
      if (children > 0) lines.push("Children: " + children);
      lines.push("Total passengers: " + totalPax);
      lines.push("Vehicle: " + (vehicle === "staria" ? "Hyundai Staria" : "Toyota Hiace"));
      lines.push("Service: " + (serviceType === "vip" ? "VIP" : "Standard"));
      if (travelDate) lines.push("Date: " + travelDate);
      if (travelTime) lines.push("Time: " + timeLabel);
      if (flightNumber) lines.push("Flight: " + flightNumber);
      if (extraStops > 0) lines.push("Extra stops: " + extraStops + "hr (+$" + stopsExtra + ")");
      if (nightExtra > 0) lines.push("Late-night pickup (11PM-5AM): +$" + nightExtra);
      if (totalChildSeats > 0) {
        const seats: string[] = [];
        if (infantSeats > 0) seats.push(infantSeats + " infant");
        if (convertibleSeats > 0) seats.push(convertibleSeats + " convertible");
        if (boosterSeats > 0) seats.push(boosterSeats + " booster");
        lines.push("Child seats: " + seats.join(", "));
      }
      lines.push("");
      lines.push("Total: $" + totalPrice + " USD");
    } else {
      lines.push("Hi! I need a custom quote:");
      lines.push("");
      lines.push("Route: " + from + " to " + to);
      lines.push("Adults: " + adults);
      if (children > 0) lines.push("Children: " + children);
      if (travelDate) lines.push("Date: " + travelDate);
      if (travelTime) lines.push("Time: " + timeLabel);
      if (flightNumber) lines.push("Flight: " + flightNumber);
      if (extraStops > 0) lines.push("Extra stops: " + extraStops + "hr");
      if (totalChildSeats > 0) {
        const seats: string[] = [];
        if (infantSeats > 0) seats.push(infantSeats + " infant");
        if (convertibleSeats > 0) seats.push(convertibleSeats + " convertible");
        if (boosterSeats > 0) seats.push(boosterSeats + " booster");
        lines.push("Child seats: " + seats.join(", "));
      }
      lines.push("");
      lines.push("Could you help me with a quote?");
    }
    return lines.join("\n");
  }

  const whatsappUrl = "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(buildWhatsappMessage());

  const standardBtnClass = serviceType === "standard"
    ? "py-3 rounded-lg border-2 transition-all border-orange-600 bg-orange-100 text-orange-600"
    : "py-3 rounded-lg border-2 transition-all border-slate-200 text-slate-500 hover:border-slate-300";

  const vipBtnClass = serviceType === "vip"
    ? "py-3 rounded-lg border-2 transition-all border-orange-600 bg-orange-100 text-orange-600"
    : "py-3 rounded-lg border-2 transition-all border-slate-200 text-slate-500 hover:border-slate-300";

  const overCapacity = totalPax > 12;

  function handleAdultsChange(val: string) {
    if (val === "") { setAdultsStr(""); return; }
    const n = parseInt(val);
    if (isNaN(n)) return;
    setAdultsStr(Math.max(0, Math.min(12, n)).toString());
  }

  function handleChildrenChange(val: string) {
    if (val === "") { setChildrenStr(""); return; }
    const n = parseInt(val);
    if (isNaN(n)) return;
    setChildrenStr(Math.max(0, Math.min(11, n)).toString());
  }

  function handleAdultsBlur() {
    if (adultsStr === "" || parseInt(adultsStr) === 0) setAdultsStr("1");
  }

  function handleChildrenBlur() {
    if (childrenStr === "") setChildrenStr("0");
  }

  // routeLocked drives the compact "Selected route: A → B / [Change]" UI.
  // Guard against partial text: if the visitor typed "m" and hasn't
  // picked from the dropdown yet, we must NOT flip into locked mode
  // (Diego screenshot 2026-06-30 showed "La Fortuna → m" displayed as
  // a real selected route with a Change button and a Pickup address
  // field visible below). Both endpoints must be confirmed DB
  // locations for the locked UI to appear.
  const routeLocked =
    !!from && !!to && locationSet.has(from) && locationSet.has(to);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8">
      {routeLocked ? (
        <div className="mb-6 rounded-xl border border-slate-200 bg-orange-50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-orange-600 font-bold tracking-[0.18em] uppercase mb-1">
                {es ? "Ruta elegida" : "Selected route"}
              </div>
              <div className="text-base md:text-lg font-bold text-blue-900 leading-tight break-words">
                {from} <span className="text-orange-600">→</span> {to}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setFrom("");
                setTo("");
                setPickupAddress("");
                setDropoffAddress("");
              }}
              className="text-xs text-slate-500 hover:text-orange-600 transition-colors shrink-0"
            >
              {es ? "Cambiar" : "Change"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-2">
            <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
              <MapPin size={16} className="text-orange-600" />
              <span>{es ? "Lugar de recogida" : "Pickup Location"}</span>
            </label>
            <LocationInput
              value={from}
              onChange={setFrom}
              placeholder={es ? "Escribí o elegí el origen..." : "Type or select pickup..."}
              locations={locations}
              hotels={hotels}
              onHotelPick={handlePickupHotel}
            />
          </div>

          {/* Swap From ↔ To (plus the paired pickup/dropoff addresses
              so the address fields stay aligned with their locations).
              Sits BETWEEN the two location inputs — clicking it flips
              the whole pair in one action. Same button Diego added on
              the Hero search (2026-07-01). */}
          <div className="flex justify-center -my-1 relative z-10">
            <button
              type="button"
              onClick={() => {
                const nextFrom = to;
                const nextTo = from;
                const nextPickupAddr = dropoffAddress;
                const nextDropoffAddr = pickupAddress;
                setFrom(nextFrom);
                setTo(nextTo);
                setPickupAddress(nextPickupAddr);
                setDropoffAddress(nextDropoffAddr);
              }}
              aria-label={es ? "Intercambiar origen y destino" : "Swap pickup and drop-off"}
              title={es ? "Intercambiar origen y destino" : "Swap pickup and drop-off"}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-orange-300 bg-white hover:bg-orange-50 hover:border-orange-500/70 text-orange-600 transition-colors shadow-lg"
            >
              <ArrowLeftRight size={14} className="rotate-90" />
            </button>
          </div>

          <div className="mb-5 mt-2">
            <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
              <MapPin size={16} className="text-orange-600" />
              <span>{es ? "Lugar de destino" : "Drop-off Location"}</span>
            </label>
            <LocationInput
              value={to}
              onChange={setTo}
              placeholder={es ? "Escribí o elegí el destino..." : "Type or select destination..."}
              locations={locations}
              hotels={hotels}
              onHotelPick={handleDropoffHotel}
            />
          </div>
        </>
      )}

      {/* Specific pickup address (hotel, Airbnb, exact street). Free text
          only — suggestions OFF since 2026-10-04: Diego reported the hotel
          dropdown confused customers mid-typing, so the customer flow is
          plain typing; the admin panel keeps suggestions. */}
      <div className="mb-5">
        <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
          <MapPin size={16} className="text-orange-600" />
          <span>{es ? "Dirección de recogida" : "Pickup address"}</span>
        </label>
        <HotelAddressAutocomplete
          value={pickupAddress}
          onChange={setPickupAddress}
          onHotelPick={handlePickupHotel}
          hotels={hotels}
          contextArea={from}
          showSuggestions={false}
          placeholder={
            es ? "Hotel, Airbnb o dirección exacta..." : "Hotel, Airbnb, or exact address..."
          }
        />
        <p className="text-xs text-slate-500 mt-1">
          {es ? "¿Dónde te recoge el chofer?" : "Where should the driver pick you up?"}
        </p>
      </div>

      {/* Specific drop-off address */}
      <div className="mb-5">
        <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
          <MapPin size={16} className="text-orange-600" />
          <span>{es ? "Dirección de destino" : "Drop-off address"}</span>
        </label>
        <HotelAddressAutocomplete
          value={dropoffAddress}
          onChange={setDropoffAddress}
          onHotelPick={handleDropoffHotel}
          hotels={hotels}
          contextArea={to}
          showSuggestions={false}
          placeholder={
            es ? "Hotel, Airbnb o dirección exacta..." : "Hotel, Airbnb, or exact address..."
          }
        />
        <p className="text-xs text-slate-500 mt-1">
          {es ? "¿Dónde te dejamos?" : "Where would you like to be dropped off?"}
        </p>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div>
          <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
            <Calendar size={16} className="text-orange-600" />
            <span>{es ? "Fecha" : "Date"}</span>
          </label>
          <DatePicker
            value={travelDate}
            onChange={setTravelDate}
            placeholder={es ? "Elegí la fecha..." : "Select date..."}
            lang={lang}
            minDate={minPickupCRDate}
            disablePeakSeason
          />
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
            <Clock size={16} className="text-orange-600" />
            <span>{es ? "Hora de recogida" : "Pickup Time"}</span>
          </label>
          <select value={travelTime} onChange={(e) => setTravelTime(e.target.value)} className="w-full bg-white border border-slate-300 text-slate-900 rounded-lg px-3 py-3 focus:border-orange-600 outline-none">
            <option value="">{es ? "Elegí la hora..." : "Select time..."}</option>
            {timeOptionsFiltered.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
          </select>
          {isPickingEarliestDate && timeOptionsFiltered.length < TIME_OPTIONS.length && (
            <p className="text-[10px] text-slate-500 mt-1">
              {lang === "en"
                ? `Earlier times need ${MIN_LEAD_TIME_HOURS}h notice — pick a later slot or day.`
                : `Los horarios antes requieren ${MIN_LEAD_TIME_HOURS}h de anticipación — escoge un horario más tarde o otro día.`}
            </p>
          )}
        </div>
      </div>

      {requiresFlight ? (
        <div className="mb-5">
          <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
            <Plane size={16} className="text-orange-600" />
            <span>{es ? "Número de vuelo (opcional)" : "Flight Number (optional)"}</span>
          </label>
          <input type="text" value={flightNumber} onChange={(e) => setFlightNumber(e.target.value.toUpperCase())} placeholder={es ? "ej. UA1234, AV628" : "e.g. UA1234, AV628"} className="w-full bg-white border border-slate-300 text-slate-900 rounded-lg px-4 py-3 focus:border-orange-600 outline-none" />
          <p className="text-xs text-slate-500 mt-1">
            {es
              ? "Le damos seguimiento a tu vuelo para llegar a tiempo"
              : "We track your flight to ensure on-time pickup"}
          </p>
        </div>
      ) : null}

      <div className="mb-5">
        <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
          <Users size={16} className="text-orange-600" />
          <span>{es ? "Pasajeros" : "Passengers"}</span>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="text-xs text-slate-500 mb-1">{es ? "Adultos" : "Adults"}</div>
            <div className="text-xs text-slate-500 mb-2">{es ? "12+ años" : "12+ years"}</div>
            <input
              type="number"
              min="1"
              max="12"
              value={adultsStr}
              onChange={(e) => handleAdultsChange(e.target.value)}
              onBlur={handleAdultsBlur}
              className="w-full bg-white border border-slate-300 text-slate-900 rounded px-2 py-2 text-base"
            />
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="text-xs text-slate-500 mb-1">{es ? "Niños" : "Children"}</div>
            <div className="text-xs text-slate-500 mb-2">{es ? "0-11 años" : "0-11 years"}</div>
            <input
              type="number"
              min="0"
              max="11"
              value={childrenStr}
              onChange={(e) => handleChildrenChange(e.target.value)}
              onBlur={handleChildrenBlur}
              className="w-full bg-white border border-slate-300 text-slate-900 rounded px-2 py-2 text-base"
            />
          </div>
        </div>
        {!overCapacity ? (
          <div className="text-xs text-slate-500 mt-2 text-center">
            {es
              ? `Total: ${totalPax} ${totalPax === 1 ? "pasajero" : "pasajeros"} - `
              : `Total: ${totalPax} ${totalPax === 1 ? "passenger" : "passengers"} - `}
            {vehicle === "staria" ? "Hyundai Staria" : "Toyota Hiace"}
          </div>
        ) : (
          <div className="text-xs text-red-600 mt-2 text-center">
            {es
              ? "Máximo 12 en total. Para grupos más grandes escribinos por WhatsApp."
              : "Max 12 total. Contact us via WhatsApp for larger groups."}
          </div>
        )}
      </div>

      <div className="mb-5">
        <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
          <MapPinned size={16} className="text-orange-600" />
          <span>{es ? "Paradas extra (opcional)" : "Extra Stops (optional)"}</span>
        </label>
        <select
          value={extraStops}
          onChange={(e) => setExtraStops(parseInt(e.target.value))}
          className="w-full bg-white border border-slate-300 text-slate-900 rounded-lg px-3 py-3 focus:border-orange-600 outline-none"
        >
          <option value="0">{es ? "Sin paradas extra" : "No extra stops"}</option>
          <option value="1">{es ? "Parada de 1 hora (+$35)" : "1 hour stop (+$35)"}</option>
          <option value="2">{es ? "Parada de 2 horas (+$70)" : "2 hour stop (+$70)"}</option>
          <option value="3">{es ? "Parada de 3 horas (+$105)" : "3 hour stop (+$105)"}</option>
        </select>
        <p className="text-xs text-slate-500 mt-1">
          {es
            ? "Agregá paradas para comer, ver un mirador, tomar fotos, etc."
            : "Add stops for restaurants, scenic viewpoints, photo opportunities, etc."}
        </p>
      </div>

      <div className="mb-5">
        <label className="flex items-center gap-2 text-sm text-blue-900 font-semibold mb-2">
          <Baby size={16} className="text-orange-600" />
          <span>{es ? "Sillas para niños (GRATIS)" : "Child Seats (FREE)"}</span>
        </label>
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="text-xs text-slate-500 mb-1">{es ? "Bebé" : "Infant"}</div>
            <div className="text-xs text-slate-500 mb-2">{es ? "0-12 meses" : "0-12 months"}</div>
            <select value={infantSeats} onChange={(e) => setInfantSeats(parseInt(e.target.value))} className="w-full bg-white border border-slate-300 text-slate-900 rounded px-2 py-1 text-sm">
              <option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
            </select>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="text-xs text-slate-500 mb-1">{es ? "Convertible" : "Convertible"}</div>
            <div className="text-xs text-slate-500 mb-2">{es ? "1-4 años" : "1-4 years"}</div>
            <select value={convertibleSeats} onChange={(e) => setConvertibleSeats(parseInt(e.target.value))} className="w-full bg-white border border-slate-300 text-slate-900 rounded px-2 py-1 text-sm">
              <option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
            </select>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div className="text-xs text-slate-500 mb-1">{es ? "Butaca" : "Booster"}</div>
            <div className="text-xs text-slate-500 mb-2">{es ? "4-12 años" : "4-12 years"}</div>
            <select value={boosterSeats} onChange={(e) => setBoosterSeats(parseInt(e.target.value))} className="w-full bg-white border border-slate-300 text-slate-900 rounded px-2 py-1 text-sm">
              <option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <label className="text-sm text-blue-900 font-semibold mb-2 block">
          {es ? "Tipo de servicio" : "Service Type"}
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => setServiceType("standard")} className={standardBtnClass}>
            <div className="font-bold text-sm">{es ? "Estándar" : "Standard"}</div>
            <div className="text-xs mt-1">{es ? "Cómodo" : "Comfortable"}</div>
          </button>
          <button onClick={() => setServiceType("vip")} className={vipBtnClass}>
            <div className="font-bold text-sm flex items-center justify-center gap-1">
              <Crown size={14} />
              <span>VIP</span>
            </div>
            <div className="text-xs mt-1">+<Price usd={vipExtraFor(totalPax || 1)} /></div>
          </button>
        </div>

        {/* "What's included" panel — shown for whichever tier is selected
            so the visitor sees what they're paying for before adding to
            cart. Especially important on VIP so the +$80 feels justified. */}
        <div className="mt-3 bg-slate-50 border border-slate-200 rounded-lg p-4">
          {serviceType === "vip" ? (
            <>
              <div className="text-xs text-orange-600 font-bold tracking-wider uppercase mb-2 flex items-center gap-1.5">
                <Crown size={12} />
                {es
                  ? "VIP incluye todo lo anterior, más:"
                  : "VIP includes everything above, plus:"}
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-600">
                {(es
                  ? [
                      "Parada turística flexible de 1–2h",
                      "Kit de bienvenida: cervezas locales, gaseosas, snacks",
                      "Chofer concierge con recomendaciones a la medida",
                      "Cargadores USB y WiFi a bordo",
                      "Ideal para lunas de miel y viajes especiales",
                    ]
                  : [
                      "1–2h flexible tourist stop",
                      "Welcome Kit: local beers, sodas, snacks",
                      "Concierge driver with personalized tips",
                      "USB chargers & onboard WiFi",
                      "Ideal for honeymoons & special trips",
                    ]
                ).map((line) => (
                  <li key={line} className="flex items-start gap-1.5">
                    <span className="text-orange-600 mt-0.5">✓</span>
                    {line}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <div className="text-xs text-orange-600 font-bold tracking-wider uppercase mb-2">
                {es ? "El estándar incluye:" : "Standard includes:"}
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-slate-600">
                {(es
                  ? [
                      "Servicio privado, puerta a puerta",
                      "Chofer profesional bilingüe",
                      "WiFi a bordo y agua embotellada",
                      "Sillas para niños sin costo, si las pedís",
                      "Seguimiento de vuelo y seguro completo",
                      "Paradas rápidas para baño, snacks o súper",
                      "Solo tu grupo, sin otros pasajeros",
                    ]
                  : [
                      "Private door-to-door service",
                      "Bilingual professional driver",
                      "Onboard WiFi & bottled water",
                      "Free child seats on request",
                      "Flight tracking & full insurance",
                      "Quick stops for bathroom, snacks or groceries",
                      "Just your group — no other passengers",
                    ]
                ).map((line) => (
                  <li key={line} className="flex items-start gap-1.5">
                    <span className="text-orange-600 mt-0.5">✓</span>
                    {line}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 text-center text-slate-500">
          {es ? "Buscando la ruta..." : "Looking for route..."}
        </div>
      ) : notFound ? (
        <div className="bg-orange-50 border border-slate-200 rounded-lg p-6 text-center">
          <p className="text-orange-600 font-semibold mb-2">
            {es ? "Ruta a la medida" : "Custom route"}
          </p>
          <p className="text-sm text-slate-500 mb-4">
            {es
              ? "No tenemos un precio fijo para esta ruta. Escribinos por WhatsApp y te la cotizamos."
              : "We don't have a fixed price. Contact us via WhatsApp for a custom quote."}
          </p>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-block bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg">
            <span>{es ? "Cotizar por WhatsApp" : "Get Custom Quote on WhatsApp"}</span>
          </a>
        </div>
      ) : route ? (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-6">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-3">
            <Clock size={14} />
            <span>
              {es ? "Duración: " : "Duration: "}
              {formatDuration(route.duracion)}
            </span>
            {requiresFlight ? (<><span>·</span><Plane size={14} /><span>{es ? "Ruta de aeropuerto" : "Airport route"}</span></>) : null}
          </div>
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">
                {es ? "Precio total" : "Total Price"}
              </div>
              <div className="text-4xl font-bold text-orange-600"><Price usd={totalPrice} /></div>
              <div className="text-[11px] text-slate-500 mt-1">
                {es
                  ? "Impuestos incluidos · El cobro se hace en USD por Tilopay"
                  : "Taxes included · Charged in USD via Tilopay"}
              </div>
            </div>
            {(serviceType === "vip" || extraStops > 0 || nightExtra > 0) ? (
              <div className="text-right">
                <div className="text-xs text-slate-500">{es ? "Base: " : "Base: "}<Price usd={basePrice} /></div>
                {serviceType === "vip" ? (<div className="text-xs text-orange-600">+ VIP: <Price usd={vipExtra} /></div>) : null}
                {extraStops > 0 ? (<div className="text-xs text-orange-600">+ {es ? "Paradas" : "Stops"}: <Price usd={stopsExtra} /></div>) : null}
                {nightExtra > 0 ? (<div className="text-xs text-orange-600">+ {es ? "Nocturno" : "Night"} (11PM–5AM): <Price usd={nightExtra} /></div>) : null}
              </div>
            ) : null}
          </div>
          {/* Ferry Puntarenas–Paquera con cambio de chofer (Diego
              2026-12-08): se avisa junto al precio, antes de agregar. */}
          {route && isFerryRoute(route.origen, route.destino) ? (
            <p className="mb-4 flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-snug text-sky-900">
              <span className="shrink-0" aria-hidden>⛴️</span>
              <span>{ferryNoticeShort(es ? "es" : "en")}</span>
            </p>
          ) : null}
          {/* Fecha y hora YA NO bloquean el add-to-cart (Diego, 2026-08-28:
              "a la hora de querer agregar un segundo viaje me está pidiendo
              igual llenar todos los datos").

              El candado original existía porque llegaban reservas sin fecha
              y Diego tenía que perseguir al cliente. Eso ahora lo cubre el
              checkout: BookingForm.tripGap() exige fecha, hora y pasajeros
              de CADA viaje y desactiva el botón de pago hasta tenerlos, así
              que sigue siendo imposible pagar sin fecha — sólo que se pide
              una vez al final en vez de en cada pierna.

              Sin este cambio el flujo quedaba asimétrico: el primer viaje
              entraba al carrito desde el hero sin pedir nada, pero "Add
              another trip" caía acá y volvía a exigirlo todo.

              El recargo nocturno tampoco se escapa: el checkout recalcula
              el total con nightSurchargeFor(pickupTime) cuando el cliente
              elige la hora.

              Pasajeros > 0 sí se sigue exigiendo: los inputs numéricos
              admiten string vacío en móvil (iOS no dispara blur antes del
              tap) y tanto el precio como el vehículo dependen del número. */}
          {(() => {
            const missingDate = !travelDate;
            const missingTime = !travelTime;
            const missingPax = totalPax < 1;
            const canAdd = !missingPax && !pickupTooSoon && !peakPaxBlocked;
            return (
              <>
                {pickupTooSoon && (
                  <div className="mb-3 rounded-lg border border-orange-500/50 bg-orange-50 px-4 py-3 text-xs text-amber-900">
                    <p className="leading-snug mb-2">
                      {lang === "en" ? LEAD_TIME_MESSAGE_EN : LEAD_TIME_MESSAGE_ES}
                    </p>
                    <a
                      href={lang === "en" ? WHATSAPP_URGENT_URL_EN : WHATSAPP_URGENT_URL_ES}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-green-600 hover:bg-green-500 text-slate-900 font-semibold text-xs px-3 py-1.5 transition-colors"
                    >
                      {lang === "en" ? "WhatsApp us" : "Escríbenos por WhatsApp"}
                    </a>
                  </div>
                )}
                {/* Temporada alta navideña: grupos >5 pax van a WhatsApp. */}
                {!pickupTooSoon && peakPaxBlocked && (
                  <div className="mb-3 rounded-lg border border-orange-500/50 bg-orange-50 px-4 py-3 text-xs text-amber-900">
                    <p className="leading-snug mb-2">
                      {lang === "en" ? PEAK_SEASON_MESSAGE_EN : PEAK_SEASON_MESSAGE_ES}
                    </p>
                    <a
                      href={lang === "en" ? WHATSAPP_URGENT_URL_EN : WHATSAPP_URGENT_URL_ES}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-green-600 hover:bg-green-500 text-slate-900 font-semibold text-xs px-3 py-1.5 transition-colors"
                    >
                      {lang === "en" ? "WhatsApp us" : "Escríbenos por WhatsApp"}
                    </a>
                  </div>
                )}
                {/* Pasajeros sigue siendo error bloqueante. */}
                {!pickupTooSoon && missingPax && (
                  <div className="text-xs text-orange-600/80 mb-2 text-center">
                    {lang === "es"
                      ? "Agregá al menos un pasajero para continuar."
                      : "Add at least one passenger to continue."}
                  </div>
                )}
                {/* Fecha/hora: aviso informativo, no bloquea. Le decimos al
                    visitante dónde se piden para que no sienta que se le
                    olvidó algo. */}
                {!pickupTooSoon && !missingPax && (missingDate || missingTime) && (
                  <div className="text-xs text-slate-500 mb-2 text-center">
                    {lang === "es"
                      ? "La fecha y la hora las podés poner al final, en el checkout."
                      : "You can set the date and time at checkout."}
                  </div>
                )}
                <button
                  type="button"
                  disabled={!canAdd}
                  onClick={() => {
                    if (!canAdd) return;
                    cartAddItem({
                      fromName: from,
                      toName: to,
                      date: travelDate,
                      pickupTime: travelTime,
                      passengers: totalPax,
                      children: parseInt(childrenStr) || 0,
                      flightNumber: flightNumber || undefined,
                      pickupPlace: pickupAddress.trim() || from,
                      dropoffPlace: dropoffAddress.trim() || to,
                      vehicleId: vehicle,
                      vehicleName: getVehicleName(vehicle),
                      serviceType,
                      extraStopHours: extraStops,
                      basePrice,
                      totalPrice,
                      duration: route ? formatDuration(route.duracion) : "",
                      infantSeats,
                      convertibleSeats,
                      boosterSeats,
                    });
                  }}
                  className="block w-full bg-orange-600 hover:bg-orange-700 disabled:bg-orange-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-lg text-center transition-colors"
                >
                  {/* CTA wording is the most-clicked moment of the funnel —
                      "Add to Cart" felt like ecommerce and confused first-time
                      bookers who just wanted to pay. We rename it based on
                      cart state:
                        empty cart  → "Continue" (90% of bookings — one shuttle)
                        has items   → "Add another trip" (multi-leg planners) */}
                  <span>
                    {cartItemCount === 0
                      ? es
                        ? "Continuar"
                        : "Continue"
                      : es
                        ? "Agregar otro viaje"
                        : "Add another trip"}
                  </span>
                  <ArrowRight size={16} className="inline ml-1" />
                </button>
              </>
            );
          })()}
        </div>
      ) : (
        /* Antes esto era `null`: si lo escrito en origen/destino no
           calzaba EXACTO con una ubicación de la lista (texto tecleado a
           mano sin tocar la sugerencia, o con/sin tilde), el visitante
           podía llenar dirección, fecha, hora, pasajeros, sillas y tipo
           de servicio… y al final no aparecía NADA: ni precio, ni botón,
           ni mensaje. Neil Tuller lo reportó DOS veces el 2026-10-20
           ("after I put in all the details, I didn't see a way to submit
           it") y otro cliente lo describió como "la página se congela".
           El formulario nunca debe terminar en un callejón sin salida:
           siempre se pinta algo que diga qué hacer. */
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-6 text-center">
          {(() => {
            const f = from.trim();
            const t = to.trim();
            if (f && t && f.toLowerCase() === t.toLowerCase()) {
              return (
                <p className="text-sm text-orange-600">
                  {es
                    ? "El origen y el destino no pueden ser el mismo lugar. Elegí un destino diferente."
                    : "Pickup and drop-off can't be the same place. Please pick a different drop-off."}
                </p>
              );
            }
            if (f && t) {
              // Hay texto en ambos campos pero al menos uno no es una
              // ubicación confirmada de la lista.
              const fromOk = locationSet.has(from);
              const toOk = locationSet.has(to);
              const which = !fromOk && !toOk
                ? (es ? "el origen y el destino" : "your pickup and drop-off")
                : !fromOk
                  ? (es ? "el origen" : "your pickup location")
                  : (es ? "el destino" : "your drop-off location");
              return (
                <>
                  <p className="text-sm text-slate-600 mb-1">
                    {es
                      ? `Para ver el precio y continuar, elegí ${which} de la lista de sugerencias (tocá una opción mientras escribís).`
                      : `To see the price and continue, pick ${which} from the suggestion list (tap an option while typing).`}
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    {es
                      ? "¿No aparece tu lugar en la lista? Escribinos y te cotizamos al instante."
                      : "Can't find your place in the list? Message us and we'll quote it right away."}
                  </p>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg"
                  >
                    <span>{es ? "Cotizar por WhatsApp" : "Get a quote on WhatsApp"}</span>
                  </a>
                </>
              );
            }
            return (
              <p className="text-sm text-slate-500">
                {es
                  ? "Elegí el origen y el destino arriba para ver el precio y continuar."
                  : "Pick your pickup and drop-off above to see the price and continue."}
              </p>
            );
          })()}
        </div>
      )}
    </div>
  );
}
