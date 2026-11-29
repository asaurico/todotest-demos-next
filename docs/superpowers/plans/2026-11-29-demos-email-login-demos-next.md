# demos-email-login (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Feature / tasks:** `demos-email-login`, M1-D (this plan), D1 (implementation). Status: PLANNED (M1-D, 2026-11-29). Not approved for implementation. Code changes are allowed only after the M3 approval relayed by `orchestrator`.

**Goal:** The "Iniciar sesión con e-mail" button on `/es`, `/cl`, `/fl` opens `/{site}/iniciar-sesion`. That screen signs a user in with `POST /login`, shows "Sesión iniciada" in place, and handles unverified accounts with one real `POST /users/me/email-verification` resend per email. The mock gets both routes and a request log.

**Architecture:**
- Wire builders and interpreters go into the shared pure `contract.ts`, next to the Google/Apple ones, so they reuse its private helpers.
- Screen state, the single-resend rule and the frozen texts go into a new shared pure module `login-flow.ts`. It has type-only imports, so `node --test` can load it.
- demos-react copies both files and `scripts/mock-api.mjs` byte-identically.
- The web screen is one client component, used by three thin route pages.

**Tech Stack:** Next.js 16.4.6 (App Router, `cacheComponents` + `partialPrefetching`), React 19.3, TypeScript, Tailwind v4, `node --test` (Node ≥ 22.18; v26.7.0 here), Playwright 1.65.1.

**Spec:** `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/specs/2026-11-29-demos-email-login-design.md` (APPROVED 2026-11-29). Global plan: `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/plans/2026-11-29-demos-email-login.md`. Brief: `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/demos-email-login/demos-next.md`. Layout reference: "Login con e-mail" panel in `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/multi-country-signup/screens_shot.png`.

**Base:** branch `feature/demos-email-login` from `feature/apple-signin` @ c0eceb9 (M0-D).

## Global Constraints

- `POST /login` body is exactly `{email, password}`, sent as typed (no trim, no client validation, empty values are sent). 200 `{id, token}` keeps `id`.
- Resend: `POST /users/me/email-verification`, header `Authorization: Bearer <403 token>`, body exactly `{site}`.
- Tokens (session and 403 limited token) and passwords live only in React state. They never appear in URLs, storage, cookies, `console` or the mock log. The 403 token is never sent to `/logout`.
- Only one real resend per normalised email (`trim().toLowerCase()`) while the screen is mounted. Only a 204 consumes it. Later presses show the 204 text and send no request. A new 403 for the same email does not reset the counter.
- Every login response clears the password field. The email is kept.
- One request at a time on the screen, shared by both buttons. A synchronous ref guard, disabled inputs and the back arrow are all disabled while a request is pending.
- Logout keeps the existing pattern: one `postLogout`, then always clear the session and `router.push("/")`.
- Google, Apple and email sign-up behaviour and their suites stay unchanged. Existing test files are not edited. The only helper change is the additive token collector in `e2e/fixtures.ts`.
- `contract.ts` and `google-flow.ts` keep every existing export byte-for-byte. The `postJsonWith` change is a new optional last parameter.
- Code comments are in Spanish. No new dependencies.
- No new Next.js API. The pages follow the `/{site}/registro` pattern: a Server Component with `metadata` renders one client component. Bundled docs consulted: `01-app/01-getting-started/04-linking-and-navigating.md`, `05-server-and-client-components.md`, `03-api-reference/05-config/01-next-config-js/cacheComponents.md`. No data fetching on the server, so caching semantics are unaffected.
- Frozen Spanish texts are listed under "Final names", exactly as the spec gives them.

## Review Focus

1. A real resend that fails (429, 500, network) leaves the counter untouched, so the next press sends a real request again. Tests: unit `afterResend` (Task 2) and e2e L8 (Task 4).
2. The email changes between presses: a different normalised email gets its own real resend, and the same email with other case or spaces stays simulated. Tests: unit `resendDecision` (Task 2) and e2e L7 (Task 4).
3. Logging in again with the same unverified email returns a new 403 token, but the counter is kept and the next press is simulated. Tests: unit `afterLogin` (Task 2) and e2e L7 (Task 4).
4. A double click on "Iniciar sesión" or "Reenviar correo" sends exactly one request, and back is disabled while pending. Test: e2e L11 (Task 4).
5. Malformed responses → generic text, no session, password cleared. Cases: 200 without a numeric `id` or token, 403 without a token or with another code, a non-JSON 5xx, a network error. Tests: unit interpreters (Task 1) and e2e L5 (Task 4).

---

## Final names (proposed; frozen at M2 for demos-react)

### `src/lib/signup/contract.ts` (shared, byte-identical)

