// Paso 1 del registro ES (pantalla 3). Sin validación en cliente: noValidate y sin restricciones HTML.
import type { FormEvent } from "react";
import type { FieldErrorMap } from "@/lib/signup/contract";
import type { EsSignupData } from "@/lib/signup/es-contract";
import EmailField from "./EmailField";
import { FnaceCpFields, NombreField, ProfesionalCheckbox } from "./fields";
import { PrimaryButton, StepProgress } from "./ui";

type Step1FormProps = {
  data: EsSignupData;
  errors: FieldErrorMap;
  pending: boolean;
  onChange: (patch: Partial<EsSignupData>) => void;
  onSubmit: () => void;
};

export default function Step1Form({ data, errors, pending, onChange, onSubmit }: Step1FormProps) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="mx-5 rounded-2xl bg-white p-5">
        <h2 className="mb-4 text-base font-semibold text-zinc-900">Finaliza tu registro</h2>

        <NombreField value={data.nombre} messages={errors.nombre} onChange={(nombre) => onChange({ nombre })} />

        <EmailField value={data.email} messages={errors.email} onChange={(email) => onChange({ email })} />

        <FnaceCpFields fnace={data.fnace} cp={data.cp} errors={errors} onChange={onChange} />

        <ProfesionalCheckbox
          checked={data.profesional}
          messages={errors.profesional}
          onChange={(profesional) => onChange({ profesional })}
        />

        <div className="mt-6">
          <PrimaryButton pending={pending}>Continuar</PrimaryButton>
        </div>
      </section>
      <StepProgress step={1} />
    </form>
  );
}
