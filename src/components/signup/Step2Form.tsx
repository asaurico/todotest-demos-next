// Paso 2 del registro por email (pantalla 4), común a todos los países: permiso, contraseñas y consentimientos.
// Sin validación en cliente.
import type { FormEvent } from "react";
import type { BaseStep2Data, FieldErrorMap, PermisoOption } from "@/lib/signup/contract";
import type { ConsentTexts } from "@/lib/signup/consent-texts";
import { ConsentCard, PermisoSelect } from "./fields";
import PasswordField from "./PasswordField";
import { PrimaryButton, StepProgress } from "./ui";

// Datos que usa el paso 2: comunes y, si el país lo tiene, la casilla de promociones
export type Step2FormData = BaseStep2Data & { pubon?: boolean };

type Step2FormProps = {
  data: Step2FormData;
  errors: FieldErrorMap;
  pending: boolean;
  onChange: (patch: Partial<Step2FormData>) => void;
  onSubmit: () => void;
  consent: ConsentTexts;
  // Opciones de permiso del país (primer campo del paso 2)
  permisos: readonly PermisoOption[];
};

export default function Step2Form({ data, errors, pending, onChange, onSubmit, consent, permisos }: Step2FormProps) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="px-5">
        <h2 className="text-base font-semibold text-zinc-900">Configura tu acceso</h2>
        <p className="mb-4 text-sm text-zinc-700">
          Protege tu cuenta para guardar tu progreso y estadísticas de estudio.
        </p>
        <PermisoSelect
          value={data.permiso}
          permisos={permisos}
          messages={errors.permiso}
          onChange={(permiso) => onChange({ permiso })}
        />

        <PasswordField
          id="password"
          label="Contraseña"
          value={data.password}
          messages={errors.password}
          hint="Entre 8 y 25 caracteres, con letras y números"
          onChange={(password) => onChange({ password })}
        />
        <PasswordField
          id="password_confirmation"
          label="Repetir contraseña"
          value={data.passwordConfirmation}
          messages={errors.password_confirmation}
          onChange={(passwordConfirmation) => onChange({ passwordConfirmation })}
        />
      </section>

      <ConsentCard consent={consent} legon={data.legon} pubon={data.pubon} errors={errors} onChange={onChange} />

      <StepProgress step={2} />
      <div className="mt-8 border-t border-zinc-200 px-8 pt-5">
        <PrimaryButton pending={pending}>Confirmar registro</PrimaryButton>
      </div>
    </form>
  );
}