| Export | Signature / value |
|---|---|
| `postJsonWith` (changed, additive) | `postJsonWith<T>(baseUrl, path, payload, fetchImpl, interpret, headers?: Record<string, string>)`. Extra headers are merged after `Content-Type`/`Accept`. |
| `LOGIN_PATH` | `"/login"` |
| `EMAIL_VERIFICATION_PATH` | `"/users/me/email-verification"` |
| `buildLoginPayload` | `(email: string, password: string) => Record<string, unknown>`, returns `{ email, password }` unchanged |
| `buildEmailVerificationPayload` | `(site: "es" \| "cl" \| "fl") => Record<string, unknown>`, returns `{ site }` |
| `type LoginOutcome` | `{kind:"session"; session: SocialSession} \| {kind:"wrongCredentials"; message: string \| null} \| {kind:"unverified"; token: string; message: string \| null} \| {kind:"fields"; errors: FieldErrorMap} \| {kind:"throttled"} \| {kind:"generic"}` |
| `interpretLogin` | `(status: number, body: unknown) => LoginOutcome`. 200: `sessionOf`, else generic. 401: `wrongCredentials` + `messageOf`. 403 with `code === 11` and a non-empty string `token`: `unverified`, else generic. 422: `parseErrors`, else generic. 429: `throttled`. Anything else: generic. |
| `type EmailVerificationOutcome` | `{kind:"sent"} \| {kind:"alreadyVerified"} \| {kind:"expired"} \| {kind:"throttled"} \| {kind:"generic"}` |
| `interpretEmailVerification` | `(status: number, body: unknown) => EmailVerificationOutcome`. 204: `sent`. 400 with `code === 12`: `alreadyVerified` (other 400 → generic). 401: `expired`. 429: `throttled`. 422 and anything else: generic. |

### `src/lib/signup/login-flow.ts` (new, shared, byte-identical; type-only imports from `./contract`)

| Export | Signature / value |
|---|---|
| `LOGIN_TEXTS` | frozen messages (table below) |
| `LOGIN_LABELS` | frozen labels (table below) |
| `type LoginNotice` | `{ kind: "error" \| "info"; message: string }` |
| `type LoginUnverified` | `{ email: string; token: string; notice: LoginNotice \| null }`, where `email` is normalised |
| `type LoginFormState` | `{ view: "form"; errors: FieldErrorMap; notice: LoginNotice \| null; unverified: LoginUnverified \| null; resent: readonly string[] }` |
| `type LoginState` | `LoginFormState \| { view: "signedIn"; session: SocialSession }` |
| `initialLoginState` | `{ view: "form", errors: {}, notice: null, unverified: null, resent: [] }` |
| `normalizeLoginEmail` | `(email: string) => string`, returns `email.trim().toLowerCase()` |
| `afterLogin` | `(s: LoginFormState, email: string, o: LoginOutcome) => LoginState` |
| `afterLoginEmailChange` | `(s: LoginFormState) => LoginFormState`, sets `unverified` to null and keeps everything else |
| `resendDecision` | `(s: LoginFormState) => "request" \| "simulate" \| "none"` |
| `afterResend` | `(s: LoginFormState, email: string, o: EmailVerificationOutcome) => LoginFormState`, where `email` is the normalised email the resend was for |

Transition rules (`resent` is always carried over unless stated otherwise):

`afterLogin`:
- `session` → `{view:"signedIn", session}`.
- `wrongCredentials` → errors `{}`, notice `{error, o.message ?? wrongCredentials}`, unverified null.
- `unverified` → errors `{}`, notice null, unverified `{email: normalizeLoginEmail(email), token: o.token, notice: null}`.
- `fields` → errors `o.errors`, notice null, unverified null.
- `throttled` → notice `{error, throttled}`, unverified null.
- `generic` → notice `{error, generic}`, unverified null.

`resendDecision`:
- No unverified → `"none"`.
- `resent` includes `unverified.email` → `"simulate"`.
- Otherwise → `"request"`.

`afterResend`:
- `sent` adds `email` to `resent` (no duplicates), even when the state no longer matches.
- If `s.unverified?.email !== email`, nothing else changes.
- `sent` → unverified.notice `{info, resendSent}`.
- `alreadyVerified` → unverified null, notice `{info, alreadyVerified}`.
- `expired` → unverified null, notice `{error, resendExpired}`.
- `throttled` → unverified.notice `{error, resendThrottled}`.
- `generic` → unverified.notice `{error, generic}`.
- The simulated press is `afterResend(s, s.unverified.email, { kind: "sent" })` without a request.

### Frozen Spanish texts

`LOGIN_TEXTS`:

| Key | Text |
|---|---|
| `wrongCredentials` | `Credenciales incorrectas` (fallback; the backend `message` takes priority) |
| `throttled` | `Demasiados intentos. Espera un minuto antes de volver a intentarlo.` |
| `generic` | `No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.` |
| `unverified` | `Tu email aún no está verificado. Revisa tu correo y pulsa el enlace de verificación.` |
| `resendSent` | `Te hemos enviado un nuevo correo de verificación.` |
| `alreadyVerified` | `Tu cuenta ya está activada. Inicia sesión de nuevo.` |
| `resendExpired` | `Vuelve a iniciar sesión para reenviar el correo.` |
| `resendThrottled` | `Espera un minuto antes de volver a intentarlo.` |
| `forgotHelp` | `Para crear una nueva contraseña, usa «He olvidado mi contraseña» en la web de TodoTest y vuelve a iniciar sesión aquí.` |

