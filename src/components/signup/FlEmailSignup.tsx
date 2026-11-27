"use client";
// Registro de Estados Unidos (site fl) por email en 2 pasos: enlaza su contrato con el contenedor común.
import { CONSENT_FL } from "@/lib/signup/consent-texts";
import {
  EMPTY_FL_SIGNUP_DATA,
  FL_STEP1_FIELDS,
  buildFlRegisterPayload,
  buildFlValidatePayload,
  type FlSignupData,
} from "@/lib/signup/fl-contract";
import { postRegister, postValidate } from "@/lib/signup/api";
import { PERMISOS_FL } from "@/lib/signup/permisos-fl";
import FlStep1Form from "./FlStep1Form";
import TwoStepSignup from "./TwoStepSignup";

// Campos con representación visual; el resto (p. ej. site) va a la alerta genérica
const RENDERED_FIELDS = ["email", "tel", "permiso", "password", "password_confirmation", "legon"];

export default function FlEmailSignup() {
  return (
    <TwoStepSignup<FlSignupData>
      accessHref="/fl"
      initialData={EMPTY_FL_SIGNUP_DATA}
      step1Fields={FL_STEP1_FIELDS}
      renderedFields={RENDERED_FIELDS}
      validate={(d) => postValidate(buildFlValidatePayload(d))}
      register={(d) => postRegister(buildFlRegisterPayload(d))}
      renderStep1={(props) => <FlStep1Form {...props} />}
      consent={CONSENT_FL}
      permisos={PERMISOS_FL}
    />
  );
}
