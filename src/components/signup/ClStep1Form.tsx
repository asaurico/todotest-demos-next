// Paso 1 del registro de Chile: email y permiso. Sin validación en cliente: noValidate y sin restricciones HTML.
import type { FormEvent } from "react";
import type { ClSignupData } from "@/lib/signup/cl-contract";
import { PERMISOS_CL } from "@/lib/signup/permisos-cl";
import EmailField from "./EmailField";
import FieldErrors from "./FieldErrors";
import type { StepRenderProps } from "./TwoStepSignup";
import { PrimaryButton, StepProgress, inputClass, labelClass } from "./ui";

export default function ClStep1Form({ data, errors, pending, onChange, onSubmit }: StepRenderProps<ClSignupData>) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };
  const permisoInvalid = Boolean(errors.permiso?.length);

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="mx-5 rounded-2xl bg-white p-5">
        <h2 className="mb-4 text-base font-semibold text-zinc-900">Finaliza tu registro</h2>

        <EmailField value={data.email} messages={errors.email} onChange={(email) => onChange({ email })} />

        <div className="mb-3">
          <label htmlFor="permiso" className={labelClass}>
            Permiso*
          </label>
          <select
            id="permiso"
            value={data.permiso}
            onChange={(e) => onChange({ permiso: e.target.value })}
            className={inputClass}
            aria-invalid={permisoInvalid}
            aria-describedby={permisoInvalid ? "err-permiso" : undefined}
          >
            <option value="">Selecciona tu permiso</option>
            {PERMISOS_CL.map((p) => (
              <option key={p.code} value={p.code}>
                {p.label}
              </option>
            ))}
          </select>
          <FieldErrors id="err-permiso" messages={errors.permiso} />
        </div>

        <div className="mt-6">
          <PrimaryButton pending={pending}>Continuar</PrimaryButton>
        </div>
      </section>
      <StepProgress step={1} />
    </form>
  );
}