`LOGIN_LABELS` (from the reference panel and spec §3):

| Key | Text |
|---|---|
| `title` | `Iniciar sesión` |
| `email` | `Email` |
| `password` | `Contraseña` |
| `forgot` | `¿Olvidaste la contraseña?` |
| `submit` | `Iniciar sesión` |
| `resend` | `Reenviar correo` |
| `noAccount` | `¿No tienes cuenta?` |
| `register` | `Regístrate` |

Unchanged texts on the existing screens: the access button "Iniciar sesión con e-mail"; the signed-in view's "Sesión iniciada" / "Has iniciado sesión. Usuario n.º {id}." / "Cerrar sesión".

### Mock (`scripts/mock-api.mjs`, shared, byte-identical)

Routes:
- `POST /api/v1/login`
- `POST /api/v1/users/me/email-verification`
- `GET /__mock/requests`: the request log, outside `/api/v1`.

Both POST routes are rate-limited with `MOCK_RATE_LIMIT` (default 20/min per IP and path).

Login rules, in order:
1. 422 for field errors, reported together:
   - email not a string or blank → `email: ["El campo email es obligatorio."]`
   - email with no `@` → `email: ["El campo email debe ser una dirección de correo válida."]`
   - password not a string or `""` → `password: ["El campo password es obligatorio."]`
2. Fixed scenario by the local part of the email, compared lowercased after trimming (any domain).
3. Stateful account from `accounts`, keyed by the trimmed, lowercased email.
4. Otherwise 401.

Texts:
- 401 → `{code: 10, message: "Credenciales incorrectas"}`
- 403 → `{token, code: 11, message: "Email no verificado"}`
- 429 → `{message: "Too Many Attempts."}`
- 500 → `{message: "Error interno"}`

| Local part | Password | Login | Resend with its 403 token |
|---|---|---|---|
| `mock-login` | `mock-password1` | 200 `{id: 9201, token}` (a mock session usable by `/logout`); other password → 401 | — |
| `mock-unverified` | `mock-password1` | 403 (new limited token each time); other password → 401 | 204 |
| `mock-unverified-activated` | `mock-password1` | 403 | 400 `{code: 12, message: "Cuenta ya activada"}` |
| `mock-unverified-429` | `mock-password1` | 403 | 429 |
| `mock-unverified-500` | `mock-password1` | 403 | 500 `{message: "Error interno"}` |
| `mock-login-429` | any | 429 | — |
| `mock-login-500` | any | 500 | — |

Stateful:
- An account created by `/register/email` in this process logs in as unverified with its own password (403), as in Laravel; its resend gives 204.
- A wrong password gives 401.
- Social accounts (`password: null`) give 401.
- No stateful account is verified.

Resend rules, in order:
1. `Authorization: Bearer` missing or unknown → 401 `{code: 13, message: "No autenticado"}`.
2. Bearer is a full session token → 400 code 12 (already verified).
3. `site` not in `es|cl|fl` → 422 `{message, errors: {site: ["Site desconocido."]}}`.
4. The scenario of the limited token.

Limited tokens:
- Format `mock-limited-<16 hex>`, kept in a `Map` token → scenario.
- Accepted only by the resend route; they are never sessions.
- `/logout` with a limited token → 403 `{code: 11, message: "Email no verificado"}` (new branch in `handleLogout`).

Request log:
- In-memory list of `{method, path, status}` for every request except `/__mock/requests` itself. Capped at the last 1000 entries. No bodies, headers or tokens.
- `GET /__mock/requests` → 200 `{requests: [...]}`.
- `GET /__mock/requests?path=/api/v1/users/me/email-verification` filters by exact path.
- CORS adds `GET` to `Access-Control-Allow-Methods`.
- The existing `console.log` line (`METHOD path → status`) also stays.
- demos-react device tests can count resends with `curl http://localhost:8001/__mock/requests?path=/api/v1/users/me/email-verification` (inside the Docker network) or with `docker logs`.

---

## Task 1: Login and resend contract (shared `contract.ts`)

**Files:**
- Modify: `src/lib/signup/contract.ts` (`postJsonWith` signature at :69-96; new section appended at the end)
- Create: `tests/login-contract.test.mjs`

**Interfaces:**
- Produces: everything in the `contract.ts` table above.

