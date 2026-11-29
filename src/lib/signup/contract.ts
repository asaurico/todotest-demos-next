// Núcleo del contrato de registro por email compartido por todos los países
// (consumidor de /register/email, la única validación), de las tres llamadas de Google (google-signin) y del inicio de sesión por email con recuperación (demos-email-login).
// Módulo puro y sin imports: se testea con `node --test` (eliminación nativa de tipos).

export type FieldErrorMap = Record<string, string[]>;

export type ApiOutcome = { kind: "ok" } | { kind: "fields"; errors: FieldErrorMap } | { kind: "generic" };

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

// Datos del paso 2 comunes a todos los países (el permiso se pide en el paso 2)
export type BaseStep2Data = {
  permiso: string;
  password: string;
  passwordConfirmation: string;
  legon: boolean;
};

// Opción de la lista de permisos: se envía `code`, se muestra `label`
export type PermisoOption = { code: string; label: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Normaliza el mapa de errores de un 422; null si la forma no es la esperada
function parseErrors(body: unknown): FieldErrorMap | null {
  if (!isRecord(body) || !isRecord(body.errors)) return null;
  const errors: FieldErrorMap = {};
  for (const [field, value] of Object.entries(body.errors)) {
    if (typeof value === "string") errors[field] = [value];
    else if (Array.isArray(value)) errors[field] = value.filter((m): m is string => typeof m === "string");
    else return null;
  }
  return errors;
}

// Traduce estado + cuerpo en un resultado; el token de un 201 se descarta
export function interpretResponse(status: number, body: unknown): ApiOutcome {
  if (status === 201) return { kind: "ok" };
  if (status === 422) {
    const errors = parseErrors(body);
    return errors ? { kind: "fields", errors } : { kind: "generic" };
  }
  return { kind: "generic" };
}

// Paso al que hay que volver tras un 422 del registro final, según los campos del paso 1 del país
export function stepForErrors(errors: FieldErrorMap, step1Fields: readonly string[]): 1 | 2 {
  return Object.keys(errors).some((field) => step1Fields.includes(field)) ? 1 : 2;
}

// Errores que no pertenecen al paso 1: se guardan para mostrarlos al volver al paso 2
export function step2ErrorsOf(errors: FieldErrorMap, step1Fields: readonly string[]): FieldErrorMap {
  return Object.fromEntries(Object.entries(errors).filter(([field]) => !step1Fields.includes(field)));
}

// POST JSON sin credenciales; nunca registra datos personales
export function postJson(
  baseUrl: string | undefined,
  path: string,
  payload: Record<string, unknown>,
  fetchImpl: FetchLike,
): Promise<ApiOutcome> {
  return postJsonWith(baseUrl, path, payload, fetchImpl, interpretResponse);
}

// POST JSON genérico: `interpret` traduce estado + cuerpo; red caída o sin baseUrl → genérico.
// `headers` se añaden tras las cabeceras base; con `timeoutMs` la petición (y la lectura del cuerpo)
// se aborta pasado ese tiempo y el resultado es genérico. Sin `timeoutMs` no se pasa ninguna señal.
export async function postJsonWith<T>(
  baseUrl: string | undefined,
  path: string,
  payload: Record<string, unknown>,
  fetchImpl: FetchLike,
  interpret: (status: number, body: unknown) => T,
  headers?: Record<string, string>,
  timeoutMs?: number,
): Promise<T | { kind: "generic" }> {
  if (!baseUrl) return { kind: "generic" };
  const url = baseUrl.replace(/\/+$/, "") + path;
  const controller = timeoutMs === undefined ? null : new AbortController();
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  try {
    const init: RequestInit = {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...headers },
      body: JSON.stringify(payload),
    };
    if (controller) init.signal = controller.signal;
    const res = await fetchImpl(url, init);
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return interpret(res.status, body);
  } catch {
    return { kind: "generic" };
  } finally {
    clearTimeout(timer);
  }
}

// --- Google (google-signin): contrato congelado en M2 de /register/google, /link y /complete ---

export const GOOGLE_PLATFORM_WEB = "web";

// Sesión de TodoTest (Sanctum) devuelta al entrar; solo se guarda en memoria
export type SocialSession = { id: number; token: string };
// Alias por compatibilidad con el flujo de Google
export type GoogleSession = SocialSession;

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

