# Reglas

Cómo decide la app. Las rutas están en [api.md](api.md) y lo que se ve, en [pantallas.md](pantallas.md).

## Materiales

- **Catálogo de materiales:** los tipos de acero (por ejemplo `AC-CMAL3004LR`) que se eligen al registrar un rollo. Cada material tiene código, descripción opcional y si está activo.
- **El código no se repite:** se guarda sin espacios a los lados y en mayúsculas, así que `ac-cmal3004lr` y `AC-CMAL3004LR` son el mismo.
- **Caracteres del código:** el código de un material o de un número de parte y el nombre de un troquel aceptan letras de la A a la Z, números, espacio y `_ . - /`, con al menos una letra o un número; no aceptan acentos, Ñ, emoji ni caracteres invisibles. Dos o más espacios seguidos se guardan como uno, así que `4001800_00037  28001277` queda `4001800_00037 28001277` (`server/src/validators/code.ts`).
- **Un material no se borra, se desactiva.** La lista muestra solo los activos, a menos que se marque **Mostrar inactivos**.

- **Un material con rollos no cambia de código**, para que la trazabilidad de esos rollos no cambie. Su descripción y si está activo sí se pueden cambiar.

## Proveedores

- **El nombre no se repite**, sin distinguir mayúsculas: `TERNIUM` y `Ternium` son el mismo. Puede llevar notas.
- **No se borra, se desactiva**, y sus rollos lo conservan. Uno inactivo no se le puede poner a otro rollo.
- **El nombre sí cambia aunque tenga rollos**, a diferencia del código de un material: los rollos guardan a su proveedor, no su nombre.
- **En un rollo es opcional**, porque los rollos de antes no lo tienen. Un rollo nuevo propone el proveedor del último rollo de su material que tenga uno, si sigue activo.

## Rollos

- **Rollos de acero:** se registran con los datos de la etiqueta: folio, material, factura, número de rollo, peso, ancho, espesor y avance, y como opcionales el proveedor y las observaciones (daños, etiqueta ilegible, ubicación). El folio se captura a mano mientras se use el sistema anterior, y no se repite.
- **El servidor calcula el gross weight:** ancho × espesor × avance × 7.85e-6 kg/mm³, guardado con 10 decimales. Con la etiqueta 9054 (475 × 1.75 × 260 mm) da 1.6965812500 kg. Los golpes son el peso entre el gross weight, redondeado hacia abajo.
- **El avance de un rollo nunca cambia.** Los demás datos de la etiqueta se pueden corregir, y el gross weight se vuelve a calcular.
- **Scrap de 2 % por rollo**, ajustable. Incluye puntas y colas.
- **Un rollo no se borra, se da de baja con motivo**, y se puede reactivar. No se puede dar de baja uno en proceso o consumido.

Los estados de un rollo son `available`, `in_process`, `partial`, `consumed` e `inactive`. La API de rollos cambia entre `available` e `inactive`; las órdenes ponen los demás, en la misma transacción que crea, cierra o da de baja cada orden.

Un rollo con órdenes abiertas o cerradas guarda su folio, material, peso, ancho, espesor y scrap: sus órdenes copiaron su peso y su gross weight, tomaron su scrap para la meta y su lote lleva el folio. `PUT /api/coils/:id` los acepta solo si llegan igual; si alguno cambia, responde `409` con un error `coil_data_fixed` por campo. Proveedor, factura, número de rollo y notas se siguen corrigiendo. Una orden dada de baja no usó acero, así que no bloquea. El rollo se bloquea mientras se edita, como cuando una orden lo toma. Al reactivarlo, vuelve a `partial` si una orden cerrada lo usó, y a `available` si no.

## Números de parte

