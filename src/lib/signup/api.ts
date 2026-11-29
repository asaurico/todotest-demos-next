// Llamadas a la API de Laravel desde el navegador (sin credenciales), comunes a todos los países.
// NEXT_PUBLIC_API_BASE_URL se incrusta en tiempo de build: acceso literal obligatorio.
import {
  EMAIL_VERIFICATION_PATH,
  FORGOT_PASSWORD_PATH,
  LOGIN_PATH,
  LOGIN_TIMEOUT_MS,
  buildEmailVerificationPayload,
  buildForgotPasswordPayload,
  buildGoogleExchangePayload,
  buildLoginPayload,
  buildGoogleLinkPayload,
  interpretComplete,
  interpretEmailVerification,
  interpretExchange,
  interpretForgotPassword,
  interpretLink,
  interpretLogin,
  postJson,
  postJsonWith,
  postLogout as postLogoutWith,
  type ApiOutcome,
  type CompleteOutcome,
  type EmailVerificationOutcome,
  type ExchangeOutcome,
  type ForgotPasswordOutcome,
  type LinkOutcome,
  type LoginOutcome,
} from "./contract";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

const fetchImpl = (url: string, init: RequestInit) => fetch(url, init);

// Registro final, única validación de los datos (201 = usuario creado; el token se descarta)
export function postRegister(payload: Record<string, unknown>): Promise<ApiOutcome> {
  return postJson(API_BASE_URL, "/register/email", payload, fetchImpl);
}

// --- Google (google-signin): intercambio del ID token, vinculación y "Completa el registro" ---
export function postGoogleExchange(idToken: string, site: "es" | "cl" | "fl"): Promise<ExchangeOutcome> {
  return postJsonWith(API_BASE_URL, "/register/google", buildGoogleExchangePayload(idToken, site), fetchImpl, interpretExchange);
}

export function postGoogleLink(linkToken: string, password: string): Promise<LinkOutcome> {
  return postJsonWith(API_BASE_URL, "/register/google/link", buildGoogleLinkPayload(linkToken, password), fetchImpl, interpretLink);
}

export function postGoogleComplete(payload: Record<string, unknown>): Promise<CompleteOutcome> {
  return postJsonWith(API_BASE_URL, "/register/google/complete", payload, fetchImpl, interpretComplete);
}

// Cierre de sesión (enmienda A2): revoca el token de Sanctum; nunca lanza
export function postLogout(token: string): Promise<"ok" | "failed"> {
  return postLogoutWith(API_BASE_URL, token, fetchImpl);
}

// --- Inicio de sesión por email (demos-email-login): las tres llamadas se abortan a los 10 s ---
type Site = "es" | "cl" | "fl";

export function postLogin(email: string, password: string): Promise<LoginOutcome> {
  return postJsonWith(API_BASE_URL, LOGIN_PATH, buildLoginPayload(email, password), fetchImpl, interpretLogin, undefined, LOGIN_TIMEOUT_MS);
}

// El token limitado del 403 solo viaja en la cabecera Authorization
export function postEmailVerificationResend(token: string, site: Site): Promise<EmailVerificationOutcome> {
  return postJsonWith(
    API_BASE_URL,
    EMAIL_VERIFICATION_PATH,
    buildEmailVerificationPayload(site),
    fetchImpl,
    interpretEmailVerification,
    { Authorization: `Bearer ${token}` },
    LOGIN_TIMEOUT_MS,
  );
}

export function postForgotPassword(email: string, site: Site): Promise<ForgotPasswordOutcome> {
  return postJsonWith(
    API_BASE_URL,
    FORGOT_PASSWORD_PATH,
    buildForgotPasswordPayload(email, site),
    fetchImpl,
    interpretForgotPassword,
    undefined,
    LOGIN_TIMEOUT_MS,
  );
}
