# apple-signin (demos-next) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

Status: ALIGNED (M2, WORKER PLAN ALIGNMENT, 2026-11-29: Apple contract frozen by backend; names frozen for demos-react; see `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/apple-signin/status.md`, Decisions M2). Not approved for implementation. Code changes are allowed only after the M3 approval relayed by `orchestrator`.

Tasks: D1 (Tasks 1–4). This plan has no I1 task; demos-next is not part of Apple integration.

Branch: `feature/apple-signin` (from `feature/google-signin` @ c09ac17).

**Goal:** Make the shared pure modules provider-aware (`google` | `apple`), add the Apple exchange payload builder, and add the three Apple routes to the mock. demos-react copies all of this byte-identically. The web UI and every Google behaviour stay exactly as they are.

**Architecture:**
- The change is additive and backward-compatible inside the existing shared files:
  - `contract.ts` gains `SocialProvider`, the per-provider paths and the Apple builders.
  - `google-flow.ts` gains an optional `provider` parameter (default `"google"`) and per-provider fallback texts.
  - The mock's Google handlers become provider-parameterised factories, with the Apple routes added next to them.
- No component, page or `api.ts` file changes. The web Apple button stays visual-only.
- New modules are deliberately not created. A runtime import between `src/lib` modules would break `node --test`, because extensionless imports do not resolve and tsconfig does not allow `.ts` imports. Each new name lives in the file that already holds its Google counterpart.

**Tech Stack:** Next.js 16.4.6, React 19.3, TypeScript 5 strict, Node 26 (`node --test`), Playwright 1.65.1 (existing). No new dependencies.

**Spec:** `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/specs/2026-11-29-apple-signin-design.md` (APPROVED 2026-11-29). §7.3/§7.4 (contract the mock reproduces), §8.1 and C-AC1 are in scope.
- It builds on `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/specs/2026-11-29-google-signin-design.md`.
- Global plan: `/home/asauric/workspace/projects/todotest-orchestrator/docs/superpowers/plans/2026-11-29-apple-signin.md` (APPROVED). Review Focus 1–3 are owned on the mock side.
- Brief: `/home/asauric/workspace/projects/todotest-orchestrator/docs/features/apple-signin/demos-next.md`
- Previous local plan: `docs/superpowers/plans/2026-11-29-google-signin-demos-next.md` (frozen Google contract, mock design, A2).

## Current behaviour (verified 2026-11-29 @ c09ac17)

- `src/lib/signup/contract.ts`:
  - email core, unchanged;
  - Google: `GOOGLE_PLATFORM_WEB`, `GoogleSession`, `ExchangeOutcome`/`LinkOutcome`/`CompleteOutcome`, `interpretExchange`/`interpretLink`/`interpretComplete`, `buildGoogleExchangePayload(idToken, site, platform="web")`, `buildGoogleLinkPayload`;
  - `postJsonWith`, `postLogout` (A2).
  - The interpreters and the link builder are already provider-agnostic. Only the names and paths say "Google".
- `src/lib/signup/google-flow.ts`: `GoogleFlowState`, `AccessNotice`, `initialGoogleFlow`, `restartGoogleFlow`, `afterExchange`, `afterLink`, `afterComplete`, `GOOGLE_FALLBACK_MESSAGES`. Its fallback texts are the Google `GOO-*` texts.
- `es/cl/fl-contract.ts` completion builders: the payload has no provider field (the endpoint carries it), so they are reusable for Apple as-is.
- `scripts/mock-api.mjs`:
  - Google handlers `handleGoogleExchange`/`handleGoogleLink`/`handleGoogleComplete`, the fixed `FIXED` keys, the stateful JWT mode, `GOO` texts, the pending store (`pending`, `pendingBySub` keyed by `sub`);
  - `accounts`, `googleLinks` (`sub` → id), `sessions` + `/logout`.
  - The pending rows have no provider.
- Web: the `GoogleFlow` / `GoogleSignInButton` / screens import from `google-flow.ts`, `contract.ts` and `api.ts`. `AccessScreen` has a visual-only Apple button.
- Verification assets:
  - `npm test`: 67 unit tests.
  - `npm run test:e2e`: 32 Playwright tests.
  - The scratchpad mock check script (72 Google/email/logout checks) from google-signin D1/A2.

## Global Constraints

