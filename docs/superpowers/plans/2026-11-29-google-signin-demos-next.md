# google-signin (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: ALIGNED (M2, WORKER PLAN ALIGNMENT, 2026-11-29: backend contract texts, shapes and link/complete validation order frozen; see `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/google-signin/status.md`, Decisions M2). Plan f883391 accepted, including the stateful JWT mock mode and the optional `platform` parameter. Not approved for implementation. Code changes, package installs and spikes are allowed only after the M3 approval relayed by `orchestrator`.

Tasks:
- D1: Tasks 1–7.
- I1: Task 8.

Branch: `feature/google-signin` (from `feature/email-signup-final-validation` @ 2d758ef).

**Goal:** Turn the "Google" button on the es/cl/fl access screens into a working "Continuar con Google" button (GIS). It leads to one of four places:
- outcome A: the "Sesión iniciada" view;
- outcome B: the link screen, which asks for the TodoTest password;
- outcome C: a single "Completa el registro" screen for the site;
- or a restart. All of this runs against the mock API.

**Architecture:**
- `AccessScreen` stays a Server Component. It passes its rendered content as `children` to a new client component, `GoogleFlow`.
- `GoogleFlow` owns the in-memory state machine (`access | link | complete | signedIn`) and the API calls. Views switch in place, with no route change, so no token ever reaches a URL.
- The view transitions are a pure, node-tested module (`google-flow.ts`). Response interpreters and payload builders extend the existing pure contract modules.
- Field blocks of the email forms are extracted into small components. The completion screens and the unchanged email steps both use them.
- `mock-api.mjs` gains the 3 endpoints.
- End-to-end tests use `@playwright/test` with a stubbed GIS script.

**Tech Stack:**
- Next.js 16.4.6 (App Router, `cacheComponents`, `partialPrefetching`), React 19.3, TypeScript 5 strict, Tailwind v4.
- Node 26 (`node --test` with native type stripping).
- New devDependency `@playwright/test` (allowed by design §11). No runtime dependency.

**Spec:** `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/specs/2026-11-29-google-signin-design.md` (APPROVED 2026-11-29). §8 and §10 C-AC1..C-AC3 are in scope.
- Global plan: `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/plans/2026-11-29-google-signin.md` (APPROVED). Review Focus 1, 2 and 4 are owned here.
- Brief: `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/google-signin/demos-next.md`
- Research RS2 report: sent to orchestrator 2026-11-29.

## Current behaviour (verified 2026-11-29 @ 2d758ef)

**Access screen and routes**
- `src/components/signup/AccessScreen.tsx` (Server Component, `/es`, `/cl`, `/fl`). The Apple, Google and "Iniciar sesión con e-mail" buttons are visual only (`title="Próximamente"`, `:20-33`). The only working link is "Regístrate" → `/<site>/registro`.

**Email flow**
- `TwoStepSignup.tsx` + site wrappers (`EsEmailSignup`, `ClEmailSignup`, `FlEmailSignup`).
- Field markup lives inline:
  - `Step1Form.tsx`: nombre, EmailField, fnace/cp grid, profesional.
  - `FlStep1Form.tsx`: tel.
  - `Step2Form.tsx`: permiso select, private `PasswordField`, consent card with legon/pubon.
- `ui.tsx`: `inputClass`, `labelClass`, `PrimaryButton`, `StepProgress`, `GenericAlert`. `ScreenHeader.tsx` (back link or button). `FieldErrors.tsx`.

**Contract and API**
- `src/lib/signup/contract.ts` is pure with no imports.
  - `postJson` is bound to `interpretResponse`: 201 → ok with the token discarded, 422 → fields, everything else → generic.
  - `parseErrors` is private.
- Site modules `es-contract.ts`, `cl-contract.ts` and `fl-contract.ts` import types only, so `node --test` can load them. A runtime import between `src/lib` modules would need a `.ts` extension, which tsconfig does not allow. That is why the Google interpreters go into `contract.ts` itself (Task 1).
- `api.ts` reads `NEXT_PUBLIC_API_BASE_URL` (inlined at build).

**State today**
- No session storage, no signed-in view, no login screen.
- Mock: `scripts/mock-api.mjs` (node:http, CORS `*`, 20/min per IP per path, `POST /register/email` only).
- Unit tests: `tests/*.test.mjs` (`npm test`).
- No e2e harness. Browsers are cached in `~/.cache/ms-playwright` (chromium-1255). The global `playwright-cli` exists.

## Next.js docs consulted (bundled)

- `01-app/02-guides/scripts.md` and `03-api-reference/02-components/script.md`:
  - `next/script` with `strategy="afterInteractive"`.
  - `onReady` runs after the first load and on every remount, and works only in Client Components. We use it so the GIS button is rendered again when the access view comes back.
- `01-app/02-guides/environment-variables.md`:
  - `NEXT_PUBLIC_*` values are inlined at `next build`.
  - Load order: `process.env` is checked first, then `.env.$(NODE_ENV).local`, `.env.local`, … So e2e can override `.env.local` values from the command environment.
- `01-app/01-getting-started/05-server-and-client-components.md`: Server Components passed as `children` to a Client Component render on the server. `AccessScreen` therefore stays a Server Component.
- No `fetch` in Server Components, no caching directives, no Server Actions. All API calls are browser-side, as today. `cacheComponents` and `partialPrefetching` are not affected.

## Global Constraints

- Work only on `feature/google-signin`. Local commits only. No push, merge or deploy.
- Endpoints, all relative to `NEXT_PUBLIC_API_BASE_URL`:
  - `POST /register/google`, body `{id_token, site, platform:"web"}`.
  - `POST /register/google/link`, body `{link_token, password}`.
  - `POST /register/google/complete`, body `{registration_token, site, platform:"web", …site fields}`.
- Statuses and codes are those of design §7.4/§7.5: 200/201/202 (`next` = `link` | `complete`), 401 `GOO-001`/`GOO-003`, 403 `GOO-002`, 409 `GOO-005`/`GOO-006`, 410 `GOO-004`, 422, 429, 500 `GOO-500`. Error body `{code, message}`. Field errors use the existing `{message, errors}` shape.
- Completion fields:
  - es: `fnace, cp, profesional, permiso, legon, pubon`, plus `nombre` only when the exchange returned `name: null`.
  - cl: `permiso, legon`.
  - fl: `tel, permiso, legon`.
  - Never `email`, `password` or `password_confirmation`. The optional es fields (`sex, tel, dni, libre, cesion`) are not sent, same as the email flow.
