// Llamadas a la API de Laravel desde el navegador (sin credenciales).
// NEXT_PUBLIC_API_BASE_URL se incrusta en tiempo de build: acceso literal obligatorio.
import {
  buildRegisterPayload,
  buildValidatePayload,
  postJson,
  type ApiOutcome,
  type EsSignupData,
  type Step1Data,
} from "./es-contract";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// Paso 1: validación en backend (204 = válido)
export function validateStep1(d: Step1Data): Promise<ApiOutcome> {
  return postJson(API_BASE_URL, "/register/email/validate", buildValidatePayload(d), (url, init) => fetch(url, init));
}

// Paso 2: registro final (201 = usuario creado; el token se descarta)
export function registerEmail(d: EsSignupData): Promise<ApiOutcome> {
  return postJson(API_BASE_URL, "/register/email", buildRegisterPayload(d), (url, init) => fetch(url, init));
}
