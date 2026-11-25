# cl-us-email-signup (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: ALIGNED (M2, WORKER PLAN ALIGNMENT, 2026-11-25; includes spec §13 Amendment B2: frozen consent texts and contract answers). Not approved for implementation. Code changes are allowed only after the M3 approval relayed by `orchestrator`.
Tasks: D1 (Tasks 0–6), D2 (Task 7).
Branch: `feature/cl-us-email-signup` (from `feature/multi-country-signup` @ 21af2d3).

**Goal:** Working Chile (`/cl/registro`) and United States (`/fl/registro`) email registration with the same two-step model as Spain. The Spain flow stays unchanged for the user.

**Architecture:** This follows approach A of the design: a shared core plus per-country step-1 forms.
- **Shared core:**
  - A pure contract module: request helper, response interpretation, and error→step routing that takes a step-1 field set.
  - A generic client flow container: state machine, deferred errors, disabled back arrow, generic alert, success view.
  - A configurable step-2 form: consent texts, promotions on/off.
- **Per country:** a pure contract module (site value, step-1 field set, payload builders), a step-1 form, and a thin `"use client"` wrapper that binds them to the container.
- **Pages:** all pages stay Server Components and are prerendered as static.

**Tech Stack:** Next.js 16.4.6 (App Router, `cacheComponents`, `partialPrefetching`), React 19.3, TypeScript 5 strict, Tailwind v4, Node 26 (`node --test` with native type stripping), and the global `playwright-cli`. No new npm dependencies.

**Spec:** `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/superpowers/specs/2026-11-25-cl-us-email-signup-design.md` (APPROVED 2026-11-25, including §12 Amendment B1: `/fl` replaces `/us`, and §13 Amendment B2: consent texts and frozen technical answers).
- Builds on `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/superpowers/specs/2026-11-25-multi-country-signup-design.md` (A1–A3).
- Global plan: `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/superpowers/plans/2026-11-25-cl-us-email-signup.md`.
- Brief: `/home/asauric/workspace/projects/todotest-old-orchestrator/docs/features/cl-us-email-signup/demos-next.md`.
- Previous local plan (Spain checklist C1–C16, playwright-cli rules): `docs/superpowers/plans/2026-11-25-multi-country-signup-demos-next.md`.

## Current behaviour (verified 2026-11-25 @ 21af2d3)

Routes are `/`, `/es`, `/cl`, `/us` and `/es/registro`. All are static (○).

**Home and Acceso pages**
- `src/app/page.tsx:4-8`: the home `COUNTRIES` list links "Estados Unidos" to `/us`.
- `src/components/signup/AccessScreen.tsx`:
  - `:6`: `Country = "es" | "cl" | "us"`.
  - `:38-46`: "Regístrate" is a link only for `es`; for CL/US it is a `<span title="Próximamente">`.

**Spain contract module (`src/lib/signup/es-contract.ts`)**
- Generic parts: `interpretResponse` and `postJson` (`:73-132`).
- `stepForErrors` and `step2ErrorsOf` (`:96-103`) are generic logic but bound to the ES `STEP1_FIELDS` (`:29`).
- ES-specific parts: types, `EMPTY_SIGNUP_DATA`, `buildValidatePayload` (`site:"es"`), and `buildRegisterPayload`.
- 17 unit tests live in `tests/es-contract.test.mjs`.

**API wrappers**
- `src/lib/signup/api.ts:15-22`: `validateStep1`/`registerEmail` are bound to the ES builders.

**Spain flow components**
- `src/components/signup/EsEmailSignup.tsx`:
  - The state machine (`:35-99`) is generic.
  - `RENDERED_FIELDS` (`:20-31`), the back href `/es` (`:110`, `:124`) and the success copy (`:113`) are ES-specific.
- `src/components/signup/Step1Form.tsx`: the step-1 form is entirely ES-specific. Its email field (`:52-71`) is the reference markup for the CL/FL email field.
- `src/components/signup/Step2Form.tsx`:
  - `PasswordField` (`:17-60`) is generic.
  - The privacy card (`:90-134`) hard-codes the AUTOINET text, `legon` and `pubon`.

**Mock server (`scripts/mock-api.mjs`)**
- `step1Errors` (`:41-50`) checks only the ES fields and ignores `site`.
- Limits are 20/20 per minute (A2).

## Global Constraints