- `link_token`, `registration_token` and the session token live in React state only. Never in a URL, `localStorage`, `sessionStorage`, cookies or console.
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID` missing → the Google button is rendered disabled. The client ID is kept only in uncommitted `.env.local`.
- No fake-Google code in `src/`. The GIS stub lives only in `e2e/`.
- The email sign-up behaviour and markup (field ids, texts) stay identical. Existing unit tests stay green without edits.
- User-facing texts are Spanish (`lang="es"` on the screens). Code comments are Spanish.
- Error message texts (frozen at M2):
  - The client shows the backend `message` when it is a non-empty string. Otherwise it shows the frozen text of that code (`GOOGLE_FALLBACK_MESSAGES`).
  - The mock returns exactly these `{code, message}` bodies (see "Frozen contract (M2)").
  - Laravel default 422 texts (required etc.) are not frozen. The client renders whatever field messages arrive.

## Frozen contract (M2)

| Code | HTTP | `message` |
|---|---|---|
| `GOO-001` | 401 | `No se ha podido verificar la cuenta de Google` |
| `GOO-002` | 403 | `La cuenta de Google no tiene un email verificado` |
| `GOO-003` | 401 | `Contraseña incorrecta` |
| `GOO-004` | 410 | `La solicitud ha caducado. Vuelve a continuar con Google` |
| `GOO-005` | 409 | `Esta cuenta ya está vinculada a otra cuenta de Google` |
| `GOO-006` | 409 | `Ya existe una cuenta con este email. Vuelve a continuar con Google` |
| `GOO-500` | 500 | `Error interno` |

- 429 on the Google routes: `{message:"Too Many Attempts."}`.
- 422 bodies use the `register/email` FormValidationError shape `{message, errors}`:
  - Invalid or non-string `site` (exchange and complete) → **only** `errors.site: ["Site desconocido."]`.
  - Invalid `platform` → `errors.platform: ["Plataforma desconocida."]`.
  - Complete with a `site` different from the pending row's → `errors.site: ["El site no coincide con el del registro iniciado."]`.
- 200 `{id, token}` (exchange A, link). Complete → 201 `{id, token}`.
- 202 bodies:
  - `{next:"link", link_token, expires_at, email}`
  - `{next:"complete", registration_token, expires_at, email, name|null}`
  - `expires_at` is ISO-8601 UTC ending in `Z`. Pending tokens are 64 characters.
- Complete checks the token first: 410 `GOO-004` takes precedence over 422 field errors.
- Outcome A deletes any pending row for that `sub`. The Google name is truncated to 100 characters when stored.

## Final names (for demos-react to mirror)

Shared pure modules (mirror byte-identically, as in previous features):

| Module | New exports |
|---|---|
| `src/lib/signup/contract.ts` | `postJsonWith`; types `GoogleSession`, `ExchangeOutcome`, `LinkOutcome`, `CompleteOutcome`; `interpretExchange`, `interpretLink`, `interpretComplete`; `buildGoogleExchangePayload`, `buildGoogleLinkPayload`; const `GOOGLE_PLATFORM_WEB = "web"` |
| `src/lib/signup/es-contract.ts` | `EsGoogleCompleteData`, `EMPTY_ES_GOOGLE_COMPLETE`, `buildEsGoogleCompletePayload` |
| `src/lib/signup/cl-contract.ts` | `ClGoogleCompleteData`, `EMPTY_CL_GOOGLE_COMPLETE`, `buildClGoogleCompletePayload` |
| `src/lib/signup/fl-contract.ts` | `FlGoogleCompleteData`, `EMPTY_FL_GOOGLE_COMPLETE`, `buildFlGoogleCompletePayload` |
| `src/lib/signup/google-flow.ts` (new) | types `GoogleFlowState`, `AccessNotice`; `initialGoogleFlow`, `afterExchange`, `afterLink`, `afterComplete`, `restartGoogleFlow`; const `GOOGLE_FALLBACK_MESSAGES` |
| `scripts/mock-api.mjs` | 3 Google routes + scenario keys below |

Platform (accepted at M2): `buildGoogleExchangePayload` and the three completion builders take an optional last parameter `platform = GOOGLE_PLATFORM_WEB`, so the demos-react copies stay byte-identical while sending `"android"`.

Mock scenario keys:
- The exchange scenario is chosen by the exact `id_token` value. In the browser, the GIS stub's `credential` carries it.
- The mock never verifies JWTs. It treats the `id_token` string as the Google `sub`.

| `id_token` | Exchange response | Later behaviour |
|---|---|---|
| `mock-google-linked` | 200 `{id: 9001, token: "mock-session-token"}` | — |
| `mock-google-link` | 202 `{next:"link", link_token, expires_at, email:"mock-link@example.com"}` | link: password `mock-password1` → 200 `{id: 9002, token}`; other → 401 `GOO-003`; 5th failure deletes the row (→ 410 `GOO-004`) |
| `mock-google-link-conflict` | 202 link (as above) | link with the correct password → 409 `GOO-005`, row deleted |
| `mock-google-link-expiring` | 202 link, TTL 2 s | any link after 2 s → 410 |
| `mock-google-new` | 202 `{next:"complete", registration_token, expires_at, email:"mock-new@example.com", name:"Usuario Mock"}` | valid complete → 201 `{id: 9003, token}`; reuse → 410 |
| `mock-google-new-noname` | 202 complete with `name: null` | es: `nombre` required |
| `mock-google-new-conflict` | 202 complete | valid complete → 409 `GOO-006`, row deleted |
| `mock-google-new-expiring` | 202 complete, TTL 2 s | complete after 2 s → 410 |
| `mock-google-unverified` | 403 `GOO-002` | — |
| `mock-google-429` | 429 `{message:"Too Many Attempts."}` | — |
| `mock-google-500` | 500 `GOO-500` | — |
| any other non-blank string | 401 `GOO-001` | — |

**Stateful JWT mode** (requested by orchestrator 2026-11-29 so that demos-react can reach A/B/C with a real Google token):
- When `id_token` is not a fixed key and has the JWT shape (3 base64url segments), the mock decodes the payload **without verifying** it. It reads `sub`, `email`, `name`, `email_verified`. A JWT that does not decode, or lacks `sub`/`email`, gets 401 `GOO-001`. Any other non-JWT string also gets 401.
- `email_verified` not `true`/`"true"` → 403 `GOO-002`.
- In-memory state, lost when the mock restarts:
  - `accounts`: email (lowercased) → `{id, password}`, filled by every 201 of `POST /register/email`. That route's responses are unchanged.
  - `googleLinks`: `sub` → user id.
- Exchange decision:
  - `sub` in `googleLinks` → 200 A.
  - Else the email (case-insensitive, Review Focus 3 parity) in `accounts` → 202 `link`. The link password is the one sent to `/register/email`. Correct password → `googleLinks.set(sub, id)` and 200.
  - Else → 202 `complete` with `name` from the token (null if absent). Valid complete → new id, `accounts.set(email, {id, password: null})`, `googleLinks.set(sub, id)` and 201. So the next exchange gives A, and a later `/register/email` with that email still returns 201, because the email mock never checked duplicates.
- The pending-token rules (TTL, single use, replacement by `sub`, 5 failed link attempts) are the same as for the fixed keys.
- The fixed keys use the `id_token` string itself as the `sub`.

Other mock rules:
- Pending tokens are random (`crypto.randomBytes(32).toString("hex")`) and kept in a `Map`.
- TTL is `MOCK_GOOGLE_TTL_MS` (default 900000 = 15 min, the name proposed by orchestrator). The `-expiring` fixed keys always use 2000 ms, so e2e needs no mock restart.
- Tokens are single use.
- A new exchange for the same `sub` replaces the previous pending token (Review Focus 1): the old token → 410.
- Rate limit: `MOCK_RATE_LIMIT` (default 20/min per IP per path). e2e sets it to 10000.
- Dependency-free (`node:http`, `node:crypto`, `Buffer` base64url decoding only).

## Review Focus

1. **RF1 (global 1):** a second Google sign-in for the same `sub` while the link or completion screen is open → the old token gets 410. The client shows the restart notice on the access screen, no crash. Covered by Task 4 mock behaviour, the Task 2 unit test and the Task 7 e2e test `restart after replaced token`.
2. **RF2 (global 2):** a double click on "Vincular y entrar" or on the completion submit → exactly one request. Guarded by the `useRef` in-flight flag plus the disabled `PrimaryButton`. Covered by the Task 7 e2e tests `double submit sends one request` (link and complete), with the request held by `page.route`.
3. **RF4 (global 4):** the token expires while the user fills the form → submit gets 410 → access screen with the restart notice. Typed field data is discarded and no session is created. Covered by the `-expiring` scenarios in the Task 7 e2e test and the Task 2 unit test.
4. **Cancel / chooser closed:** closing the Google popup fires no callback → no request, no alert, button still usable (C-AC1). Covered by Task 7 e2e test `cancel does nothing`.
5. **Back arrow on link/complete:** returns to the access screen and drops the pending token from memory. The GIS button renders again (`onReady` remount). Covered by Task 7 e2e test `back returns to access with a working button`.

## File structure

| File | Change | Responsibility |
|---|---|---|
| `src/lib/signup/contract.ts` | modify | `postJsonWith` (generic transport), Google outcomes, interpreters, exchange/link builders. `postJson` delegates, with identical behaviour. |
| `src/lib/signup/{es,cl,fl}-contract.ts` | modify | completion data types, empties, payload builders |
| `src/lib/signup/google-flow.ts` | create | pure view-state transitions + fallback texts |
| `src/lib/signup/api.ts` | modify | `postGoogleExchange`, `postGoogleLink`, `postGoogleComplete` |
| `src/components/signup/fields.tsx` | create | extracted field blocks (see Task 3) |
| `src/components/signup/PasswordField.tsx` | create | moved from `Step2Form.tsx`, unchanged |
| `src/components/signup/{Step1Form,FlStep1Form,Step2Form}.tsx` | modify | use the extracted blocks, rendering identical markup |
| `src/components/signup/google/GoogleFlow.tsx` | create | client: context, state, API calls, view switch |
| `src/components/signup/google/GoogleSignInButton.tsx` | create | client: GIS script, `renderButton`, disabled fallback, access notice |
| `src/components/signup/google/GoogleLinkScreen.tsx` | create | link view |
| `src/components/signup/google/GoogleCompleteScreen.tsx` | create | completion shell + es/cl/fl field sets |
| `src/components/signup/google/SignedInView.tsx` | create | "Sesión iniciada" view |
| `src/components/signup/google/gis.d.ts` | create | minimal `window.google.accounts.id` types |
| `src/components/signup/AccessScreen.tsx` | modify | wrap in `GoogleFlow`, mount `GoogleSignInButton` |
| `scripts/mock-api.mjs` | modify | 3 routes, scenarios, pending store, configurable limit |
| `e2e/` (`gis-stub.js`, `fixtures.ts`, `google-*.spec.ts`, `email-signup.spec.ts`), `playwright.config.ts` | create | e2e harness |
| `package.json`, `package-lock.json` | modify | `@playwright/test` devDependency, `test:e2e` script |
| `.env.example`, `README.md`, `.gitignore` | modify | Google client ID, mock table, e2e usage, ignore `test-results/` and `playwright-report/` |
| `tests/contract.test.mjs`, `tests/{es,cl,fl}-contract.test.mjs`, `tests/google-flow.test.mjs` | modify/create | unit tests |

---

### Task 1: Contract outcomes, interpreters and payload builders

**Files:**
- Modify: `src/lib/signup/contract.ts`, `src/lib/signup/es-contract.ts`, `src/lib/signup/cl-contract.ts`, `src/lib/signup/fl-contract.ts`
- Test: `tests/contract.test.mjs`, `tests/es-contract.test.mjs`, `tests/cl-contract.test.mjs`, `tests/fl-contract.test.mjs`

**Interfaces (produces):**
```ts
export const GOOGLE_PLATFORM_WEB = "web";
export type GoogleSession = { id: number; token: string };
export type ExchangeOutcome =
  | { kind: "session"; session: GoogleSession }
  | { kind: "link"; linkToken: string; email: string }
  | { kind: "complete"; registrationToken: string; email: string; name: string | null }
  | { kind: "unverified"; message: string | null }
  | { kind: "generic" };
