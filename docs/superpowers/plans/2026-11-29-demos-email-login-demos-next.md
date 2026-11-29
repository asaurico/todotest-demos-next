# demos-email-login (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Feature / tasks:** `demos-email-login`, M1-D (this plan), D1 (implementation). Status: PLANNED, aligned at M2 (2026-11-29) with Amendment 1. Not approved for implementation. Code changes are allowed only after the M3 approval relayed by `orchestrator`.

Names from 9aca2fd are frozen (status.md M2-1..M2-3). Amendment 1 only adds:
- a 10 s timeout on login, resend and forgot-password
- the in-place recovery view with `POST /forgot-password`
- the mock forgot-password route
- C-AC7 and C-AC8.

The only change to a frozen name is that `LOGIN_TEXTS.forgotHelp` is dropped, because spec §6.5 replaces the help text (confirmed in M2-10).

All Amendment 1 names are FROZEN (M2-10). The mock 422 texts of the new routes match the real backend (M2-11).

**Goal:** The "Iniciar sesión con e-mail" button on `/es`, `/cl`, `/fl` opens `/{site}/iniciar-sesion`. That screen:
- signs a user in with `POST /login` and shows "Sesión iniciada" in place
- handles unverified accounts with one real `POST /users/me/email-verification` resend per email
- offers an in-place recovery view that calls `POST /forgot-password` and always shows the same text.

The mock gets the three routes and a request log.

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
- Forgot password: `POST /forgot-password`, body exactly `{email, site}` as typed. Valid input always gets 204 with an empty body (spec §6.8); the UI shows the same text for every email. Repeated sends are allowed.
- Timeout (spec §6.3/§6.5): login, resend and forgot-password abort after `LOGIN_TIMEOUT_MS = 10000`, and the result is the generic outcome. A timed-out resend does not consume the real resend. Register, Google and Apple calls have no timeout (unchanged). Logout keeps 5 s.
- Recovery does not touch `LoginState` (unverified panel, resend counter). Returning to the form keeps the email typed in the recovery view.
- Every login response clears the password field. The email is kept.
- One request at a time on the screen, shared by all buttons (login, resend, forgot, logout). A synchronous ref guard, disabled inputs and the back arrow are all disabled while a request is pending.
- Logout keeps the existing pattern: one `postLogout`, then always clear the session and `router.push("/")`.
- Google, Apple and email sign-up behaviour and their suites stay unchanged. Existing test files are not edited. The only helper change is the additive token collector in `e2e/fixtures.ts`.
- `contract.ts` and `google-flow.ts` keep every existing export byte-for-byte. The `postJsonWith` change is two new optional trailing parameters, `headers` and `timeoutMs`.
- Code comments are in Spanish. No new dependencies.
- No new Next.js API. The pages follow the `/{site}/registro` pattern: a Server Component with `metadata` renders one client component. Bundled docs consulted: `01-app/01-getting-started/04-linking-and-navigating.md`, `05-server-and-client-components.md`, `03-api-reference/05-config/01-next-config-js/cacheComponents.md`. No data fetching on the server, so caching semantics are unaffected.
- Frozen Spanish texts are listed under "Final names", exactly as the spec gives them.

## Review Focus

1. A real resend that fails (429, 500, network) leaves the counter untouched, so the next press sends a real request again. Tests: unit `afterResend` (Task 2) and e2e L8 (Task 4).
2. The email changes between presses: a different normalised email gets its own real resend, and the same email with other case or spaces stays simulated. Tests: unit `resendDecision` (Task 2) and e2e L7 (Task 4).
3. Logging in again with the same unverified email returns a new 403 token, but the counter is kept and the next press is simulated. Tests: unit `afterLogin` (Task 2) and e2e L7 (Task 4).
4. A double click on "Iniciar sesión" or "Reenviar correo" sends exactly one request, and back is disabled while pending. Test: e2e L11 (Task 4).
5. Malformed responses → generic text, no session, password cleared. Cases: 200 without a numeric `id` or token, 403 without a token or with another code, a non-JSON 5xx, a network error. Tests: unit interpreters (Task 1) and e2e L5 (Task 4).

