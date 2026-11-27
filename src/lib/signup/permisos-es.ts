// Lista congelada de permisos ES (spec §12.1, Amendment A1): se envía `code`, se muestra `label`.
// El permiso X no es una opción.
import type { PermisoOption } from "./contract";

export const PERMISOS_ES: readonly PermisoOption[] = [
  { code: "B", label: "B (Turismo)" },
  { code: "A", label: "A1/A2 (Motocicleta)" },
  { code: "AM", label: "AM (Ciclomotor)" },
  { code: "C", label: "C1/C (Camión)" },
  { code: "D", label: "D1/D (Autobús)" },
  { code: "EB", label: "B+E (Remolque)" },
  { code: "EC", label: "C+E (Remolque)" },
  { code: "ADR", label: "ADR (Mercancías peligrosas)" },
  { code: "CAM", label: "CAP (Mercancías)" },
  { code: "CAV", label: "CAP (Viajeros)" },
  { code: "COM", label: "Competencia profesional (Mercancías)" },
  { code: "COV", label: "Competencia profesional (Viajeros)" },
  { code: "CON", label: "Consejero seguridad" },
  { code: "REP", label: "Recuperación puntos" },
];