- [ ] **Step 1: Write the failing tests** in `tests/login-contract.test.mjs` (import `* as c from "../src/lib/signup/contract.ts"`). Use a `fetchImpl` stub that records `(url, init)` and returns `new Response(body, {status})`.
  - `buildLoginPayload envía solo email y password tal cual`: `deepEqual(c.buildLoginPayload(" A@b.c ", ""), { email: " A@b.c ", password: "" })`.
  - `buildEmailVerificationPayload envía solo site`: `deepEqual(c.buildEmailVerificationPayload("cl"), { site: "cl" })`.
  - `interpretLogin 200`:
    - `(200, {id: 7, token: "t"})` → session `{id: 7, token: "t"}`
    - `(200, {id: "7", token: "t"})`, `(200, {id: 7})` and `(200, null)` → generic.
  - `interpretLogin 401`:
    - `(401, {code: 10, message: "Credenciales incorrectas"})` → `{kind: "wrongCredentials", message: "Credenciales incorrectas"}`
    - `(401, null)` → message null.
  - `interpretLogin 403`:
    - `(403, {token: "L", code: 11, message: "Email no verificado"})` → `{kind: "unverified", token: "L", message: "Email no verificado"}`
    - `(403, {code: 11})`, `(403, {token: "", code: 11})`, `(403, {token: "L", code: 13})` and `(403, null)` → generic.
  - `interpretLogin 422/429/otros`:
    - `(422, {errors: {email: ["x"]}})` → fields `{email: ["x"]}`
    - `(422, {})` → generic
    - `(429, {message: "Too Many Attempts."})` → `{kind: "throttled"}`
    - `(500, null)` and `(418, {})` → generic.
  - `interpretEmailVerification`:
    - 204 → sent
    - `(400, {code: 12})` → alreadyVerified; `(400, {code: 1})` → generic
    - 401 → expired
    - 429 → throttled
    - 422 and 500 → generic.
  - `postJsonWith añade cabeceras extra`: `c.postJsonWith("http://x/api/", c.EMAIL_VERIFICATION_PATH, {site: "es"}, stub(204, ""), c.interpretEmailVerification, {Authorization: "Bearer L"})`. Expect:
    - outcome sent
    - URL `"http://x/api/users/me/email-verification"`
    - headers deepEqual `{"Content-Type": "application/json", Accept: "application/json", Authorization: "Bearer L"}`
    - `credentials` `"omit"`
    - body `'{"site":"es"}'`.
  - `postJsonWith sin cabeceras extra no cambia`: same call without `headers` → headers deepEqual `{"Content-Type": "application/json", Accept: "application/json"}`.
  - `postJsonWith con 5xx no JSON o red caída → genérico`:
    - stub `(502, "<html>")` with `interpretLogin` → generic
    - a stub that rejects → generic.
  - `rutas congeladas`: `LOGIN_PATH === "/login"`, `EMAIL_VERIFICATION_PATH === "/users/me/email-verification"`.
- [ ] **Step 2: Run to verify they fail.** Run `npm test`. Expected: the new file fails (missing exports); every existing test still passes.
- [ ] **Step 3: Implement** the exports in `contract.ts` with the exact signatures above, in a new section `// --- Inicio de sesión por email (demos-email-login) ---` after the logout section. Reuse `sessionOf`, `messageOf`, `parseErrors`, `isRecord`, `isFilledString`. In `postJsonWith`, add `headers?: Record<string, string>` as the last parameter and spread it after the two existing headers. Update the header comment of the file to mention login.
- [ ] **Step 4: Run to verify they pass.** Run `npm test`. Expected: all pass (existing count + new).
- [ ] **Step 5: Commit.** `git add src/lib/signup/contract.ts tests/login-contract.test.mjs && git commit -m "feat(login): contrato compartido de /login y del reenvío de verificación"`

## Task 2: Login screen state and single resend (shared `login-flow.ts`)

**Files:**
- Create: `src/lib/signup/login-flow.ts`
- Create: `tests/login-flow.test.mjs`

**Interfaces:**
- Consumes: types `LoginOutcome`, `EmailVerificationOutcome`, `SocialSession`, `FieldErrorMap` from Task 1 (`import type` only).
- Produces: everything in the `login-flow.ts` table above.