export type LinkOutcome =
  | { kind: "session"; session: GoogleSession }
  | { kind: "wrongPassword"; message: string | null }
  | { kind: "fields"; errors: FieldErrorMap }
  | { kind: "restart"; message: string | null }
  | { kind: "generic" };
export type CompleteOutcome =
  | { kind: "session"; session: GoogleSession }
  | { kind: "fields"; errors: FieldErrorMap }
  | { kind: "restart"; message: string | null }
  | { kind: "generic" };
export function interpretExchange(status: number, body: unknown): ExchangeOutcome;
export function interpretLink(status: number, body: unknown): LinkOutcome;
export function interpretComplete(status: number, body: unknown): CompleteOutcome;
export function buildGoogleExchangePayload(idToken: string, site: "es" | "cl" | "fl", platform?: string): Record<string, unknown>;
export function buildGoogleLinkPayload(linkToken: string, password: string): Record<string, unknown>;
export function postJsonWith<T>(baseUrl: string | undefined, path: string, payload: Record<string, unknown>,
  fetchImpl: FetchLike, interpret: (status: number, body: unknown) => T): Promise<T | { kind: "generic" }>;
// es-contract.ts
export type EsGoogleCompleteData = { nombre: string; fnace: string; cp: string; profesional: boolean; permiso: string; legon: boolean; pubon: boolean };
export function buildEsGoogleCompletePayload(d: EsGoogleCompleteData, registrationToken: string, askNombre: boolean, platform?: string): Record<string, unknown>;
// cl-contract.ts: ClGoogleCompleteData = { permiso; legon }; fl-contract.ts: FlGoogleCompleteData = { tel; permiso; legon }
```

**Interpreter rules:**
- A session needs `id` to be a number and `token` to be a non-empty string. Otherwise the result is `generic`.
- `message` is the body `message` when it is a non-empty string, otherwise `null`.
- `interpretExchange`:
  - 200 + session → `session`.
  - 202 + `next:"link"` + string `link_token` and `email` → `link`.
  - 202 + `next:"complete"` + string `registration_token` and `email` + `name` (string or null; an empty string counts as null) → `complete`.
  - 403 → `unverified`.
  - Anything else, including a malformed 2xx, 401, 422, 429 and 5xx → `generic`. Exchange 422 fields (`id_token`, `site`, `platform`) have no visible field.
- `interpretLink`: 200 + session → `session`; 401 → `wrongPassword`; 409 or 410 → `restart`; 422 + parsable errors → `fields`; else `generic`.
- `interpretComplete`: 201 + session → `session`; 409 or 410 → `restart`; 422 + parsable errors → `fields`; else `generic`.

- [ ] **Step 1: Write failing tests.** In `tests/contract.test.mjs`, add:
  - `interpretExchange: 200 con id y token es sesión`: `(200,{id:7,token:"t"})` → `{kind:"session",session:{id:7,token:"t"}}`; `(200,{id:"7",token:"t"})` → generic.
  - `interpretExchange: 202 link y complete`:
    - `(202,{next:"link",link_token:"L",expires_at:"x",email:"a@b.c"})` → `{kind:"link",linkToken:"L",email:"a@b.c"}`.
    - `(202,{next:"complete",registration_token:"R",email:"a@b.c",name:null})` → `{kind:"complete",registrationToken:"R",email:"a@b.c",name:null}`.
    - `name:""` → `name:null`.
    - `(202,{next:"other"})` → generic.
  - `interpretExchange: 403 unverified con mensaje; 401/422/429/500 genéricos`.
  - `interpretLink: 401 wrongPassword, 409 y 410 restart con message, 422 fields, 200 session`. Use the frozen bodies, e.g. `(410,{code:"GOO-004",message:"La solicitud ha caducado. Vuelve a continuar con Google"})` → `{kind:"restart",message:"La solicitud ha caducado. Vuelve a continuar con Google"}`, and `(401,{code:"GOO-003",message:"Contraseña incorrecta"})` → `{kind:"wrongPassword",message:"Contraseña incorrecta"}`.
  - `interpretComplete: 201 session, 200 genérico, 410/409 restart, 422 fields, 422 malformado genérico`.
  - `buildGoogleExchangePayload` → deepEqual `{id_token:"T",site:"cl",platform:"web"}`, and with `"android"` → `platform:"android"`.
  - `buildGoogleLinkPayload` → `{link_token:"L",password:"p"}`.
  - `postJsonWith usa el intérprete y es genérico sin baseUrl o con error de red` (same stub style as the existing `postJson` tests: assert URL `http://h/api/v1/register/google`, method POST, `credentials:"omit"`).

  In the site test files, add `build<Site>GoogleCompletePayload`, deepEqual on exact keys:
  - es with `askNombre=false`: `{registration_token:"R",site:"es",platform:"web",fnace,cp,profesional,permiso,legon,pubon}`. No `nombre`, `email` or `password`.
  - es with `askNombre=true`: the same plus `nombre`.
  - cl: `{registration_token,site:"cl",platform:"web",permiso,legon}`.
  - fl: `{registration_token,site:"fl",platform:"web",tel,permiso,legon}`.
  - Each `EMPTY_*_GOOGLE_COMPLETE` has empty strings and `false` booleans.
