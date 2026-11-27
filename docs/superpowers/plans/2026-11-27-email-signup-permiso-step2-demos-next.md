# email-signup-permiso-step2 (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: ALIGNED (M2, WORKER PLAN ALIGNMENT, 2026-11-27: permiso 422 messages frozen from M1-B; see `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/email-signup-permiso-step2/status.md`). Not approved for implementation. Code changes are allowed only after the M3 approval relayed by `orchestrator`.
Tasks: D1 (Tasks 1–4), D2 (Task 5).
Branch: `feature/email-signup-permiso-step2` (from `feature/cl-us-email-signup` @ 7d5020f).

**Goal:** The "Permiso" dropdown is the first field of step 2 in the Spain, Chile and Florida email sign-up flows. Spain and Chile no longer show it on step 1, and the validate payload no longer carries it.

**Architecture:**
- `permiso` moves into the shared step-2 data type (`BaseStep2Data`).
- The shared `Step2Form` renders the select from a per-country option list. The list is passed through the `TwoStepSignup` container.
- Validate payload builders drop `permiso`. Register payload builders add it explicitly.
- Error routing is unchanged in code: it keeps using each country's step-1 field set, which now excludes `permiso`.
- The mock server splits its step-1 (validate) rules from register-only permiso rules.

**Tech Stack:** Next.js 16.4.6 (App Router, `cacheComponents`, `partialPrefetching`), React 19.3, TypeScript 5 strict, Tailwind v4, Node 26 (`node --test` with native type stripping), and the global `playwright-cli`. No new npm dependencies.

**Spec:** `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/specs/2026-11-27-email-signup-permiso-step2-design.md` (APPROVED 2026-11-27, including §10 Amendment P1)
- Global plan: `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/plans/2026-11-27-email-signup-permiso-step2.md`
- Brief: `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/email-signup-permiso-step2/demos-next.md`
- Previous local plans: `docs/superpowers/plans/2026-11-25-cl-us-email-signup-demos-next.md` (checks N1–N14) and `docs/superpowers/plans/2026-11-25-multi-country-signup-demos-next.md` (Spain checks C1–C16, FIXa, FIXc, playwright-cli rules)

## Current behaviour (verified 2026-11-27 @ 7d5020f)

**Shared core**
- `src/lib/signup/contract.ts:12-16`: `BaseStep2Data = { password, passwordConfirmation, legon }`.
- `contract.ts:46-53`: `stepForErrors(errors, step1Fields)` returns 1 if any error key is a step-1 field. `step2ErrorsOf` keeps the other errors.

**Per-country contracts**
- `es-contract.ts`:
  - `:5-12`: `Step1Data` includes `permiso`.
  - `:19`: `STEP1_FIELDS = [nombre, email, fnace, cp, permiso, profesional]`.
  - `:34-44`: `buildValidatePayload` sends `permiso`.
  - `:47-56`: `buildRegisterPayload` spreads the validate payload.
- `cl-contract.ts`:
  - `:5`: `ClSignupData = { email, permiso } & BaseStep2Data`.
  - `:8`: `CL_STEP1_FIELDS = [email, permiso]`.
  - Validate payload sends `permiso`; register spreads it.
- `fl-contract.ts`: no `permiso`. `FL_STEP1_FIELDS = [email, tel]`.

**Container and forms**
- `src/components/signup/TwoStepSignup.tsx`:
  - Holds a single `data` state across steps, so data survives the back arrow.
  - `:91-107`: a final 422 routes through `stepForErrors` and defers step-2 errors (`deferredErrors`). They are restored when step-1 validate succeeds (`:79-89`).
  - `:151-159`: renders `Step2Form` with no permiso.
- `Step2Form.tsx:242-262`: section "Configura tu acceso" contains the password, then the confirmation. `Step2FormData = BaseStep2Data & { pubon? }`.
- Permiso selects on step 1:
  - Spain: `Step1Form.tsx:93-112` (`PERMISOS_ES`).
  - Chile: `ClStep1Form.tsx:160-180` (`PERMISOS_CL`).
- `FlEmailSignup.tsx:22`: `RENDERED_FIELDS` has no `permiso`.
- Option lists are hard-coded in `permisos-es.ts` and `permisos-cl.ts`. Nothing fetches permisos at runtime.

