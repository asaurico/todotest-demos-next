// Lista congelada de permisos de Estados Unidos (site fl, spec email-signup-permiso-step2 §3):
// fila `FLD` de permisos (pais 'us'), prefijo "clase" + nombre "E". Se envía `code`, se muestra `label`.
import type { PermisoOption } from "./contract";

export const PERMISOS_FL: readonly PermisoOption[] = [{ code: "FLD", label: "Clase E" }];
