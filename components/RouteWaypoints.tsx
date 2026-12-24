import NextImage from "next/image";
import { Clock, MapPin, Route as RouteIcon, Camera, PlusCircle } from "lucide-react";
import type { RouteWaypoints as RouteWaypointsData } from "@/lib/route-waypoints";
import type { RoutePhoto } from "@/lib/route-photos";

/**
 * "Stops along the way" — la carretera, el tiempo real y las paradas con
 * nombre propio de las rutas que más vendemos (lib/route-waypoints.ts).
 *
 * Sustituye la lista pelada "What can you see between X and Y?" que sale de
 * routes.points_of_interest cuando la ruta tiene paradas propias: la lista
 * decía "Sarchí" y punto; esto dice dónde queda, cuánto tarda y si está
 * incluida o se pide como tiempo extra. Servidor puro, cero JS.
 */
export default function RouteWaypoints({
  data,
  originName,
  destName,
  duracion,
  photos = [],
}: {
  data: RouteWaypointsData;
  originName: string;
  destName: string;
  /** routes.duracion crudo ("3 H", "5,5 H"), por si hiciera falta. */
  duracion: string | null;
  /** Fotos reales de paradas (lib/route-photos.ts ROUTE_STOP_PHOTOS). */
  photos?: RoutePhoto[];
}) {
  const quick = data.stops.filter((s) => s.kind === "quick");
  const extra = data.stops.filter((s) => s.kind === "extra");

  return (
    <section className="mb-12" aria-labelledby="route-waypoints-heading">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-orange-50 border border-slate-200 flex items-center justify-center">
          <RouteIcon size={20} className="text-orange-600" />
        </div>
        <h2 id="route-waypoints-heading" className="text-2xl font-bold text-blue-900">
          Stops along the way from {originName} to {destName}
        </h2>
      </div>

      {/* El viaje de un vistazo: tiempo real y distancia cuando la sabemos. */}
      <div className="grid sm:grid-cols-2 gap-3 mb-6">
        <div className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <Clock size={20} className="text-orange-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-slate-900">Travel time</p>
            <p className="text-sm text-slate-600 leading-relaxed">{data.time}</p>
          </div>
        </div>
        <div className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <MapPin size={20} className="text-orange-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              The road{data.distanceKm ? ` · about ${data.distanceKm} km` : ""}
            </p>
            <p className="text-sm text-slate-600 leading-relaxed">{data.road}</p>
          </div>
        </div>
      </div>

      {quick.length > 0 ? (
        <>
          <h3 className="text-lg font-bold text-blue-900 mb-3 flex items-center gap-2">
            <Camera size={18} className="text-orange-600" />
            Quick stops included in the price
          </h3>
          <p className="text-sm text-slate-500 mb-4">
            Restroom, coffee and photo stops of 10–20 minutes are always included — just tell your driver.
          </p>
          <ul className="grid md:grid-cols-2 gap-3 mb-8">
            {quick.map((s) => (
              <li key={s.name} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="font-semibold text-slate-900">{s.name}</p>
                <p className="text-xs text-slate-500 mb-2">{s.where}</p>
                <p className="text-sm text-slate-600 leading-relaxed">{s.blurb}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {extra.length > 0 ? (
        <>
          <h3 className="text-lg font-bold text-blue-900 mb-3 flex items-center gap-2">
            <PlusCircle size={18} className="text-orange-600" />
            Worth adding as extra time
          </h3>
          <p className="text-sm text-slate-500 mb-4">
            Longer visits are added by the hour when you book, or as a VIP transfer with flexible stops.
          </p>
          <ul className="grid md:grid-cols-2 gap-3">
            {extra.map((s) => (
              <li key={s.name} className="rounded-xl border border-orange-200 bg-orange-50/40 p-4">
                <p className="font-semibold text-slate-900">{s.name}</p>
                <p className="text-xs text-slate-500 mb-2">{s.where}</p>
                <p className="text-sm text-slate-600 leading-relaxed">{s.blurb}</p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {photos.length > 0 ? (
        <div className="mt-8">
          <h3 className="text-lg font-bold text-blue-900 mb-3 flex items-center gap-2">
            <Camera size={18} className="text-orange-600" />
            Photos from stops along the way
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {photos.map((p) => (
              <figure key={p.src} className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                <div className="relative aspect-[4/3] bg-slate-100">
                  <NextImage
                    src={p.src}
                    alt={p.alt}
                    fill
                    sizes="(max-width: 768px) 50vw, 33vw"
                    className="object-cover"
                  />
                </div>
                {p.caption ? (
                  <figcaption className="px-3 py-2 text-xs text-slate-500">{p.caption}</figcaption>
                ) : null}
              </figure>
            ))}
          </div>
        </div>
      ) : null}
      {/* duracion se acepta para no romper la firma si mañana se muestra el
          dato crudo al lado del tiempo en palabras. */}
      <span className="sr-only">{duracion ?? ""}</span>
    </section>
  );
}