function isFilledString(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

// Sesión válida: id numérico y token no vacío
function sessionOf(body: unknown): GoogleSession | null {
  if (!isRecord(body) || typeof body.id !== "number" || !isFilledString(body.token)) return null;
  return { id: body.id, token: body.token };
}

// Mensaje del backend ({code, message}) si es un texto no vacío
function messageOf(body: unknown): string | null {
  return isRecord(body) && isFilledString(body.message) ? body.message : null;
}

// Intercambio del ID token de Google: 200 sesión, 202 link/complete, 403 email no verificado
export function interpretExchange(status: number, body: unknown): ExchangeOutcome {
  if (status === 200) {
    const session = sessionOf(body);
    return session ? { kind: "session", session } : { kind: "generic" };
  }
  if (status === 202 && isRecord(body)) {
    if (body.next === "link" && isFilledString(body.link_token) && typeof body.email === "string") {
      return { kind: "link", linkToken: body.link_token, email: body.email };
    }
    if (
      body.next === "complete" &&
      isFilledString(body.registration_token) &&
      typeof body.email === "string" &&
      (body.name === null || typeof body.name === "string")
    ) {
      return {
        kind: "complete",
        registrationToken: body.registration_token,
        email: body.email,
        name: isFilledString(body.name) ? body.name : null,
      };
    }
    return { kind: "generic" };
  }
  if (status === 403) return { kind: "unverified", message: messageOf(body) };
  // 401, 422 (id_token/site/platform sin campo visible), 429 y 5xx
  return { kind: "generic" };
}

// Vinculación con la contraseña de TodoTest
export function interpretLink(status: number, body: unknown): LinkOutcome {
  if (status === 200) {
    const session = sessionOf(body);
    return session ? { kind: "session", session } : { kind: "generic" };
  }
  if (status === 401) return { kind: "wrongPassword", message: messageOf(body) };
  if (status === 409 || status === 410) return { kind: "restart", message: messageOf(body) };
  if (status === 422) {
    const errors = parseErrors(body);
    return errors ? { kind: "fields", errors } : { kind: "generic" };
  }
  return { kind: "generic" };
}

// "Completa el registro": 201 crea la cuenta y entra
export function interpretComplete(status: number, body: unknown): CompleteOutcome {
  if (status === 201) {
    const session = sessionOf(body);
    return session ? { kind: "session", session } : { kind: "generic" };
  }
  if (status === 409 || status === 410) return { kind: "restart", message: messageOf(body) };
  if (status === 422) {
    const errors = parseErrors(body);
    return errors ? { kind: "fields", errors } : { kind: "generic" };
  }
  return { kind: "generic" };
}

export function buildGoogleExchangePayload(
  idToken: string,
  site: "es" | "cl" | "fl",
  platform: string = GOOGLE_PLATFORM_WEB,
): Record<string, unknown> {
  return { id_token: idToken, site, platform };
}

export function buildGoogleLinkPayload(linkToken: string, password: string): Record<string, unknown> {
  return { link_token: linkToken, password };
}

// --- Apple (apple-signin): mismo contrato que Google con provider = apple (congelado en M2) ---

export type SocialProvider = "google" | "apple";

// Rutas relativas a NEXT_PUBLIC_API_BASE_URL por proveedor
export const SOCIAL_PATHS: Record<SocialProvider, { exchange: string; link: string; complete: string }> = {
  google: { exchange: "/register/google", link: "/register/google/link", complete: "/register/google/complete" },
  apple: { exchange: "/register/apple", link: "/register/apple/link", complete: "/register/apple/complete" },
};

// Intercambio de Apple: nonce en claro obligatorio; `name` solo si hay nombre (Apple lo da solo la primera vez)
export function buildAppleExchangePayload(
  idToken: string,
  nonce: string,
  site: "es" | "cl" | "fl",
  name?: string | null,
  platform: string = GOOGLE_PLATFORM_WEB,
): Record<string, unknown> {
  const trimmed = typeof name === "string" ? name.trim() : "";
  return { id_token: idToken, nonce, site, platform, ...(trimmed ? { name: trimmed } : {}) };
}

// Nombre visible a partir del usuario de la primera autorización de Apple; null si no hay ninguno
export function appleDisplayName(givenName?: string | null, familyName?: string | null): string | null {
  const full = [givenName, familyName]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(" ");
  return full || null;
}

// --- Cerrar sesión (google-signin, enmienda A2): POST /logout revoca el token de Sanctum actual ---

// Espera máxima de /logout: pase lo que pase, el cliente cierra la sesión local después
export const LOGOUT_TIMEOUT_MS = 5000;

// Nunca lanza: "ok" con 204; cualquier otro estado, error de red, tiempo agotado o sin baseUrl → "failed".
// El token solo viaja en la cabecera Authorization (nunca en la URL ni en registros).
export async function postLogout(
  baseUrl: string | undefined,
  token: string,
  fetchImpl: FetchLike,
  timeoutMs: number = LOGOUT_TIMEOUT_MS,
): Promise<"ok" | "failed"> {
  if (!baseUrl) return "failed";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(baseUrl.replace(/\/+$/, "") + "/logout", {
      method: "POST",
      credentials: "omit",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: controller.signal,
    });
    return res.status === 204 ? "ok" : "failed";
  } catch {
    return "failed";
  } finally {
    clearTimeout(timer);
  }
}

