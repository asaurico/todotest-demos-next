"use client";
// Registro de Chile por email en 2 pasos: enlaza el contrato de Chile con el contenedor común.
import { CONSENT_CL } from "@/lib/signup/consent-texts";
import {
  CL_STEP1_FIELDS,
  EMPTY_CL_SIGNUP_DATA,
  buildClRegisterPayload,
  buildClValidatePayload,
  type ClSignupData,
} from "@/lib/signup/cl-contract";
import { postRegister, postValidate } from "@/lib/signup/api";
import { PERMISOS_CL } from "@/lib/signup/permisos-cl";
import ClStep1Form from "./ClStep1Form";
import TwoStepSignup from "./TwoStepSignup";

// Campos con representación visual; el resto (p. ej. site) va a la alerta genérica
const RENDERED_FIELDS = ["email", "permiso", "password", "password_confirmation", "legon"];

export default function ClEmailSignup() {
  return (
    <TwoStepSignup<ClSignupData>
      accessHref="/cl"
      initialData={EMPTY_CL_SIGNUP_DATA}
      step1Fields={CL_STEP1_FIELDS}
      renderedFields={RENDERED_FIELDS}
      validate={(d) => postValidate(buildClValidatePayload(d))}
      register={(d) => postRegister(buildClRegisterPayload(d))}
      renderStep1={(props) => <ClStep1Form {...props} />}
      consent={CONSENT_CL}
      permisos={PERMISOS_CL}
    />
  );
}
