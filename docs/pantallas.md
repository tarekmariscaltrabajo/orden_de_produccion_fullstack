# Pantallas

Qué hace cada pantalla. Las reglas que siguen están en [reglas.md](reglas.md).

## Direcciones

| Ruta                                     | Pantalla                                                                                                              |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `/`                                      | Inicio: atajos, las prensas con orden abierta y su avance, los pendientes y lo último que pasó                        |
| `/entrar`                                | Entrar con usuario y PIN, o con contraseña si es administrador                                                        |
| `/entrar/elegir`                         | Elegir el PIN o la contraseña propia, al entrar con uno temporal                                                      |
| `/catalogos`                             | Lleva a `/catalogos/materiales`                                                                                       |
| `/catalogos/materiales`                  | Lista de materiales y alta de uno nuevo                                                                               |
| `/catalogos/materiales/:id/editar`       | Editar un material, y activarlo o desactivarlo                                                                        |
| `/catalogos/proveedores`                 | Lista de proveedores y alta de uno nuevo                                                                              |
| `/catalogos/proveedores/:id/editar`      | Editar un proveedor, y activarlo o desactivarlo                                                                       |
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
| `/trazabilidad`                          | Buscar por folio, subfolio, lote, orden, factura o número de parte, y elegir si coincide con varios                   |
| `/trazabilidad/ordenes/:id`              | La cadena de una orden: proveedor, rollo, consumo, orden, lote y producto terminado                                   |
| `/trazabilidad/rollos/:id`               | Todo lo que hizo un rollo, subfolio por subfolio                                                                      |
| `/trazabilidad/numeros-de-parte/:id`     | Los lotes de los que salió un número de parte                                                                         |
| `/trazabilidad/facturas`                 | Los rollos de la factura `?buscar=`, por proveedor                                                                    |
| `/administracion`                        | Lleva a `/administracion/usuarios`                                                                                    |
| `/administracion/usuarios`               | Lista de usuarios y alta de uno nuevo, con su PIN temporal. Solo para administradores                                 |
| `/administracion/usuarios/:id/editar`    | Editar un usuario, ponerle un PIN nuevo, desactivarlo o activarlo                                                     |
| `/administracion/roles`                  | Qué puede hacer cada rol, en una tabla, con `?inactivos=1` para ver también los inactivos                             |
| `/administracion/roles/nuevo`            | El formulario de un rol nuevo, debajo de la tabla                                                                     |
| `/administracion/roles/:id`              | El mismo formulario para editar un rol, o desactivarlo si nadie activo lo tiene                                       |
| `/administracion/bitacora`               | Quién cambió qué y cuándo, con `?buscar=`, `?persona=`, `?que=`, `?desde=`, `?hasta=` y `?pagina=`                    |
| `/pantalla/prensa/:number`               | La pantalla grande de una prensa, con `?clave=`: en producción, en pausa o sin producción. Sin menú ni sesión         |

Las direcciones que solo usan los formularios no tienen pantalla. Abiertas a mano, `/ordenes/nueva/numero`, `/rollos`, `/rollo` y `/calculo` llevan a la nueva orden; `/ordenes/:id/horas` y `/ordenes/:id/cerrar`, a la orden; `/aceros/rollos/nuevo/proveedor`, al registro del rollo; `/producto-terminado/movimientos`, a producto terminado, y `/trazabilidad/sugerencias`, a Trazabilidad.

## Inicio

El **Inicio** está pensado para el líder y los operadores en planta:

- **Atajos:** Nueva orden, Registrar rollo y Registrar salida de PT. Este último abre producto terminado con el diálogo de salida ya abierto (`?registrar=salida`, que la dirección olvida en cuanto se abre).
- **Prensas ahora:** solo las prensas con una orden abierta, una fila cada una: orden, rollo, troquel, cada lado contra su meta y la última hora. Toda la fila lleva a la orden. En ámbar, la que lleva más de 2 horas sin capturar o no tiene horas: "Sin capturar desde las 18:05", con el día si no fue hoy.
- **Pendientes** y **Lo último que pasó**, cada uno con su enlace.
- Se vuelve a pedir cada minuto mientras la pestaña está a la vista, así que una orden se pone en ámbar sola. No muestra prensas libres ni cifras de acero.
- Desde 1280 px cada prensa cabe en una línea; más angosto, los lados bajan a una segunda línea, y en teléfono todo se apila.

