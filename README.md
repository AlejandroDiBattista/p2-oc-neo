# Sistema de Gestión Comercial

Sistema full-stack de gestión comercial para un comercio minorista: **facturación de ventas**, **control de existencias** y **cuenta corriente de clientes**. Construido con **Next.js (App Router)** + **TypeScript** + **React 19**, **shadcn/ui** + **Tailwind CSS**, **Drizzle ORM** sobre **SQLite (libSQL)** con migraciones de **drizzle-kit**, validación **Zod** compartida cliente/servidor, y **Chart.js** para el tablero. Sesión propia en cookie `httpOnly` firmada + **bcrypt**.

> Comprobante interno, **no válido como factura fiscal**. Precios con impuestos incluidos. Importes en **centavos enteros**; presentación `$ 12.345,50`; fechas `dd/mm/aaaa`; hora de Argentina.

---

## Requisitos cumplidos

Mapeo a los requerimientos del 2º parcial (P2-OC-Neo / tup26-p4, ver `requerimientos.md`).

### Roles (sección 3)
Dos roles: `admin` (todo) y `vendedor` (opera el mostrador; no toca configuración, stock, anulaciones, usuarios). **Permisos verificados en el servidor**, no solo ocultando botones: cada servicio llama `requireRole()`, cada Route Handler responde `403 SIN_PERMISO`, y el usuario se resuelve contra la base de datos **en cada pedido** (10.5). Un vendedor que llama directo a una ruta admin recibe `403`.

### Ventas (RF-V1..RF-V9)
- **Nueva venta** (`/ventas/nueva`): una pantalla, 3 partes. **Consumidor final** por defecto; buscar cliente por nombre/documento; **alta rápida** en modal sin perder la venta. Ítems por código/descripción; cantidad; muestra **existencia disponible** y **no permite superarla**; agregar repetido suma; total recalcula; operable por teclado (Enter agrega).
- **Forma de pago** (una por factura): **Contado** (monto recibido + vuelto) · **Tarjeta** débito/crédito, marca, **últimos 4** (nunca el número completo; campo extra rechazado) · **Cuenta corriente** solo cliente registrado y habilitado, **respeta límite de crédito**.
- **Confirmación atómica** (`POST /api/facturas`): re-verifica stock, asigna número correlativo **sin huecos**, descuenta existencias, registra débito, **todo en una transacción**. Precios/totales **calculados por el servidor**. `0001-00000001`.
- **Comprobante** (`/ventas/[id]`): imprimible, datos del comercio, número, fecha/hora, vendedor, comprador, detalle, total, forma de pago.
- **Listado** (`/ventas`): filtros fecha/cliente/forma/estado/vendedor, búsqueda por número, paginado, `totalEmitido`.
- **Anulación** (`POST /api/facturas/{id}/anulacion`, **solo admin**, motivo obligatorio, confirmación irreversible): reingresa stock + crédito; factura queda **Anulada**; nunca se borra. `409 FACTURA_ANULADA`.

### Productos y existencias (RF-P1..P7)
Catálogo paginado, búsqueda, filtro categoría, **marca bajo mínimo**. Código único; categoría; precio; stock mínimo; **existencia NO se edita a mano** (stock inicial = ingreso; `existencia` rechazado en POST/PATCH); **baja lógica**. **Ingreso/egreso manual** (admin, motivo obligatorio; egreso no deja negativo). **Movimientos**: fecha, tipo, cantidad, existencia resultante, usuario, referencia a factura. **Categorías** ABM. La existencia **solo cambia en `moverStock()`** con `UPDATE ... WHERE existencia >= ?`; **suma de movimientos == existencia**.

### Clientes y cuenta corriente (RF-C1..C7)
Listado + búsqueda (nombre/documento **sin importar puntos ni guiones**) + saldo. DNI/CUIT único; datos; **cuenta corriente habilitada**; **límite de crédito** opcional; **baja lógica**; `422 SALDO_PENDIENTE`. Ficha + últimas facturas. **Cuenta corriente** cronológica con saldo acumulado + `saldoAnterior`. **Registrar pago** (efectivo/transferencia/tarjeta débito, observación; **recibo numerado imprimible** `R 0001-00000001`; **no supera deuda**; transacción). **Saldos** con total adeudado. **Saldo = débitos − créditos** (fuente única `movimientos_cuenta`). **Consumidor final no compra en cuenta corriente**.

### Usuarios y acceso (RF-U1..U5)
Login email+contraseña; logout; **bcrypt**; cookie `httpOnly` `SameSite=Lax`. **Toda página y operación exige sesión** salvo `/api/auth/login`. **Primer admin** creado por el seed. Admin **alta/edición/desactivación/rol**; `409 EMAIL_DUPLICADO`; `422 OPERACION_SOBRE_SI_MISMO`; **restablecer contraseña** (temporal mostrada una vez); cada usuario **cambia su contraseña** (`/perfil`, `PUT /api/auth/password`); usuario desactivado no entra. Secretos en **variables de entorno**, nunca en el repo.