- [ ] **Step 1: Write the failing tests** in `tests/login-flow.test.mjs` (import `* as f from "../src/lib/signup/login-flow.ts"`). `F0 = f.initialLoginState`.
  - `textos y etiquetas congelados en M2`: `deepEqual(f.LOGIN_TEXTS, {...})` and `deepEqual(f.LOGIN_LABELS, {...})`, with every value from the tables above.
  - `initialLoginState`: deepEqual `{view: "form", errors: {}, notice: null, unverified: null, resent: []}`.
  - `normalizeLoginEmail`: `" Ana@Example.COM "` → `"ana@example.com"`.
  - `afterLogin sesión`: `{kind: "session", session: {id: 9201, token: "t"}}` → `{view: "signedIn", session: {id: 9201, token: "t"}}`.
  - `afterLogin 401 con y sin mensaje`:
    - `wrongCredentials` with message `"X"` → notice `{kind: "error", message: "X"}`
    - message null → `"Credenciales incorrectas"`
    - errors `{}` and unverified null in both cases.
  - `afterLogin 403 guarda token y email normalizado`: `afterLogin(F0, " Ana@X.com", {kind: "unverified", token: "L1", message: null})` → `unverified` deepEqual `{email: "ana@x.com", token: "L1", notice: null}`, notice null.
  - `afterLogin 422, 429 y genérico limpian el estado no verificado`: starting from a state with `unverified` set:
    - fields → `errors` set, notice null
    - throttled → notice `{error, "Demasiados intentos. Espera un minuto antes de volver a intentarlo."}`
    - generic → notice `{error, generic}`
    - unverified null in all three.
  - `RF3: un nuevo 403 del mismo email no reinicia el contador`: S1 = afterLogin(403 "L1"); S2 = afterResend(S1, "ana@x.com", sent); S3 = afterLogin(S2, "ANA@x.com ", 403 "L2"). Expect `S3.unverified.token === "L2"`, `S3.resent` deepEqual `["ana@x.com"]`, `resendDecision(S3) === "simulate"`.
  - `resendDecision`:
    - F0 → `"none"`
    - after a 403 → `"request"`
    - after a `sent` → `"simulate"`.
  - `RF2: otro email tiene su propio reenvío real`: after `sent` for `ana@x.com`, `afterLoginEmailChange` then afterLogin 403 for `"bea@x.com"` → `"request"`; afterLogin 403 for `" ANA@X.COM"` → `"simulate"`.
  - `RF1: un reenvío fallido no consume el real`: for each outcome `throttled`, `generic` (500/network), `expired` and `alreadyVerified`, `resent` stays `[]`. After `throttled`/`generic`, `resendDecision` is still `"request"`.
  - `afterResend avisos`:
    - sent → unverified.notice `{info, "Te hemos enviado un nuevo correo de verificación."}`
    - throttled → `{error, "Espera un minuto antes de volver a intentarlo."}`
    - generic → `{error, generic}`
    - alreadyVerified → unverified null, notice `{info, "Tu cuenta ya está activada. Inicia sesión de nuevo."}`
    - expired → unverified null, notice `{error, "Vuelve a iniciar sesión para reenviar el correo."}`.
  - `afterResend de un email que ya no está en pantalla`: from a state whose unverified email is `bea@x.com`, `afterResend(s, "ana@x.com", sent)` adds `ana@x.com` to `resent` and leaves `unverified` untouched; `afterResend(s, "ana@x.com", throttled)` returns a deep-equal state.
  - `afterLoginEmailChange`: drops `unverified`, keeps `resent`, `errors` and `notice`.
  - `el simulado es un sent sin petición`: `afterResend(S, S.unverified.email, {kind: "sent"})` twice → `resent` has one entry and the notice is the sent text.
- [ ] **Step 2: Run to verify they fail.** Run `npm test`. Expected: the new file fails (module not found); everything else passes.
- [ ] **Step 3: Implement `login-flow.ts`** with the exact exports, transition rules and texts above. Header comment: pure module, type-only imports, tokens only in memory, shared byte-identically with demos-react.
- [ ] **Step 4: Run to verify they pass.** Run `npm test`. Expected: all pass.
- [ ] **Step 5: Commit.** `git add src/lib/signup/login-flow.ts tests/login-flow.test.mjs && git commit -m "feat(login): estado de la pantalla y reenvío real único (módulo compartido)"`

## Task 3: Mock routes, request log and README

**Files:**
- Modify: `scripts/mock-api.mjs` (header comment :1-8; paths/limits :12-34; CORS :46-50; `handleLogout` :299-304; `HANDLERS` :476-485; request dispatch :487-513)
- Modify: `README.md` (new subsection "Inicio de sesión por email (demos-email-login)" after Apple, before "Tests")
- Create: `e2e/email-login-mock.spec.ts` (API only; uses `test`/`expect` from `@playwright/test` and its `request` fixture)

**Interfaces:**
- Produces: the mock routes, scenario keys and request log in "Final names / Mock". Task 4's e2e relies on them.

- [ ] **Step 1: Write the failing API tests** in `e2e/email-login-mock.spec.ts`. `API = "http://localhost:8011/api/v1"`, `LOG = "http://localhost:8011/__mock/requests"`. Each test uses fresh tokens.
  - `login verificado → 200 y la sesión sirve para /logout`: `mock-login@example.com`/`mock-password1` → 200, `id === 9201`, token string; `/logout` with Bearer → 204.
  - `login: contraseña incorrecta y email desconocido → 401 código 10`: both bodies deepEqual `{code: 10, message: "Credenciales incorrectas"}`.
  - `login 422 juntos`: `{}` → 422 with `errors.email` and `errors.password`; `{email: "sin-arroba", password: "x"}` → `errors.email` `["El campo email debe ser una dirección de correo válida."]`.
  - `login con email con espacios y mayúsculas encuentra la cuenta`: `" MOCK-LOGIN@Example.com "` → 200.
  - `login 429 y 500`: `mock-login-429@…` → 429 `{message: "Too Many Attempts."}`; `mock-login-500@…` → 500.
  - `no verificado: 403 sin id; el token solo sirve para el reenvío`: `mock-unverified@…` → 403 with keys exactly `["code", "message", "token"]` (sorted), code 11. Resend with that Bearer and `{site: "es"}` → 204 with an empty body. `/logout` with it → 403 code 11.
  - `reenvío: 400 código 12, 429 y 500 por escenario`: `-activated` → 400 `{code: 12, message: "Cuenta ya activada"}`; `-429` → 429; `-500` → 500.
  - `reenvío: sin Bearer o desconocido → 401 código 13; sin site → 422; token de sesión → 400`.
  - `cuenta creada con /register/email entra como no verificada`: register a unique es account (same payload shape as the e2e sign-up). Then: login with its password → 403; with another password → 401.
  - `cuenta social (password null) → 401`: stateful Google complete via `/register/google` with `unsignedJwt({sub, email, email_verified: true, name: "X"})` + `/register/google/complete` (valid cl payload), then login with that email → 401. Copy the `unsignedJwt` helper import from `./fixtures`.
  - `registro de peticiones`: read the count from `GET LOG?path=/api/v1/users/me/email-verification`; send one resend; the count increases by exactly 1; the entry is `{method: "POST", path: "/api/v1/users/me/email-verification", status: 204}`. `JSON.stringify` of the whole log does not contain the limited token.