- [ ] **Step 2:** `npm test` → FAIL (exports missing).
- [ ] **Step 3: Implement.**
  - `postJsonWith` takes the current `postJson` body with `interpretResponse` replaced by `interpret`. `postJson(...)` becomes `postJsonWith(..., interpretResponse)`.
  - The interpreters reuse the private `parseErrors` and `isRecord`.
  - The site builders import only types.
- [ ] **Step 4:** `npm test` → all PASS, existing tests unedited.
- [ ] **Step 5:** Commit `feat(google): contrato de las 3 llamadas de Google y payloads por país`.

### Task 2: Pure view-state transitions (`google-flow.ts`)

**Files:** Create `src/lib/signup/google-flow.ts`. Test `tests/google-flow.test.mjs`.

**Interfaces:**
- Consumes: Task 1 outcome types (type-only import from `./contract`).
- Produces:
```ts
export type AccessNotice = { kind: "restart" | "unverified" | "generic"; message: string };
export type GoogleFlowState =
  | { view: "access"; notice: AccessNotice | null }
  | { view: "link"; linkToken: string; email: string; errors: FieldErrorMap; generic: boolean }
  | { view: "complete"; registrationToken: string; email: string; name: string | null; errors: FieldErrorMap; generic: boolean }
  | { view: "signedIn"; session: GoogleSession };
export const initialGoogleFlow: GoogleFlowState; // { view: "access", notice: null }
export function afterExchange(o: ExchangeOutcome): GoogleFlowState;
export function afterLink(s: Extract<GoogleFlowState, { view: "link" }>, o: LinkOutcome): GoogleFlowState;
export function afterComplete(s: Extract<GoogleFlowState, { view: "complete" }>, o: CompleteOutcome): GoogleFlowState;
export function restartGoogleFlow(): GoogleFlowState; // access without notice (back arrow, logout)
export const GOOGLE_FALLBACK_MESSAGES: { restart: string; unverified: string; wrongPassword: string; generic: string };
```

