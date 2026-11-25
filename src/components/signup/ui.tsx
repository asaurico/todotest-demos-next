// Piezas visuales compartidas por los dos pasos del registro
import type { ReactNode } from "react";
import { ChevronRightIcon } from "./icons";

export const inputClass =
  "w-full rounded-full border border-zinc-200 bg-zinc-100 px-4 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none aria-[invalid=true]:border-red-500";

export const labelClass = "mb-1 block text-xs font-semibold text-zinc-800";

// Botón principal oscuro con chevron
export function PrimaryButton({ children, pending }: { children: ReactNode; pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-1 rounded-full bg-zinc-700 px-4 py-3 font-semibold text-white shadow-md hover:bg-zinc-800 disabled:cursor-wait disabled:opacity-60"
    >
      {children}
      <ChevronRightIcon />
    </button>
  );
}

// Indicador "Paso N de 2" con barra de progreso
export function StepProgress({ step }: { step: 1 | 2 }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-2 text-xs text-zinc-700">
      <span>{`Paso ${step} de 2`}</span>
      <span className="block h-1 w-24 rounded-full bg-zinc-200">
        <span className={`block h-1 rounded-full bg-zinc-600 ${step === 1 ? "w-1/2" : "w-full"}`} />
      </span>
    </div>
  );
}

// Alerta genérica: errores sin campo visible o fallos de red/429/5xx
export function GenericAlert({ show, extraMessages }: { show: boolean; extraMessages: string[] }) {
  if (!show && extraMessages.length === 0) return null;
  return (
    <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {show && <p>No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.</p>}
      {extraMessages.length > 0 && (
        <ul className="list-disc pl-4">
          {extraMessages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
