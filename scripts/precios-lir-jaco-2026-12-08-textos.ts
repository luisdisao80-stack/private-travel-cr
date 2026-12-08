// 8-dic-2026: corregir el budget_tip de LIR <-> Jaco y LIR <-> Herradura tras subir el precio a $330 (1-5 pax).
// Herradura decia $290 (ya estaba desactualizado), Jaco decia $300. $330 / 4 = $83 por persona.
import { readFileSync } from "node:fs";
for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const t = line.trim(); if (!t || t.startsWith("#") || !t.includes("=")) continue;
  const [k, ...rest] = t.split("="); const v = rest.join("=").replace(/^"|"$/g, "");
  if (!(k in process.env)) process.env[k] = v;
}
async function main() {
  const { supabaseAdmin } = await import("../lib/supabase-admin");
  const ids = [3113, 3096, 3112, 3087];
  const { data } = await supabaseAdmin.from("routes").select("id, budget_tip").in("id", ids);
  for (const r of (data ?? []) as any[]) {
    const nuevo = String(r.budget_tip)
      .replace("costs $300 for up to 6 passengers — that's just $75 per person", "costs $330 for up to 5 passengers — that's just $83 per person")
      .replace("costs $290 for up to 6 passengers — that's just $73 per person", "costs $330 for up to 5 passengers — that's just $83 per person");
    if (nuevo === r.budget_tip) { console.error("sin cambio en", r.id); process.exit(1); }
    const { error } = await supabaseAdmin.from("routes").update({ budget_tip: nuevo }).eq("id", r.id);
    if (error) { console.error("ERR", r.id, error.message); process.exit(1); }
    console.log(r.id, "OK:", nuevo.slice(0, 120));
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
