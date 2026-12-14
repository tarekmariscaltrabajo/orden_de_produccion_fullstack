# Órdenes de producción

App web para pasar de papel a digital la orden de producción de la planta de IEMSA (formato FO-LO-002). Registra los rollos de acero, las órdenes y lo que se produce en cada prensa, para tener trazabilidad del acero al producto terminado. Un solo servidor de **Node.js** entrega la API y la pantalla de **React** desde el mismo puerto, guarda los datos en **PostgreSQL** y correrá con **PM2** en una PC de la planta.

Este README es interno: es para quien mantenga la app. Describe cómo está hecha, cómo se desarrolla y cómo se montará en producción.

## Estado

El servidor arranca, se conecta a la base y entrega el cliente; el cliente tiene el menú lateral y un Inicio con las prensas que están corriendo, los pendientes y lo último que pasó. Ya están **Aceros** (rollos: lista, registro, detalle y edición) y los **Catálogos** de materiales, números de parte, troqueles y prensas, cada uno con su API y sus pantallas. Las **órdenes de producción** ya se crean, se capturan por hora y se cierran, y el **producto terminado** lleva la existencia de cada número de parte con sus entradas, salidas y ajustes. Cada persona entra con su usuario, y la app guarda quién hizo cada cosa.

## Qué hace

- **Catálogo de materiales:** los tipos de acero (por ejemplo `AC-CMAL3004LR`) que se eligen al registrar un rollo. Cada material tiene código, descripción opcional y si está activo.
- **El código no se repite:** se guarda sin espacios a los lados y en mayúsculas, así que `ac-cmal3004lr` y `AC-CMAL3004LR` son el mismo.
- **Caracteres del código:** el código de un material o de un número de parte y el nombre de un troquel aceptan letras de la A a la Z, números, espacio y `_ . - /`, con al menos una letra o un número; no aceptan acentos, Ñ, emoji ni caracteres invisibles. Dos o más espacios seguidos se guardan como uno, así que `4001800_00037  28001277` queda `4001800_00037 28001277` (`server/src/validators/code.ts`).
- **Un material no se borra, se desactiva.** La lista muestra solo los activos, a menos que se marque **Mostrar inactivos**.
- **Búsqueda:** el campo arriba de la lista busca en el código y la descripción, sin distinguir mayúsculas, mientras se escribe. Se combina con **Mostrar inactivos**, y cada búsqueda nueva empieza en la página 1.
- **Un material con rollos no cambia de código**, para que la trazabilidad de esos rollos no cambie. Su descripción y si está activo sí se pueden cambiar.
- **Rollos de acero:** se registran con los datos de la etiqueta: folio, material, factura, número de rollo, peso, ancho, espesor y avance, y observaciones opcionales (daños, etiqueta ilegible, ubicación). El folio se captura a mano mientras se use el sistema anterior, y no se repite.
- **El servidor calcula el gross weight:** ancho × espesor × avance × 7.85e-6 kg/mm³, guardado con 10 decimales. Con la etiqueta 9054 (475 × 1.75 × 260 mm) da 1.6965812500 kg. Los golpes son el peso entre el gross weight, redondeado hacia abajo.
- **El avance de un rollo nunca cambia.** Los demás datos de la etiqueta se pueden corregir, y el gross weight se vuelve a calcular.
- **Scrap de 2 % por rollo**, ajustable. Incluye puntas y colas.
- **Un rollo no se borra, se da de baja con motivo**, y se puede reactivar. No se puede dar de baja uno en proceso o consumido.
- **Pantallas de rollos:** la lista filtra por folio, factura o número de rollo, material, estado y fechas de registro. El registro y la edición muestran el gross weight y los golpes mientras se escribe, y aceptan punto o coma decimal en las medidas; en el peso la coma separa los miles (`1,250`), como al cerrar una orden. Un material nuevo se da de alta desde el registro con un diálogo, sin perder lo capturado.
- **Alta en la misma pantalla de la lista:** el formulario de la derecha guarda el material, muestra un aviso y queda vacío para el siguiente. Si hay un error, lo dice debajo del campo y conserva lo que se escribió.

## Cómo funciona

```
Navegador (cualquier PC de la subred)
  http://<IP de la PC>:4729/            ->  index.html y el JavaScript
  http://<IP de la PC>:4729/api/...     ->  los datos en JSON
        |
        v
orden-de-produccion  (PM2, Express, puerto 4729)
  /api/...          ->  routers de la API
  /api/otra-cosa    ->  404 en JSON
  /docs             ->  Swagger, solo fuera de producción
  archivos          ->  client/dist (express.static)
  cualquier otra    ->  client/dist/index.html (React Router decide la pantalla)
        |
        v
PostgreSQL  (localhost:5432, no se abre a la red)
```

- La pantalla y la API comparten origen (protocolo, host y puerto), así que el navegador no aplica CORS.
- El cliente se compila con `VITE_API_URL` vacío y pide `/api/...` sin host. El navegador completa la dirección con la de la página, así que el mismo build funciona con `localhost`, con la IP o con cualquier otro nombre.
- El servidor solo entrega el cliente si existe la variable `CLIENT_DIST`. Sin ella, es solo la API: así corren los tests y la CI.

### Puertos

| Puerto | Qué                                    |
| ------ | -------------------------------------- |
| `4721` | Servidor de desarrollo (`npm run dev`) |
| `5721` | Vite, el cliente en desarrollo         |
| `4729` | Producción                             |

Son poco comunes a propósito, para no chocar con otras apps en la misma PC.

### Rutas de la API

