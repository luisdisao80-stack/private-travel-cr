// El archivo del cierre semanal, en Excel.
//
// Hojas: "Resumen" es con la que se paga (una fila por proveedor, su monto y
// cuantos viajes le exigen factura), "Detalle" es el respaldo, viaje por
// viaje, para cuando un proveedor reclama, y despues una hoja por proveedor
// externo con el formato que Diego usa para pagarles (ver agregarHojaProveedor).
//
// Los colores son los del sitio y de los correos de reserva: naranja de
// encabezado, azul para los subtotales, verde para lo que ya se pago.
import ExcelJS from "exceljs";
import {
  IVA_PORCENTAJE,
  fechaCorta,
  rotuloSemana,
  type Cierre,
  type ResumenProveedor,
  type ViajeCierre,
} from "@/lib/cierre-semanal";

const NARANJA = "FFEA580C";
const AZUL = "FF1E3A8A";
const VERDE = "FF16A34A";
const GRIS = "FFF3F4F6";
const BLANCO = "FFFFFFFF";

const MONEDA = '"$"#,##0.00';

function encabezado(ws: ExcelJS.Worksheet, fila: number, color: string) {
  const r = ws.getRow(fila);
  r.font = { bold: true, color: { argb: BLANCO }, size: 11 };
  r.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } };
  r.alignment = { vertical: "middle" };
  r.height = 22;
}

/** true si a ese proveedor ya se le pago esta semana. */
export type Pagados = Record<string, boolean>;

function clave(r: ResumenProveedor): string {
  return String(r.providerId ?? r.proveedor);
}

