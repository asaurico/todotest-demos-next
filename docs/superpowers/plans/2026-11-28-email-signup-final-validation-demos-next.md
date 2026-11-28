# email-signup-final-validation (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: PLANNED (M1-D, WORKER PLAN, 2026-11-28). Not approved for implementation. Code changes are allowed only after the M3 approval relayed by `orchestrator`.
Tasks: D1 (Tasks 1–3), I1 (Task 4).
Branch: `feature/email-signup-final-validation` (from `feature/email-signup-permiso-step2` @ 8ec365b).

**Goal:** In the es/cl/fl email sign-up, "Continuar" on step 1 makes no request and always opens step 2. Only `POST /register/email` validates.

**Architecture:**
- `TwoStepSignup` loses its `validate` prop. `submitStep1` becomes a synchronous local transition: it applies the deferred step-2 errors and opens step 2.
- The late-422 routing (`stepForErrors` / `step2ErrorsOf`) is unchanged.
- The validate payload builders are folded into the register builders, so register payloads stay byte-identical. `postValidate` is removed.
- The mock drops the `/register/email/validate` route and its rate limit. Register keeps the per-site field rules.

**Tech Stack:** Next.js 16.4.6 (App Router), React 19.3, TypeScript 5 strict, Tailwind v4, Node (`node --test` with native type stripping), and the global `playwright-cli`. No new npm dependencies.

**Spec:** `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/specs/2026-11-28-email-signup-final-validation-design.md` (APPROVED 2026-11-28)
- Global plan: `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/plans/2026-11-28-email-signup-final-validation.md`
- Brief: `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/email-signup-final-validation/demos-next.md`
- Previous local plan: `docs/superpowers/plans/2026-11-27-email-signup-permiso-step2-demos-next.md` (playwright-cli rules, checks P1–P9)

## Current behaviour (verified 2026-11-28 @ 8ec365b)

**API and container**
- `src/lib/signup/api.ts:8-10`: `postValidate` → `/register/email/validate`. `:13-15`: `postRegister`.
- `src/components/signup/TwoStepSignup.tsx`:
  - `:36`: `validate` prop.
  - `:83-93`: `submitStep1` calls `run(validate)`, which handles pending state, field errors and the generic alert.
  - `:95-112`: `submitStep2` routes a 422 through `stepForErrors` and defers step-2 errors in `deferredErrors`.
  - `:114-120`: `goBackToStep1` clears all errors.
  - `run()` (`:68-81`) ignores a call while `pending`, and `PrimaryButton` is disabled while pending (`ui.tsx`). Together they block a double submit.
- Wrappers pass `validate`: `EsEmailSignup.tsx:37`, `ClEmailSignup.tsx:26`, `FlEmailSignup.tsx:27`.
- Step-1 forms already use `<form noValidate>` and have no HTML constraints (`Step1Form.tsx:30`, `ClStep1Form.tsx:15`, `FlStep1Form.tsx:17`).

**Contracts**
- `es-contract.ts:34-43` `buildValidatePayload`, spread by `buildRegisterPayload` (`:46-56`).
- `cl-contract.ts:19-21` / `:24-33`: same pattern.
- `fl-contract.ts:21-23` / `:26-35`: same pattern.
- `contract.ts:48`: `interpretResponse` treats 201 **and 204** as ok. Only validate returns 204.

**Mock and docs**
- `scripts/mock-api.mjs`:
  - `:9`: `VALIDATE_PATH`. `:13`: `LIMITS` has two paths. `:100-102`: validate branch.
  - `:59-76`: `validateErrors` holds the per-site field rules, used by both paths.
  - `:105-111`: `mock-late-*` triggers.
- `README.md:53-64`: mock section and trigger table.
- `tests/*-contract.test.mjs` test the validate builders. `tests/contract.test.mjs:11-14` and `:82-95` use 204 and the validate path.

**Next.js:** no Next-specific API is touched. The work is client components and pure modules, with no fetch/caching/route changes, so no bundled doc applies. Registro pages stay static Server Components wrapping a `"use client"` flow.