**Mock and tests**
- `scripts/mock-api.mjs:49-68`: `step1Errors` applies the same per-site rules, including permiso for es/cl, on both endpoints.
- `:92`: `mock-late-permiso` triggers only for `cl`.
- `tests/*.test.mjs`: 5 files, pure contract modules only. `tests/contract.test.mjs:7-8` field sets include `permiso`.

**Next.js:** no Next-specific API changes. The work is client components and pure modules only, with no fetch/caching/route changes, so no bundled-doc guidance is newly relevant. All registro pages stay static Server Components wrapping a `"use client"` flow.

## Global Constraints

- Work only on `feature/email-signup-permiso-step2`. No push, merge or deploy without explicit user authorization.
- Local only: the mock (`http://localhost:8001/api/v1`) and, in D2, the local backend (`http://localhost:8000/api/v1`). Nothing against production.
- No client-side value validation (`noValidate`, no HTML constraints). Copy in Spanish. Code comments in Spanish. No new npm dependencies. Permiso lists stay hard-coded.
- Permiso dropdown:
  - first field of step 2
  - label "Permiso*"
  - placeholder option "Selecciona tu permiso" (value `""`)
  - no preselection
  - sent as `""` if untouched
- Options:
  - Spain: the 14 `PERMISOS_ES` options, unchanged.
  - Chile: `CHB` "Clase B", `CHC` "Clase C".
  - Florida: exactly one, `FLD` → "Clase E".
- Step-1 validation is unchanged except that `permiso` is removed:
  - es validate sends `site, nombre, email, fnace, cp, profesional`
  - cl validate sends `site, email`
  - fl validate sends `site, email, tel` (unchanged)
- Register sends `permiso` for all three sites.
- Permiso 422 messages (frozen at M2, `POST /register/email`, `errors.permiso.0`, all sites): missing / null / `""` → "El permiso es necesario."; unknown code or a code from another site → "Permiso desconocido.". `/register/email/validate` never returns a permiso error and ignores a stray `permiso`. Lowercase codes are accepted (stored uppercase); the UI sends uppercase.
- playwright-cli evidence stays outside the repo, in the session scratchpad. Echoed code output is discarded.
- Do not edit the managed block of `AGENTS.md`.

## Review Focus

1. **RF1:** a final 422 on a step-1 field (e.g. `mock-late-taken@`, or `email` + `permiso` together) returns to step 1, defers the `permiso`/password errors, and keeps the chosen permiso when the user goes forward again. Covered by the Task 1 unit test and check P7.
2. **RF2:** a final 422 with only `permiso` stays on step 2, with the error under the dropdown, not routed to step 1 and not in the generic alert. This includes Florida, which needs `permiso` in `RENDERED_FIELDS`. Covered by the Task 1 unit test and checks P5/P6.
3. **RF3:** back arrow from step 2 to step 1, then "Continuar" again: permiso and passwords are kept. Validate is called again, and it is side-effect free (existing behaviour). Covered by check P8.
4. **RF5:** Spain/Chile step 1 without permiso validates to 204 (no "permiso" required error). Covered by the Task 3 curl check and P4 (mock), and P4 again in D2 (local backend).
5. **Untouched-select submit:** submitting step 2 without touching the select sends `permiso: ""` and shows the error under the dropdown, together with any password/legon errors. Covered by check P5.

## File structure

| File | Change |
|---|---|
| `src/lib/signup/contract.ts` | `BaseStep2Data` gains `permiso: string`; new `export type PermisoOption = { code: string; label: string }` |
| `src/lib/signup/es-contract.ts` | `permiso` leaves `Step1Data`, `STEP1_FIELDS` and the validate payload; added explicitly to the register payload |
| `src/lib/signup/cl-contract.ts` | `ClSignupData = { email: string } & BaseStep2Data`; `CL_STEP1_FIELDS = ["email"]`; same payload split |
| `src/lib/signup/fl-contract.ts` | `EMPTY_FL_SIGNUP_DATA.permiso = ""`; register payload adds `permiso` |
| `src/lib/signup/permisos-fl.ts` (new) | `PERMISOS_FL = [{ code: "FLD", label: "Clase E" }]` |
| `src/lib/signup/permisos-es.ts`, `permisos-cl.ts` | Typed with `PermisoOption`; values unchanged |
| `src/components/signup/Step2Form.tsx` | New prop `permisos`; select rendered first in "Configura tu acceso" |
| `src/components/signup/TwoStepSignup.tsx` | New prop `permisos: readonly PermisoOption[]`, passed to `Step2Form` |
| `src/components/signup/Step1Form.tsx`, `ClStep1Form.tsx` | Permiso select removed |
| `src/components/signup/EsEmailSignup.tsx`, `ClEmailSignup.tsx`, `FlEmailSignup.tsx` | Pass the `permisos` list; FL `RENDERED_FIELDS` gains `permiso` |
| `scripts/mock-api.mjs` | Validate rules without permiso (es/cl); register-only permiso rules for es/cl/fl; `mock-late-permiso` for all sites |
| `README.md` | Mock rules and trigger table |
| `tests/contract.test.mjs`, `es-contract.test.mjs`, `cl-contract.test.mjs`, `fl-contract.test.mjs` | Updated and new cases |