Amendment 1 additions (not in the global Review Focus, but most likely to bite):

6. A request that hangs past 10 s → generic text, button usable again; a timed-out resend leaves the next press real. Tests: unit `postJsonWith` timeout (Task 1) and e2e L16 (Task 4).
7. The email is changed in the recovery view and the user goes back to the form while an unverified panel is open:
   - The panel must not keep a token bound to another email: it is dropped if the normalised email differs and kept if it is equal.
   - The resend counter is kept in both cases.

   Tests: unit `afterForgotReturn` (Task 2) and e2e L15 (Task 4).

---

## Final names (FROZEN at M2, status.md M2-1..M2-3; Amendment 1 additions marked "A1")

### `src/lib/signup/contract.ts` (shared, byte-identical)

| Export | Signature / value |
|---|---|
| `postJsonWith` (changed, additive) | `postJsonWith<T>(baseUrl, path, payload, fetchImpl, interpret, headers?: Record<string, string>, timeoutMs?: number)`. Extra headers are merged after `Content-Type`/`Accept`. A1: with `timeoutMs`, an `AbortController` aborts after that many ms; the timer covers fetch and body read and is cleared in `finally`; abort → `{kind:"generic"}`. Without `timeoutMs` no `signal` is passed (existing callers byte-identical in behaviour). |
| `LOGIN_TIMEOUT_MS` (A1) | `10000`. Used by login, resend and forgot-password only. |
| `FORGOT_PASSWORD_PATH` (A1) | `"/forgot-password"` |
| `buildForgotPasswordPayload` (A1) | `(email: string, site: "es" \| "cl" \| "fl") => Record<string, unknown>`, returns `{ email, site }` with the email as typed |
| `type ForgotPasswordOutcome` (A1) | `{kind:"sent"} \| {kind:"fields"; errors: FieldErrorMap} \| {kind:"throttled"} \| {kind:"generic"}` |
| `interpretForgotPassword` (A1) | `(status: number, body: unknown) => ForgotPasswordOutcome`. 204: `sent`. 422: `parseErrors`, else generic. 429: `throttled`. Anything else (incl. 200): generic. |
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
| `FORGOT_TEXTS` (A1) | frozen messages of the recovery view (table below) |
| `FORGOT_LABELS` (A1) | frozen labels of the recovery view (table below) |
| `type ForgotState` (A1) | `{ errors: FieldErrorMap; notice: LoginNotice \| null }`. Separate from `LoginState`, so recovery cannot touch the unverified panel or the counter. |
| `initialForgotState` (A1) | `{ errors: {}, notice: null }`. The view is reset to it each time it opens. |
| `afterForgot` (A1) | `(s: ForgotState, o: ForgotPasswordOutcome) => ForgotState` |
| `afterForgotReturn` (A1) | `(s: LoginFormState, email: string) => LoginFormState`. Called on "Volver a iniciar sesión" or header back, with the email from the recovery view. Drops `unverified` if `normalizeLoginEmail(email) !== s.unverified.email`; otherwise returns `s` unchanged. `resent` is always kept. |

The web screen keeps the view switch (`"login" | "forgot"`) as local React state. It is not shared, so `LoginState` stays as frozen.

`afterForgot` (A1):
- `sent` → errors `{}`, notice `{info, FORGOT_TEXTS.sent}`.
- `fields` → errors keep only `email`. If any other key is present (e.g. `site`), notice `{error, generic}`; otherwise notice null.
- `throttled` → errors `{}`, notice `{error, FORGOT_TEXTS.throttled}`.
- `generic` (5xx, network, timeout) → errors `{}`, notice `{error, FORGOT_TEXTS.generic}`.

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

A1: `forgotHelp` is removed. Spec §6.5 (Amendment 1) replaces the help-text toggle with the recovery view, so the text would be dead. This is the only change to a frozen name and needs orchestrator confirmation; the alternative is to keep it exported but unused.

`FORGOT_TEXTS` (A1, spec §6.5):

