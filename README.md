This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## TT DEMO: registro multi-país (multi-country-signup)

Rutas: `/` (selección de país), `/es`, `/cl`, `/fl` (pantalla "Acceso"; `/fl` es Estados Unidos) y `/es/registro`, `/cl/registro`, `/fl/registro` (registro por email en 2 pasos).

### Configuración de la API

Copia `.env.example` a `.env.local` (no se commitea) y ajusta `NEXT_PUBLIC_API_BASE_URL`:

- Backend Laravel local: `http://localhost:8000/api/v1`
- Servidor mock: `http://localhost:8001/api/v1`

Nunca uses una URL de producción o de test. La variable se incrusta en el build: tras cambiarla, reinicia `npm run dev` o vuelve a ejecutar `npm run build`.

### Servidor mock

`npm run mock:api` arranca un mock sin dependencias de `POST /register/email`, la única validación de los datos (puerto `MOCK_API_PORT`, por defecto 8001), con CORS `*` y un límite de 20/min por IP. `POST /register/email/validate` ya no existe (404). Reglas por `site`: `es` (nombre, email, fnace, cp, profesional), `cl` (email), `fl` (email, tel con `+`). El permiso se comprueba sin distinguir mayúsculas: `es` (lista ES, sin `X`), `cl` (`CHB`/`CHC`), `fl` (`FLD`); vacío → "El permiso es necesario.", desconocido → "Permiso desconocido.". `site` desconocido → 422 solo en `site` ("Site desconocido."). Campos vacíos → 422 por campo; datos completos → 201.

| Email (parte local) | register |
|---|---|
| `mock-429@…` | 429 |
| `mock-500@…` | 500 `REG-001` |
| `mock-taken@…` | 422 `email` |
| `mock-permiso@…` (es, cl, fl) | 422 `permiso` ("Permiso desconocido.") |

Variables: `MOCK_API_PORT` (8001), `MOCK_RATE_LIMIT` (20 peticiones/min por IP y ruta), `MOCK_GOOGLE_TTL_MS` (900000 = 15 min, validez de `link_token`/`registration_token`).

#### Google (google-signin)

`POST /register/google`, `POST /register/google/link` y `POST /register/google/complete` siguen el contrato congelado en M2: textos `{code, message}` `GOO-001`…`GOO-500`, 202 con `next` (`link` | `complete`), tokens temporales de 64 caracteres, de un solo uso y con caducidad. Un nuevo intercambio para el mismo `sub` invalida el token anterior (410). El mock **nunca verifica** el ID token.

Escenarios fijos por valor exacto de `id_token`:

| `id_token` | Intercambio | Después |
|---|---|---|
| `mock-google-linked` | 200 `{id: 9001, token}` | — |
| `mock-google-link` | 202 `link` (`mock-link@example.com`) | contraseña `mock-password1` → 200 `{id: 9002}`; otra → 401 `GOO-003`; 5 fallos → 410 |
| `mock-google-link-conflict` | 202 `link` | contraseña correcta → 409 `GOO-005` |
| `mock-google-link-expiring` | 202 `link`, caduca en 2 s | → 410 |
| `mock-google-new` | 202 `complete` (`mock-new@example.com`, nombre "Usuario Mock") | válido → 201 `{id: 9003}`; reutilizado → 410 |
| `mock-google-new-noname` | 202 `complete` con `name: null` | es exige `nombre` |
| `mock-google-new-conflict` | 202 `complete` | válido → 409 `GOO-006` |
| `mock-google-new-expiring` | 202 `complete`, caduca en 2 s | → 410 |
| `mock-google-unverified` | 403 `GOO-002` | — |
| `mock-google-429` / `mock-google-500` | 429 / 500 `GOO-500` | — |
| cualquier otro texto | 401 `GOO-001` | — |

`POST /logout` (enmienda A2, como Laravel): `Authorization: Bearer <token>` con un token de sesión emitido por el mock (intercambio 200, vinculación 200 o registro 201) → 204 sin cuerpo y ese token queda revocado; sin cabecera, desconocido o ya revocado → 401 `{"code":13,"message":"No autenticado"}`. CORS permite la cabecera `Authorization`.

Modo con estado (un JWT real de Google, decodificado **sin verificar**): `sub` vinculado → 200; email (sin distinguir mayúsculas) creado antes con `POST /register/email` en este proceso → 202 `link` con la contraseña de ese registro; si no → 202 `complete` (al completarlo, el siguiente intercambio da 200). `email_verified` distinto de `true` → 403. El estado se pierde al reiniciar el mock.

#### Apple (apple-signin)

`POST /register/apple`, `/register/apple/link` y `/register/apple/complete` siguen el mismo contrato que Google con textos `APL-001`…`APL-500` (congelados en M2). La web no tiene botón de Apple funcional: estas rutas son para demos-react. Diferencias del intercambio:

- `nonce` (texto) obligatorio: ausente, vacío o no texto → 422 `nonce`. El mock **no lo verifica** contra el token.
- `name` opcional (el nombre que Apple da solo la primera vez): recortado, máx. 100; `null` o solo espacios → sin nombre; no texto → 422 `name`. Solo se usa como nombre del pendiente del resultado C; si un nuevo intercambio del mismo `sub` llega sin `name`, se conserva el nombre anterior.
- Orden: `site` solo → `id_token`, `nonce`, `platform` y `name` juntos → token.

Los tokens pendientes están ligados al proveedor: un token de Google en una ruta de Apple (o al revés) → 410 con el código de la ruta llamada (`APL-004` / `GOO-004`), sin consumirlo. Las cuentas son comunes: un email creado con Google o con `POST /register/email` da `link` en Apple. El mismo `sub` en Google y en Apple son identidades distintas.