- Work only on `feature/apple-signin`. Local commits only. No push, merge or deploy.
- **No web UI change.** `git diff c09ac17 -- src/components src/app src/lib/signup/api.ts` must be empty at the end. The Apple web button stays visual-only.
- **Google unchanged:**
  - Every existing Google path, body, status and `GOO-*` text stays byte-for-byte, in the clients and in the mock.
  - Existing unit tests are not edited; only additions are allowed. `git diff c09ac17 -- tests` must contain no removed lines.
  - All 32 e2e tests pass. The 72 existing mock checks pass unmodified.
- Apple contract (spec §7.4), reproduced by the mock:
  - `POST /api/v1/register/apple`:
    - Body: `id_token`, `nonce` (required string), `site`, `platform`, optional `name`. `name` is a string, trimmed, truncated to 100 and untrusted; it is used only as the pending name for outcome C and ignored for A and B.
  - Exchange validation order:
    1. Invalid or non-string `site` → 422 with only `site`.
    2. Then `id_token`, `nonce`, `platform` and `name` (non-string) errors together → 422.
    3. Then the token (401/403).
  - A replacement exchange without `name` keeps the previous pending name for the same `sub`.
  - `/register/apple/link` and `/register/apple/complete`: same validation order as their Google counterparts, with `APL-*` codes.
  - A pending token is bound to its provider. Using it on the other provider's endpoint → 410 with the code of the endpoint called.
- The mock does **not** check the nonce cryptographically. It only enforces its presence and type (missing, non-string or blank → 422 `errors.nonce`).
- M2 decisions (frozen, from `status.md`):
  - `name`:
    - `null` = absent; whitespace-only → null; more than 100 characters → truncated, not 422.
    - Non-string (number, object, boolean) → 422 `errors.name`.
    - The 202 `complete` `name` is the effective pending name, including a kept previous name.
  - A cross-provider call returns 410 with the called endpoint's code and does **not** consume the token (no `failed_attempts` change). The token stays valid on its own provider.
  - Exchange order: site only → `id_token`/`nonce`/`platform`/`name` field errors together → token.
- `APL-*` texts are **frozen at M2**: the backend contract matches the table exactly. The `// M2: texto provisional` markers are not used.

  | Code | HTTP | Frozen `message` |
  |---|---|---|
  | `APL-001` | 401 | `No se ha podido verificar la cuenta de Apple` |
  | `APL-002` | 403 | `La cuenta de Apple no tiene un email verificado` |
  | `APL-003` | 401 | `Contraseña incorrecta` |
  | `APL-004` | 410 | `La solicitud ha caducado. Vuelve a continuar con Apple` |
  | `APL-005` | 409 | `Esta cuenta ya está vinculada a otra cuenta de Apple` |
  | `APL-006` | 409 | `Ya existe una cuenta con este email. Vuelve a continuar con Apple` |
  | `APL-500` | 500 | `Error interno` |

- 422 texts for `nonce`/`name` are Laravel defaults and not frozen (M2), so these placeholders stay:
  - `nonce`: "El campo nonce es obligatorio."
  - `name` non-string: "El campo name debe ser una cadena de texto."
- No tokens or nonces are logged. Code comments are in Spanish.

## Final names (for demos-react to mirror)

| Module | New exports (all additive; existing exports unchanged) |
|---|---|
| `src/lib/signup/contract.ts` | `type SocialProvider = "google" \| "apple"`; `type SocialSession = { id: number; token: string }` (`GoogleSession` becomes an alias of it); `SOCIAL_PATHS: Record<SocialProvider, { exchange: string; link: string; complete: string }>`; `buildAppleExchangePayload(idToken, nonce, site, name?, platform = "web")`; `appleDisplayName(givenName?, familyName?): string \| null` |
| `src/lib/signup/google-flow.ts` | `type SocialFlowState = GoogleFlowState` (alias); `SOCIAL_FALLBACK_MESSAGES: Record<SocialProvider, {restart, unverified, wrongPassword, generic}>` (`GOOGLE_FALLBACK_MESSAGES === SOCIAL_FALLBACK_MESSAGES.google`); `afterExchange(o, provider = "google")`, `afterLink(s, o, provider = "google")`, `afterComplete(s, o, provider = "google")`; `initialSocialFlow` / `restartSocialFlow` aliases |
| `src/lib/signup/{es,cl,fl}-contract.ts` | unchanged (their completion builders serve both providers) |
| `scripts/mock-api.mjs` | Apple routes and scenario keys below; Google routes unchanged |

