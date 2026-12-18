"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  X,
  Trash2,
  MapPin,
  Calendar,
  Users,
  Crown,
  Clock,
  ShoppingCart,
  ArrowRight,
  Plane,
  Route,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/CartContext";
import { useLanguage } from "@/lib/LanguageContext";
import { useCurrency } from "@/lib/CurrencyContext";
import { formatPrice } from "@/lib/currency";
import { isAirport } from "@/lib/quote-helpers";
import { isFerryRoute, ferryNoticeShort } from "@/lib/ferry-routes";
import {
  isFirstTripLeadTimeOk,
  isCartPeakSeasonOk,
  LEAD_TIME_MESSAGE_EN,
  LEAD_TIME_MESSAGE_ES,
  PEAK_SEASON_MESSAGE_EN,
  PEAK_SEASON_MESSAGE_ES,
  WHATSAPP_URGENT_URL_EN,
  WHATSAPP_URGENT_URL_ES,
} from "@/lib/booking-rules";
import Price from "@/components/Price";

// BookingForm se carga bajo demanda, no con el resto de la página.
//
// El carrito vive en el layout raíz, o sea que se monta en TODAS las
// páginas. Con el import estático, BookingForm — y con él el calendario
// (react-day-picker + date-fns + radix, ~35 KB de los cuales el 80% no
// se usaba) — viajaba en el bundle inicial del home aunque el carrito
// estuviera cerrado y el visitante nunca llegara al checkout.
//
// Lighthouse trata como bloqueante del LCP todo script que termine de
// bajar antes del primer pintado, así que ese peso muerto se pagaba
// directo en el score. Con `ssr: false` el chunk recién se pide cuando
// el visitante abre el carrito y toca "checkout", que es el único
// momento en que el formulario existe en pantalla.
const BookingForm = dynamic(() => import("@/components/BookingForm"), {
  ssr: false,
  loading: () => (
    <div className="p-8 flex justify-center">
      <div className="h-6 w-6 rounded-full border-2 border-slate-200 border-t-amber-400 animate-spin" />
    </div>
  ),
});

