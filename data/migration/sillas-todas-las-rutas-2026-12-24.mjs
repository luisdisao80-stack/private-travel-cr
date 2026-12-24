// Sillas para niños: quitar "gratis" de los textos de TODAS las rutas.
//
// Contexto (24-dic-2026): desde #120 las sillas se cobran por tramo (nido
// $10, silla $10, booster $5). El 24-dic se corrigieron las 9 rutas top
// (textos-rutas-top-2026-12-24.mjs); al verificar quedó claro que el resto
// de la tabla sigue prometiendo sillas gratis: 1.698 rutas, 68 frases
// distintas, en family_info y en journey_description.
//
// Este script aplica reglas de reemplazo por frase (no por fila), así una
// misma regla arregla cientos de rutas y Diego revisa 10 reglas en vez de
// 1.700 textos. También quita el precio escrito a mano de la frase "all for
// one flat price of $X per vehicle" (unas 100 rutas): el precio vivo ya sale
// de precio1a6 en la página y el texto se desactualiza en cada cambio.
//
// NO corre solo. Por defecto es un ensayo: escribe el resumen en
// docs/seo/ensayo-sillas-todas-las-rutas-2026-12-24.md y no toca la DB.
//   node data/migration/sillas-todas-las-rutas-2026-12-24.mjs            # ensayo
//   node data/migration/sillas-todas-las-rutas-2026-12-24.mjs --apply    # aplica
// Idempotente: una fila ya corregida no coincide con ninguna regla.
// Después de aplicar: redeploy (commit vacío en main o Vercel sin caché).

import fs from "fs";

const APPLY = process.argv.includes("--apply");
const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; })
);
const base = env.NEXT_PUBLIC_SUPABASE_URL;
const key = APPLY ? env.SUPABASE_SERVICE_ROLE_KEY : env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!base || !key) { console.error("Faltan variables de Supabase en .env.local"); process.exit(1); }
const H = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" };

const SEATS = "Child seats (infant, convertible or booster) are available on request for a small fee per seat per trip — specify the type when booking.";
const SHORT = "Child seats on request (small fee per seat)";

// Reglas en orden. Cada una: nombre (para el resumen), regex, reemplazo.
const RULES = [
  { id: "A", name: "Frase corta «incluidas / disponibles sin costo»",
    re: /Child seats(?: \((?:infant, convertible,? (?:and|or) booster)\))?(?: are| is)?(?: included| provided| available)?(?: on request| upon request| if requested)? at no (?:extra cost|additional cost|charge)(?: on request| upon request| if requested)?(?: — specify the type(?: needed)? when booking)?\./g,
    to: SEATS },
  { id: "B", name: "Frase corta «Free child seats.» / «Child seats free.» / «are free.»",
    re: /(?:Free child seats(?: \(infant, convertible, booster\) are included)?|Child seats (?:are )?free)\./g,
    to: SHORT + "." },
  { id: "C", name: "journey_description: «we provide free infant, toddler and booster seats on request»",
    re: /we provide free infant, toddler and booster seats on request/g,
    to: "infant, toddler and booster seats are available on request for a small fee per seat" },
  { id: "D", name: "«Every trip includes … complimentary child seats … flat price of $X per vehicle» (quita también el precio escrito a mano)",
    re: /complimentary child seats on request, and flight tracking when an airport is involved, all for one flat price of \$\d+ per vehicle rather than per person\./g,
    to: "child seats on request (small fee per seat), and flight tracking when an airport is involved, all for one flat price per vehicle rather than per person." },
  { id: "E", name: "«Child seats are free and (fitted/installed) …» (se conserva el resto de la frase)",
    re: /Child seats are free and/g,
    to: "Child seats are available for a small fee per seat and" },
  { id: "F", name: "«there are free child seats»",
    re: /there are free child seats/g,
    to: "child seats are available for a small fee per seat" },
  { id: "G", name: "«Free child seats …» dentro de una frase más larga (fitted before pickup, A/C throughout…)",
    re: /Free child seats/g,
    to: SHORT },
  { id: "H", name: "«free child seats» en minúscula dentro de una lista",
    re: /free child seats/g,
    to: "child seats on request (small fee per seat)" },
  { id: "I", name: "«child seats (provided) at no charge / at no extra cost» dentro de una frase más larga",
    re: /[Cc]hild seats (?:provided |available |included |are provided |are available |are included )?(?:on request )?at no (?:charge|extra cost|additional cost)(?: on request| upon request| if requested)?/g,
    to: (m) => (m[0] === "C" ? "Child" : "child") + " seats on request (small fee per seat)" },
  { id: "J", name: "«child seats free» al final de una frase",
    re: /[Cc]hild seats free\b/g,
    to: (m) => (m[0] === "C" ? "Child" : "child") + " seats on request (small fee per seat)" },
];
// Qué cuenta como «todavía dice gratis» después de aplicar las reglas.
const LEFTOVER = /no charge|free of charge|no additional cost|no extra cost|free child seat|child seats? (?:are |is )?(?:provided |included |available )?(?:for )?free|complimentary (?:child|car|booster)|free (?:booster|car seat|infant)/i;
const COLS = ["family_info", "journey_description", "late_night_info", "budget_tip", "traveler_tip", "local_recommendation"];