| Método   | Ruta                                     | Qué hace                                                                                                                                                                                                                                                             | Éxito |
| -------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `GET`    | `/api/materials`                         | Lista los materiales activos por código, con `page`, `limit`, `includeInactive` y `search`                                                                                                                                                                           | `200` |
| `GET`    | `/api/materials/:id`                     | Un material, aunque esté inactivo                                                                                                                                                                                                                                    | `200` |
| `POST`   | `/api/materials`                         | Crea un material con `code`, y opcionalmente `description` e `isActive`                                                                                                                                                                                              | `201` |
| `PUT`    | `/api/materials/:id`                     | Cambia `code`, `description` e `isActive`; `isActive` es obligatorio. El código no cambia si el material tiene rollos                                                                                                                                                | `200` |
| `GET`    | `/api/coils`                             | Lista los rollos del folio más nuevo al más viejo, con su material, `page`, `limit`, `status`, `materialId`, `search` (folio, factura o número de rollo), `registeredFrom` y `registeredTo`                                                                          | `200` |
| `GET`    | `/api/coils/:id`                         | Un rollo, también inactivo, con lo mismo que la lista y además sus consumos, su siguiente orden y su bitácora                                                                                                                                                        | `200` |
| `POST`   | `/api/coils`                             | Registra un rollo; siempre nace `available`                                                                                                                                                                                                                          | `201` |
| `PUT`    | `/api/coils/:id`                         | Corrige los datos de la etiqueta; el avance no se acepta. Con órdenes, solo factura, número de rollo y notas (`409`)                                                                                                                                                 | `200` |
| `PATCH`  | `/api/coils/:id/deactivate`              | Da de baja el rollo con `reason`                                                                                                                                                                                                                                     | `200` |
| `PATCH`  | `/api/coils/:id/reactivate`              | Regresa un rollo inactivo a `partial` si una orden cerrada lo usó, o a `available`                                                                                                                                                                                   | `200` |
| `GET`    | `/api/part-numbers`                      | Lista los números de parte activos por código, con `page`, `limit`, `includeInactive` y `search` (código, nombre o nombre del troquel); cada uno con su troquel                                                                                                      | `200` |
| `GET`    | `/api/part-numbers/:id`                  | Un número de parte, aunque esté inactivo                                                                                                                                                                                                                             | `200` |
| `POST`   | `/api/part-numbers`                      | Crea un número de parte con `code` y `name`, y opcionalmente `notes`, `isActive`, y `dieId` con `position`                                                                                                                                                           | `201` |
| `PUT`    | `/api/part-numbers/:id`                  | Cambia `code`, `name`, `notes`, `dieId`, `position` e `isActive`; `isActive` es obligatorio                                                                                                                                                                          | `200` |
| `GET`    | `/api/dies`                              | Lista los troqueles activos por nombre, con `page`, `limit`, `includeInactive` y `search` (nombre o código de uno de sus números de parte); cada uno con sus números de parte y sus prensas                                                                          | `200` |
| `GET`    | `/api/dies/:id`                          | Un troquel con sus números de parte y sus prensas, aunque esté inactivo                                                                                                                                                                                              | `200` |
| `POST`   | `/api/dies`                              | Crea un troquel con `name`, `kind` y `piecesPerStroke`, y opcionalmente `speedGpm`, `notes`, `isActive` y `pressIds`                                                                                                                                                 | `201` |
| `PUT`    | `/api/dies/:id`                          | Cambia todos sus datos; `isActive` es obligatorio. El tipo y las piezas por golpe no cambian si el troquel tiene números de parte (`409`). Sin `pressIds` se quedan sus prensas                                                                                      | `200` |
| `GET`    | `/api/presses`                           | Todas las prensas activas por número, sin páginas, con `includeInactive`; cada una con `dieCount`                                                                                                                                                                    | `200` |
| `GET`    | `/api/presses/:id`                       | Una prensa con sus troqueles, aunque esté inactiva                                                                                                                                                                                                                   | `200` |
| `POST`   | `/api/presses`                           | Crea una prensa con `number`, y opcionalmente `notes` e `isActive`                                                                                                                                                                                                   | `201` |
| `PUT`    | `/api/presses/:id`                       | Cambia `number`, `notes` e `isActive`; `isActive` es obligatorio. El número no cambia si la prensa tiene órdenes abiertas o cerradas (`409`)                                                                                                                         | `200` |
| `GET`    | `/api/orders`                            | Lista las órdenes del número más nuevo al más viejo, sin las dadas de baja salvo con `status=inactive`, con su rollo, troquel, prensa y números de parte, con `page`, `limit`, `status`, `search` (número, lote o folio del rollo), `pressId`, `dateFrom` y `dateTo` | `200` |
| `GET`    | `/api/orders/:id`                        | Una orden con su rollo, troquel, prensa y números de parte                                                                                                                                                                                                           | `200` |
| `GET`    | `/api/orders/coils`                      | Sugiere hasta 10 rollos que pueden ir en una orden nueva: `search` busca el inicio del folio o parte del código del material; con `dieId` deja fuera los que corrieron en otro troquel                                                                               | `200` |
| `GET`    | `/api/orders/coil/:folio`                | Si el rollo de ese folio puede ir en una orden nueva, con qué peso y subfolio, o por qué no; con `dieId` revisa también el troquel                                                                                                                                   | `200` |
| `POST`   | `/api/orders/preview`                    | Calcula la orden con `dieId`, `pressId`, `shift` y `coilFolio` sin guardarla: lote, subfolio, golpes y piezas meta                                                                                                                                                   | `200` |
| `POST`   | `/api/orders`                            | Crea la orden con `number` y lo mismo que la vista previa, y pone el rollo `in_process`                                                                                                                                                                              | `201` |
| `PATCH`  | `/api/orders/:id/close`                  | Cierra una orden abierta con al menos una hora: `tipsAndTailsKg` (opcional), `steelFinished` y, si no terminó el acero, `leftoverKg`                                                                                                                                 | `200` |
| `PATCH`  | `/api/orders/:id/deactivate`             | Da de baja una orden abierta con `reason` y regresa el rollo a como estaba                                                                                                                                                                                           | `200` |
| `POST`   | `/api/orders/:id/hours`                  | Captura una hora del reloj de una orden abierta: `hour`, `shift` y las piezas y el scrap de cada número de parte                                                                                                                                                     | `201` |
| `PUT`    | `/api/orders/:id/hours/:hourId`          | Corrige esa hora, todo junto                                                                                                                                                                                                                                         | `200` |
| `DELETE` | `/api/orders/:id/hours/:hourId`          | Quita esa hora                                                                                                                                                                                                                                                       | `204` |
| `GET`    | `/api/finished-products`                 | Lista los números de parte con su existencia de PT, lo que traen sus órdenes abiertas y su último movimiento; `search`, `stock` (`with`/`without`) e `includeInactive`                                                                                               | `200` |
| `GET`    | `/api/finished-products/:id`             | La existencia de un número de parte, sus totales, sus órdenes abiertas y sus movimientos con la existencia que dejó cada uno                                                                                                                                         | `200` |
| `POST`   | `/api/finished-products/:id/exits`       | Registra una salida: `quantity`, `day` y `reference`; no más de la existencia (`409`)                                                                                                                                                                                | `201` |
| `POST`   | `/api/finished-products/:id/adjustments` | Registra un ajuste: `quantity` (+ o −), `day` y `reason`; no deja la existencia abajo de 0 (`409`)                                                                                                                                                                   | `201` |
| `GET`    | `/api/home`                              | Lo que muestra el Inicio: las órdenes abiertas por prensa con las piezas de cada lado contra su meta y si sus horas van atrasadas, los pendientes y lo último que pasó                                                                                               | `200` |
| `POST`   | `/api/auth/login`                        | Entra con `username` y `secret` (el PIN, o la contraseña de un administrador). La sesión va en una cookie                                                                                                                                                            | `200` |
| `POST`   | `/api/auth/logout`                       | Cierra la sesión de ese navegador                                                                                                                                                                                                                                    | `204` |
| `GET`    | `/api/auth/me`                           | Quién está dentro (`401` si nadie)                                                                                                                                                                                                                                   | `200` |
| `PUT`    | `/api/auth/secret`                       | Cambia el PIN o la contraseña temporal por la propia                                                                                                                                                                                                                 | `200` |
| `GET`    | `/api/users`                             | Lista los usuarios activos por nombre, con `page`, `limit`, `includeInactive`, `search`, `sort` y `direction`. Esta y las que siguen son solo para administradores                                                                                                   | `200` |
| `GET`    | `/api/users/:id`                         | Un usuario, aunque esté inactivo                                                                                                                                                                                                                                     | `200` |
| `POST`   | `/api/users`                             | Crea un usuario con `username`, `name` y `roleId`; responde su PIN temporal en `temporarySecret`, una sola vez                                                                                                                                                       | `201` |
| `PUT`    | `/api/users/:id`                         | Cambia `username`, `name`, `roleId` e `isActive`. Siempre queda un administrador activo (`409`)                                                                                                                                                                      | `200` |
| `PATCH`  | `/api/users/:id/reset-secret`            | Da un PIN o una contraseña temporal nueva y cierra las sesiones del usuario                                                                                                                                                                                          | `200` |
| `GET`    | `/api/roles`                             | Los roles activos, con sus permisos y cuántos usuarios activos tiene cada uno; con `includeInactive=true`, todos. Esta y las que siguen son solo para administradores                                                                                                | `200` |
| `GET`    | `/api/roles/:id`                         | Un rol, aunque esté inactivo                                                                                                                                                                                                                                         | `200` |
| `POST`   | `/api/roles`                             | Crea un rol con `name` y `permissions`                                                                                                                                                                                                                               | `201` |
| `PUT`    | `/api/roles/:id`                         | Cambia `name`, `permissions` e `isActive`. El del administrador no se edita, y uno con usuarios activos no se desactiva (`409`)                                                                                                                                      | `200` |
| `GET`    | `/api/change-log`                        | Lo que cambió cada persona, de lo más nuevo a lo más viejo, con páginas. Filtra con `search` (número de orden, folio, código o nombre), `userId`, `entity` (`order`, `coil`…) y `dateFrom` / `dateTo`. Solo para administradores                                     | `200` |

`GET /api/home` junta lo que necesita el Inicio en una sola llamada (`server/src/handlers/home.ts`):

- **Órdenes abiertas**, por número de prensa: orden, subfolio, troquel, turno, las piezas buenas de cada lado contra su meta, cuántas horas tiene, la última en el día de la planta (que empieza a las 7:00) y cuándo se capturó una hora por última vez.
- **Atrasada** (`stale`): sin capturar una hora en más de 2 horas (`STALE_AFTER_HOURS`), contadas desde la última captura o, si no tiene horas, desde que se abrió la orden.
- **Pendientes:** las órdenes atrasadas, los troqueles activos a los que les falta un número de parte activo en alguna posición (no pueden entrar en una orden) y los números de parte activos sin troquel.
- **Lo último que pasó:** las 8 más recientes entre órdenes abiertas y cerradas, rollos registrados y horas capturadas. Una orden dada de baja no aparece.
- **Sin cifras de acero:** un rollo mal registrado daría un número que no es real.

Las respuestas correctas vienen en `{ data }`, y las listas agregan `{ meta: { page, limit, total, totalPages } }`, salvo la de prensas, que llega completa. Todos los errores vienen como `{ errors: [{ code, msg, path?, details? }] }`. El `code` es fijo y es por el que se guía el cliente; `msg` es el mismo error en inglés, para quien lee la respuesta, y su redacción puede cambiar. Todos los códigos están en `server/src/domain/errors.ts`; lo que rechaza un validador es `invalid_value`, salvo que tenga uno propio. Los estados son `400` para datos inválidos, `404` para lo que no existe, `409` para un código o folio repetido, o para un cambio que el estado no permite, y `500` sin detalles internos.