**Decision on R1's two field sets:** the "fields shown on step 1" set (used for routing) and the "validate payload fields" set are now equal for all three countries. The user kept step-1 validation unchanged. So each country keeps one `*_STEP1_FIELDS` constant, used for routing, and the validate builder sends exactly those fields. A test pins the equality (Task 1).

---

### Task 1: Contracts, Florida permisos and unit tests

**Files:**
- Modify: `src/lib/signup/contract.ts:12-16`
- Modify: `src/lib/signup/es-contract.ts`, `src/lib/signup/cl-contract.ts`, `src/lib/signup/fl-contract.ts`
- Modify: `src/lib/signup/permisos-es.ts`, `src/lib/signup/permisos-cl.ts`
- Create: `src/lib/signup/permisos-fl.ts`
- Test: `tests/contract.test.mjs`, `tests/es-contract.test.mjs`, `tests/cl-contract.test.mjs`, `tests/fl-contract.test.mjs`

**Interfaces:**
- Produces:
  - `BaseStep2Data = { permiso: string; password: string; passwordConfirmation: string; legon: boolean }`
  - `PermisoOption`
  - `PERMISOS_FL: readonly PermisoOption[]`
  - Unchanged builder names: `buildValidatePayload`/`buildRegisterPayload`, `buildClValidatePayload`/`buildClRegisterPayload`, `buildFlValidatePayload`/`buildFlRegisterPayload`
  - `STEP1_FIELDS`, `CL_STEP1_FIELDS`, `FL_STEP1_FIELDS`, the `EMPTY_*` constants, and `EsSignupData`/`ClSignupData`/`FlSignupData` (all now carry `permiso` via `BaseStep2Data`)

- [ ] **Step 1: Baseline.** Run `npm test && npm run lint && npm run build` on the untouched branch. Expected: all pass (record the test count).

- [ ] **Step 2: Write the failing tests.** Update the existing assertions and add new ones.

`tests/contract.test.mjs`:
- Field-set constants become:
  - `ES_FIELDS = ["nombre","email","fnace","cp","profesional"]`
  - `CL_FIELDS = ["email"]`
- Replace the assertions that expect `permiso` → 1. New cases:
  - `"stepForErrors: permiso es del paso 2 en todos los países"`: `stepForErrors({ permiso: ["x"] }, F) === 2` for ES_FIELDS, CL_FIELDS and FL_FIELDS (RF2).
  - `"stepForErrors: email + permiso vuelve al paso 1"`: `stepForErrors({ email: ["e"], permiso: ["p"] }, CL_FIELDS) === 1`.
  - `"step2ErrorsOf aplaza permiso"`: `step2ErrorsOf({ email: ["e"], permiso: ["p"], password: ["w"] }, ES_FIELDS)` deep-equals `{ permiso: ["p"], password: ["w"] }` (RF1).

`tests/es-contract.test.mjs`:
- `STEP1_FIELDS` deep-equals `["nombre","email","fnace","cp","profesional"]`.
- `buildValidatePayload({ ...EMPTY_SIGNUP_DATA, permiso: "B" })` has no `permiso` key, and its keys are exactly `site` + `STEP1_FIELDS`.
- `buildRegisterPayload({ ...EMPTY_SIGNUP_DATA, permiso: "B" }).permiso === "B"`. Its keys are exactly `site, nombre, email, fnace, cp, profesional, permiso, platform, password, password_confirmation, legon, pubon`.
- `EMPTY_SIGNUP_DATA.permiso === ""`.

