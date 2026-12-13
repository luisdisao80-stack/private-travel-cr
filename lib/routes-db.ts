import { supabase } from "./supabase";
import type { Route } from "./types";
import { isPopularRoute, isTopRoute, TOP_PAIRS } from "./popular-routes";
import { displayLocation, isAirport, zoneAncestry } from "./locations";

// Supabase returns max 1000 rows per request; paginate for the full 1240+ routes.
const PAGE_SIZE = 1000;

async function fetchAllRoutesPaginated(filter?: { is_indexable?: boolean }): Promise<Route[]> {
  const all: Route[] = [];
  let page = 0;

  while (true) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let query = supabase
      .from("routes")
      .select("*")
      .order("origen", { ascending: true })
      .order("destino", { ascending: true })
      .range(from, to);

    if (filter?.is_indexable) query = query.eq("is_indexable", true);

    const { data, error } = await query;
    if (error) {
      console.error("Error fetching routes:", error);
      return all;
    }
    if (!data || data.length === 0) break;

    all.push(...data);
    if (data.length < PAGE_SIZE) break;
    page++;
  }

  return all;
}

export async function getAllRoutes(): Promise<Route[]> {
  return fetchAllRoutesPaginated();
}

export async function getIndexableRoutes(): Promise<Route[]> {
  return fetchAllRoutesPaginated({ is_indexable: true });
}

/**
 * getIndexableRoutes() con memoria, para quien lo llama una vez por página.
 *
 * getRelatedRoutes necesita la tabla entera para elegir a dónde enlazar, y se
 * ejecuta en las ~640 páginas de ruta. Sin esto serían 640 recorridos de las
 * 1.618 filas, de a 1.000 por request: el build pasa de minutos a mucho más.
 * Next 15 ya no cachea fetch por defecto, así que no alcanza con confiar en él.
 *
 * El TTL es el mismo `revalidate = 86400` que tienen las páginas de ruta, o sea
 * que los enlaces no pueden quedar más viejos que la página que los muestra.
 */
const TTL_MS = 86_400_000;
let cacheRutas: { at: number; rows: Promise<Route[]> } | null = null;

export function getIndexableRoutesCached(): Promise<Route[]> {
  if (!cacheRutas || Date.now() - cacheRutas.at > TTL_MS) {
    const rows = fetchAllRoutesPaginated({ is_indexable: true });
    // Si falla, que no quede el rechazo pegado en memoria para siempre.
    rows.catch(() => {
      cacheRutas = null;
    });
    cacheRutas = { at: Date.now(), rows };
  }
  return cacheRutas.rows;
}

export async function getRouteBySlug(slug: string): Promise<Route | null> {
  const { data, error } = await supabase
    .from("routes")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error) {
    console.error(`Error fetching route ${slug}:`, error);
    return null;
  }
  return data;
}

export async function getIndexableSlugs(): Promise<string[]> {
  const slugs: string[] = [];
  let page = 0;

  while (true) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from("routes")
      .select("slug")
      .eq("is_indexable", true)
      .range(from, to);

    if (error) {
      console.error("Error fetching slugs:", error);
      return slugs;
    }
    if (!data || data.length === 0) break;

    slugs.push(...data.map(r => r.slug).filter(Boolean) as string[]);
    if (data.length < PAGE_SIZE) break;
    page++;
  }

  return slugs;
}

// All indexable routes from a given origen. Used by hotel landing pages
// to build the "shuttle from <hotel>" pricing grid.
export async function getRoutesFromOrigen(origen: string): Promise<Route[]> {
  const { data, error } = await supabase
    .from("routes")
    .select("*")
    .eq("origen", origen)
    .eq("is_indexable", true)
    .order("precio1a6", { ascending: true });
  if (error) {
    console.error(`Error fetching routes from ${origen}:`, error);
    return [];
  }
  return data || [];
}

// All indexable routes INTO a given destino, cheapest first. Powers the
// destination hub pages (/shuttle-to/[slug]) — "every way to reach <place>".
export async function getRoutesToDestino(destino: string): Promise<Route[]> {
  const { data, error } = await supabase
    .from("routes")
    .select("*")
    .eq("destino", destino)
    .eq("is_indexable", true)
    .order("precio1a6", { ascending: true });
  if (error) {
    console.error(`Error fetching routes to ${destino}:`, error);
    return [];
  }
  return data || [];
}