// --- Inicio de sesión por email (demos-email-login): /login, reenvío de verificación y recuperación ---

export const LOGIN_PATH = "/login";
export const EMAIL_VERIFICATION_PATH = "/users/me/email-verification";
export const FORGOT_PASSWORD_PATH = "/forgot-password";

// Espera máxima de /login, del reenvío y de /forgot-password; agotada → resultado genérico
export const LOGIN_TIMEOUT_MS = 10000;

// Cuerpo de /login: solo email y contraseña, tal cual se escribieron (el backend es el único validador)
export function buildLoginPayload(email: string, password: string): Record<string, unknown> {
  return { email, password };
}

// Cuerpo del reenvío del correo de verificación (el token limitado viaja en Authorization)
export function buildEmailVerificationPayload(site: "es" | "cl" | "fl"): Record<string, unknown> {
  return { site };
}

export function buildForgotPasswordPayload(email: string, site: "es" | "cl" | "fl"): Record<string, unknown> {
  return { email, site };
}

export type LoginOutcome =
  | { kind: "session"; session: SocialSession }
  | { kind: "wrongCredentials"; message: string | null }
  | { kind: "unverified"; token: string; message: string | null }
  | { kind: "fields"; errors: FieldErrorMap }
  | { kind: "throttled" }
  | { kind: "generic" };

export type EmailVerificationOutcome =
  | { kind: "sent" }
  | { kind: "alreadyVerified" }
  | { kind: "expired" }
  | { kind: "throttled" }
  | { kind: "generic" };

export type ForgotPasswordOutcome =
  | { kind: "sent" }
  | { kind: "fields"; errors: FieldErrorMap }
  | { kind: "throttled" }
  | { kind: "generic" };

function fieldsOrGeneric(body: unknown): { kind: "fields"; errors: FieldErrorMap } | { kind: "generic" } {
  const errors = parseErrors(body);
  return errors ? { kind: "fields", errors } : { kind: "generic" };
}

// 200 sesión; 401 credenciales (mismo caso para email desconocido); 403 código 11 con token limitado → no verificado
export function interpretLogin(status: number, body: unknown): LoginOutcome {
  if (status === 200) {
    const session = sessionOf(body);
    return session ? { kind: "session", session } : { kind: "generic" };
  }
  if (status === 401) return { kind: "wrongCredentials", message: messageOf(body) };
  if (status === 403) {
    return isRecord(body) && body.code === 11 && isFilledString(body.token)
      ? { kind: "unverified", token: body.token, message: messageOf(body) }
      : { kind: "generic" };
  }
  if (status === 422) return fieldsOrGeneric(body);
  if (status === 429) return { kind: "throttled" };
  return { kind: "generic" };
}

// 204 enviado; 400 código 12 ya activada; 401 token no válido; 429 límite; el resto (422 incluido) genérico
export function interpretEmailVerification(status: number, body: unknown): EmailVerificationOutcome {
  if (status === 204) return { kind: "sent" };
  if (status === 400) return isRecord(body) && body.code === 12 ? { kind: "alreadyVerified" } : { kind: "generic" };
  if (status === 401) return { kind: "expired" };
  if (status === 429) return { kind: "throttled" };
  return { kind: "generic" };
}

// 204 siempre que la entrada sea válida (no revela si la cuenta existe); 422 formato/site; 429 límite
export function interpretForgotPassword(status: number, body: unknown): ForgotPasswordOutcome {
  if (status === 204) return { kind: "sent" };
  if (status === 422) return fieldsOrGeneric(body);
  if (status === 429) return { kind: "throttled" };
  return { kind: "generic" };
}
