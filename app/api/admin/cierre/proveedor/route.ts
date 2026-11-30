// El Excel del cierre semanal de UN proveedor: lo que se le manda por
// WhatsApp al cerrar la semana.
//
//   GET /api/admin/cierre/proveedor?semana=2026-11-24&provider=7
//
// `semana` es el lunes (si cae en otro día se corrige al lunes de esa
// semana); `provider` es providers.id, o vacío para la fila "(sin proveedor)".
// Formato de "Control Pagos. Semana.xlsx" de Diego: sección WEB (con IVA
// 13% en fórmulas) y sección LINK/WeTravel (sin IVA), con los montos a pagar
// al pie. Si la semana está cerrada, N1 dice "Semana cerrada" y se avisa si
// el detalle ya no cuadra con lo congelado; si no, va marcado BORRADOR. Requiere la
// cookie de sesión del admin. Nunca lleva teléfonos del cliente ni lo que
// pagó el cliente.
import { isAdminAuthed } from "@/lib/admin-auth";
import { cargarSemana, cierreDeProveedor } from "@/lib/cierre-datos";
import { construirCierreProveedorXlsx, nombreArchivoCierreProveedor } from "@/lib/cierre-xlsx";
import { esFechaIso, hoyCR, lunesDeLaSemana } from "@/lib/cierre-semanal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!(await isAdminAuthed())) {
    return new Response("No autorizado", { status: 401 });
  }

  const sp = new URL(request.url).searchParams;
  const pedida = sp.get("semana") || "";
  const lunes = lunesDeLaSemana(esFechaIso(pedida) ? pedida : hoyCR());
  const providerRaw = (sp.get("provider") || "").trim();
  if (providerRaw && !/^\d+$/.test(providerRaw)) {
    return new Response("Proveedor inválido", { status: 400 });
  }
  const providerId = providerRaw ? Number(providerRaw) : null;

  const semana = await cargarSemana(lunes);
  const prov = cierreDeProveedor(semana, providerId);
  if (!prov) {
    return new Response("Ese proveedor no tiene viajes en esa semana", { status: 404 });
  }

  const xlsx = await construirCierreProveedorXlsx({
    lunes,
    resumen: prov.resumen,
    viajes: prov.viajes,
    cerrado: semana.cerrado,
    pagado: prov.pagado,
  });

  return new Response(new Uint8Array(xlsx), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${nombreArchivoCierreProveedor(prov.resumen.proveedor, lunes)}"`,
      "cache-control": "no-store",
    },
  });
}
