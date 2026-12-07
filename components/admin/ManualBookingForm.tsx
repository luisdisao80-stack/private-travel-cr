"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, AlertTriangle, Link2, Loader2, Plus, Save, Trash2 } from "lucide-react";
import type { ManualResult } from "@/app/admin/(authed)/despacho/actions";

// Formulario "Agregar viaje manual": una venta por WhatsApp pagada por
// WeTravel que no pasó por el sitio. Crea una reserva REAL (aprobada, pagada
// por WeTravel) para que entre al despacho, al Excel del día y a las
// confirmaciones como cualquier otra.
//
// Varios tramos por reserva (ida y vuelta, multi-destino), con los campos
// que el despacho y la hoja de servicio necesitan: lugar exacto, sillas,
// vehículo, vuelo. Los nombres van como trips[N].campo para que el server
// action los arme sin JSON.

export type VentaExterna = {
  id: string;
  amount_usd: number;
  sale_date: string;
  customer_name: string | null;
  route: string | null;
  notes: string | null;
};

type Tramo = {
  key: string;
  fromName: string;
  toName: string;
  pickupPlace: string;
  dropoffPlace: string;
  date: string;
  pickupTime: string;
  passengers: string;
  children: string;
  infantSeats: string;
  convertibleSeats: string;
  boosterSeats: string;
  vehicleId: "" | "staria" | "hiace" | "maxus";
  serviceType: "standard" | "vip";
  flightNumber: string;
  flightTime: string;
  duration: string;
  price: string;
};

function tramoVacio(fecha: string): Tramo {
  return {
    key: Math.random().toString(36).slice(2, 10),
    fromName: "",
    toName: "",
    pickupPlace: "",
    dropoffPlace: "",
    date: fecha,
    pickupTime: "",
    passengers: "2",
    children: "0",
    infantSeats: "0",
    convertibleSeats: "0",
    boosterSeats: "0",
    vehicleId: "",
    serviceType: "standard",
    flightNumber: "",
    flightTime: "",
    duration: "",
    price: "",
  };
}

function vehiculoSugerido(pax: number): "staria" | "hiace" | "maxus" {
  if (pax <= 5) return "staria";
  if (pax <= 9) return "hiace";
  return "maxus";
}

const NOMBRE_VEHICULO = { staria: "Hyundai Staria (1–5 pax)", hiace: "Toyota Hiace (6–9 pax)", maxus: "Maxus V90 (10+ pax)" };

/** Palabras con las que se compara el nombre del cliente con las ventas anotadas. */
function palabras(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
}