/**
 * "More routes from here" — the block at the bottom of every route page.
 *
 * This used to be `.eq("origen", origen).limit(4)` with no ordering, which
 * handed Postgres four arbitrary rows out of however many share that origin.
 * On sjo-to-la-fortuna that is a pool of ~100, so the block filled up with
 * sjo-to-puntarenas and la-fortuna-to-rincon-de-la-vieja. Measured on 12 live
 * pages: HALF the outbound route links pointed at the /routes/ long tail.
 *
 * That matters more than it looks. There are ~640 route pages, each with four
 * of these links — roughly 2,500 internal links, which is most of the site's
 * link graph. Scattering them at random tells Google every page is equally
 * important. Diego's ask (2026-09-03) was the opposite: point the site at the
 * pages that actually sell.
 *
 * So the four slots now fill in this order:
 *   1. the reverse of this exact trip — the most useful link on the page for
 *      an actual visitor, and it is a top page whenever the forward one is;
 *   2. best sellers that share an endpoint with this route (still on-topic:
 *      from SJO you get the other SJO runs);
 *   3. any other best seller, rotated by slug so the links spread across all
 *      34 instead of piling onto whichever four sort first;
 *   4. other /private-shuttle/ pairs from the same origin;
 *   5. same-origin long tail, only if nothing above filled the slot.
 *
 * Relevance still comes first — a rule that linked unrelated routes would be
 * both worse for the visitor and read as link scheming. Rule 5 is what keeps
 * the block honest on a page with no top-selling neighbours at all.
 */
export async function getRelatedRoutes(
  route: Pick<Route, "origen" | "destino" | "slug">,
  limit = 4,
): Promise<Route[]> {
  const all = await getIndexableRoutesCached();
  const pool = all.filter((r) => r.slug && r.slug !== route.slug);

  const picked: Route[] = [];
  const seen = new Set<string>();
  const take = (rows: Route[]) => {
    for (const r of rows) {
      if (picked.length >= limit) return;
      if (seen.has(r.slug as string)) continue;
      seen.add(r.slug as string);
      picked.push(r);
    }
  };

  const top = pool.filter((r) => isTopRoute(r.origen, r.destino));
  const sharesEndpoint = (r: Route) =>
    r.origen === route.origen || r.destino === route.destino || r.origen === route.destino || r.destino === route.origen;

  // 1. la vuelta de este mismo viaje
  take(pool.filter((r) => r.origen === route.destino && r.destino === route.origen));

  // 2. best sellers que comparten una punta con esta ruta
  take(rotar(top.filter(sharesEndpoint), route.slug));

  // 3. el resto de best sellers
  take(rotar(top.filter((r) => !sharesEndpoint(r)), route.slug));

  // 4. y 5. relleno: mismo origen, primero las que tienen página propia
  const mismoOrigen = pool.filter((r) => r.origen === route.origen).sort(bySlug);
  take(mismoOrigen.filter((r) => isPopularRoute(r.origen, r.destino)));
  take(mismoOrigen);

  return picked;
}

const bySlug = (a: Route, b: Route) => (a.slug ?? "").localeCompare(b.slug ?? "");

export type HomeRoute = {
  from: string;
  to: string;
  slug: string;
  hub: "private-shuttle" | "routes";
  priceFrom: number;
  duration: string;
};

/**
 * Las tarjetas de "Popular routes" de la home, sacadas de la base.
 *
 * Antes eran ocho rutas escritas a mano en el componente, con precio y
 * duración copiados. Copiar los datos significa que se desactualizan: cuando
 * corregimos La Fortuna ↔ Monteverde a 3,5 H, la página de la ruta decía 3,5 H
 * y la home seguía diciendo 4h. El mismo dato en dos lugares siempre termina
 * así, no es cuestión de acordarse. Ahora sale de `routes` y no puede divergir.
 *
 * Además eran 8 de las 34 que venden. La home es la página con más fuerza del
 * sitio, así que enlazar solo 8 desperdicia el resto: van los 17 pares.
 *
 * Un sentido por par, no los dos. El de vuelta ya recibe enlace desde la propia
 * página de ida (regla 1 de getRelatedRoutes), y mostrar "SJO → La Fortuna" y
 * "La Fortuna → SJO" juntos en la home no le sirve a nadie que esté buscando.
 * Cuando hay aeropuerto, el aeropuerto va de origen: así es como la gente
 * busca ("San Jose airport to La Fortuna"), no al revés.
 */