## Pantalla de prensa

La **pantalla de prensa** es para una televisión junto a cada prensa, como el tablero de un MES. Se abre en `/pantalla/prensa/4?clave=...`, sin sesión: la clave es la de `DISPLAY_KEY` en el servidor, y solo deja ver estas pantallas. Sin esa variable, las pantallas no están activadas.

- **Toda la pantalla toma el color del estado**, para que se distinga de lejos antes de leer nada:
    - **En producción** (verde): tiene una orden abierta y sus horas van al día. Dice desde cuándo y cuánto lleva.
    - **En pausa** (ámbar, con texto oscuro): tiene una orden abierta, pero nadie ha capturado una hora en más de 2 horas; sin horas, se cuenta desde que se abrió. Es lo mismo que el ámbar del Inicio: no sabe si la prensa está parada o si falta pasar el papel.
    - **Sin producción** (gris pizarra): no tiene orden abierta. Dice desde cuándo, por la última orden que cerró.
- **Arriba:** el estado con su ícono, y la hora, la fecha y el turno. En producción, en lugar de ícono va un punto blanco que late con un anillo que sale de él: solo se mueve mientras la prensa produce y la pantalla está conectada al servidor. Si se pierde la conexión, el punto se queda quieto. Si el equipo pide reducir el movimiento, también.
- **Lo más grande:** "Prensa 4".
- **Debajo:** el nombre y el código de cada número de parte de la orden, uno por lado; nunca cuántas piezas lleva. Sin orden, "Esperando orden de producción".
- **Abajo:** orden, troquel, lote y última hora capturada; sin orden, la última orden, su pieza y a qué hora cerró.
- Se actualiza sola: el servidor le avisa por Server-Sent Events en cuanto se abre, cierra o da de baja una orden de esa prensa, o se captura, corrige o quita una de sus horas, y además vuelve a pedir cada minuto, para que pase sola a "En pausa". Si se pierde la conexión, se queda con lo último que mostró, con un aviso, y vuelve a pedir al reconectarse.
- Si no puede mostrar la prensa (falta la clave, es incorrecta, las pantallas no están activadas o la prensa no existe), lo dice sobre fondo oscuro, distinto de los tres estados.
- Está dibujada para 1920 × 1080 y se escala a la pantalla que tenga.

## Todas las listas

- **Búsqueda:** el campo arriba de la lista busca en el código y la descripción, sin distinguir mayúsculas, mientras se escribe. Se combina con **Mostrar inactivos**, y cada búsqueda nueva empieza en la página 1.

Las listas de los catálogos, menos la de prensas, y la de usuarios aceptan `?pagina=2`, `?inactivos=1` y `?buscar=cmal` en la dirección, así que un filtro, una búsqueda o una página se pueden recargar o compartir. La de rollos acepta `?buscar=`, `?material=`, `?proveedor=`, `?estado=` (`available`, `inactive`…), `?desde=` y `?hasta=` (`YYYY-MM-DD`) y `?pagina=`, y la de órdenes `?buscar=`, `?prensa=`, `?desde=`, `?hasta=`, `?estado=` (`open`, `closed`, `inactive`) y `?pagina=`. Un valor que no sirve se ignora en lugar de mostrar un error.

