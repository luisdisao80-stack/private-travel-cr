"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, MinusCircle, XCircle } from "lucide-react";
import type { ActionResult } from "@/app/admin/(authed)/despacho/actions";

type Props = {
  orden: string;
  cliente: string;
  fecha: string;
  tramo: number;
  /** Cuántos tramos tiene la reserva completa (no solo los de este día). */
  totalTramos: number;
  /** "LIR → Hotel X" para que el confirm diga qué tramo se va a quitar. */
  resumenTramo: string;
  cancelAction: (fd: FormData) => Promise<ActionResult>;
  removeTramoAction: (fd: FormData) => Promise<ActionResult>;
};

// Dos botones discretos al pie de la celda "Reserva · Cliente":
//  - "Cancelar reserva": la reserva entera pasa a cancelled (todos sus tramos).
//  - "Quitar este tramo": solo si la reserva tiene más de un tramo; saca este
//    y recalcula el total.
// Ambos piden confirmación con confirm() nativo porque ninguno se deshace con
// un clic (cancelar sí se revierte desde "Change status" en la ficha). Ninguno
// manda correo al cliente. Al terminar bien la acción revalida /admin/despacho
// y la fila desaparece sola; mientras llega, el botón queda en "Cancelando…".
export default function CancelarViajeButton({
  orden,
  cliente,
  fecha,
  tramo,
  totalTramos,
  resumenTramo,
  cancelAction,
  removeTramoAction,
}: Props) {
  const [pending, start] = useTransition();
  const [accion, setAccion] = useState<"cancelar" | "quitar" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);

  function cancelar() {
    const ok = window.confirm(
      `¿Cancelar la reserva ${orden} de ${cliente}?\n\n` +
        `Tiene ${totalTramos} tramo${totalTramos === 1 ? "" : "s"}` +
        (totalTramos > 1 ? " y se cancelan TODOS, no solo el de este día." : ".") +
        `\n\nNo se cobra ni se avisa al cliente. La reserva queda como cancelada y desaparece de despacho.`
    );
    if (!ok) return;
    setError(null);
    setAccion("cancelar");
    start(async () => {
      const fd = new FormData();
      fd.set("orden", orden);
      const r = await cancelAction(fd);
      if (r.ok) setHecho("Reserva cancelada");
      else {
        setError(r.error);
        setAccion(null);
      }
    });
  }

  function quitar() {
    const ok = window.confirm(
      `¿Quitar solo este tramo de ${orden} (${cliente})?\n\n${fecha} · ${resumenTramo}\n\n` +
        `Los otros ${totalTramos - 1} tramo${totalTramos - 1 === 1 ? "" : "s"} siguen igual y el total de la reserva se recalcula. ` +
        `No se avisa al cliente.`
    );
    if (!ok) return;
    setError(null);
    setAccion("quitar");
    start(async () => {
      const fd = new FormData();
      fd.set("orden", orden);
      fd.set("fecha", fecha);
      fd.set("tramo", String(tramo));
      const r = await removeTramoAction(fd);
      if (r.ok) setHecho("Tramo quitado");
      else {
        setError(r.error);
        setAccion(null);
      }
    });
  }

  if (hecho) {
    return <div className="mt-2 text-[11px] text-adm-faint">{hecho}. Actualizando…</div>;
  }

  const btn =
    "inline-flex items-center gap-1 text-[11px] text-adm-faint hover:text-adm-danger disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" onClick={cancelar} disabled={pending} className={btn} title="Cancela la reserva completa (todos sus tramos)">
        {pending && accion === "cancelar" ? <Loader2 size={11} className="animate-spin" /> : <XCircle size={11} />}
        {pending && accion === "cancelar" ? "Cancelando…" : "Cancelar reserva"}
      </button>
      {totalTramos > 1 && (
        <button type="button" onClick={quitar} disabled={pending} className={btn} title="Saca solo este tramo; los demás quedan">
          {pending && accion === "quitar" ? <Loader2 size={11} className="animate-spin" /> : <MinusCircle size={11} />}
          {pending && accion === "quitar" ? "Quitando…" : "Quitar este tramo"}
        </button>
      )}
      {error && (
        <span className="inline-flex items-center gap-1 text-[11px] text-adm-danger">
          <AlertCircle size={11} /> {error}
        </span>
      )}
    </div>
  );
}
