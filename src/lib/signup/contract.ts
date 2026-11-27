// Núcleo del contrato de registro por email compartido por todos los países
// (consumidor de /register/email/validate y /register/email).
// Módulo puro y sin imports: se testea con `node --test` (eliminación nativa de tipos).

export type FieldErrorMap = Record<string, string[]>;

export type ApiOutcome = { kind: "ok" } | { kind: "fields"; errors: FieldErrorMap } | { kind: "generic" };

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

// Datos del paso 2 comunes a todos los países (el permiso se pide en el paso 2)
export type BaseStep2Data = {
  permiso: string;
  password: string;
  passwordConfirmation: string;
  legon: boolean;
};

// Opción de la lista de permisos: se envía `code`, se muestra `label`
export type PermisoOption = { code: string; label: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Normaliza el mapa de errores de un 422; null si la forma no es la esperada
function parseErrors(body: unknown): FieldErrorMap | null {
  if (!isRecord(body) || !isRecord(body.errors)) return null;
  const errors: FieldErrorMap = {};
  for (const [field, value] of Object.entries(body.errors)) {
    if (typeof value === "string") errors[field] = [value];
    else if (Array.isArray(value)) errors[field] = value.filter((m): m is string => typeof m === "string");
    else return null;
  }
  return errors;
}

// Traduce estado + cuerpo en un resultado; el token de un 201 se descarta
export function interpretResponse(status: number, body: unknown): ApiOutcome {
  if (status === 201 || status === 204) return { kind: "ok" };
  if (status === 422) {
    const errors = parseErrors(body);
    return errors ? { kind: "fields", errors } : { kind: "generic" };
  }
  return { kind: "generic" };
}

// Paso al que hay que volver tras un 422 del registro final, según los campos del paso 1 del país
export function stepForErrors(errors: FieldErrorMap, step1Fields: readonly string[]): 1 | 2 {
  return Object.keys(errors).some((field) => step1Fields.includes(field)) ? 1 : 2;
}

// Errores que no pertenecen al paso 1: se guardan para mostrarlos al volver al paso 2
export function step2ErrorsOf(errors: FieldErrorMap, step1Fields: readonly string[]): FieldErrorMap {
  return Object.fromEntries(Object.entries(errors).filter(([field]) => !step1Fields.includes(field)));
}

// POST JSON sin credenciales; nunca registra datos personales
export async function postJson(
  baseUrl: string | undefined,
  path: string,
  payload: Record<string, unknown>,
  fetchImpl: FetchLike,
): Promise<ApiOutcome> {
  if (!baseUrl) return { kind: "generic" };
  const url = baseUrl.replace(/\/+$/, "") + path;
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return interpretResponse(res.status, body);
  } catch {
    return { kind: "generic" };
  }
}