Las listas con páginas, menos la bitácora y los lotes de un número de parte, se ordenan tocando el título de una columna, con dos flechas que dicen hacia dónde. El 1er clic ordena según el dato (texto de la A a la Z, números de menor a mayor, fechas de la más reciente a la más vieja, y el estado en su orden), el 2do al revés y el 3ro regresa al orden de siempre. El subtítulo de la lista cambia para decir por qué columna está ordenada, con "Volver al orden de siempre"; tiene su propia línea, así que la tabla no se mueve y el título que se tocó queda bajo el cursor. El orden queda en la dirección como `?ordenar=meta&sentido=asc`, con el nombre de cada columna en español (`client/src/utils/sort.ts`): se conserva al filtrar, al buscar, al quitar los filtros y al pasar de página, y regresa a la página 1 al cambiarlo. No se recuerda al salir de la lista. Un título largo pasa a dos líneas en pantallas angostas en lugar de cortarse.

Abajo de cada lista dice qué filas muestra ("Mostrando 101–120 de 456 rollos"), cuántas por página (20, 50 o 100) y las páginas con número: siempre la primera, la última, la actual y sus vecinas, y unos puntos en lugar de las demás, así que ir al principio o al final es un clic. Las filas quedan en la dirección como `?filas=50`, junto con la página, los filtros y el orden; se conservan al filtrar, buscar u ordenar, y cambiarlas regresa a la página 1. No se recuerdan al salir de la lista. Una página que ya no existe lleva a la última y corrige la dirección. En pantallas angostas quedan las flechas con "Página 6 de 23".

En las listas de rollos, órdenes, producto terminado y usuarios, un clic en cualquier parte de una fila abre su detalle; con Ctrl o con la rueda del mouse, en otra pestaña (`client/src/hooks/useRowLink.ts`). Los enlaces de la fila ("En prensa N") llevan a lo suyo, seleccionar texto no abre nada, y el folio, el número de orden o el código es el enlace que alcanza el teclado. En rollos, el lápiz al final abre Editar.

Los botones responden al cursor y al presionarlos, con las utilidades `btn-primary`, `btn-secondary`, `btn-danger`, `btn-option` y `btn-chip` de `client/src/index.css`: cambian de tono con el cursor encima y se oscurecen al presionarlos (los botones, además, se hunden un pixel). Uno deshabilitado, una opción ya elegida o bloqueada, y el chip elegido se quedan como están.

## Catálogos

- **Alta en la misma pantalla de la lista:** el formulario de la derecha guarda el material, muestra un aviso y queda vacío para el siguiente. Si hay un error, lo dice debajo del campo y conserva lo que se escribió.

## Rollos

- **Pantallas de rollos:** la lista filtra por folio, factura o número de rollo, material, proveedor, estado y fechas de registro. El registro y la edición muestran el gross weight y los golpes mientras se escribe, y aceptan punto o coma decimal en las medidas; en el peso la coma separa los miles (`1,250`), como al cerrar una orden. Un material o un proveedor nuevo se da de alta desde el registro con un diálogo, sin perder lo capturado. Al elegir el material, el registro propone el proveedor de su último rollo, hasta que se elige otro.

La lista de rollos muestra, además, el acero disponible para su siguiente orden ("En prensa N", con enlace a esa orden, mientras una lo tiene) y cuántas órdenes lo usaron ("2 · 1 abierta"). Desde 1024 px cabe el gross weight más grande, 7065.0000000000; más angosta, la tabla se desliza de lado.

El gross weight y los golpes del formulario de rollos son una vista previa con la misma fórmula del servidor; lo que se guarda lo calcula el servidor. Las fechas se muestran en la hora de la planta (`client/src/config.ts`).

El detalle de un rollo muestra su peso (recibido, disponible o "En prensa N", y el siguiente subfolio) con una barra de a dónde se fue el acero en sus órdenes cerradas; sus consumos, uno por orden, con las dadas de baja en gris y los totales de las cerradas; la meta de la siguiente orden con el troquel de sus órdenes, o con el de su material si todavía no corre (mientras una lo tiene en prensa, espera a su cierre; consumido o inactivo, no se muestra), y su bitácora.

Al editar un rollo con órdenes abiertas o cerradas, folio, material, peso, medidas y scrap se ven en gris con candado, de solo lectura: viajan con el formulario sin cambiar, y el material va en un campo oculto. El proveedor, la factura, el número de rollo y las notas sí se editan. Arriba, un aviso dice qué órdenes lo usan, con enlace, y por qué quedan fijos. Si una orden lo toma mientras el formulario está abierto, el servidor responde con un error por campo y la pantalla pide recargar.