Una página después de la última responde con la última, y `meta.page` dice cuál fue; una lista vacía responde con la página 1. Así un enlace guardado sigue mostrando filas aunque la lista se haya achicado (`server/src/domain/pagination.ts`).

Las seis listas con páginas se ordenan por una de sus columnas con `sort` y `direction` (`asc`, el de omisión, o `desc`). Sin `sort` quedan en su orden de siempre, aunque llegue `direction`; una columna que la lista no tiene es `400`. Los vacíos van al final en los dos sentidos y los empates en el orden de siempre, y el texto no distingue mayúsculas. Ordena el servidor, así que el orden vale para todas las páginas. Las columnas, de `server/src/domain/sort.ts` y de cada handler:

- **Rollos:** `folio`, `material`, `invoice`, `coilNumber`, `weight`, `available` (en los dos sentidos, primero los que están en prensa y al final los dados de baja), `grossWeight`, `orders` y `status` (disponible, en proceso, parcial, consumido, dado de baja).
- **Órdenes:** `number`, `date`, `lot`, `coil` (por subfolio), `die`, `press` (prensa y luego turno), `goal` (las piezas meta de todos sus números de parte) y `status` (abierta, cerrada, dada de baja).
- **Producto terminado:** `code`, `die`, `stock`, `openPieces` y `lastMovement` (el día del último movimiento).
- **Materiales:** `code`, `description`, `coils` y `status`; **números de parte:** `code`, `name`, `die`, `stock` y `status`; **troqueles:** `name`, `type` (LR, C1, C2, C4) y `status`. En los catálogos, `status` pone primero los activos.

Un número de parte es la pieza terminada (PT). No guarda cantidad: la existencia de PT se calculará con las órdenes (inventario inicial + piezas buenas de las órdenes cerradas − salidas), igual que la materia prima sale de los rollos.

El nombre de un troquel termina con su tipo: `LR` saca una pieza izquierda y una derecha por golpe (dos números de parte), y `C` más un número saca esas piezas iguales al centro (un solo número de parte; `C2` saca 2). Por ahora solo se aceptan `C1`, `C2` y `C4`. La API guarda el tipo en `kind` (`LR` o `C`) y las piezas por golpe en `piecesPerStroke`: 1, 2 o 4, y en un `LR` siempre 1. Con números de parte, tipo y piezas por golpe quedan fijos juntos (un `C2` sigue siendo `C2`): en Editar se ven en gris con candado, y a un lado del formulario están sus números de parte, con enlace a cada uno. `speedGpm` son los golpes por minuto, opcional.

Cada número de parte sale de un solo troquel: lo dice su `dieId`, junto con `position` (`left`, `right` o `center`). Un `LR` acepta una pieza `left` y una `right`, y un `C` una sola `center`; la base no deja repetir un troquel con la misma posición (`409`). El troquel tiene que existir y estar activo, salvo que no cambie. Al editar, si no se mandan `dieId` ni `position` se queda el troquel que tenía; con los dos en `null` se le quita. Por ahora es opcional, porque los números de parte de antes no tienen troquel.

Las prensas se nombran por número: hoy de la 1 a la 9. `number` es único y va del 1 al 99, porque el lote de una orden lo lleva con 2 dígitos (la prensa 4 es `04`). Por eso su lista no tiene páginas ni búsqueda: nunca pasa de 99. Por ahora solo guarda `number`, `notes` e `isActive`.

Un troquel corre en una o varias prensas, y una prensa corre muchos troqueles: la tabla `die_presses` guarda cada pareja una vez. Se eligen con `pressIds` al crear o editar el troquel. Cada prensa tiene que existir y estar activa; una con la que el troquel ya corre se puede quedar aunque se haya desactivado. Al editar, sin `pressIds` el troquel se queda con sus prensas, y con `[]` se le quitan todas. Por ahora son opcionales, porque los troqueles de antes no tienen prensas. `dieCount` cuenta los troqueles activos de cada prensa, y el detalle de una prensa trae todos sus troqueles por nombre, también los inactivos.

Los estados de un rollo son `available`, `in_process`, `partial`, `consumed` e `inactive`. La API de rollos cambia entre `available` e `inactive`; las órdenes ponen los demás, en la misma transacción que crea, cierra o da de baja cada orden.

Una orden de producción es el papel FO-LO-002: usa un solo rollo, un troquel y una prensa. `number` es el número del papel, tecleado y único, mientras conviven papel y app. Nace `open` y pasa a `closed` al cerrarse; una creada por error no se borra: se da de baja (`inactive`) con motivo, y solo si está abierta. Al crearla, el servidor calcula y guarda:

- **Fecha y lote:** `orderDate` es el día de la planta en que se crea. `lot` = día juliano a 3 dígitos + prensa a 2 dígitos + turno + folio del rollo: `3360719172`.
- **Subfolio:** `coilSequence` es 0 en la primera orden del rollo, luego 1, 2…; `subfolio` lo junta con el folio: `9172.0`. Una orden dada de baja se queda con su subfolio y la siguiente toma el que sigue.
- **Peso y golpes:** `startWeightKg` es el peso del rollo en su primera orden; las siguientes arrancan con el sobrante que pesó la anterior al cerrarse. `strokes` = peso ÷ gross weight, hacia abajo, en enteros para no perder un golpe por redondeo.
- **Copias del rollo:** `grossWeightKg` y `scrapPercent` se copian a la orden, igual que la posición y las piezas por golpe de cada número de parte, para que un cambio posterior no la altere.
- **Piezas meta:** una fila de `production_order_parts` por número de parte del troquel: golpes × piezas por golpe × (100% − scrap), hacia abajo.

`shift` es 1 o 2: el turno 3 no se registra, su trabajo cuenta como del 2. El troquel tiene que estar activo y tener un número de parte activo en cada posición (`left` y `right` en un `LR`, `center` en un `C`), y la prensa tiene que estar activa y ser una de las del troquel. El rollo se busca por `coilFolio`, el folio de su etiqueta, porque troquel y material no están ligados: cualquier rollo disponible sirve en cualquier troquel. No puede ir en una orden un rollo `inactive`, `consumed` o con una orden abierta, ni uno que ya corrió en otro troquel, porque su avance es de ese troquel (`409`). Esos dos últimos errores traen `details`: la orden abierta (`orderId`, `orderNumber`) o el troquel (`dieId`, `dieName`). El rollo se bloquea mientras se crea la orden, así que dos órdenes no pueden tomarlo a la vez.

La captura por hora es la tabla del papel: una hora del reloj por renglón (`hour` de 0 a 23, 7 es de 07:00 a 08:00), con su turno y, por cada número de parte de la orden, `pieces` (las que salieron bien, que cuentan para la meta) y `scrapPieces`. Una orden no repite una hora (`409`); cualquier hora acepta cualquier turno, y una hora puede tener 0 piezas, por un paro. Cada hora trae todos los números de parte de la orden, una vez cada uno. Se captura, corrige o quita solo mientras la orden esté abierta. El detalle de una orden trae sus horas en el día de la planta, que empieza a las 7:00: de 07:00 a 06:00, para que una orden que sigue en la noche las tenga en el orden en que se trabajaron. La lista no las trae.

Una orden abierta con al menos una hora se cierra con `PATCH /api/orders/:id/close`, y ya no se reabre: sus horas quedan fijas. Se guardan las puntas y colas (`tipsAndTailsKg`, opcionales porque en el papel a veces quedan en blanco; si van, mayores que 0), si terminó el acero (`steelFinished`) y la hora del cierre (`closedAt`). Si terminó, el rollo pasa a `consumed` y no lleva sobrante. Si no, se pesa el sobrante (`leftoverKg`), el rollo pasa a `partial` y su siguiente orden arranca con ese peso. Las puntas y colas, el sobrante y los dos juntos pesan menos que el peso de inicio (`400`). Cerrar, dar de baja y capturar, corregir o quitar horas bloquean la orden y vuelven a revisar su estado dentro de su transacción, así que dos de ellas no se cruzan: un cierre y una baja a la vez dejan solo una, y una hora no entra después del cierre. El detalle de una orden trae `strokesUsed`, los golpes que usaron sus horas (por número de parte, piezas + scrap entre sus piezas por golpe, hacia arriba; el que necesitó más), y `steelUsedKg` = golpes usados × gross weight, para comparar el sobrante pesado con el esperado.

