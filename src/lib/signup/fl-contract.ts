// Contrato del registro de Estados Unidos por email (site "fl"): campos del paso 1 y payloads.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
import type { BaseStep2Data } from "./contract";

export type FlSignupData = { email: string; tel: string } & BaseStep2Data;

// Campos que se muestran y se validan en el paso 1 (el permiso va en el paso 2)
export const FL_STEP1_FIELDS: readonly string[] = ["email", "tel"];

export const EMPTY_FL_SIGNUP_DATA: FlSignupData = {
  email: "",
  tel: "",
  permiso: "",
  password: "",
  passwordConfirmation: "",
  legon: false,
};

// Payload del paso 1: el teléfono se envía tal cual se escribe (valida el backend)
export function buildFlValidatePayload(d: FlSignupData): Record<string, unknown> {
  return { site: "fl", email: d.email, tel: d.tel };
}

// Payload final: con permiso; sin pubon, nombre ni cesion (no aplican a Estados Unidos)
export function buildFlRegisterPayload(d: FlSignupData): Record<string, unknown> {
  return {
    ...buildFlValidatePayload(d),
    permiso: d.permiso,
    platform: "web",
    password: d.password,
    password_confirmation: d.passwordConfirmation,
    legon: d.legon,
  };
}