| Key | Text |
|---|---|
| `intro` | `Escribe tu email y te enviaremos un enlace para crear una nueva contraseña.` |
| `sent` | `Si existe una cuenta con este email, te hemos enviado un enlace para crear una nueva contraseña. Revisa tu correo.` |
| `throttled` | `Demasiados intentos. Espera un minuto antes de volver a intentarlo.` |
| `generic` | `No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.` |

`FORGOT_LABELS` (A1):

| Key | Text |
|---|---|
| `title` | `Recuperar contraseña` |
| `email` | `Email` |
| `submit` | `Enviar enlace` |
| `back` | `Volver a iniciar sesión` |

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
- `POST /api/v1/forgot-password` (A1)
- `GET /__mock/requests`: the request log, outside `/api/v1`.

All three POST routes are rate-limited with `MOCK_RATE_LIMIT` (default 20/min per IP and path).

422 shape for the new routes (M2-11: same texts as the real backend, so mock and integration show the same thing):
- `{message, errors}`, where `errors` maps each field to a one-message array.
- `message` is the first error's text. When there are two errors, ` (y 1 error más)` is appended (e.g. `"El email es necesario. (y 1 error más)"`).
- Field order in `errors` and for "first": `email`, then `site` (forgot-password), or `email`, then `password` (login).
- The existing routes keep their current 422 shape.

Forgot-password rules (A1, spec §6.7/§6.8; M2-11 texts from backend M1-B), in order:
1. 422 when either field is invalid. Both fields are validated together, as the backend does (not site-first). Texts:
   - email not a string or blank → `email: ["El email es necesario."]`
   - email with no `@` → `email: ["El email debe ser una dirección válida."]`
   - `site` missing (absent, `null` or `""`) → `site: ["El campo site es requerido."]`
   - `site` present but not in `es|cl|fl` (or not a string) → `site: ["Site desconocido."]`
   - never an "unknown account" message.
2. Fixed scenario by local part (trimmed, lowercased, any domain):
   - `mock-forgot-429` → 429 `{message: "Too Many Attempts."}`
   - `mock-forgot-500` → 500 `{message: "Error interno"}`
3. Otherwise → 204 with an empty body, for any well-formed email, existing or not. There is no state change and nothing about the account is looked up or revealed.

The log counts each request like any other route. No bodies are logged.

Login rules, in order:
1. 422 for field errors, reported together (M2-11 texts from backend RS1, exact, including punctuation):
   - email not a string or blank → `email: ["El email es obligatorio"]` (no final period)
   - email with no `@` → `email: ["El formato del email no es correcto"]` (no final period)
   - password not a string or `""` → `password: ["El campo contraseña es obligatorio. "]` (trailing space after the period, as the backend sends it)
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
  - `rutas congeladas`: `LOGIN_PATH === "/login"`, `EMAIL_VERIFICATION_PATH === "/users/me/email-verification"`, `FORGOT_PASSWORD_PATH === "/forgot-password"`, `LOGIN_TIMEOUT_MS === 10000`.
  - (A1) `buildForgotPasswordPayload envía email tal cual y site`: `deepEqual(c.buildForgotPasswordPayload(" A@b.c", "fl"), { email: " A@b.c", site: "fl" })`.
  - (A1) `interpretForgotPassword`:
    - `(204, null)` → sent
    - `(422, {errors: {email: ["x"]}})` → fields; `(422, {})` → generic
    - `(429, {})` → throttled
    - `(200, {})`, `(500, null)` and `(404, {})` → generic.
  - (A1) `postJsonWith con timeoutMs aborta y da genérico`:
    - The stub returns a promise that never resolves but rejects with an `AbortError` when `init.signal` fires.
    - `postJsonWith(base, c.LOGIN_PATH, {}, hang, c.interpretLogin, undefined, 30)` → `{kind: "generic"}`, settling within 1000 ms.
    - `init.signal` is an `AbortSignal`.
  - (A1) `postJsonWith con timeoutMs y respuesta rápida no aborta`: stub `(204, "")` with `timeoutMs` 1000 → sent. After awaiting 1100 ms, the recorded signal's `aborted === false` (the timer was cleared).
  - (A1) `postJsonWith sin timeoutMs no pasa signal`: the recorded `init.signal === undefined`.