Fallback texts (frozen M2 texts, used only when the body has no `message`):
- restart: `GOO-004` "La solicitud ha caducado. Vuelve a continuar con Google". A 409 normally carries its own `GOO-005`/`GOO-006` message.
- unverified: `GOO-002` "La cuenta de Google no tiene un email verificado".
- wrongPassword: `GOO-003` "Contraseña incorrecta".
- generic: the existing `GenericAlert` text "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos."
- Separate client hint, not a contract text: for an `unverified` notice, `GoogleSignInButton` adds the line "Puedes registrarte o iniciar sesión con tu email." (design §8: suggest email login/registration).

- [ ] **Step 1: Write failing tests:**
  - `afterExchange`:
    - session → signedIn.
    - link → link view with `errors {}`, `generic false`.
    - complete keeps `name` (null kept).
    - unverified with message `null` → access notice `{kind:"unverified", message: GOOGLE_FALLBACK_MESSAGES.unverified}`; with a message → that message.
    - generic → access notice generic.
  - `afterLink`:
    - wrongPassword → same link state, `errors {password:[msg or fallback]}`, token unchanged.
    - fields → errors set.
    - generic → `generic true`, errors cleared.
    - restart (RF1/RF4) → `{view:"access", notice:{kind:"restart", message}}` with no `linkToken` property.
    - session → signedIn.
  - `afterComplete`:
    - fields → same token, errors replaced.
    - restart → access notice restart.
    - session → signedIn.
    - generic → `generic true`.
  - `restartGoogleFlow()` → deepEqual `initialGoogleFlow`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement as pure functions (no React).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(google): transiciones puras del flujo de Google`.

### Task 3: Extract field blocks with the email flow unchanged

**Files:**
- Create `src/components/signup/fields.tsx` and `src/components/signup/PasswordField.tsx`.
- Modify `Step1Form.tsx`, `FlStep1Form.tsx`, `Step2Form.tsx`.

**Interfaces (produces).** Every block keeps today's ids, labels, classes and ARIA:
```ts
export function NombreField(p: { value: string; messages?: string[]; onChange: (v: string) => void }): JSX.Element;
export function FnaceCpFields(p: { fnace: string; cp: string; errors: FieldErrorMap; onChange: (patch: { fnace?: string; cp?: string }) => void }): JSX.Element;
export function ProfesionalCheckbox(p: { checked: boolean; messages?: string[]; onChange: (v: boolean) => void }): JSX.Element;
export function TelField(p: { value: string; messages?: string[]; onChange: (v: string) => void }): JSX.Element;
export function PermisoSelect(p: { value: string; permisos: readonly PermisoOption[]; messages?: string[]; onChange: (v: string) => void }): JSX.Element;
export function ConsentCard(p: { consent: ConsentTexts; legon: boolean; pubon?: boolean; errors: FieldErrorMap; onChange: (patch: { legon?: boolean; pubon?: boolean }) => void }): JSX.Element;
// PasswordField.tsx: default export, same props as the current private component in Step2Form.tsx
```

- [ ] **Step 1:** Before refactoring, capture a baseline for `/es/registro`, `/cl/registro` and `/fl/registro`:
  - Save the server HTML of step 1: `npm run build && npx next start -p 3100`, then `curl` each route to the scratchpad.
  - Step 2 is client-only, so it is covered by the e2e email specs (Task 7). Write `e2e/email-signup.spec.ts` now, run it after Task 6 sets up the harness, and keep it as the regression guard.
- [ ] **Step 2:** Move the markup verbatim into the blocks. The forms compose them.
- [ ] **Step 3:** `npm run lint && npm run build && npm test` → PASS.
- [ ] **Step 4:** Rebuild, `curl` the three routes again and `diff` with the baseline → identical except build hashes (`/_next/static/...` asset names).
- [ ] **Step 5:** Commit `refactor(signup): extrae los bloques de campos sin cambiar el registro por email`.

### Task 4: Mock endpoints

**Files:** Modify `scripts/mock-api.mjs`, `README.md`.

**Interfaces:**
- Produces the routes and scenario keys in "Final names".
- Exchange validation:
  - `site` missing, non-string or not in es/cl/fl → 422 with **only** `site: ["Site desconocido."]`.
  - Else `id_token` blank → 422 `id_token`, and `platform` not in web/android/ios → 422 `platform: ["Plataforma desconocida."]`, both in the same body.
- Link order (frozen at M2):
  1. `link_token` missing, non-string or not 64 characters → 422 with only `link_token: ["El campo link token es obligatorio."]`. Laravel default text, not frozen.
  2. Well-formed token without a valid pending row (unknown/expired/used, or purpose ≠ link) → 410 `GOO-004`.
  3. `password` missing → 422 `password`.
  4. Wrong password → 401 `GOO-003` (5th failure deletes the row).
- Complete order (frozen at M2; site-mismatch behaviour confirmed by backend):
  1. `registration_token` missing, non-string or not 64 characters → 422 with only `registration_token: ["El campo registration token es obligatorio."]`. Laravel default text, not frozen. The client shows it in the generic alert, since there is no visible field.
  2. Well-formed token without a valid pending row (unknown/expired/used, or purpose ≠ register) → 410 `GOO-004`, before any field check.
  3. Invalid or non-string `site` → 422 with only `site: ["Site desconocido."]`.
  4. `site` ≠ pending row's site → 422 with only `site: ["El site no coincide con el del registro iniciado."]`. No field errors.
  5. Field rules.
- The fixed scenario keys are exchange `id_token` values, so any length is fine. Every `link_token`/`registration_token` the mock issues is 64 characters.
- All `{code, message}` bodies and the 429 body exactly as in "Frozen contract (M2)".
- `expires_at`: `new Date(Date.now()+ttl).toISOString()` (ends in `Z`). Tokens: `randomBytes(32).toString("hex")` (64 chars).
- Outcome A (fixed key or stateful) deletes any pending row for that `sub`. The stored `name` is truncated to 100 characters (`slice(0,100)`), and the 202 `name` echoes it.
- Completion field rules reuse a new `completeFieldErrors(site, b, askNombre)`, factored from today's `fieldErrors`/`permisoErrors`. The email rules keep their exact messages.
- es: `fnace`, `cp` required; `profesional` boolean; `pubon` boolean; `nombre` required only when the pending row has `name: null`. fl: `tel` with `+`. All sites: `permiso` and `legon === true`.

- [ ] **Step 1:** Implement:
  - pending `Map` keyed by token, plus a `subIndex` `Map` from `sub` to token (replace on re-exchange);
  - `identityOf(idToken)`, which returns `{sub, email, name, emailVerified, scenario}` for fixed keys and decoded JWTs;
  - the stateful `accounts`/`googleLinks` maps, with `accounts` filled on `/register/email` 201;
  - expiry checked at read time;
  - deletion on success, conflict and the 5th failed link attempt;
  - `MOCK_GOOGLE_TTL_MS` and `MOCK_RATE_LIMIT` env;
  - the 3 paths added to `LIMITS`.
  - No request bodies or tokens are logged; only `METHOD path → status`, as today.
- [ ] **Step 2:** Start `MOCK_API_PORT=8011 npm run mock:api` and run curl checks. Record each status:
  - exchange of every scenario key, with each `{code, message}` body exactly as in the frozen table;
  - 202 bodies: `expires_at` matches `/Z$/` and the token length is 64;
  - exchange with `site: 3` and an empty `id_token` → 422 with only `site`; `platform:"tv"` → `Plataforma desconocida.`;
  - complete with a consumed token **and** empty fields → 410 (not 422);
  - complete/link with a missing token, a non-string token, or a 63-character token → 422 with only `registration_token` / `link_token`;
  - a well-formed 64-character token that is unknown → 410;
  - link with a valid token and no password → 422 `password`, and the attempt counter is unchanged;
  - complete with a valid token, `site:"xx"` and empty fields → only `Site desconocido.`;
  - complete with a valid token, a mismatched site and empty fields → only the frozen mismatch message (no field errors);
  - `mock-google-new` pending, then the stateful flow that ends in A for the same `sub` deletes the pending row (old token → 410);
  - a 150-character JWT `name` → 202 `name` has length 100;
  - flood a Google route past `MOCK_RATE_LIMIT` → 429 `{message:"Too Many Attempts."}`;
  - link wrong ×5 then correct → 401×4, 401, 410;
  - complete valid → 201, reuse → 410;
  - re-exchange `mock-google-new` then complete with the first token → 410;
  - `-expiring` + `sleep 3` → 410;
  - es noname without nombre → 422 `nombre`;
  - stateful JWT mode, using an unsigned JWT built in the shell (`header.payload.x`, base64url):
    - new sub → 202 complete → complete 201 → same JWT again → 200;
    - `/register/email` 201 with `Pere@Example.com` + password, then a JWT with `pere@example.com` → 202 link → that password → 200 → again → 200;
    - `email_verified:false` → 403;
    - a garbage 3-segment token → 401;
  - `MOCK_GOOGLE_TTL_MS=1500` restart + `sleep 2` on a JWT complete → 410;
  - `POST /register/email` checks from the README table unchanged.
- [ ] **Step 3:** In the README, add the Google routes, the scenario table and the env vars.
- [ ] **Step 4:** Commit `feat(mock): endpoints de Google con tokens temporales y escenarios`.

### Task 5: Google flow UI

**Files:**
- Create the `src/components/signup/google/*` files.
- Modify `AccessScreen.tsx`, `api.ts`, `.env.example`.

**Interfaces:**
- Consumes Tasks 1–3.
- `api.ts` adds:
  - `postGoogleExchange(idToken: string, site: Country): Promise<ExchangeOutcome>`
  - `postGoogleLink(linkToken: string, password: string): Promise<LinkOutcome>`
  - `postGoogleComplete(payload: Record<string, unknown>): Promise<CompleteOutcome>`
  - All three use `postJsonWith`.
- `GoogleFlow` (`"use client"`):
  - Props `{ site: Country; children: ReactNode }`. Holds the `GoogleFlowState`.
  - Context exposes `{ exchange(credential: string): void; pending: boolean; notice: AccessNotice | null }`.
  - Renders `children` while `view === "access"`, otherwise the matching screen.
  - A single `inFlight` `useRef<boolean>` guards every call (RF2), and `pending` state disables the buttons.
  - Back arrow on link/complete → `restartGoogleFlow()`.
- `GoogleSignInButton` (`"use client"`):
  - If `process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID` is empty: render today's outlined Google button with `disabled` and `title="Google no está configurado"`.
  - Otherwise: `<Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={…} />`.
    - `initialize` runs once per page load (module-level flag), with `{client_id, callback, ux_mode:"popup", auto_select:false}`. The callback reads the current `exchange` from a ref.
    - `renderButton(ref, {type:"standard", theme:"outline", shape:"pill", size:"large", text:"continue_with", locale:"es", width: 240})` runs on every `onReady`.
    - Ignore callbacks while `pending`.
  - Above the button, the access notice: `role="alert"`, same style as `GenericAlert`.
- `GoogleLinkScreen`:
  - Header "Vincular cuenta" + back.
  - Text: "Ya existe una cuenta de TodoTest con {email}. Introduce tu contraseña de TodoTest para vincular tu cuenta de Google."
  - `PasswordField id="password" autoComplete="current-password"`. Add an optional `autoComplete` prop to `PasswordField`, default `new-password`, so the email flow is unchanged.
  - `PrimaryButton` "Vincular y entrar".
  - A "He olvidado la contraseña" text button toggles the help text: "Para crear una nueva contraseña, usa «He olvidado mi contraseña» en la web de TodoTest y vuelve a continuar con Google." (builder call: the demo has no forgot-password page.)
  - Field errors under the password field. Other errors go to `GenericAlert`.
  - The password is cleared from state after every response.
- `GoogleCompleteScreen`:
  - Header "Completa el registro" + back.
  - Email shown read-only (`<p id="google-email">`, not an input).
  - Site field set:
    - es: `NombreField` only when `name === null`, then `FnaceCpFields`, `ProfesionalCheckbox`, `PermisoSelect PERMISOS_ES`, `ConsentCard CONSENT_ES` (legon + pubon).
    - cl: `PermisoSelect PERMISOS_CL`, `ConsentCard CONSENT_CL`.
    - fl: `TelField`, `PermisoSelect PERMISOS_FL`, `ConsentCard CONSENT_FL`.
  - Submit button "Crear cuenta". No client validation (`noValidate`).
  - Errors for fields not rendered (`site`, `registration_token`, `platform`, and `nombre` when hidden) go to `GenericAlert`.
  - Typed data survives a 422 and is discarded on restart.
- `SignedInView`: header "Sesión iniciada", "Has iniciado sesión. Usuario n.º {id}." and a "Cerrar sesión" button.
  - "Cerrar sesión" clears the state and runs `router.push("/")`.
  - `POST /logout` is not called (design §8 builder call: no backend session cleanup in the demo; noted as a limitation).
- `AccessScreen`: wrap the existing `<main>` in `<GoogleFlow site={country}>`. Replace only the Google placeholder `<button>` with `<GoogleSignInButton />`. Apple and the email button stay as they are.
- `.env.example`: add `NEXT_PUBLIC_GOOGLE_CLIENT_ID=` with a comment: public Web client ID; origins `http://localhost`, `http://localhost:3000`; rebuild after changing it.

- [ ] **Step 1:** Implement the files above. Code comments in Spanish.
- [ ] **Step 2:** `npm run lint && npm run build && npm test` → PASS.
- [ ] **Step 3:** Commit `feat(google): botón de Google, vinculación, registro completo y sesión iniciada`.

### Task 6: e2e harness with GIS stub

**Files:**
- Create `playwright.config.ts`, `e2e/gis-stub.js`, `e2e/fixtures.ts`.
- Modify `package.json` (+ lock), `.gitignore`, `README.md`.

**Harness:**
- `npm i -D @playwright/test@<exact version whose chromium revision is the cached 1255>`. If none matches, use `npx playwright install chromium` and report the download.
- Script: `"test:e2e": "playwright test"`.
- `playwright.config.ts`:
  - `testDir: "e2e"`, chromium only, `workers: 1`, `baseURL: "http://localhost:3100"`.
  - `webServer`:
    1. `MOCK_API_PORT=8011 MOCK_RATE_LIMIT=10000 node scripts/mock-api.mjs`
    2. `next build && next start -p 3100`, with env `NEXT_PUBLIC_API_BASE_URL=http://localhost:8011/api/v1` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID=e2e-dummy.apps.googleusercontent.com`. `process.env` wins over `.env.local`.
  - `reuseExistingServer: false`.
- `e2e/gis-stub.js` defines `window.google.accounts.id` with `initialize(cfg)` (stores the config), `renderButton(el)`, `prompt`, `cancel` and `disableAutoSelect`.
  - `renderButton` injects `<button data-testid="gis-button">Continuar con Google</button>`.
  - On click it reads `window.__gisCredential`. The value `"__cancel__"` means no callback (simulated closed chooser). Otherwise it calls `cfg.callback({credential, select_by:"btn"})`.
- `e2e/fixtures.ts`:
  - Fixture `google(page)`: `page.route("https://accounts.google.com/**", …)` fulfils `/gsi/client` with the stub and aborts everything else.
  - `useCredential(page, key)` sets `window.__gisCredential` via `addInitScript` / `evaluate`.
  - Helper `assertNoTokenLeak(page, tokens: string[])`: no token in `page.url()`; `localStorage.length === 0`, `sessionStorage.length === 0`, `context.cookies()` empty.
  - Response listener that collects `link_token`/`registration_token`/`token` values from `/register/google*` responses.

- [ ] **Step 1:** Install and configure. Run the Task 3 `e2e/email-signup.spec.ts`:
  - es/cl/fl happy path → "Te hemos enviado un correo…";
  - es `mock-taken@` → back to step 1 with the email error.
  
  Expected: PASS.
- [ ] **Step 2:** Commit `test(e2e): Playwright con stub de GIS y regresión del registro por email`.

### Task 7: e2e specs for C-AC1..C-AC3 and Review Focus

**Files:** Create `e2e/google-access.spec.ts`, `e2e/google-link.spec.ts`, `e2e/google-complete.spec.ts`.

Tests (each ends with `assertNoTokenLeak`):
- `google-access.spec.ts`:
  - `button on es, cl and fl` (C-AC1).
  - `cancel does nothing`: `__cancel__` → no request to `/register/google`, no alert.
  - `linked goes to signed-in`: `mock-google-linked` → "Sesión iniciada", "Usuario n.º 9001"; "Cerrar sesión" → `/`.
  - `unverified shows suggestion`: 403 notice with the text "La cuenta de Google no tiene un email verificado" plus the hint "Puedes registrarte o iniciar sesión con tu email."
  - `generic errors`: `mock-google-429`, `mock-google-500` and unknown id → generic notice; button still usable.
  - `exchange body`: request JSON deepEqual `{id_token:"mock-google-new", site:"<site>", platform:"web"}`.
  - The missing-client-ID case (button disabled) is not an e2e test, because it needs a second build. It is manual check M1 (Step 5).
- `google-link.spec.ts` (`mock-google-link`, es):
  - Shows the email.
  - Wrong password → inline error "Contraseña incorrecta" under `#password`, the same `link_token` is reused on retry (request body compare).
  - Correct `mock-password1` → signed in 9002.
  - `mock-google-link-conflict` → access + restart notice (the frozen text of the code: `GOO-004`, `GOO-005` or `GOO-006`).
  - 5 wrong attempts → 6th → access + restart notice.
  - `restart after replaced token` (RF1): from the link screen, `page.request.post` the exchange with the same `id_token` → submit → access + restart notice.
  - `expired token` (RF4): `mock-google-link-expiring`, wait 2.5 s, submit → restart notice.
  - `double submit sends one request` (RF2): `page.route` on `**/register/google/link` holds the first request for 1 s; `dblclick` "Vincular y entrar" → exactly 1 request.
  - `back returns to access with a working button` (RF5).
- `google-complete.spec.ts`:
  - Per site, with `mock-google-new`:
    - es shows fnace, cp, profesional, permiso, legon, pubon and **no** nombre;
    - cl shows only permiso + legon;
    - fl shows tel + permiso + legon;
    - none shows a password field; the email appears read-only.
  - es `mock-google-new-noname` → nombre shown; submit without it → 422 inline `#err-nombre`.
  - Empty submit → 422 inline errors. Fix → resubmit with the same `registration_token` (body compare) → 201 → "Sesión iniciada" 9003.
  - Request body keys exactly as the Task 1 builders, per site.
  - `mock-google-new-conflict` → restart notice.
  - Reuse: complete again with the consumed token via `page.request` → 410.
  - RF1 replaced token, RF4 `mock-google-new-expiring`, RF2 double submit (same pattern as link).