## Global Constraints

- Work only on `feature/email-signup-final-validation`. No push, merge or deploy without explicit user authorization.
- Local only: the mock (`http://localhost:8001/api/v1`) and, in I1, the local backend (`http://localhost:8000/api/v1`). Nothing against production.
- No client-side validation of any kind. "Continuar" advances even with empty fields. Copy in Spanish. Code comments in Spanish. No new npm dependencies.
- Register payloads are unchanged:
  - es `site,nombre,email,fnace,cp,profesional,permiso,platform,password,password_confirmation,legon,pubon`
  - cl `site,email,permiso,platform,password,password_confirmation,legon`
  - fl `site,email,tel,permiso,platform,password,password_confirmation,legon`
- Both-steps 422 behaviour is kept as today (design §7). No new banner or hint.
- demos-react copies `contract.ts` and `scripts/mock-api.mjs` byte for byte, so the final names below are frozen at M2.
- playwright-cli evidence stays in the session scratchpad. Echoed code output is discarded.
- Do not edit the managed block of `AGENTS.md`.

## Final names (for demos-react to mirror)

| Item | Decision |
|---|---|
| `postValidate` (`api.ts`) | **Removed** |
| `buildValidatePayload` (es), `buildClValidatePayload` (cl), `buildFlValidatePayload` (fl) | **Removed**, folded inline into the register builders |
| `buildRegisterPayload`, `buildClRegisterPayload`, `buildFlRegisterPayload`, `postRegister` | Kept, same names and identical output |
| `STEP1_FIELDS`, `CL_STEP1_FIELDS`, `FL_STEP1_FIELDS`, `stepForErrors`, `step2ErrorsOf`, `postJson` | Kept unchanged (routing only; comments reworded) |
| `interpretResponse` | 204 branch **removed**: only 201 is `ok`, 204 becomes `generic` |
| `TwoStepSignup` `validate` prop | **Removed**. `StepRenderProps` is unchanged; `pending` stays and is always false on step 1 |
| Mock `/register/email/validate` | Route and limit removed → 404 (`path in LIMITS` is false). `LIMITS = { [REGISTER_PATH]: 20 }` |
| Mock `validateErrors(b)` | Renamed `fieldErrors(b)`; same rules |
| Mock scenarios kept | `mock-429`, `mock-500`, `mock-taken` (unchanged on register) |
| Mock scenario renamed | `mock-late-permiso` → **`mock-permiso`** (register 422 `permiso` "Permiso desconocido.", all sites, added unconditionally like `mock-taken`) |
| Mock scenarios dropped | `mock-late-taken`, `mock-late-429`, `mock-late-500`, `mock-late-tel` (now the same as `mock-taken`, `mock-429`, `mock-500` and a `tel` without `+`) |

## Review Focus

1. **RF1, both-steps 422:** `mock-taken@` + password mismatch → step 1 with the email error. "Continuar" then shows the password error. Permiso, passwords and consents are kept. Check F4 (es, cl, fl).
2. **RF2, empty step 1:** "Continuar" → step 2 with no request. The final submit returns to step 1 with required-field errors (es nombre/email/fnace/cp, since `profesional: false` is valid; cl email; fl email + tel). "Continuar" shows the deferred step-2 errors. Checks F1, F3.
3. **RF3, fix after a bounce:** "Continuar" sends no request, clears the old step-1 errors and shows the deferred ones. The next final submit validates again. Check F6.
4. **RF5, double tap on the final submit:** exactly one `POST /register/email`. Check F9.
5. **Back arrow then "Continuar":** no request, all data kept. This path called validate before. Check F10.

## File structure

