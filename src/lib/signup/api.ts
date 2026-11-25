// Llamadas a la API de Laravel desde el navegador (sin credenciales), comunes a todos los países.
// NEXT_PUBLIC_API_BASE_URL se incrusta en tiempo de build: acceso literal obligatorio.
import { postJson, type ApiOutcome } from "./contract";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// Paso 1: validación en backend (204 = válido)
export function postValidate(payload: Record<string, unknown>): Promise<ApiOutcome> {
  return postJson(API_BASE_URL, "/register/email/validate", payload, (url, init) => fetch(url, init));
}

// Paso 2: registro final (201 = usuario creado; el token se descarta)
export function postRegister(payload: Record<string, unknown>): Promise<ApiOutcome> {
  return postJson(API_BASE_URL, "/register/email", payload, (url, init) => fetch(url, init));
}