- `google-stateful.spec.ts`: `fixtures.ts` helper `unsignedJwt({sub, email, name?, email_verified})`. The stub uses it as the credential, with a unique sub/email per test run.
  - New identity → complete (cl) → signed in → "Cerrar sesión" → same credential again → signed in directly (A).
  - es email sign-up via `/es/registro` with email E and password P → JWT with E in different case → link screen → P → signed in.

- [ ] **Step 1:** Write the specs.
- [ ] **Step 2:** `npm run test:e2e` → all PASS (record counts).
- [ ] **Step 3:** Fix any failure in the owning task's files (TDD loop). Re-run lint, build and unit tests.
- [ ] **Step 4:** Anti-goal check: `grep -r "mock-google\|__gisCredential" .next/static src` → no matches.
- [ ] **Step 5:** Manual check M1:
  - Build with `NEXT_PUBLIC_GOOGLE_CLIENT_ID=` empty, `curl /es` and confirm the disabled Google button (`disabled`, title text).
  - Then rebuild with the normal env.
- [ ] **Step 6:** Commit `test(e2e): flujo de Google (acceso, vinculación, registro completo)`. Report D1 TESTED to orchestrator with hashes.

### Task 8: Integration with real Google and local Laravel (I1)

Only after B1, D1 and U1, and only when orchestrator authorizes it.
- [ ] `.env.local`: `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1` and the real Web client ID from U1 (never committed).
- [ ] `npm run dev` on `localhost:3000`. The user signs in with the Google test account in their browser (WSL: Windows browser at `http://localhost:3000`).
- [ ] Sequence:
  - new account → complete → signed in;
  - again → A;
  - existing email account (created via `/es/registro` with the Google test email) → wrong password, then correct → signed in.
