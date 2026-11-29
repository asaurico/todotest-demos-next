// Contrato del registro de Estados Unidos por email (site "fl"): campos del paso 1 y payload del registro.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
import type { BaseStep2Data } from "./contract";

export type FlSignupData = { email: string; tel: string } & BaseStep2Data;

// Campos que se muestran en el paso 1: un 422 del registro en alguno de ellos vuelve al paso 1
export const FL_STEP1_FIELDS: readonly string[] = ["email", "tel"];

export const EMPTY_FL_SIGNUP_DATA: FlSignupData = {
  email: "",
  tel: "",
  permiso: "",
  password: "",
  passwordConfirmation: "",
  legon: false,
};

// Payload del registro (única validación): el teléfono se envía tal cual se escribe (valida el backend);
// sin pubon, nombre ni cesion (no aplican a Estados Unidos)
export function buildFlRegisterPayload(d: FlSignupData): Record<string, unknown> {
  return {
    site: "fl",
    email: d.email,
    tel: d.tel,
    permiso: d.permiso,
    platform: "web",
    password: d.password,
    password_confirmation: d.passwordConfirmation,
    legon: d.legon,
  };
}

// --- Google (google-signin): "Completa el registro" de Estados Unidos (teléfono, permiso y aceptación) ---
export type FlGoogleCompleteData = { tel: string; permiso: string; legon: boolean };

export const EMPTY_FL_GOOGLE_COMPLETE: FlGoogleCompleteData = { tel: "", permiso: "", legon: false };

export function buildFlGoogleCompletePayload(
  d: FlGoogleCompleteData,
  registrationToken: string,
  platform: string = "web",
): Record<string, unknown> {
  return { registration_token: registrationToken, site: "fl", platform, tel: d.tel, permiso: d.permiso, legon: d.legon };
}
