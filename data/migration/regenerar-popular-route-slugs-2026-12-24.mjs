// Regenera lib/popular-route-slugs.ts desde la tabla routes de Supabase.
//
// Por qué (24-dic-2026): el archivo se generó a mano en su día con 11
// destinos y nunca se actualizó cuando se sumaron Flamingo, Las Catalinas
// (ago-2026) y San Jose Downtown (sep-2026) a POPULAR_DESTINATIONS. Ahora el
// middleware también usa esta lista para redirigir /routes/<slug> popular a
// /private-shuttle/<slug> con un 308 real, así que tiene que estar completa.
//
// Uso (desde la raíz del proyecto, con .env.local):
//   node data/migration/regenerar-popular-route-slugs-2026-12-24.mjs
// Correrlo de nuevo cada vez que cambie POPULAR_DESTINATIONS o se agreguen
// rutas entre destinos populares.

import fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync(".env.local", "utf8").split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; })
);
const base = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!base || !key) { console.error("Faltan variables de Supabase en .env.local"); process.exit(1); }

// Misma lista que lib/popular-routes.ts (se lee del archivo para no duplicarla).
const src = fs.readFileSync("lib/popular-routes.ts", "utf8");
const block = src.match(/POPULAR_DESTINATIONS[^=]*=\s*\[([\s\S]*?)\]\s*as const/);
if (!block) { console.error("No encontré POPULAR_DESTINATIONS en lib/popular-routes.ts"); process.exit(1); }
const popular = [...block[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const popularSet = new Set(popular);

const rows = [];
for (let from = 0; ; from += 1000) {
  const r = await fetch(`${base}/rest/v1/routes?select=slug,origen,destino&order=slug.asc`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Range: `${from}-${from + 999}` },
  });
  if (!r.ok) { console.error("GET falló", r.status, await r.text()); process.exit(1); }
  const page = await r.json();
  rows.push(...page);
  if (page.length < 1000) break;
}
const pairs = rows
  .filter((r) => popularSet.has(r.origen) && popularSet.has(r.destino))
  .sort((a, b) => `${a.origen}|${a.destino}`.localeCompare(`${b.origen}|${b.destino}`));

const lines = pairs.map((r) => `  ${JSON.stringify(`${r.origen}|${r.destino}`)}: ${JSON.stringify(r.slug)},`);
const out = `// Client-side shortcut for popular booking paths. When both ends of the
// user's selection are in POPULAR_DESTINATIONS, we navigate straight to
// /private-shuttle/<slug> instead of bouncing through /book → server-side
// smart-redirect. Saves ~200–500ms of round-trip + Supabase lookup on the
// ~80% of bookings that are popular pairs.
//
// Also used by middleware.ts: a request to /routes/<slug> whose slug is in
// this list gets a real 308 to /private-shuttle/<slug> at the edge, instead
// of the soft "Redirecting…" 200 that permanentRedirect() renders.
//
// GENERATED FILE — do not edit by hand. Regenerate with
//   node data/migration/regenerar-popular-route-slugs-2026-12-24.mjs
// whenever POPULAR_DESTINATIONS or the routes table changes.
// Last generated: ${new Date().toISOString().slice(0, 10)} (${pairs.length} pairs, ${popular.length} destinations).

// Key format: "<origen DB name>|<destino DB name>" → DB slug.
const POPULAR_PAIR_SLUG: Record<string, string> = {
${lines.join("\n")}
};

// Every slug that lives at /private-shuttle/<slug>. Used by middleware.ts.
export const POPULAR_ROUTE_SLUGS: ReadonlySet<string> = new Set(
  Object.values(POPULAR_PAIR_SLUG)
);

// Returns /private-shuttle/<slug> when the from/to pair maps to a known
// popular-pair slug. Null otherwise — caller should fall back to
// /book?from=X&to=Y (which does the server-side smart redirect).
export function popularDirectUrl(from: string, to: string): string | null {
  const slug = POPULAR_PAIR_SLUG[\`\${from}|\${to}\`];
  return slug ? \`/private-shuttle/\${slug}\` : null;
}
`;
fs.writeFileSync("lib/popular-route-slugs.ts", out);
console.log(`lib/popular-route-slugs.ts: ${pairs.length} pares entre ${popular.length} destinos populares (${rows.length} rutas leídas).`);