Naming ruling:
- The file name `google-flow.ts` is kept even though it now serves both providers. Renaming it would edit the existing test import and every web import, which the Global Constraints forbid. A comment at the top of the file states the scope.
- The flow state itself carries no provider. The caller (the demos-react screen) keeps the provider next to the state and passes it to `after*`. Existing Google states therefore stay deep-equal to the current tests.

Apple mock scenario keys (exact `id_token` value; `sub` = the value; outcome C's name comes from the request body, else null):

| `id_token` | Exchange | Later |
|---|---|---|
| `mock-apple-linked` | 200 `{id: 9101, token}` | — |
| `mock-apple-link` | 202 `link`, email `mock-apple-link@example.com` | password `mock-password1` → 200 `{id: 9102}`; other → 401 `APL-003`; 5th failure → 410 |
| `mock-apple-link-conflict` | 202 `link` | correct password → 409 `APL-005` |
| `mock-apple-link-expiring` | 202 `link`, TTL 2 s | → 410 `APL-004` |
| `mock-apple-new` | 202 `complete`, email `mock-apple-new@privaterelay.appleid.com`, `name` = body name or kept name or null | valid → 201 `{id: 9103}`; reuse → 410 |
| `mock-apple-new-conflict` | 202 `complete` | valid → 409 `APL-006` |
| `mock-apple-new-expiring` | 202 `complete`, TTL 2 s | → 410 |
| `mock-apple-unverified` | 403 `APL-002` | — |
| `mock-apple-429` / `mock-apple-500` | 429 / 500 `APL-500` | — |
| any other non-JWT string | 401 `APL-001` | — |

Stateful JWT mode (Apple), same rules as Google:
- An unsigned token is decoded; `email_verified` true or `"true"` is required.
- `socialLinks` is keyed by `provider:sub` (replaces `googleLinks`). `accounts` is shared, so an account created through Google or `/register/email` with the same email gives outcome B on Apple. That is the cross-provider rule of spec §7.4.
- The 409 races follow the same rules as Google, per provider.
- The pending store is keyed by `provider:sub`, and every row carries `provider`.

## Review Focus

1. **RF1 (global 1):** first Apple exchange with `name` → C, abandoned → second exchange with no `name` → C with the earlier name kept. Old token → 410. es does not need `nombre`. Covered by the Task 3 mock checks `apple name kept on replacement` and `apple new without any name → name null`, and by the Task 2 unit test (es `askNombre` is driven by `state.name`, unchanged).
2. **RF2 (global 2):** a Google pending token on `/register/apple/link|complete` → 410 `APL-004`. An Apple pending token on the Google endpoints → 410 `GOO-004`. Google flows unchanged. Covered by the Task 3 checks `cross-provider token → 410` (both directions × link and complete) plus the unchanged Google checks and e2e.
3. **RF3 (global 3, mock side):** missing, non-string or blank `nonce` → 422 `errors.nonce`, reported together with the other field errors after the site check. A bad `site` → only `site`, even without a nonce. Covered by Task 3 checks. The cryptographic claim check (401) is backend-only by design.
4. **Google text leak:** an Apple 409/410 must never show a `GOO-*` text, and Google must never show an `APL-*` text. Covered by the Task 2 unit tests (`afterLink(..., "apple")` restart fallback = `APL-004` text; default stays `GOO-004`) and the Task 3 checks on exact bodies.
5. **Same `sub` string on both providers** (e.g. a JWT whose `sub` collides) must not replace or link across providers. Covered by the Task 3 check `same sub on google and apple keeps separate pending rows and links`.

## File structure

| File | Change | Responsibility |
|---|---|---|
| `src/lib/signup/contract.ts` | modify (additive) | provider type, paths, Apple builders |
| `src/lib/signup/google-flow.ts` | modify (additive, defaults keep Google) | per-provider fallbacks + `provider` parameter |
| `scripts/mock-api.mjs` | modify | provider-parameterised handlers, Apple routes, provider-bound pending store |
| `README.md` | modify | Apple mock routes and scenario table |
| `tests/contract.test.mjs`, `tests/google-flow.test.mjs` | additions only | new unit tests |

---

### Task 1: Provider type, paths and Apple builders in `contract.ts`

**Files:** Modify `src/lib/signup/contract.ts`. Test `tests/contract.test.mjs` (append).

**Interfaces (produces):**
```ts
export type SocialProvider = "google" | "apple";
export type SocialSession = { id: number; token: string };
export type GoogleSession = SocialSession; // alias, compatibility
export const SOCIAL_PATHS: Record<SocialProvider, { exchange: string; link: string; complete: string }>;
// google: "/register/google", "/register/google/link", "/register/google/complete"; apple: same with "apple"
export function buildAppleExchangePayload(idToken: string, nonce: string, site: "es" | "cl" | "fl",
  name?: string | null, platform: string = GOOGLE_PLATFORM_WEB): Record<string, unknown>;
// → {id_token, nonce, site, platform} + name (trimmed) only when it is a non-empty string after trim
export function appleDisplayName(givenName?: string | null, familyName?: string | null): string | null;
// → "given family" trimmed with a single space; null when both are empty/missing
```

- [ ] **Step 1: Write failing tests** (append to `tests/contract.test.mjs`):
  - `SOCIAL_PATHS por proveedor`: deepEqual of both entries with the exact strings.
  - `buildAppleExchangePayload sin nombre`: `("T","N","cl")` → `{id_token:"T",nonce:"N",site:"cl",platform:"web"}`. Also `name` null, `"   "` or undefined → no `name` key.
  - `buildAppleExchangePayload con nombre y plataforma`: `("T","N","es","  Ana Pérez ","android")` → `{id_token:"T",nonce:"N",site:"es",platform:"android",name:"Ana Pérez"}`.
  - `appleDisplayName`:
    - `("Ana","Pérez")` → `"Ana Pérez"`; `(" Ana ", null)` → `"Ana"`; `(undefined,"Pérez")` → `"Pérez"`;
    - `("","")`, `(null,null)` and `()` → `null`.
  - `GoogleSession sigue siendo la sesión`: type-only, so not testable at runtime. Covered by `npx tsc --noEmit` in Step 4 (the web components still compile with `GoogleSession`).
- [ ] **Step 2:** `npm test` → the new tests FAIL (exports missing); the existing 67 pass.
- [ ] **Step 3:** Implement the additions after the Google section. `buildGoogleExchangePayload` and all existing exports stay byte-identical.
- [ ] **Step 4:** `npm test` → all pass. `npx tsc --noEmit` → clean. `npm run lint` → clean.
- [ ] **Step 5:** Commit `feat(social): proveedor, rutas y payload de Apple en el contrato compartido`.

### Task 2: Per-provider fallback texts in `google-flow.ts`

**Files:** Modify `src/lib/signup/google-flow.ts`. Test `tests/google-flow.test.mjs` (append).

**Interfaces:**
- Consumes: `SocialProvider` (type-only import from `./contract`).
- Produces: `SOCIAL_FALLBACK_MESSAGES`, `SocialFlowState`, `initialSocialFlow`, `restartSocialFlow`, and an optional last `provider` parameter on `afterExchange`, `afterLink` and `afterComplete`. The default is `"google"`.
- `GOOGLE_FALLBACK_MESSAGES` must remain the same object as `SOCIAL_FALLBACK_MESSAGES.google` with identical values.
- Apple fallbacks (frozen M2 texts): restart = `APL-004` text, unverified = `APL-002` text, wrongPassword = "Contraseña incorrecta", generic = the same generic text as Google.

- [ ] **Step 1: Write failing tests** (append):
  - `SOCIAL_FALLBACK_MESSAGES.google es GOOGLE_FALLBACK_MESSAGES` (`assert.equal` identity) and the apple entry deepEqual to the four texts above.
  - `afterExchange apple`:
    - `({kind:"unverified",message:null},"apple")` → notice message = the `APL-002` text;
    - `({kind:"generic"},"apple")` → the generic text;
    - session/link/complete states deepEqual to the Google results (no provider field in the state).
  - `afterLink apple`:
    - restart with `null` → notice message = the `APL-004` text;
    - wrongPassword with `null` → `errors.password` = ["Contraseña incorrecta"].
  - `afterComplete apple`: restart with `null` → the `APL-004` text; with a message → that message.
  - `sin proveedor sigue siendo Google`: `afterLink(LINK,{kind:"restart",message:null})` → the `GOO-004` text. This re-asserts the default next to the new code.
  - `initialSocialFlow` deepEqual `initialGoogleFlow`; `restartSocialFlow()` deepEqual `restartGoogleFlow()`.
- [ ] **Step 2:** `npm test` → the new tests FAIL.
- [ ] **Step 3:** Implement:
  - `GOOGLE_FALLBACK_MESSAGES` is defined first;
  - `SOCIAL_FALLBACK_MESSAGES = { google: GOOGLE_FALLBACK_MESSAGES, apple: {...} }`;
  - `restartWith` and the transitions read `SOCIAL_FALLBACK_MESSAGES[provider]`;
  - aliases are added. Update the header comment ("flujo de inicio social: Google y Apple; el nombre del fichero se mantiene por compatibilidad").
- [ ] **Step 4:** `npm test` → all pass (existing google-flow tests unedited). `npx tsc --noEmit`, `npm run lint` → clean.
- [ ] **Step 5:** Commit `feat(social): textos de respaldo por proveedor en el flujo compartido`.

### Task 3: Mock — provider-parameterised handlers and Apple routes

**Files:** Modify `scripts/mock-api.mjs`, `README.md`. The checks live in the scratchpad script `check-mock.mjs` (extended, as in google-signin D1/A2).

**Interfaces / rules:**
- `PROVIDERS = { google: { base: "/register/google", codePrefix: "GOO", fixed: FIXED_GOOGLE, texts: GOO }, apple: { base: "/register/apple", codePrefix: "APL", fixed: FIXED_APPLE, texts: APL } }`.
  - `FIXED` is renamed `FIXED_GOOGLE`. Lookups keep `Object.hasOwn`.
- Factories `makeExchange(provider)`, `makeLink(provider)`, `makeComplete(provider)`. The Google routes use the same factories, so Google responses must stay byte-identical: the unchanged checks are the gate.
- Exchange validation:
  - `site` first;
  - then the field errors together: `id_token`, `platform`, and for Apple only `nonce` (missing/non-string/blank) and `name` (present and not a string, `null` allowed and treated as absent);
  - then the token.
- Apple `name`: trimmed, `slice(0,100)`, empty → absent.
  - Outcome C row name = body name, else the previous pending row's name for the same `provider:sub` (kept on replacement), else null.
  - The body name is ignored for A and B.
  - The fixed Apple keys have no built-in name.
- Pending store: rows carry `provider`; `pendingBySub` is keyed `provider:sub`. `validPending(token, purpose, provider)` returns null when the provider differs, so the endpoint answers 410 with its own code.
- Links: `googleLinks` becomes `socialLinks` keyed `provider:sub`. "User already linked to another account of this provider" checks only the same provider. `accounts` stays shared (cross-provider same email → B).
- Rate limit: the 3 Apple paths join `LIMITS`.

- [ ] **Step 1: Write failing checks.** Before touching the mock, append an Apple section to `check-mock.mjs` and run it against the current mock → all Apple checks FAIL (404). The existing 72 checks are not modified. New checks:
  - Fixed keys:
    - every `mock-apple-*` outcome with the exact `{code, message}` body from the placeholder table;
    - 202 bodies: `expires_at` ending in `Z`, 64-character tokens;
    - `mock-apple-new` with body `name:"  Ana  "` → `name:"Ana"`;
    - with a 150-character name → length 100;
    - `name:"   "` → `name:null`;
    - `name:null` → treated as absent;
    - `name:true` and `name:{}` → 422 `name`.
  - Validation:
    - `{site: 3}` without nonce → only `site`;
    - valid site, no nonce, `name: 5`, `platform: "tv"` → 422 with `nonce`, `name` and `platform` together;
    - `nonce: ""` → `nonce`;
    - `nonce: 7` → `nonce`;
    - Google exchange without nonce → still 202 (Google never requires a nonce).
  - **RF1** `apple name kept on replacement`: `mock-apple-new` with `name:"Ana"`, then again without a name → `name:"Ana"`; the first token → 410 `APL-004`; complete es without nombre → 201.
  - `apple new without any name → name null`: a fresh `sub` via stateful JWT with no name → `name:null`; es complete without `nombre` → 422 `nombre`.
  - **RF2** `cross-provider token → 410`:
    - a Google registration token on `/register/apple/complete` → `APL-004`, and an Apple one on `/register/google/complete` → `GOO-004`;
    - the same for link tokens;
    - afterwards each token still works on its own provider. The cross call must not consume it (frozen at M2).
    - A link token's `failed_attempts` is unchanged by cross calls: after 4 cross calls plus 4 wrong passwords on its own endpoint, the correct password still gives 200.
  - Link/complete validation order mirrors Google with `APL` codes: malformed token → 422 only that token field; unknown 64-character token → 410; link without password → 422; wrong ×4 → 401 `APL-003`; correct → 200; 5 failures → 410; conflict 409 `APL-005`; complete site mismatch → only the mismatch message; conflict 409 `APL-006`; `-expiring` → 410.
  - Stateful Apple JWT:
    - new → 202 complete with the body name → 201 → again → 200;
    - `/register/email` with E, then an Apple JWT with E in a different case → 202 link → that password → 200;
    - a Google-created account (stateful Google complete for email F), then an Apple JWT with F → 202 link (cross-provider B);
    - `email_verified:"false"` → 403 `APL-002`;
    - JWT without email → 401 `APL-001`.
  - **RF5** `same sub on google and apple keeps separate pending rows and links`:
    - a Google JWT and an Apple JWT with the same `sub` and different emails → two 202 completes, both completable;
    - then each provider gives 200 for its own JWT;
    - an Apple exchange for that `sub` does not invalidate a fresh Google pending token.
  - Sessions from Apple outcomes are valid for `/logout` (204).
- [ ] **Step 2:** Run against the current mock → Apple checks FAIL, the 72 existing checks PASS.
- [ ] **Step 3:** Implement the refactor and the Apple routes as specified above.
- [ ] **Step 4:** Run the checks → all pass (72 existing + new). Run them again with `MOCK_GOOGLE_TTL_MS=1500` → the TTL check passes; it also applies to Apple (same env var, documented). The mock log contains no tokens, nonces or names.
- [ ] **Step 5:** README: Apple routes, scenario table, the "nonce not verified" note, `name` handling, provider-bound tokens.
- [ ] **Step 6:** `npm run lint`. Commit `feat(mock): rutas de Apple y tokens pendientes ligados al proveedor`.

### Task 4: Proof that Google and the web UI are unchanged

**Files:** none changed. Evidence only, in the scratchpad.

- [ ] **Step 1:** Before Task 1 starts, record the baseline:
  - `npm run build && npx next start -p 3100`;
  - curl `/`, `/es`, `/cl`, `/fl`, `/es/registro`, `/cl/registro`, `/fl/registro` into `<scratchpad>/ssr-apple/before/`.
- [ ] **Step 2:** After Task 3:
  - `npm test` → all pass (67 existing + new).
  - `npm run lint`, `npx tsc --noEmit`, `npm run build` → clean.
  - `npm run test:e2e` → 32/32 (all Google, logout and email specs unchanged).
- [ ] **Step 3:** Rebuild, curl the same routes into `after/`, and diff after normalizing `/_next/static` asset names and hashes → identical.
- [ ] **Step 4:** Structural checks, each must print nothing:
  - `git diff --stat c09ac17 -- src/components src/app src/lib/signup/api.ts`
  - `git diff c09ac17 -- tests | grep -E '^-[^-]'`
  - `git diff c09ac17 -- src/lib/signup/contract.ts src/lib/signup/google-flow.ts | grep -E '^-[^-]'`. Only additions are expected, except the documented header-comment lines and the `GoogleSession` declaration line, which becomes an alias. Each such line is listed in the TESTED report.
- [ ] **Step 5:** Report TESTED to orchestrator with DN_COMMIT (the Task 3 commit, or a later docs commit if one is added).

## Rollback

- Revert the `feature/apple-signin` commits.
- Everything is additive, and the defaults keep the Google API. demos-react copies can be reverted to the c09ac17 versions.

## Risks

- **Byte-identical copies:** demos-react must re-copy `contract.ts`, `google-flow.ts` and `mock-api.mjs`. Its Google code keeps compiling because every existing export is unchanged.
- **Frozen `APL-*` texts:** they are duplicated in the mock and in `SOCIAL_FALLBACK_MESSAGES.apple`. Any later change must be applied to both. The `nonce`/`name` 422 texts remain unfrozen placeholders.
- **Misleading file name:** `google-flow.ts` now serves Apple too. This is documented, and a rename would break the constraints above. It can be done later with demos-react in lockstep if wanted.
- **Nonce never verified by the mock:** device tests against the mock cannot catch a wrong nonce hash. Only the backend and I1 can.

## Contract position

- Consumer of spec §7.4 as frozen at M2. M2 outcome:
  - `APL-*` texts frozen, equal to the table above;
  - cross-provider calls do not consume the token;
  - `name` rules as listed in the Global Constraints;
  - `nonce`/`name` 422 texts not frozen.
- Final names frozen for demos-react.

## Estimated effort

| Task | Effort |
|---|---|
| 1 | 0.25 d |
| 2 | 0.25 d |
| 3 | 0.75 d |
| 4 | 0.25 d |
| Total D1 | ≈ 1.5 d |