- [ ] **Step 2: Run to verify they fail.** Run `npm test`. Expected: the new file fails (missing exports); every existing test still passes.
- [ ] **Step 3: Implement** the exports in `contract.ts` with the exact signatures above, in a new section `// --- Inicio de sesión por email (demos-email-login) ---` after the logout section.
  - Reuse `sessionOf`, `messageOf`, `parseErrors`, `isRecord`, `isFilledString`.
  - In `postJsonWith`, add `headers?: Record<string, string>` and then `timeoutMs?: number` as trailing parameters, and spread the headers after the two existing ones.
  - With `timeoutMs`, create the `AbortController` and `setTimeout`, pass `signal`, and `clearTimeout` in `finally` after the body is read. The abort lands in the existing `catch` → generic.
  - Update the header comment of the file to mention login and recovery.
- [ ] **Step 4: Run to verify they pass.** Run `npm test`. Expected: all pass (existing count + new).
- [ ] **Step 5: Commit.** `git add src/lib/signup/contract.ts tests/login-contract.test.mjs && git commit -m "feat(login): contrato compartido de /login y del reenvío de verificación"`

## Task 2: Login screen state and single resend (shared `login-flow.ts`)

**Files:**
- Create: `src/lib/signup/login-flow.ts`
- Create: `tests/login-flow.test.mjs`

