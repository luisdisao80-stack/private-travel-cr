# Posiciones en Google de las 9 rutas que más vendemos — línea base 24-dic-2026

Fuente: Google Search Console, propiedad `sc-domain:privatetravelcr.com`, tipo de búsqueda Web,
**últimos 28 días (25-nov-2026 → 22-dic-2026)**, filtro por página. Clics / impresiones /
posición media. Se guarda para comparar en 4 semanas (≈ 21-ene-2027) con los mismos filtros.

Cómo repetir la medición: Performance → Search results → filtro **Page contains** `la-fortuna`
(y luego `manuel-antonio`, `tamarindo`, `conchal`, `papagayo`, `hermosa`), pestaña **Pages**,
métrica Position activada, 100 filas por página.

## Resumen: la página de venta de cada ruta

| # | Ruta (viajes 2026) | URL canónica (`/private-shuttle/`) | Clics | Impr. | Posición |
|---|---|---|---:|---:|---:|
| 1 | SJO → La Fortuna (133) | `/private-shuttle/sjo-to-la-fortuna` | 4 | 793 | **41.7** |
| 2 | Manuel Antonio → SJO (62) | `/private-shuttle/manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport` | 1 | 256 | **18.3** |
| 3 | LIR → La Fortuna (59) | `/private-shuttle/lir-to-la-fortuna` | 4 | 435 | **31.6** |
| 4 | La Fortuna → Manuel Antonio (50) | `/private-shuttle/la-fortuna-to-manuel-antonio` | 2 | 176 | **28.5** |
| 5 | SJO → Manuel Antonio (31) | `/private-shuttle/sjo-to-manuel-antonio` | 5 | 470 | **33.0** |
| 6 | La Fortuna → SJO | `/private-shuttle/la-fortuna-to-sjo` | 0 | 9 | 10.0 |
| 7 | La Fortuna → Tamarindo | `/private-shuttle/la-fortuna-to-tamarindo` | 0 | 196 | **39.0** |
| 8 | La Fortuna → Conchal | `/private-shuttle/la-fortuna-to-conchal` | 3 | 75 | 8.0 |
| 9 | La Fortuna → Papagayo | `/private-shuttle/la-fortuna-to-papagayo` | 1 | 61 | 9.9 |

Slugs verificados en la tabla `routes` de Supabase el 24-dic-2026 (todas `is_indexable = true`).
Precios 1-5 pax ese día: 1) $225 · 2) $230 · 3) $225 · 4) $350 · 5) $230 · 6) $225 · 7) $330 · 8) $330 · 9) $285.

## Detalle: todas las URLs que compiten por cada ruta

### 1. SJO → La Fortuna

| URL | Estado 24-dic | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/sjo-to-la-fortuna` | canónica | 4 | 793 | 41.7 |
| `/blog/sjo-to-la-fortuna` | 308 → canónica desde el 8-dic (PR #112); Google aún la muestra | 8 | 1,663 | 12.9 |
| `/airport-to-la-fortuna` | landing estática SJO+LIR, en sitemap con prioridad 0.95 | 0 | 0 | – |
| `/routes/sjo-to-la-fortuna` | responde 200 con `noindex` + canonical (no es un 301 real) | – | – | – |
| `/shuttle-to/la-fortuna` | hub de destino | 0 | 0 | – |

Consultas principales de la canónica (todas en página 4-6): "sjo to la fortuna shuttle" (100 impr, 50.7),
"shuttle from san jose to la fortuna" (74, 56.2), "san jose to la fortuna shuttle" (69, 58.7),
"san jose airport to la fortuna" (62, 59.4), "sjo to la fortuna" (58, 59.2).
Las mismas consultas en el post redirigido salían en 14-15 ("san jose airport to la fortuna" 134 impr pos. 15.4;
"sjo to la fortuna" 124 impr pos. 14.1).

### 2. Manuel Antonio → SJO

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/manuel-antonio-quepos-to-sjo-juan-santamaria-int-airport` | canónica | 1 | 256 | 18.3 |
| `/shuttle-to/sjo-airport` | hub | 0 | 0 | – |

Consultas: "manuel antonio to san jose airport" (30 impr, 35.7), "san jose to quepos shuttle" (15, 31.3),
"quepos to san jose airport drive" (9, 10.0).

