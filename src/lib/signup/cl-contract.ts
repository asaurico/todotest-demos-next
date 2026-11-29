// Contrato del registro de Chile por email (site "cl"): campos del paso 1 y payload del registro.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
import type { BaseStep2Data } from "./contract";

export type ClSignupData = { email: string } & BaseStep2Data;

// Campos que se muestran en el paso 1: un 422 del registro en alguno de ellos vuelve al paso 1
export const CL_STEP1_FIELDS: readonly string[] = ["email"];

export const EMPTY_CL_SIGNUP_DATA: ClSignupData = {
  email: "",
  permiso: "",
  password: "",
  passwordConfirmation: "",
  legon: false,
};

// Payload del registro (única validación): siempre se envían todos los campos, sin validar valores;
// sin pubon, nombre ni cesion (no aplican a Chile)
export function buildClRegisterPayload(d: ClSignupData): Record<string, unknown> {
  return {
    site: "cl",
    email: d.email,
    permiso: d.permiso,
    platform: "web",
    password: d.password,
    password_confirmation: d.passwordConfirmation,
    legon: d.legon,
  };
}

// --- Google (google-signin): "Completa el registro" de Chile (solo permiso y aceptación) ---
export type ClGoogleCompleteData = { permiso: string; legon: boolean };

export const EMPTY_CL_GOOGLE_COMPLETE: ClGoogleCompleteData = { permiso: "", legon: false };

export function buildClGoogleCompletePayload(
  d: ClGoogleCompleteData,
  registrationToken: string,
  platform: string = "web",
): Record<string, unknown> {
  return { registration_token: registrationToken, site: "cl", platform, permiso: d.permiso, legon: d.legon };
}
