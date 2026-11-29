// Campo de email del paso 1, común a todos los países (sin validación en cliente)
import FieldErrors from "./FieldErrors";
import { MailIcon } from "./icons";
import { inputClass, labelClass } from "./ui";

type EmailFieldProps = {
  value: string;
  // Etiqueta visible; el registro usa la de por defecto ("Email*")
  label?: string;
  messages?: string[];
  onChange: (value: string) => void;
};

export default function EmailField({ value, label = "Email*", messages, onChange }: EmailFieldProps) {
  const invalid = Boolean(messages?.length);
  return (
    <div className="mb-3">
      <label htmlFor="email" className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="nombre@ejemplo.com"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputClass} pr-10`}
          aria-invalid={invalid}
          aria-describedby={invalid ? "err-email" : undefined}
        />
        <MailIcon className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-zinc-500" />
      </div>
      <FieldErrors id="err-email" messages={messages} />
    </div>
  );
}
