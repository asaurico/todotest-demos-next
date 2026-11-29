// Llamadas a la API de Laravel desde el navegador (sin credenciales), comunes a todos los países.
// NEXT_PUBLIC_API_BASE_URL se incrusta en tiempo de build: acceso literal obligatorio.
import {
  buildGoogleExchangePayload,
  buildGoogleLinkPayload,
  interpretComplete,
  interpretExchange,
  interpretLink,
  postJson,
  postJsonWith,
  postLogout as postLogoutWith,
  type ApiOutcome,
  type CompleteOutcome,
  type ExchangeOutcome,
  type LinkOutcome,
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