- **No client-side value validation.** Forms use `noValidate` and carry no `required`, `pattern`, `min`, `max`, `minLength` or `maxLength` attributes, and there are no JS checks. Every click sends a request (spec §3.3).
- **Copy and dropdown values:**
  - All copy is in Spanish for Chile and the US (spec §3.4, non-goal: English).
  - The CL permiso dropdown is hard-coded with the placeholder "Selecciona tu permiso", then `CHB` → "Clase B", `CHC` → "Clase C", in that order (spec §6).
- **US phone field:**
  - `type="tel"`, `autoComplete="tel"`, placeholder "+1 305 555 0123".
  - Sent exactly as typed: no trimming, normalising or prefixing (spec §6). Any international number is allowed (non-goal: US-only).
- **Step 2 for Chile and the US:**
  - Same layout as Spain step 2, with the heading, subtitle and password hint "Entre 8 y 25 caracteres, con letras y números".
  - No promotions checkbox.
  - The "Privacidad y condiciones" card shows ONLY the title and the acceptance checkbox (`legon`). There is no AUTOINET paragraph and no link (spec §13 B2).
  - Acceptance labels, written literally (spec §13 B2):
    - Chile: "He leído y acepto las condiciones contenidas en la política de privacidad."
    - US/Florida: "He leído y acepto las condiciones contenidas en la política de privacidad. Acepto recibir SMS con ofertas y promociones de Todotest, DimeOnline Inc. y sus afiliados y entiendo que puedo revocar mi consentimiento en cualquier momento."
  - The password rule is the same for all sites, so the hint is unchanged (B2).
- **CL/FL payloads:**
  - `site`, `platform:"web"`, the step-1 fields, `password`, `password_confirmation`, `legon`.
  - Never `pubon`, `nombre` or `cesion` (spec §5.1, §6).
- **Success view:** the same text as Spain, "Te hemos enviado un correo para verificar tu cuenta".
- **Routes:**
  - `/cl/registro` and `/fl/registro` are static.
  - `/fl` replaces `/us`, and `/us` is removed with no redirect (B1).
  - The home button "Estados Unidos" links to `/fl`.
- **Spain is unchanged for the user:**
  - Same DOM for `/es` and `/es/registro` step 1.
  - Same payloads and the same behaviour in C1–C16, FIXa and FIXc (spec §3.5, D-AC6).
- **Carried over from multi-country-signup:**
  - API base URL from the literal `process.env.NEXT_PUBLIC_API_BASE_URL`; only `http://localhost:8000/api/v1` (real) or `:8001` (mock).
  - `credentials: "omit"`; data only in React state; token discarded; no `console.*` of form data.
- **Code and Git:**
  - Code comments in Spanish. No new npm dependencies. Do not touch the `AGENTS.md` managed block.
  - No push, merge or deploy.
  - Browser artefacts stay in the scratchpad.

## Review Focus

1. **Spain regression after the shared-core refactor.**
   - Task 0 records an HTML baseline of `/`, `/es` and `/es/registro`; Tasks 2 and 5 diff against it.
   - The moved unit tests keep every ES assertion.
   - Task 6 re-runs C1–C16, FIXa and FIXc against the mock; Task 7 runs an ES smoke against the backend.
2. **A step-1 422 on `permiso` (CL) or `tel` (US) at final submit.** The flow must go back to step 1 with the error shown and step-2 errors deferred.
   - Task 1: unit tests for `stepForErrors` with the CL and FL field sets.
   - Task 4: mock scenarios `mock-late-permiso@` and `mock-late-tel@`.
   - Task 6: N10.
3. **A US phone typed without `+`** (e.g. "305 555 0123") must be sent as typed and the 422 on `tel` shown next to the field, not as a generic error.
   - Task 3: unit test (passthrough).
   - Task 4: the mock rejects it.
   - Task 6: N6. Task 7: N6 against the backend.
4. **CL/FL payloads never carry `pubon`, `nombre` or `cesion`.**
   - Task 3: unit tests on the exact key sets.
   - Task 6/7: N9 (`request-body`).
5. **A validate `site` outside {es, cl, fl}** (unknown, missing or non-string) returns a 422 with only `site` ("Site desconocido."), which is shown in the generic alert.
   - Task 4: the mock returns it.
   - Task 6: N13, by rewriting the request body with `playwright-cli route`.
   - Task 7: a curl check.

---

## File structure