### 3. LIR → La Fortuna

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/lir-to-la-fortuna` | canónica | 4 | 435 | 31.6 |
| `/airport-to-la-fortuna` | landing estática SJO+LIR | 0 | 0 | – |

Consultas: "liberia airport to la fortuna" (62 impr, 45.9), "liberia airport to arenal" (59, 37.6),
"liberia airport to la fortuna shuttle" (28, 42.8), "liberia to arenal volcano" (26, 39.3).

### 4. La Fortuna → Manuel Antonio

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/la-fortuna-to-manuel-antonio` | canónica | 2 | 176 | 28.5 |
| `/private-shuttle/manuel-antonio-quepos-to-la-fortuna` | sentido inverso (otra ruta) | 1 | 45 | 14.2 |
| `/shuttle-to/manuel-antonio` | hub | 0 | 0 | – |

Consultas: "la fortuna to manuel antonio shuttle" (64 impr, 40.6), "shuttle from la fortuna to manuel antonio" (29, 40.2).

### 5. SJO → Manuel Antonio

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/sjo-to-manuel-antonio` | canónica | 5 | 470 | 33.0 |

Consultas: "san jose airport to manuel antonio" (61 impr, 30.8), "sjo to manuel antonio" (41, 44.5),
"san jose to manuel antonio shuttle" (31, 46.8), "san jose airport to quepos" (30, 28.7).

### 6. La Fortuna → SJO

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/la-fortuna-to-sjo` | canónica | 0 | 9 | 10.0 |

Casi sin impresiones: la consulta "la fortuna to san jose airport" (30 impr, pos. 25.2) se la llevaba el post
`/blog/sjo-to-la-fortuna`, que ya redirige a la ruta de ida.

### 7. La Fortuna → Tamarindo

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/la-fortuna-to-tamarindo` | canónica | 0 | 196 | 39.0 |
| `/private-shuttle/tamarindo-to-la-fortuna` | sentido inverso (otra ruta) | 0 | 244 | 28.9 |
| `/shuttle-to/tamarindo` | hub | 0 | 0 | – |

Consultas: "la fortuna to tamarindo" (34 impr, 41.4), "la fortuna to tamarindo shuttle" (28, 35.5),
"tamarindo to la fortuna shuttle" (27, 56.0), "tamarindo to arenal" (24, 67.5).

### 8. La Fortuna → Conchal

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/la-fortuna-to-conchal` | canónica, ya en página 1 | 3 | 75 | 8.0 |
| `/private-shuttle/conchal-to-la-fortuna` | sentido inverso | 1 | 13 | 10.4 |
| `/shuttle-to/conchal` | hub | 0 | 2 | 8.5 |

### 9. La Fortuna → Papagayo / Playa Hermosa

| URL | Estado | Clics | Impr. | Pos. |
|---|---|---:|---:|---:|
| `/private-shuttle/la-fortuna-to-papagayo` | canónica, ya en página 1 | 1 | 61 | 9.9 |
| `/routes/la-fortuna-to-playa-hermosa` | otro destino en la DB (Playa Hermosa, $280) | 1 | 10 | 6.2 |
| `/shuttle-to/papagayo` | hub | 0 | 0 | – |

## Blogs que sí rankean (fuentes de enlaces internos, paso 2)

| URL | Clics | Impr. | Pos. |
|---|---:|---:|---:|
| `/blog/best-beaches-near-la-fortuna` | 29 | 2,413 | 4.3 |
| `/blog/best-restaurants-la-fortuna` | 22 | 2,743 | 10.7 |
| `/blog/best-month-to-visit-la-fortuna` | 11 | 866 | 7.1 |
| `/blog/best-family-hotels-la-fortuna` | 5 | 386 | 11.5 |
| `/blog/la-fortuna-travel-guide` | 3 | 177 | 13.8 |
| `/blog/top-10-things-la-fortuna` | 0 | 12 | 11.2 |
| `/blog/tamarindo-travel-guide` | 8 | 2,460 | 11.1 |
| `/blog/manuel-antonio-vs-tamarindo` | 5 | 475 | 5.7 |
| `/blog/manuel-antonio-travel-guide` | 1 | 17 | 6.9 |
| `/blog/la-fortuna-to-monteverde` (308 → ruta desde 8-dic) | 8 | 1,568 | 17.3 |
| `/blog/liberia-airport-to-tamarindo` (308 → ruta desde 8-dic) | 5 | 2,135 | 8.8 |

Totales del filtro `la-fortuna` (99 URLs): 135 clics, 14.1K impresiones, posición media 15.