Un número de parte es la pieza terminada (PT). No guarda cantidad: su existencia es la suma de sus movimientos (ver [Producto terminado](#producto-terminado)).

Cada número de parte sale de un solo troquel: lo dice su `dieId`, junto con `position` (`left`, `right` o `center`). Un `LR` acepta una pieza `left` y una `right`, y un `C` una sola `center`; la base no deja repetir un troquel con la misma posición (`409`). El troquel tiene que existir y estar activo, salvo que no cambie. Al editar, si no se mandan `dieId` ni `position` se queda el troquel que tenía; con los dos en `null` se le quita. Por ahora es opcional, porque los números de parte de antes no tienen troquel.

## Troqueles

El nombre de un troquel termina con su tipo: `LR` saca una pieza izquierda y una derecha por golpe (dos números de parte), y `C` más un número saca esas piezas iguales al centro (un solo número de parte; `C2` saca 2). Por ahora solo se aceptan `C1`, `C2` y `C4`. La API guarda el tipo en `kind` (`LR` o `C`) y las piezas por golpe en `piecesPerStroke`: 1, 2 o 4, y en un `LR` siempre 1. Con números de parte, tipo y piezas por golpe quedan fijos juntos (un `C2` sigue siendo `C2`): en Editar se ven en gris con candado, y a un lado del formulario están sus números de parte, con enlace a cada uno. `speedGpm` son los golpes por minuto, opcional.

Un troquel corre en una o varias prensas, y una prensa corre muchos troqueles: la tabla `die_presses` guarda cada pareja una vez. Se eligen con `pressIds` al crear o editar el troquel. Cada prensa tiene que existir y estar activa; una con la que el troquel ya corre se puede quedar aunque se haya desactivado. Al editar, sin `pressIds` el troquel se queda con sus prensas, y con `[]` se le quitan todas. Por ahora son opcionales, porque los troqueles de antes no tienen prensas. `dieCount` cuenta los troqueles activos de cada prensa, y el detalle de una prensa trae todos sus troqueles por nombre, también los inactivos.

Un troquel dice de qué material son sus rollos (`materialId`), porque cada tanda de rollos se pide para un troquel. Un material es de un solo troquel (`409`, con el troquel que lo tiene en `details`). Tiene que existir y estar activo; el que el troquel ya tenía se puede quedar aunque se haya desactivado. Al editar, sin `materialId` se queda con el suyo, y con `null` se le quita. Por ahora es opcional, porque los troqueles de antes no lo tienen: mientras le falte, sus órdenes aceptan un rollo de cualquier material sin preguntar.

## Prensas

Las prensas se nombran por número: hoy de la 1 a la 9. `number` es único y va del 1 al 99, porque el lote de una orden lo lleva con 2 dígitos (la prensa 4 es `04`). Por eso su lista no tiene páginas ni búsqueda: nunca pasa de 99. Por ahora solo guarda `number`, `notes` e `isActive`.

## Órdenes

Una orden de producción es el papel FO-LO-002: usa un solo rollo, un troquel y una prensa. `number` es el número del papel, tecleado y único, mientras conviven papel y app. Nace `open` y pasa a `closed` al cerrarse; una creada por error no se borra: se da de baja (`inactive`) con motivo, y solo si está abierta. Al crearla, el servidor calcula y guarda:

- **Fecha y lote:** `orderDate` es el día de la planta en que se crea. `lot` = día juliano a 3 dígitos + prensa a 2 dígitos + turno + folio del rollo: `3360719172`.
- **Subfolio:** `coilSequence` es 0 en la primera orden del rollo, luego 1, 2…; `subfolio` lo junta con el folio: `9172.0`. Una orden dada de baja se queda con su subfolio y la siguiente toma el que sigue.
- **Peso y golpes:** `startWeightKg` es el peso del rollo en su primera orden; las siguientes arrancan con el sobrante que pesó la anterior al cerrarse. `strokes` = peso ÷ gross weight, hacia abajo, en enteros para no perder un golpe por redondeo.
- **Copias del rollo:** `grossWeightKg` y `scrapPercent` se copian a la orden, igual que la posición y las piezas por golpe de cada número de parte, para que un cambio posterior no la altere.
- **Piezas meta:** una fila de `production_order_parts` por número de parte del troquel: golpes × piezas por golpe × (100% − scrap), hacia abajo.

`shift` es 1 o 2: el turno 3 no se registra, su trabajo cuenta como del 2. El 1 es de 7:30 a 15:30 y el 2 de 15:30 a 23:00, confirmado en planta; en las órdenes, el 2 cuenta hasta las 7:30 del día siguiente. El troquel tiene que estar activo y tener un número de parte activo en cada posición (`left` y `right` en un `LR`, `center` en un `C`), y la prensa tiene que estar activa y ser una de las del troquel. El rollo se busca por `coilFolio`, el folio de su etiqueta. Si su material no es el del troquel, alguien lo tiene que autorizar (ver [Rollo de otro material](#rollo-de-otro-material)). No puede ir en una orden un rollo `inactive`, `consumed` o con una orden abierta, ni uno que ya corrió en otro troquel, porque su avance es de ese troquel (`409`). Esos dos últimos errores traen `details`: la orden abierta (`orderId`, `orderNumber`) o el troquel (`dieId`, `dieName`). El rollo se bloquea mientras se crea la orden, así que dos órdenes no pueden tomarlo a la vez.

### Captura por hora

La captura por hora es la tabla del papel: una hora del reloj por renglón (`hour` de 0 a 23, 7 es de 07:00 a 08:00), con su turno y, por cada número de parte de la orden, `pieces` (las que salieron bien, que cuentan para la meta) y `scrapPieces`. Una orden no repite una hora (`409`); cualquier hora acepta cualquier turno (la pantalla propone el 1 para la de 7:00 y el 2 para la de 15:00, las horas en que cambia), y una hora puede tener 0 piezas, por un paro. Cada hora trae todos los números de parte de la orden, una vez cada uno. Se captura, corrige o quita solo mientras la orden esté abierta. El detalle de una orden trae sus horas en el día de la planta, que empieza a las 7:00: de 07:00 a 06:00, para que una orden que sigue en la noche las tenga en el orden en que se trabajaron. La lista no las trae.

### Cierre

Una orden abierta con al menos una hora se cierra con `PATCH /api/orders/:id/close`, y ya no se reabre: sus horas quedan fijas. Se guardan las puntas y colas (`tipsAndTailsKg`, opcionales porque en el papel a veces quedan en blanco; si van, mayores que 0), si terminó el acero (`steelFinished`) y la hora del cierre (`closedAt`). Si terminó, el rollo pasa a `consumed` y no lleva sobrante. Si no, se pesa el sobrante (`leftoverKg`), el rollo pasa a `partial` y su siguiente orden arranca con ese peso. Las puntas y colas, el sobrante y los dos juntos pesan menos que el peso de inicio (`400`). Cerrar, dar de baja y capturar, corregir o quitar horas bloquean la orden y vuelven a revisar su estado dentro de su transacción, así que dos de ellas no se cruzan: un cierre y una baja a la vez dejan solo una, y una hora no entra después del cierre. El detalle de una orden trae `strokesUsed`, los golpes que usaron sus horas (por número de parte, piezas + scrap entre sus piezas por golpe, hacia arriba; el que necesitó más), y `steelUsedKg` = golpes usados × gross weight, para comparar el sobrante pesado con el esperado.

### Rollo de otro material

Cuando el material del rollo no es el del troquel, la orden pide el motivo en `otherMaterialReason` y quién lo autoriza. No lo pide si el troquel todavía no tiene material, ni si el rollo ya corrió en ese troquel: ahí ya se autorizó. Si quien la crea tiene `authorize_material`, la autoriza con solo crearla. Si no, alguien que sí lo tenga pone su usuario y PIN en `authorizerUsername` y `authorizerSecret`, sin cambiar de persona: la orden queda de quien la creó y la autorización, de quien la dio. Sus intentos fallidos cuentan junto con los de la entrada. Un PIN equivocado responde `400`, no `401`, porque quien crea la orden sigue dentro.

## Producto terminado

La existencia de producto terminado (PT) de cada número de parte no se teclea: es la suma de sus movimientos en `finished_product_movements`. Al cerrar una orden entran las piezas buenas de cada número de parte, una vez por orden, en el día de la planta en que cerró; una orden abierta todavía no cuenta, pero la lista y el detalle dicen cuánto trae. Los ajustes (`quantity` + o −, con `reason`, como "Conteo inicial") sirven para la existencia que había antes de la app y para los conteos físicos; las salidas (`reference`: remisión o factura) no sacan más de lo que hay. El día de un ajuste o una salida no puede ser futuro. Un movimiento no se edita ni se borra: un error se corrige con un ajuste. El número de parte se bloquea mientras se registra un movimiento, así que dos salidas no toman las mismas piezas. La migración les dio sus entradas a las órdenes que ya estaban cerradas. El catálogo de números de parte trae `stockPieces`, y el código de un número de parte que ya está en una orden no cambia (`409`).

## Trazabilidad

La cadena va del acero al producto terminado: proveedor y factura → rollo → subfolio → orden → lote → los números de parte que entraron a existencia. Se sigue hacia atrás o hacia adelante, y solo lee: no cambia nada (`server/src/handlers/traceability.ts`).

- **Una búsqueda da todo lo que coincide**, porque un mismo número puede ser el folio de un rollo, una orden y una factura. Solo coincidencias completas; la factura y el número de parte, sin distinguir mayúsculas.
- **Un lote puede ser de dos órdenes:** las del mismo rollo en el mismo día, prensa y turno lo comparten.
- **La misma factura puede ser de dos proveedores:** cada uno sale aparte, con sus rollos.
- **Una orden dada de baja** sale en la cadena de su rollo, porque gastó un subfolio, pero no hizo producto.
- **Una orden abierta** sale con lo capturado hasta ahora: entra a existencia al cerrarse.
- **La cadena termina en la entrada a existencia.** Una salida no guarda de qué lotes tomó las piezas, así que no dice a qué cliente llegaron.

## Usuarios y sesiones

Se entra con usuario y PIN de 4 números; un administrador, con contraseña de 8 caracteres o más (`server/src/domain/signIn.ts` y `credentials.ts`):

- **El usuario** se guarda en minúsculas y sin acentos, así que `María` y `maria` son el mismo. No se borra, se desactiva, y con eso sale de donde esté dentro.
- **El PIN temporal** lo da la app al crear el usuario o con `reset-secret`, y sale una sola vez. Al entrar con él hay que elegir el propio; no acepta uno repetido (`0000`) ni seguido (`1234`).
- **Si algo no coincide** responde `401` sin decir qué. Después de 5 intentos seguidos, ese usuario espera 5 minutos (`429`, con los segundos que faltan en `waitSeconds`), aunque ya ponga el bueno. Un PIN nuevo quita la espera.
- **La sesión** dura 12 horas y vive en la tabla `sessions`; el navegador solo guarda su clave en una cookie que las páginas no pueden leer. Entrar cierra la sesión que había en ese navegador.
- **En la base** no hay ningún PIN, contraseña ni clave de sesión: solo sus hashes. En la red de la planta viajan sin cifrar mientras la app corra con `http`.
- **El primer administrador** se crea con `npm run admin:create`, y con el mismo comando vuelve a entrar si olvidó su contraseña (ver [Scripts](../README.md#scripts)).

## Roles y permisos

Consultar lo puede hacer cualquiera que entre. Para cambiar algo, el rol necesita el permiso de esa ruta (`requirePermission`, en `server/src/middleware/auth.ts`); sin él responde `403`. La lista está en `server/src/models/Role.model.ts`, y así empiezan los cinco roles:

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

## Bitácora

Cada cambio agrega un renglón a `change_log` en la misma transacción (`server/src/domain/changeLog.ts`): quién, qué (`entity`, `entityId` y `label`, como el número de la orden), la acción y cada campo con su valor de antes y después, con códigos y nombres en vez de ids. Solo se agregan renglones, nunca se editan ni se borran. Guardar sin cambiar nada no cuenta. Lo que hace el comando del administrador (`npm run admin:create`) queda sin persona, y lo de antes de tener usuarios no tiene renglón. De ahí sale `people` en el detalle de una orden y de un rollo, y `by` en cada movimiento de producto terminado.
