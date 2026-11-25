// Paso 1 del registro de Estados Unidos: email y teléfono. Sin validación en cliente: noValidate y sin restricciones HTML.
import type { FormEvent } from "react";
import type { FlSignupData } from "@/lib/signup/fl-contract";
import EmailField from "./EmailField";
import FieldErrors from "./FieldErrors";
import type { StepRenderProps } from "./TwoStepSignup";
import { PrimaryButton, StepProgress, inputClass, labelClass } from "./ui";

export default function FlStep1Form({ data, errors, pending, onChange, onSubmit }: StepRenderProps<FlSignupData>) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };
  const telInvalid = Boolean(errors.tel?.length);

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="mx-5 rounded-2xl bg-white p-5">
        <h2 className="mb-4 text-base font-semibold text-zinc-900">Finaliza tu registro</h2>

        <EmailField value={data.email} messages={errors.email} onChange={(email) => onChange({ email })} />

        <div className="mb-3">
          <label htmlFor="tel" className={labelClass}>
            Teléfono*
          </label>
          {/* Se envía tal cual se escribe: el backend valida el formato internacional */}
          <input
            id="tel"
            type="tel"
            autoComplete="tel"
            placeholder="+1 305 555 0123"
            value={data.tel}
            onChange={(e) => onChange({ tel: e.target.value })}
            className={inputClass}
            aria-invalid={telInvalid}
            aria-describedby={telInvalid ? "err-tel" : undefined}
          />
          <FieldErrors id="err-tel" messages={errors.tel} />
        </div>

        <div className="mt-6">
          <PrimaryButton pending={pending}>Continuar</PrimaryButton>
        </div>
      </section>
      <StepProgress step={1} />
    </form>
  );
}
