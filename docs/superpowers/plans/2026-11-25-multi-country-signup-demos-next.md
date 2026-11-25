# multi-country-signup (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: ALIGNED (M2, WORKER PLAN ALIGNMENT, 2026-11-25; includes spec Amendment A1 §12). Not approved for implementation. Code changes are allowed only after M3 approval relayed by `orchestrator`.
Tasks: D1 (Tasks 4), D2 (Tasks 1–3, 5–6), D3 (Task 7).
Branch: `feature/multi-country-signup` (from `main` @ b8d5831).

**Goal:** Home with 3 country buttons → "Acceso" pages for ES/CL/US (screen 1), plus a working ES 2-step email registration (screens 3 and 4) that calls `POST /register/email/validate` and `POST /register/email` on the Laravel API directly from the browser.

**Architecture:** Static App Router routes (`/es`, `/cl`, `/us`, `/es/registro`). All pages are Server Components and are prerendered (no request APIs, no `fetch` on the server, nothing that `cacheComponents` would block). The only Client Component is the ES registration flow. It keeps both steps' data in React state (memory only) on one route. It calls the API with `fetch` from the browser, using `credentials: "omit"`. The pure contract logic (payload building, response interpretation, error→step mapping, the POST helper with an injectable `fetch`) lives in one dependency-free TS module. It is unit-tested with Node's built-in test runner. Mocks are provided by a standalone dependency-free Node HTTP server that mimics the frozen contract, including CORS.

**Tech Stack:** Next.js 16.4.6 (App Router, `cacheComponents`, `partialPrefetching`), React 19.3, TypeScript 5 strict, Tailwind CSS v4, Node 26 (`node --test` with native type stripping). No new npm dependencies.

**Spec:** `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/superpowers/specs/2026-11-25-multi-country-signup-design.md` (APPROVED 2026-11-25, including §12 Amendment A1: frozen permiso list §12.1, frozen technical values §12.4, D-AC8 §12.5). Global plan: `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/superpowers/plans/2026-11-25-multi-country-signup.md`. Brief: `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/features/multi-country-signup/demos-next.md`. Screens: `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/features/multi-country-signup/screens_shot.png` (screens 1, 3, 4 in scope).

## Current behaviour (verified 2026-11-25)

- `src/app/page.tsx:2-8` renders only `<h1>TT DEMO</h1>`. There are no other routes, components, `src/lib`, API calls, env usage, or tests.
- `src/app/layout.tsx` has `lang="ca"`, Geist fonts, and metadata title "TT DEMO".
- `.gitignore` ignores `.env*`, so an example env file needs a negation rule.

## Global Constraints

- No client-side value validation: forms use `noValidate`. They have no `required`, `pattern`, `min`, `max` or `minLength` attributes and no JS checks. Every click on "Continuar" or "Confirmar registro" sends a request (spec §6, D-AC4).
- API base URL comes only from `process.env.NEXT_PUBLIC_API_BASE_URL` (literal access, so it is inlined at build time per `node_modules/next/dist/docs/01-app/02-guides/environment-variables.md`). The example value is `http://localhost:8000/api/v1`. There is never a production or test host in code or in committed files (D-AC7).
- `fetch` uses `credentials: "omit"`, `Content-Type: application/json` and `Accept: application/json`.
- Personal data and passwords live only in React state. There is no localStorage, sessionStorage, cookies or `console.*` of form data (spec §6, D-AC7). The 201 token is discarded.
- All copy is in Spanish for all three countries. Layout, texts and order follow the screens.
- Apple, Google and "Iniciar sesión con e-mail" are `type="button"` with no handler and `title="Próximamente"`. CL/US "Regístrate" is not a link.
- Permiso options are hard-coded in `src/lib/signup/permisos-es.ts` (the frozen list of spec §12.1, written literally in Task 2). `X` is never an option. The initial value is `""` with the placeholder "Selecciona tu permiso".
- Payloads always include every field: `permiso: ""` when untouched, booleans `false` when unchecked, `cesion` never sent.
- `fnace` comes from `<input type="date">`, whose `.value` is always `YYYY-MM-DD` regardless of browser locale. An incomplete date gives `""`, which is sent as is.
- Code comments are in Spanish. No new npm dependencies. Do not touch the managed block in `AGENTS.md`.
- Never call production or test hosts. Integration runs only against `http://localhost:8000/api/v1`. There are no pushes, merges or deploys.

## Review Focus

