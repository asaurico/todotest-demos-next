// Lista congelada de permisos de Chile (spec cl-us-email-signup §6): se envía `code`, se muestra `label`.
import type { PermisoOption } from "./contract";

export const PERMISOS_CL: readonly PermisoOption[] = [
  { code: "CHB", label: "Clase B" },
  { code: "CHC", label: "Clase C" },
];