La existencia de producto terminado (PT) de cada número de parte no se teclea: es la suma de sus movimientos en `finished_product_movements`. Al cerrar una orden entran las piezas buenas de cada número de parte, una vez por orden, en el día de la planta en que cerró; una orden abierta todavía no cuenta, pero la lista y el detalle dicen cuánto trae. Los ajustes (`quantity` + o −, con `reason`, como "Conteo inicial") sirven para la existencia que había antes de la app y para los conteos físicos; las salidas (`reference`: remisión o factura) no sacan más de lo que hay. El día de un ajuste o una salida no puede ser futuro. Un movimiento no se edita ni se borra: un error se corrige con un ajuste. El número de parte se bloquea mientras se registra un movimiento, así que dos salidas no toman las mismas piezas. La migración les dio sus entradas a las órdenes que ya estaban cerradas. El catálogo de números de parte trae `stockPieces`, y el código de un número de parte que ya está en una orden no cambia (`409`).

La lista de rollos trae, de cada uno, lo que dicen sus órdenes: `orderCount`, cuántas lo usaron (abiertas y cerradas; una dada de baja fue un error y no cuenta); `openOrder`, la que lo tiene en una prensa (`id`, `number` y `pressNumber`), o `null`; y `availableKg`, el acero que tiene para su siguiente orden: todo su peso mientras ninguna lo usó, el sobrante que pesó su última orden si es `partial`, 0 si es `consumed`, y `null` mientras una orden lo tiene en una prensa (su acero se sabe al cerrarla) o si está `inactive`.

Un rollo con órdenes abiertas o cerradas guarda su folio, material, peso, ancho, espesor y scrap: sus órdenes copiaron su peso y su gross weight, tomaron su scrap para la meta y su lote lleva el folio. `PUT /api/coils/:id` los acepta solo si llegan igual; si alguno cambia, responde `409` con un error por campo ("Cannot change once the coil has orders"). Factura, número de rollo y notas se siguen corrigiendo. Una orden dada de baja no usó acero, así que no bloquea. El rollo se bloquea mientras se edita, como cuando una orden lo toma. Al reactivarlo, vuelve a `partial` si una orden cerrada lo usó, y a `available` si no.

El detalle de un rollo trae, además:

- **`consumptions`:** cada orden por subfolio, con su prensa, lote, peso de inicio, golpes y acero usados (de sus horas), puntas y colas, sobrante y `differenceKg` = peso de inicio − acero usado − puntas y colas − sobrante, solo cerrada; si no se registraron puntas y colas, la diferencia las incluye. Una dada de baja trae su motivo y sus campos de acero en `null`.
- **`nextOrder`:** con qué arrancaría su siguiente orden (subfolio, peso, golpes) y, con el troquel de sus órdenes, las piezas meta de cada número de parte. `null` mientras una orden lo tiene en una prensa, o si está consumido o inactivo; antes de su primera orden no hay troquel ni piezas.
- **`log`:** su bitácora, armada de sus órdenes, de lo más nuevo a lo más viejo: cada orden creada, cerrada o dada de baja, con el estado en que dejó el rollo, y la baja del rollo. El registro va siempre al final.

Las medidas se mandan como números en el JSON, no como texto, y la API las regresa igual: PostgreSQL entrega los `numeric` como texto y el modelo los convierte. Los límites superiores (peso 50 000 kg, ancho 3000 mm, espesor 50 mm, avance 6000 mm) mantienen el gross weight dentro de su columna.

**Usuarios y sesiones.** Se entra con usuario y PIN de 4 números; un administrador, con contraseña de 8 caracteres o más (`server/src/domain/signIn.ts` y `credentials.ts`):

