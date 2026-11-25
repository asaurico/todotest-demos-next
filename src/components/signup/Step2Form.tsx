// Paso 2 del registro ES (pantalla 4). Sin validación en cliente.
import { useState, type FormEvent } from "react";
import type { FieldErrorMap } from "@/lib/signup/contract";
import type { EsSignupData } from "@/lib/signup/es-contract";
import FieldErrors from "./FieldErrors";
import { EyeIcon, EyeOffIcon, ShieldIcon } from "./icons";
import { PrimaryButton, StepProgress, inputClass, labelClass } from "./ui";

type Step2FormProps = {
  data: EsSignupData;
  errors: FieldErrorMap;
  pending: boolean;
  onChange: (patch: Partial<EsSignupData>) => void;
  onSubmit: () => void;
};

// Campo de contraseña con botón mostrar/ocultar independiente
function PasswordField(props: {
  id: string;
  label: string;
  value: string;
  messages?: string[];
  hint?: string;
  onChange: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  const invalid = Boolean(props.messages?.length);
  const describedBy = [props.hint ? `hint-${props.id}` : "", invalid ? `err-${props.id}` : ""].filter(Boolean).join(" ");
  return (
    <div className="mb-3">
      <label htmlFor={props.id} className={labelClass}>
        {props.label}
      </label>
      <div className="relative">
        <input
          id={props.id}
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          className={`${inputClass} pr-11`}
          aria-invalid={invalid}
          aria-describedby={describedBy || undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-zinc-700"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {props.hint && (
        <p id={`hint-${props.id}`} className="mt-1 text-xs text-zinc-600">
          ⓘ {props.hint}
        </p>
      )}
      <FieldErrors id={`err-${props.id}`} messages={props.messages} />
    </div>
  );
}

export default function Step2Form({ data, errors, pending, onChange, onSubmit }: Step2FormProps) {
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

      <section className="mx-5 mt-2 rounded-2xl bg-white p-4">
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-zinc-900">
          <span className="rounded-lg bg-zinc-100 p-1.5">
            <ShieldIcon className="h-4 w-4" />
          </span>
          Privacidad y condiciones
        </h3>
        <p className="mb-3 text-center text-[11px] leading-snug text-zinc-700">
          AUTOINET INTERACTIVO, S.L. como responsable del tratamiento tratará tus datos con la finalidad de gestionar
          tu inscripción para acceder al área privada de la web. Puedes acceder, rectificar y suprimir tus datos, así
          como ejercer otros derechos consultando la información adicional y detallada sobre protección de datos en
          nuestra Política de Privacidad.
        </p>
        <div className="mb-3">
          <label className="flex items-start gap-2 text-[11px] leading-snug text-zinc-800">
            <input
              id="legon"
              type="checkbox"
              checked={data.legon}
              onChange={(e) => onChange({ legon: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-700"
              aria-invalid={Boolean(errors.legon?.length)}
              aria-describedby={errors.legon?.length ? "err-legon" : undefined}
            />
            He leído y acepto las condiciones contenidas en la política de privacidad sobre el tratamiento de mis datos
            para gestionar la inscripción en el registro web AUTOINET INTERACTIVO, S.L.
          </label>
          <FieldErrors id="err-legon" messages={errors.legon} />
        </div>
        <div>
          <label className="flex items-start gap-2 text-[11px] leading-snug text-zinc-800">
            <input
              id="pubon"
              type="checkbox"
              checked={data.pubon}
              onChange={(e) => onChange({ pubon: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-700"
              aria-invalid={Boolean(errors.pubon?.length)}
              aria-describedby={errors.pubon?.length ? "err-pubon" : undefined}
            />
            Doy mi consentimiento para recibir promociones y ofertas relacionadas con mi aprendizaje por parte de
            AUTOINET INTERACTIVO, S.L. a través de mi correo electrónico.
          </label>
          <FieldErrors id="err-pubon" messages={errors.pubon} />
        </div>
      </section>

      <StepProgress step={2} />
      <div className="mt-8 border-t border-zinc-200 px-8 pt-5">
        <PrimaryButton pending={pending}>Confirmar registro</PrimaryButton>
      </div>
    </form>
  );
}