| Path | Kind | Responsibility |
|---|---|---|
| `src/lib/signup/contract.ts` | create, pure TS, no runtime imports | Shared types (`FieldErrorMap`, `ApiOutcome`, `FetchLike`, `BaseStep2Data`), `interpretResponse`, `postJson`, `stepForErrors(errors, step1Fields)`, `step2ErrorsOf(errors, step1Fields)` |
| `src/lib/signup/es-contract.ts` | modify | Keeps only the ES-specific types, `STEP1_FIELDS`, `EMPTY_SIGNUP_DATA` and builders (type-only imports from `./contract`) |
| `src/lib/signup/cl-contract.ts` | create, pure | `ClSignupData`, `CL_STEP1_FIELDS`, `EMPTY_CL_SIGNUP_DATA`, `buildClValidatePayload`, `buildClRegisterPayload` |
| `src/lib/signup/fl-contract.ts` | create, pure | Same set for `fl` (`tel`) |
| `src/lib/signup/permisos-cl.ts` | create, pure | `PERMISOS_CL` |
| `src/lib/signup/consent-texts.ts` | create, pure | `ConsentTexts` type; `CONSENT_ES` (current text, verbatim), `CONSENT_CL`, `CONSENT_FL` (frozen in spec §13 B2) |
| `src/lib/signup/api.ts` | modify | `postValidate(payload)` and `postRegister(payload)` bound to the base URL and global `fetch` |
| `src/components/signup/TwoStepSignup.tsx` | create, `"use client"` | Generic flow container (state machine moved from `EsEmailSignup`) |
| `src/components/signup/EmailField.tsx` | create | The email field extracted verbatim from `Step1Form` (shared by ES, CL, FL) |
| `src/components/signup/Step2Form.tsx` | modify | Takes `consent: ConsentTexts`; renders `pubon` only when `consent.promotionsLabel` is set |
| `src/components/signup/EsEmailSignup.tsx` | modify, `"use client"` | Thin ES binding of `TwoStepSignup` |
| `src/components/signup/Step1Form.tsx` | modify | Uses `EmailField`; otherwise unchanged |
| `src/components/signup/ClStep1Form.tsx`, `FlStep1Form.tsx` | create | Country step-1 forms |
| `src/components/signup/ClEmailSignup.tsx`, `FlEmailSignup.tsx` | create, `"use client"` | Country bindings of `TwoStepSignup` |
| `src/components/signup/AccessScreen.tsx` | modify | `Country = "es" \| "cl" \| "fl"`; "Regístrate" links to `/${country}/registro` for all three |
| `src/app/page.tsx` | modify | "Estados Unidos" → `/fl` |
| `src/app/us/page.tsx` | delete | B1 |
| `src/app/fl/page.tsx`, `src/app/cl/registro/page.tsx`, `src/app/fl/registro/page.tsx` | create | Static pages |
| `tests/contract.test.mjs` | create | Shared-core tests (generic tests moved from `es-contract.test.mjs` plus new routing tests) |
| `tests/es-contract.test.mjs` | modify | Keeps the ES-specific tests |
| `tests/cl-contract.test.mjs`, `tests/fl-contract.test.mjs`, `tests/consent-texts.test.mjs` | create | Country and consent tests |
| `scripts/mock-api.mjs`, `README.md` | modify | Per-site rules, new scenarios, routes/docs |

**Why pure modules use only `import type`:** Node's type stripping needs explicit `.ts` extensions for runtime imports between modules. Next's tsconfig does not enable `allowImportingTsExtensions`. `import type` is erased by both, so it works in tests and in the build without a config change. Runtime composition (contract + country builders) happens in `api.ts` and the client components.

**Why each country has a client wrapper:** a Server Component page cannot pass functions (payload builders, renderers) to a Client Component. So each country has its own `"use client"` binding, and pages only render `<EsEmailSignup/>`, `<ClEmailSignup/>` or `<FlEmailSignup/>`. Pages stay static. No request APIs and no server `fetch` (checked against `node_modules/next/dist/docs/01-app/` in Task 5).

---

### Task 0: Spain baseline (before any code change)

**Files:** none (evidence in `<scratchpad>/e2e/baseline-<ts>/`)

- [ ] **Step 1:** Run `npm run build`, start `next start -p 3100`, then save `curl -s` of `/`, `/es` and `/es/registro`. Normalise them with `sed -E 's/(_next\/static\/[^"]+)|(\?dpl=[^"&]+)/<asset>/g'` (build hashes) to `baseline/<route>.html`. Stop the server.
- [ ] **Step 2:** Run `npm test`. Expected: 17/17 pass. Record it.

### Task 1: Shared contract core (Spain moved onto it)

**Files:**
- Create: `src/lib/signup/contract.ts`, `tests/contract.test.mjs`.
- Modify: `src/lib/signup/es-contract.ts`, `tests/es-contract.test.mjs`, `src/lib/signup/api.ts`, `src/components/signup/EsEmailSignup.tsx` (imports and the 2-arg calls only).