export async function getTopRoutesForHome(): Promise<HomeRoute[]> {
  const all = await getIndexableRoutesCached();

  // Índice por par ordenado, para encontrar cualquiera de los dos sentidos.
  const porSentido = new Map<string, Route>();
  for (const r of all) {
    if (r.slug) porSentido.set(`${r.origen} ${r.destino}`, r);
  }

  const salida: HomeRoute[] = [];
  // Recorremos TOP_PAIRS y no la tabla para conservar el orden en que Diego
  // las dictó: primero las de SJO, después las de Liberia, después Fortuna.
  for (const [a, b] of TOP_PAIRS) {
    const origen = isAirport(a) ? a : isAirport(b) ? b : a;
    const destino = origen === a ? b : a;

    const fila =
      porSentido.get(`${origen} ${destino}`) ??
      porSentido.get(`${destino} ${origen}`);
    // Si el par no está en la base o no es indexable, no lo inventamos.
    if (!fila || !fila.slug) continue;
    // La tarjeta muestra precio y duración: sin alguno de los dos queda rota
    // ("desde $null"), así que mejor no mostrarla. Hoy las 17 los tienen; esto
    // es un seguro por si alguna fila queda a medias más adelante.
    if (fila.precio1a6 == null || !fila.duracion) continue;

    salida.push({
      from: displayLocation(fila.origen),
      to: displayLocation(fila.destino),
      slug: fila.slug,
      hub: isPopularRoute(fila.origen, fila.destino) ? "private-shuttle" : "routes",
      priceFrom: fila.precio1a6,
      duration: fila.duracion,
    });
  }

  return salida;
}

/**
 * Ordena por slug y después corta el arranque según de qué página venimos.
 *
 * Sin esto el desempate era alfabético puro y siempre ganaban los mismos: en la
 * primera medición la-fortuna-to-sjo se llevaba 107 enlaces y sjo-to-la-fortuna
 * 13, que es justo al revés de lo que conviene — sjo-to-la-fortuna es la página
 * con más búsquedas de todas. Rotar reparte sin perder relevancia: cada página
 * elige del mismo grupo, pero empieza en otro punto.
 *
 * Determinista a propósito. Si esto fuera al azar, cada build cambiaría los
 * enlaces internos de las 640 páginas y Google vería un sitio que se reescribe
 * solo.
 */
function rotar(rows: Route[], desde: string | null): Route[] {
  if (rows.length < 2) return rows;
  const ordenadas = [...rows].sort(bySlug);
  const i = hashSlug(desde ?? "") % ordenadas.length;
  return [...ordenadas.slice(i), ...ordenadas.slice(0, i)];
}

// Hash chico y estable: solo sirve para elegir por dónde empezar a repartir,
// no tiene que ser bueno, tiene que dar siempre lo mismo para el mismo slug.
function hashSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * COTIZADOR: Obtener todas las locations únicas (orígenes + destinos)
 * IMPORTANTE: Usa paginación para traer TODAS las 1240 rutas
 */
export async function getAllLocations(): Promise<string[]> {
  const allOrigenes: string[] = [];
  const allDestinos: string[] = [];
  
  // Paginar para traer todas las rutas (más de 1000)
  const PAGE_SIZE = 1000;
  let page = 0;
  let hasMore = true;
  
  while (hasMore) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    
    const { data, error } = await supabase
      .from("routes")
      .select("origen, destino")
      .range(from, to);
    
    if (error || !data || data.length === 0) {
      hasMore = false;
      break;
    }
    
    data.forEach(r => {
      if (r.origen) allOrigenes.push(r.origen);
      if (r.destino) allDestinos.push(r.destino);
    });
    
    if (data.length < PAGE_SIZE) {
      hasMore = false;
    } else {
      page++;
    }
  }
  
  const allLocations = new Set<string>();
  allOrigenes.forEach(o => allLocations.add(o));
  allDestinos.forEach(d => allLocations.add(d));
  
  return Array.from(allLocations).sort();
}