1. The same email is registered between validate (204) and final submit, so `/register/email` returns 422 on `email`. The flow must return to step 1 with the error shown and keep all data. Covered by Task 1 (`stepForErrors`), Task 3 (mock `mock-late-taken@`) and Task 6 checklist C9.
2. A non-ES browser locale with a date input must still send `fnace` as `YYYY-MM-DD`. Covered by Task 1 (payload passthrough) and Task 6 checklist C11 (en-US locale).
3. An untouched dropdown and unchecked boxes must still send `permiso: ""`, `profesional: false`, `legon: false` and `pubon: false`, and the backend 422 must be shown next to `permiso` or `legon`. Covered by Task 1 tests and Task 6 checklist C4 and C8.
4. A 429, a 5xx or a network failure in either step must show a generic message, keep the data and stay on the step, and the button must be re-enabled. Covered by Task 1 (`interpretResponse`, `postJson` network test) and Task 6 checklist C6, C7 and C10.
5. A double click on submit must not send two requests: the button is disabled while a request is pending. Covered by Task 5 (the `pending` state disables the button) and Task 6 checklist C5.

---

## File structure

| Path | Kind | Responsibility |
|---|---|---|
| `src/lib/signup/es-contract.ts` | create, pure TS, **no imports** | Types, payload builders, response interpretation, error→step mapping, `postJson` with an injectable fetch |
| `src/lib/signup/api.ts` | create | Thin wrappers that bind `NEXT_PUBLIC_API_BASE_URL` and the global `fetch` |
| `src/lib/signup/permisos-es.ts` | create | Hard-coded permiso list (placeholder until M2 freeze) |
| `src/components/signup/icons.tsx` | create | Inline SVG icons: Apple, Google, mail, user, eye, eye-off, chevron-left, chevron-right, shield |
| `src/components/signup/ScreenHeader.tsx` | create | Back arrow (`backHref` link or `onBack` button) + title |
| `src/components/signup/AccessScreen.tsx` | create, Server Component | Screen 1 |
| `src/components/signup/EsEmailSignup.tsx` | create, `"use client"` | Flow state machine (step 1 / step 2 / done) and API calls |
| `src/components/signup/Step1Form.tsx` | create, client (imported by the flow) | Screen 3 fields + permiso + profesional |
| `src/components/signup/Step2Form.tsx` | create, client (imported by the flow) | Screen 4 fields + privacy block |
| `src/components/signup/FieldErrors.tsx` | create | Renders `string[]` messages under a field |
| `src/app/page.tsx` | modify | Heading "TT DEMO" + 3 country buttons |
| `src/app/es/page.tsx`, `src/app/cl/page.tsx`, `src/app/us/page.tsx` | create | `<AccessScreen country=…/>` + metadata |
| `src/app/es/registro/page.tsx` | create | `<EsEmailSignup/>` + metadata |
| `tests/es-contract.test.mjs` | create | `node --test` unit tests for `es-contract.ts` |
| `scripts/mock-api.mjs` | create | Dependency-free mock of both endpoints (port 8001) |
| `.env.example` | create | `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1` |
| `.gitignore` | modify | Add `!.env.example` after `.env*` |
| `package.json` | modify | Scripts `"test": "node --test tests/"` and `"mock:api": "node scripts/mock-api.mjs"` |
| `README.md` | modify | Short section: env, mock server, test command |

Route decision: static folders (option A from research) instead of `[country]`. The ES registration differs from CL/US, three explicit pages are clearer than a dynamic segment with `generateStaticParams` plus guards, and everything is prerendered. The registration lives at `/es/registro` as one route with in-memory step state. This satisfies "back arrow keeps data" without cross-route state. The back arrow in step 1 goes to `/es`, the back arrow in step 2 goes to step 1 (state kept), and the back arrow on "Acceso" goes to `/`. The signup pages wrap their content in `<main lang="es">`, because the root layout stays `lang="ca"`.

Test harness justification: there is no framework in the repo. Node 26 runs `.ts` natively (type stripping), so `node --test` unit-tests the pure contract logic with zero dependencies. Constraints: `es-contract.ts` must have no imports, must not use TS-only runtime syntax (no `enum`, `namespace` or parameter properties), and is imported from `.mjs` tests by relative path with the `.ts` extension. UI behaviour is not unit-tested. It is covered by lint, build, curl and the manual browser checklist (Task 6/7).

---

### Task 1: Contract module + unit tests (D2)

**Files:**
- Create: `src/lib/signup/es-contract.ts`, `tests/es-contract.test.mjs`
- Modify: `package.json` (add the `test` script)

