// El Excel del cierre semanal de UN proveedor: lo que se le manda por
// WhatsApp al cerrar la semana.
//
//   GET /api/admin/cierre/proveedor?semana=2026-11-24&provider=7
//
// `semana` es el lunes (si cae en otro día se corrige al lunes de esa
// semana); `provider` es providers.id, o vacío para la fila "(sin proveedor)".
// Si la semana está cerrada salen los montos congelados en cierre_pagos; si
// no, los calculados en vivo y el archivo va marcado BORRADOR. Requiere la
// cookie de sesión del admin. Nunca lleva teléfonos del cliente ni lo que
// pagó el cliente.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isAdminAuthed } from "@/lib/admin-auth";
import { cargarSemana, cierreDeProveedor } from "@/lib/cierre-datos";
import { construirCierreProveedorXlsx, nombreArchivoCierreProveedor } from "@/lib/cierre-xlsx";
import { esFechaIso, hoyCR, lunesDeLaSemana } from "@/lib/cierre-semanal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let logoPromise: Promise<Buffer | undefined> | null = null;
function logo(): Promise<Buffer | undefined> {
  if (!logoPromise) {
    logoPromise = readFile(join(process.cwd(), "public/logo-ptcr.png")).catch(() => undefined);
  }
  return logoPromise;
}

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
    logoPng: await logo(),
  });

  return new Response(new Uint8Array(xlsx), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${nombreArchivoCierreProveedor(prov.resumen.proveedor, lunes)}"`,
      "cache-control": "no-store",
    },
  });
}
