import { redirect } from "next/navigation";
import { Baby, Plane, Star } from "lucide-react";
import { isAdminAuthed } from "@/lib/admin-auth";
import { cargarTramosDia } from "@/lib/despacho-dia";
import { hoyCR, sumarDias } from "@/lib/cierre-semanal";
import { fechaLarga, hora12, sillasTexto, vueloValido } from "@/lib/hoja-servicio";
import ImprimirBarra from "@/components/admin/ImprimirBarra";

// Hoja del día para la oficina: los viajes de una fecha, en orden de hora,
// con la información del viaje (hora, reserva, cliente, pasajeros, vehículo,
// extras, dónde recoger y dónde llevar), el origen del pago (Web / WeTravel /
// Agencia) y el precio que pagó el cliente por el viaje, que Diego pidió el
// 11-dic-2026 para cuadrar en la oficina. A propósito no lleva chofer/proveedor
// ni neto: para eso está la tabla de /admin/despacho y la hoja de cada chofer.
//
// Vive en el grupo (print) y no en (authed) para salir del tema oscuro del
// panel: se imprime en blanco y negro sobre papel carta. Por eso repite el
// chequeo de sesión que (authed)/layout.tsx hace por los demás.

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Viajes del día · Private Travel CR",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ fecha?: string }>;

export default async function ImprimirDespachoPage({ searchParams }: { searchParams: SearchParams }) {
  if (!(await isAdminAuthed())) redirect("/admin/login");

  const sp = await searchParams;
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha || "") ? (sp.fecha as string) : sumarDias(hoyCR(), 1);
  const { tramos, error } = await cargarTramosDia(fecha);
  const pendientes = tramos.filter((t) => t.status !== "approved").length;
  const totalDia = tramos.reduce((acc, t) => acc + Number(t.it.totalPrice || 0), 0);
  // "sábado 12 de diciembre de 2026" -> solo la primera en mayúscula (con
  // `capitalize` de CSS saldría "Sábado 12 De Diciembre De 2026").
  const largo = fechaLarga(fecha);
  const titulo = largo.charAt(0).toUpperCase() + largo.slice(1);

  return (
    <div id="hoja-dia" className="min-h-screen bg-white text-gray-900">
      {/* Al imprimir, fuera todo lo que el layout raíz cuelga del body
          (banner de cookies, carrito…): solo queda esta hoja. */}
      <style>{`
        @page { size: letter; margin: 12mm; }
        @media print {
          body > :not(#hoja-dia):not(:has(#hoja-dia)) { display: none !important; }
          #hoja-dia { min-height: 0; }
          #hoja-dia tr { break-inside: avoid; }
        }
      `}</style>

      <ImprimirBarra volverA={`/admin/despacho?fecha=${fecha}`} />

      <div className="max-w-5xl mx-auto px-6 py-6 print:px-0 print:py-0 print:max-w-none">
        <div className="flex items-end justify-between gap-4 border-b-2 border-gray-900 pb-2 mb-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-gray-500">Private Travel CR · Despacho</div>
            <h1 className="text-xl font-bold">{titulo}</h1>
          </div>
          <div className="text-right text-xs text-gray-600">
            <div>
              <span className="font-bold text-gray-900">{tramos.length}</span> viaje{tramos.length === 1 ? "" : "s"}
            </div>
            {pendientes > 0 && <div>{pendientes} con pago pendiente</div>}
            <div>
              Total <span className="font-bold text-gray-900">${totalDia.toFixed(0)}</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="border border-red-300 bg-red-50 text-red-800 text-sm rounded-md px-3 py-2 mb-3">
            {error.message}
          </div>
        )}

        {tramos.length === 0 ? (
          <p className="text-center text-gray-500 py-16 text-sm">No hay viajes para este día.</p>
        ) : (
          <table className="w-full text-[12px] leading-snug border-collapse">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-gray-500 border-b border-gray-400">
                <th className="py-1.5 pr-3 font-semibold w-[70px]">Hora</th>
                <th className="py-1.5 pr-3 font-semibold">Reserva · Cliente</th>
                <th className="py-1.5 pr-3 font-semibold w-[27%]">Recoger en</th>
                <th className="py-1.5 pr-3 font-semibold w-[27%]">Llevar a</th>
                <th className="py-1.5 font-semibold text-right w-[60px]">Precio</th>
              </tr>
            </thead>
            <tbody>
              {tramos.map((t) => {
                const it = t.it;
                const sillas = sillasTexto(it);
                const vuelo = vueloValido(it.flightNumber);
                const flightTime = (it as { flightTime?: string }).flightTime;
                const paradas = (it.extraStopNames || []).filter(Boolean);
                return (
                  <tr key={t.key} className="border-b border-gray-300 align-top">
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <div className="font-mono text-sm font-bold">{hora12(it.pickupTime || "") || "—"}</div>
                      {/* Origen del pago: Web (Tilopay, contra factura), WeTravel,
                          Agencia o Pendiente (sin pagar). Relleno sólido para Web
                          para que se distinga de un vistazo en blanco y negro. */}
                      <span
                        className={`inline-block mt-0.5 text-[9px] font-bold uppercase tracking-wider px-1 py-px rounded border ${
                          t.pago === "Web"
                            ? "border-gray-900 bg-gray-900 text-white"
                            : "border-gray-500 text-gray-700"
                        }`}
                      >
                        {t.pago}
                      </span>
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-mono text-[10px] text-gray-500">
                        {t.orden}
                        {t.tramo > 1 ? ` · tramo ${t.tramo}` : ""}
                      </div>
                      <div className="font-semibold text-[13px]">{t.cliente}</div>
                      <div className="text-gray-700 flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
                        <span>
                          {it.passengers} pax{it.children ? ` (${it.children} niños)` : ""}
                        </span>
                        <span>· {it.vehicleName}</span>
                        {it.serviceType === "vip" && (
                          <span className="inline-flex items-center gap-0.5 font-bold">
                            <Star size={10} /> VIP
                          </span>
                        )}
                        {!!it.extraStopHours && (
                          <span>
                            · parada {it.extraStopHours} h{paradas.length ? `: ${paradas.join(", ")}` : ""}
                          </span>
                        )}
                        {sillas.length > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <Baby size={10} /> {sillas.join(", ")}
                          </span>
                        )}
                        {vuelo && (
                          <span className="inline-flex items-center gap-0.5">
                            <Plane size={10} /> {it.flightNumber}
                            {flightTime ? ` ${hora12(flightTime)}` : ""}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 pr-3">
                      <div>{it.pickupPlace || it.fromName}</div>
                      <div className="text-gray-500 text-[11px]">{it.fromName}</div>
                    </td>
                    <td className="py-2 pr-3">
                      <div>{it.dropoffPlace || it.toName}</div>
                      <div className="text-gray-500 text-[11px]">
                        {it.toName}
                        {it.duration ? ` · ${it.duration}` : ""}
                      </div>
                    </td>
                    {/* Lo que pagó el cliente por este tramo (venta, no neto). */}
                    <td className="py-2 text-right font-mono text-sm font-bold whitespace-nowrap">
                      ${Number(it.totalPrice || 0).toFixed(0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        <p className="text-[10px] text-gray-500 mt-4">
          Uso interno. Precio = lo que pagó el cliente por el viaje. Web = pagado en el sitio (Tilopay, el proveedor factura); WeTravel / Agencia =
          cobrado fuera del sitio. Sin chofer ni neto a propósito: eso va en la tabla de despacho y en la hoja de servicio de cada chofer.
        </p>
      </div>
    </div>
  );
}
