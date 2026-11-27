"use client";
// Contenedor genérico del registro por email en 2 pasos, común a todos los países.
// Los datos viven solo en memoria (estado de React).
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  step2ErrorsOf,
  stepForErrors,
  type ApiOutcome,
  type BaseStep2Data,
  type FieldErrorMap,
  type PermisoOption,
} from "@/lib/signup/contract";
import type { ConsentTexts } from "@/lib/signup/consent-texts";
import ScreenHeader from "./ScreenHeader";
import Step2Form, { type Step2FormData } from "./Step2Form";
import { GenericAlert } from "./ui";

// Propiedades que recibe el formulario de cada paso
export type StepRenderProps<D> = {
  data: D;
  errors: FieldErrorMap;
  pending: boolean;
  onChange: (patch: Partial<D>) => void;
  onSubmit: () => void;
};

type TwoStepSignupProps<D extends BaseStep2Data> = {
  // Pantalla "Acceso" del país (flecha atrás del paso 1 y de la vista final)
  accessHref: string;
  initialData: D;
  // Campos del paso 1: un 422 final en alguno de ellos vuelve al paso 1
  step1Fields: readonly string[];
  // Campos con representación visual; el resto va a la alerta genérica
  renderedFields: readonly string[];
  validate: (data: D) => Promise<ApiOutcome>;
  register: (data: D) => Promise<ApiOutcome>;
  renderStep1: (props: StepRenderProps<D>) => ReactNode;
  consent: ConsentTexts;
  // Opciones del desplegable de permiso del paso 2
  permisos: readonly PermisoOption[];
};

type Step = 1 | 2 | "done";

export default function TwoStepSignup<D extends BaseStep2Data>({
  accessHref,
  initialData,
  step1Fields,
  renderedFields,
  validate,
  register,
  renderStep1,
  consent,
  permisos,
}: TwoStepSignupProps<D>) {
  const [step, setStep] = useState<Step>(1);
  const [data, setData] = useState<D>(initialData);
  const [errors, setErrors] = useState<FieldErrorMap>({});
  // Errores del paso 2 aplazados mientras se corrigen los del paso 1 tras un 422 final
  const [deferredErrors, setDeferredErrors] = useState<FieldErrorMap>({});
  const [genericError, setGenericError] = useState(false);
  const [pending, setPending] = useState(false);

  const onChange = (patch: Partial<D>) => setData((d) => ({ ...d, ...patch }));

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
      () => validate(data),
      () => {
        // Al volver al paso 2 se muestran los errores aplazados del registro final
        setErrors(deferredErrors);
        setDeferredErrors({});
        setStep(2);
      },
      (e) => setErrors(e),
    );

  const submitStep2 = () => {
    // Un nuevo envío descarta los errores aplazados
    setDeferredErrors({});
    return run(
      () => register(data),
      () => {
        // El token se descarta; se borran las contraseñas de memoria
        setData((d) => ({ ...d, password: "", passwordConfirmation: "" }));
        setStep("done");
      },
      (e) => {
        const target = stepForErrors(e, step1Fields);
        setErrors(e);
        setDeferredErrors(target === 1 ? step2ErrorsOf(e, step1Fields) : {});
        setStep(target);
      },
    );
  };

  const goBackToStep1 = () => {
    if (pending) return;
    setErrors({});
    setDeferredErrors({});
    setGenericError(false);
    setStep(1);
  };

  const extraMessages = Object.entries(errors)
    .filter(([field]) => !renderedFields.includes(field))
    .flatMap(([, messages]) => messages);

  return (
    <main lang="es" className="flex flex-1 justify-center bg-zinc-100">
      <div className="flex w-full max-w-sm flex-col bg-zinc-50 pb-8 sm:my-8 sm:rounded-2xl sm:shadow">
        {step === "done" ? (
          <>
            <ScreenHeader title="Registro" backHref={accessHref} />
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
              backHref={step === 1 ? accessHref : undefined}
              onBack={step === 2 ? goBackToStep1 : undefined}
              backDisabled={pending}
            />
            <div className="px-5">
              <GenericAlert show={genericError} extraMessages={extraMessages} />
            </div>
            {step === 1 ? (
              renderStep1({ data, errors, pending, onChange, onSubmit: submitStep1 })
            ) : (
              <Step2Form
                data={data as Step2FormData}
                errors={errors}
                pending={pending}
                // El paso 2 solo modifica campos comunes (permiso, contraseñas, legon y pubon donde existe)
                onChange={(patch) => onChange(patch as Partial<D>)}
                onSubmit={submitStep2}
                consent={consent}
                permisos={permisos}
              />
            )}
          </>
        )}
      </div>
    </main>
  );
}
