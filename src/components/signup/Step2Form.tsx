// Paso 2 del registro por email (pantalla 4), común a todos los países: permiso, contraseñas y consentimientos.
// Sin validación en cliente.
import { useState, type FormEvent } from "react";
import type { BaseStep2Data, FieldErrorMap, PermisoOption } from "@/lib/signup/contract";
import type { ConsentTexts } from "@/lib/signup/consent-texts";
import FieldErrors from "./FieldErrors";
import { EyeIcon, EyeOffIcon, ShieldIcon } from "./icons";
import { PrimaryButton, StepProgress, inputClass, labelClass } from "./ui";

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

export default function Step2Form({ data, errors, pending, onChange, onSubmit, consent, permisos }: Step2FormProps) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit();
  };
  const permisoInvalid = Boolean(errors.permiso?.length);

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="px-5">
        <h2 className="text-base font-semibold text-zinc-900">Configura tu acceso</h2>
        <p className="mb-4 text-sm text-zinc-700">
          Protege tu cuenta para guardar tu progreso y estadísticas de estudio.
        </p>
        {/* Sin preselección: si no se elige, se envía vacío y el backend lo indica */}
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
            {permisos.map((p) => (
              <option key={p.code} value={p.code}>
                {p.label}
              </option>
            ))}
          </select>
          <FieldErrors id="err-permiso" messages={errors.permiso} />
        </div>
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
          {consent.title}
        </h3>
        {consent.paragraphs.map((p) => (
          <p key={p} className="mb-3 text-center text-[11px] leading-snug text-zinc-700">
            {p}
          </p>
        ))}
        <div className={consent.promotionsLabel ? "mb-3" : undefined}>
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
            {consent.acceptLabel}
          </label>
          <FieldErrors id="err-legon" messages={errors.legon} />
        </div>
        {consent.promotionsLabel && (
          <div>
            <label className="flex items-start gap-2 text-[11px] leading-snug text-zinc-800">
              <input
                id="pubon"
                type="checkbox"
                checked={Boolean(data.pubon)}
                onChange={(e) => onChange({ pubon: e.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 accent-zinc-700"
                aria-invalid={Boolean(errors.pubon?.length)}
                aria-describedby={errors.pubon?.length ? "err-pubon" : undefined}
              />
              {consent.promotionsLabel}
            </label>
            <FieldErrors id="err-pubon" messages={errors.pubon} />
          </div>
        )}
      </section>

      <StepProgress step={2} />
      <div className="mt-8 border-t border-zinc-200 px-8 pt-5">
        <PrimaryButton pending={pending}>Confirmar registro</PrimaryButton>
      </div>
    </form>
  );
}
