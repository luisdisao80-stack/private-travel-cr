// 8-dic-2026: Diego sube $30 a cada tier de LIR <-> Jaco, LIR <-> Herradura (Los Sueños) y LIR <-> Punta Leona.
// Antes: $300 / $345 / $430 -> Despues: $330 / $375 / $460. Revertible restando 30 a los mismos ids.
import { readFileSync } from "node:fs";
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const t = line.trim(); if (!t || t.startsWith("#") || !t.includes("=")) continue;
  const [k, ...rest] = t.split("="); const v = rest.join("=").replace(/^"|"$/g, "");
  if (!(k in process.env)) process.env[k] = v;
}
const IDS = [3113, 3096, 3112, 3087, 4959, 4960];
async function main() {
  const { supabaseAdmin } = await import("../lib/supabase-admin");
  const { data: before } = await supabaseAdmin.from("routes").select("id, origen, destino, precio1a6, precio7a9, precio10a12").in("id", IDS);
  for (const r of before ?? []) {
    if (r.precio1a6 !== 300 || r.precio7a9 !== 345 || r.precio10a12 !== 430) { console.error("precio inesperado, no toco:", r); process.exit(1); }
  }
  for (const r of before ?? []) {
    const { error } = await supabaseAdmin.from("routes").update({ precio1a6: r.precio1a6 + 30, precio7a9: r.precio7a9 + 30, precio10a12: r.precio10a12 + 30 }).eq("id", r.id);
    if (error) { console.error("ERR", r.id, error.message); process.exit(1); }
  }
  const { data: after } = await supabaseAdmin.from("routes").select("id, origen, destino, precio1a6, precio7a9, precio10a12").in("id", IDS).order("id");
  for (const r of after ?? []) console.log(`${r.id}  ${r.origen} -> ${r.destino}: $${r.precio1a6} / $${r.precio7a9} / $${r.precio10a12}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