- [ ] **Step 2: Run to verify they fail.** Run `npx playwright test e2e/email-login-mock.spec.ts`. Expected: FAIL (404 on `/login`).
- [ ] **Step 3: Implement the mock** per "Final names / Mock". Keep the existing structure:
  - `LOGIN_PATH`, `EMAIL_VERIFICATION_PATH` and `REQUESTS_PATH = "/__mock/requests"`; both POST paths in `LIMITS`.
  - `FIXED_LOGIN` table keyed by local part (own keys only: `Object.hasOwn`).
  - `limited` Map; `handleLogin(b)`; `handleEmailVerification(b, req)`.
  - In `handleLogout`, check limited tokens before the session check.
  - Log entries are pushed in `done()`. Answer `GET REQUESTS_PATH` before the POST-only check.
  - `session(id)` is reused for 200.
  - Never log bodies or tokens.
- [ ] **Step 4: Run to verify they pass.** Run `npx playwright test e2e/email-login-mock.spec.ts`. Expected: PASS.
- [ ] **Step 5: Document** the routes, scenario table, stateful rules, limited tokens and request log in `README.md`, in the style of the Google/Apple subsections. Mention that `/logout` with a limited token returns 403.
- [ ] **Step 6: Commit.** `git add scripts/mock-api.mjs README.md e2e/email-login-mock.spec.ts && git commit -m "feat(mock): /login, reenvío de verificación y registro de peticiones"`

## Task 4: Web login screen, routes and access button

**Files:**
- Modify: `src/lib/signup/api.ts` (add two wrappers)
- Modify: `src/components/signup/EmailField.tsx` (optional `label` prop, default `"Email*"`, so sign-up is unchanged)
- Create: `src/components/signup/login/EmailLoginScreen.tsx` (client)
- Create: `src/app/es/iniciar-sesion/page.tsx`, `src/app/cl/iniciar-sesion/page.tsx`, `src/app/fl/iniciar-sesion/page.tsx`
- Modify: `src/components/signup/AccessScreen.tsx:31-36` (email button → `Link`; update header comment)
- Modify: `e2e/fixtures.ts` (token collector also reads `/login` responses)
- Create: `e2e/email-login.spec.ts`

**Interfaces:**
- Consumes:
  - Task 1: `postJsonWith`, `buildLoginPayload`, `interpretLogin`, `buildEmailVerificationPayload`, `interpretEmailVerification`, `LOGIN_PATH`, `EMAIL_VERIFICATION_PATH`.
  - Task 2: all of `login-flow.ts`.
  - Existing: `SignedInView`, `postLogout`, `PasswordField`, `PrimaryButton`, `ScreenHeader`, `Country`.
- Produces:
  - `postLogin(email: string, password: string): Promise<LoginOutcome>`
  - `postEmailVerificationResend(token: string, site: Country): Promise<EmailVerificationOutcome>`
  - `EmailLoginScreen({ site }: { site: Country })`
  - routes `/{es,cl,fl}/iniciar-sesion` with metadata titles `Iniciar sesión · España`, `Iniciar sesión · Chile`, `Iniciar sesión · Estados Unidos`.

Screen behaviour (decisions the implementer cannot infer):
- State: `useReducer`-free `useState<LoginState>(initialLoginState)`, `email`/`password` field values, `pending`, `showHelp`, and an `inFlight` ref shared by login, resend and logout (the same `guarded` shape as `GoogleFlow`).
- The form has `noValidate` and calls `preventDefault`. Submit captures `email` and `password`, clears the password immediately (as `GoogleLinkScreen`), calls `postLogin`, then `setState(afterLogin(cur, email, outcome))`.
- The inputs sit in `<fieldset disabled={pending}>`. Editing the email calls `setState(afterLoginEmailChange)` only when `unverified` is set.
- "Reenviar correo" calls `resendDecision`:
  - `"simulate"`: apply `afterResend(s, s.unverified.email, {kind: "sent"})` with no request and no pending state.
  - `"request"`: guarded `postEmailVerificationResend(token, site)`, then `afterResend(cur, email, outcome)` with the email captured at the press.