`tests/cl-contract.test.mjs`:
- `CL_STEP1_FIELDS` deep-equals `["email"]`.
- `buildClValidatePayload(EMPTY_CL_SIGNUP_DATA)` deep-equals `{ site: "cl", email: "" }`.
- The register test expects the same 7 keys as today, with `permiso: "CHB"`.
- The `PERMISOS_CL` test is unchanged.

`tests/fl-contract.test.mjs`:
- `buildFlValidatePayload({ ...EMPTY_FL_SIGNUP_DATA, permiso: "FLD" })` deep-equals `{ site: "fl", email: "", tel: "" }`.
- `buildFlRegisterPayload({ ...EMPTY_FL_SIGNUP_DATA, tel: "+13055550123", permiso: "FLD", legon: true })` deep-equals `{ site: "fl", email: "", tel: "+13055550123", permiso: "FLD", platform: "web", password: "", password_confirmation: "", legon: true }`. The test is renamed "…envía exactamente los 8 campos".
- `buildFlRegisterPayload(EMPTY_FL_SIGNUP_DATA).permiso === ""` (untouched select is sent empty).
- `PERMISOS_FL` deep-equals `[{ code: "FLD", label: "Clase E" }]`.

All three contract test files also check that the validate payload keys equal `["site", ...STEP1_FIELDS]` (pins R1's two-sets decision).

- [ ] **Step 3: Run the tests to verify they fail.** Run `npm test`. Expected: FAIL on the new/changed cases (permiso still in validate payloads and field sets; `permisos-fl.ts` missing).

- [ ] **Step 4: Implement the contracts.**
- `permiso: string` goes first in `BaseStep2Data`. Add `PermisoOption` to `contract.ts`.
- ES/CL/FL: validate builders return only `site` + step-1 fields.
- Register builders return `{ ...validatePayload, permiso: d.permiso, platform: "web", password, password_confirmation, legon[, pubon] }`.
- Remove `permiso` from `Step1Data` (ES) and from the explicit CL type.
- Add `permiso: ""` to `EMPTY_FL_SIGNUP_DATA`. The ES and CL empty objects keep it.
- Update the file header comments (Spanish) and the `permisos-*.ts` typing.

- [ ] **Step 5: Run the tests to verify they pass.** Run `npm test`. Expected: PASS, all files. `npm run build` is expected to FAIL here only on the components (Task 2 fixes them). Do not commit a broken build: continue to Task 2 before committing, or commit Tasks 1+2 together.

### Task 2: Step 2 permiso select, step-1 removal and wiring

**Files:**
- Modify: `src/components/signup/Step2Form.tsx` (props and the `:242-262` section)
- Modify: `src/components/signup/TwoStepSignup.tsx` (props `:27-39`, `Step2Form` call `:151-159`)
- Modify: `src/components/signup/Step1Form.tsx:93-112` and the `PERMISOS_ES` import (delete)
- Modify: `src/components/signup/ClStep1Form.tsx:160-180`, the `PERMISOS_CL` import and `permisoInvalid` (delete)
- Modify: `src/components/signup/EsEmailSignup.tsx`, `ClEmailSignup.tsx`, `FlEmailSignup.tsx`

**Interfaces:**
- Consumes: Task 1 types and `PERMISOS_ES`/`PERMISOS_CL`/`PERMISOS_FL`.
- Produces:
  - `Step2Form` props gain `permisos: readonly PermisoOption[]`
  - `TwoStepSignup` props gain `permisos: readonly PermisoOption[]`
  - `Step2Form`'s `onChange` patch can include `permiso`

- [ ] **Step 1: Step2Form select.** In the "Configura tu acceso" section, insert the select after the intro paragraph and before the "Contraseña" field. Reuse the markup and ARIA pattern of the deleted `ClStep1Form` select:
- `<label htmlFor="permiso">Permiso*</label>`
- `<select id="permiso">` with `inputClass` and `aria-invalid`/`aria-describedby="err-permiso"`
- first `<option value="">Selecciona tu permiso</option>`, then one option per `permisos` item (`value=code`, text `label`)
- `<FieldErrors id="err-permiso" messages={errors.permiso} />`, wrapped in `mb-3`

- [ ] **Step 2: Container and wrappers.**
- `TwoStepSignup` forwards `permisos` to `Step2Form`.
- `EsEmailSignup` passes `PERMISOS_ES`, `ClEmailSignup` passes `PERMISOS_CL`, `FlEmailSignup` passes `PERMISOS_FL`.
- FL `RENDERED_FIELDS` becomes `["email", "tel", "permiso", "password", "password_confirmation", "legon"]` (RF2).
- ES/CL `RENDERED_FIELDS` keep `permiso`, unchanged.

- [ ] **Step 3: Remove the step-1 selects.** Remove them from `Step1Form` and `ClStep1Form`. Update the `ClStep1Form` header comment to "solo email".

- [ ] **Step 4: Verify.** Run `npm test && npm run lint && npm run build`. Expected: all pass, and the build route table still shows `/es/registro`, `/cl/registro`, `/fl/registro` as static (○).

- [ ] **Step 5: SSR smoke.** Run `npx next start -p 3100` in the background, then curl `/es/registro`, `/cl/registro`, `/fl/registro`. Expected:
- Each step-1 HTML contains no `id="permiso"` (D-AC1).
- `/cl/registro` contains `id="email"` and no other input except the button.
- `/fl/registro` still contains `id="tel"`.
- Stop the server afterwards.

- [ ] **Step 6: Commit.**
```bash
git add src/lib/signup src/components/signup tests
git commit -m "feat(signup): permiso en el paso 2 para es, cl y fl"
```

### Task 3: Mock server rules and README

**Files:**
- Modify: `scripts/mock-api.mjs:41-104`
- Modify: `README.md` (the "Servidor mock" section)

**Interfaces:**
- Consumes: the site payload shapes from Task 1.
- Produces: mock behaviour used by Task 4.

- [ ] **Step 1: Split the rules.**
- Rename `step1Errors` → `validateErrors(b)`. Remove permiso from es and cl:
  - es: `nombre, email, fnace, cp` (blank) plus `profesional` (boolean)
  - cl: `email`
  - fl: unchanged
- Add `permisoErrors(b)`, used only on the register path:
  - missing / null / `""` (non-string or blank) → `["El permiso es necesario."]`
  - not in the site list (case-insensitive) → `["Permiso desconocido."]`
  - Site lists: `PERMISOS_ES = ["B","A","AM","C","D","EB","EC","ADR","CAM","CAV","COM","COV","CON","REP"]`, `PERMISOS_CL = ["CHB","CHC"]`, `PERMISOS_FL = ["FLD"]`.
  - Comment (Spanish) cites the M2 freeze. `validateErrors` never looks at `permiso`, so a stray `permiso` sent to validate is ignored.
- Register order in `handle()`:
  1. `validateErrors`, then the `mock-taken` email override.
  2. If no errors yet: the late triggers. `mock-late-permiso` now applies to every site (`errors.permiso = ["Permiso desconocido."]`).
  3. Merge `permisoErrors` without overwriting an existing `permiso` entry.
  4. Password/legon checks, as today.
  - Consequence: `mock-late-taken@` with an empty permiso returns `email` + `permiso` (needed for RF1/P7).

- [ ] **Step 2: Curl expectations script.** Write `<scratchpad>/mock-checks.sh`, where `<scratchpad>` is this session's scratchpad. Use `curl -s -o /dev/null -w '%{http_code}'` plus a body dump for the 422 cases. Expected codes:
- validate es, all ES step-1 fields valid, no `permiso` [204] (RF5)
- validate cl `{site, email}` [204] (RF5)
- validate fl unchanged valid [204]; validate cl `{site:"cl"}` [422 `email` only, no `permiso`]; validate cl `{site, email, permiso:"XX"}` [204, stray permiso ignored]
- register es/cl/fl valid with permiso `B`/`chb`/`fld` [201]
- register each site without permiso, and with `permiso:""` [422, `errors.permiso[0]` === "El permiso es necesario."]
- register fl with `permiso:"B"` [422, `errors.permiso[0]` === "Permiso desconocido."]
- register cl with `permiso:"FLD"` [422, `errors.permiso[0]` === "Permiso desconocido."]
- register `mock-late-permiso@` es/fl with valid data [422 `permiso` only]
- register `mock-late-taken@` cl with empty permiso [422 `email` + `permiso`]
- unknown site [422 `site` only], unchanged

- [ ] **Step 3: Run it.** Run `npm run mock:api` in the background, then the script. Expected: every case matches. Stop the mock.

- [ ] **Step 4: README.**
- Mock rules: es (`nombre, email, fnace, cp, profesional`; register also `permiso` in the ES list), cl (`email`; register also `permiso` `CHB`/`CHC`), fl (`email, tel` with `+`; register also `permiso` `FLD`).
- The `mock-late-permiso@…` row becomes "(es, cl, fl)".

- [ ] **Step 5: Commit.**
```bash
git add scripts/mock-api.mjs README.md
git commit -m "feat(mock): permiso solo en el registro final para es, cl y fl"
```

### Task 4: Browser checklist against the mock (D1 evidence)

**Setup and rules**
- `.env.local` → `http://localhost:8001/api/v1` (not committed), then `npm run build`.
- Run `npm run mock:api` and `npx next start -p 3100` in the background.
- Evidence goes in `<scratchpad>/e2e/permiso-step2-mock-<ts>/`.
- playwright-cli rules:
  - `--config=/home/asauric/workspace/projects/todotest-demos-next/.playwright/cli.config.json` on `open` only.
  - The working directory is the evidence folder.
  - Use `run-code --filename=` for timing-sensitive checks.
  - Echoed code output is discarded; keep only the result line.
  - Run `close-all` at the end.

**New checks**

| ID | Check | D-AC / RF |
|---|---|---|
| P1 | Step 1: ES shows Nombre, Email, Fecha de nacimiento, Código postal and the profesional checkbox, with no Permiso; CL shows only Email; FL shows Email + Teléfono | D-AC1 |
| P2 | Step 2 (all three): Permiso is the first field, above Contraseña; value `""` with "Selecciona tu permiso" selected; options exactly: ES the 14 labels in `PERMISOS_ES` order, CL "Clase B", "Clase C", FL "Clase E" only | D-AC2 |
| P3 | "Continuar": validate `request-body` keys are exactly ES `site,nombre,email,fnace,cp,profesional`, CL `site,email`, FL `site,email,tel`; no `permiso` | D-AC3 |
| P4 | Empty "Continuar" → 422 errors next to the step-1 fields, no permiso error anywhere, stays on step 1; valid step 1 → 204 → step 2 (all three) | D-AC3, RF5 |
| P5 | Step 2 submitted untouched → `request-body.permiso === ""` → 422 "El permiso es necesario." shown under the dropdown (`#err-permiso`), plus the password/legon errors; stays on step 2; no generic alert (all three) | D-AC4, RF2, Review Focus 5 |
| P6 | `mock-late-permiso@` with a valid permiso (ES, FL) → 422 `permiso` only → stays on step 2, error under the dropdown, no generic alert | RF2 |
| P7 | `mock-late-taken@` with permiso chosen → back to step 1 with the email error; fix the email, "Continuar" → step 2 with the chosen permiso still selected. Then `mock-late-taken@` with permiso untouched → step 1 email error; after "Continuar" the deferred permiso error shows under the dropdown (one country each for ES, CL, FL) | D-AC5, RF1 |
| P8 | Choose permiso + passwords, step-2 back arrow → step 1 data intact → "Continuar" (one validate 204) → permiso, passwords and checkbox kept (all three) | D-AC5, RF3 |
| P9 | Valid submit → 201 → success view; register `request-body` keys: ES `site,nombre,email,fnace,cp,profesional,permiso,platform,password,password_confirmation,legon,pubon`; CL `site,email,permiso,platform,password,password_confirmation,legon`; FL `site,email,tel,permiso,platform,password,password_confirmation,legon`, with `permiso` the selected code (ES `B`, CL `CHC`, FL `FLD`) | D-AC4 |

**Regression of unaffected behaviour (all three countries)**
- From the cl-us plan, re-run N1, N2, N6, N8 (minus the empty-submit expectation, now also with permiso), N10 (late `tel`/`email`), N11, N12, N13 and N14.
- From the multi-country plan, re-run the Spain checks C1–C14, C16, FIXa and FIXc.
- Documented expectation changes: wherever those checks place Permiso on step 1 (C3/C4-style ES step-1 field lists, N3, N5 for CL), the permiso part is now verified by P1/P2/P4 instead.
- `git grep -nE 'todotest\.(com|es)|https://' -- src .env.example` shows no API host other than localhost.

- [ ] **Step 1:** Setup.
- [ ] **Step 2:** Run P1–P9, with a screenshot and the relevant request/response dumps in `P<n>/`.
- [ ] **Step 3:** Run the regression into `REG/<id>/`.
- [ ] **Step 4:** Fix failures, one commit per fix. Re-run the affected checks plus `npm test`, `npm run lint` and `npm run build`.
- [ ] **Step 5:** Tear down:
  - stop the servers
  - run `close-all`
  - restore `.env.local` if needed (it is untracked)
  - confirm `git status` is clean
- [ ] **Step 6:** Report `TESTED` (D1) to `orchestrator`:
  - commits and command outputs
  - the results table and evidence paths
  - a request for the human visual review of the P2 screenshots

### Task 5: Local integration against the backend (D2)

Starts only after `orchestrator` reports B1 `TESTED` and confirms the D2 preconditions (global plan §D2).

**Preconditions**
- Backend-laravel has restarted Horizon workers if code changed, and paused Horizon (`horizon:pause`).
- Test addresses are only `mcs-test-<site>-<ts>@todotest.com`.
- In D2, P5 expects "El permiso es necesario." from the real backend, the same text as the mock.

- [ ] **Step 1:** Set `.env.local` → `http://localhost:8000/api/v1`, rebuild and start. Run the read-only curl validate checks (no user created):
  - es without permiso → 204
  - cl `{site, email}` → 204
  - fl unchanged → 204
  - (P-AC1/2/3 consumer side, RF5)
- [ ] **Step 2:** Run the browser validate-only checks against the backend: P1, P3, P4 (all three).
- [ ] **Step 3:** Exactly one full registration per country:
  - Before each, run P5 (untouched permiso → backend 422 `permiso` under the dropdown, no user created).
  - Then P9:
    - ES `mcs-test-es-<ts>@todotest.com` with `B`
    - CL `mcs-test-cl-<ts>@todotest.com` with `CHB`
    - FL `mcs-test-fl-<ts>@todotest.com` with `FLD` and `+13055550123`
  - Then P7 by re-registering the same address (422 `email`, no new user).
- [ ] **Step 4:** Tear down. Ask backend-laravel through `orchestrator` for:
  - the read-only DB verification (`permiso_activo` B / CHB / FLD)
  - local cleanup of the three users
  - `horizon:continue` (D-AC6)
- [ ] **Step 5:** Commit any fixes. Report `TESTED` (D2) with check results, timestamps, evidence paths and the created addresses.

---

## Rollback

- Every change is on `feature/email-signup-permiso-step2`. Rollback means dropping that branch.
- `feature/cl-us-email-signup` is untouched.
- There are no schema, dependency or config changes.

## Risks

- **Message drift:** the mock hard-codes the M2-frozen permiso messages. If the backend changes them later, only the mock and evidence wording are affected; the UI renders backend text as-is.
- **Florida option:** the single "Clase E" option is a visible extra click, accepted by the user (design §4). FLD codes in lowercase are not produced by the UI, so case-insensitivity is exercised only by curl.
- **Routing coupling:** if a future change puts a step-1 field back into a register-only rule set, the `*_STEP1_FIELDS` equality test (Task 1) will flag it.
- **Shared step-2 change:** the select is added for all three countries at once. A wrong list wiring would show another country's options. P2 checks every list explicitly.
- **Dependency chain:** this work depends on unmerged `feature/cl-us-email-signup`. Merge order is multi-country-signup → cl-us-email-signup → this feature.
- **Coverage limit:** client behaviour is covered by playwright-cli, not by automated component tests (none exist in this repo).

## Contract position

No deviation proposed. The consumer side matches design §5.1/§5.2:
- validate without `permiso` for es/cl
- register with `permiso` for es/cl/fl
- 422 `permiso` errors keyed `permiso`

Resolved at M2 (2026-11-27):
- permiso 422 messages frozen: "El permiso es necesario." / "Permiso desconocido." (all sites, register only)
- validate never returns a permiso error; a stray `permiso` is ignored
- lowercase codes accepted by the backend (stored uppercase); the UI sends uppercase

## Estimated effort

- D1 (Tasks 1–4): about 4–5 h. Contracts + tests ~1 h, UI ~1 h, mock + README ~45 min, browser checklist + regression ~2 h.
- D2 (Task 5): about 1 h, plus backend coordination wait.