const rows = [];
for (let from = 0; ; from += 1000) {
  const r = await fetch(`${base}/rest/v1/routes?select=slug,origen,destino,${COLS.join(",")}&order=slug.asc`, { headers: { ...H, Range: `${from}-${from + 999}` } });
  if (!r.ok) { console.error("GET falló", r.status, await r.text()); process.exit(1); }
  const page = await r.json(); rows.push(...page); if (page.length < 1000) break;
}

const stats = {}; // rule id -> { count, example }
const changes = []; // { slug, origen, destino, patch, rules }
const leftovers = [];
for (const row of rows) {
  const patch = {}; const rules = new Set();
  for (const c of COLS) {
    const t = row[c]; if (!t) continue;
    let out = t;
    for (const rule of RULES) {
      const before = out;
      out = out.replace(rule.re, rule.to);
      if (out !== before) {
        rules.add(rule.id);
        const s = stats[rule.id] ||= { count: 0, example: null };
        s.count++;
        if (!s.example) { const m = before.match(rule.re); s.example = { from: m[0], to: m[0].replace(rule.re, rule.to) }; }
      }
    }
    if (out !== t) patch[c] = out;
    if (LEFTOVER.test(out)) leftovers.push(`${row.slug}.${c}: ${out.match(LEFTOVER)[0]}`);
  }
  if (Object.keys(patch).length) changes.push({ slug: row.slug, origen: row.origen, destino: row.destino, patch, rules: [...rules] });
}

// Resumen para Diego
const md = [];
md.push(`# Ensayo: sillas para niños ya no son gratis — todas las rutas (${new Date().toISOString().slice(0, 10)})`, "");
md.push(`Rutas leídas: ${rows.length}. Rutas que cambiarían: **${changes.length}**. Frases que quedarían sin arreglar: **${leftovers.length}**.`, "");
md.push("Cada regla cambia la misma frase en muchas rutas. Las 9 rutas top ya están corregidas y no aparecen.", "");
md.push("## Reglas (qué dice hoy → qué diría)", "");
for (const rule of RULES) {
  const s = stats[rule.id]; if (!s) continue;
  md.push(`### ${rule.id}. ${rule.name} — ${s.count} textos`, "", `- Hoy: «${s.example.from}»`, `- Nuevo: «${s.example.to}»`, "");
}
if (leftovers.length) { md.push("## Sin regla (revisar a mano)", "", ...leftovers.map((l) => `- ${l}`), ""); }
md.push("## Rutas por regla", "");
for (const rule of RULES) {
  const list = changes.filter((c) => c.rules.includes(rule.id));
  if (!list.length) continue;
  md.push(`<details><summary>${rule.id} — ${list.length} rutas</summary>`, "");
  for (const c of list) md.push(`- ${c.origen} → ${c.destino} (\`${c.slug}\`)`);
  md.push("", "</details>", "");
}
fs.mkdirSync("docs/seo", { recursive: true });
fs.writeFileSync("docs/seo/ensayo-sillas-todas-las-rutas-2026-12-24.md", md.join("\n"));
console.log(`Rutas leídas ${rows.length}; cambiarían ${changes.length}; sin regla ${leftovers.length}.`);
for (const rule of RULES) if (stats[rule.id]) console.log(`  ${rule.id} ${String(stats[rule.id].count).padStart(5)}  ${rule.name}`);
if (leftovers.length) console.log("SIN REGLA:\n  " + leftovers.slice(0, 20).join("\n  "));
console.log("Resumen escrito en docs/seo/ensayo-sillas-todas-las-rutas-2026-12-24.md");

if (!APPLY) { console.log("\nEnsayo terminado. Para aplicar: --apply"); process.exit(0); }
if (leftovers.length) { console.error("Hay frases sin regla; no se aplica nada."); process.exit(1); }
let done = 0, failed = 0;
const queue = [...changes];
async function worker() {
  while (queue.length) {
    const c = queue.shift();
    const r = await fetch(`${base}/rest/v1/routes?slug=eq.${encodeURIComponent(c.slug)}`, { method: "PATCH", headers: H, body: JSON.stringify(c.patch) });
    if (r.ok) done++; else { failed++; console.error("PATCH falló", c.slug, r.status, await r.text()); }
    if ((done + failed) % 200 === 0) console.log(`  ${done + failed}/${changes.length}`);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`\nListo: ${done} rutas actualizadas, ${failed} fallidas. Redeploy para refrescar las páginas.`);
