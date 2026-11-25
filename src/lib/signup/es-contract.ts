// Contrato del registro ES por email (consumidor de /register/email/validate y /register/email).
// Módulo puro y sin imports: se testea con `node --test` (eliminación nativa de tipos).

export type Step1Data = {
  nombre: string;
  email: string;
  fnace: string;
  cp: string;
  permiso: string;
  profesional: boolean;
};

export type Step2Data = {
  password: string;
  passwordConfirmation: string;
  legon: boolean;
  pubon: boolean;
};

export type EsSignupData = Step1Data & Step2Data;

export type FieldErrorMap = Record<string, string[]>;

export type ApiOutcome = { kind: "ok" } | { kind: "fields"; errors: FieldErrorMap } | { kind: "generic" };

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

// Campos que se muestran en el paso 1
export const STEP1_FIELDS: readonly string[] = ["nombre", "email", "fnace", "cp", "permiso", "profesional"];

export const EMPTY_SIGNUP_DATA: EsSignupData = {
  nombre: "",
  email: "",
  fnace: "",
  cp: "",
  permiso: "",
  profesional: false,
  password: "",
  passwordConfirmation: "",
  legon: false,
  pubon: false,
};

// Payload del paso 1: siempre se envían todos los campos, sin validar valores
export function buildValidatePayload(d: Step1Data): Record<string, unknown> {
  return {
    site: "es",
    nombre: d.nombre,
    email: d.email,
    fnace: d.fnace,
    cp: d.cp,
    permiso: d.permiso,
    profesional: d.profesional,
  };
}

// Payload final: incluye plataforma, contraseñas y consentimientos (nunca `cesion`)
export function buildRegisterPayload(d: EsSignupData): Record<string, unknown> {
  return {
    ...buildValidatePayload(d),
    platform: "web",
    password: d.password,
    password_confirmation: d.passwordConfirmation,
    legon: d.legon,
    pubon: d.pubon,
  };
}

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

// Paso al que hay que volver tras un 422 del registro final
export function stepForErrors(errors: FieldErrorMap): 1 | 2 {
  return Object.keys(errors).some((field) => STEP1_FIELDS.includes(field)) ? 1 : 2;
}

// Errores que no pertenecen al paso 1: se guardan para mostrarlos al volver al paso 2
export function step2ErrorsOf(errors: FieldErrorMap): FieldErrorMap {
  return Object.fromEntries(Object.entries(errors).filter(([field]) => !STEP1_FIELDS.includes(field)));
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
