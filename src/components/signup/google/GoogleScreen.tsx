// Contenedor visual de las pantallas del flujo de Google (mismo marco que el registro por email)
import type { ReactNode } from "react";

export default function GoogleScreen({ children }: { children: ReactNode }) {
  return (
    <main lang="es" className="flex flex-1 justify-center bg-zinc-100">
      <div className="flex w-full max-w-sm flex-col bg-zinc-50 pb-8 sm:my-8 sm:rounded-2xl sm:shadow">{children}</div>
    </main>
  );
}