### Inicio / Tablero (RF-T1..T3, `GET /api/tablero`)
Ventas día + mes (cantidad/importe/ticket), total adeudado + clientes con saldo, productos bajo mínimo; **ventas diarias 30 días** (30 puntos, `0` sin ventas), **ventas del mes por forma de pago**, **5 más vendidos**; **Chart.js** (`react-chartjs-2`); día/mes en **hora de Argentina**; solo facturas emitidas.

### Reglas de negocio (sección 6)
1. Existencia nunca negativa; condición atómica; concurrencia (dos ventas de la última unidad -> solo una confirma). 2. Todo cambio de stock deja movimiento en la misma transacción. 3. Precio congelado; descripción copiada. 4. Numeración correlativa sin huecos; recibos propios; número al confirmar. 5. Factura confirmada no se modifica; solo se anula. 6. Consumidor final no compra en cuenta. 7. Saldo = débitos − créditos; límite de crédito. 8. Pago no supera deuda. 9. Tarjeta solo tipo/marca/últimos4. 10. Centavos enteros. 11. Trazabilidad usuario + fecha/hora. 12. Bajas lógicas.

### Modelo de datos (sección 7)
9 tablas: `usuarios`, `categorias`, `productos`, `movimientos_stock`, `clientes`, `facturas`, `factura_items`, `pagos`, `movimientos_cuenta`. `id` + `created_at`. Importes en centavos. Ver `lib/db/schema.ts` + migraciones `drizzle/`.

---

## Arquitectura (sección 10)

Una regla, un lugar:

- **Acceso a datos** `lib/db/` (esquema, migraciones, conexión). Sin reglas de negocio.
- **Servicios** `lib/services/` (un módulo por dominio: `auth`, `usuarios`, `categorias`, `productos`, `stock`, `clientes`, `pagos`, `facturas`, `tablero`, `movimientosStock`). Cada función recibe **usuario autenticado + datos sin validar**, orden fijo: **valida (Zod) -> verifica permiso -> aplica reglas -> devuelve**. **Toda operación multi-tabla en una transacción**. Invariantes críticos por **una sola función**: `moverStock()`. Valores derivados con **una fuente de verdad**: saldo desde `movimientos_cuenta`. Cada función comenta el requerimiento/regla.
- **Adaptadores** (`app/api/**/route.ts` + `app/actions.ts`): finos. Route Handler común `apiRoute()` exige sesión, resuelve params, lee JSON, **convierte todo error al formato estándar**; Server Actions común `action()` devuelve `{ok,data}`|`{ok:false,error}`. **No repiten validación ni reglas.** Rutas y acciones llaman a **los mismos servicios**.
- **Interfaz** `app/(app)/**`, `components/`. Server Components leen vía servicios; **búsqueda/filtros/paginado en la URL**; componentes interactivos chicos; **mutaciones por Server Actions; búsqueda en vivo y confirmación de venta por API REST**; formatos en `lib/format.ts`; componentes reutilizables (`PageHeader`, `EmptyState`, `ErrorState`, `Loading`, `Paginador`, `EstadoBadge`, `MoneyField`); páginas sin etiquetas HTML sueltas; shadcn/ui + Tailwind.

**Errores** `ApiError(status, code, message, details)`, códigos de sección 11.8; error inesperado registrado, nunca con detalle al cliente. **Zod** esquemas compartidos `lib/schemas/`, edición **rechaza campos no previstos** (`existencia`, número completo de tarjeta). **Sesión**: tres barreras (proxy Next + chequeo por página + verificación por servicio).

---

## API REST (sección 11)

Bajo `/api`, JSON, **camelCase**, sesión cookie `httpOnly`. **401 sin sesión** (salvo `POST /api/auth/login`), **403** rol. **Importes enteros centavos**. **Fechas ISO 8601 UTC**; filtros `AAAA-MM-DD` en hora Argentina. **IDs enteros**. **Bajas lógicas** (`PATCH activo:false`); **sin DELETE**. **Paginación** `page`/`pageSize` (def 20, máx 100) -> `{data,page,pageSize,total}`. **Errores** `{error:{code,message,details?}}`.

**31 rutas:**

`POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` · `PUT /api/auth/password` ·
`GET/POST /api/usuarios` · `PATCH /api/usuarios/{id}` · `POST /api/usuarios/{id}/reset-password` ·
`GET/POST /api/categorias` · `PATCH /api/categorias/{id}` ·
`GET/POST /api/productos` · `GET/PATCH /api/productos/{id}` · `GET/POST /api/productos/{id}/movimientos` · `GET /api/movimientos-stock` ·
`GET/POST /api/clientes` · `GET/PATCH /api/clientes/{id}` · `GET /api/clientes/{id}/cuenta` · `POST /api/clientes/{id}/pagos` · `GET /api/pagos/{id}` ·
`GET/POST /api/facturas` · `GET /api/facturas/{id}` · `GET /api/facturas/proximo-numero` · `POST /api/facturas/{id}/anulacion` ·
`GET /api/tablero`.

**POST /api/facturas** cuerpo `{clienteId, items:[{productoId,cantidad}], pago}`, `pago.forma` `contado`|`tarjeta`|`cuenta_corriente`. Sin precios. Servidor: valida, verifica, **1 transacción**. Errores `409 STOCK_INSUFICIENTE`, `422 PRODUCTO_INACTIVO`, `422 CUENTA_CORRIENTE_NO_HABILITADA`, `422 LIMITE_CREDITO_EXCEDIDO`, `422 MONTO_INSUFICIENTE`. Códigos completos sección 11.8.

---

## Puesta en marcha local

```bash
pnpm install
cp .env.example .env
pnpm run db:migrate
pnpm run db:seed
pnpm run dev
```

Sin pasos manuales. Abrir http://localhost:3000.

**Datos de prueba** (sección 8, 10.7): seed crea **2 usuarios** (uno por rol), **5 categorías**, **30 productos**, **10 clientes**, **50 facturas** en los últimos 30 días y **pagos**, **con los mismos servicios** que usa la app (stock/saldos/números consistentes).

### Usuarios de prueba
| Rol | Email | Contraseña |
| --- | --- | --- |
| Administrador | `admin@ferreteria.test` | `admin1234` |
| Vendedor | `vendedor@ferreteria.test` | `vendedor1234` |

### Variables de entorno (`.env.example`)
`DATABASE_URL` (`file:local.db` / `libsql://...` Turso), `DATABASE_AUTH_TOKEN`, `SESSION_SECRET`, `PUNTO_VENTA`, `COMERCIO_*`. Ningún secreto en el repo.

### Scripts
`db:generate`, `db:migrate`, `db:seed`, `db:reset`, `db:studio`, `dev`, `build`, `start`, `lint`.

---