**Interfaces:**
- Consumes: types `LoginOutcome`, `EmailVerificationOutcome`, `ForgotPasswordOutcome`, `SocialSession`, `FieldErrorMap` from Task 1 (`import type` only).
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
  - (A1) `LOGIN_TEXTS no incluye forgotHelp`: `"forgotHelp" in f.LOGIN_TEXTS === false`. This is covered by the frozen deepEqual.
  - (A1) `textos de recuperación congelados`: `deepEqual(f.FORGOT_TEXTS, {...})` and `deepEqual(f.FORGOT_LABELS, {...})` with the tables above. `initialForgotState` deepEqual `{errors: {}, notice: null}`.
  - (A1) `afterForgot`:
    - sent → `{errors: {}, notice: {kind: "info", message: FORGOT_TEXTS.sent}}`
    - sent twice → same state (repeat allowed)
    - fields `{email: ["m"]}` → errors `{email: ["m"]}`, notice null
    - fields `{site: ["s"]}` → errors `{}`, notice `{error, generic}`
    - fields `{email: ["m"], site: ["s"]}` → errors `{email: ["m"]}`, notice `{error, generic}`
    - throttled → `{error, "Demasiados intentos. Espera un minuto antes de volver a intentarlo."}`
    - generic → `{error, generic}`.
  - (A1) `afterForgotReturn`, with S = state after a 403 for `ana@x.com` and a `sent`:
    - `afterForgotReturn(S, " ANA@x.com")` deepEqual S
    - `afterForgotReturn(S, "bea@x.com")` → unverified null and `resent` `["ana@x.com"]`
    - `afterForgotReturn(F0, "x@y.z")` deepEqual F0.
  - (A1) `un reenvío con tiempo agotado no consume`: the timeout reaches `afterResend` as `{kind: "generic"}`, so `resent` stays `[]` and `resendDecision === "request"`. This is the same assertion as RF1, named for C-AC8.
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
  - `login 422 juntos con los textos del backend`:
    - `{}` → 422 deepEqual `{message: "El email es obligatorio (y 1 error más)", errors: {email: ["El email es obligatorio"], password: ["El campo contraseña es obligatorio. "]}}`
    - `{email: "sin-arroba", password: "x"}` → deepEqual `{message: "El formato del email no es correcto", errors: {email: ["El formato del email no es correcto"]}}`
    - `{email: "a@b.c", password: ""}` → `errors` deepEqual `{password: ["El campo contraseña es obligatorio. "]}`, with the trailing space.
  - `login con email con espacios y mayúsculas encuentra la cuenta`: `" MOCK-LOGIN@Example.com "` → 200.
  - `login 429 y 500`: `mock-login-429@…` → 429 `{message: "Too Many Attempts."}`; `mock-login-500@…` → 500.
  - `no verificado: 403 sin id; el token solo sirve para el reenvío`: `mock-unverified@…` → 403 with keys exactly `["code", "message", "token"]` (sorted), code 11. Resend with that Bearer and `{site: "es"}` → 204 with an empty body. `/logout` with it → 403 code 11.
  - `reenvío: 400 código 12, 429 y 500 por escenario`: `-activated` → 400 `{code: 12, message: "Cuenta ya activada"}`; `-429` → 429; `-500` → 500.
  - `reenvío: sin Bearer o desconocido → 401 código 13; sin site → 422; token de sesión → 400`.
  - `cuenta creada con /register/email entra como no verificada`: register a unique es account (same payload shape as the e2e sign-up). Then: login with its password → 403; with another password → 401.
  - `cuenta social (password null) → 401`: stateful Google complete via `/register/google` with `unsignedJwt({sub, email, email_verified: true, name: "X"})` + `/register/google/complete` (valid cl payload), then login with that email → 401. Copy the `unsignedJwt` helper import from `./fixtures`.
  - `registro de peticiones`: read the count from `GET LOG?path=/api/v1/users/me/email-verification`; send one resend; the count increases by exactly 1; the entry is `{method: "POST", path: "/api/v1/users/me/email-verification", status: 204}`. `JSON.stringify` of the whole log does not contain the limited token.
  - (A1) `forgot-password: 204 vacío para email existente y desconocido`:
    - `{email: "mock-login@example.com", site: "es"}` and `{email: "nadie-<Date.now()>@example.com", site: "es"}` → both 204, both bodies `""`
    - same for a stateful registered account.
  - (A1, M2-11) `forgot-password: 422 con los textos del backend, ambos campos a la vez`:
    - `{email: "x@y.z", site: "xx"}` → deepEqual `{message: "Site desconocido.", errors: {site: ["Site desconocido."]}}`
    - `{email: "x@y.z"}` → `errors` deepEqual `{site: ["El campo site es requerido."]}`
    - `{site: "cl"}` → deepEqual `{message: "El email es necesario.", errors: {email: ["El email es necesario."]}}`
    - `{email: "sin-arroba", site: "cl"}` → `errors.email` `["El email debe ser una dirección válida."]`
    - `{}` → deepEqual `{message: "El email es necesario. (y 1 error más)", errors: {email: ["El email es necesario."], site: ["El campo site es requerido."]}}`
    - none of the bodies contains "No existe".
  - (A1) `forgot-password: 429 y 500 por escenario`: `mock-forgot-429@…` → 429 `{message: "Too Many Attempts."}`; `mock-forgot-500@…` → 500.
  - (A1) `forgot-password queda en el registro`: the count for `?path=/api/v1/forgot-password` rises by exactly 1 per request, and the log never contains the email.
- [ ] **Step 2: Run to verify they fail.** Run `npx playwright test e2e/email-login-mock.spec.ts`. Expected: FAIL (404 on `/login`).
- [ ] **Step 3: Implement the mock** per "Final names / Mock". Keep the existing structure:
  - `LOGIN_PATH`, `EMAIL_VERIFICATION_PATH`, `FORGOT_PASSWORD_PATH` (A1) and `REQUESTS_PATH = "/__mock/requests"`; all three POST paths in `LIMITS`.
  - (A1) `handleForgotPassword(b)` with a `FIXED_FORGOT` table (`mock-forgot-429`, `mock-forgot-500`). It never reads `accounts`.
  - `FIXED_LOGIN` table keyed by local part (own keys only: `Object.hasOwn`).
  - `limited` Map; `handleLogin(b)`; `handleEmailVerification(b, req)`.
  - In `handleLogout`, check limited tokens before the session check.
  - Log entries are pushed in `done()`. Answer `GET REQUESTS_PATH` before the POST-only check.
  - `session(id)` is reused for 200.
  - Never log bodies or tokens.
