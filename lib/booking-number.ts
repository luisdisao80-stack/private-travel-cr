// Siguiente número de reserva PTCR-xxxx. Lo da la función `next_booking_number`
// de Supabase; si falla, un número de respaldo único para no perder la venta.
// Vive aquí (y no en un archivo "use server") para que lo puedan importar los
// server actions del admin sin exponerlo como endpoint.
import { supabaseAdmin } from "@/lib/supabase-admin";

export async function nextBookingOrderNumber(): Promise<string> {
  const { data, error } = await supabaseAdmin.rpc("next_booking_number");
  if (!error && typeof data === "string" && data.startsWith("PTCR-")) {
    return data;
  }
  console.error("[admin] next_booking_number RPC failed, falling back:", error);
  const ts = Date.now().toString(36).toUpperCase();
  return `PTCR-A${ts}`;
}
