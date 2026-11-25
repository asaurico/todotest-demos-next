// Contrato del registro ES por email: tipos, campos del paso 1 y payloads de España.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
import type { BaseStep2Data } from "./contract";

export type Step1Data = {
  nombre: string;
  email: string;
  fnace: string;
  cp: string;
  permiso: string;
  profesional: boolean;
};

export type Step2Data = BaseStep2Data & { pubon: boolean };

export type EsSignupData = Step1Data & Step2Data;

// Campos que se muestran en el paso 1
export const STEP1_FIELDS: readonly string[] = ["nombre", "email", "fnace", "cp", "permiso", "profesional"];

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

// Payload del paso 1: siempre se envían todos los campos, sin validar valores
export function buildValidatePayload(d: Step1Data): Record<string, unknown> {
  return {
    site: "es",
    nombre: d.nombre,
    email: d.email,
    fnace: d.fnace,
    cp: d.cp,
    permiso: d.permiso,
    profesional: d.profesional,
  };
}

// Payload final: incluye plataforma, contraseñas y consentimientos (nunca `cesion`)
export function buildRegisterPayload(d: EsSignupData): Record<string, unknown> {
  return {
    ...buildValidatePayload(d),
    platform: "web",
    password: d.password,
    password_confirmation: d.passwordConfirmation,
    legon: d.legon,
    pubon: d.pubon,
  };
}