| `id_token` | Intercambio | Después |
|---|---|---|
| `mock-apple-linked` | 200 `{id: 9101, token}` | — |
| `mock-apple-link` | 202 `link` (`mock-apple-link@example.com`) | contraseña `mock-password1` → 200 `{id: 9102}`; otra → 401 `APL-003`; 5 fallos → 410 |
| `mock-apple-link-conflict` | 202 `link` | contraseña correcta → 409 `APL-005` |
| `mock-apple-link-expiring` | 202 `link`, caduca en 2 s | → 410 |
| `mock-apple-new` | 202 `complete` (`mock-apple-new@privaterelay.appleid.com`, `name` del cuerpo o el conservado, si no `null`) | válido → 201 `{id: 9103}`; reutilizado → 410 |
| `mock-apple-new-conflict` | 202 `complete` | válido → 409 `APL-006` |
| `mock-apple-new-expiring` | 202 `complete`, caduca en 2 s | → 410 |
| `mock-apple-unverified` | 403 `APL-002` | — |
| `mock-apple-429` / `mock-apple-500` | 429 / 500 `APL-500` | — |
| cualquier otro texto | 401 `APL-001` | — |

El modo con estado (JWT sin verificar) funciona igual que en Google; el nombre sale del cuerpo, no del token. `MOCK_GOOGLE_TTL_MS` también fija la caducidad de los tokens de Apple. Las sesiones de Apple sirven para `POST /logout`.

#### Inicio de sesión por email (demos-email-login)

`POST /login`, `POST /users/me/email-verification` y `POST /forgot-password` siguen el contrato del backend (los textos 422 son los mismos que envía Laravel). Las tres rutas tienen el límite `MOCK_RATE_LIMIT` por IP y ruta.

`POST /login` (`{email, password}`):

- 422 con los dos campos a la vez: email vacío → "El email es obligatorio"; sin `@` → "El formato del email no es correcto"; contraseña vacía → "El campo contraseña es obligatorio. " (con el espacio final del backend). `message` = primer error y, si hay dos, " (y 1 error más)".
- 401 `{"code":10,"message":"Credenciales incorrectas"}` para contraseña incorrecta y para email desconocido (no revela si existe).
- 403 `{token, code: 11, message: "Email no verificado"}`, sin `id`: el token es **limitado** (`mock-limited-…`), solo sirve para el reenvío; `/logout` con él → 403 `code` 11.
- El email se compara recortado y sin distinguir mayúsculas.

Escenarios fijos por parte local del email (cualquier dominio; contraseña `mock-password1`):

| Email (parte local) | Login | Reenvío con su token |
|---|---|---|
| `mock-login` | 200 `{id: 9201, token}` (sesión válida para `/logout`); otra contraseña → 401 | — |
| `mock-unverified` | 403 | 204 |
| `mock-unverified-activated` | 403 | 400 `{"code":12,"message":"Cuenta ya activada"}` |
| `mock-unverified-429` | 403 | 429 |
| `mock-unverified-500` | 403 | 500 |
| `mock-login-429` / `mock-login-500` | 429 / 500 (cualquier contraseña) | — |

Con estado: una cuenta creada con `POST /register/email` en este proceso entra **sin verificar** (403 con su contraseña; su reenvío → 204). Las cuentas sociales (sin contraseña) → 401.

`POST /users/me/email-verification` (`Authorization: Bearer <token limitado>`, `{site}`): sin Bearer o desconocido → 401 `{"code":13,"message":"No autenticado"}`; token de sesión → 400 `code` 12; `site` no válido → 422; después, la respuesta del escenario.

`POST /forgot-password` (`{email, site}`): valida los dos campos a la vez (email vacío → "El email es necesario."; sin `@` → "El email debe ser una dirección válida."; `site` ausente → "El campo site es requerido."; desconocido → "Site desconocido."). `mock-forgot-429@…` → 429 y `mock-forgot-500@…` → 500. Cualquier otro email bien formado, exista o no → **204 sin cuerpo** (nunca revela si hay cuenta).

`GET /__mock/requests` devuelve `{requests: [{method, path, status}]}` con las últimas 1000 peticiones (sin cuerpos, cabeceras ni tokens); `?path=/api/v1/users/me/email-verification` filtra por ruta exacta. Sirve para contar reenvíos (p. ej. `curl http://localhost:8001/__mock/requests?path=/api/v1/users/me/email-verification`). Desde el navegador, cada petición con CORS puede ir precedida de un `OPTIONS` (preflight) en la misma ruta: cuenta solo las entradas con `method: "POST"`. La consola del mock también registra `MÉTODO ruta → estado`.

### Tests

`npm test` ejecuta los tests unitarios del contrato (`tests/*.test.mjs`) con el runner nativo de Node (requiere Node ≥ 22.18).

`npm run test:e2e` ejecuta los tests end-to-end (`e2e/*.spec.ts`, Playwright + Chromium): arranca el mock en el puerto 8011 (`MOCK_RATE_LIMIT=10000`) y un build de producción en el puerto 3100 con `NEXT_PUBLIC_API_BASE_URL=http://localhost:8011/api/v1` y un client ID de Google ficticio. Google Identity Services se sustituye por un stub (`e2e/gis-stub.js`) que solo existe en los tests. Los puertos 3100 y 8011 deben estar libres. El build e2e sobrescribe `.next`: vuelve a ejecutar `npm run build` antes de un `npm run start` manual.