- [ ] **Step 4: Run to verify they pass.** Run `npx playwright test e2e/email-login-mock.spec.ts`. Expected: PASS.
- [ ] **Step 5: Document** the routes, scenario table, stateful rules, limited tokens, forgot-password rules and keys, and request log in `README.md`, in the style of the Google/Apple subsections. Mention that `/logout` with a limited token returns 403.
- [ ] **Step 6: Commit.** `git add scripts/mock-api.mjs README.md e2e/email-login-mock.spec.ts && git commit -m "feat(mock): /login, reenvío de verificación, /forgot-password y registro de peticiones"`

## Task 4: Web login screen, routes and access button

**Files:**
- Modify: `src/lib/signup/api.ts` (add three wrappers)
- Modify: `src/components/signup/EmailField.tsx` (optional `label` prop, default `"Email*"`, so sign-up is unchanged)
- Create: `src/components/signup/login/EmailLoginScreen.tsx` (client)
- Create: `src/app/es/iniciar-sesion/page.tsx`, `src/app/cl/iniciar-sesion/page.tsx`, `src/app/fl/iniciar-sesion/page.tsx`
- Modify: `src/components/signup/AccessScreen.tsx:31-36` (email button → `Link`; update header comment)
- Modify: `e2e/fixtures.ts` (token collector also reads `/login` responses)
- Create: `e2e/email-login.spec.ts`

**Interfaces:**
- Consumes:
  - Task 1: `postJsonWith`, `buildLoginPayload`, `interpretLogin`, `buildEmailVerificationPayload`, `interpretEmailVerification`, `buildForgotPasswordPayload`, `interpretForgotPassword`, `LOGIN_PATH`, `EMAIL_VERIFICATION_PATH`, `FORGOT_PASSWORD_PATH`, `LOGIN_TIMEOUT_MS`.
  - Task 2: all of `login-flow.ts`.
  - Existing: `SignedInView`, `postLogout`, `PasswordField`, `PrimaryButton`, `ScreenHeader`, `Country`.
- Produces (all three wrappers pass `LOGIN_TIMEOUT_MS` as `timeoutMs`):
  - `postLogin(email: string, password: string): Promise<LoginOutcome>`. Called as `postJsonWith(API_BASE_URL, LOGIN_PATH, buildLoginPayload(email, password), fetchImpl, interpretLogin, undefined, LOGIN_TIMEOUT_MS)`.
  - `postEmailVerificationResend(token: string, site: Country): Promise<EmailVerificationOutcome>`, with `{Authorization: "Bearer " + token}` and `LOGIN_TIMEOUT_MS`.
  - (A1) `postForgotPassword(email: string, site: Country): Promise<ForgotPasswordOutcome>`, with `LOGIN_TIMEOUT_MS`.
  - `postRegister` and the Google calls are unchanged (no timeout).
  - `EmailLoginScreen({ site }: { site: Country })`
  - routes `/{es,cl,fl}/iniciar-sesion` with metadata titles `Iniciar sesión · España`, `Iniciar sesión · Chile`, `Iniciar sesión · Estados Unidos`.

Screen behaviour (decisions the implementer cannot infer):
- State (plain `useState`, no reducer):
  - `state: LoginState` (`initialLoginState`)
  - `forgot: ForgotState` (`initialForgotState`)
  - `view: "login" | "forgot"`
  - `email` / `password` field values (one `email` value shared by both views)
  - `pending`
  - an `inFlight` ref shared by login, resend, forgot and logout (the same `guarded` shape as `GoogleFlow`).
- The form has `noValidate` and calls `preventDefault`. Submit captures `email` and `password`, clears the password immediately (as `GoogleLinkScreen`), calls `postLogin`, then `setState(afterLogin(cur, email, outcome))`.
- The inputs sit in `<fieldset disabled={pending}>`. Editing the email calls `setState(afterLoginEmailChange)` only when `unverified` is set.
- "Reenviar correo" calls `resendDecision`:
  - `"simulate"`: apply `afterResend(s, s.unverified.email, {kind: "sent"})` with no request and no pending state.
  - `"request"`: guarded `postEmailVerificationResend(token, site)`, then `afterResend(cur, email, outcome)` with the email captured at the press.
