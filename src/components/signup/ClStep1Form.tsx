// Paso 1 del registro de Chile: solo email (el permiso va en el paso 2). Sin validación en cliente: noValidate y sin restricciones HTML.
import type { FormEvent } from "react";
import type { ClSignupData } from "@/lib/signup/cl-contract";
import EmailField from "./EmailField";
import type { StepRenderProps } from "./TwoStepSignup";
import { PrimaryButton, StepProgress } from "./ui";

export default function ClStep1Form({ data, errors, pending, onChange, onSubmit }: StepRenderProps<ClSignupData>) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="mx-5 rounded-2xl bg-white p-5">
        <h2 className="mb-4 text-base font-semibold text-zinc-900">Finaliza tu registro</h2>

        <EmailField value={data.email} messages={errors.email} onChange={(email) => onChange({ email })} />

        <div className="mt-6">
          <PrimaryButton pending={pending}>Continuar</PrimaryButton>
        </div>
      </section>
      <StepProgress step={1} />
    </form>
  );
}