**Interfaces (produces):**
- Types `FieldErrorMap`, `ApiOutcome`, `FetchLike`, and `BaseStep2Data = { password: string; passwordConfirmation: string; legon: boolean }`.
- `interpretResponse(status: number, body: unknown): ApiOutcome`.
- `postJson(baseUrl: string | undefined, path: string, payload: Record<string, unknown>, fetchImpl: FetchLike): Promise<ApiOutcome>`.
- `stepForErrors(errors: FieldErrorMap, step1Fields: readonly string[]): 1 | 2`.
- `step2ErrorsOf(errors: FieldErrorMap, step1Fields: readonly string[]): FieldErrorMap`.
- `es-contract.ts` keeps `STEP1_FIELDS`, `EMPTY_SIGNUP_DATA`, `buildValidatePayload`, `buildRegisterPayload` and the ES types. `Step2Data` becomes `BaseStep2Data & { pubon: boolean }`.
- `api.ts`: `postValidate(payload)` and `postRegister(payload)` return `Promise<ApiOutcome>`.

- [ ] **Step 1: Write the failing tests.**
  - Move the generic tests (interpretResponse ×5, postJson ×5) from `tests/es-contract.test.mjs` to `tests/contract.test.mjs`, importing `../src/lib/signup/contract.ts`, with the same names and assertions.
  - Move the `stepForErrors`/`step2ErrorsOf` tests too, passing `["nombre","email","fnace","cp","permiso","profesional"]` explicitly, with the same assertions.
  - Add new tests:
    - `stepForErrors({ permiso: ["x"], password: ["y"] }, ["email","permiso"]) === 1`
    - `stepForErrors({ tel: ["x"] }, ["email","tel"]) === 1`
    - `stepForErrors({ password: ["y"], legon: ["z"] }, ["email","tel"]) === 2`
    - `step2ErrorsOf({ tel: ["t"], password: ["p"] }, ["email","tel"])` deep-equals `{ password: ["p"] }`
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (`contract.ts` module not found).
- [ ] **Step 3:** Create `contract.ts` by moving the bodies from `es-contract.ts`, adding the `step1Fields` parameter. Trim `es-contract.ts` to its ES-specific parts. Update `api.ts`, and update `EsEmailSignup` to call `stepForErrors(e, STEP1_FIELDS)` and `step2ErrorsOf(e, STEP1_FIELDS)`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass, with a count of at least 17 + 4. Then run `npm run lint`: 0 problems. Then run `npm run build`: success, all routes ○.
- [ ] **Step 5:** Commit `refactor(signup): núcleo de contrato compartido entre países`.

### Task 2: Shared flow container and configurable step 2 (Spain moved onto them)

**Files:**
- Create: `src/components/signup/TwoStepSignup.tsx`, `src/components/signup/EmailField.tsx`, `src/lib/signup/consent-texts.ts`, `tests/consent-texts.test.mjs`.
- Modify: `Step2Form.tsx`, `Step1Form.tsx`, `EsEmailSignup.tsx`.

**Interfaces (produces):**
- `ConsentTexts`:
  - `title: string` ("Privacidad y condiciones")
  - `paragraphs: string[]` (empty for CL/FL; the card then renders no paragraph)
  - `acceptLabel: string`
  - `promotionsLabel?: string`
  - No link field: no site shows a link (B2).
- `CONSENT_ES` holds the current ES text verbatim (paragraph, `legon` label, `pubon` label).
- `TwoStepSignup<D extends BaseStep2Data>` props:
  - `{ accessHref: string; initialData: D; step1Fields: readonly string[]; renderedFields: readonly string[]; validate: (d: D) => Promise<ApiOutcome>; register: (d: D) => Promise<ApiOutcome>; renderStep1: (p: StepRenderProps<D>) => ReactNode; consent: ConsentTexts }`
  - `StepRenderProps<D> = { data: D; errors: FieldErrorMap; pending: boolean; onChange: (patch: Partial<D>) => void; onSubmit: () => void }`
- `Step2Form` props: `StepRenderProps<BaseStep2Data & { pubon?: boolean }> & { consent: ConsentTexts }`.
- `EmailField({ value, messages, onChange })` renders exactly the current ES email markup (ids `email`/`err-email`).