- **El usuario** se guarda en minúsculas y sin acentos, así que `María` y `maria` son el mismo. No se borra, se desactiva, y con eso sale de donde esté dentro.
- **El PIN temporal** lo da la app al crear el usuario o con `reset-secret`, y sale una sola vez. Al entrar con él hay que elegir el propio; no acepta uno repetido (`0000`) ni seguido (`1234`).
- **Si algo no coincide** responde `401` sin decir qué. Después de 5 intentos seguidos, ese usuario espera 5 minutos (`429`, con los segundos que faltan en `waitSeconds`), aunque ya ponga el bueno. Un PIN nuevo quita la espera.
- **La sesión** dura 12 horas y vive en la tabla `sessions`; el navegador solo guarda su clave en una cookie que las páginas no pueden leer. Entrar cierra la sesión que había en ese navegador.
- **En la base** no hay ningún PIN, contraseña ni clave de sesión: solo sus hashes. En la red de la planta viajan sin cifrar mientras la app corra con `http`.
- **El primer administrador** se crea con `npm run admin:create`, y con el mismo comando vuelve a entrar si olvidó su contraseña (ver [Scripts](#scripts)).

Toda la API pide entrar (`401`), y con un PIN temporal no deja hacer nada más que cambiarlo (`403`), salvo `/api/auth` (`requireUser`, en `server/src/middleware/auth.ts`). `/api/users`, `/api/roles` y `/api/change-log` son solo para administradores.

**Roles y permisos.** Consultar lo puede hacer cualquiera que entre. Para cambiar algo, el rol necesita el permiso de esa ruta (`requirePermission`, en `server/src/middleware/auth.ts`); sin él responde `403`. La lista está en `server/src/models/Role.model.ts`, y así empiezan los cinco roles:

| Permiso              | Qué deja hacer                                         | Operador | Inspector | Almacén | Líder |
| -------------------- | ------------------------------------------------------ | -------- | --------- | ------- | ----- |
| `capture_hours`      | Capturar, corregir y borrar horas                      | Sí       | Sí        | –       | Sí    |
| `manage_orders`      | Crear y cerrar órdenes                                 | –        | Sí        | –       | Sí    |
| `manage_coils`       | Registrar y editar rollos                              | –        | Sí        | Sí      | Sí    |
| `record_exits`       | Registrar salidas de producto terminado                | –        | Sí        | Sí      | Sí    |
| `authorize_material` | Autorizar un rollo de otro material                    | –        | –         | –       | Sí    |
| `deactivate`         | Dar de baja una orden o un rollo, y reactivar un rollo | –        | –         | –       | Sí    |
| `adjust_stock`       | Ajustar la existencia                                  | –        | –         | –       | Sí    |
| `manage_catalogs`    | Agregar y editar en los catálogos                      | –        | –         | –       | Sí    |

- **El administrador** puede todo y es el único que maneja usuarios y roles. Su rol no se edita, así nadie se puede dar más permisos.
- **Un cambio** cuenta desde la siguiente petición de cada persona con ese rol, sin volver a entrar. `/api/auth/me` dice qué puede hacer quien está dentro.
- **Un rol** no se borra, se desactiva, y solo cuando ningún usuario activo lo tiene. Uno inactivo no se le puede dar a nadie.
- **Una ruta nueva que cambie algo** se agrega a la tabla de `server/src/__tests__/role.test.ts` con su permiso; si falta, la prueba falla.

**Autorizar un rollo de otro material.** La orden pide el motivo en `otherMaterialReason`. Si quien la crea tiene `authorize_material`, la autoriza con solo crearla. Si no, alguien que sí lo tenga pone su usuario y PIN en `authorizerUsername` y `authorizerSecret`, sin cambiar de persona: la orden queda de quien la creó y la autorización, de quien la dio. Sus intentos fallidos cuentan junto con los de la entrada. Un PIN equivocado responde `400`, no `401`, porque quien crea la orden sigue dentro.

**Quién hizo qué.** Cada cambio agrega un renglón a `change_log` en la misma transacción (`server/src/domain/changeLog.ts`): quién, qué (`entity`, `entityId` y `label`, como el número de la orden), la acción y cada campo con su valor de antes y después, con códigos y nombres en vez de ids. Solo se agregan renglones, nunca se editan ni se borran. Guardar sin cambiar nada no cuenta. Lo que hace el comando del administrador (`npm run admin:create`) queda sin persona, y lo de antes de tener usuarios no tiene renglón. De ahí sale `people` en el detalle de una orden y de un rollo, y `by` en cada movimiento de producto terminado.

`registeredFrom` y `registeredTo` de los rollos, y `dateFrom` y `dateTo` de las órdenes, son días `YYYY-MM-DD` y los dos cuentan. En las órdenes se compara su `orderDate`, que ya es el día de la planta. Las fechas se guardan en UTC, pero el filtro usa el día de la planta (`America/Mexico_City`, en `server/src/config/plant.ts`): un rollo registrado a las 8 p.m. es de ese día, no del siguiente.

En el modelo `SteelCoil`, `createdAt` y `updatedAt` van declarados antes de las columnas que se agregaron después, como `notes`. Así quedan en el mismo orden que en la tabla, donde cada migración agrega su columna al final, y la comparación de la CI no falla.

### Pantallas

| Ruta                                     | Pantalla                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `/`                                      | Inicio: atajos, las prensas con orden abierta y su avance, los pendientes y lo último que pasó                        |
| `/entrar`                                | Entrar con usuario y PIN, o con contraseña si es administrador                                                        |
| `/entrar/elegir`                         | Elegir el PIN o la contraseña propia, al entrar con uno temporal                                                      |
| `/catalogos`                             | Lleva a `/catalogos/materiales`                                                                                       |
| `/catalogos/materiales`                  | Lista de materiales y alta de uno nuevo                                                                               |
| `/catalogos/materiales/:id/editar`       | Editar un material, y activarlo o desactivarlo                                                                        |
| `/catalogos/numeros-de-parte`            | Lista de números de parte y alta de uno nuevo                                                                         |
| `/catalogos/numeros-de-parte/:id/editar` | Editar un número de parte, y activarlo o desactivarlo                                                                 |
| `/catalogos/troqueles`                   | Lista de troqueles y alta de uno nuevo                                                                                |
| `/catalogos/troqueles/:id/editar`        | Editar un troquel, y activarlo o desactivarlo                                                                         |
| `/catalogos/prensas`                     | Prensas en cartas                                                                                                     |
| `/catalogos/prensas/nueva`               | Las mismas cartas, con el modal de nueva prensa                                                                       |
| `/catalogos/prensas/:id/editar`          | Las mismas cartas, con el modal para editar una prensa y ver sus troqueles; con órdenes, su número va con candado     |
| `/aceros`                                | Lleva a `/aceros/rollos`                                                                                              |
| `/aceros/rollos`                         | Lista de rollos con sus filtros                                                                                       |
| `/aceros/rollos/nuevo`                   | Registrar un rollo                                                                                                    |
| `/aceros/rollos/:id`                     | Detalle del rollo, darlo de baja o reactivarlo                                                                        |
| `/aceros/rollos/:id/editar`              | Corregir los datos de la etiqueta                                                                                     |
| `/ordenes`                               | Lista de órdenes con sus filtros; sin las dadas de baja, salvo en su filtro                                           |
| `/ordenes/nueva`                         | Crear una orden: troquel, prensa, turno y folio del rollo, con el lote, los golpes y las piezas meta antes de guardar |
| `/ordenes/:id`                           | Detalle de una orden: lote, datos, rollo y piezas meta; darla de baja con motivo si está abierta                      |
| `/producto-terminado`                    | Existencia de cada número de parte; registrar una salida o ajustar                                                    |
| `/producto-terminado/:id`                | Detalle de un número de parte: su existencia, de dónde vino y sus movimientos                                         |
| `/administracion`                        | Lleva a `/administracion/usuarios`                                                                                    |
| `/administracion/usuarios`               | Lista de usuarios y alta de uno nuevo, con su PIN temporal. Solo para administradores                                 |
| `/administracion/usuarios/:id/editar`    | Editar un usuario, ponerle un PIN nuevo, desactivarlo o activarlo                                                     |
| `/administracion/roles`                  | Qué puede hacer cada rol, en una tabla, con `?inactivos=1` para ver también los inactivos                             |
| `/administracion/roles/nuevo`            | El formulario de un rol nuevo, debajo de la tabla                                                                     |
| `/administracion/roles/:id`              | El mismo formulario para editar un rol, o desactivarlo si nadie activo lo tiene                                       |
| `/administracion/bitacora`               | Quién cambió qué y cuándo, con `?buscar=`, `?persona=`, `?que=`, `?desde=`, `?hasta=` y `?pagina=`                    |

Las listas de materiales y de números de parte aceptan `?pagina=2`, `?inactivos=1` y `?buscar=cmal` en la dirección, así que un filtro, una búsqueda o una página se pueden recargar o compartir. La de rollos acepta `?buscar=`, `?material=`, `?estado=` (`available`, `inactive`…), `?desde=` y `?hasta=` (`YYYY-MM-DD`) y `?pagina=`, y la de órdenes `?buscar=`, `?prensa=`, `?desde=`, `?hasta=`, `?estado=` (`open`, `closed`, `inactive`) y `?pagina=`. Un valor que no sirve se ignora en lugar de mostrar un error.

Las seis listas se ordenan tocando el título de una columna, con dos flechas que dicen hacia dónde. El 1er clic ordena según el dato (texto de la A a la Z, números de menor a mayor, fechas de la más reciente a la más vieja, y el estado en su orden), el 2do al revés y el 3ro regresa al orden de siempre. El subtítulo de la lista cambia para decir por qué columna está ordenada, con "Volver al orden de siempre"; tiene su propia línea, así que la tabla no se mueve y el título que se tocó queda bajo el cursor. El orden queda en la dirección como `?ordenar=meta&sentido=asc`, con el nombre de cada columna en español (`client/src/utils/sort.ts`): se conserva al filtrar, al buscar, al quitar los filtros y al pasar de página, y regresa a la página 1 al cambiarlo. No se recuerda al salir de la lista. Un título largo pasa a dos líneas en pantallas angostas en lugar de cortarse.

Abajo de cada lista dice qué filas muestra ("Mostrando 101–120 de 456 rollos"), cuántas por página (20, 50 o 100) y las páginas con número: siempre la primera, la última, la actual y sus vecinas, y unos puntos en lugar de las demás, así que ir al principio o al final es un clic. Las filas quedan en la dirección como `?filas=50`, junto con la página, los filtros y el orden; se conservan al filtrar, buscar u ordenar, y cambiarlas regresa a la página 1. No se recuerdan al salir de la lista. Una página que ya no existe lleva a la última y corrige la dirección. En pantallas angostas quedan las flechas con "Página 6 de 23".

El detalle de un rollo muestra su peso (recibido, disponible o "En prensa N", y el siguiente subfolio) con una barra de a dónde se fue el acero en sus órdenes cerradas; sus consumos, uno por orden, con las dadas de baja en gris y los totales de las cerradas; la meta de la siguiente orden con el troquel de sus órdenes (mientras una lo tiene en prensa, espera a su cierre; consumido o inactivo, no se muestra), y su bitácora.

Al editar un rollo con órdenes abiertas o cerradas, folio, material, peso, medidas y scrap se ven en gris con candado, de solo lectura: viajan con el formulario sin cambiar, y el material va en un campo oculto. Arriba, un aviso dice qué órdenes lo usan, con enlace, y por qué quedan fijos. Si una orden lo toma mientras el formulario está abierto, el servidor responde con un error por campo y la pantalla pide recargar.

En las listas de rollos, órdenes y producto terminado, un clic en cualquier parte de una fila abre su detalle; con Ctrl o con la rueda del mouse, en otra pestaña (`client/src/hooks/useRowLink.ts`). Los enlaces de la fila ("En prensa N") llevan a lo suyo, seleccionar texto no abre nada, y el folio, el número de orden o el código es el enlace que alcanza el teclado. En rollos, el lápiz al final abre Editar.

Los botones responden al cursor y al presionarlos, con las utilidades `btn-primary`, `btn-secondary`, `btn-danger`, `btn-option` y `btn-chip` de `client/src/index.css`: cambian de tono con el cursor encima y se oscurecen al presionarlos (los botones, además, se hunden un pixel). Uno deshabilitado, una opción ya elegida o bloqueada, y el chip elegido se quedan como están.

La lista de rollos muestra, además, el acero disponible para su siguiente orden ("En prensa N", con enlace a esa orden, mientras una lo tiene) y cuántas órdenes lo usaron ("2 · 1 abierta"). Desde 1024 px cabe el gross weight más grande, 7065.0000000000; más angosta, la tabla se desliza de lado.

El gross weight y los golpes del formulario de rollos son una vista previa con la misma fórmula del servidor; lo que se guarda lo calcula el servidor. Las fechas se muestran en la hora de la planta (`client/src/config.ts`).

En la nueva orden no se calcula nada en el navegador: el lote, el subfolio, los golpes y las piezas meta los da el servidor con `/api/orders/preview` cada vez que cambian el troquel, la prensa, el turno o el rollo. Al tocar el folio se abre una lista con hasta 10 rollos que puede usar la orden (`/api/orders/coils`), que se filtra mientras se teclea: por el inicio del folio o por parte del material. Se elige con clic, con el dedo, o con las flechas y Enter, y Esc la cierra. La tarjeta del rollo pregunta a `/api/orders/coil/:folio` 300 ms después de dejar de escribir, y espera a que se cierre la lista. El turno se propone con la hora de la planta, con el horario propuesto en `client/src/utils/shift.ts`. Al crear la orden se abre su detalle.

En el detalle de una orden abierta, "Capturar hora" abre un modal que propone la hora que acaba de pasar, si la orden no la tiene, y no ofrece las ya capturadas. El turno sigue a la hora hasta que se elige a mano. Las piezas y el scrap aceptan comas de miles (`1,250`); un doble clic en Guardar manda la hora una sola vez. El lápiz de cada renglón abre el mismo modal con sus números y "Borrar esta hora", que pide confirmar. Arriba de la tabla, cada número de parte tiene sus piezas contra la meta, lo que falta y su scrap; pasarse de la meta se permite. Cerrada o dada de baja, la tabla queda sin botones. En pantallas angostas la tabla se desliza de lado y la hora se queda fija.

"Dar de baja" es para una orden creada por error y pide el motivo. Si la orden ya tiene horas capturadas, el diálogo avisa en ámbar cuántas, sus piezas buenas y el acero que usaron: al darla de baja ese acero no se descuenta del rollo y esas piezas no entran a producto terminado, así que si la orden sí corrió conviene cerrarla. Es solo un aviso: no impide la baja.

"Cerrar orden" se habilita con al menos una hora y abre un modal con lo que se produjo (piezas y scrap por lado, golpes y acero usados), las puntas y colas, opcionales, y si terminó el acero. Si no terminó, se teclea el sobrante pesado y al lado sale el esperado: peso de inicio − acero usado − puntas y colas. Si difieren más de 3% del peso de inicio, o si se dice que terminó y se esperaba acero, avisa en ámbar sin impedir el cierre; también avisa si las horas usan más acero del que tenía la orden. Los pesos aceptan comas de miles y hasta 2 decimales. Una orden cerrada muestra la tarjeta Cierre: cuándo, puntas y colas, termina acero, sobrante contra esperado, acero usado y cómo quedó el rollo.

En **Producto terminado**, la lista muestra la existencia de cada número de parte, las piezas que esperan en órdenes abiertas (entran al cerrarlas) y su último movimiento. Filtra por código o nombre y por con o sin existencia, y acepta `?buscar=`, `?existencia=con|sin`, `?inactivos=1` y `?pagina=`. El detalle suma lo que entró por producción, lo que salió y los ajustes, y lista los movimientos de lo más nuevo a lo más viejo por fecha (en el mismo día, en el orden en que se registraron) con la existencia que dejó cada uno; los de producción llevan a su orden. "Registrar salida" pide cantidad, fecha y la remisión o factura, y no deja sacar más de lo que hay; "Ajustar existencia" acepta positivo o negativo (`−5`) con su motivo. Desde la lista se elige el número de parte, y para una salida solo salen los que tienen existencia. Antes de guardar dice cuántas piezas quedarán, y un doble clic lo registra una sola vez. Un movimiento no se edita ni se borra: un error se corrige con un ajuste. El catálogo de números de parte tiene la columna Existencia, con enlace a su detalle.

**Entrar** tiene teclas grandes para la tablet, y también funciona con teclado. Al cuarto número del PIN intenta entrar sola. Un error se dice en una línea ("Usuario o PIN incorrectos."), se queda el usuario y se borra el PIN. Después de 5 intentos, una cuenta regresiva dice cuánto falta; es solo de ese usuario, así que otra persona puede entrar en la misma tablet. Quien no está dentro llega ahí desde cualquier dirección y, al entrar, regresa a la que pidió (`?volver=`). Si la sesión se acaba a media captura, lo escrito se pierde.

Abajo del menú siempre se ve quién está dentro. "Cambiar de persona" lo saca en ese momento, y el siguiente entra a la misma pantalla. A las 7:30 y a las 15:30 la app pregunta "¿Quién sigue?", para que un turno no capture con el nombre del otro (`client/src/components/session/ShiftChangeDialog.tsx`): espera a quien está a media captura, hasta que guarde o pase 2 minutos sin tocar nada, y no le pregunta a quien entró en la media hora anterior. Entrar o salir en una pestaña cambia también las demás.

En **Usuarios**, nadie cambia su propio rol ni se desactiva, y el único administrador activo no se puede quitar. El PIN temporal se queda en pantalla hasta tocar "Listo".

En **Roles**, el nombre de un rol lo abre debajo de la tabla, con su columna marcada. Lo que un rol no puede hacer no sale en ninguna pantalla: sus botones, lápices y formularios de alta se quitan, y el nombre de un troquel deja de ser enlace. Cada pantalla lo pregunta con `useCan` (`client/src/hooks/useCan.ts`), y el servidor lo revisa otra vez. Una pantalla que solo sirve para cambiar algo dice en `needs`, en `client/src/router.tsx`, el permiso que pide: abierta por su dirección sin él, sale "Tu rol no puede hacer esto". Los permisos se vuelven a leer en cada cambio de pantalla.

En la nueva orden, un rollo de otro material pide el motivo. Si quien crea la orden no puede autorizarlo, pide además el usuario y el PIN de quien sí, o la contraseña si es un administrador. Un PIN equivocado se borra para escribirlo otra vez, y después de 5 intentos sale la misma cuenta regresiva que al entrar.

La **Bitácora** dice en una frase qué hizo cada quien, con enlace al registro, y al lado cada valor de antes y después. De un registro nuevo solo muestra lo que lo distingue (el rollo y la prensa de una orden, el material y el peso de un rollo); lo demás está en su pantalla. El rol es el que la persona tiene hoy: `change_log` no guarda el que tenía. Los nombres de cada campo están en `client/src/utils/changes.ts`: un campo nuevo del registro se agrega ahí, o sale con su nombre en inglés.

El **Inicio** está pensado para el líder y los operadores en planta:

- **Atajos:** Nueva orden, Registrar rollo y Registrar salida de PT. Este último abre producto terminado con el diálogo de salida ya abierto (`?registrar=salida`, que la dirección olvida en cuanto se abre).
- **Prensas ahora:** solo las prensas con una orden abierta, una fila cada una: orden, rollo, troquel, cada lado contra su meta y la última hora. Toda la fila lleva a la orden. En ámbar, la que lleva más de 2 horas sin capturar o no tiene horas: "Sin capturar desde las 18:05", con el día si no fue hoy.
- **Pendientes** y **Lo último que pasó**, cada uno con su enlace.
- Se vuelve a pedir cada minuto mientras la pestaña está a la vista, así que una orden se pone en ámbar sola. No muestra prensas libres ni cifras de acero.
- Desde 1280 px cada prensa cabe en una línea; más angosto, los lados bajan a una segunda línea, y en teléfono todo se apila.

Las direcciones que solo usan los formularios (`/ordenes/nueva/rollos`, `/rollo`, `/calculo`, `/ordenes/:id/horas`, `/ordenes/:id/cerrar` y `/producto-terminado/movimientos`) no tienen pantalla: abiertas a mano llevan a la nueva orden, a la orden o a producto terminado.

`search` busca con `ILIKE`, así que no distingue mayúsculas, pero sí acentos: `lamina` no encuentra `Lámina`. Los comodines `%` y `_` se escapan y cuentan como caracteres normales.

El `409` se arma con el nombre de la restricción única de PostgreSQL (por ejemplo `materials_code_key`), no con el texto del error: ese texto cambia según el idioma de PostgreSQL. Cada restricción única nueva se agrega a `uniqueConstraints` en `server/src/middleware/index.ts`.

## Tecnologías

- **Servidor:** Node.js 24, Express 5, TypeScript 7, PostgreSQL 18 con Sequelize y sequelize-typescript, express-validator, sequelize-cli para las migraciones, Swagger (swagger-jsdoc y swagger-ui-express), Jest, @swc/jest y Supertest.
- **Cliente:** React 19, Vite, React Router con loaders y actions, Tailwind CSS 4, Axios, Valibot, heroicons, Oxlint, Vitest y las fuentes Google Sans y Google Sans Code (para los códigos), instaladas con Fontsource para que no dependan de internet.
- **Los dos:** Prettier, GitHub Actions y PM2.

## Estructura del repositorio

```
.github/workflows/ci.yml   # CI: un job para server/ y otro para client/
server/
├── migrations/            # Migraciones de sequelize-cli
├── sequelize.config.js    # Conexión de las migraciones, desde DATABASE_URL
├── jest.setup.ts          # Exige una base de pruebas y pone CLIENT_DIST para los tests
└── src/
    ├── __tests__/         # Tests de integración, con un cliente de prueba en fixtures/
    ├── config/            # Conexión a la base y definición de Swagger
    ├── docs/              # Documentación de la API en YAML
    ├── domain/            # Las reglas que se comparten: los errores y sus códigos, los cálculos y el plan de una orden, la existencia, la bitácora, la entrada, y la paginación, búsqueda y orden de las listas
    ├── handlers/          # Un handler por ruta. Ninguno importa a otro: lo que comparten va en domain/
    ├── middleware/        # Errores de validación, búsqueda del material, del rollo, del número de parte, del troquel, de la prensa, de la orden y del usuario, quién está dentro y qué puede pedir, 404 y errores
    ├── models/            # Material, SteelCoil, PartNumber, Die, Press, DiePress, ProductionOrder, ProductionOrderPart, User, Role, Session y ChangeLog, y los include que se cruzan
    ├── routes/            # Routers de materiales, rollos, números de parte, troqueles, prensas, órdenes, usuarios y la entrada
    ├── scripts/           # El comando que crea al primer administrador
    ├── types/             # req.material, req.coil, req.partNumber, req.die, req.press y req.order para Express
    ├── validators/        # Reglas de cada ruta
    ├── index.ts           # Arranca el servidor
    └── server.ts          # La app de Express: API, Swagger y el cliente
client/
└── src/
    ├── __tests__/         # Pruebas de la lógica sin pantalla, con Vitest
    ├── actions/           # Lo que pasa al enviar cada formulario
    ├── components/        # Menú, pestañas, formularios, diálogos, paginación y estados
    ├── hooks/             # Formulario de filtros que vive en la dirección
    ├── layouts/           # Menú lateral + la pantalla de cada ruta, y el título y las pestañas de Catálogos, Trazabilidad y Administración
    ├── loaders/           # Lo que se lee antes de mostrar cada pantalla
    ├── services/          # Axios y las llamadas a la API, validadas con Valibot
    ├── types/             # Esquemas de Valibot y sus tipos
    ├── utils/             # Formato de números, medidas y fechas, los turnos, la sesión y las pestañas de Catálogos y Administración
    ├── views/             # Una pantalla por ruta
    ├── config.ts          # Zona horaria de la planta
    └── router.tsx         # Las rutas
```

## Desarrollo

Requisitos: [Node.js](https://nodejs.org/) 24, [PostgreSQL](https://www.postgresql.org/) 18 y Git Bash. Los comandos son para Git Bash.

1. Crea dos bases de datos en PostgreSQL, una para desarrollo y otra para las pruebas. El nombre de la de pruebas debe terminar en `_test`:

    - `orden_de_produccion`
    - `orden_de_produccion_test`

2. Prepara el servidor:

    ```bash
    cd server
    npm install
    cp .env.example .env
    ```

    En `.env`, cambia `DATABASE_URL` por tu conexión a la base de desarrollo. Deja `PORT` vacío (usa el 4721), `NODE_ENV=development` y `FRONTEND_URL=http://localhost:5721`. Deja `CLIENT_DIST` vacío por ahora; sirve para el paso 5.

    Crea `server/.env.test` con dos líneas: `DATABASE_URL`, apuntando a la base de pruebas, y `FRONTEND_URL=http://localhost:5721`, que necesitan los tests de CORS. Luego aplica las migraciones y arranca:

    ```bash
    npm run migrate
    npm run dev
    ```

    Debe decir `Connected to DB` y `Listening on port 4721`. La documentación de la API está en `http://localhost:4721/docs`.

3. En otra terminal, prepara el cliente:

    ```bash
    cd client
    npm install
    cp .env.example .env.local
    npm run dev
    ```

    Para entrar, crea tu administrador desde `server/`. El comando muestra una contraseña temporal, y la app pide cambiarla:

    ```bash
    npm run admin:create -- ana "Ana Torres"
    ```

    `.env.local` trae `VITE_API_URL=http://localhost:4721`. La app abre en `http://localhost:5721` y se actualiza cada vez que guardas un archivo.

4. Las pruebas, desde `server/` y desde `client/`:

    ```bash
    npm test
    ```

    Las del cliente no usan ni la base ni el servidor. Las del servidor, si el nombre de la base de `.env.test` no termina en `_test`, se niegan a correr, así que tus datos de desarrollo no corren riesgo.

5. Para probar el cliente como en producción, con el servidor entregándolo: en `server/.env` pon `CLIENT_DIST=../client/dist`, reinicia `npm run dev` en `server/`, y desde `client/` corre `npm run build`. La app abre en `http://localhost:4721`.

### Scripts

Servidor (`server/`):

```bash
npm run dev             # Servidor de desarrollo, se reinicia al guardar
npm test                # Pruebas en la base de .env.test
npm run test:coverage   # Lo mismo, con reporte de cobertura
npm run typecheck       # Revisa los tipos, pruebas incluidas
npm run format          # Formatea con Prettier
npm run format:check    # Revisa el formato sin cambiar nada
npm run build           # Compila a dist/, sin las pruebas
npm start               # Corre lo compilado
npm run migrate         # Aplica las migraciones pendientes a la base del .env
npm run migrate:status  # Lista las migraciones: up (aplicada) o down (pendiente)
npm run migrate:undo    # Deshace la última migración
npm run migration:new -- nombre   # Crea un archivo de migración nuevo
npm run admin:create -- ana "Ana Torres"   # Crea un administrador y muestra su contraseña temporal
npm run admin:create -- ana                # Si ya existe, le da una contraseña temporal nueva
```

Cliente (`client/`):

```bash
npm run dev             # Vite en el 5721
npm run build           # Revisa los tipos y compila a dist/
npm run lint            # Oxlint
npm test                # Pruebas de la lógica: turnos, números escritos a mano, filtros y formularios
npm run format          # Formatea con Prettier
npm run format:check    # Revisa el formato sin cambiar nada
```

Antes de cada commit corre los checks de la carpeta que cambiaste: en `server/`, `format:check`, `typecheck` y `test`; en `client/`, `format:check`, `lint`, `test` y `build`. La CI corre los mismos en cada push a `main` y en cada pull request.

Un cambio en las tablas lleva dos partes: una migración nueva en `server/migrations/` y el mismo cambio en el modelo. En `server/` la CI aplica las migraciones a una base vacía y comprueba que dejan las mismas tablas que los modelos; si falta una de las dos partes, la CI falla. Cada tabla nueva se agrega con `-t` a los dos `pg_dump` de `.github/workflows/ci.yml`.

## Producción

Todavía no está montada. Correrá en una PC de la planta, desde una copia aparte del repositorio:

| Qué           | Valor                                                  |
| ------------- | ------------------------------------------------------ |
| Dirección     | `http://<IP de la PC>:4729`                            |
| Carpeta       | `~/apps/orden-de-produccion`                           |
| App de PM2    | `orden-de-produccion`, arrancada desde `server/`       |
| Base de datos | Una base de producción en el PostgreSQL de la misma PC |

## Pendientes

- [ ] **Montar producción:** PM2, arranque al iniciar sesión, regla del firewall para el 4729 y respaldo diario.
- [ ] **Probar el flujo de las órdenes en planta:** crear, capturar por hora y cerrar órdenes reales con el líder y los operadores, antes de agregar pasos al cierre.
- [ ] **Tarjeta del troquel al cerrar una orden** (verde o roja, en reparación hasta liberarlo), con el sketch del canvas. **En pausa** hasta probar el flujo de las órdenes en planta: su API (con migración, pruebas y Swagger) está lista en la rama `feat/die-card-api`, sin mezclar; al retomarla se pone al día con `main`. Faltan sus pantallas. La disposición del material espera a saber si la planta la usa.
- [ ] **Confirmar en planta quién usa la app y cómo:** un usuario por persona, qué equipos se comparten y quiénes serán administradores.
- [x] **Bitácora:** quién cambió qué y cuándo, con búsqueda y filtros por persona, por lo que se cambió y por fecha. Solo para administradores. Con pruebas y Swagger.
- [x] **Pantallas de roles y permisos:** la tabla de permisos, crear y editar roles, mostrarle a cada quien solo lo que puede hacer, y autorizar un rollo de otro material con usuario y PIN.
- [x] **API de roles y permisos:** lo que puede hacer cada rol, roles nuevos, y autorizar un rollo de otro material con el usuario y PIN de quien autoriza. Con migración, pruebas y Swagger.
- [x] **Pantallas de usuarios:** entrar con PIN, elegir el propio, quién está dentro, cambiar de persona y de turno, el catálogo de usuarios, y quién hizo cada cosa en el detalle de una orden, de un rollo y de producto terminado. Toda la API pide entrar.
- [x] **API de usuarios:** entrar con PIN o contraseña, usuarios con sus roles, el comando del primer administrador y quién hizo cada cambio. Con pruebas y Swagger.
- [x] **Horario de los turnos, confirmado en planta:** el 1 de 7:30 a 15:30 y el 2 de 15:30 a 23:00; en las órdenes, el 2 cuenta hasta las 7:30 del día siguiente. La captura por hora sigue en horas completas: la de 7:00 se propone al turno 1 y la de 15:00 al 2.
- [ ] **Confirmar si la fecha de una orden se puede corregir** al capturar un papel de otro día.
- [ ] **Decidir si una orden dada de baja gasta su subfolio:** hoy la siguiente orden del rollo se lo brinca (9172.0, la 9172.1 dada de baja y luego 9172.2), aunque no usó acero. Propuesta: la dada de baja guarda el suyo y el siguiente se cuenta solo con las abiertas y cerradas. Depende de si en planta el subfolio se escribe en la hoja o en el rollo al crear la orden: si es así, se queda el salto para no repetir un subfolio en papel.
- [ ] **Hacer obligatorio el troquel de cada número de parte**, cuando todos tengan el suyo.
- [ ] **Hacer obligatorias las prensas de un troquel**, cuando todos tengan las suyas.
- [x] **Caracteres del código en pantalla:** los formularios de material, número de parte y troquel dicen qué caracteres acepta el código y marcan el que sobra mientras se escribe ("El código no puede llevar «ñ»").
- [x] **API de los caracteres del código:** el código de materiales y números de parte y el nombre de los troqueles aceptan letras A–Z, números, espacio y `_ . - /`, con al menos una letra o un número, y guardan un solo espacio por cada grupo. Con pruebas y Swagger.
- [x] **Páginas con número en las seis listas:** "Mostrando 101–120 de 456", filas por página (20, 50 o 100) y las páginas con la primera, la última y las vecinas de la actual, todo en la dirección; en pantallas angostas, "Página 6 de 23".
- [x] **API de la última página:** una página después de la última responde con la última, y una lista vacía con la página 1, en las seis listas. Con pruebas y Swagger.
- [x] **Candado en el número de una prensa usada en órdenes:** en el modal de editar prensa, el número se ve en gris con candado y dice en cuántas órdenes está; las notas y si está activa siguen editables.
- [x] **API del bloqueo del número de una prensa:** con órdenes abiertas o cerradas el número queda fijo (`409`), porque sus lotes lo llevan; una orden dada de baja no bloquea. La lista y el detalle traen `orderCount`. Con pruebas y Swagger.
- [x] **Pantalla del Inicio:** los atajos, las prensas con orden abierta y su avance con el aviso en ámbar, los pendientes y lo último que pasó, al día cada minuto.
- [x] **API del Inicio:** `GET /api/home` con las órdenes abiertas por prensa y su avance, el aviso a las 2 horas sin captura, los pendientes de órdenes y catálogos, y lo último que pasó. Con pruebas y Swagger.
- [x] **Títulos ordenables en las seis listas:** las dos flechas, el 1er clic según el dato, el 2do al revés y el 3ro al orden de siempre, el aviso de cómo está ordenada y el orden en la dirección, que se conserva con los filtros y las páginas.
- [x] **API para ordenar las listas por columna:** `sort` y `direction` en rollos, órdenes, producto terminado, materiales, números de parte y troqueles, con los vacíos al final y el estado en su orden lógico. Con pruebas y Swagger.
- [x] **Pantallas de producto terminado:** la lista con su existencia y las piezas en órdenes abiertas, el detalle con sus movimientos por fecha, registrar salida y ajustar, y la columna Existencia en el catálogo de números de parte.
- [x] **Pantalla de la captura por hora** en el detalle de la orden: el avance contra la meta, la tabla por hora con sus totales, y el modal para capturar, corregir o borrar una hora.
- [x] **API de producto terminado:** la existencia de cada número de parte con sus movimientos, las entradas al cerrar una orden, las salidas y los ajustes, y el código de un número de parte en órdenes bloqueado. Con pruebas y Swagger.
- [x] **Editar un rollo con órdenes:** folio, material, peso, medidas y scrap en gris con candado, el aviso de qué órdenes lo usan y por qué, y en el detalle la regla en la tarjeta Datos del rollo.
- [x] **API del bloqueo de un rollo con órdenes:** folio, material, peso, ancho, espesor y scrap quedan fijos (`409` por campo); una orden dada de baja no bloquea; al reactivarlo vuelve a `partial` si ya se usó. Con pruebas y Swagger.
- [x] **Consumos en el detalle del rollo:** la barra del peso (acero usado, puntas y colas, diferencia y lo disponible o en prensa), la tabla de consumos con sus totales, la meta de la siguiente orden con su troquel y la bitácora.
- [x] **API de los consumos del rollo:** sus órdenes con su diferencia, la siguiente orden con sus piezas meta y la bitácora. Con pruebas y Swagger.
- [x] **Columnas Disponible (kg) y Órdenes en la lista de rollos:** el acero para la siguiente orden, “En prensa N” con enlace a su orden mientras una lo tiene, y “2 · 1 abierta”.
- [x] **API de Disponible y Órdenes en la lista de rollos**, con pruebas y Swagger.
- [x] **Pantalla del cierre de la orden:** el botón y el modal en el detalle, con el sobrante pesado contra el esperado y sus avisos, y la tarjeta Cierre de una orden cerrada.
- [x] **API del cierre de la orden:** puntas y colas, termina acero y sobrante; el rollo pasa a `partial` o `consumed`, y su siguiente orden arranca con el sobrante. Con pruebas y Swagger.
- [x] **API de la captura por hora**, con pruebas y Swagger.
- [x] **Detalle de una orden:** se abre desde la lista y al crearla, con el lote por partes, sus datos, el rollo y las piezas meta, y el modal para darla de baja con motivo.
- [x] **Lista de órdenes:** búsqueda por número, lote o folio, filtros de prensa, fecha y estado como en la lista de rollos, y las dadas de baja solo en su filtro.
- [x] **Sugerir rollos mientras se teclea el folio** en la nueva orden: por el inicio del folio o por el material, con mouse, dedo o teclado.
- [x] **Pantalla para crear una orden:** el folio del rollo con su tarjeta, que dice si se puede usar y por qué no, y el lote, los golpes y las piezas meta que calcula el servidor antes de guardar.
- [x] **API para crear órdenes**, con vista previa, revisión del rollo, baja, pruebas y Swagger.
- [x] **API del catálogo de materiales**, con pruebas y Swagger.
- [x] **API de rollos de acero**, con pruebas y Swagger.
- [x] **Pantallas de las prensas de cada troquel:** casillas en el formulario del troquel, una columna Prensas en la lista de troqueles, y en cada carta de prensa cuántos troqueles corren ahí y cuáles.
- [x] **Ligar troqueles y prensas en la API:** `pressIds` al crear o editar un troquel, y `dieCount` y los troqueles de cada prensa.
- [x] **Catálogo de prensas:** API con pruebas y Swagger, y la pantalla en cartas, con el alta y la edición en un modal.
- [x] **Elegir el troquel y la posición en el formulario de números de parte:** solo aparecen los troqueles con un lugar libre; un C sale al centro y en un LR se elige IZQ o DER. La lista muestra el troquel de cada uno y busca también por su nombre.
- [x] **Pantallas del catálogo de troqueles:** lista, alta y edición. La búsqueda también encuentra un troquel por el código de sus números de parte, y el tipo se elige solo con el final del nombre.
- [x] **Ligar cada número de parte a su troquel** y a su posición, en la API.
- [x] **API del catálogo de troqueles**, con pruebas y Swagger.
- [x] **API del catálogo de números de parte**, con pruebas y Swagger.
- [x] **Pantallas del catálogo de números de parte:** lista, alta y edición.
- [x] **Pantallas de rollos:** lista, registro, detalle y edición.
- [x] **Bloquear el código de un material con rollos.**
- [x] **Pantallas del catálogo de materiales:** lista, alta y edición.
- [x] **Búsqueda de materiales** por código o descripción, en la API y en la lista.
- [x] **Columna Rollos en la lista de materiales:** cuenta los rollos en uso, todos menos los dados de baja, y lleva a la lista de rollos de ese material.
- [x] **Comparar migraciones contra modelos en la CI.**
