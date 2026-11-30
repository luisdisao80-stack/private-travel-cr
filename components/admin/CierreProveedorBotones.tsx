"use client";

import { useState } from "react";
import { AlertCircle, Check, FileSpreadsheet, Loader2, Share2 } from "lucide-react";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type Props = {
  /** Lunes de la semana, YYYY-MM-DD. */
  semana: string;
  providerId: number | null;
  proveedor: string;
  /** providers.telefono, tal cual está en la tabla; puede venir vacío. */
  telefono: string | null;
  viajes: number;
  totalUsd: number;
  /** Texto de la semana para el mensaje ("lunes 24 nov 2026", "domingo 30 nov 2026"). */
  lunesTexto: string;
  domingoTexto: string;
  cerrado: boolean;
  nombreArchivo: string;
};

/** "8833-4133" → "50688334133"; un número ya con país se deja como está. */
export function whatsappDigits(telefono: string | null): string {
  let d = (telefono || "").replace(/[^0-9]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 8) d = "506" + d;
  return d.length >= 10 ? d : "";
}

function usd(n: number): string {
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * "Excel del proveedor" descarga su cierre; "Compartir" lo manda por
 * WhatsApp. En el teléfono, el menú de compartir del sistema recibe el
 * archivo con el texto (ahí aparece WhatsApp). En escritorio ningún navegador
 * comparte archivos, así que se descarga el Excel y se abre el chat del
 * proveedor con el texto ya escrito, para adjuntar el archivo a mano.
 */
export default function CierreProveedorBotones(p: Props) {
  const [compartiendo, setCompartiendo] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "aviso" | "error"; text: string } | null>(null);

  const href =
    `/api/admin/cierre/proveedor?semana=${p.semana}` +
    `&provider=${p.providerId == null ? "" : p.providerId}`;
  const digits = whatsappDigits(p.telefono);

  const texto =
    `Hola ${p.proveedor}, ${p.cerrado ? "este es el cierre" : "este es el BORRADOR del cierre"} ` +
    `de la semana del ${p.lunesTexto} al ${p.domingoTexto}: ${p.viajes} viaje(s), total ${usd(p.totalUsd)}. ` +
    `Adjunto el detalle en Excel.`;

  function puedeCompartirArchivos(): boolean {
    try {
      const prueba = new File([""], p.nombreArchivo, { type: XLSX_MIME });
      return typeof navigator.share === "function" && !!navigator.canShare?.({ files: [prueba] });
    } catch {
      return false;
    }
  }

  function descargar() {
    const a = document.createElement("a");
    a.href = href;
    a.download = p.nombreArchivo;
    a.click();
  }

  async function compartir() {
    if (compartiendo) return;
    setMsg(null);

    if (!puedeCompartirArchivos()) {
      // Escritorio: todo sincrónico dentro del clic para que el navegador
      // no bloquee la ventana del chat como popup.
      descargar();
      if (digits) {
        window.open(`https://wa.me/${digits}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
        setMsg({ kind: "ok", text: "Se descargó el Excel y se abrió el chat: adjuntalo ahí." });
      } else {
        setMsg({
          kind: "aviso",
          text: `${p.proveedor} no tiene teléfono en Proveedores: solo se descargó el Excel.`,
        });
      }
      return;
    }

    setCompartiendo(true);
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error((await res.text()) || "No se pudo generar el Excel");
      const blob = await res.blob();
      const file = new File([blob], p.nombreArchivo, { type: XLSX_MIME });
      await navigator.share({ files: [file], title: `Cierre ${p.proveedor}`, text: texto });
      setMsg({ kind: "ok", text: "Compartido" });
    } catch (e) {
      // Cerrar el menú de compartir tira AbortError: no es un error que mostrar.
      if ((e as Error)?.name !== "AbortError") {
        setMsg({ kind: "error", text: (e as Error)?.message || "No se pudo compartir" });
      }
    } finally {
      setCompartiendo(false);
    }
  }

  return (
    <div className="flex flex-col gap-1 items-start">
      <div className="flex items-center gap-1.5">
        <a
          href={href}
          title="Descargar el Excel con los viajes de este proveedor"
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border border-adm-info/40 text-adm-info hover:bg-adm-info/10 transition-colors whitespace-nowrap"
        >
          <FileSpreadsheet size={12} /> Excel del proveedor
        </a>
        <button
          type="button"
          onClick={compartir}
          disabled={compartiendo}
          title={
            digits
              ? "Mandar el Excel por WhatsApp al proveedor"
              : "El proveedor no tiene teléfono: se descarga el Excel para mandarlo a mano"
          }
          className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md bg-adm-accent hover:bg-adm-accent-hover text-adm-on-accent disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {compartiendo ? <Loader2 size={12} className="animate-spin" /> : <Share2 size={12} />}
          Compartir
        </button>
      </div>
      {msg && (
        <span
          className={`inline-flex items-start gap-1 text-[11px] leading-tight max-w-[260px] ${
            msg.kind === "ok" ? "text-adm-ok" : msg.kind === "aviso" ? "text-adm-accent" : "text-adm-danger"
          }`}
        >
          {msg.kind === "ok" ? (
            <Check size={12} className="mt-px shrink-0" />
          ) : (
            <AlertCircle size={12} className="mt-px shrink-0" />
          )}
          {msg.text}
        </span>
      )}
    </div>
  );
}
