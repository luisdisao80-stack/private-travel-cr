import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { hoyCR, sumarDias, esFechaIso } from "@/lib/cierre-semanal";
import { cargarVentasExternas, montoVenta } from "@/lib/external-sales";
import ManualBookingForm from "@/components/admin/ManualBookingForm";
import { createManualBookingAction } from "../actions";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Agregar viaje manual · Admin · Private Travel CR",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ fecha?: string }>;

// Venta por WhatsApp pagada por WeTravel que no pasó por el sitio: se mete
// como reserva real para que entre al despacho, al Excel del día y a las
// confirmaciones. Ver createManualBookingAction.
export default async function NuevoViajeManualPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const fecha = esFechaIso(sp.fecha) ? (sp.fecha as string) : sumarDias(hoyCR(), 1);

  // Ventas anotadas a mano en los últimos 4 meses y todavía sin reserva, para
  // poder vincular (y avisar si una parece ser esta misma).
  const { ventas, conVinculo } = await cargarVentasExternas({ desde: sumarDias(hoyCR(), -120) });
  const sinReserva = ventas
    .filter((v) => !v.booking_order)
    .map((v) => ({
      id: v.id,
      amount_usd: montoVenta(v),
      sale_date: v.sale_date,
      customer_name: v.customer_name,
      route: v.route,
      notes: v.notes,
    }));

  return (
    <div className="max-w-5xl">
      <Link href={`/admin/despacho?fecha=${fecha}`} className="inline-flex items-center gap-1 text-xs text-adm-muted hover:text-adm-accent-hover mb-4">
        <ChevronLeft size={14} /> Despacho
      </Link>
      <div className="mb-6">
        <h1 className="text-2xl md:text-3xl font-bold">Agregar viaje manual</h1>
        <p className="text-xs text-adm-faint mt-1 max-w-3xl">
          Para ventas por WhatsApp ya <b>pagadas por WeTravel</b> que no tienen reserva en el sistema. Se crea una
          reserva PTCR real, aprobada y marcada como pagada por WeTravel: aparece en el despacho (para asignar chofer y
          sacar la hoja de servicio), en el Excel del día y en las confirmaciones, como cualquier otra. No manda ningún
          link de pago.
        </p>
      </div>
      <ManualBookingForm fechaInicial={fecha} hoy={hoyCR()} ventas={sinReserva} puedeVincular={conVinculo} action={createManualBookingAction} />
    </div>
  );
}
