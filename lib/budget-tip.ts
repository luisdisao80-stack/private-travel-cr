/**
 * "Budget breakdown" de las páginas de ruta (routes.budget_tip).
 *
 * Ese texto se generó con una plantilla cuando los precios eran otros y quedó
 * congelado en la base de datos: de 1.728 rutas con texto, 1.170 citaban un
 * precio que ya no era el de la tabla (JW Marriott decía $135 y valía $160,
 * Ojochal decía $365 y valía $480). Diego 2026-12-13: que el precio nunca más
 * se escriba a mano. Aquí se reescribe al mostrarse con el precio vigente de
 * la ruta; si queda algún monto que no sabemos explicar, mejor no mostrar la
 * sección que mostrar un precio equivocado.
 */

type Prices = {
  precio1a6: number | null;
  precio7a9: number | null;
  precio10a12: number | null;
};

// Extras del VIP/Discovery que los textos mencionan y que no son el precio de
// la ruta: +$80 hasta 5 pax, +$100 / +$150 grupos grandes.
const EXTRAS_CONOCIDOS = [80, 100, 150];

export function refreshBudgetTip(tip: string | null | undefined, route: Prices): string | null {
  if (!tip) return null;
  const p = route.precio1a6;
  if (!p) return null;
  const porPersona = Math.ceil(p / 4);

  const out = tip
    // Plantilla principal. "up to 6 passengers" era un error: la Staria lleva 5.
    .replace(
      /costs \$\d+ for up to \d+ passengers — that's just \$\d+ per person for a group of 4/g,
      `costs $${p} for up to 5 passengers — that's just $${porPersona} per person for a group of 4`
    )
    // "The $350 fare for La Fortuna to JW Marriott Costa Elena is per vehicle…"
    .replace(/The \$\d+ fare for /g, `The $${p} fare for `)
    // "Standard direct: 3 hours, $235." / "Standard transfer at $325 is the best value."
    .replace(/(Standard direct: [^,.]+, )\$\d+/g, `$1$${p}`)
    .replace(/Standard transfer at \$\d+/g, `Standard transfer at $${p}`)
    // "At $145 for the vehicle rather than per person…" / "The $145 is for the vehicle, not per seat…"
    .replace(/At \$\d+ for the vehicle/g, `At $${p} for the vehicle`)
    .replace(/The \$\d+ is for the vehicle/g, `The $${p} is for the vehicle`);

  // Si sobrevive un monto que no es el precio de la ruta ni un extra conocido,
  // no sabemos si está bien: ocultar antes que mentir.
  const permitidos = new Set<number>([
    p,
    route.precio7a9 ?? -1,
    route.precio10a12 ?? -1,
    porPersona,
    ...EXTRAS_CONOCIDOS,
  ]);
  for (const m of out.matchAll(/\$\s?(\d{2,4})\b/g)) {
    if (!permitidos.has(Number(m[1]))) return null;
  }
  return out;
}
