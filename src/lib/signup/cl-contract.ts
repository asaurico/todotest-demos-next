// Contrato del registro de Chile por email (site "cl"): campos del paso 1 y payloads.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
import type { BaseStep2Data } from "./contract";

export type ClSignupData = { email: string } & BaseStep2Data;

// Campos que se muestran y se validan en el paso 1 (el permiso va en el paso 2)
export const CL_STEP1_FIELDS: readonly string[] = ["email"];

export const EMPTY_CL_SIGNUP_DATA: ClSignupData = {
  email: "",
  permiso: "",
  password: "",
  passwordConfirmation: "",
  legon: false,
};

// Payload del paso 1: siempre se envían todos los campos, sin validar valores
export function buildClValidatePayload(d: ClSignupData): Record<string, unknown> {
  return { site: "cl", email: d.email };
}

// Payload final: con permiso; sin pubon, nombre ni cesion (no aplican a Chile)
export function buildClRegisterPayload(d: ClSignupData): Record<string, unknown> {
  return {
    ...buildClValidatePayload(d),
    permiso: d.permiso,
    platform: "web",
    password: d.password,
    password_confirmation: d.passwordConfirmation,
    legon: d.legon,
  };
}
