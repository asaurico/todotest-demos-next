"use client";
// Campo de contraseña con botón mostrar/ocultar independiente (registro por email y vinculación con Google)
import { useState } from "react";
import FieldErrors from "./FieldErrors";
import { EyeIcon, EyeOffIcon } from "./icons";
import { inputClass, labelClass } from "./ui";

export default function PasswordField(props: {
  id: string;
  label: string;
  value: string;
  messages?: string[];
  hint?: string;
  // "new-password" en el registro; "current-password" al vincular una cuenta existente
  autoComplete?: "new-password" | "current-password";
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
          autoComplete={props.autoComplete ?? "new-password"}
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