- [ ] **Step 1: Write the failing test** `tests/consent-texts.test.mjs`:
  - "CONSENT_ES conserva el texto aprobado": exact `title`, `paragraphs` (the one AUTOINET paragraph), `acceptLabel` and `promotionsLabel` strings copied from `Step2Form.tsx:95-131`.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement:
  - `consent-texts.ts` (ES only for now).
  - `TwoStepSignup`: move the state machine, header, alert and success view out of `EsEmailSignup` unchanged, parameterising `/es`, the step-1 fields and the rendered fields.
  - `Step2Form`: takes `consent`.
  - `EmailField`.
  - `EsEmailSignup`: binds ES with `accessHref="/es"`, the ES builders via `postValidate`/`postRegister`, `renderStep1` → `Step1Form`, and `consent={CONSENT_ES}`.
- [ ] **Step 4:** Run `npm test` (all pass), `npm run lint` (0) and `npm run build` (○ only).
- [ ] **Step 5: Spain DOM regression.**
  - Start `next start` and re-capture `/`, `/es` and `/es/registro` with the Task 0 normalisation.
  - Run `diff -u baseline/… after/…`. Expected: no differences.
  - Any difference is a defect: fix it, don't accept it.
- [ ] **Step 6:** Run the quick check C8 (step 2 empty → password/legon errors) and C12 against the mock with playwright-cli (rules as in Task 6). Expected: PASS.
- [ ] **Step 7:** Commit `refactor(signup): contenedor de flujo y paso 2 configurables`.

### Task 3: Chile and US contract modules, permisos and consent texts

**Files:**
- Create: `src/lib/signup/cl-contract.ts`, `src/lib/signup/fl-contract.ts`, `src/lib/signup/permisos-cl.ts`, `tests/cl-contract.test.mjs`, `tests/fl-contract.test.mjs`.
- Modify: `src/lib/signup/consent-texts.ts`, `tests/consent-texts.test.mjs`.

**Interfaces (produces):**
- Chile:
  - `ClSignupData = { email: string; permiso: string } & BaseStep2Data`
  - `CL_STEP1_FIELDS = ["email","permiso"]`
  - `EMPTY_CL_SIGNUP_DATA`
  - `buildClValidatePayload(d) → { site:"cl", email, permiso }`
  - `buildClRegisterPayload(d) → { site:"cl", email, permiso, platform:"web", password, password_confirmation, legon }`
- US:
  - `FlSignupData = { email: string; tel: string } & BaseStep2Data`
  - `FL_STEP1_FIELDS = ["email","tel"]`
  - `EMPTY_FL_SIGNUP_DATA`
  - `buildFlValidatePayload(d)` and `buildFlRegisterPayload(d)`, with `site:"fl"` and `tel` in place of `permiso`.
- `PERMISOS_CL = [{ code:"CHB", label:"Clase B" }, { code:"CHC", label:"Clase C" }]` (frozen).
- `CONSENT_CL` and `CONSENT_FL` have no `promotionsLabel`.

- [ ] **Step 1: Write the failing tests.**
  - `tests/cl-contract.test.mjs`:
    - `CL_STEP1_FIELDS` exact.
    - The validate payload with empty data deep-equals `{ site:"cl", email:"", permiso:"" }`.
    - The register payload deep-equals the exact 7-key object.
    - "sin pubon/nombre/cesion": `assert.equal(k in payload, false)` for each of the three.
    - `PERMISOS_CL` deep-equals the frozen list.
  - `tests/fl-contract.test.mjs`: the same shape with `tel`, plus "tel se envía tal cual": `buildFlValidatePayload({ ...EMPTY, tel: " 305 555 0123" }).tel === " 305 555 0123"`.
  - `tests/consent-texts.test.mjs`, extended:
    - "CL/FL sin casilla de promociones": `promotionsLabel === undefined`.
    - "CL/FL sin párrafo ni enlace": `paragraphs` deep-equals `[]`.
    - Exact `title` ("Privacidad y condiciones") and `acceptLabel` equal to the Chile and US/Florida labels in Global Constraints (spec §13 B2).
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the three modules, writing the B2 consent labels literally.
- [ ] **Step 4:** Run `npm test` (all pass) and `npm run lint` (0).
- [ ] **Step 5:** Commit `feat(signup): contratos de Chile y Estados Unidos`.

### Task 4: Mock server per-site rules

**Files:** Modify `scripts/mock-api.mjs` and `README.md`.

Rules (spec §5, §6; the mock only imitates the backend, and its messages are illustrative except for `tel`):

**Site and step-1 rules (`step1Errors(site, body)`)**
- **Site:** `site` unknown, missing or not a string → 422 with only `{ site: ["Site desconocido."] }` (spec §13 B2).
- **`es`:** unchanged.
- **`cl`:**
  - `email` is required.
  - `permiso` is required; a value whose uppercase is not in {CHB, CHC} → `permiso: ["El permiso seleccionado no es válido."]`.
