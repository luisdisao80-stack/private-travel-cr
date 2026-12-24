// Textos desactualizados en las 9 rutas que más vendemos (24-dic-2026).
//
// Al revisar el contenido de las páginas de venta para el paso 3 del plan
// SEO aparecieron frases que ya no son ciertas y que la página muestra tal
// cual:
//
//   - "Child seats included at no charge" (y variantes) en family_info de
//     las 9 filas. Desde #120 (dic-2026) las sillas se cobran por tramo:
//     nido $10, silla $10, booster $5. La FAQ general y RouteTrust ya lo
//     dicen bien; estas filas lo contradicen en la misma página.
//   - budget_tip de lir-to-la-fortuna: "Standard direct: 3 hours, $235."
//     La tarifa de la tabla es $225 (y mañana puede ser otra).
//   - budget_tip de la-fortuna-to-conchal: "$305 for up to 6 passengers —
//     that's just $76 per person for a group of 4". La tarifa es $330 y el
//     tramo es de 1 a 5 pasajeros.
//   - lir-to-la-fortuna: late_night_info y family_info dicen "3.5 to 4
//     hours" cuando duracion es "3 H" y el resto de la página dice 3.
//
// Regla general que ya seguía fix-duracion-*: en los textos NO van precios
// escritos a mano; el precio vivo sale de precio1a6 en la página.
//
// NO corre solo. Por defecto es un ensayo (muestra qué cambiaría). Para
// aplicar, desde la raíz del proyecto y con .env.local presente:
//   node data/migration/textos-rutas-top-2026-12-24.mjs --apply
// Es idempotente: si la frase vieja ya no está, salta la fila.
// Después: redeploy en Vercel con el build cache destildado.

import fs from "fs";

const APPLY = process.argv.includes("--apply");

const env = Object.fromEntries(
  fs
    .readFileSync(".env.local", "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
    })
);
const key = env.SUPABASE_SERVICE_ROLE_KEY;
const base = env.NEXT_PUBLIC_SUPABASE_URL;
if (!key || !base) {
  console.error("Faltan SUPABASE_SERVICE_ROLE_KEY / NEXT_PUBLIC_SUPABASE_URL en .env.local");
  process.exit(1);
}
const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" };

const SEATS =
  "Child seats (infant, convertible or booster) are available on request for a small fee per seat per trip — specify the type when booking.";

// { slug, column, from, to }
const CHANGES = [
  { slug: "sjo-to-la-fortuna", column: "family_info",
    from: "Child seats (infant, convertible, or booster) are provided at no additional cost — specify the type when booking.", to: SEATS },
  { slug: "manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport", column: "family_info",
    from: "Child seats included at no charge.", to: SEATS },
  { slug: "lir-to-la-fortuna", column: "family_info",
    from: "Child seats are available at no charge.", to: SEATS },
  { slug: "lir-to-la-fortuna", column: "family_info",
    from: "Approximately 3.5 to 4 hours.", to: "Approximately 3 hours." },
  { slug: "lir-to-la-fortuna", column: "late_night_info",
    from: "takes 3.5 to 4 hours", to: "takes about 3 hours" },
  { slug: "lir-to-la-fortuna", column: "budget_tip",
    from: "Standard direct: 3 hours, $235.", to: "Standard direct: 3 hours." },
  { slug: "la-fortuna-to-manuel-antonio", column: "family_info",
    from: "Child seats included at no charge.", to: SEATS },
  { slug: "sjo-to-manuel-antonio", column: "family_info",
    from: "Child seats are included at no charge — request the appropriate type during booking.", to: SEATS },
  { slug: "la-fortuna-to-sjo", column: "family_info",
    from: "Child seats are included at no charge.", to: SEATS },
  { slug: "la-fortuna-to-tamarindo", column: "family_info",
    from: "Child seats provided at no charge.", to: SEATS },
  { slug: "la-fortuna-to-conchal", column: "family_info",
    from: "Free child seats and A/C throughout.", to: "Child seats on request (small fee per seat) and A/C throughout." },
  { slug: "la-fortuna-to-conchal", column: "budget_tip",
    from: "This private shuttle from La Fortuna to Playa Conchal costs $305 for up to 6 passengers — that's just $76 per person for a group of 4.",
    to: "This private shuttle from La Fortuna to Playa Conchal is priced per vehicle for up to 5 passengers — see the current rate above; a group of 4 simply splits it four ways." },
  { slug: "la-fortuna-to-papagayo", column: "family_info",
    from: "Child seats included at no charge.", to: SEATS },
];

const slugs = [...new Set(CHANGES.map((c) => c.slug))];
const res = await fetch(`${base}/rest/v1/routes?select=slug,family_info,late_night_info,budget_tip&slug=in.(${slugs.map((s) => `"${s}"`).join(",")})`, { headers: H });
if (!res.ok) { console.error("GET falló", res.status, await res.text()); process.exit(1); }
const rows = await res.json();

let aplicados = 0;
for (const slug of slugs) {
  const row = rows.find((r) => r.slug === slug);
  if (!row) { console.log(`?? ${slug}: no existe`); continue; }
  const patch = {};
  for (const c of CHANGES.filter((c) => c.slug === slug)) {
    const actual = patch[c.column] ?? row[c.column] ?? "";
    if (!actual.includes(c.from)) { console.log(`-- ${slug}.${c.column}: la frase vieja ya no está, se salta`); continue; }
    patch[c.column] = actual.replace(c.from, c.to);
    console.log(`${APPLY ? "OK" : "ensayo"} ${slug}.${c.column}:\n     "${c.from}"\n  -> "${c.to}"`);
  }
  if (!Object.keys(patch).length) continue;
  if (!APPLY) continue;
  const up = await fetch(`${base}/rest/v1/routes?slug=eq.${encodeURIComponent(slug)}`, { method: "PATCH", headers: H, body: JSON.stringify(patch) });
  if (!up.ok) { console.error(`PATCH falló ${slug}`, up.status, await up.text()); process.exit(1); }
  aplicados++;
}
console.log(APPLY ? `\nListo: ${aplicados} filas actualizadas. Redeploy sin cache.` : "\nEnsayo terminado. Para aplicar: --apply");
