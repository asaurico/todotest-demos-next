// Paso 1 del registro ES (pantalla 3). Sin validación en cliente: noValidate y sin restricciones HTML.
import type { FormEvent } from "react";
import type { FieldErrorMap } from "@/lib/signup/contract";
import type { EsSignupData } from "@/lib/signup/es-contract";
import { PERMISOS_ES } from "@/lib/signup/permisos-es";
import FieldErrors from "./FieldErrors";
import { MailIcon, UserIcon } from "./icons";
import { PrimaryButton, StepProgress, inputClass, labelClass } from "./ui";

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
  // Atributos ARIA de un campo con posible error
  const aria = (field: string) =>
    errors[field]?.length
      ? { "aria-invalid": true as const, "aria-describedby": `err-${field}` }
      : { "aria-invalid": false as const };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col">
      <section className="mx-5 rounded-2xl bg-white p-5">
        <h2 className="mb-4 text-base font-semibold text-zinc-900">Finaliza tu registro</h2>

        <div className="mb-3">
          <label htmlFor="nombre" className={labelClass}>
            Nombre completo*
          </label>
          <div className="relative">
            <input
              id="nombre"
              type="text"
              autoComplete="name"
              placeholder="Ej. Juan Pérez"
              value={data.nombre}
              onChange={(e) => onChange({ nombre: e.target.value })}
              className={`${inputClass} pr-10`}
              {...aria("nombre")}
            />
            <UserIcon className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          </div>
          <FieldErrors id="err-nombre" messages={errors.nombre} />
        </div>

        <div className="mb-3">
          <label htmlFor="email" className={labelClass}>
            Email*
          </label>
          <div className="relative">
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nombre@ejemplo.com"
              value={data.email}
              onChange={(e) => onChange({ email: e.target.value })}
              className={`${inputClass} pr-10`}
              {...aria("email")}
            />
            <MailIcon className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          </div>
          <FieldErrors id="err-email" messages={errors.email} />
        </div>

        <div className="mb-3 grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="fnace" className={labelClass}>
              Fecha de nacimiento*
            </label>
            {/* El valor de un input date es siempre YYYY-MM-DD, sea cual sea el idioma del navegador */}
            <input
              id="fnace"
              type="date"
              autoComplete="bday"
              value={data.fnace}
              onChange={(e) => onChange({ fnace: e.target.value })}
              className={inputClass}
              {...aria("fnace")}
            />
            <FieldErrors id="err-fnace" messages={errors.fnace} />
          </div>
          <div>
            <label htmlFor="cp" className={labelClass}>
              Código postal*
            </label>
            <input
              id="cp"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="28001"
              value={data.cp}
              onChange={(e) => onChange({ cp: e.target.value })}
              className={inputClass}
              {...aria("cp")}
            />
            <FieldErrors id="err-cp" messages={errors.cp} />
          </div>
        </div>

        <div className="mb-3">
          <label htmlFor="permiso" className={labelClass}>
            Permiso*
          </label>
          <select
            id="permiso"
            value={data.permiso}
            onChange={(e) => onChange({ permiso: e.target.value })}
            className={inputClass}
            {...aria("permiso")}
          >
            <option value="">Selecciona tu permiso</option>
            {PERMISOS_ES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.label}
              </option>
            ))}
          </select>
          <FieldErrors id="err-permiso" messages={errors.permiso} />
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm text-zinc-800">
            <input
              id="profesional"
              type="checkbox"
              checked={data.profesional}
              onChange={(e) => onChange({ profesional: e.target.checked })}
              className="h-4 w-4 accent-zinc-700"
              {...aria("profesional")}
            />
            Soy profesional de la formación vial
          </label>
          <FieldErrors id="err-profesional" messages={errors.profesional} />
        </div>

        <div className="mt-6">
          <PrimaryButton pending={pending}>Continuar</PrimaryButton>
        </div>
      </section>
      <StepProgress step={1} />
    </form>
  );
}