- Header: `ScreenHeader title={LOGIN_LABELS.title} onBack={() => router.push(`/${site}`)} backDisabled={pending}`.
- Layout follows the reference panel.
  - Card: `EmailField label="Email"`; `PasswordField id="password" label="Contraseña" autoComplete="current-password"`; the text button "¿Olvidaste la contraseña?"; the form notice; the unverified panel; `PrimaryButton` "Iniciar sesión".
  - Below the card: "¿No tienes cuenta? Regístrate" → `/${site}/registro`.
- (A1) Recovery view, in place on the same route:
  - "¿Olvidaste la contraseña?" sets `view = "forgot"` and `forgot = initialForgotState`. The email value is kept, so the field is prefilled.
  - Header: `ScreenHeader title={FORGOT_LABELS.title} onBack={backToLogin} backDisabled={pending}`.
  - Card:
    - `<p>` `FORGOT_TEXTS.intro`
    - `EmailField label="Email"` (same `email` state, `messages={forgot.errors.email}`)
    - forgot notice: `role="status"` for info, `role="alert"` for error
    - `PrimaryButton` "Enviar enlace" in a `noValidate` form → guarded `postForgotPassword(email, site)` → `setForgot(f => afterForgot(f, outcome))`. The button stays usable after success.
    - text button "Volver a iniciar sesión" → `backToLogin`.
  - `backToLogin` is ignored while pending. It sets `view = "login"` and `state = afterForgotReturn(state, email)` when `state.view === "form"`.
  - Recovery never calls `afterLogin`, `afterResend` or `afterLoginEmailChange`.
  - Editing the email in the recovery view does not call `afterLoginEmailChange` (spec: recovery does not touch the unverified state). `afterForgotReturn` reconciles on return.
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
  - L12 (A1, replaces the help-text test) `¿Olvidaste la contraseña? abre la recuperación con el email`:
    - type `ana@example.com` on the login form, click "¿Olvidaste la contraseña?"
    - heading "Recuperar contraseña", the intro text, `#email` value `ana@example.com`
    - URL still `/es/iniciar-sesion`; no request.
  - L13 (A1) `Enviar enlace: mismo texto para email existente y desconocido; repetible`:
    - with `mock-login@example.com` → exactly 1 `/forgot-password` request, body deepEqual `{email: "mock-login@example.com", site: "es"}` → the sent text
    - change to `nadie-<Date.now()>@example.com` → press → the same sent text
    - press again → a third request, the same text
    - total 3 requests; the mock log count for `/api/v1/forgot-password` rose by 3.
  - L14 (A1) `recuperación: 422, 429, 500 y doble clic`:
    - `sin-arroba` → the error under `#email` (`aria-invalid="true"`)
    - `mock-forgot-429@…` → the throttle text
    - `mock-forgot-500@…` → the generic text
    - with `page.route("**/forgot-password")` delayed 500 ms, `dblclick` "Enviar enlace" → exactly 1 request.
  - L15 (A1) `volver conserva el email y no toca el no verificado`:
    - log in `mock-unverified@…` → panel; press "Reenviar correo" (1 real)
    - open recovery and return with "Volver a iniciar sesión" (same email) → panel still visible; press "Reenviar correo" → no new request (still simulated)
    - open recovery, change the email to `otra@example.com`, use header back → login form with `#email` `otra@example.com`, panel gone.
    - On `cl`: header back from recovery stays on `/cl/iniciar-sesion` and shows "Iniciar sesión".
  - L16 (A1, C-AC8) `tiempo agotado a los 10 s en login, reenvío y recuperación`: `page.clock.install()` before `goto`; the relevant route is intercepted and held without a reply.
    - Login: submit, then `page.clock.fastForward(9_000)` → button still disabled, no alert; `fastForward(1_100)` → the generic text, the button enabled, `#password` `""`.
    - Resend: log in `mock-unverified@…` (unrouted), hold the resend route once, press, `fastForward(10_100)` → generic text; unroute, press → a real request and the sent text (the timed-out one did not count).
    - Forgot: hold the route, press "Enviar enlace", `fastForward(10_100)` → the generic text, the button enabled.
    - Fallback if the fake clock does not drive `AbortController` timers in Chromium: the same assertions with real time and `test.setTimeout(60_000)`. Report which variant ran.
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
  - `curl` `/cl/iniciar-sesion` and check that it contains "Iniciar sesión", "Regístrate" and "¿Olvidaste la contraseña?".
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
| C-AC7 (A1) recovery view, prefilled email, one request, same text for existing and unknown email, 422, 429/500/timeout, back keeps the email | Task 1 units (builder, interpreter), Task 2 units (`afterForgot`, `afterForgotReturn`), Task 3 mock tests, Task 4 L12–L15, L16 (forgot timeout) |
| C-AC8 (A1) login/resend/forgot time out at 10 s → generic, button usable | Task 1 units (`postJsonWith` timeout), Task 2 unit (timed-out resend not counted), Task 4 L16 |
| RF6 / RF7 (local, A1) | Task 1 + Task 4 L16 / Task 2 `afterForgotReturn` + Task 4 L15 |

