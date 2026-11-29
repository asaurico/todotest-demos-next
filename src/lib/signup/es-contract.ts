// Contrato del registro ES por email: tipos, campos del paso 1 y payload del registro de España.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
import type { BaseStep2Data } from "./contract";

export type Step1Data = {
  nombre: string;
  email: string;
  fnace: string;
  cp: string;
  profesional: boolean;
};

export type Step2Data = BaseStep2Data & { pubon: boolean };

export type EsSignupData = Step1Data & Step2Data;

// Campos que se muestran en el paso 1: un 422 del registro en alguno de ellos vuelve al paso 1
export const STEP1_FIELDS: readonly string[] = ["nombre", "email", "fnace", "cp", "profesional"];

export const EMPTY_SIGNUP_DATA: EsSignupData = {
  nombre: "",
  email: "",
  fnace: "",
  cp: "",
  permiso: "",
  profesional: false,
  password: "",
  passwordConfirmation: "",
  legon: false,
  pubon: false,
};

// Payload del registro (única validación): siempre se envían todos los campos, sin validar valores (nunca `cesion`)
export function buildRegisterPayload(d: EsSignupData): Record<string, unknown> {
  return {
    site: "es",
    nombre: d.nombre,
    email: d.email,
    fnace: d.fnace,
    cp: d.cp,
    profesional: d.profesional,
    permiso: d.permiso,
    platform: "web",
    password: d.password,
    password_confirmation: d.passwordConfirmation,
    legon: d.legon,
    pubon: d.pubon,
  };
}

// --- Google (google-signin): "Completa el registro" de España (sin email ni contraseñas) ---
export type EsGoogleCompleteData = {
  nombre: string;
  fnace: string;
  cp: string;
  profesional: boolean;
  permiso: string;
  legon: boolean;
  pubon: boolean;
};

export const EMPTY_ES_GOOGLE_COMPLETE: EsGoogleCompleteData = {
  nombre: "",
  fnace: "",
  cp: "",
  profesional: false,
  permiso: "",
  legon: false,
  pubon: false,
};

// `nombre` solo se envía cuando Google no lo dio (askNombre); nunca email ni contraseñas
export function buildEsGoogleCompletePayload(
  d: EsGoogleCompleteData,
  registrationToken: string,
  askNombre: boolean,
  platform: string = "web",
): Record<string, unknown> {
  return {
    registration_token: registrationToken,
    site: "es",
    platform,
    ...(askNombre ? { nombre: d.nombre } : {}),
    fnace: d.fnace,
    cp: d.cp,
    profesional: d.profesional,
    permiso: d.permiso,
    legon: d.legon,
    pubon: d.pubon,
  };
}
