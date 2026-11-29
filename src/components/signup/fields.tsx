// Bloques de campos compartidos por el registro por email y por "Completa el registro" de Google.
// Sin validación en cliente: el marcado (ids, textos, clases y ARIA) es el del registro por email.
import type { FieldErrorMap, PermisoOption } from "@/lib/signup/contract";
import type { ConsentTexts } from "@/lib/signup/consent-texts";
import FieldErrors from "./FieldErrors";
import { ShieldIcon, UserIcon } from "./icons";
import { inputClass, labelClass } from "./ui";

// Atributos ARIA de un campo con posible error
function aria(field: string, messages?: string[]) {
  return messages?.length
    ? { "aria-invalid": true as const, "aria-describedby": `err-${field}` }
    : { "aria-invalid": false as const };
}

export function NombreField({
  value,
  messages,
  onChange,
}: {
  value: string;
  messages?: string[];
  onChange: (v: string) => void;
}) {
  return (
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
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} pr-10`}
          {...aria("nombre", messages)}
        />
        <UserIcon className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-zinc-500" />
      </div>
      <FieldErrors id="err-nombre" messages={messages} />
    </div>
  );
}

export function FnaceCpFields({
  fnace,
  cp,
  errors,
  onChange,
}: {
  fnace: string;
  cp: string;
  errors: FieldErrorMap;
  onChange: (patch: { fnace?: string; cp?: string }) => void;
}) {
  return (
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
          value={fnace}
          onChange={(e) => onChange({ fnace: e.target.value })}
          className={inputClass}
          {...aria("fnace", errors.fnace)}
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
          value={cp}
          onChange={(e) => onChange({ cp: e.target.value })}
          className={inputClass}
          {...aria("cp", errors.cp)}
        />
        <FieldErrors id="err-cp" messages={errors.cp} />
      </div>
    </div>
  );
}

export function ProfesionalCheckbox({
  checked,
  messages,
  onChange,
}: {
  checked: boolean;
  messages?: string[];
  onChange: (v: boolean) => void;
}) {
  return (
    <div>
      <label className="flex items-center gap-2 text-sm text-zinc-800">
        <input
          id="profesional"
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 accent-zinc-700"
          {...aria("profesional", messages)}
        />
        Soy profesional de la formación vial
      </label>
      <FieldErrors id="err-profesional" messages={messages} />
    </div>
  );
}

export function TelField({
  value,
  messages,
  onChange,
}: {
  value: string;
  messages?: string[];
  onChange: (v: string) => void;
}) {
  const telInvalid = Boolean(messages?.length);
  return (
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
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        aria-invalid={telInvalid}
        aria-describedby={telInvalid ? "err-tel" : undefined}
      />
      <FieldErrors id="err-tel" messages={messages} />
    </div>
  );
}

export function PermisoSelect({
  value,
  permisos,
  messages,
  onChange,
}: {
  value: string;
  permisos: readonly PermisoOption[];
  messages?: string[];
  onChange: (v: string) => void;
}) {
  const permisoInvalid = Boolean(messages?.length);
  return (
    // Sin preselección: si no se elige, se envía vacío y el backend lo indica
    <div className="mb-3">
      <label htmlFor="permiso" className={labelClass}>
        Permiso*
      </label>
      <select
        id="permiso"
        value={value}
        onChange={(e) => onChange(e.target.value)}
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
      <FieldErrors id="err-permiso" messages={messages} />
    </div>
  );
}

// Tarjeta "Privacidad y condiciones": aceptación (legon) y, si el país la tiene, promociones (pubon)
export function ConsentCard({
  consent,
  legon,
  pubon,
  errors,
  onChange,
}: {
  consent: ConsentTexts;
  legon: boolean;
  pubon?: boolean;
  errors: FieldErrorMap;
  onChange: (patch: { legon?: boolean; pubon?: boolean }) => void;
}) {
  return (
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
            checked={legon}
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
              checked={Boolean(pubon)}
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
  );
}