- **`fl`:**
  - `email` is required.
  - `tel`:
    - Missing or empty → `tel: ["El teléfono es necesario."]` (spec §5.3).
    - Not starting with `+` → `tel: ["El teléfono no es válido."]`.

**Register (`cl`/`fl`)**
- The site's step-1 rules apply.
- Password rules are as today.
- `legon !== true` → 422 `legon`.
- Any `pubon`, `nombre` or `cesion` is ignored.

**Scenarios**
- The current scenarios stay (`mock-429`, `mock-500`, `mock-taken`, `mock-late-taken`, `mock-late-429`, `mock-late-500`).
- New `mock-late-permiso@` (cl): validate 204; register 422 `permiso`.
- New `mock-late-tel@` (fl): validate 204; register 422 `tel`.
- Limits stay 20/20 (A2).

- [ ] **Step 1: Curl expectations script.** Write `<scratchpad>/mock-checks.sh` with these `curl -s -o /dev/null -w '%{http_code}'` cases; expected codes are in brackets:
  - validate `{site:"xx"}`, `{}` and `{site:1}` [422, only `site`: "Site desconocido."]
  - cl empty [422 email+permiso]
  - cl `permiso:"chb"` + valid email [204]
  - cl `permiso:"X"` [422]
  - fl empty [422 tel message]
  - fl `tel:"305 555 0123"` [422 `tel`]
  - fl `tel:"+13055550123"` [204]
  - cl register with `mock-late-permiso` [422 `permiso`]
  - fl register with `mock-late-tel` [422 `tel`]
  - cl register valid + `legon:true` [201]
  - es valid validate [204] (regression)
- [ ] **Step 2:** Run the script against the current mock. Expected: FAIL on the new cases.
- [ ] **Step 3:** Implement the rules and scenarios. Update the README: the routes (`/fl`, `/cl/registro`, `/fl/registro`, no `/us`) and the scenario table rows.
- [ ] **Step 4:** Re-run the script. Expected: all match. Then run `npm run lint`: 0.
- [ ] **Step 5:** Commit `feat(mock): reglas por sitio para Chile y Estados Unidos`.

### Task 5: Routes and UI for Chile and the US

**Files:**
- Create: `src/app/fl/page.tsx`, `src/app/cl/registro/page.tsx`, `src/app/fl/registro/page.tsx`, `ClStep1Form.tsx`, `FlStep1Form.tsx`, `ClEmailSignup.tsx`, `FlEmailSignup.tsx`.
- Modify: `src/app/page.tsx`, `AccessScreen.tsx`.
- Delete: `src/app/us/page.tsx`.

**Copy and fields**
- Metadata titles: "Acceso · Estados Unidos" (`/fl`), "Registro · Chile", "Registro · Estados Unidos".
- `ClStep1Form`:
  - Card heading "Finaliza tu registro".
  - `EmailField`.
  - "Permiso*" select (`id="permiso"`): placeholder option `""` "Selecciona tu permiso", then `PERMISOS_CL`.
  - "Continuar" inside the card; `StepProgress step={1}`.
- `FlStep1Form`:
  - Same heading and `EmailField`.
  - "Teléfono*" input: `id="tel"`, `type="tel"`, `autoComplete="tel"`, placeholder "+1 305 555 0123", with `FieldErrors id="err-tel"`.
  - No `pattern` or `maxLength`.

**Flow bindings**
- `ClEmailSignup`/`FlEmailSignup` bind `TwoStepSignup` with:
  - `accessHref` `/cl` / `/fl`
  - the country builders, step-1 field set and rendered fields (`email`, `permiso`|`tel`, `password`, `password_confirmation`, `legon`)
  - `CONSENT_CL` / `CONSENT_FL`
- `<main lang="es">` is unchanged.

- [ ] **Step 1:** Re-read `node_modules/next/dist/docs/01-app/` for page metadata and static rendering with `cacheComponents` (any change since multi-country-signup Task 4). Note what was consulted in the commit body.
- [ ] **Step 2:** Implement. Static pages only: no `params`, no request APIs.
- [ ] **Step 3:** Run `npm run lint` (0) and `npm run build`. Expected: routes `/`, `/es`, `/es/registro`, `/cl`, `/cl/registro`, `/fl`, `/fl/registro`, all ○, and no `/us`.
- [ ] **Step 4:** Run `next start`, then:
  - `curl`: `/fl` 200, `/us` 404, `/cl/registro` contains "Paso 1 de 2" and "Selecciona tu permiso", `/fl/registro` contains "+1 305 555 0123".
  - Re-run the Task 0 diff for `/es` and `/es/registro`. Expected: no differences.
  - For `/`, the only expected difference is `href="/us"` → `href="/fl"`.