- [ ] Evidence: screenshots and status codes from DevTools/HAR in the scratchpad. No tokens are recorded.
- [ ] The backend worker cleans rows (not this worker).

## Rollback

- Drop the `feature/google-signin` branch, or revert its commits. The Task 3 refactor is self-contained and keeps the markup identical.
- Remove the `@playwright/test` devDependency if the harness is not kept.
- No runtime dependency, no server or config changes in `next.config.ts`.

## Risks

- GIS iframe button styling cannot match the existing pill buttons exactly (pill + outline + width 240 is the closest).
- FedCM / third-party-cookie behaviour in WSL browsers. Only relevant for I1.
- Calling `google.accounts.id.initialize` more than once logs a GIS warning, hence the once-per-load flag. Behaviour after client-side navigation away and back is covered by the `onReady` remount (RF5 e2e only with the stub; real GIS is verified in I1).
- The texts frozen at M2 are duplicated in the mock and in `GOOGLE_FALLBACK_MESSAGES`. Any later change must be applied to both.
- The `@playwright/test` version must match the cached chromium. Otherwise a browser download (~150 MB) is needed.
- The e2e `next build` overwrites `.next` with e2e env values. Run `npm run build` again before any manual `next start` check.
- Refactoring the field components could change the email flow. Guarded by the HTML diff (Task 3) and the email e2e spec.
- The mock's stateful JWT mode trusts the unverified payload by design. It is only for local mocks; real verification is backend-only. The mock state is lost on restart.
- The signed-in view does not call `POST /logout`, so the Sanctum token stays valid server-side until it expires. Demo limitation (design §8 leaves it to the builder).

