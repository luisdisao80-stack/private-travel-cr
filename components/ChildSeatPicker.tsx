"use client";

import { Minus, Plus } from "lucide-react";
import { CHILD_SEAT_PRICES_USD, childSeatsExtraFor } from "@/lib/quote-helpers";
import Price from "@/components/Price";

/**
 * Selector de sillas para niños: nido (bebé), silla convertible y booster.
 *
 * Desde el 16-dic-2026 las sillas SE COBRAN, por silla y por tramo (Diego).
 * Antes el cotizador las ofrecía "GRATIS" con tres <select>; ahora cada
 * tipo es una tarjeta con su rango de peso/edad, su precio y un contador,
 * como en los sitios de alquiler de carros, y el total del tramo las suma
 * vía computeTripTotal(). Vive en un componente aparte porque lo usan el
 * cotizador detallado y la tarjeta de cada viaje en el checkout: si las
 * dos pantallas tuvieran su propia copia, se desincronizarían (precio,
 * rangos, textos).
 */

export type ChildSeatCounts = {
  infantSeats: number;
  convertibleSeats: number;
  boosterSeats: number;
};

type SeatKind = {
  key: keyof ChildSeatCounts;
  price: number;
  name: { en: string; es: string };
  range: { en: string; es: string };
  Icon: () => React.ReactElement;
};

// Iconos propios (trazo simple, currentColor): lucide no trae silla de
// auto ni booster, y una foto de stock con niños ajenos no va con la marca.
function InfantIcon() {
  return (
    <svg viewBox="0 0 48 48" width={40} height={40} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 22c0-8 6-13 16-13s16 5 16 13" />
      <path d="M10 22h28l-3 14H13z" />
      <path d="M19 36v4M29 36v4" />
      <circle cx="24" cy="26" r="3.5" />
      <path d="M20 31c1.5 1.3 6.5 1.3 8 0" />
    </svg>
  );
}

function ChildSeatIcon() {
  return (
    <svg viewBox="0 0 48 48" width={40} height={40} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 6h16a3 3 0 0 1 3 3v19H13V9a3 3 0 0 1 3-3z" />
      <path d="M11 28h26l-2 12H13z" />
      <path d="M19 12v12M29 12v12" />
      <path d="M19 24h10" />
    </svg>
  );
}

function BoosterIcon() {
  return (
    <svg viewBox="0 0 48 48" width={40} height={40} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M8 28h32v8a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z" />
      <path d="M12 28c2-5 6-7 12-7s10 2 12 7" />
      <path d="M8 34h32" />
    </svg>
  );
}

const KINDS: SeatKind[] = [
  {
    key: "infantSeats",
    price: CHILD_SEAT_PRICES_USD.infant,
    name: { en: "Infant seat", es: "Nido para bebé" },
    range: { en: "0–13 kg · 0–12 months", es: "0–13 kg · 0–12 meses" },
    Icon: InfantIcon,
  },
  {
    key: "convertibleSeats",
    price: CHILD_SEAT_PRICES_USD.convertible,
    name: { en: "Child seat", es: "Silla para niño" },
    range: { en: "9–18 kg · 1–4 years", es: "9–18 kg · 1–4 años" },
    Icon: ChildSeatIcon,
  },
  {
    key: "boosterSeats",
    price: CHILD_SEAT_PRICES_USD.booster,
    name: { en: "Booster seat", es: "Booster" },
    range: { en: "15–36 kg · 4–12 years", es: "15–36 kg · 4–12 años" },
    Icon: BoosterIcon,
  },
];

const MAX_PER_KIND = 3;

type Props = {
  es: boolean;
  value: ChildSeatCounts;
  onChange: (next: ChildSeatCounts) => void;
};

export default function ChildSeatPicker({ es, value, onChange }: Props) {
  const total = childSeatsExtraFor(value);
  const set = (key: keyof ChildSeatCounts, n: number) =>
    onChange({ ...value, [key]: Math.max(0, Math.min(MAX_PER_KIND, n)) });

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {KINDS.map((k) => {
          const count = value[k.key] || 0;
          const active = count > 0;
          return (
            <div
              key={k.key}
              className={`rounded-lg border p-3 flex sm:flex-col items-center sm:items-stretch gap-3 sm:gap-2 transition-colors ${
                active ? "border-orange-500 bg-orange-50" : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className={`shrink-0 ${active ? "text-orange-600" : "text-slate-400"}`}>
                <k.Icon />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-blue-900 leading-tight">
                  {es ? k.name.es : k.name.en}
                </div>
                <div className="text-[11px] text-slate-500">{es ? k.range.es : k.range.en}</div>
                <div className="text-[11px] font-semibold text-orange-600 mt-0.5">
                  +<Price usd={k.price} /> {es ? "por tramo" : "per trip"}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0 sm:justify-between sm:mt-1">
                <button
                  type="button"
                  onClick={() => set(k.key, count - 1)}
                  disabled={count <= 0}
                  aria-label={es ? `Quitar ${k.name.es}` : `Remove ${k.name.en}`}
                  className="w-8 h-8 rounded-md border border-slate-300 bg-white text-slate-700 flex items-center justify-center disabled:opacity-40 hover:border-orange-500"
                >
                  <Minus size={14} />
                </button>
                <span className="w-6 text-center text-sm font-bold text-blue-900 tabular-nums">{count}</span>
                <button
                  type="button"
                  onClick={() => set(k.key, count + 1)}
                  disabled={count >= MAX_PER_KIND}
                  aria-label={es ? `Agregar ${k.name.es}` : `Add ${k.name.en}`}
                  className="w-8 h-8 rounded-md border border-slate-300 bg-white text-slate-700 flex items-center justify-center disabled:opacity-40 hover:border-orange-500"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-start justify-between gap-3 mt-2">
        <p className="text-[11px] text-slate-500">
          {es
            ? "La ley de Costa Rica exige silla o booster para menores de 12 años (o menos de 1,45 m). Se cobran por silla y por tramo."
            : "Costa Rican law requires a car seat or booster for children under 12 (or under 1.45 m). Charged per seat, per trip."}
        </p>
        {total > 0 ? (
          <span className="text-xs font-semibold text-orange-600 whitespace-nowrap">
            {es ? "Sillas: " : "Seats: "}+<Price usd={total} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