- [ ] **Step 5:** Commit `feat(signup): registro por email para Chile y Estados Unidos`.

### Task 6: Browser checklist against the mock (D1 evidence)

**Setup and rules**
- `.env.local` → `http://localhost:8001/api/v1`, then rebuild.
- Run `npm run mock:api` and `next start -p 3100` in the background.
- Evidence goes in `<scratchpad>/e2e/clfl-mock-<ts>/`, where `<scratchpad>` is `/tmp/claude-1000/-home-asauric-workspace-projects-todotest-demos/94335e7d-97aa-4841-9e20-a13de965f86a/scratchpad`.
- playwright-cli rules are as in the previous plan's Task 6:
  - `--config=/home/asauric/workspace/projects/todotest-demos/.playwright/cli.config.json` on `open` only.
  - The working directory is the evidence folder.
  - `run-code --filename=` for timing-sensitive checks; echoed code output is discarded and only the result line is kept.
  - `close-all` at the end.

**New checks**

| ID | Check | D-AC / RF |
|---|---|---|
| N1 | Home "Estados Unidos" → `/fl` (Acceso); `/us` → 404 | D-AC1 |
| N2 | `/cl` and `/fl` "Regístrate" open `/cl/registro` / `/fl/registro`; the step-1 back arrow returns to `/cl` / `/fl`; `/es` behaviour unchanged | D-AC1 |
| N3 | CL step 1 shows Email + Permiso; the dropdown lists exactly the placeholder, "Clase B", "Clase C"; selecting each sends `CHB` / `CHC` (`request-body`) | D-AC2 |
| N4 | US step 1 shows Email + Teléfono (`type=tel`, placeholder "+1 305 555 0123") | D-AC2 |
| N5 | Empty "Continuar" → POST validate 422 → errors next to email/permiso (CL) and email/tel with "El teléfono es necesario." (US); stays on step 1 | D-AC3 |
| N6 | US `tel` "305 555 0123" → `request-body` has it verbatim; 422 on `tel` shown next to the field, no generic alert | RF3 |
| N7 | Valid step 1 → 204 → step 2 (both) | D-AC3 |
| N8 | Step 2 (both): the "Privacidad y condiciones" card has only the acceptance checkbox, with the exact B2 label (Chile / US-Florida); no AUTOINET paragraph, no link, no promotions checkbox; password hint unchanged; empty submit → 422 password/legon shown, stays on step 2 | D-AC4 |
| N9 | Valid submit → 201 → success view; `request-body` keys are exactly `site, email, permiso\|tel, platform, password, password_confirmation, legon` (no `pubon`/`nombre`/`cesion`); local/session storage and cookies empty | D-AC4, RF4 |
| N10 | `mock-late-taken@` (both), `mock-late-permiso@` (CL), `mock-late-tel@` (US) → back to step 1 with the field error, data kept; the password mismatch in the same submit reappears on step 2 after "Continuar" | D-AC5, RF2 |
| N11 | `mock-429@` (step 1), `mock-late-500@` (step 2), and the mock stopped (step 1) → generic alert, data kept, same step (both countries for 429; one country each for the others) | D-AC5 |
| N12 | The step-2 back arrow keeps all data; the back arrow is disabled while the final submit is pending (FIXc technique: 4 s route delay) — both | D-AC5 |
| N13 | `route` rewrites the validate body `site` to `"xx"` → 422 with "Site desconocido." shown in the generic alert, data kept | RF5 |
| N14 | Eye toggles work independently (CL) | spec §6 |
| C15+ | `git grep -nE 'todotest\.(com\|es)\|https://' -- src .env.example` shows no API host other than localhost | D-AC7 (carried) |

**Spain regression (D-AC6, RF1)**
- Re-run C1–C14, C16, FIXa and FIXc from the previous plan unchanged.
- Two documented expectation changes from B1 and this feature:
  - C1: the third button opens `/fl`.
  - C2: CL/FL "Regístrate" are now links.

- [ ] **Step 1:** Setup.
- [ ] **Step 2:** Run C15+.
- [ ] **Step 3:** Run N1–N14, with a screenshot and the relevant request/response dumps per check in `N<n>/`.
- [ ] **Step 4:** Run the Spain regression into `ES/C<n>/`.
- [ ] **Step 5:** Fix failures, one commit per fix, re-running the affected checks plus `npm test`, `npm run lint` and `npm run build`.
- [ ] **Step 6:** Tear down: stop the servers, `close-all`, and confirm `git status` is clean.
- [ ] **Step 7:** Report `TESTED` (D1) to `orchestrator` with commits, command outputs, the results table and evidence paths. Ask for the human visual review of the N3, N4 and N8 screenshots.