export async function construirCierreXlsx(
  c: Cierre,
  opts: { cerrado?: boolean; pagados?: Pagados } = {}
): Promise<Buffer> {
  const { cerrado = false, pagados = {} } = opts;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Private Travel CR";
  wb.created = new Date();

  // ------------------------------------------------------------ Resumen
  const res = wb.addWorksheet("Resumen", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  res.mergeCells("A1:I1");
  res.getCell("A1").value = `Cierre semanal de proveedores · ${rotuloSemana(c.lunes)}`;
  res.getCell("A1").font = { bold: true, size: 14, color: { argb: AZUL } };
  res.getRow(1).height = 26;

  res.mergeCells("A2:I2");
  res.getCell("A2").value =
    `${c.totalViajes} viajes · ${c.porProveedor.length} proveedores · ` +
    (cerrado ? "semana CERRADA" : "semana abierta, los montos pueden cambiar");
  res.getCell("A2").font = { size: 10, color: { argb: "FF6B7280" } };

  res.addRow([]);
  res.addRow([
    "Proveedor",
    "Viajes",
    "Con factura",
    "Sin factura",
    "Neto USD",
    "IVA 13%",
    "Total a pagar",
    "Pagado",
    "Notas",
  ]);
  encabezado(res, 4, NARANJA);

  for (const r of c.porProveedor) {
    const fila = res.addRow([
      r.proveedor,
      r.viajes,
      r.viajesConFactura,
      r.viajesSinFactura,
      r.esPlanta ? null : r.montoUsd,
      r.cobraIva ? r.ivaUsd : null,
      r.esPlanta ? null : r.totalUsd,
      pagados[clave(r)] ? "SI" : "",
      r.esPlanta
        ? `De planta: no se le paga por servicio. Ventas de sus viajes: $${r.ventasUsd.toFixed(2)}`
        : r.cobraIva
          ? "Factura electronica: +13% IVA en los viajes de la web"
          : "",
    ]);
    fila.getCell(5).numFmt = MONEDA;
    fila.getCell(6).numFmt = MONEDA;
    fila.getCell(7).numFmt = MONEDA;
    fila.getCell(7).font = { bold: true };
    if (pagados[clave(r)]) {
      fila.getCell(8).font = { bold: true, color: { argb: VERDE } };
    }
    if (r.esPlanta) {
      fila.font = { color: { argb: "FF6B7280" }, italic: true };
    }
    if (r.viajesConFactura > 0) {
      fila.getCell(3).font = { bold: true, color: { argb: AZUL } };
    }
  }

  const totalFila = res.addRow([
    "TOTAL A PAGAR",
    c.totalViajes,
    c.porProveedor.reduce((s, r) => s + r.viajesConFactura, 0),
    c.porProveedor.reduce((s, r) => s + r.viajesSinFactura, 0),
    c.totalUsd,
    c.totalIvaUsd,
    c.totalAPagarUsd,
    "",
    "",
  ]);
  totalFila.font = { bold: true, color: { argb: BLANCO } };
  totalFila.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
  totalFila.getCell(5).numFmt = MONEDA;
  totalFila.getCell(6).numFmt = MONEDA;
  totalFila.getCell(7).numFmt = MONEDA;

  res.columns = [
    { width: 26 },
    { width: 9 },
    { width: 13 },
    { width: 13 },
    { width: 13 },
    { width: 11 },
    { width: 14 },
    { width: 10 },
    { width: 40 },
  ];

  // ------------------------------------------------------------ Detalle
  const det = wb.addWorksheet("Detalle", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  det.addRow([
    "Fecha",
    "Orden",
    "Cliente",
    "Ruta",
    "Hora",
    "Pax",
    "Proveedor",
    "Entro por",
    "Lleva factura",
    "Neto USD",
    "IVA 13%",
    "A pagar",
    "Nota",
  ]);
  encabezado(det, 1, NARANJA);

  for (const v of c.viajes) {
    const fila = det.addRow([
      fechaCorta(v.fecha),
      v.orden,
      v.cliente,
      v.ruta,
      v.hora,
      v.pax,
      v.proveedor,
      v.origen,
      v.factura ? "SI" : "no",
      v.esPlanta ? null : v.netoUsd,
      v.cobraIva && v.netoUsd != null ? v.ivaUsd : null,
      v.esPlanta || v.netoUsd == null ? null : v.netoUsd + v.ivaUsd,
      v.nota,
    ]);
    fila.getCell(10).numFmt = MONEDA;
    fila.getCell(11).numFmt = MONEDA;
    fila.getCell(12).numFmt = MONEDA;
    if (v.factura) {
      fila.getCell(9).font = { bold: true, color: { argb: AZUL } };
    }
    if (v.origen === "Pendiente") {
      fila.getCell(8).font = { bold: true, color: { argb: "FFDC2626" } };
    }
    if (v.esPlanta) {
      fila.getCell(7).font = { color: { argb: "FF6B7280" }, italic: true };
    }
  }

  // Bandas grises por dia, para poder seguir una fila larga con el ojo.
  let fila = 2;
  let anterior = "";
  let gris = false;
  for (const v of c.viajes) {
    if (v.fecha !== anterior) {
      gris = !gris;
      anterior = v.fecha;
    }
    if (gris) {
      det.getRow(fila).fill = { type: "pattern", pattern: "solid", fgColor: { argb: GRIS } };
    }
    fila += 1;
  }

  det.columns = [
    { width: 20 },
    { width: 12 },
    { width: 22 },
    { width: 38 },
    { width: 8 },
    { width: 6 },
    { width: 20 },
    { width: 11 },
    { width: 13 },
    { width: 11 },
    { width: 10 },
    { width: 11 },
    { width: 34 },
  ];

  // ------------------------------------------- una hoja por proveedor
  // El mismo formato que el Excel individual que se le manda a cada uno.
  const usados = new Set<string>(["resumen", "detalle"]);
  for (const r of c.porProveedor) {
    if (r.esPlanta) continue;
    const viajes = c.viajes.filter((v) =>
      r.providerId == null ? v.providerId == null : v.providerId === r.providerId
    );
    agregarHojaProveedor(wb, nombreHojaUnico(r.proveedor, usados), {
      resumen: r,
      viajes,
      cerrado,
      pagado: Boolean(pagados[clave(r)]),
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/** cierre-proveedores-2026-11-24.xlsx */
export function nombreArchivoCierre(lunes: string): string {
  return `cierre-proveedores-${lunes}.xlsx`;
}

// ------------------------------------------------- Hoja de UN proveedor
// El formato que Diego ya usa para pagar ("Control Pagos. Semana.xlsx"): sin
// celdas combinadas, dos secciones con las mismas 12 columnas (A–L):
//
//   1. Viajes pagados por la WEB (Sale Type "WEB"): Tax = Net * 13% y
//      Net + Tax, fila TOTAL y "Monto a Pagar con Impuesto".
//   2. Viajes pagados por LINK / WeTravel (Sale Type "LINK"): Tax = 0, fila
//      TOTAL y "Monto a Pagar sin Impuesto".
//   Al final, "Total a pagar WEB + WT".
//
// Las celdas de impuesto y totales son FÓRMULAS de Excel, no valores, para
// que Diego pueda corregir un neto y que todo se recalcule. Si la semana no
// está cerrada, N1 lleva la marca BORRADOR sin tocar las columnas A–L.
// Misma regla que la hoja de servicio: nunca lleva teléfonos del cliente ni
// el precio que pagó el cliente.

const AMARILLO = "FFFFFF00";
const MONEDA_DIEGO = '"$"###,##0.00';
const ROJO = "FFDC2626";

const CABECERA_DIEGO = [
  "Client",
  "Booking",
  "Date",
  "Time",
  "Pax/Qty",
  "Pickup Place",
  "Drop-off Place",
  "Supplier",
  "Sale Type",
  "Net",
  "Tax",
  "Net + Tax",
];

/** "PTCR-2307" → "#2307" (como lo escribe Diego). */
function bookingCorto(orden: string): string {
  const m = orden.match(/(\d+)\s*$/);
  return m ? `#${m[1]}` : orden;
}

/** Fecha YYYY-MM-DD como celda de fecha de Excel. */
function celdaFecha(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** "14:30" como celda de hora de Excel (fracción de día sobre el epoch 1899-12-30). */
function celdaHora(h: string): Date | null {
  const m = h.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return new Date(Date.UTC(1899, 11, 30, Number(m[1]), Number(m[2])));
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Nombre de hoja válido en Excel: sin []:*?/\ y máximo 31 caracteres. */
export function nombreHoja(nombre: string): string {
  const limpio = nombre.replace(/[[\]:*?/\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31).trim();
  return limpio || "Proveedor";
}

/** Igual que nombreHoja pero único dentro del libro (sin distinguir mayúsculas). */
export function nombreHojaUnico(nombre: string, usados: Set<string>): string {
  const base = nombreHoja(nombre);
  let n = base;
  for (let i = 2; usados.has(n.toLowerCase()); i++) {
    const sufijo = ` (${i})`;
    n = base.slice(0, 31 - sufijo.length).trim() + sufijo;
  }
  usados.add(n.toLowerCase());
  return n;
}

export type HojaProveedorOpts = {
  /** Resumen del proveedor: congelado si la semana está cerrada, en vivo si no. */
  resumen: ResumenProveedor;
  /** Sus viajes de la semana, ya filtrados. */
  viajes: ViajeCierre[];
  /** false = la semana sigue abierta: la hoja sale marcada BORRADOR en N1. */
  cerrado: boolean;
  /** Ya se le pagó (solo tiene sentido con la semana cerrada). */
  pagado?: boolean;
};

/**
 * Agrega al libro la hoja de un proveedor con el formato de Diego.
 * Devuelve la hoja, por si hay que tocarla después.
 */
export function agregarHojaProveedor(
  wb: ExcelJS.Workbook,
  nombre: string,
  o: HojaProveedorOpts
): ExcelJS.Worksheet {
  const { resumen: r, viajes, cerrado, pagado = false } = o;
  const ws = wb.addWorksheet(nombre, {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const porFechaHora = (a: ViajeCierre, z: ViajeCierre) =>
    a.fecha.localeCompare(z.fecha) || a.hora.localeCompare(z.hora) || a.orden.localeCompare(z.orden);
  const web = viajes.filter((v) => v.origen === "Web").sort(porFechaHora);
  const link = viajes.filter((v) => v.origen !== "Web").sort(porFechaHora);

  function cabecera() {
    const fila = ws.addRow(CABECERA_DIEGO);
    fila.font = { bold: true };
    fila.alignment = { vertical: "middle" };
  }

  function amarillo(celda: ExcelJS.Cell) {
    celda.font = { bold: true };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AMARILLO } };
  }

  /** Una sección completa. Devuelve el número de la fila "Monto a Pagar". */
  function seccion(lista: ViajeCierre[], tipo: "WEB" | "LINK", rotuloMonto: string): number {
    cabecera();
    const primera = ws.rowCount + 1;
    let sumaNeto = 0;
    let sumaIva = 0;

    for (const v of lista) {
      const neto = v.netoUsd ?? 0;
      // En la web el proveedor factura: Net * 13%. En LINK (WeTravel) no hay IVA.
      const conIva = tipo === "WEB" && v.cobraIva;
      const iva = conIva ? redondear(neto * IVA_PORCENTAJE / 100) : 0;
      sumaNeto += neto;
      sumaIva += iva;

      const fila = ws.addRow([
        v.cliente,
        bookingCorto(v.orden) + (v.tramo > 1 ? ` (${v.tramo})` : ""),
        celdaFecha(v.fecha),
        celdaHora(v.hora),
        v.pax || null,
        v.desde,
        v.hasta,
        v.proveedor,
        tipo,
        v.netoUsd,
        null,
        null,
      ]);
      const n = fila.number;
      fila.getCell(2).font = { bold: true };
      fila.getCell(3).numFmt = "yyyy-mm-dd";
      fila.getCell(4).numFmt = "h:mm AM/PM";
      fila.getCell(9).font = { bold: true };
      fila.getCell(10).numFmt = MONEDA_DIEGO;
      fila.getCell(11).numFmt = MONEDA_DIEGO;
      fila.getCell(12).numFmt = MONEDA_DIEGO;
      if (conIva) {
        fila.getCell(11).value = { formula: `J${n}*${IVA_PORCENTAJE}%`, result: iva };
      } else {
        fila.getCell(11).value = 0;
      }
      fila.getCell(12).value = { formula: `J${n}+K${n}`, result: redondear(neto + iva) };
    }
    // Siempre al menos una fila en el rango del SUM, aunque no haya viajes.
    if (lista.length === 0) ws.addRow([]);
    const ultima = ws.rowCount;

    ws.addRow([]);
    const tot = ws.addRow([]);
    const t = tot.number;
    tot.getCell(9).value = "TOTAL";
    tot.getCell(10).value = { formula: `SUM(J${primera}:J${ultima})`, result: redondear(sumaNeto) };
    tot.getCell(11).value = { formula: `SUM(K${primera}:K${ultima})`, result: redondear(sumaIva) };
    tot.getCell(12).value = { formula: `SUM(J${t}:K${t})`, result: redondear(sumaNeto + sumaIva) };
    for (const c of [9, 10, 11, 12]) amarillo(tot.getCell(c));
    for (const c of [10, 11, 12]) tot.getCell(c).numFmt = MONEDA_DIEGO;

    ws.addRow([]);
    const monto = ws.addRow([]);
    monto.getCell(6).value = rotuloMonto;
    monto.getCell(7).value = { formula: `L${t}`, result: redondear(sumaNeto + sumaIva) };
    monto.getCell(7).numFmt = MONEDA_DIEGO;
    amarillo(monto.getCell(6));
    amarillo(monto.getCell(7));
    return monto.number;
  }

  const montoWeb = seccion(web, "WEB", "Monto a Pagar con Impuesto");
  ws.addRow([]);
  ws.addRow([]);
  const montoLink = seccion(link, "LINK", "Monto a Pagar sin Impuesto");

  ws.addRow([]);
  ws.addRow([]);
  ws.addRow([]);
  const fin = ws.addRow([]);
  fin.getCell(6).value = "Total a pagar WEB + WT";
  fin.getCell(6).font = { bold: true };
  const totalVivo = redondear(
    viajes.reduce((s, v) => {
      const neto = v.netoUsd ?? 0;
      return s + neto + (v.origen === "Web" && v.cobraIva ? redondear(neto * IVA_PORCENTAJE / 100) : 0);
    }, 0)
  );
  fin.getCell(7).value = { formula: `G${montoWeb}+G${montoLink}`, result: totalVivo };
  fin.getCell(7).numFmt = MONEDA_DIEGO;
  fin.getCell(7).font = { bold: true };

  // Marcas fuera de las columnas A–L, para no romper el formato.
  if (!cerrado) {
    ws.getCell("N1").value = "BORRADOR · la semana no está cerrada, los montos pueden cambiar";
    ws.getCell("N1").font = { bold: true, color: { argb: ROJO } };
  } else {
    ws.getCell("N1").value = pagado ? "Semana cerrada · PAGADO" : "Semana cerrada";
    ws.getCell("N1").font = { bold: pagado, color: { argb: pagado ? VERDE : "FF6B7280" } };
    // Lo congelado al cerrar manda. Si el detalle de ahora suma distinto, se avisa.
    if (Math.abs(totalVivo - r.totalUsd) > 0.005) {
      ws.getCell("N2").value =
        `Cerrado con $${r.totalUsd.toFixed(2)} (neto $${r.montoUsd.toFixed(2)} + IVA $${r.ivaUsd.toFixed(2)}); ` +
        `el detalle actual suma $${totalVivo.toFixed(2)} porque se movió un neto después de cerrar.`;
      ws.getCell("N2").font = { bold: true, color: { argb: ROJO } };
    }
  }

  ws.columns = [
    { width: 20 },
    { width: 12 },
    { width: 12 },
    { width: 11 },
    { width: 8 },
    { width: 40 },
    { width: 40 },
    { width: 18 },
    { width: 10 },
    { width: 12 },
    { width: 12 },
    { width: 13 },
    { width: 3 },
    { width: 60 },
  ];
  return ws;
}

export type CierreProveedorOpts = HojaProveedorOpts & {
  /** Sin uso en el layout (va en el nombre del archivo); se deja por claridad. */
  lunes: string;
};

/** El Excel individual de un proveedor: un libro con solo su hoja. */
export async function construirCierreProveedorXlsx(o: CierreProveedorOpts): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Private Travel CR";
  wb.created = new Date();
  agregarHojaProveedor(wb, nombreHoja(o.resumen.proveedor), o);
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/** "Transportes Mora S.A." → "transportes-mora-sa" */
export function slugProveedor(nombre: string): string {
  const s = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "proveedor";
}

/** cierre-transportes-mora-2026-11-24.xlsx */
export function nombreArchivoCierreProveedor(proveedor: string, lunes: string): string {
  return `cierre-${slugProveedor(proveedor)}-${lunes}.xlsx`;
}
