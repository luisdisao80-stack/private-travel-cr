"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, AlertCircle, Image as ImageIcon, Download, Save, Share2 } from "lucide-react";
import type { ActionResult } from "@/app/admin/(authed)/despacho/actions";
import { ivaDe, llevaIva, totalAPagar, type OrigenPago } from "@/lib/cierre-semanal";

export type ProviderOption = {
  id: number;
  nombre: string;
  es_planta: boolean;
  /** Entrega factura electrónica: en los viajes pagados por la web se le suma 13% IVA. */
  factura?: boolean | null;
  vehiculo: string | null;
};

type Props = {
  orden: string;
  fecha: string;
  tramo: number;
  /** De dónde salió el pago de la reserva: solo "Web" lleva IVA. */
  pago: OrigenPago;
  providers: ProviderOption[];
  initial: {
    provider_id: number | null;
    neto_usd: number | null;
    nota: string;
    estado: "asignado" | "hoja_enviada" | null;
  };
  saveAction: (fd: FormData) => Promise<ActionResult>;
  estadoAction: (fd: FormData) => Promise<ActionResult>;
};

// Controles de asignación de UN tramo: proveedor + neto + nota + hoja.
// Cliente para dar feedback inmediato (guardando → listo) y para ocultar el
// neto cuando el proveedor elegido es de planta.
export default function DispatchRow({ orden, fecha, tramo, pago, providers, initial, saveAction, estadoAction }: Props) {
  const [providerId, setProviderId] = useState<string>(initial.provider_id ? String(initial.provider_id) : "");
  const [neto, setNeto] = useState<string>(initial.neto_usd != null ? String(initial.neto_usd) : "");
  const [nota, setNota] = useState<string>(initial.nota);
  const [estado, setEstado] = useState<"asignado" | "hoja_enviada" | null>(initial.estado);
  const [saved, setSaved] = useState<boolean>(!!initial.provider_id);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const prov = providers.find((p) => String(p.id) === providerId) || null;
  const esPlanta = !!prov?.es_planta;
  // IVA 13% solo si el proveedor factura Y el cliente pagó por la web (Tilopay).
  // En WeTravel o agencia no se suma nada aunque el proveedor facture.
  const factura = !esPlanta && !!prov?.factura;
  const cobraIva = factura && llevaIva(true, pago);
  const netoNum = Number(neto);
  const ivaUsd = cobraIva ? ivaDe(netoNum) : 0;
  const totalUsd = cobraIva ? totalAPagar(netoNum, true) : 0;

  const hojaHref = `/api/admin/hoja?orden=${encodeURIComponent(orden)}&fecha=${fecha}&tramo=${tramo}`;
  const puedeHoja = saved && !dirty && !!providerId;
  const [compartiendo, setCompartiendo] = useState(false);

  // Baja el PNG y lo pasa al menu de compartir del telefono, que es donde
  // aparece WhatsApp con la imagen ya adjunta. En escritorio casi ningun
  // navegador comparte archivos, asi que ahi se descarga y se adjunta a mano.
  async function compartirHoja() {
    if (!puedeHoja || compartiendo) return;
    setMsg(null);
    setCompartiendo(true);
    try {
      const res = await fetch(`${hojaHref}&download=1`);
      if (!res.ok) throw new Error((await res.text()) || "No se pudo generar la hoja");
      const blob = await res.blob();
      const file = new File([blob], `hoja-${orden}-${fecha}.png`, { type: "image/png" });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Hoja de servicio ${orden}` });
        setMsg({ kind: "ok", text: "Compartida" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
        setMsg({ kind: "ok", text: "Este navegador no comparte archivos: se descargó para adjuntarla." });
      }
    } catch (e) {
      // Cerrar el menu de compartir tira AbortError: no es un error que mostrar.
      if ((e as Error)?.name !== "AbortError") {
        setMsg({ kind: "error", text: (e as Error)?.message || "No se pudo compartir" });
      }
    } finally {
      setCompartiendo(false);
    }
  }

  function mark<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setDirty(true);
      setMsg(null);
    };
  }

  function guardar() {
    setMsg(null);
    start(async () => {
      const fd = new FormData();
      fd.set("orden", orden);
      fd.set("fecha", fecha);
      fd.set("tramo", String(tramo));
      fd.set("provider_id", providerId);
      fd.set("neto", esPlanta ? "" : neto);
      fd.set("nota", nota);
      fd.set("estado", estado ?? "asignado");
      const r = await saveAction(fd);
      if (r.ok) {
        setSaved(!!providerId);
        setDirty(false);
        if (!providerId) setEstado(null);
        else if (!estado) setEstado("asignado");
        setMsg({ kind: "ok", text: providerId ? "Guardado" : "Asignación quitada" });
      } else {
        setMsg({ kind: "error", text: r.error });
      }
    });
  }

  function toggleEnviada() {
    const next = estado === "hoja_enviada" ? "asignado" : "hoja_enviada";
    start(async () => {
      const fd = new FormData();
      fd.set("orden", orden);
      fd.set("fecha", fecha);
      fd.set("tramo", String(tramo));
      fd.set("estado", next);
      const r = await estadoAction(fd);
      if (r.ok) setEstado(next);
      else setMsg({ kind: "error", text: r.error });
    });
  }

  const input =
    "bg-adm-bg border border-adm-border-strong focus:border-adm-accent/60 focus:outline-none rounded-md px-2.5 py-1.5 text-sm text-adm-text";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={providerId}
          onChange={(e) => mark(setProviderId)(e.target.value)}
          className={`${input} min-w-[190px]`}
          aria-label="Chofer / proveedor"
        >
          <option value="">— Sin asignar —</option>
          <optgroup label="De planta">
            {providers.filter((p) => p.es_planta).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </optgroup>
          <optgroup label="Externos">
            {providers.filter((p) => !p.es_planta).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </optgroup>
        </select>

        {providerId && !esPlanta && (
          <label className="flex items-center gap-1 text-sm">
            <span className="text-adm-faint">Neto $</span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step={5}
              value={neto}
              onChange={(e) => mark(setNeto)(e.target.value)}
              placeholder="0"
              className={`${input} w-24 font-mono`}
              aria-label="Neto en dólares"
            />
          </label>
        )}
        {providerId && cobraIva && (
          <span
            className="inline-flex items-center gap-1.5 text-xs font-mono text-adm-info border border-adm-info/40 bg-adm-info/10 rounded-md px-2 py-1"
            title="Viaje pagado por la web y proveedor que factura: se le paga el neto + 13% IVA. La hoja del chofer solo muestra el neto."
          >
            {ivaUsd > 0 ? (
              <>
                + IVA 13% ${ivaUsd.toFixed(2)} · <b>Total ${totalUsd.toFixed(2)}</b>
              </>
            ) : (
              "Con factura · +13% IVA"
            )}
          </span>
        )}
        {providerId && factura && !cobraIva && (
          <span
            className="text-[10px] uppercase tracking-wider font-bold text-adm-faint border border-adm-border-strong rounded-md px-2 py-1"
            title={
              pago === "WeTravel" || pago === "Agencia"
                ? `Pagado por ${pago === "Agencia" ? "una agencia" : "WeTravel"}: no lleva IVA aunque el proveedor facture`
                : "La reserva aún no está pagada: el 13% solo aplica si se paga por la web"
            }
          >
            {pago === "WeTravel" || pago === "Agencia" ? `${pago} · sin IVA` : "IVA 13% solo si paga por web"}
          </span>
        )}
        {providerId && esPlanta && (
          <span className="text-[10px] uppercase tracking-wider font-bold text-adm-faint border border-adm-border-strong rounded-md px-2 py-1">
            Planta · sin neto
          </span>
        )}

        <button
          type="button"
          onClick={guardar}
          disabled={pending || (!dirty && saved)}
          className="inline-flex items-center gap-1.5 bg-adm-accent hover:bg-adm-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-adm-on-accent font-bold text-xs px-3 py-1.5 rounded-md transition-colors"
        >
          {pending ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
          Guardar
        </button>

        {msg && (
          <span
            className={`inline-flex items-center gap-1 text-xs ${msg.kind === "ok" ? "text-adm-ok" : "text-adm-danger"}`}
          >
            {msg.kind === "ok" ? <Check size={12} /> : <AlertCircle size={12} />}
            {msg.text}
          </span>
        )}
      </div>

      <textarea
        value={nota}
        onChange={(e) => mark(setNota)(e.target.value)}
        rows={1}
        placeholder="Nota para el chofer (sale en el bloque Importante de la hoja)"
        className={`${input} w-full resize-y min-h-[34px]`}
      />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <a
          href={puedeHoja ? hojaHref : undefined}
          target="_blank"
          rel="noopener"
          aria-disabled={!puedeHoja}
          title={puedeHoja ? "Abrir la hoja de servicio (PNG)" : "Asigná un chofer y guardá primero"}
          className={`inline-flex items-center gap-1.5 border rounded-md px-2.5 py-1.5 font-semibold transition-colors ${
            puedeHoja
              ? "border-adm-accent/40 text-adm-accent hover:bg-adm-accent/10"
              : "border-adm-border text-adm-faint cursor-not-allowed"
          }`}
        >
          <ImageIcon size={12} /> Hoja de servicio
        </a>
        <button
          type="button"
          onClick={compartirHoja}
          disabled={!puedeHoja || compartiendo}
          title={puedeHoja ? "Compartir el PNG por WhatsApp" : "Asigná un chofer y guardá primero"}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-bold transition-colors ${
            puedeHoja
              ? "bg-adm-accent hover:bg-adm-accent-hover text-adm-on-accent"
              : "bg-adm-surface-2 text-adm-faint cursor-not-allowed"
          }`}
        >
          {compartiendo ? <Loader2 size={12} className="animate-spin" /> : <Share2 size={12} />}
          Compartir
        </button>
        <a
          href={puedeHoja ? `${hojaHref}&download=1` : undefined}
          aria-disabled={!puedeHoja}
          title="Descargar PNG para reenviar por WhatsApp"
          className={`inline-flex items-center gap-1.5 border rounded-md px-2.5 py-1.5 transition-colors ${
            puedeHoja
              ? "border-adm-border-strong text-adm-text-2 hover:border-adm-accent/60"
              : "border-adm-border text-adm-faint cursor-not-allowed"
          }`}
        >
          <Download size={12} /> Descargar
        </a>
        {saved && providerId && (
          <button
            type="button"
            onClick={toggleEnviada}
            disabled={pending}
            className={`inline-flex items-center gap-1.5 border rounded-md px-2.5 py-1.5 font-semibold transition-colors ${
              estado === "hoja_enviada"
                ? "bg-adm-ok/15 border-adm-ok/40 text-adm-ok"
                : "border-adm-border-strong text-adm-muted hover:text-adm-text"
            }`}
          >
            <Check size={12} /> {estado === "hoja_enviada" ? "Hoja enviada" : "Marcar hoja enviada"}
          </button>
        )}
        {dirty && <span className="text-adm-accent">Cambios sin guardar</span>}
      </div>
    </div>
  );
}