function fechaCortaEs(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d} ${MESES[m - 1]} ${y}`;
}

type Props = {
  fechaInicial: string;
  /** Hoy en Costa Rica (YYYY-MM-DD): valor inicial y tope de "Fecha de pago". */
  hoy: string;
  ventas: VentaExterna[];
  /** false = la columna booking_order no existe todavía; no se puede vincular. */
  puedeVincular: boolean;
  action: (fd: FormData) => Promise<ManualResult>;
};

export default function ManualBookingForm({ fechaInicial, hoy, ventas, puedeVincular, action }: Props) {
  const router = useRouter();
  const [tramos, setTramos] = useState<Tramo[]>([tramoVacio(fechaInicial)]);
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [ventaId, setVentaId] = useState("");
  const [enviarCorreo, setEnviarCorreo] = useState(false);
  const [agenciaSinPagar, setAgenciaSinPagar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const total = useMemo(
    () => tramos.reduce((s, t) => s + (Number.isFinite(parseFloat(t.price)) ? parseFloat(t.price) : 0), 0),
    [tramos]
  );

  // Ventas de "WeTravel sales" que podrían ser esta misma venta: mismo
  // nombre (alguna palabra del cliente) o mismo monto total.
  const sospechosas = useMemo(() => {
    const ws = palabras(nombre);
    return ventas.filter((v) => {
      const porNombre = ws.length > 0 && palabras(v.customer_name || "").some((w) => ws.includes(w));
      const porMonto = total > 0 && Math.abs(v.amount_usd - total) < 0.01;
      return porNombre || porMonto;
    });
  }, [ventas, nombre, total]);

  function patch(i: number, p: Partial<Tramo>) {
    setTramos((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...p } : t)));
  }

  function agregarTramo() {
    setTramos((prev) => {
      const ult = prev[prev.length - 1];
      // La vuelta suele ser el mismo grupo, al revés.
      return [
        ...prev,
        {
          ...tramoVacio(ult?.date || fechaInicial),
          fromName: ult?.toName || "",
          toName: ult?.fromName || "",
          pickupPlace: ult?.dropoffPlace || "",
          dropoffPlace: ult?.pickupPlace || "",
          passengers: ult?.passengers || "2",
          children: ult?.children || "0",
          infantSeats: ult?.infantSeats || "0",
          convertibleSeats: ult?.convertibleSeats || "0",
          boosterSeats: ult?.boosterSeats || "0",
          vehicleId: ult?.vehicleId || "",
          serviceType: ult?.serviceType || "standard",
          price: ult?.price || "",
        },
      ];
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const r = await action(fd);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      const q = new URLSearchParams({ fecha: r.fecha, nueva: r.orden });
      if (r.aviso) q.set("aviso", r.aviso);
      router.push(`/admin/despacho?${q.toString()}`);
    });
  }

  const input =
    "w-full bg-adm-bg border border-adm-border-strong focus:border-adm-accent/60 focus:outline-none rounded-md px-3 py-2 text-sm text-adm-text";
  const label = "block text-[10px] uppercase tracking-wider text-adm-faint mb-1.5";

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* CLIENTE */}
      <section className="bg-adm-surface border border-adm-border rounded-xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-adm-accent mb-4">Cliente</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className={label}>
              Nombre <span className="text-adm-accent">*</span>
            </label>
            <input name="customerName" required value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Lucy Chen" className={input} />
          </div>
          <div>
            <label className={label}>Correo</label>
            <input
              name="customerEmail"
              type="email"
              value={correo}
              onChange={(e) => {
                setCorreo(e.target.value);
                if (!e.target.value) setEnviarCorreo(false);
              }}
              placeholder="lucy@example.com"
              className={input}
            />
          </div>
          <div>
            <label className={label}>Teléfono / WhatsApp</label>
            <input name="customerPhone" placeholder="+1 555 123 4567" className={input} />
          </div>
        </div>
      </section>

      {/* TRAMOS */}
      {tramos.map((t, i) => {
        const pax = parseInt(t.passengers, 10) || 1;
        const sugerido = vehiculoSugerido(pax);
        return (
          <section key={t.key} className="bg-adm-surface border border-adm-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-adm-accent">
                Tramo {i + 1}
                {tramos.length > 1 && i === 1 && <span className="ml-2 text-adm-faint font-normal normal-case tracking-normal">(se copió el grupo del tramo 1, al revés)</span>}
              </h2>
              {tramos.length > 1 && (
                <button type="button" onClick={() => setTramos((p) => p.filter((_, idx) => idx !== i))} className="inline-flex items-center gap-1 text-[11px] text-adm-danger">
                  <Trash2 size={12} /> Quitar
                </button>
              )}
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className={label}>
                  Fecha <span className="text-adm-accent">*</span>
                </label>
                <input name={`trips[${i}].date`} type="date" required value={t.date} onChange={(e) => patch(i, { date: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>
                  Hora de pickup <span className="text-adm-accent">*</span>
                </label>
                <input name={`trips[${i}].pickupTime`} type="time" required value={t.pickupTime} onChange={(e) => patch(i, { pickupTime: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>
                  Pasajeros (total) <span className="text-adm-accent">*</span>
                </label>
                <input name={`trips[${i}].passengers`} type="number" min={1} max={18} required value={t.passengers} onChange={(e) => patch(i, { passengers: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>
                  Precio USD <span className="text-adm-accent">*</span>
                </label>
                <input name={`trips[${i}].price`} type="number" min={1} step={1} required value={t.price} onChange={(e) => patch(i, { price: e.target.value })} placeholder="190" className={`${input} font-mono`} />
              </div>

              <div>
                <label className={label}>
                  Origen (zona) <span className="text-adm-accent">*</span>
                </label>
                <input name={`trips[${i}].fromName`} required value={t.fromName} onChange={(e) => patch(i, { fromName: e.target.value })} placeholder="SJO - Juan Santamaria Int. Airport" className={input} />
              </div>
              <div>
                <label className={label}>Recoger en (lugar exacto)</label>
                <input name={`trips[${i}].pickupPlace`} value={t.pickupPlace} onChange={(e) => patch(i, { pickupPlace: e.target.value })} placeholder="Llegadas internacionales / Hotel…" className={input} />
              </div>
              <div>
                <label className={label}>
                  Destino (zona) <span className="text-adm-accent">*</span>
                </label>
                <input name={`trips[${i}].toName`} required value={t.toName} onChange={(e) => patch(i, { toName: e.target.value })} placeholder="La Fortuna (Arenal)" className={input} />
              </div>
              <div>
                <label className={label}>Llevar a (lugar exacto)</label>
                <input name={`trips[${i}].dropoffPlace`} value={t.dropoffPlace} onChange={(e) => patch(i, { dropoffPlace: e.target.value })} placeholder="Tabacón Thermal Resort" className={input} />
              </div>

              <div>
                <label className={label}>Vehículo</label>
                <select name={`trips[${i}].vehicleId`} value={t.vehicleId} onChange={(e) => patch(i, { vehicleId: e.target.value as Tramo["vehicleId"] })} className={input}>
                  <option value="">Automático · {NOMBRE_VEHICULO[sugerido]}</option>
                  <option value="staria">{NOMBRE_VEHICULO.staria}</option>
                  <option value="hiace">{NOMBRE_VEHICULO.hiace}</option>
                  <option value="maxus">{NOMBRE_VEHICULO.maxus}</option>
                </select>
              </div>
              <div>
                <label className={label}>Servicio</label>
                <select name={`trips[${i}].serviceType`} value={t.serviceType} onChange={(e) => patch(i, { serviceType: e.target.value as "standard" | "vip" })} className={input}>
                  <option value="standard">Standard (paradas rápidas)</option>
                  <option value="vip">VIP (paradas largas incluidas)</option>
                </select>
              </div>
              <div>
                <label className={label}>Vuelo (solo llegadas)</label>
                <input name={`trips[${i}].flightNumber`} value={t.flightNumber} onChange={(e) => patch(i, { flightNumber: e.target.value })} placeholder="UA 1234" className={`${input} uppercase`} />
              </div>
              <div>
                <label className={label}>Hora del vuelo</label>
                <input name={`trips[${i}].flightTime`} type="time" value={t.flightTime} onChange={(e) => patch(i, { flightTime: e.target.value })} className={input} />
              </div>

              <div>
                <label className={label}>Niños con silla</label>
                <input name={`trips[${i}].children`} type="number" min={0} max={pax} value={t.children} onChange={(e) => patch(i, { children: e.target.value })} className={input} />
                <p className="text-[10px] text-adm-faint mt-1">Solo si ocupan silla o booster; adolescentes = 0.</p>
              </div>
              <div>
                <label className={label}>Sillas de bebé</label>
                <input name={`trips[${i}].infantSeats`} type="number" min={0} max={6} value={t.infantSeats} onChange={(e) => patch(i, { infantSeats: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>Sillas convertibles</label>
                <input name={`trips[${i}].convertibleSeats`} type="number" min={0} max={6} value={t.convertibleSeats} onChange={(e) => patch(i, { convertibleSeats: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>Boosters</label>
                <input name={`trips[${i}].boosterSeats`} type="number" min={0} max={6} value={t.boosterSeats} onChange={(e) => patch(i, { boosterSeats: e.target.value })} className={input} />
              </div>
              <div>
                <label className={label}>Duración aprox.</label>
                <input name={`trips[${i}].duration`} value={t.duration} onChange={(e) => patch(i, { duration: e.target.value })} placeholder="3 H" className={input} />
              </div>
            </div>
          </section>
        );
      })}

      <div className="flex justify-center">
        <button type="button" onClick={agregarTramo} className="inline-flex items-center gap-2 bg-adm-surface hover:bg-adm-surface-2 border border-dashed border-adm-accent/40 hover:border-adm-accent/70 text-adm-accent font-semibold text-xs px-5 py-3 rounded-lg transition-colors">
          <Plus size={14} /> Agregar otro tramo (vuelta, otro día…)
        </button>
      </div>

      {/* WETRAVEL SALES */}
      <section className="bg-adm-surface border border-adm-border rounded-xl p-5">
        <h2 className="text-sm font-bold uppercase tracking-wider text-adm-accent mb-1 inline-flex items-center gap-1.5">
          <Link2 size={14} /> ¿Ya estaba anotada en WeTravel sales?
        </h2>
        <p className="text-xs text-adm-faint mb-3">
          Una venta con reserva PTCR nunca se anota también en WeTravel sales. Si esta ya se anotó ahí, vinculala: deja de sumar
          en Analytics y la reserva pasa a contarla. Si no, dejá &ldquo;No&rdquo; y <b>no la anotés después</b>.
        </p>

        {sospechosas.length > 0 && !ventaId && (
          <div className="flex items-start gap-2 bg-adm-accent/10 border border-adm-accent/30 text-adm-text text-xs rounded-md px-3 py-2 mb-3">
            <AlertTriangle size={14} className="text-adm-accent mt-px shrink-0" />
            <div>
              Hay {sospechosas.length === 1 ? "una venta anotada" : `${sospechosas.length} ventas anotadas`} en WeTravel sales que podría{sospechosas.length === 1 ? "" : "n"} ser esta misma:
              <ul className="mt-1 space-y-0.5">
                {sospechosas.slice(0, 5).map((v) => (
                  <li key={v.id}>
                    <button type="button" onClick={() => setVentaId(v.id)} className="underline hover:text-adm-accent">
                      {fechaCortaEs(v.sale_date)} · ${v.amount_usd.toFixed(0)} · {v.customer_name || "sin nombre"}
                      {v.route ? ` · ${v.route}` : ""}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <select
          name="externalSaleId"
          value={ventaId}
          onChange={(e) => setVentaId(e.target.value)}
          disabled={!puedeVincular}
          className={input}
          aria-label="Venta de WeTravel sales a vincular"
        >
          <option value="">No, no está anotada en WeTravel sales</option>
          {ventas.map((v) => (
            <option key={v.id} value={v.id}>
              {fechaCortaEs(v.sale_date)} · ${v.amount_usd.toFixed(0)} · {v.customer_name || "sin nombre"}
              {v.route ? ` · ${v.route}` : ""}
            </option>
          ))}
        </select>
        {!puedeVincular && (
          <p className="text-[11px] text-adm-danger mt-2">
            Falta la columna <code>booking_order</code> en <code>external_sales</code>: pegá <code>scripts/sql-despacho-iva-viaje-manual.sql</code> en Supabase para poder vincular.
          </p>
        )}
        {ventaId && (
          <p className="text-[11px] text-adm-ok mt-2">
            Se vinculará: esa anotación dejará de sumar en Analytics y en WeTravel sales.
          </p>
        )}
      </section>

      {/* FECHA DE PAGO + NOTAS + CORREO */}
      <section className="bg-adm-surface border border-adm-border rounded-xl p-5 space-y-4">
        <div className="sm:max-w-xs">
          <label className={label}>
            Fecha de pago {!agenciaSinPagar && <span className="text-adm-accent">*</span>}
          </label>
          <input
            name="paidAt"
            type="date"
            required={!agenciaSinPagar}
            disabled={agenciaSinPagar}
            defaultValue={hoy}
            max={hoy}
            className={`${input} disabled:opacity-50`}
          />
          <p className="text-[10px] text-adm-faint mt-1">
            La fecha en que el cliente pagó, no la de hoy. Así el dashboard cuenta la venta en el mes correcto.
          </p>
        </div>
        <label className="inline-flex items-start gap-2 text-sm text-adm-text-2">
          <input
            type="checkbox"
            name="agencyUnpaid"
            checked={agenciaSinPagar}
            onChange={(e) => setAgenciaSinPagar(e.target.checked)}
            className="mt-0.5 accent-[var(--adm-accent)]"
          />
          <span>
            Venta de agencia, aún sin pagar (Find My Costa Rica, etc.)
            <span className="block text-[11px] text-adm-faint">
              Se despacha como cualquier reserva, pero no cuenta como ingreso hasta que la agencia pague y la
              marqués pagada en la reserva.
            </span>
          </span>
        </label>
        <div>
          <label className={label}>Notas internas (salen en la reserva y en el Excel del día)</label>
          <textarea name="notes" rows={3} placeholder="Lo que haga falta saber: sillas, equipaje, quién paga el bote…" className={`${input} resize-y`} />
          <p className="text-[10px] text-adm-faint mt-1">
            Se agrega sola la nota &ldquo;Venta por WhatsApp pagada por WeTravel&rdquo;.
          </p>
        </div>
        <label className={`inline-flex items-start gap-2 text-sm ${correo ? "text-adm-text-2" : "text-adm-faint"}`}>
          <input type="checkbox" name="sendEmail" checked={enviarCorreo} disabled={!correo} onChange={(e) => setEnviarCorreo(e.target.checked)} className="mt-0.5 accent-[var(--adm-accent)]" />
          <span>
            Mandar al cliente el correo de confirmación (el mismo de una reserva pagada) y la copia a info@.
            {!correo && <span className="block text-[11px]">Hace falta el correo del cliente.</span>}
          </span>
        </label>
      </section>

      {error && (
        <div className="flex items-start gap-2 bg-adm-danger/10 border border-adm-danger/30 text-adm-danger text-sm rounded-md px-3 py-2">
          <AlertCircle size={14} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="text-xs text-adm-faint">
          {tramos.length} tramo{tramos.length === 1 ? "" : "s"} · Total pagado por WeTravel:{" "}
          <span className="text-adm-accent font-mono font-bold">${total.toFixed(0)} USD</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/despacho" className="text-xs text-adm-muted hover:text-adm-text">
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={pending || total <= 0}
            className="inline-flex items-center gap-2 bg-adm-accent hover:bg-adm-accent-hover disabled:bg-adm-surface-2 disabled:text-adm-faint disabled:cursor-not-allowed text-adm-on-accent font-bold text-sm px-6 py-3 rounded-md transition-colors"
          >
            {pending ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Crear reserva pagada
          </button>
        </div>
      </div>
    </form>
  );
}
