// Estado de la pantalla "Iniciar sesión" por email (demos-email-login), común a todos los países.
// Incluye el aviso de cuenta no verificada, el reenvío real único por email y la vista de recuperación.
// Módulo puro: solo importa tipos (se borran al eliminar tipos en `node --test`).
// Los tokens viven solo en este estado en memoria. Se copia byte a byte en demos-react.
import type {
  EmailVerificationOutcome,
  FieldErrorMap,
  ForgotPasswordOutcome,
  LoginOutcome,
  SocialSession,
} from "./contract";

// Textos congelados en M2
export const LOGIN_TEXTS = {
  wrongCredentials: "Credenciales incorrectas",
  throttled: "Demasiados intentos. Espera un minuto antes de volver a intentarlo.",
  generic: "No se ha podido completar la operación. Inténtalo de nuevo en unos minutos.",
  unverified: "Tu email aún no está verificado. Revisa tu correo y pulsa el enlace de verificación.",
  resendSent: "Te hemos enviado un nuevo correo de verificación.",
  alreadyVerified: "Tu cuenta ya está activada. Inicia sesión de nuevo.",
  resendExpired: "Vuelve a iniciar sesión para reenviar el correo.",
  resendThrottled: "Espera un minuto antes de volver a intentarlo.",
};

export const LOGIN_LABELS = {
  title: "Iniciar sesión",
  email: "Email",
  password: "Contraseña",
  forgot: "¿Olvidaste la contraseña?",
  submit: "Iniciar sesión",
  resend: "Reenviar correo",
  noAccount: "¿No tienes cuenta?",
  register: "Regístrate",
};

// Textos de la vista de recuperación (enmienda 1): el mismo texto para cualquier email
export const FORGOT_TEXTS = {
  intro: "Escribe tu email y te enviaremos un enlace para crear una nueva contraseña.",
  sent: "Si existe una cuenta con este email, te hemos enviado un enlace para crear una nueva contraseña. Revisa tu correo.",
  throttled: LOGIN_TEXTS.throttled,
  generic: LOGIN_TEXTS.generic,
};

export const FORGOT_LABELS = {
  title: "Recuperar contraseña",
  email: "Email",
  submit: "Enviar enlace",
  back: "Volver a iniciar sesión",
};

export type LoginNotice = { kind: "error" | "info"; message: string };

// Cuenta no verificada: email normalizado que produjo el 403 y su token limitado
export type LoginUnverified = { email: string; token: string; notice: LoginNotice | null };

export type LoginFormState = {
  view: "form";
  errors: FieldErrorMap;
  notice: LoginNotice | null;
  unverified: LoginUnverified | null;
  // Emails normalizados que ya consumieron su reenvío real (204)
  resent: readonly string[];
};

export type LoginState = LoginFormState | { view: "signedIn"; session: SocialSession };

export const initialLoginState: LoginFormState = { view: "form", errors: {}, notice: null, unverified: null, resent: [] };

export function normalizeLoginEmail(email: string): string {
  return email.trim().toLowerCase();
}

function errorNotice(message: string): LoginNotice {
  return { kind: "error", message };
}

// Resultado de /login; el contador de reenvíos se conserva siempre
export function afterLogin(s: LoginFormState, email: string, o: LoginOutcome): LoginState {
  switch (o.kind) {
    case "session":
      return { view: "signedIn", session: o.session };
    case "wrongCredentials":
      return { ...s, errors: {}, notice: errorNotice(o.message ?? LOGIN_TEXTS.wrongCredentials), unverified: null };
    case "unverified":
      return { ...s, errors: {}, notice: null, unverified: { email: normalizeLoginEmail(email), token: o.token, notice: null } };
    case "fields":
      return { ...s, errors: o.errors, notice: null, unverified: null };
    case "throttled":
      return { ...s, errors: {}, notice: errorNotice(LOGIN_TEXTS.throttled), unverified: null };
    default:
      return { ...s, errors: {}, notice: errorNotice(LOGIN_TEXTS.generic), unverified: null };
  }
}

// Al editar el email se descarta el token limitado (ligado al email que lo produjo)
export function afterLoginEmailChange(s: LoginFormState): LoginFormState {
  return { ...s, unverified: null };
}

// "request": primer reenvío real; "simulate": ya hubo un 204 para este email (no se envía nada)
export function resendDecision(s: LoginFormState): "request" | "simulate" | "none" {
  if (!s.unverified) return "none";
  return s.resent.includes(s.unverified.email) ? "simulate" : "request";
}

// Resultado del reenvío para `email` (normalizado). Solo un 204 consume el reenvío real.
// La pulsación simulada es afterResend(s, s.unverified.email, { kind: "sent" }) sin petición.
export function afterResend(s: LoginFormState, email: string, o: EmailVerificationOutcome): LoginFormState {
  const resent = o.kind === "sent" && !s.resent.includes(email) ? [...s.resent, email] : s.resent;
  const base = resent === s.resent ? s : { ...s, resent };
  if (!s.unverified || s.unverified.email !== email) return base;
  const withNotice = (notice: LoginNotice): LoginFormState => ({ ...base, unverified: { ...s.unverified!, notice } });
  switch (o.kind) {
    case "sent":
      return withNotice({ kind: "info", message: LOGIN_TEXTS.resendSent });
    case "alreadyVerified":
      return { ...base, unverified: null, notice: { kind: "info", message: LOGIN_TEXTS.alreadyVerified } };
    case "expired":
      return { ...base, unverified: null, notice: errorNotice(LOGIN_TEXTS.resendExpired) };
    case "throttled":
      return withNotice(errorNotice(LOGIN_TEXTS.resendThrottled));
    default:
      return withNotice(errorNotice(LOGIN_TEXTS.generic));
  }
}

// --- Recuperación de contraseña (enmienda 1): estado aparte, nunca toca LoginState ---

export type ForgotState = { errors: FieldErrorMap; notice: LoginNotice | null };

export const initialForgotState: ForgotState = { errors: {}, notice: null };

export function afterForgot(_s: ForgotState, o: ForgotPasswordOutcome): ForgotState {
  switch (o.kind) {
    case "sent":
      return { errors: {}, notice: { kind: "info", message: FORGOT_TEXTS.sent } };
    case "fields": {
      // Solo el email tiene campo visible; cualquier otro error (site) va al texto genérico
      const errors: FieldErrorMap = o.errors.email ? { email: o.errors.email } : {};
      const other = Object.keys(o.errors).some((field) => field !== "email");
      return { errors, notice: other ? errorNotice(FORGOT_TEXTS.generic) : null };
    }
    case "throttled":
      return { errors: {}, notice: errorNotice(FORGOT_TEXTS.throttled) };
    default:
      return { errors: {}, notice: errorNotice(FORGOT_TEXTS.generic) };
  }
}

// Vuelta de la recuperación al formulario: si el email cambió, el token limitado ya no corresponde
export function afterForgotReturn(s: LoginFormState, email: string): LoginFormState {
  if (!s.unverified || normalizeLoginEmail(email) === s.unverified.email) return s;
  return { ...s, unverified: null };
}
