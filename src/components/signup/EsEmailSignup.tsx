"use client";
// Flujo de registro ES por email en 2 pasos. Los datos viven solo en memoria (estado de React).
import Link from "next/link";
import { useState } from "react";
import {
  EMPTY_SIGNUP_DATA,
  stepForErrors,
  type ApiOutcome,
  type EsSignupData,
  type FieldErrorMap,
} from "@/lib/signup/es-contract";
import { registerEmail, validateStep1 } from "@/lib/signup/api";
import ScreenHeader from "./ScreenHeader";
import Step1Form from "./Step1Form";
import Step2Form from "./Step2Form";
import { GenericAlert } from "./ui";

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

type Step = 1 | 2 | "done";

export default function EsEmailSignup() {
  const [step, setStep] = useState<Step>(1);
  const [data, setData] = useState<EsSignupData>(EMPTY_SIGNUP_DATA);
  const [errors, setErrors] = useState<FieldErrorMap>({});
  const [genericError, setGenericError] = useState(false);
  const [pending, setPending] = useState(false);

  const onChange = (patch: Partial<EsSignupData>) => setData((d) => ({ ...d, ...patch }));

  // Ejecuta una llamada a la API gestionando estado pendiente y errores
  async function run(call: () => Promise<ApiOutcome>, onOk: () => void, onFields: (e: FieldErrorMap) => void) {
    if (pending) return;
    setPending(true);
    setErrors({});
    setGenericError(false);
    try {
      const outcome = await call();
      if (outcome.kind === "ok") onOk();
      else if (outcome.kind === "fields") onFields(outcome.errors);
      else setGenericError(true);
    } finally {
      setPending(false);
    }
  }

  const submitStep1 = () =>
    run(
      () => validateStep1(data),
      () => setStep(2),
      (e) => setErrors(e),
    );

  const submitStep2 = () =>
    run(
      () => registerEmail(data),
      () => {
        // El token se descarta; se borran las contraseñas de memoria
        setData((d) => ({ ...d, password: "", passwordConfirmation: "" }));
        setStep("done");
      },
      (e) => {
        setErrors(e);
        setStep(stepForErrors(e));
      },
    );

  const goBackToStep1 = () => {
    setErrors({});
    setGenericError(false);
    setStep(1);
  };

  const extraMessages = Object.entries(errors)
    .filter(([field]) => !RENDERED_FIELDS.includes(field))
    .flatMap(([, messages]) => messages);

  return (
    <main lang="es" className="flex flex-1 justify-center bg-zinc-100">
      <div className="flex w-full max-w-sm flex-col bg-zinc-50 pb-8 sm:my-8 sm:rounded-2xl sm:shadow">
        {step === "done" ? (
          <>
            <ScreenHeader title="Registro" backHref="/es" />
            <div role="status" className="mx-5 rounded-2xl bg-white p-6 text-center">
              <p className="text-base font-semibold text-zinc-900">
                Te hemos enviado un correo para verificar tu cuenta
              </p>
              <Link href="/" className="mt-4 inline-block text-sm font-semibold text-zinc-700 underline">
                Volver al inicio
              </Link>
            </div>
          </>
        ) : (
          <>
            <ScreenHeader
              title="Registro"
              backHref={step === 1 ? "/es" : undefined}
              onBack={step === 2 ? goBackToStep1 : undefined}
            />
            <div className="px-5">
              <GenericAlert show={genericError} extraMessages={extraMessages} />
            </div>
            {step === 1 ? (
              <Step1Form data={data} errors={errors} pending={pending} onChange={onChange} onSubmit={submitStep1} />
            ) : (
              <Step2Form data={data} errors={errors} pending={pending} onChange={onChange} onSubmit={submitStep2} />
            )}
          </>
        )}
      </div>
    </main>
  );
}