| File | Change |
|---|---|
| `src/lib/signup/api.ts` | Remove `postValidate`; reword the header comment |
| `src/lib/signup/contract.ts` | `interpretResponse`: 201 only; header comment without `/validate` |
| `src/lib/signup/es-contract.ts`, `cl-contract.ts`, `fl-contract.ts` | Fold the validate builders into the register builders; `*STEP1_FIELDS` comment: "campos que se muestran en el paso 1: un 422 del registro en alguno de ellos vuelve al paso 1" |
| `src/components/signup/TwoStepSignup.tsx` | Remove the `validate` prop; `submitStep1` becomes a local transition |
| `src/components/signup/EsEmailSignup.tsx`, `ClEmailSignup.tsx`, `FlEmailSignup.tsx` | Remove the `validate` prop and the validate builder / `postValidate` imports |
| `tests/contract.test.mjs`, `es-contract.test.mjs`, `cl-contract.test.mjs`, `fl-contract.test.mjs` | Updated cases |
| `scripts/mock-api.mjs`, `README.md` | Route removal, rename, scenario table |

---

### Task 1: Contracts, local "Continuar" and wiring (one commit, so the build stays green)

**Files:**
- Modify: `src/lib/signup/{api,contract,es-contract,cl-contract,fl-contract}.ts`
- Modify: `src/components/signup/{TwoStepSignup,EsEmailSignup,ClEmailSignup,FlEmailSignup}.tsx`
- Test: `tests/{contract,es-contract,cl-contract,fl-contract}.test.mjs`

**Interfaces:**
- Produces: the names in "Final names". `TwoStepSignupProps<D>` without `validate`.

- [ ] **Step 1: Rewrite the tests first.**
- `es-contract.test.mjs`: delete the two `buildValidatePayload` tests. Add:
  - `test("es-contract ya no exporta buildValidatePayload")`: `assert.equal("buildValidatePayload" in c, false)`.
  - `test("buildRegisterPayload con datos vacíos envía todas las claves del registro")`: deepEqual `buildRegisterPayload(EMPTY_SIGNUP_DATA)` with the 12 es keys (`site:"es"`, `platform:"web"`, empty strings, `profesional:false`, `legon:false`, `pubon:false`).
  - Keep the existing register test unchanged.
- `cl-contract.test.mjs`: replace the two `buildClValidatePayload` tests with `"buildClValidatePayload" in c === false`. Keep the 7-key test.
- `fl-contract.test.mjs`: replace the two `buildFlValidatePayload` tests with `"buildFlValidatePayload" in c === false`. In "tel se envía tal cual", keep only the `buildFlRegisterPayload` assertion.
- `contract.test.mjs`:
  - Rename the first test to `"interpretResponse: 201 es ok (sin token) y 204 ya no"`, with `interpretResponse(201, {token:"t"})` → ok and `interpretResponse(204, null)` → `{kind:"generic"}`.
  - The `postJson` request test uses path `/register/email` and a 201 stub, and expects URL `http://h/api/v1/register/email`.
  - The no-baseUrl test uses a 201 stub.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL on the "ya no exporta" and 204 assertions.
- [ ] **Step 3: Implement the contracts.**
- Each register builder returns its full literal object with the same keys and values as today. The validate builder disappears.
- Remove 204 from `interpretResponse`. Remove `postValidate`. Update the comments listed in File structure.
- [ ] **Step 4: Implement the container.**
- `submitStep1 = () => { setGenericError(false); setErrors(deferredErrors); setDeferredErrors({}); setStep(2); }` (Spanish comment: no request; register is the only validation).
- No `pending` guard is needed: step 1 is unreachable while a register call is pending, because the back arrow is disabled and the step only changes after the call resolves.
- Remove `validate` from the props type, the destructuring and the three wrappers, along with their now-unused imports.
- [ ] **Step 5: Verify.** Run `npm test`, `npm run lint` and `npm run build`. Expected: all pass. Also run `git grep -nE 'postValidate|ValidatePayload|register/email/validate' -- src tests`. Expected: no output.
- [ ] **Step 6: Commit.**
```bash
git add src tests
git commit -m "feat(signup): Continuar sin validación; solo valida el registro final"
```

### Task 2: Mock and README

**Files:**
- Modify: `scripts/mock-api.mjs`, `README.md` ("Servidor mock" section)