## Contract position

- Consumer of design §7.4 as approved. No contract change proposed.
- M2 outcome: platform parameter accepted; texts frozen. Earlier proposals, for reference:
  - Optional `platform` parameter in the shared builders, for byte-identical demos-react copies.
  - Clients display the backend `message` for `GOO-002/003/004/005/006`, so M2 must freeze those texts.

## Estimated effort

| Task | Effort |
|---|---|
| 1–2 | 0.5 d |
| 3 | 0.5 d |
| 4 (incl. stateful JWT mode) | 0.75 d |
| 5 | 1 d |
| 6–7 | 1 d |
| Total D1 | ≈ 3.75 d |
| 8 (I1) | ≈ 0.25 d (depends on U1 and B1) |

## Amendment A2 — "Cerrar sesión" calls `POST /logout` (user 2026-11-29)

Design §8 updated (A2). Authorized by orchestrator on top of e343688. Contract taken from a read-only check of the real Laravel `/logout`:
- Request: `POST {API}/logout` with headers `Authorization: Bearer <session token>` and `Accept: application/json`, no body.
- Valid token → 204 with an empty body; only that token is revoked.
- Missing, invalid or already-revoked token → 401 `{"code":13,"message":"No autenticado"}`.
- Unverified user → 403 `{"code":11,"message":"Email no verificado"}`. Not reachable with Google sessions, so the mock has no scenario for it.

Changes:
- `contract.ts` (shared, byte-identical in demos-react): `LOGOUT_TIMEOUT_MS = 5000` and `postLogout(baseUrl, token, fetchImpl, timeoutMs?) → Promise<"ok" | "failed">`.
  - It never throws.
  - 204 → `"ok"`. Every other status, a network error, the timeout (abort through `AbortController`) or a missing baseUrl → `"failed"`.
  - The token travels only in the `Authorization` header.
- `api.ts`: `postLogout(token)`.
- `GoogleFlow`: logout goes through the same `guarded` in-flight lock (a double click sends one request). After any outcome it clears the in-memory session and runs `router.push("/")`. No error is shown.
- `SignedInView`: the button is disabled while pending.
- `mock-api.mjs`:
  - `POST /api/v1/logout` revokes a session token issued by the mock (Google exchange A, link, complete) → 204. Otherwise → 401 `{code:13,message:"No autenticado"}`.
  - CORS `Access-Control-Allow-Headers` now includes `Authorization`.
  - The route counts toward `MOCK_RATE_LIMIT`.
  - Handlers receive `req`, so the logout handler can read the header.

Tests:
- Unit (`tests/contract.test.mjs`): request shape, 204 → ok, 401/403/500 → failed, network error and no baseUrl → failed (no fetch), timeout aborts → failed.
- e2e (`e2e/google-access.spec.ts`):
  - logout sends exactly one request with `Bearer <token from the exchange>` and no body, gets 204, goes to `/`, and the token is then revoked (401);
  - a 500 or a network failure still goes to `/` with no alert;
  - a double click sends 1 request and the button is disabled while pending.
- Mock HTTP checks: valid → 204 with empty body; reuse → 401 with the exact body; a second token is unaffected; missing header, unknown token or no `Bearer` scheme → 401; link session token valid; preflight allows `authorization`.