- Header: `ScreenHeader title={LOGIN_LABELS.title} onBack={() => router.push(`/${site}`)} backDisabled={pending}`.
- Layout follows the reference panel.
  - Card: `EmailField label="Email"`; `PasswordField id="password" label="Contraseña" autoComplete="current-password"`; the forgot toggle `aria-controls="login-forgot-help"` shows `LOGIN_TEXTS.forgotHelp`; the form notice; the unverified panel; `PrimaryButton` "Iniciar sesión".
  - Below the card: "¿No tienes cuenta? Regístrate" → `/${site}/registro`.
- Notices:
  - The form notice and the unverified panel's notice use `role="alert"` for `error` and `role="status"` for `info`.
  - 422 messages for keys other than `email`/`password` are listed in the form notice area.
  - The unverified panel (`data-testid="login-unverified"`) shows `LOGIN_TEXTS.unverified`, the "Reenviar correo" button and its notice.
- Signed in: render `SignedInView` in place. Logout = guarded `postLogout(token)`, then `setState(initialLoginState)` + `router.push("/")`.
- Nothing is written to `console`, storage or the URL.

- [ ] **Step 1: Write the failing e2e** `e2e/email-login.spec.ts` (fixtures `test`, `expect`, `API`, `notice` from `./fixtures`). Also extend the fixture collector so its URL check matches `/register/google` **or** `/login`, which keeps C-AC5 automatic. Every test also collects `console` messages and asserts none contains a collected token or `mock-password1`. `PW = "mock-password1"`.
  - L1 (×es, cl, fl) `acceso → iniciar sesión → atrás y Regístrate`:
    - on `/{site}`, click link "Iniciar sesión con e-mail" → URL `/{site}/iniciar-sesion`, heading "Iniciar sesión"
    - "Volver" → `/{site}`
    - back on the login page, link "Regístrate" → `/{site}/registro`.
  - L2 `verificado entra y cierra sesión`:
    - `/es/iniciar-sesion`, `mock-login@example.com` + PW
    - request body deepEqual `{email: "mock-login@example.com", password: PW}`
    - "Sesión iniciada" and "Usuario n.º 9201"
    - "Cerrar sesión" → exactly one `/logout` with `Bearer <token>`, URL `/`.
  - L3 `contraseña incorrecta: error, contraseña vacía y reintento`:
    - alert "Credenciales incorrectas"; `#password` value `""`; `#email` keeps the value
    - retry with PW → "Sesión iniciada".
  - L4 `vacío → 422 por campo`: submit empty → exactly 1 `/login` request; errors under `#email` and `#password` (`aria-invalid="true"`).
  - L5 `429, 500, red y respuesta mal formada → textos`:
    - `mock-login-429@…` → throttle text
    - `mock-login-500@…` → generic text
    - `page.route("**/login", abort)` → generic
    - `page.route` fulfilling `200 {}` → generic and no "Sesión iniciada"
    - `#password` is `""` after each.
  - L6 `no verificado: aviso, un reenvío real y luego simulado`:
    - `mock-unverified@example.com` → panel with the unverified text
    - press "Reenviar correo" 3 times (awaiting the success text each time) → exactly 1 browser request to `/users/me/email-verification`, with `Bearer <403 token>` and body `{site: "es"}`
    - the mock log count for that path increases by exactly 1; the success text is visible.
  - L7 `RF2/RF3`:
    - after L6's flow, log in again with `" MOCK-Unverified@Example.com"` → panel; press → still no new request
    - change the email to a stateful account registered via `page.request` in the test → 403 → press → 1 new real request (204).
  - L8 `RF1: reenvío fallido no consume`:
    - `mock-unverified-429@…`: press → throttle text "Espera un minuto antes de volver a intentarlo."; press again → a second real request.
    - `mock-unverified@…` with the first resend aborted by `page.route` (`route.abort()` once, then `route.continue()`) → generic, then press → real 204 and the success text (2 requests total).
  - L9 `400 código 12`: `mock-unverified-activated@…` → press → "Tu cuenta ya está activada. Inicia sesión de nuevo." and the panel is gone.
  - L10 `editar el email borra el aviso`: after a 403, type one character in `#email` → the panel is gone.
  - L11 `RF4: doble clic`:
    - `page.route("**/login")` delays 500 ms then continues; `dblclick` "Iniciar sesión" → exactly 1 `/login` request; while pending, "Volver" is disabled.
    - Same for "Reenviar correo" (delayed route) → exactly 1 resend request.
  - L12 `¿Olvidaste la contraseña? muestra la ayuda`: the toggle shows `LOGIN_TEXTS.forgotHelp` with no request.
