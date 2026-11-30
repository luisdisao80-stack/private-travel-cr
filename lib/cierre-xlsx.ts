// El archivo del cierre semanal, en Excel.
//
// Dos hojas: "Resumen" es con la que se paga (una fila por proveedor, su
// monto y cuantos viajes le exigen factura) y "Detalle" es el respaldo,
// viaje por viaje, para cuando un proveedor reclama.
//
// Los colores son los del sitio y de los correos de reserva: naranja de
// encabezado, azul para los subtotales, verde para lo que ya se pago.
import ExcelJS from "exceljs";
import {
  domingoDeLaSemana,
  fechaCorta,
  rotuloSemana,
  type Cierre,
  type ResumenProveedor,
  type ViajeCierre,
} from "@/lib/cierre-semanal";
import { hora12 } from "@/lib/hoja-servicio";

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
        ? "De planta: no se le paga por servicio"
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

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/** cierre-proveedores-2026-11-24.xlsx */
export function nombreArchivoCierre(lunes: string): string {
  return `cierre-proveedores-${lunes}.xlsx`;
}

// ------------------------------------------------- Excel de UN proveedor
// Lo que se le manda al proveedor por WhatsApp al cerrar la semana: solo sus
// viajes, su neto, su IVA (si factura y el viaje entró por la web) y el total.
// Misma regla que la hoja de servicio: nunca lleva teléfonos del cliente ni
// el precio que pagó el cliente.

export type CierreProveedorOpts = {
  lunes: string;
  /** Resumen del proveedor: congelado si la semana está cerrada, en vivo si no. */
  resumen: ResumenProveedor;
  /** Sus viajes de la semana, ya filtrados. */
  viajes: ViajeCierre[];
  /** false = la semana sigue abierta: el archivo sale marcado BORRADOR. */
  cerrado: boolean;
  /** Ya se le pagó (solo tiene sentido con la semana cerrada). */
  pagado?: boolean;
  /** PNG del logo para el encabezado; si no viene, va solo texto. */
  logoPng?: Buffer;
};

export async function construirCierreProveedorXlsx(o: CierreProveedorOpts): Promise<Buffer> {
  const { lunes, resumen: r, viajes, cerrado, pagado = false, logoPng } = o;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Private Travel CR";
  wb.created = new Date();

  const ws = wb.addWorksheet("Cierre", {
    views: [{ state: "frozen", ySplit: 6 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  // Encabezado: logo a la izquierda, título y semana a la derecha.
  const ULTIMA = "I";
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 18;
  if (logoPng) {
    const img = wb.addImage({ buffer: logoPng as unknown as ExcelJS.Buffer, extension: "png" });
    // 400x175 px → 160x70, cabe en las filas 1–3 con la columna A ancha.
    ws.addImage(img, { tl: { col: 0, row: 0 }, ext: { width: 160, height: 70 } });
  }
  ws.mergeCells(`B1:${ULTIMA}1`);
  ws.getCell("B1").value = `Cierre semanal · ${r.proveedor}`;
  ws.getCell("B1").font = { bold: true, size: 16, color: { argb: AZUL } };
  ws.getCell("B1").alignment = { vertical: "middle" };

  ws.mergeCells(`B2:${ULTIMA}2`);
  ws.getCell("B2").value = `Semana del ${fechaCorta(lunes)} al ${fechaCorta(domingoDeLaSemana(lunes))}`;
  ws.getCell("B2").font = { size: 11, color: { argb: "FF374151" } };
  ws.getCell("B2").alignment = { vertical: "middle" };

  ws.mergeCells(`B3:${ULTIMA}3`);
  ws.getCell("B3").value = cerrado
    ? `${r.viajes} viaje(s) · semana cerrada` + (pagado ? " · PAGADO" : "")
    : `BORRADOR · la semana no está cerrada y los montos pueden cambiar`;
  ws.getCell("B3").font = cerrado
    ? { size: 10, color: { argb: pagado ? VERDE : "FF6B7280" }, bold: pagado }
    : { size: 10, bold: true, color: { argb: "FFDC2626" } };

  if (!cerrado) {
    // Marca grande para que nadie tome un borrador por un cierre.
    ws.mergeCells(`A4:${ULTIMA}4`);
    ws.getCell("A4").value = "BORRADOR";
    ws.getCell("A4").font = { bold: true, size: 12, color: { argb: "FFDC2626" } };
    ws.getCell("A4").alignment = { horizontal: "center" };
    ws.getCell("A4").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF2F2" } };
  } else {
    ws.addRow([]);
  }
  ws.addRow([]);

  const cab = ws.addRow([
    "Fecha",
    "Hora",
    "Reserva",
    "Cliente",
    "Ruta (recoger en → llevar a)",
    "Pax",
    "Neto USD",
    "IVA 13%",
    "Total",
  ]);
  encabezado(ws, cab.number, NARANJA);

  let gris = false;
  let anterior = "";
  for (const v of viajes) {
    const lleva = v.cobraIva && v.netoUsd != null;
    const fila = ws.addRow([
      fechaCorta(v.fecha),
      v.hora ? hora12(v.hora) : "",
      v.orden + (v.tramo > 1 ? ` · tramo ${v.tramo}` : ""),
      v.cliente,
      v.ruta,
      v.pax,
      v.netoUsd,
      lleva ? v.ivaUsd : null,
      v.netoUsd == null ? null : Math.round((v.netoUsd + (lleva ? v.ivaUsd : 0)) * 100) / 100,
    ]);
    fila.getCell(7).numFmt = MONEDA;
    fila.getCell(8).numFmt = MONEDA;
    fila.getCell(9).numFmt = MONEDA;
    fila.getCell(9).font = { bold: true };
    fila.alignment = { vertical: "top", wrapText: true };
    if (v.fecha !== anterior) {
      gris = !gris;
      anterior = v.fecha;
    }
    if (gris) {
      fila.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GRIS } };
    }
  }

  if (viajes.length === 0) {
    const vacia = ws.addRow(["Sin viajes esta semana"]);
    vacia.font = { italic: true, color: { argb: "FF6B7280" } };
  }

  ws.addRow([]);
  const tot = ws.addRow(["TOTAL A PAGAR", "", "", "", "", r.viajes, r.montoUsd, r.cobraIva ? r.ivaUsd : null, r.totalUsd]);
  tot.font = { bold: true, color: { argb: BLANCO } };
  tot.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
  tot.height = 22;
  tot.getCell(7).numFmt = MONEDA;
  tot.getCell(8).numFmt = MONEDA;
  tot.getCell(9).numFmt = MONEDA;
  tot.getCell(6).alignment = { horizontal: "right" };

  ws.addRow([]);
  const nota = ws.addRow([
    r.cobraIva
      ? "El IVA 13% aplica solo a los viajes pagados por la web; los de WeTravel van sin IVA."
      : "Montos netos acordados por viaje; sin IVA.",
  ]);
  nota.font = { size: 9, color: { argb: "FF6B7280" } };
  ws.mergeCells(`A${nota.number}:${ULTIMA}${nota.number}`);
  const pie = ws.addRow(["Private Travel CR · privatetravelcr.com · info@privatetravelcr.com"]);
  pie.font = { size: 9, color: { argb: "FF6B7280" } };
  ws.mergeCells(`A${pie.number}:${ULTIMA}${pie.number}`);

  ws.columns = [
    { width: 22 },
    { width: 10 },
    { width: 18 },
    { width: 24 },
    { width: 44 },
    { width: 6 },
    { width: 12 },
    { width: 11 },
    { width: 12 },
  ];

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