### Task 7: Local integration against the backend (D2)

Starts only after `orchestrator` reports B1 `TESTED`.

**Preconditions**
- Backend-laravel confirms through `orchestrator` that Horizon is paused (`horizon:pause`), so no real email is sent (global plan D2).
- Test addresses are only `mcs-test-<x>@todotest.com`.

- [ ] **Step 1:** Set `.env.local` → `http://localhost:8000/api/v1`, rebuild and start. Run the read-only curl preflight `OPTIONS` on both paths (expect 204 and ACAO `*`). Then run the read-only `curl` validate with `site:"xx"` → 422 `site` (RF5).
- [ ] **Step 2:** Run the validate-only checks against the backend (no user created): N3, N5, N6 and N7 for both countries, plus an ES validate-only smoke (C4 and a valid step 1 → 204).
- [ ] **Step 3:** Exactly one full registration per country:
  - `mcs-test-cl-<ts>@todotest.com` with `CHB`.
  - `mcs-test-fl-<ts>@todotest.com` with `+13055550123`.
  - Run N8 empty submit first, then N9.
  - Then N10 by re-registering the same address (register returns 422 on `email`, so no new user).
- [ ] **Step 4:** Tear down. Ask backend-laravel through `orchestrator` for:
  - the read-only DB verification (`pais` cl/fl, `permiso_activo` CHB/FLD, `tel` E164, legal doc 9/10)
  - local cleanup of both users
  - `horizon:continue`
- [ ] **Step 5:** Commit any fixes. Report `TESTED` (D2) with check results, timestamps, evidence paths and the created addresses.

---

## Rollback

- Every task is a separate commit on `feature/cl-us-email-signup`.
- Reverting Tasks 5→1 in order restores the multi-country-signup state at 21af2d3, including `/us`. Dropping the branch has the same effect.
- There is no data or storage state to undo. Local DB users are cleaned by backend-laravel.

## Risks

- **Spain regression from the refactor.**
  - Mitigated by the HTML baseline diff (Tasks 2 and 5), the unchanged ES unit assertions, and the full C1–C16/FIXa/FIXc re-run.
  - Residual risk: client-only behaviour after step 1 is not covered by the HTML diff. It is covered by playwright.
- **Consent layout.** The long US/Florida label sits in the same card style as Spain's checkbox labels. The visual review of N8 decides whether it reads well. The visible Chile text is shorter than doc 9, which is the user's decision (B2); the backend still records doc 9.
- **Real-email side effect in D2.** This depends on Horizon being paused before any register call. Task 7 does not start registrations without that confirmation.
- **Removing `/us` breaks old links.** This is accepted (B1, no redirect).
- **Phone autofill.** Browsers may autofill `tel` in national format without `+`. The backend then returns 422 on `tel`, which is shown next to the field (RF3). Accepted.
- **Mock drift.** Mock messages for `site`/`permiso`/`tel`-format are illustrative. Only the real backend run (Task 7) proves the backend's texts.
- **Tooling assumptions carried over.** The Node ≥ 22.18 type stripping requirement for `npm test`, and playwright-cli needing the repo config, are unchanged from the previous plan.

## Contract questions: resolved at M2 (spec §13 Amendment B2, 2026-11-25)

1. **Consent texts:** frozen.
   - Chile and US/Florida show only the acceptance checkbox, with the labels quoted in Global Constraints.
   - There is no paragraph and no link: the DB has no policy URL.
   - The backend still records doc 9 (Chile) and doc 10 (US).
   - Written literally in Task 3 and checked in N8.
2. **422 shape and keys:** the 422 shape is unchanged (`{message, errors: Record<field, string[]>}`).
   - The cl/fl keys are `email`, `permiso`, `tel` and `site`.
   - The password-mismatch key is `password`.
   - The rendered fields in Task 5 match these keys.
3. **Permiso case:** `permiso` is case-insensitive on both endpoints, and demos-next sends uppercase codes.
4. **Unsupported site:** an unknown, missing or non-string `site` on validate returns a 422 with only `site` ("Site desconocido."), shown in the generic alert. The mock mirrors this (Task 4), and N13 checks it.
5. **Password hint:** the password rule is identical for all sites, so the hint stays "Entre 8 y 25 caracteres, con letras y números".

No open contract questions remain.