- [ ] **Step 2: Run to verify they fail.** Run `npx playwright test e2e/email-login.spec.ts`. Expected: FAIL (no link, 404 route).
- [ ] **Step 3: Implement** `api.ts` wrappers, the `EmailField` label prop, `EmailLoginScreen`, the three pages and the `AccessScreen` link with the behaviour above. The link keeps the `outlined` class, `MailIcon` and the text "Iniciar sesión con e-mail", and drops `title="Próximamente"`. `AccessScreen` stays a Server Component.
- [ ] **Step 4: Run to verify they pass.** Run `npx playwright test e2e/email-login.spec.ts`, then `npm run lint`. Expected: PASS, 0 lint errors.
- [ ] **Step 5: Commit.** `git add src/lib/signup/api.ts src/components/signup/EmailField.tsx src/components/signup/login src/app/es/iniciar-sesion src/app/cl/iniciar-sesion src/app/fl/iniciar-sesion src/components/signup/AccessScreen.tsx e2e/fixtures.ts e2e/email-login.spec.ts && git commit -m "feat(login): pantalla Iniciar sesión por email en es, cl y fl"`

## Task 5: Full verification and report

**Files:** none (a docs fix only if verification reveals one).

- [ ] **Step 1:** `npm test`. Expected: all unit tests pass. Record the exact count.
- [ ] **Step 2:** `npm run lint`. Expected: 0 problems.
- [ ] **Step 3:** `npm run build`. Expected: success; the route list shows `/es/iniciar-sesion`, `/cl/iniciar-sesion`, `/fl/iniciar-sesion`.
- [ ] **Step 4:** `npm run test:e2e` (all specs). Expected: email-signup, google-access, google-complete, google-link, google-stateful, email-login-mock and email-login all green. This proves the Google, Apple-contract and sign-up suites stay green (C-AC5). Ports 3100 and 8011 must be free.
- [ ] **Step 5: Runtime smoke.**
  - Rebuild with `npm run build` (the e2e build overwrote `.next`).
  - Start `npx next start -p <free port>`.
  - `curl` `/es` and check that it contains `href="/es/iniciar-sesion"`.
  - `curl` `/cl/iniciar-sesion` and check that it contains "Iniciar sesión" and "Regístrate".
  - Stop the server.
- [ ] **Step 6:** `git status` is clean. Report `TESTED` to `orchestrator` with:
  - DN_COMMIT (the last commit)
  - the files demos-react must copy byte-identically: `src/lib/signup/contract.ts`, `src/lib/signup/login-flow.ts`, `scripts/mock-api.mjs`, plus the tests `tests/login-contract.test.mjs` and `tests/login-flow.test.mjs` to port
  - the exact commands and results.

## C-AC and Review Focus mapping

| Item | Covered by |
|---|---|
| C-AC1 button, back, Regístrate (es/cl/fl) | Task 4 L1 |
| C-AC2 verified → signed in → one `/logout` → home | Task 3 mock test, Task 4 L2 |
| C-AC3 401 + password cleared + retry; 422; 429; 500/network | Task 1 units, Task 4 L3–L5 |
| C-AC4 unverified, one real resend (browser count + mock log), simulated presses, failure does not consume, 400 code 12, email edit clears | Task 2 units, Task 3 log test, Task 4 L6–L10 |
| C-AC5 no token/password leak; other suites green | fixture extension + console check (Task 4), Task 5 Step 4 |
| C-AC6 byte-identical copies | demos-react (R1); DN_COMMIT and file list from Task 5 |
| RF1 / RF2 / RF3 | Task 2 units + Task 4 L8 / L7 / L7 |
| RF4 double click, back disabled | Task 4 L11 |
| RF5 malformed responses | Task 1 units + Task 4 L5 |

## Rate limits in e2e

- `playwright.config.ts` already starts the mock with `MOCK_RATE_LIMIT=10000` on :8011 and `reuseExistingServer: false`. The new POST routes use the same `LIMITS` mechanism, so real throttling never triggers in e2e. The mock starts fresh on every run.
- 429 behaviour is exercised only through the fixed `mock-login-429` / `mock-unverified-429` keys.
- Stateful tests use unique emails (`Date.now()`), so suites do not interfere.
- No config change is needed.

## Effort

About 1.5–2 days: Task 1 0.25 d, Task 2 0.25 d, Task 3 0.5 d, Task 4 0.5–0.75 d, Task 5 0.25 d.

## Risks

- **Shared-name churn:** demos-react copies `contract.ts`, `login-flow.ts` and the mock byte-identically. Any rename after M2 goes back to the orchestrator.
- **`postJsonWith` change:** it is additive. It is covered by an explicit "no extra headers" test, and all existing callers keep passing.
- **Mock log endpoint:** it is a new GET route outside `/api/v1`. It exposes only method, path and status. demos-react must reach it inside Docker (port mapping as for the API).
- **Session token on the resend route:** the mock answers 400 code 12 (a best guess of Laravel behaviour for a verified user). It is not exercised by the clients.
- **No timeout on login/resend fetch:** this matches the existing register/Google calls; a hung request leaves the screen pending. Logout keeps its 5 s timeout.
- **e2e duration:** two new specs add to the build-once run. The specs stay serial (`workers: 1`).

## Rollback

All changes are additive on `feature/demos-email-login`. Revert the D1 commits or discard the branch. The `AccessScreen` link reverts to the inert button.

## Open points for M2

- None blocking. Names, keys, texts and the log mechanism above are proposed for freezing. The mock 422 email texts are mock-only (Laravel's localized texts may differ; the clients show whatever the backend sends).