## Órdenes

En la nueva orden no se calcula nada en el navegador: el lote, el subfolio, los golpes y las piezas meta los da el servidor con `/api/orders/preview` cada vez que cambian el troquel, la prensa, el turno o el rollo. Al tocar el folio se abre una lista con hasta 10 rollos que puede usar la orden (`/api/orders/coils`), que se filtra mientras se teclea: por el inicio del folio o por parte del material. Con un troquel que tiene material, salen primero sus rollos y aparte los que piden autorización. Se elige con clic, con el dedo, o con las flechas y Enter, y Esc la cierra. La tarjeta del rollo pregunta a `/api/orders/coil/:folio` 300 ms después de dejar de escribir, y espera a que se cierre la lista. El turno se propone con la hora de la planta, con el horario de `client/src/utils/shift.ts`. Si el número ya es de otra orden, lo dice mientras se escribe. Al crear la orden se abre su detalle.

En la nueva orden, un rollo de otro material pide el motivo. Si quien crea la orden no puede autorizarlo, pide además el usuario y el PIN de quien sí, o la contraseña si es un administrador. Un PIN equivocado se borra para escribirlo otra vez, y después de 5 intentos sale la misma cuenta regresiva que al entrar.

En el detalle de una orden abierta, "Capturar hora" abre un modal que propone la hora que acaba de pasar, si la orden no la tiene, y no ofrece las ya capturadas. El turno sigue a la hora hasta que se elige a mano. Las piezas y el scrap aceptan comas de miles (`1,250`); un doble clic en Guardar manda la hora una sola vez. El lápiz de cada renglón abre el mismo modal con sus números y "Borrar esta hora", que pide confirmar. Arriba de la tabla, cada número de parte tiene sus piezas contra la meta, lo que falta y su scrap; pasarse de la meta se permite. Cerrada o dada de baja, la tabla queda sin botones. En pantallas angostas la tabla se desliza de lado y la hora se queda fija.

"Dar de baja" es para una orden creada por error y pide el motivo. Si la orden ya tiene horas capturadas, el diálogo avisa en ámbar cuántas, sus piezas buenas y el acero que usaron: al darla de baja ese acero no se descuenta del rollo y esas piezas no entran a producto terminado, así que si la orden sí corrió conviene cerrarla. Es solo un aviso: no impide la baja.

"Cerrar orden" se habilita con al menos una hora y abre un modal con lo que se produjo (piezas y scrap por lado, golpes y acero usados), las puntas y colas, opcionales, y si terminó el acero. Si no terminó, se teclea el sobrante pesado y al lado sale el esperado: peso de inicio − acero usado − puntas y colas. Si difieren más de 3% del peso de inicio, o si se dice que terminó y se esperaba acero, avisa en ámbar sin impedir el cierre; también avisa si las horas usan más acero del que tenía la orden. Los pesos aceptan comas de miles y hasta 2 decimales. Una orden cerrada muestra la tarjeta Cierre: cuándo, puntas y colas, termina acero, sobrante contra esperado, acero usado y cómo quedó el rollo.

## Producto terminado

En **Producto terminado**, la lista muestra la existencia de cada número de parte, las piezas que esperan en órdenes abiertas (entran al cerrarlas) y su último movimiento. Filtra por código o nombre y por con o sin existencia, y acepta `?buscar=`, `?existencia=con|sin`, `?inactivos=1` y `?pagina=`. El detalle suma lo que entró por producción, lo que salió y los ajustes, y lista los movimientos de lo más nuevo a lo más viejo por fecha (en el mismo día, en el orden en que se registraron) con la existencia que dejó cada uno; los de producción llevan a su orden. "Registrar salida" pide cantidad, fecha y la remisión o factura, y no deja sacar más de lo que hay; "Ajustar existencia" acepta positivo o negativo (`−5`) con su motivo. Desde la lista se elige el número de parte, y para una salida solo salen los que tienen existencia. Antes de guardar dice cuántas piezas quedarán, y un doble clic lo registra una sola vez. Un movimiento no se edita ni se borra: un error se corrige con un ajuste. El catálogo de números de parte tiene la columna Existencia, con enlace a su detalle.

