# Órdenes de producción

App web para pasar de papel a digital la orden de producción de la planta de IEMSA (formato FO-LO-002). Registra los rollos de acero, las órdenes y lo que se produce en cada prensa, para tener trazabilidad del acero al producto terminado. Un solo servidor de **Node.js** entrega la API y la pantalla de **React** desde el mismo puerto, guarda los datos en **PostgreSQL** y correrá con **PM2** en una PC de la planta.

Este README es interno: es para quien mantenga la app. Dice cómo está hecha, cómo se desarrolla y cómo se montará en producción; el detalle está en `docs/`.

## Documentación

| Archivo                                | Para qué                                                                        |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| [docs/reglas.md](docs/reglas.md)       | Cómo decide la app: rollos, troqueles, órdenes, existencia, usuarios y permisos |
| [docs/api.md](docs/api.md)             | Las rutas de la API y cómo responden                                            |
| [docs/pantallas.md](docs/pantallas.md) | Qué hace cada pantalla                                                          |
| [docs/historial.md](docs/historial.md) | Lo que ya se hizo                                                               |

## Qué hace

- **Inicio:** las prensas que están corriendo y su avance, los pendientes y lo último que pasó.
- **Aceros:** registra cada rollo con los datos de su etiqueta, calcula su gross weight y sus golpes, y lleva cuánto acero le queda.
- **Órdenes:** crea la orden con su lote, su subfolio y sus piezas meta, captura lo que sale cada hora y la cierra con el sobrante pesado.
- **Producto terminado:** la existencia de cada número de parte, con lo que entra al cerrar cada orden, las salidas y los ajustes.
- **Trazabilidad:** con un folio, un lote, una orden, una factura o un número de parte, muestra la cadena del proveedor al producto terminado.
- **Catálogos:** materiales, proveedores, números de parte, troqueles y prensas.
- **Administración:** usuarios, roles con permisos y la bitácora de quién cambió qué.

Todo esto ya tiene su API y sus pantallas. Falta montar producción y probar el flujo de las órdenes en planta (ver [Pendientes](#pendientes)).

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

## Tecnologías

- **Servidor:** Node.js 24, Express 5, TypeScript 7, PostgreSQL 18 con Sequelize y sequelize-typescript, express-validator, sequelize-cli para las migraciones, Swagger (swagger-jsdoc y swagger-ui-express), Jest, @swc/jest y Supertest.
- **Cliente:** React 19, Vite, React Router con loaders y actions, Tailwind CSS 4, Axios, Valibot, heroicons, Oxlint, Vitest y las fuentes Google Sans y Google Sans Code (para los códigos), instaladas con Fontsource para que no dependan de internet.
- **Los dos:** Prettier, GitHub Actions y PM2.

## Estructura del repositorio

```
.github/workflows/ci.yml   # CI: un job para server/ y otro para client/
docs/                      # Las reglas, la API, las pantallas y lo que ya se hizo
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
    ├── middleware/        # Errores de validación, búsqueda del registro que dice la dirección, quién está dentro y qué puede pedir, 404 y errores
    ├── models/            # Un modelo por tabla, y los include que se cruzan
    ├── routes/            # Un router por cada parte de la API
    ├── scripts/           # El comando que crea al primer administrador
    ├── types/             # Lo que el middleware deja en req, para Express: req.coil, req.order…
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

    En `.env`, cambia `DATABASE_URL` por tu conexión a la base de desarrollo. Deja `PORT` vacío (usa el 4721), `NODE_ENV=development` y `FRONTEND_URL=http://localhost:5721`. Deja `CLIENT_DIST` vacío por ahora; sirve para el paso 5. Para probar las pantallas de prensa, pon una clave cualquiera en `DISPLAY_KEY` y abre `http://localhost:5721/pantalla/prensa/4?clave=` con esa clave.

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

    Las del cliente no usan ni la base ni el servidor, pero sí leen `server/src/domain/errors.ts`, así que necesitan el repositorio completo. Las del servidor, si el nombre de la base de `.env.test` no termina en `_test`, se niegan a correr, así que tus datos de desarrollo no corren riesgo.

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

En el modelo `SteelCoil`, `createdAt` y `updatedAt` van declarados antes de las columnas que se agregaron después, como `notes`. Así quedan en el mismo orden que en la tabla, donde cada migración agrega su columna al final, y la comparación de la CI no falla.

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
- [ ] **Confirmar si la fecha de una orden se puede corregir** al capturar un papel de otro día.
- [ ] **Decidir si una orden dada de baja gasta su subfolio:** hoy la siguiente orden del rollo se lo brinca (9172.0, la 9172.1 dada de baja y luego 9172.2), aunque no usó acero. Propuesta: la dada de baja guarda el suyo y el siguiente se cuenta solo con las abiertas y cerradas. Depende de si en planta el subfolio se escribe en la hoja o en el rollo al crear la orden: si es así, se queda el salto para no repetir un subfolio en papel.
- [ ] **Hacer obligatorio el troquel de cada número de parte**, cuando todos tengan el suyo.
- [ ] **Hacer obligatorias las prensas de un troquel**, cuando todos tengan las suyas.
- [ ] **Hacer obligatorio el material de un troquel**, cuando todos tengan el suyo.
- [ ] **Confirmar en planta si una salida guarda el lote que se llevó:** hoy la trazabilidad llega hasta la entrada a existencia y no dice a qué cliente salieron las piezas.
