-- =====================================================================
-- Despacho: IVA 13% para proveedores que facturan + viajes manuales
-- (ventas por WhatsApp pagadas por WeTravel) vinculables a "WeTravel sales".
--
-- Pegar COMPLETO en el editor SQL de Supabase (Dashboard -> SQL Editor),
-- ANTES de desplegar el codigo: todo son columnas nuevas con default, asi
-- que el codigo viejo sigue funcionando mientras se despliega el nuevo.
-- Las tildes van como escapes Unicode U&'\00e1' (regla del proyecto).
-- Se puede correr mas de una vez: todo es IF NOT EXISTS / OR REPLACE.
-- Requiere scripts/sql-despacho-providers.sql y sql-cierre-semanal.sql.
-- =====================================================================

-- ---------- 1. providers.factura ----------
-- true = el proveedor entrega factura electronica. En los viajes que el
-- cliente pago por la WEB (Tilopay) se le paga el neto MAS 13% de IVA; en los
-- pagados por WeTravel no se suma nada. La hoja de servicio sigue mostrando
-- solo el neto.
alter table public.providers
  add column if not exists factura boolean not null default true;

-- Regla de Diego (29-nov-2026): TODO proveedor externo factura las ventas web,
-- asi que la bandera arranca en true; solo se desmarca por excepcion.
update public.providers set factura = true where es_planta = false;
alter table public.providers alter column factura set default true;

comment on column public.providers.factura is
  U&'Entrega factura electr\00f3nica: +13% IVA solo en viajes pagados por la web';

-- ---------- 2. cierre_pagos.iva_usd ----------
-- Al cerrar la semana se congela tambien el IVA de cada proveedor, para que
-- cambiar la bandera despues no mueva lo que ya se pago.
alter table public.cierre_pagos
  add column if not exists iva_usd numeric(10,2) not null default 0;

-- La vista mensual suma el IVA congelado (columna nueva al final; OR REPLACE
-- permite agregar columnas al final sin borrar la vista).
create or replace view public.cierre_mensual as
select
  to_char(date_trunc('month', semana_lunes), 'YYYY-MM') as mes,
  provider_id,
  proveedor,
  sum(viajes)::integer             as viajes,
  sum(monto_usd)::numeric(10,2)    as monto_usd,
  sum(viajes_con_factura)::integer as viajes_con_factura,
  sum(viajes_sin_factura)::integer as viajes_sin_factura,
  count(*) filter (where pagado)::integer     as semanas_pagadas,
  count(*) filter (where not pagado)::integer as semanas_pendientes,
  sum(iva_usd)::numeric(10,2)      as iva_usd
from public.cierre_pagos
group by 1, 2, 3;

-- ---------- 3. external_sales.booking_order ----------
-- Una venta anotada a mano en "WeTravel sales" que DESPUES se metio como
-- reserva PTCR (viaje manual) se vincula aqui y deja de sumar en Analytics y
-- en los totales de WeTravel sales: la reserva ya la cuenta. Nunca se cuenta
-- dos veces.
alter table public.external_sales
  add column if not exists booking_order text;

create index if not exists external_sales_booking_order_idx
  on public.external_sales (booking_order);

comment on column public.external_sales.booking_order is
  U&'Reserva PTCR que reemplaza esta anotaci\00f3n (no se suma dos veces)';

-- Comprobacion rapida
select id, nombre, es_planta, factura, activo from public.providers order by es_planta desc, nombre;