/**
 * COTIZADOR: Obtener UNA ruta por origen + destino
 */
export async function getRouteByLocations(origen: string, destino: string): Promise<Route | null> {
  // Try forward: origen -> destino
  const result1 = await supabase
    .from("routes")
    .select("*")
    .eq("origen", origen)
    .eq("destino", destino)
    .maybeSingle();

  if (result1.data) return result1.data as Route;

  // Try reverse: destino -> origen
  const result2 = await supabase
    .from("routes")
    .select("*")
    .eq("origen", destino)
    .eq("destino", origen)
    .maybeSingle();

  return (result2.data as Route) || null;
}

/**
 * COTIZADOR: como getRouteByLocations, pero si no hay fila exacta sube a la
 * zona madre de cada punto (ver PARENT_ZONE en lib/locations.ts) — Marriott
 * Belén → SJO, Hotel Belmar → Monteverde, The Springs → La Fortuna…
 *
 * Una sola consulta: trae todas las filas entre cualquier ancestro del
 * origen y cualquier ancestro del destino (en ambos sentidos) y elige la
 * más específica. La fila exacta siempre gana; después la que sólo
 * generaliza un lado; al final zona-a-zona. Dos puntos de la misma zona
 * (The Springs → Arenal Lodge) no tienen ruta madre y devuelven null, igual
 * que antes.
 *
 * Para redirigir a una página de ruta (/book?from&to) se sigue usando
 * getRouteByLocations: una ruta heredada no debe mandar al visitante a la
 * página de la zona madre.
 */
export async function findRouteWithFallback(
  origen: string,
  destino: string,
): Promise<Route | null> {
  const a = zoneAncestry(origen);
  const b = zoneAncestry(destino);
  const pool = Array.from(new Set([...a, ...b]));

  const { data, error } = await supabase
    .from("routes")
    .select("*")
    .in("origen", pool)
    .in("destino", pool);
  if (error) {
    console.error(`Error finding route ${origen} -> ${destino}:`, error);
    return null;
  }

  let best: { route: Route; cost: number } | null = null;
  for (const r of (data ?? []) as Route[]) {
    const forward = [a.indexOf(r.origen), b.indexOf(r.destino)];
    const reverse = [a.indexOf(r.destino), b.indexOf(r.origen)];
    for (const [i, j] of [forward, reverse]) {
      if (i < 0 || j < 0) continue;
      // Preferir fila directa (origen→destino) ante empate con la inversa.
      const cost = (i + j) * 2 + (r.origen === a[i] ? 0 : 1);
      if (!best || cost < best.cost) best = { route: r, cost };
    }
  }
  return best?.route ?? null;
}

/**
 * Precios actuales de unas rutas concretas, por slug, en una sola consulta.
 *
 * Diego 2026-12-13: las landings de aeropuerto tenían los precios escritos a
 * mano en el código y quedaron viejos (Papagayo $110 cuando ya valía $125,
 * SJO→Tamarindo $345 cuando valía $380). Con esto las páginas leen la tabla
 * `routes` al construirse, igual que el cotizador, y un cambio de precio en
 * Supabase se refleja solo en el próximo build/revalidate.
 */
export type RoutePrices = Pick<Route, "slug" | "precio1a6" | "precio7a9" | "precio10a12" | "duracion">;

export async function getRoutePricesBySlugs(slugs: readonly string[]): Promise<Map<string, RoutePrices>> {
  const out = new Map<string, RoutePrices>();
  if (slugs.length === 0) return out;
  const { data, error } = await supabase
    .from("routes")
    .select("slug,precio1a6,precio7a9,precio10a12,duracion")
    .in("slug", [...slugs]);
  if (error) {
    console.error("Error fetching route prices:", error);
    return out;
  }
  for (const r of (data ?? []) as RoutePrices[]) if (r.slug) out.set(r.slug, r);
  return out;
}