## Trazabilidad

Un solo campo busca por folio, subfolio, lote, orden, factura o número de parte, y mientras se escribe dice qué parece y sugiere. Se elige con clic, con el dedo, o con las flechas y Enter; Enter solo busca lo escrito. Si coincide con una sola cosa, abre su cadena; si con varias, se elige en una lista, y si con ninguna, sale lo que se parece. El campo se queda arriba al pasar de una cadena a otra.

- **Orden:** los pasos del proveedor al producto terminado, con el que se buscó resaltado. Abajo, lo que hizo cada número de parte y el resto de las órdenes de ese rollo, por si sale malo.
- **Rollo:** su proveedor y su factura, y cada subfolio con su orden, su lote y sus piezas. Las órdenes dadas de baja van en gris, con su motivo.
- **Número de parte:** los lotes de los que salió, con páginas. Una orden abierta sale en ámbar con lo capturado.
- **Factura:** todos sus rollos, cada uno con enlace a su cadena.

El detalle de un rollo, de una orden y de un producto terminado enlaza a su cadena.

## Entrar y cambiar de persona

**Entrar** tiene teclas grandes para la tablet, y también funciona con teclado. Al cuarto número del PIN intenta entrar sola. Un error se dice en una línea ("Usuario o PIN incorrectos."), se queda el usuario y se borra el PIN. Después de 5 intentos, una cuenta regresiva dice cuánto falta; es solo de ese usuario, así que otra persona puede entrar en la misma tablet. Quien no está dentro llega ahí desde cualquier dirección y, al entrar, regresa a la que pidió (`?volver=`). Si la sesión se acaba a media captura, lo escrito se pierde.

Abajo del menú siempre se ve quién está dentro. "Cambiar de persona" lo saca en ese momento, y el siguiente entra a la misma pantalla. Si falla, como sin red, la pantalla dice que sigue dentro, y reintentar vuelve a sacarlo. A las 7:30 y a las 15:30 la app pregunta "¿Quién sigue?", para que un turno no capture con el nombre del otro (`client/src/components/session/ShiftChangeDialog.tsx`): espera a quien está a media captura, hasta que guarde o pase 2 minutos sin tocar nada, y no le pregunta a quien entró en la media hora anterior. Entrar o salir en una pestaña cambia también las demás.

## Administración

En **Usuarios**, nadie cambia su propio rol ni se desactiva, y el único administrador activo no se puede quitar. El PIN temporal se queda en pantalla hasta tocar "Listo".

En **Roles**, el nombre de un rol lo abre debajo de la tabla, con su columna marcada. Lo que un rol no puede hacer no sale en ninguna pantalla: sus botones, lápices y formularios de alta se quitan, y el nombre de un troquel deja de ser enlace. Cada pantalla lo pregunta con `useCan` (`client/src/hooks/useCan.ts`), y el servidor lo revisa otra vez. Una pantalla que solo sirve para cambiar algo dice en `needs`, en `client/src/router.tsx`, el permiso que pide: abierta por su dirección sin él, sale "Tu rol no puede hacer esto". Los permisos se vuelven a leer en cada cambio de pantalla.

La **Bitácora** dice en una frase qué hizo cada quien, con enlace al registro, y al lado cada valor de antes y después. De un registro nuevo solo muestra lo que lo distingue (el rollo y la prensa de una orden, el material y el peso de un rollo); lo demás está en su pantalla. El rol es el que la persona tiene hoy: `change_log` no guarda el que tenía. Los nombres de cada campo están en `client/src/utils/changes.ts`: un campo nuevo del registro se agrega ahí, o sale con su nombre en inglés.