- [ ] **Step 1: Mock changes.**
- Remove `VALIDATE_PATH` and the validate branch. Set `LIMITS = { [REGISTER_PATH]: 20 }`.
- Rename `validateErrors` → `fieldErrors`, with the comment "reglas por sitio de los datos personales (solo simulan al backend); nunca miran el permiso".
- In the register path, delete the `if (no errors)` block with the `mock-late-*` triggers. Add `if (who === "mock-permiso") errors.permiso = [PERMISO_UNKNOWN];` next to the `mock-taken` override.
- Update the header comment to cite email-signup-final-validation (validate removed).
- [ ] **Step 2: Curl script** `<scratchpad>/mock-checks.sh` (`curl -s -o /dev/null -w '%{http_code}'`, plus body dumps for the 422 cases). Expected:
  - `POST /register/email/validate` (es, valid) → 404
  - register es/cl/fl valid → 201
  - register es `{site:"es"}` → 422 with `nombre,email,fnace,cp,profesional,permiso,password,legon`
  - register fl tel `305…` (no `+`) → 422 `tel` "El teléfono no es válido."
  - `mock-taken@` cl with valid data → 422 `email` only
  - `mock-permiso@` fl with valid data → 422 `permiso` only, "Permiso desconocido."
  - `mock-429@` → 429; `mock-500@` → 500 `REG-001`
  - `mock-late-taken@` es with valid data → 201 (scenario dropped)
  - unknown site → 422 `site` only
- [ ] **Step 3: Run it.** Run `npm run mock:api` in the background, then the script. Expected: every case matches. Stop the mock.
- [ ] **Step 4: README.**
  - The mock serves only `POST /register/email` (20/min per IP); `/register/email/validate` → 404.
  - Per-site rules are listed unchanged.
  - The trigger table has a single "register" column: `mock-429`, `mock-500`, `mock-taken`, `mock-permiso` (es, cl, fl).
  - Remove the validate column and the `mock-late-*` rows.
- [ ] **Step 5: Commit.**
```bash
git add scripts/mock-api.mjs README.md
git commit -m "feat(mock): sin /register/email/validate; escenarios solo del registro"
```

### Task 3: Browser checklist against the mock (D1 evidence)

**Setup and rules**
- `.env.local` → `http://localhost:8001/api/v1` (untracked), then `npm run build`.
- Run `npm run mock:api` (stdout to `<evidence>/mock.log`) and `npx next start -p 3100` in the background.
- Evidence goes in `<scratchpad>/e2e/final-validation-mock-<ts>/`.
- playwright-cli rules:
  - `--config=/home/asauric/workspace/projects/todotest-demos-next/.playwright/cli.config.json` on `open` only.
  - The working directory is the evidence folder.
  - Use `run-code --filename=` for timing-sensitive checks.
  - Echoed code output is discarded; keep only the result line.
  - Run `close-all` at the end.
- "No request" is proven by `playwright-cli requests` showing no `/api/v1` entry after the action, and by `mock.log` having no new line.

| ID | Check (es, cl and fl unless stated) | D-AC / RF |
|---|---|---|
| F1 | Empty step 1, "Continuar" → step 2 visible ("Paso 2 de 2"); no request | D-AC1, RF2 |
| F2 | Filled step 1, "Continuar" → step 2; no request | D-AC1 |
| F3 | Empty step 1 → step 2 empty → submit → 422 → step 1 with required errors (es nombre/email/fnace/cp, cl email, fl email + tel), no generic alert; "Continuar" → no request, step 2 shows permiso/password/legon errors | D-AC2, RF2 |
| F4 | `mock-taken@` + valid step 1, permiso chosen, passwords mismatched, legon checked → step 1 email error; step-1 fields still filled; "Continuar" → no request, email error gone, password error shown, permiso/passwords/legon (es: pubon) kept | D-AC2, RF1 |
| F5 | fl tel without `+` → step 1 `tel` error; es valid except empty fnace → step 1 `fnace` error; data kept | D-AC2 |
| F6 | After F4, fix the email, "Continuar" (no request), fix the password, submit → exactly one register → 201 success | RF3, D-AC3 |
| F7 | `mock-429@` and `mock-500@` on the final submit → generic alert on step 2, stays on step 2; stop the mock, submit → generic alert (network); restart the mock | D-AC3 |
| F8 | Happy path → 201 → success view; register `request-body` keys match the exact lists in Global Constraints | D-AC3, D-AC4 |
| F9 | Double click on the final submit (`run-code`, two clicks without waiting) → exactly one `POST /register/email` | RF5 |
| F10 | Step 2 with data → back arrow → step 1 intact → "Continuar" → no request; permiso, passwords and checkboxes kept | Review Focus 5 |
| F11 | Whole run: `grep -c 'register/email/validate' mock.log` → 0 | D-AC1 |