## Publicación (Vercel + Turso)
1. **Turso**: crear DB libSQL; obtener `DATABASE_URL=libsql://...` y `DATABASE_AUTH_TOKEN`; correr `pnpm run db:migrate` + `pnpm run db:seed` contra ella.
2. **Vercel**: importar el repo; framework Next.js; variables de entorno (`DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `SESSION_SECRET`, `PUNTO_VENTA`, `COMERCIO_*`); deploy. SQLite local en dev; **libSQL remota en prod**.

---

## Requisitos técnicos (sección 9)
TypeScript · Next.js App Router · API REST Route Handlers · Tailwind · shadcn/ui · **Chart.js + react-chartjs-2** · SQLite dev / **Turso** prod · **Drizzle ORM + drizzle-kit migraciones** · Zod · sesión propia firmada · Vercel · Git/GitHub · **pnpm**.

## Estructura
```
app/(app)/**        páginas (Server Components) + layout panel lateral
app/login           única página pública
app/api/**          31 Route Handlers (finos)
app/actions.ts      Server Actions (finos)
lib/services/**     reglas de negocio (un módulo por dominio)   <-- aquí vive cada regla
lib/services/stock  moverStock()                                 <-- única función que cambia existencia
lib/db/**           esquema Drizzle + conexión
lib/schemas/**      esquemas Zod compartidos
lib/format.ts       moneda/fecha/numeración (único módulo)
lib/http.ts         apiRoute() + errores estándar
lib/server-action.ts action()
lib/api-error.ts    ApiError
lib/auth.ts         sesión + requireRole (server-side)
lib/session.ts      cookie firmada
proxy.ts            barrera 1 (proxy Next)
scripts/seed.ts     datos iniciales con los mismos servicios
drizzle/            migraciones
```

## Integrantes
Equipo P2-OC-Neo. Cada integrante puede explicar y modificar cualquier parte (ver sección 10.8).


---

## Publicado
- **Repositorio GitHub:** https://github.com/AlejandroDiBattista/p2-oc-neo
- **App en Vercel:** https://p2-oc-2uyhr91v0-alejandrodibattistas-projects.vercel.app

**Conectar Turso (producción):** la app en Vercel queda publicada; para una base de datos alojada con datos de prueba:
1. Aceptar los términos de **Turso Cloud** en el marketplace de Vercel (o `turso auth login`) y crear la DB libSQL.
2. Definir en Vercel `DATABASE_URL=libsql://...` + `DATABASE_AUTH_TOKEN=...` + `SESSION_SECRET`.
3. `pnpm run db:migrate && pnpm run db:seed` contra esa `DATABASE_URL`.
4. Redeploy. En local sin Turso se usa **SQLite** (`file:local.db`).


---

## Exposición como MCP (Model Context Protocol)
Además de la **API REST**, toda la funcionalidad se expone como un **servidor MCP** (stdio), **otro adaptador fino** que llama a los **mismos servicios** (sección 10: las reglas viven en `lib/services`, no en el transporte).

```bash
pnpm run mcp        # tsx mcp-server.ts  (stdio)
```

- **26 tools** (productos, categorías, stock/movimientos, clientes, cuenta corriente, pagos, facturas, anulación, tablero, usuarios) que mapean 1:1 a los servicios.
- Cada tool reenvía `data` **sin validar**; el servicio valida con **Zod**, verifica **permiso por rol** y devuelve `{error:{code,message,details}}` (`isError:true`) con los **mismos códigos** §11.8.
- **Usuario**: se resuelve contra la DB en cada llamada; `MCP_USER_EMAIL` (def. `admin@ferreteria.test`); usuario inactivo -> `401`. Las tools marcadas `(admin)` exigen rol `admin`.
- **Seguridad**: el transporte stdio es un proceso local de confianza; si se expone por red, agregar autenticación en el transporte MCP. **No se duplican reglas**.

Conexión típica (cliente MCP):
```json
{ "mcpServers": { "gestion-comercial": { "command": "pnpm", "args": ["run", "mcp"], "env": { "DATABASE_URL": "file:local.db", "MCP_USER_EMAIL": "admin@ferreteria.test" } } } }
```


---

## Chat integrado (AI SDK + MCP)
Página **`/chat`** (rol ambos, en el panel). Chat con **Vercel AI SDK** (`ai`, `@ai-sdk/openai`, `@ai-sdk/react`, `@ai-sdk/mcp`).

- **`app/api/chat/route.ts`** (Route Handler, streaming `text/event-stream`): exige sesión; crea un **cliente MCP** (`createMCPClient` + `StdioMCPTransport` de `@ai-sdk/mcp/mcp-stdio`) que **spawnea nuestro `mcp-server.ts`** (`pnpm run mcp`); obtiene `mcp.tools()`; **`streamText({ model, tools, stopWhen: stepCountIs(10) })`**; `result.toUIMessageStreamResponse()`. **No reimplementa nada**: el chat realiza **todas las funciones del sistema vía MCP** (las 27 tools = los mismos servicios).
- **Usuario**: el MCP child recibe `MCP_USER_EMAIL = <usuario conectado>`; resuelve contra DB; verifica rol/permisos igual que la API. **No hay reglas en el chat.**
- **Modelo**: `@ai-sdk/openai`, `openai(process.env.CHAT_MODEL ?? "gpt-6.2-sol")`. Secreto en env `OPENAI_API_KEY` (nunca en repo). `CHAT_MODEL` opcional.
- **Entidades ricas**: `message.parts`; `isToolUIPart`; se renderiza **representación enriquecida** (shadcn + `money`/fecha AR) por entidad: `ProductoCard`, `ClienteCard`, `FacturaCard`, `PagoCard`, `MovimientoStockCard`, `CategoriaCard`, `UsuarioCard`, `TableroCard`, cuenta corriente. El **output MCP se desempaqueta** (`unwrapMcp` de `{content:[{type:"text",text:JSON}]}`).
- **Sincronización con la interfaz**: **`lib/entity-store.ts`** (`useSyncExternalStore`, `upsertEntity`, `entity-updated`); `syncFromTool()` registra entidades; tras **mutaciones** `router.refresh()` revalida los Server Components; `SyncedEntity` re-fetch REST + escucha `entity-updated`; **misma fuente de verdad** (servicios/DB), mismos DTOs. (chat→app verificado; app→chat vía evento + re-fetch.)
- Errores de tool `output-error` se muestran; acciones irreversibles requieren confirmación.


## API key del chat
El chat (`/chat`) necesita un modelo. **No se ingresa en la UI ni en el repo.** Definí `OPENAI_API_KEY` como **variable de entorno**:

- **Local:** en `.env` (gitignored) o en el shell: `OPENAI_API_KEY=sk-... pnpm run dev`. Hay una plantilla en `.env.example`. `CHAT_MODEL` opcional (def. `gpt-6.2-sol`).
- **Vercel:** Project → **Settings → Environment Variables** → `OPENAI_API_KEY` (+ `CHAT_MODEL`) → redeploy.
- Alternativa Vercel: **AI Gateway** (`AI_GATEWAY_API_KEY`); AI SDK usa provider/modelo por string. Cambiar provider = otra env + `openai(...)`→`gateway(...)`/`@ai-sdk/*`.
