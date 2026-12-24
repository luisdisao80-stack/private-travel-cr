import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La hoja de servicio (/api/admin/hoja) lee el logo y las fuentes Inter
  // del disco en tiempo de ejecución; hay que asegurarse de que Vercel los
  // empaquete con esa función.
  outputFileTracingIncludes: {
    "/api/admin/hoja": ["./lib/fonts/**/*", "./public/logo-ptcr.png"],
  },

  // 301 redirects for legacy paths from the previous site that Google
  // still has links to. Search Console "Not found (404)" report flagged
  // `/home` (May 15, 2026) — the old site used `/home` as the homepage
  // while this Next.js app uses `/`. Catching a few other common
  // pre-migration URLs preemptively while we're at it so Google's
  // crawler stops wasting budget on 404s.
  async redirects() {
    return [
      { source: "/home", destination: "/", permanent: true },
      { source: "/index", destination: "/", permanent: true },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/home.html", destination: "/", permanent: true },
      { source: "/inicio", destination: "/", permanent: true },
      { source: "/contact-us", destination: "/contact", permanent: true },
      { source: "/about-us", destination: "/about", permanent: true },
      { source: "/shuttles", destination: "/routes", permanent: true },
      { source: "/shuttle-service", destination: "/routes", permanent: true },
      { source: "/our-fleet", destination: "/fleet", permanent: true },
      // GSC 2026-07-05 Not-found (404) report — two URLs Google
      // still crawls from somewhere but that returned 404. /booking
      // was the pre-migration checkout entrypoint (this app uses
      // /book instead); /adult is a scraper/garbage query that we
      // send to the home page so the URL stops surfacing in the
      // GSC 404 list. Same permanent 301 as the rest so any inbound
      // link equity is preserved.
      { source: "/booking", destination: "/book", permanent: true },
      { source: "/adult", destination: "/", permanent: true },

      // ---- Legacy PHP URLs from the pre-migration site ----
      // GSC 2026-07-18 "Blocked due to access forbidden (403)"
      // validation failed for 23 URLs. All were /book-now.php?id=N
      // patterns from the old PHP site that this Next.js app doesn't
      // serve. Middleware was returning 403 for unknown paths and
      // Google kept trying — burning crawl budget and dragging site
      // health. Map every .php entrypoint we can identify to its
      // modern equivalent so link equity transfers and Google drops
      // the old URLs from the index. The `:path*` on book-now catches
      // every ?id=... query variant since Next matches on pathname
      // and the query string is thrown away by the /book landing.
      { source: "/book-now.php", destination: "/book", permanent: true },
      { source: "/book-now", destination: "/book", permanent: true },
      { source: "/index.php", destination: "/", permanent: true },
      { source: "/contact.php", destination: "/contact", permanent: true },
      { source: "/about.php", destination: "/about", permanent: true },
      { source: "/blog.php", destination: "/blog", permanent: true },
      { source: "/routes.php", destination: "/routes", permanent: true },
      { source: "/tours.php", destination: "/tours", permanent: true },
      { source: "/fleet.php", destination: "/fleet", permanent: true },

      // ---- Posts del blog fusionados con su pagina de ruta (2026-12-08) ----
      // Los tres posts rankeaban en pagina 1 para las mismas busquedas
      // comerciales que sus paginas de ruta y Google hundio la pagina que
      // vende (SJO -> La Fortuna: posicion 14 en junio, 54 en diciembre).
      // El contenido unico de cada post ahora se renderiza en la ruta
      // (lib/route-editorial.ts) y el post hace 301 para traspasar la
      // autoridad a la unica pagina que queda.
      { source: "/blog/sjo-to-la-fortuna", destination: "/private-shuttle/sjo-to-la-fortuna", permanent: true },
      { source: "/blog/la-fortuna-to-monteverde", destination: "/private-shuttle/la-fortuna-to-monteverde", permanent: true },
      { source: "/blog/liberia-airport-to-tamarindo", destination: "/private-shuttle/lir-liberia-int-airport-to-tamarindo", permanent: true },

      // ---- /airport-to-la-fortuna fusionada con la ruta SJO -> La Fortuna (2026-12-24) ----
      // Landing estatica de 2026-06-23 que duplicaba la ruta mas vendida con
      // precios escritos a mano ($220, ya desactualizados). En 28 dias de GSC
      // tuvo 0 impresiones mientras /private-shuttle/sjo-to-la-fortuna
      // flotaba en la posicion ~42: dos URLs para la misma busqueda. El bloque
      // "SJO o LIR?" vive ahora en lib/route-editorial.ts (sjo-to-la-fortuna).
      { source: "/airport-to-la-fortuna", destination: "/private-shuttle/sjo-to-la-fortuna", permanent: true },

      // ---- Legacy blog URLs (the old site used /blog/post/<slug>) ----
      // Search Console (2026-06-05) showed several of these still
      // indexed with hundreds of impressions. Without these specific
      // redirects, Next's default behaviour sent them all to /blog
      // (the listing), which is a poor UX and tanks the SEO equity
      // we'd otherwise inherit from the old URLs. Map each one to
      // its modern counterpart so the link juice transfers.
      {
        source: "/blog/post/best-restaurants-in-la-fortuna",
        destination: "/blog/best-restaurants-la-fortuna",
        permanent: true,
      },
      {
        source: "/blog/post/la-fortuna-travel-guide",
        destination: "/blog/la-fortuna-travel-guide",
        permanent: true,
      },
      {
        source: "/blog/post/monteverde-travel-guide",
        destination: "/blog/monteverde-travel-guide",
        permanent: true,
      },
      {
        source: "/blog/post/top-10-things-la-fortuna",
        destination: "/blog/top-10-things-la-fortuna",
        permanent: true,
      },
      {
        source: "/blog/post/best-time-to-visit-costa-rica",
        destination: "/blog/best-time-to-visit-costa-rica",
        permanent: true,
      },
      {
        source: "/blog/post/manuel-antonio-travel-guide",
        destination: "/blog/manuel-antonio-travel-guide",
        permanent: true,
      },
      {
        source: "/blog/post/tamarindo-travel-guide",
        destination: "/blog/tamarindo-travel-guide",
        permanent: true,
      },
      {
        source:
          "/blog/post/5-best-activities-in-costa-rica-with-private-transportation-services",
        destination: "/blog/costa-rica-7-day-itinerary",
        permanent: true,
      },
      // Catch-all for any other unknown /blog/post/<x> URLs Google
      // might still have. Falls back to the listing rather than 404
      // so crawlers don't see error spikes while we discover them.
      {
        source: "/blog/post/:slug*",
        destination: "/blog",
        permanent: true,
      },
    ];
  },

  images: {
    // Prefer AVIF over WebP. AVIF is ~30-50% smaller than WebP at the
    // same visual quality and is supported by all modern browsers
    // Lighthouse runs against. Big win for mobile LCP (the hero JPG
    // went from ~95 KB WebP to ~30-40 KB AVIF at q=60).
    formats: ["image/avif", "image/webp"],

    // Next 15+ restricts the `quality` prop on next/image to values listed
    // here. Default is [75] only, so anything tighter (60 for the hero,
    // 65 for the book wizard banner) is silently ignored without this.
    qualities: [40, 50, 60, 65, 75, 90],
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "privatecr2.imgix.net",
      },
    ],
  },
};

export default nextConfig;