## Rate limits in e2e

- `playwright.config.ts` already starts the mock with `MOCK_RATE_LIMIT=10000` on :8011 and `reuseExistingServer: false`. The new POST routes use the same `LIMITS` mechanism, so real throttling never triggers in e2e. The mock starts fresh on every run.
- 429 behaviour is exercised only through the fixed `mock-login-429` / `mock-unverified-429` / `mock-forgot-429` keys.
- Timeouts use route interception (a held request) plus Playwright's fake clock, not a mock delay scenario. The mock stays free of timing scenarios.
- Stateful tests use unique emails (`Date.now()`), so suites do not interfere.
- No config change is needed.

## Effort

About 2–2.5 days: Task 1 0.35 d, Task 2 0.35 d, Task 3 0.6 d, Task 4 0.75–1 d, Task 5 0.25 d. Amendment 1 adds about 0.5 d over 9aca2fd.

## Risks

- **Shared-name churn:** demos-react copies `contract.ts`, `login-flow.ts` and the mock byte-identically. Any rename after M2 goes back to the orchestrator.
- **`postJsonWith` change:** it is additive. It is covered by an explicit "no extra headers" test, and all existing callers keep passing.
- **Mock log endpoint:** it is a new GET route outside `/api/v1`. It exposes only method, path and status. demos-react must reach it inside Docker (port mapping as for the API).
- **Session token on the resend route:** the mock answers 400 code 12 (a best guess of Laravel behaviour for a verified user). It is not exercised by the clients.
- **Timeout argument order (A1):** `postJsonWith(..., interpret, headers?, timeoutMs?)` means `postLogin` and `postForgotPassword` pass `undefined` for `headers`. This is accepted to keep the frozen `headers` position.
- **Fake clock in e2e (A1):** `page.clock` may not drive the abort timer as expected in every Chromium build. The fallback is a real-time variant (about 30 s extra), reported if used.
- **Dropped `forgotHelp` (A1):** confirmed by the orchestrator (M2-10).
- **Mock vs backend 422 texts (M2-11):** the mock copies the backend texts for `/login` (RS1) and `/forgot-password` (M1-B), including the trailing space in "El campo contraseña es obligatorio. ". If the backend wording changes, the mock and its tests must follow (via the orchestrator). The client shows whatever text it receives.
- **e2e duration:** two new specs add to the build-once run. The specs stay serial (`workers: 1`).

## Rollback

All changes are additive on `feature/demos-email-login`. Revert the D1 commits or discard the branch. The `AccessScreen` link reverts to the inert button.

## Open points for M2

- None. All names, keys, texts, the log mechanism and the timeout mechanism are frozen (M2-1..M2-3, M2-10). The mock 422 texts follow the backend (M2-11).
