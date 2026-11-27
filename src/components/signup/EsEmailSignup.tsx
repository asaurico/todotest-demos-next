"use client";
// Registro ES por email en 2 pasos: enlaza el contrato de España con el contenedor común.
import { CONSENT_ES } from "@/lib/signup/consent-texts";
import {
  EMPTY_SIGNUP_DATA,
  STEP1_FIELDS,
  buildRegisterPayload,
  buildValidatePayload,
  type EsSignupData,
} from "@/lib/signup/es-contract";
import { postRegister, postValidate } from "@/lib/signup/api";
import { PERMISOS_ES } from "@/lib/signup/permisos-es";
import Step1Form from "./Step1Form";
import TwoStepSignup from "./TwoStepSignup";

// Campos con representación visual en cada paso; el resto va a la alerta genérica
const RENDERED_FIELDS = [
  "nombre",
  "email",
  "fnace",
  "cp",
  "permiso",
  "profesional",
  "password",
  "password_confirmation",
  "legon",
  "pubon",
];

export default function EsEmailSignup() {
  return (
    <TwoStepSignup<EsSignupData>
      accessHref="/es"
      initialData={EMPTY_SIGNUP_DATA}
      step1Fields={STEP1_FIELDS}
      renderedFields={RENDERED_FIELDS}
      validate={(d) => postValidate(buildValidatePayload(d))}
      register={(d) => postRegister(buildRegisterPayload(d))}
      renderStep1={(props) => <Step1Form {...props} />}
      consent={CONSENT_ES}
      permisos={PERMISOS_ES}
    />
  );
}