**Interfaces (Produces):**
```ts
export type Step1Data = { nombre: string; email: string; fnace: string; cp: string; permiso: string; profesional: boolean };
export type Step2Data = { password: string; passwordConfirmation: string; legon: boolean; pubon: boolean };
export type EsSignupData = Step1Data & Step2Data;
export type FieldErrorMap = Record<string, string[]>;
export type ApiOutcome = { kind: "ok" } | { kind: "fields"; errors: FieldErrorMap } | { kind: "generic" };
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export const STEP1_FIELDS: readonly string[]; // ["nombre","email","fnace","cp","permiso","profesional"]
export const EMPTY_SIGNUP_DATA: EsSignupData; // strings "", booleans false
export function buildValidatePayload(d: Step1Data): Record<string, unknown>;
export function buildRegisterPayload(d: EsSignupData): Record<string, unknown>;
export function interpretResponse(status: number, body: unknown): ApiOutcome;
export function stepForErrors(errors: FieldErrorMap): 1 | 2;
export function postJson(baseUrl: string | undefined, path: string, payload: Record<string, unknown>, fetchImpl: FetchLike): Promise<ApiOutcome>;
```

- [ ] **Step 1: Write the failing tests** (and add `"test": "node --test tests/"` to `package.json`) in `tests/es-contract.test.mjs` (`import { test } from "node:test"; import assert from "node:assert/strict"; import * as c from "../src/lib/signup/es-contract.ts";`):
  - `buildValidatePayload(EMPTY_SIGNUP_DATA)` deep-equals `{ site: "es", nombre: "", email: "", fnace: "", cp: "", permiso: "", profesional: false }`.
  - `buildRegisterPayload({...EMPTY_SIGNUP_DATA, fnace: "2000-01-31"})` deep-equals `{ site: "es", platform: "web", nombre: "", email: "", fnace: "2000-01-31", cp: "", permiso: "", profesional: false, password: "", password_confirmation: "", legon: false, pubon: false }` and has no `cesion` key.
  - `interpretResponse(204, null)` and `interpretResponse(201, { token: "t" })` → `{ kind: "ok" }` (no token in the result).
  - `interpretResponse(422, { message: "m", errors: { email: ["x"] } })` → `{ kind: "fields", errors: { email: ["x"] } }`. A 422 with `errors` missing or not an object → `{ kind: "generic" }`. A string value is normalised to a one-element array.
  - `interpretResponse(429, {})`, `(500, { code: "REG-001", message: "Error interno" })` and `(404, null)` → `{ kind: "generic" }`.
  - `stepForErrors({ email: ["x"], password: ["y"] })` → `1`. `stepForErrors({ password: ["y"] })` → `2`. `stepForErrors({ legon: ["y"] })` → `2`. `stepForErrors({ site: ["y"] })` → `2`.
  - `postJson` with a stub fetch records `url === "http://h/api/v1/register/email/validate"` for `baseUrl "http://h/api/v1/"` (a trailing slash is tolerated), and `init.method === "POST"`, `init.credentials === "omit"`, headers `Content-Type`/`Accept` `application/json`, and `JSON.parse(init.body)` equals the payload.
  - `postJson` with a stub that rejects (`TypeError("Failed to fetch")`) → `{ kind: "generic" }`. With `baseUrl` `undefined` or `""` → `{ kind: "generic" }` and the stub is not called. With a stub returning `new Response(JSON.stringify({message:"m",errors:{cp:["c"]}}), {status:422})` → fields. With `new Response(null,{status:204})` → ok. With a 500 non-JSON body → generic.
- [ ] **Step 2: Run** `npm test` and expect it to fail (module not found).
- [ ] **Step 3: Implement** `es-contract.ts` per the interfaces. `postJson` reads the body with `res.text()`, then uses `JSON.parse` in a try/catch (an empty or invalid body becomes `null`). It never logs anything.
- [ ] **Step 4: Run** `npm test` (all pass), `npm run lint` (0 errors) and `npm run build` (succeeds; the test file must not break type-checking).
- [ ] **Step 5: Commit:** `git add src/lib/signup/es-contract.ts tests/es-contract.test.mjs package.json && git commit -m "feat(signup): contrato ES de registro por email con tests"`

### Task 2: Env + API bindings + permiso placeholder (D2)

**Files:**
- Create: `src/lib/signup/api.ts`, `src/lib/signup/permisos-es.ts`, `.env.example`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: `postJson`, `buildValidatePayload`, `buildRegisterPayload`, `ApiOutcome` (Task 1).
- Produces: `validateStep1(d: Step1Data): Promise<ApiOutcome>` (path `/register/email/validate`), `registerEmail(d: EsSignupData): Promise<ApiOutcome>` (path `/register/email`), `export const PERMISOS_ES: readonly { code: string; label: string }[]`.