**Regression (all three countries):** from the permiso-step2 plan, re-run P1, P2, P5, P6 (with `mock-permiso@`) and P9. Run `git grep -nE 'todotest\.(com|es)|https://' -- src .env.example`; expected: no API host other than localhost.

- [ ] **Step 1:** Setup.
- [ ] **Step 2:** Run F1–F11, saving a screenshot plus request/response dumps in `F<n>/`.
- [ ] **Step 3:** Run the regression into `REG/<id>/`.
- [ ] **Step 4:** Fix failures, one commit per fix. Re-run the affected checks, plus `npm test`, `npm run lint` and `npm run build`.
- [ ] **Step 5:** Tear down:
  - stop the servers
  - run `close-all`
  - restore `.env.local`
  - confirm `git status` is clean
- [ ] **Step 6:** Report `TESTED` (D1) to `orchestrator` with:
  - commit hashes (demos-react copies from the Task 2 commit)
  - command outputs
  - the results table and evidence paths

### Task 4: Local integration against the backend (I1)

Starts only after `orchestrator` reports B1 `TESTED` and D1 `TESTED`, and confirms the I1 preconditions (global plan §I1: Horizon paused, baseline counts, an existing local user for the taken-email bounce).

- [ ] **Step 1:** Set `.env.local` → `http://localhost:8000/api/v1`, rebuild and start. Read-only curl: `POST /register/email/validate` → 404.
- [ ] **Step 2:** For each site:
  1. "Continuar" (no request)
  2. final submit with the existing local user's email → 422 `email` → back on step 1, data kept (no row created)
  3. switch to `mcs-test-<site>-<ts>@todotest.com`, "Continuar", submit → 201
  - es: `B` permiso; cl: `CHB`; fl: `FLD` and `+13055550123`
- [ ] **Step 3:** Tear down. Report `TESTED` (I1) with the created addresses. Ask backend-laravel, through `orchestrator`, for the read-only verification, the local cleanup and `horizon:continue`.

---

## Rollback

- Every change is on `feature/email-signup-final-validation`. Rollback means dropping that branch; the base branch is untouched.
- There are no dependency, schema or config changes.

## Risks

- **Deploy order:** the current client calls `/validate`. Clients must ship before or together with the backend.
- **Message parity (M1-B dependency):** register must return the same step-1 field messages validate did. The mock keeps the current texts. Drift affects only the mock and evidence wording; the UI renders backend text as-is.
- **Mock scenario rename:** anyone using `mock-late-*@` addresses gets different results. Documented in the README; demos-react mirrors the change.
- **204 removal:** a future endpoint that returns 204 would be treated as an error. Acceptable (YAGNI); there is a test for it.
- **Coverage limit:** container behaviour is covered by playwright-cli, not by automated component tests (no harness, and adding one would mean new dependencies).
- **Dependency chain:** this work depends on unmerged `feature/email-signup-permiso-step2`.

## Contract position

No deviation. The consumer uses only `POST /register/email`, with unchanged payloads and responses. It does not depend on the non-string `site` hardening, because the UI always sends a string.

## Estimated effort

- D1: about 2.5–3 h. Task 1 ~45 min, Task 2 ~30 min, Task 3 ~1.5 h.
- I1: about 45 min, plus the backend coordination wait.
