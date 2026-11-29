// Paso 1 del registro de Estados Unidos: email y teléfono. Sin validación en cliente: noValidate y sin restricciones HTML.
import type { FormEvent } from "react";
import type { FlSignupData } from "@/lib/signup/fl-contract";
import EmailField from "./EmailField";
import { TelField } from "./fields";
import type { StepRenderProps } from "./TwoStepSignup";
import { PrimaryButton, StepProgress } from "./ui";

export default function FlStep1Form({ data, errors, pending, onChange, onSubmit }: StepRenderProps<FlSignupData>) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="mx-5 rounded-2xl bg-white p-5">
        <h2 className="mb-4 text-base font-semibold text-zinc-900">Finaliza tu registro</h2>

        <EmailField value={data.email} messages={errors.email} onChange={(email) => onChange({ email })} />

        <TelField value={data.tel} messages={errors.tel} onChange={(tel) => onChange({ tel })} />

        <div className="mt-6">
          <PrimaryButton pending={pending}>Continuar</PrimaryButton>
        </div>
      </section>
      <StepProgress step={1} />
    </form>
  );
}