export default function Cart() {
  const { items, removeItem, clearCart, totalPrice, isCartOpen, setCartOpen } = useCart();
  const { t, lang } = useLanguage();
  const { currency, hydrated } = useCurrency();
  const router = useRouter();
  const [showBookingForm, setShowBookingForm] = useState(false);

  // Charges settle in USD via Tilopay regardless of display currency.
  // Surface the converted approximation under the USD total so EUR/GBP
  // browsers see roughly what they'll be billed in their currency.
  const showCurrencyHint = hydrated && currency !== "USD";
  const convertedTotal = formatPrice(totalPrice, currency);

  // Lock body scroll while the drawer is open so the underlying page can't
  // scroll behind the overlay (also kills mobile rubber-banding).
  useEffect(() => {
    if (!isCartOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isCartOpen]);

  const handleClose = () => {
    setCartOpen(false);
    setShowBookingForm(false);
  };

  // Cart-side pre-validation. BookingForm has always enforced these
  // rules (lead time, flight-number-for-airport-pickup, no same-same
  // route), but the cart drawer used to only check items.length > 0 —
  // so a visitor with a stale cart (lead-time window closed overnight) or a
  // half-configured trip would hit Continue, land on checkout, and see
  // the Pay button silently disabled with no clear reason. Now we
  // surface the specific issue right here so they can fix it before
  // even leaving the drawer.
  const leadTimeOk = isFirstTripLeadTimeOk(items);
  // Temporada alta navideña (19–31 dic): sold out total en reservas web —
  // grupos más grandes van a WhatsApp. Ver lib/booking-rules.ts.
  const peakSeasonOk = isCartPeakSeasonOk(items);
  const airportMissingFlightIndex = items.findIndex(
    (it) =>
      isAirport(it.fromName) &&
      !(it.flightNumber && it.flightNumber.trim().length > 0),
  );
  const sameRouteIndex = items.findIndex(
    (it) => it.fromName.trim().toLowerCase() === it.toName.trim().toLowerCase(),
  );
  // Viajes agregados desde el hero: entran sin fecha ni hora a propósito
  // (Diego 2026-08, "carrito primero, detalles al final"). Acá sólo lo
  // avisamos; completarlos es trabajo del checkout.
  const missingScheduleIndex = items.findIndex(
    (it) => !it.date || !it.pickupTime,
  );

  // First-issue message + type — used to render a single banner above
  // Continue. Order matters: lead-time is the only issue that can't be
  // fixed inside the checkout form (the clock has already run out), so
  // it takes precedence with the WhatsApp fallback CTA.
  type CartIssue =
    | { kind: "leadTime" }
    | { kind: "peakSeason" }
    | { kind: "missingFlight"; tripIndex: number; fromName: string }
    | { kind: "missingSchedule"; tripIndex: number }
    | { kind: "sameRoute"; tripIndex: number };

  let cartIssue: CartIssue | null = null;
  if (items.length > 0) {
    if (!leadTimeOk) {
      cartIssue = { kind: "leadTime" };
    } else if (!peakSeasonOk) {
      cartIssue = { kind: "peakSeason" };
    } else if (sameRouteIndex !== -1) {
      cartIssue = { kind: "sameRoute", tripIndex: sameRouteIndex };
    } else if (missingScheduleIndex !== -1) {
      cartIssue = { kind: "missingSchedule", tripIndex: missingScheduleIndex };
    } else if (airportMissingFlightIndex !== -1) {
      const it = items[airportMissingFlightIndex];
      cartIssue = {
        kind: "missingFlight",
        tripIndex: airportMissingFlightIndex,
        fromName: it.fromName,
      };
    }
  }

  // Qué issues BLOQUEAN el Continue. `sameRoute` sí (no hay forma de
  // arreglarlo en el checkout: hay que borrar el viaje) y `leadTime`
  // también (el reloj ya se pasó, sólo queda WhatsApp).
  //
  // `missingSchedule` NO bloquea: el checkout es justamente el lugar
  // donde se elige fecha y hora en el flujo nuevo. Bloquear acá sería
  // un callejón sin salida — el drawer no tiene con qué completarlas.
  //
  // `missingFlight` tampoco: BookingForm lo dejó de exigir el
  // 2026-08-18 (Diego lo quiere como dato útil, no como traba) y este
  // gate quedó desincronizado. Con el hero agregando al carrito, un
  // SJO → La Fortuna (el par más vendido) nacía SIEMPRE sin vuelo y se
  // hubiera trabado acá sin manera de arreglarlo.
  // `peakSeason` también bloquea: el checkout no puede partir el grupo —
  // la única salida es coordinar por WhatsApp.
  const blockingIssue =
    cartIssue &&
    (cartIssue.kind === "leadTime" ||
      cartIssue.kind === "peakSeason" ||
      cartIssue.kind === "sameRoute");
  const isCartValid = items.length > 0 && !blockingIssue;

  const handleContinue = () => {
    if (!isCartValid) return;
    setCartOpen(false);
    // /book uses ?checkout=1 to skip the calculator and render the booking form.
    router.push("/book?checkout=1");
  };

  const handleBack = () => {
    setShowBookingForm(false);
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "";
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString(lang === "en" ? "en-US" : "es-ES", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Convierte "HH:MM" (24h) a formato 12h amigable: "11:30 PM"
  const formatTime = (timeStr: string) => {
    if (!timeStr || !timeStr.includes(":")) return timeStr;
    const [hStr, mStr] = timeStr.split(":");
    const h = parseInt(hStr, 10);
    if (isNaN(h)) return timeStr;
    const period = h < 12 ? "AM" : "PM";
    const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
    return `${h12}:${mStr} ${period}`;
  };

  return (
    // El carrito se monta en el layout raiz, o sea en TODAS las paginas.
    // Mientras usaba framer-motion, la libreria (77 KB transferidos /
    // 247 KB parseados) entraba al bundle inicial del home aunque el
    // carrito estuviera cerrado. Ahora la entrada del drawer y el fade
    // del backdrop son animaciones CSS (`cart-fade-in` / `cart-slide-in`).
    <>
      {isCartOpen && (
        <>
          {/* Backdrop */}
          <div
            onClick={handleClose}
            className="cart-fade-in fixed inset-0 bg-black/70 backdrop-blur-sm z-[60]"
          />

          {/* Drawer */}
          <div
            className="cart-slide-in fixed top-0 right-0 bottom-0 w-full sm:w-[480px] bg-white border-l border-slate-200 z-[70] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-gradient-to-b from-amber-500/5 to-transparent">
              <div className="flex items-center gap-2">
                <ShoppingCart className="text-orange-600" size={22} />
                <h2 className="text-xl font-bold text-blue-900">
                  {showBookingForm ? t.cart.bookingDetails : t.cart.title}
                </h2>
                {!showBookingForm && items.length > 0 && (
                  <span className="text-sm text-slate-500">
                    ({items.length} {items.length === 1 ? t.cart.transfer : t.cart.transfers})
                  </span>
                )}
              </div>
              <button
                onClick={handleClose}
                aria-label={t.cart.close}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-all"
              >
                <X size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto">
              {!showBookingForm ? (
                items.length === 0 ? (
                  /* Empty state */
                  <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                    <div className="w-20 h-20 rounded-full bg-orange-50 flex items-center justify-center mb-4">
                      <ShoppingCart size={32} className="text-orange-600/50" />
                    </div>
                    <h3 className="text-slate-900 font-semibold mb-2">{t.cart.emptyTitle}</h3>
                    <p className="text-slate-500 text-sm mb-6">{t.cart.emptyDescription}</p>
                    <Button
                      onClick={handleClose}
                      className="bg-orange-600 hover:bg-orange-700 text-slate-900 font-semibold"
                    >
                      {t.cart.startBooking}
                      <ArrowRight size={16} className="ml-2" />
                    </Button>
                  </div>
                ) : (
                  /* Cart items */
                  <div className="p-5 space-y-3">
                    {items.map((item, idx) => (
                      <div
                        key={item.id}
                        className="cart-item-in relative p-4 rounded-xl border border-slate-200 bg-gradient-to-br from-white/[0.04] to-transparent"
                      >
                        {/* Number badge */}
                        <div className="absolute -top-2.5 left-3 bg-orange-600 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
                          #{idx + 1}
                        </div>

                        {/* Delete button */}
                        <button
                          onClick={() => removeItem(item.id)}
                          aria-label={t.cart.removeItem}
                          className="absolute top-3 right-3 p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-full transition-all"
                        >
                          <Trash2 size={14} />
                        </button>

                        {/* Route */}
                        <div className="mb-3 pr-8">
                          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                            <MapPin size={14} className="text-orange-600 flex-shrink-0" />
                            <span className="truncate">{item.fromName}</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
                            <ArrowRight size={14} className="text-orange-600 flex-shrink-0" />
                            <span className="truncate">{item.toName}</span>
                          </div>
                        </div>

                        {/* Details */}
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 mb-3">
                          <div className="flex items-center gap-1.5">
                            <Calendar size={12} />
                            {/* Los viajes agregados desde el hero llegan
                                sin fecha/hora: en vez de un hueco vacío
                                (que parecía un bug) lo decimos y
                                aclaramos dónde se completa. */}
                            {item.date ? (
                              <span>{formatDate(item.date)}</span>
                            ) : (
                              <span className="text-orange-600/90 font-medium">
                                {lang === "es" ? "Falta la fecha" : "Date missing"}
                              </span>
                            )}
                            {item.pickupTime ? (
                              <>
                                <span className="text-slate-500">·</span>
                                <Clock size={12} className="text-orange-600/70" />
                                <span className="text-orange-600/90 font-medium">{formatTime(item.pickupTime)}</span>
                              </>
                            ) : (
                              <>
                                <span className="text-slate-500">·</span>
                                <Clock size={12} className="text-orange-600/70" />
                                <span className="text-orange-600/90 font-medium">
                                  {lang === "es" ? "Falta la hora" : "Time missing"}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Users size={12} />
                            {item.passengers} {t.cart.pax}
                            {item.children > 0 && (
                              <span className="text-orange-600/80 ml-1">
                                ({item.children} {item.children === 1 ? t.cart.child : t.cart.children})
                              </span>
                            )}
                          </div>
                          {/* Travel time (Diego 2026-09-07): la duración ya
                              venía en cada item del carrito (sale en el
                              email y el PDF) pero el drawer no la mostraba. */}
                          {item.duration && (
                            <div className="flex items-center gap-1.5">
                              <Route size={12} className="text-orange-600/70" />
                              <span>
                                {lang === "es" ? "Tiempo de viaje: " : "Travel time: "}
                                <span className="font-medium text-slate-600">{item.duration}</span>
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Ferry con cambio de chofer (Diego 2026-12-08):
                            se repite acá porque el carrito es lo último
                            que ve antes de ir a pagar. */}
                        {isFerryRoute(item.fromName, item.toName) && (
                          <div className="mb-3 flex items-start gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs leading-snug text-sky-900">
                            <span className="shrink-0" aria-hidden>⛴️</span>
                            <span>{ferryNoticeShort(lang === "es" ? "es" : "en")}</span>
                          </div>
                        )}

                        {/* Pickup / Dropoff with vehicle photo */}
                        <div className="flex gap-3 mb-3 pb-3 border-b border-slate-200">
                          {/* Vehicle photo - left side */}
                          <div className="flex-shrink-0 w-40 h-28 rounded-lg overflow-hidden bg-white border border-slate-200 flex items-center justify-center p-2">
                            <img
                              src={
                                item.vehicleId === "staria"
                                  ? "/staria.webp"
                                  : item.vehicleId === "maxus"
                                    ? "/maxus-v90.webp"
                                    : "/hiace.png"
                              }
                              alt={item.vehicleName}
                              width={160}
                              height={112}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-contain"
                            />
                          </div>

                          {/* Pickup/Dropoff/Flight - right side */}
                          <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                            <div className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-green-400 mt-1.5 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <span className="text-slate-500">{t.cart.pickup}: </span>
                                {/* Fallback al nombre de la zona: el
                                    quick-add del hero sólo trae dirección
                                    exacta cuando eligieron un hotel. */}
                                <span className="text-slate-600 break-words">{item.pickupPlace || item.fromName}</span>
                              </div>
                            </div>
                            <div className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 flex-shrink-0" />
                              <div className="flex-1 min-w-0">
                                <span className="text-slate-500">{t.cart.dropoff}: </span>
                                <span className="text-slate-600 break-words">{item.dropoffPlace || item.toName}</span>
                              </div>
                            </div>
                            {item.flightNumber && (
                              <div className="flex items-start gap-2">
                                <Plane size={11} className="text-orange-600 mt-1 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <span className="text-slate-500">{t.cart.flight}: </span>
                                  <span className="text-orange-600 font-medium uppercase">{item.flightNumber}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Service + price */}
                        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                          <div className="flex items-center gap-2">
                            {item.serviceType === "vip" ? (
                              <span className="flex items-center gap-1 text-xs font-semibold text-orange-600">
                                <Crown size={12} />
                                VIP
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-600">
                                {t.cart.standard}
                              </span>
                            )}
                            <span className="text-xs text-slate-500">·</span>
                            <span className="text-xs text-slate-500">{item.vehicleName}</span>
                            {item.extraStopHours > 0 && (
                              <>
                                <span className="text-xs text-slate-500">·</span>
                                <span className="flex items-center gap-1 text-xs text-orange-600">
                                  <Clock size={11} />
                                  +{item.extraStopHours}h
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-orange-600 font-bold"><Price usd={item.totalPrice} /></div>
                        </div>

                        {/* Los nombres de las paradas, si las eligió por
                            nombre en la página de la ruta. El "+2h" de
                            arriba dice cuánto se cobra; esto dice qué
                            se compró — que es lo que revisa antes de
                            pagar.
                            Va FUERA de la fila de arriba: ahí adentro era
                            una tercera columna de un flex, y dos paradas
                            ("Poás Volcano National Park · La Paz
                            Waterfall Gardens") le comían el espacio al
                            precio. Acá abajo tiene el ancho entero. */}
                        {item.extraStopNames?.length ? (
                          <div className="mt-1.5 text-xs text-slate-500 break-words">
                            {item.extraStopNames.join(" · ")}
                          </div>
                        ) : null}
                      </div>
                    ))}

                    {/* Clear cart button */}
                    <button
                      onClick={clearCart}
                      className="w-full text-xs text-slate-500 hover:text-red-600 transition-colors py-2"
                    >
                      {t.cart.clearAll}
                    </button>
                  </div>
                )
              ) : (
                /* Booking form */
                <BookingForm onBack={handleBack} />
              )}
            </div>

            {/* Footer with total */}
            {!showBookingForm && items.length > 0 && (
              <div className="border-t border-slate-200 p-5 space-y-4 bg-gradient-to-t from-amber-500/5 to-transparent">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 text-sm">{t.cart.total}</span>
                  <div className="text-right">
                    <span className="text-3xl font-bold text-blue-900">
                      ${totalPrice.toFixed(2)}
                      <span className="text-sm text-slate-500 font-normal ml-1">USD</span>
                    </span>
                    {showCurrencyHint ? (
                      <div className="text-[11px] text-orange-600 mt-0.5">
                        ≈ {convertedTotal} {currency}
                      </div>
                    ) : null}
                    <div className="text-[11px] text-slate-500 mt-0.5">{t.quote.taxesIncluded} · {lang === "en" ? "Charges in USD via Tilopay" : "Cobros en USD vía Tilopay"}</div>
                  </div>
                </div>
                {cartIssue && (
                  <div
                    className={
                      // Ámbar = aviso que se resuelve más adelante;
                      // rojo = bloqueante. missingSchedule/missingFlight
                      // ya no bloquean, así que van en ámbar.
                      cartIssue.kind === "sameRoute"
                        ? "rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700"
                        : "rounded-lg border border-orange-500/50 bg-orange-50 px-4 py-3 text-xs text-amber-900"
                    }
                  >
                    {cartIssue.kind === "leadTime" && (
                      <>
                        <p className="leading-snug mb-2">
                          {lang === "es"
                            ? LEAD_TIME_MESSAGE_ES
                            : LEAD_TIME_MESSAGE_EN}
                        </p>
                        <a
                          href={
                            lang === "es"
                              ? WHATSAPP_URGENT_URL_ES
                              : WHATSAPP_URGENT_URL_EN
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-green-600 hover:bg-green-500 text-slate-900 font-semibold text-xs px-3 py-1.5 transition-colors"
                        >
                          {lang === "es"
                            ? "Escríbenos por WhatsApp"
                            : "WhatsApp us"}
                        </a>
                      </>
                    )}
                    {cartIssue.kind === "peakSeason" && (
                      <>
                        <p className="leading-snug mb-2">
                          {lang === "es"
                            ? PEAK_SEASON_MESSAGE_ES
                            : PEAK_SEASON_MESSAGE_EN}
                        </p>
                        <a
                          href={
                            lang === "es"
                              ? WHATSAPP_URGENT_URL_ES
                              : WHATSAPP_URGENT_URL_EN
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-green-600 hover:bg-green-500 text-slate-900 font-semibold text-xs px-3 py-1.5 transition-colors"
                        >
                          {lang === "es"
                            ? "Escríbenos por WhatsApp"
                            : "WhatsApp us"}
                        </a>
                      </>
                    )}
                    {cartIssue.kind === "missingSchedule" && (
                      <p className="leading-snug">
                        {lang === "es"
                          ? `Al viaje #${cartIssue.tripIndex + 1} le falta la fecha y la hora. Continuá al checkout para elegirlas.`
                          : `Trip #${cartIssue.tripIndex + 1} is missing its date and time. Continue to checkout to pick them.`}
                      </p>
                    )}
                    {cartIssue.kind === "missingFlight" && (
                      <p className="leading-snug">
                        {lang === "es"
                          ? `El viaje #${cartIssue.tripIndex + 1} (${cartIssue.fromName}) todavía no tiene número de vuelo. Es opcional, pero nos ayuda a rastrear retrasos — podés agregarlo en el checkout.`
                          : `Trip #${cartIssue.tripIndex + 1} (${cartIssue.fromName}) has no flight number yet. Optional, but it helps us track delays — you can add it at checkout.`}
                      </p>
                    )}
                    {cartIssue.kind === "sameRoute" && (
                      <p className="leading-snug">
                        {lang === "es"
                          ? `El origen y el destino del viaje #${cartIssue.tripIndex + 1} son iguales. Eliminá el viaje y agregalo de nuevo con destinos diferentes.`
                          : `Pickup and drop-off are the same on trip #${cartIssue.tripIndex + 1}. Remove that trip and add it again with different locations.`}
                      </p>
                    )}
                  </div>
                )}
                <Button
                  onClick={handleContinue}
                  disabled={!isCartValid}
                  title={
                    cartIssue?.kind === "leadTime"
                      ? lang === "es"
                        ? "El horario de reserva ya pasó — usá WhatsApp"
                        : "Lead time expired — use WhatsApp"
                      : cartIssue?.kind === "peakSeason"
                        ? lang === "es"
                          ? "Sold out del 19 al 31 de diciembre — consultá por WhatsApp"
                          : "Sold out Dec 19–31 — ask us on WhatsApp"
                        : cartIssue?.kind === "sameRoute"
                        ? lang === "es"
                          ? "Origen y destino son iguales en un viaje"
                          : "Pickup and drop-off are the same on a trip"
                        : undefined
                  }
                  className="w-full h-14 bg-orange-600 hover:bg-orange-700 text-white font-bold text-lg disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {t.cart.continueBooking}
                  <ArrowRight size={18} className="ml-2" />
                </Button>
                <button
                  onClick={() => {
                    setCartOpen(false);
                    // Used to bounce to /routes (listing of 90+ routes),
                    // which dropped the visitor's context — they'd see a
                    // catalog and have to find their next leg from
                    // scratch. Now we go straight to /book?add=1 which
                    // the BookWizardClient interprets as "render the
                    // calculator even though cart isn't empty". Same
                    // surface as the sidebar "Add another trip" CTA.
                    router.push("/book?add=1");
                  }}
                  className="w-full h-12 border border-slate-200 hover:border-orange-400 hover:bg-orange-50 text-orange-600 font-semibold rounded-md transition-all flex items-center justify-center gap-2"
                >
                  <span className="text-lg">+</span>
                  <span>
                    {lang === "es" ? "Agregar otro viaje" : "Add Another Trip"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