- [ ] **Step 1:** In `api.ts`, `const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;` (literal access, so it is inlined) and the two wrappers passing `fetch`. Import from `./es-contract` (the Next bundler resolves it without an extension).
- [ ] **Step 2:** In `permisos-es.ts`, write the frozen list (spec §12.1) literally, in this order, as `{ code, label }` (the `code` is sent, the `label` is shown). The Spanish comment cites spec §12.1:
  1. `B` → "B (Turismo)"
  2. `A` → "A1/A2 (Motocicleta)"
  3. `AM` → "AM (Ciclomotor)"
  4. `C` → "C1/C (Camión)"
  5. `D` → "D1/D (Autobús)"
  6. `EB` → "B+E (Remolque)"
  7. `EC` → "C+E (Remolque)"
  8. `ADR` → "ADR (Mercancías peligrosas)"
  9. `CAM` → "CAP (Mercancías)"
  10. `CAV` → "CAP (Viajeros)"
  11. `COM` → "Competencia profesional (Mercancías)"
  12. `COV` → "Competencia profesional (Viajeros)"
  13. `CON` → "Consejero seguridad"
  14. `REP` → "Recuperación puntos"
  - Verify: exactly 14 entries, there is no `X`, and the order is as above (D-AC8).
- [ ] **Step 3:** Create `.env.example` with `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1` and a comment saying never to use a production URL and to use `http://localhost:8001/api/v1` for the mock. Add `!.env.example` to `.gitignore` right after `.env*`.
- [ ] **Step 4: Verify:** `git check-ignore -v .env.example` prints nothing (not ignored), `git check-ignore .env.local` prints the path, and `npm run lint`, `npm run build` and `npm test` all pass.
- [ ] **Step 5: Commit** `src/lib/signup/api.ts`, `src/lib/signup/permisos-es.ts`, `.env.example` and only the `!.env.example` hunk of `.gitignore` (`git add -p .gitignore`; never the user's `.playwright-cli/` hunk). Check `git diff --cached` before committing. Message: `feat(signup): configuración de API y lista de permisos ES`.

### Task 3: Mock API server (D2)

**Files:** create `scripts/mock-api.mjs`; modify `package.json` (`"mock:api": "node scripts/mock-api.mjs"`), `README.md`.

Behaviour (port `process.env.MOCK_API_PORT ?? 8001`, base path `/api/v1`, `node:http` only):
- Every response sends `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: POST, OPTIONS` and `Access-Control-Allow-Headers: Content-Type, Accept`. `OPTIONS` → 204.
- It logs only `METHOD path → status`, never bodies.
- Scenario by email local part (both endpoints): `mock-429@…` → 429 `{"message":"Too Many Attempts."}`; `mock-500@…` → 500 `{"code":"REG-001","message":"Error interno"}`; `mock-taken@…` → 422 `{ email: ["El email ya está registrado."] }`.
- `POST /api/v1/register/email/validate`: 422 for each empty `nombre|email|fnace|cp|permiso` (`"El campo <x> es obligatorio."`) or a non-boolean `profesional`. Otherwise 204 with no body.
- `POST /api/v1/register/email`: the same step-1 checks, plus an empty `password` → 422 on `password`, `password !== password_confirmation` → 422 `password` ("La confirmación no coincide."), and `legon !== true` → 422 on `legon`. `mock-late-taken@…` passes validate but fails here with 422 on `email` (Review Focus 1). `mock-late-429@…` / `mock-late-500@…` pass validate and return 429 / 500 here. Otherwise 201 `{"token":"mock-token"}`.
- The 422 body shape is `{ "message": "Los datos proporcionados no son válidos.", "errors": { field: [msg] } }`.
- Throttle realism (spec §12.4), in memory per client IP over a sliding 60 s window: `/register/email/validate` 20/min, `/register/email` 20/min (raised from 10/min by spec §13 Amendment A2). Above the limit → 429 `{"message":"Too Many Attempts."}`. `OPTIONS` is never counted.
- Unknown path → 404 `{}`.

- [ ] **Step 1:** Implement the script.
- [ ] **Step 2: Verify with curl** (the server runs in the background and is stopped afterwards):
  - `curl -s -o /dev/null -w '%{http_code}' -X OPTIONS localhost:8001/api/v1/register/email` → `204`
  - validate with all fields empty → `422` and a body with 5 field keys
  - validate with valid data → `204`
  - register with `mock-late-taken@x.com` → `422` (email); `mock-late-429@x.com` → validate `204`, register `429`; `mock-late-500@x.com` → validate `204`, register `500`
  - `mock-429@x.com` → `429`, `mock-500@x.com` → `500`
  - 21 quick validate POSTs → the 21st returns `429` with body `{"message":"Too Many Attempts."}`; 25 OPTIONS calls never return 429
  - register valid → `201`
- [ ] **Step 3:** Add a README section covering how to set up `.env.local` from `.env.example`, `npm run mock:api` with `NEXT_PUBLIC_API_BASE_URL=http://localhost:8001/api/v1` (requires restarting/rebuilding Next, because the value is inlined), the mock scenarios table, and `npm test`.
- [ ] **Step 4: Commit:** `feat(signup): servidor mock de los endpoints de registro`.

### Task 4: Home + "Acceso" pages (D1 → D-AC1, D-AC2)

**Files:** create `src/components/signup/icons.tsx`, `ScreenHeader.tsx`, `AccessScreen.tsx`, `src/app/{es,cl,us}/page.tsx`; modify `src/app/page.tsx`.

**Interfaces (Produces):**
- `ScreenHeader({ title, backHref, onBack }: { title: string; backHref?: string; onBack?: () => void })`: a back chevron (`next/link` if `backHref`, `<button type="button">` if `onBack`) with `aria-label="Volver"` and the title.
- `AccessScreen({ country }: { country: "es" | "cl" | "us" })`: a Server Component.

Copy and layout (screen 1, mobile-first card `max-w-sm mx-auto`, works at desktop width):
- Header "Acceso" (back → `/`). Outlined pill buttons "Apple" and "Google" with logos, a separator line with "o", an outlined button "Iniciar sesión con e-mail" with an envelope icon, and the text "¿No tienes cuenta? **Regístrate**".
- ES: "Regístrate" is a `next/link` to `/es/registro`. CL/US: a bold `<span title="Próximamente">`, which is not a link.
- Home: keep `<h1>TT DEMO</h1>` and add 3 `next/link` buttons "España" → `/es`, "Chile" → `/cl`, "Estados Unidos" → `/us`.
- Page metadata titles: "Acceso · España", "Acceso · Chile", "Acceso · Estados Unidos".

- [ ] **Step 1:** Implement the components and pages. Do not use `"use client"` here.
- [ ] **Step 2: Verify:** `npm run lint` and `npm run build`. The build output must list `/`, `/es`, `/cl` and `/us` as static (○). Then run `npx next start -p <free port>` and curl:
  - `/` contains `TT DEMO`, `href="/es"`, `href="/cl"` and `href="/us"`.
  - `/es` contains `Acceso`, `Apple`, `Google`, `Iniciar sesión con e-mail` and `href="/es/registro"`.
  - `/cl` and `/us` contain `Regístrate` but not `href="/es/registro"`.
  - Stop the server afterwards.
- [ ] **Step 3: Commit:** `feat(signup): home con países y pantallas de acceso`.

### Task 5: ES 2-step flow (D2 → D-AC3, D-AC4, D-AC6)

**Files:** create `src/components/signup/{EsEmailSignup,Step1Form,Step2Form,FieldErrors}.tsx` and `src/app/es/registro/page.tsx`.

**Interfaces:**
- Consumes: `EsSignupData`, `EMPTY_SIGNUP_DATA`, `FieldErrorMap`, `stepForErrors` (Task 1); `validateStep1`, `registerEmail`, `PERMISOS_ES` (Task 2); `ScreenHeader` and icons (Task 4).
- `EsEmailSignup()` (`"use client"`) state: `step: 1 | 2 | "done"`, `data: EsSignupData`, `errors: FieldErrorMap`, `genericError: boolean`, `pending: boolean`.
- `Step1Form({ data, errors, pending, onChange, onSubmit })` and `Step2Form({ data, errors, pending, onChange, onSubmit })`, where `onChange: (patch: Partial<EsSignupData>) => void` and `onSubmit: () => void`.
- `FieldErrors({ messages }: { messages?: string[] })` renders nothing when empty. Errors are linked to inputs with `aria-describedby`.

Behaviour:
- Step 1 ("Registro" header back → `/es`; card "Finaliza tu registro"):
  - "Nombre completo*" (placeholder "Ej. Juan Pérez", user icon) and "Email*" (`type="email"`, placeholder "nombre@ejemplo.com", mail icon).
  - "Fecha de nacimiento*" (`type="date"`) and "Código postal*" (placeholder "28001") side by side.
  - "Permiso*" `<select>` with first option `value=""` "Selecciona tu permiso", followed by `PERMISOS_ES`. It is never disabled.
  - Checkbox "Soy profesional de la formación vial".
  - Button "Continuar ›" and footer "Paso 1 de 2" with a half progress bar.
  - Submit flow: `pending=true`, clear errors, call `validateStep1`. On `ok`, go to step 2. On `fields`, set the errors and stay. On `generic`, set `genericError` and stay. Finally set `pending=false`.
- Step 2 ("Registro" header back → `onBack` sets step 1 and keeps data; heading "Configura tu acceso"; subtitle "Protege tu cuenta para guardar tu progreso y estadísticas de estudio."):
  - "Contraseña" and "Repetir contraseña", each `type="password"` with an independent eye toggle (`aria-label` "Mostrar contraseña"/"Ocultar contraseña"). The hint under the first field says "Entre 8 y 25 caracteres, con letras y números".
  - Card "Privacidad y condiciones" (shield icon) with the exact texts below, a privacy checkbox (`legon`) and a promotions checkbox (`pubon`).
  - "Paso 2 de 2" with a full progress bar, and the button "Confirmar registro ›".
  - Submit flow: call `registerEmail`. On `ok`, set step `"done"`, discard the token and clear the password fields from state. On `fields`, set the errors and go to step `stepForErrors(errors)`. On `generic`, set `genericError` and stay.
- Done view: "Te hemos enviado un correo para verificar tu cuenta" plus a link "Volver al inicio" → `/`.
- The generic error, shown in either step, is `role="alert"` with the text "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos." Field errors whose key is not rendered (e.g. `site`, `platform`) are listed inside this same alert box.
- Forms use `noValidate` and `onSubmit` with `preventDefault`. The submit button is `disabled={pending}`.
- Exact privacy copy (from screen 4):
  - "AUTOINET INTERACTIVO, S.L. como responsable del tratamiento tratará tus datos con la finalidad de gestionar tu inscripción para acceder al área privada de la web. Puedes acceder, rectificar y suprimir tus datos, así como ejercer otros derechos consultando la información adicional y detallada sobre protección de datos en nuestra Política de Privacidad."
  - Privacy checkbox: "He leído y acepto las condiciones contenidas en la política de privacidad sobre el tratamiento de mis datos para gestionar la inscripción en el registro web AUTOINET INTERACTIVO, S.L."
  - Promotions checkbox: "Doy mi consentimiento para recibir promociones y ofertas relacionadas con mi aprendizaje por parte de AUTOINET INTERACTIVO, S.L. a través de mi correo electrónico."
  - "Política de Privacidad" is plain text, not a link (no URL was provided).

- [ ] **Step 1:** Implement the components and the `/es/registro` page (a Server Component page rendering `<EsEmailSignup/>`, metadata "Registro · España").
- [ ] **Step 2: Verify:** `npm run lint`, `npm run build` (`/es/registro` static) and `npm test`.
  - `grep -rnE 'required|pattern=|minLength|maxLength|min=|max=' src/components/signup` returns no form constraints.
  - `grep -rnE 'localStorage|sessionStorage|console\.' src` returns nothing.
  - curl `/es/registro` contains `Finaliza tu registro`, `Selecciona tu permiso`, `Soy profesional de la formación vial` and `Paso 1 de 2`.
- [ ] **Step 3: Commit:** `feat(signup): flujo de registro ES en dos pasos`.

### Task 6: Browser checklist against the mock with playwright-cli (D2 evidence)

This is run with `npm run mock:api` plus `npm run build && npx next start` with `NEXT_PUBLIC_API_BASE_URL=http://localhost:8001/api/v1` in `.env.local` (not committed). demos-next executes C1–C16 itself with `playwright-cli` (the `playwright-cli` skill; a global binary under the user's nvm and browsers in `~/.cache/ms-playwright`, so there are no npm dependencies, no `package.json` change and no Playwright test files in the repo). The mock server log (method/path/status) is a second source of evidence that requests were sent. A human reviews only visual fidelity against screens 1/3/4, using the screenshots.

`playwright-cli` rules:
- Always pass `--config=/home/asauric/workspace/projects/todotest-demos/.playwright/cli.config.json` (chromium channel). Without it the default `chrome` channel is missing and `open` fails.
- Run `playwright-cli` with the working directory set to the evidence folder `<scratchpad>/e2e/<run>/`, where `<scratchpad>` is `/tmp/claude-1000/-home-asauric-workspace-projects-todotest-demos/94335e7d-97aa-4841-9e20-a13de965f86a/scratchpad`. Its `.playwright-cli/` output then never lands in the repo.
- Use named sessions (`-s=mock`, `-s=enus`) and close them with `playwright-cli close-all` at the end.
- C11 uses a copy of the config in `<scratchpad>/e2e/cli.config.en-US.json` that adds `"contextOptions": { "locale": "en-US" }` under `browser`. `eval "navigator.language"` must return `en-US` first.

Tool mapping:
- Navigation and DOM: `goto`, `click`, `dblclick`, `fill`, `select`, `check`, `snapshot`, `find`, `eval`.
- Network: `requests`, `request-body`, `response-body`; `route` only as a fallback to force a status code.
- Offline: `network-state-set offline`, or stop the mock server.
- Storage: `localstorage-list`, `sessionstorage-list`, `cookie-list`.
- Evidence: `screenshot`.
- C5: `dblclick` on "Continuar", then count the POSTs to `/register/email/validate` in `requests` (must be 1).

| ID | Check | D-AC / RF |
|---|---|---|
| C1 | Home shows 3 buttons, each opens its Acceso page; back arrow returns home | D-AC1 |
| C2 | Acceso ES/CL/US match screen 1; Apple/Google/email-login clicks do nothing; CL/US "Regístrate" not clickable | D-AC2 |
| C3 | ES "Regístrate" → step 1 with permiso placeholder; checking "profesional" leaves dropdown enabled | D-AC3 |
| C4 | "Continuar" with everything empty → mock log shows POST validate 422; errors appear next to each field incl. permiso | D-AC3, D-AC4, RF3 |
| C5 | Button disabled while pending (double click → one log line) | RF5 |
| C6 | `mock-429@x.com` in step 1 → generic message, data kept, stays on step 1 | D-AC6, RF4 |
| C7 | Mock server stopped → "Continuar" → generic message, data kept | D-AC6, RF4 |
| C8 | Valid step 1 → step 2; "Confirmar registro" with empty passwords and unchecked privacy → 422 on password and legon, stays on step 2 | D-AC4, RF3 |
| C9 | `mock-late-taken@x.com` → validate 204, register 422 → back on step 1 with email error, all data kept | D-AC6, RF1 |
| C10 | `mock-500@x.com` at step 1, and `mock-late-429@x.com` / `mock-late-500@x.com` at step 2 → generic message, data kept, stays on the step | D-AC6, RF4 |
| C11 | Browser in en-US locale: pick a date; `request-body` shows `fnace` `YYYY-MM-DD` | RF2 |
| C12 | Back arrow on step 2 returns to step 1 with all values; forward again keeps passwords | D-AC6 |
| C13 | Valid full submit → success view; `localstorage-list`, `sessionstorage-list` and `cookie-list` are empty | D-AC5 (mock), D-AC7 |
| C14 | Eye toggles show/hide each password independently | spec §6 |
| C16 | Permiso dropdown shows exactly the 14 entries of spec §12.1 in order (placeholder first); DevTools payload sends the code (e.g. selecting "C1/C (Camión)" sends `permiso: "C"`) | D-AC8 |
| C15 | `git grep -nE 'todotest\.(com|es)|https://' -- src .env.example` shows no API host other than localhost | D-AC7 |

- [ ] **Step 1: Setup.** Create `.env.local` with `NEXT_PUBLIC_API_BASE_URL=http://localhost:8001/api/v1` (never committed). Run `npm run build`, start `npx next start -p <free port>` and `npm run mock:api` in the background, and create the evidence folder `<scratchpad>/e2e/mock-<timestamp>/`.
- [ ] **Step 2:** Run C15 (grep).
- [ ] **Step 3:** Run C1–C14 and C16 with `playwright-cli`. Each check gets a subfolder `C<n>/` holding a screenshot, the snapshot `.yml`, and text dumps of the relevant `requests`/`request-body`/`response-body`. Record pass/fail per check.
- [ ] **Step 4:** Fix any failures in code (commit per fix) and re-run the affected checks plus `npm run lint`, `npm run build` and `npm test`.
- [ ] **Step 5:** Tear down. Stop the servers, run `playwright-cli close-all`, and confirm that `git status` shows no new files from the runs.
- [ ] **Step 6:** Report `TESTED` (D1+D2) with commits, command outputs, a per-check results table and evidence paths. Ask for the human visual-fidelity review of the screenshots for C2 (screen 1), C3 (screen 3) and C8 (screen 4).

### Task 7: Local integration against the backend branch (D3 → D-AC3, D-AC5, D-AC6)

Starts only after `orchestrator` reports B1 `TESTED` and backend-laravel runs its branch at `http://localhost:8000`.

- [ ] **Step 1:** Set `.env.local` to `http://localhost:8000/api/v1`, then rebuild and start.
- [ ] **Step 2:** Run a curl preflight: `curl -si -X OPTIONS -H 'Origin: http://localhost:3000' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type,accept' http://localhost:8000/api/v1/register/email/validate` must allow the origin. This is read-only.
- [ ] **Step 3:** Run checklist C3, C4, C8, C16, C9 (using a second registration of an email created during the test), C11, C12 and C13 against the real backend with `playwright-cli`, under the same rules and evidence layout as Task 6 (`<scratchpad>/e2e/laravel-<timestamp>/`). The final submit uses only a mailbox controlled by the team (provided via orchestrator). A 429 is exercised only if backend-laravel agrees (21 quick validates, limit 20/min). The verification email received in the mailbox (D-AC5) is checked by the human. The DB check stays with backend-laravel (Step 4).
- [ ] **Step 4:** Ask backend-laravel (via orchestrator) for a read-only DB check of the created user(s) (`pais=es`, permiso) and for cleanup of the local DB afterwards. Report the results.
- [ ] **Step 5:** Commit any fixes, then report `TESTED` (D3).

---

## Rollback

Each task is a separate commit on `feature/multi-country-signup`, so a revert per commit or dropping the branch restores the bare home. There is no data, storage or deploy state to undo.

## Risks

- **The browser tool needs the repo config.** `playwright-cli` must always get `--config` pointing at the repo's `.playwright/cli.config.json`. Without it the missing `chrome` channel makes `open` fail.
- **Browser artefacts must stay out of the repo.** Snapshots, screenshots and dumps (which may contain test emails and dummy passwords) are written only under the scratchpad. Runs use the scratchpad as working directory, and the teardown verifies with `git status`.
- **Some checks stay with people.** Visual fidelity is a human judgement based on the screenshots. D-AC5's mailbox check (human) and DB check (backend-laravel) also stay outside demos-next.
- **Untracked playwright files.** The user's uncommitted playwright setup files (the `.gitignore` hunk for `.playwright-cli/`, `.claude/skills/`, `.playwright/`) are pending a user decision. Until then they are never included in demos-next commits: `.gitignore` edits are staged hunk by hunk (`git add -p`) with only the `!.env.example` line.
- **Changing the URL requires a rebuild.** `NEXT_PUBLIC_API_BASE_URL` is inlined at build time, so switching between the mock and Laravel requires a rebuild or a dev server restart. This is documented in the README.
- **Real backend behaviours the mock may not reproduce.** If backend preflight or CORS behaves differently from the research claim (`*`), browser calls fail with a generic message. Task 7 Step 2 detects this.
- **Slow responses.** `email:dns` validation in the backend can be slow or flaky offline, and the button stays disabled meanwhile.
- **Permiso list drift.** The permiso list is hard-coded (frozen §12.1). Future changes to the `permisos` table will not be reflected automatically.
- **Approximate visual fidelity.** Icons are hand-made inline SVGs, not official brand assets, and the Apple/Google marks are only visual.
- **Node version.** The `node --test` harness relies on Node ≥ 22.18/23.6 type stripping. Node 26.7.0 is installed. An older Node would break `npm test` only, not the app.

## Contract questions: resolved at M2 (orchestrator, 2026-11-25)

1. 422 shape `{"message": string, "errors": {"<field>": string[]}}`: frozen. The defensive normalisation and the "malformed → generic" fallback stay.
2. Requests with `Accept: application/json` always get JSON 422/429/500: frozen. The backend proves it.
3. `OPTIONS` preflight is allowed on both paths and is not throttled. The backend proves it with curl. Task 7 Step 2 re-checks it.
4. The password-mismatch key is the Laravel `confirmed` default (`password`). The backend confirms the exact key. Both `password` and `password_confirmation` are rendered.
5. `site`/`platform` errors in the generic alert: accepted.
6. Permiso list: frozen in spec §12.1 (Task 2).
7. Also accepted: `!.env.example` in `.gitignore`, the mock on :8001, and `node --test` for the pure module.

No open contract questions remain. Spec §12.2/§12.3 (profile update, welcome email, DGT batches) are backend-only and do not affect demos-next.
